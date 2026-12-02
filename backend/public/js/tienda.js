/**
 * Tienda de Falametro (lo que ve el cliente).
 *
 * Es una "single page app" sencilla: el contenido cambia según el hash de la URL
 *   #/                      catálogo (filtros ?cat=1&q=laptop)
 *   #/producto/3            detalle de un producto
 *   #/carrito               carrito de compras
 *   #/login  #/registro     acceso de clientes
 *   #/checkout              elegir dirección y confirmar pedido
 *   #/pedidos  #/pedido/9   mis pedidos, pago y seguimiento
 *   #/cuenta                mis datos y direcciones
 *
 * Multi-organización: la tienda activa (slug) se elige arriba a la derecha;
 * cada tienda tiene su propio carrito y su propia sesión de cliente.
 */

const app = document.getElementById('app');

// ---------------------------------------------------------------------
// Estado: tienda activa, sesión del cliente y carrito
// ---------------------------------------------------------------------
const urlOrg = new URLSearchParams(location.search).get('org');
let slug = urlOrg || store.get('flm.slug', 'falametro');
let organization = null;

const sessionKey = () => `flm.session.${slug}`;
const cartKey = () => `flm.cart.${slug}`;

const getSession = () => store.get(sessionKey());
const getToken = () => (getSession() || {}).token;
function setSession(data) {
  store.set(sessionKey(), { token: data.token, customer: data.customer });
}
function logout() {
  store.remove(sessionKey());
  renderHeader();
  location.hash = '#/';
  toast('Cerraste sesión');
}

const getCart = () => store.get(cartKey(), []);
function saveCart(cart) {
  store.set(cartKey(), cart);
  renderCartCount();
}
function addToCart(product, quantity) {
  const cart = getCart();
  const line = cart.find((l) => l.product_id === product.id);
  const current = line ? line.quantity : 0;
  if (current + quantity > product.stock) {
    toast(`Solo hay ${product.stock} unidades disponibles`, 'error');
    return;
  }
  if (line) line.quantity += quantity;
  else
    cart.push({
      product_id: product.id,
      quantity,
      name: product.name,
      brand: product.brand,
      price: product.price,
      image_url: product.image_url,
    });
  saveCart(cart);
  toast(`Agregaste "${product.name}" al carrito`);
}
function renderCartCount() {
  const count = getCart().reduce((sum, l) => sum + l.quantity, 0);
  document.getElementById('cart-count').textContent = count;
}

/** Llamada a la API del cliente autenticado; si el token venció, lo manda al login. */
async function meApi(path, options = {}) {
  try {
    return await api(`/orgs/${slug}/me${path}`, { ...options, token: getToken() });
  } catch (err) {
    if (err.status === 401) {
      store.remove(sessionKey());
      renderHeader();
      toast('Tu sesión expiró. Vuelve a iniciar sesión.', 'error');
      location.hash = `#/login?next=${encodeURIComponent(location.hash)}`;
    }
    throw err;
  }
}

function requireLogin() {
  if (getToken()) return true;
  location.hash = `#/login?next=${encodeURIComponent(location.hash)}`;
  return false;
}

// ---------------------------------------------------------------------
// Cabecera
// ---------------------------------------------------------------------
async function loadOrganizations() {
  const select = document.getElementById('org-select');
  try {
    const orgs = await api('/organizations');
    if (!orgs.some((o) => o.slug === slug) && orgs.length) slug = orgs[0].slug;
    select.innerHTML = orgs.map((o) => `<option value="${esc(o.slug)}">${esc(o.name)}</option>`).join('');
    select.value = slug;
    organization = orgs.find((o) => o.slug === slug) || null;
  } catch (err) {
    select.innerHTML = `<option>${esc(slug)}</option>`;
  }
  store.set('flm.slug', slug);
  select.addEventListener('change', () => {
    slug = select.value;
    store.set('flm.slug', slug);
    location.hash = '#/';
    location.reload();
  });
}

function renderHeader() {
  const name = organization ? organization.name.replace(/\s+(S\.A\.C\.|S\.R\.L\.|E\.I\.R\.L\.)$/i, '') : 'Falametro';
  document.getElementById('store-name').innerHTML = `${esc(name)}<small>tienda</small>`;
  document.title = `${name} - Tienda`;
  const session = getSession();
  document.getElementById('session-links').innerHTML = session
    ? `<a href="#/cuenta">👤 ${esc(session.customer.first_name)}</a>
       <a href="#/pedidos">Mis pedidos</a>
       <button class="link" id="logout-btn" type="button">Salir</button>`
    : `<a href="#/login">Iniciar sesión</a><a href="#/registro">Registrarse</a>`;
  const btn = document.getElementById('logout-btn');
  if (btn) btn.addEventListener('click', logout);
  renderCartCount();
}

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = e.target.q.value.trim();
  location.hash = q ? `#/?q=${encodeURIComponent(q)}` : '#/';
});

// ---------------------------------------------------------------------
// Vistas
// ---------------------------------------------------------------------

/** Catálogo con filtro por categoría y búsqueda. */
async function viewCatalog(query) {
  const cat = query.get('cat') || '';
  const q = query.get('q') || '';
  const params = new URLSearchParams();
  if (cat) params.set('category_id', cat);
  if (q) params.set('search', q);
  const [categories, products] = await Promise.all([
    api(`/orgs/${slug}/categories`),
    api(`/orgs/${slug}/products?${params}`),
  ]);
  document.querySelector('#search-form [name="q"]').value = q;
  const catName = (categories.find((c) => String(c.id) === cat) || {}).name;
  const title = q ? `Resultados para "${esc(q)}"` : catName ? esc(catName) : 'Todos los productos';

  app.innerHTML = `
    <div class="layout-side">
      <aside class="card">
        <h3>Categorías</h3>
        <ul class="categories">
          <li><a href="#/" class="${!cat ? 'active' : ''}">Todas</a></li>
          ${categories
            .map((c) => `<li><a href="#/?cat=${c.id}" class="${String(c.id) === cat ? 'active' : ''}">${esc(c.name)}</a></li>`)
            .join('')}
        </ul>
      </aside>
      <section>
        <div class="row between"><h1>${title}</h1><span class="muted">${products.length} producto(s)</span></div>
        ${
          products.length
            ? `<div class="products">${products.map(productCard).join('')}</div>`
            : `<div class="card muted">No encontramos productos. <a href="#/">Ver todo el catálogo</a></div>`
        }
      </section>
    </div>`;

  app.querySelectorAll('[data-add]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const product = products.find((p) => p.id === Number(btn.dataset.add));
      addToCart(product, 1);
    })
  );
}

function productCard(p) {
  const out = p.stock <= 0;
  return `
    <article class="product-card">
      <a class="cover" href="#/producto/${p.id}">${productImage(p)}</a>
      <div class="body">
        <span class="brand">${esc(p.brand)}</span>
        <a class="name" href="#/producto/${p.id}">${esc(p.name)}</a>
        <span class="price">${money(p.price)}</span>
        ${out ? '<span class="stock-low">Agotado</span>' : p.stock <= 5 ? `<span class="stock-low">¡Quedan ${p.stock}!</span>` : ''}
        <div class="actions">
          <button class="btn-block" data-add="${p.id}" ${out ? 'disabled' : ''}>Agregar al carrito</button>
        </div>
      </div>
    </article>`;
}

async function viewProduct(id) {
  const p = await api(`/orgs/${slug}/products/${encodeURIComponent(id)}`);
  const out = p.stock <= 0;
  app.innerHTML = `
    <p><a href="#/">← Volver al catálogo</a></p>
    <div class="card grid-2">
      <div class="detail-img">${productImage(p)}</div>
      <div class="stack">
        <span class="muted">${esc(p.brand)}</span>
        <h1>${esc(p.name)}</h1>
        <div class="price-lg">${money(p.price)}</div>
        <p>${esc(p.description || 'Sin descripción.')}</p>
        <p class="${p.stock <= 5 ? 'stock-low' : 'muted'}">${out ? 'Agotado' : `Stock disponible: ${p.stock}`}</p>
        <div class="row">
          <input class="qty" type="number" id="qty" min="1" max="${p.stock}" value="1" ${out ? 'disabled' : ''} aria-label="Cantidad">
          <button id="add-btn" ${out ? 'disabled' : ''}>Agregar al carrito</button>
          <button id="buy-btn" class="btn-secondary" ${out ? 'disabled' : ''}>Comprar ahora</button>
        </div>
      </div>
    </div>`;
  const qty = () => Math.max(1, Math.floor(Number(document.getElementById('qty').value) || 1));
  document.getElementById('add-btn').addEventListener('click', () => addToCart(p, qty()));
  document.getElementById('buy-btn').addEventListener('click', () => {
    addToCart(p, qty());
    location.hash = '#/carrito';
  });
}

/** Carrito: se refrescan precio y stock desde la API (pueden haber cambiado). */
async function viewCart() {
  let cart = getCart();
  if (cart.length === 0) {
    app.innerHTML = `<div class="card"><h1>Tu carrito está vacío</h1><p><a class="btn" href="#/">Ir al catálogo</a></p></div>`;
    return;
  }
  const fresh = await Promise.all(
    cart.map((l) => api(`/orgs/${slug}/products/${l.product_id}`).catch(() => null))
  );
  const removed = [];
  cart = cart
    .map((l, i) => {
      const p = fresh[i];
      if (!p) {
        removed.push(l.name);
        return null;
      }
      return { ...l, name: p.name, brand: p.brand, price: p.price, image_url: p.image_url, stock: p.stock };
    })
    .filter(Boolean);
  saveCart(cart.map(({ stock, ...l }) => l));

  const total = cart.reduce((sum, l) => sum + Number(l.price) * l.quantity, 0);
  const stockProblems = cart.filter((l) => l.quantity > l.stock);

  app.innerHTML = `
    <h1>Carrito</h1>
    ${removed.length ? `<div class="alert alert-info">Se quitaron productos que ya no están disponibles: ${removed.map(esc).join(', ')}</div>` : ''}
    <div class="layout-checkout">
      <div class="card table-wrap">
        <table>
          <thead><tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th class="right">Subtotal</th><th></th></tr></thead>
          <tbody>
            ${cart
              .map(
                (l) => `
              <tr>
                <td><div class="row"><div class="thumb">${productImage({ id: l.product_id, name: l.name, image_url: l.image_url })}</div>
                  <div><a href="#/producto/${l.product_id}">${esc(l.name)}</a><div class="muted small">${esc(l.brand)}</div>
                  ${l.quantity > l.stock ? `<div class="stock-low">Solo hay ${l.stock} en stock</div>` : ''}</div></div></td>
                <td>${money(l.price)}</td>
                <td><input class="qty" type="number" min="1" max="${l.stock}" value="${l.quantity}" data-qty="${l.product_id}" aria-label="Cantidad"></td>
                <td class="right">${money(Number(l.price) * l.quantity)}</td>
                <td><button class="btn-secondary btn-sm" data-remove="${l.product_id}" title="Quitar">✕</button></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
      <aside class="card">
        <h2>Resumen</h2>
        <div class="summary-line summary-total"><span>Total</span><span>${money(total)}</span></div>
        <p class="muted small">El precio final lo calcula el servidor al confirmar el pedido.</p>
        <a class="btn btn-block ${stockProblems.length ? 'hidden' : ''}" href="#/checkout">Continuar compra</a>
        ${stockProblems.length ? '<p class="stock-low">Ajusta las cantidades sin stock para continuar.</p>' : ''}
        <p><a href="#/">Seguir comprando</a></p>
      </aside>
    </div>`;

  app.querySelectorAll('[data-qty]').forEach((input) =>
    input.addEventListener('change', () => {
      const id = Number(input.dataset.qty);
      const quantity = Math.max(1, Math.floor(Number(input.value) || 1));
      saveCart(getCart().map((l) => (l.product_id === id ? { ...l, quantity } : l)));
      viewCart();
    })
  );
  app.querySelectorAll('[data-remove]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.remove);
      saveCart(getCart().filter((l) => l.product_id !== id));
      viewCart();
    })
  );
}

function viewLogin(query) {
  const next = query.get('next') || '#/';
  app.innerHTML = `
    <div class="card form-narrow">
      <h1>Iniciar sesión</h1>
      <form id="login-form" novalidate>
        <div class="form-msg"></div>
        <div class="field"><label for="email">Correo</label><input id="email" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
        <button class="btn-block" type="submit">Ingresar</button>
      </form>
      <p class="muted small">¿No tienes cuenta? <a href="#/registro?next=${encodeURIComponent(next)}">Regístrate</a></p>
      <p class="muted small">Cuenta de prueba (Falametro): carlos.mendoza@gmail.com / Cliente12345</p>
    </div>`;
  const form = document.getElementById('login-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withBusy(form, async () => {
      try {
        const data = await api(`/orgs/${slug}/customers/login`, { method: 'POST', body: readForm(form) });
        setSession(data);
        renderHeader();
        toast(`Hola, ${data.customer.first_name}`);
        location.hash = next;
      } catch (err) {
        showFormError(form, err);
      }
    });
  });
}

function viewRegister(query) {
  const next = query.get('next') || '#/';
  app.innerHTML = `
    <div class="card form-narrow">
      <h1>Crear cuenta</h1>
      <form id="register-form" novalidate>
        <div class="form-msg"></div>
        <div class="grid-2">
          <div class="field"><label for="first_name">Nombres</label><input id="first_name" name="first_name" maxlength="80" required></div>
          <div class="field"><label for="last_name">Apellidos</label><input id="last_name" name="last_name" maxlength="80" required></div>
        </div>
        <div class="grid-2">
          <div class="field"><label for="document_number">DNI</label><input id="document_number" name="document_number" inputmode="numeric" maxlength="8" pattern="\\d{8}" required></div>
          <div class="field"><label for="phone">Celular (opcional)</label><input id="phone" name="phone" inputmode="tel" maxlength="15"></div>
        </div>
        <div class="field"><label for="email">Correo</label><input id="email" name="email" type="email" maxlength="100" autocomplete="email" required></div>
        <div class="field"><label for="password">Contraseña (mínimo 8 caracteres)</label><input id="password" name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></div>
        <button class="btn-block" type="submit">Registrarme</button>
      </form>
      <p class="muted small">¿Ya tienes cuenta? <a href="#/login?next=${encodeURIComponent(next)}">Inicia sesión</a></p>
    </div>`;
  const form = document.getElementById('register-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withBusy(form, async () => {
      try {
        const data = await api(`/orgs/${slug}/customers/register`, { method: 'POST', body: readForm(form) });
        setSession(data);
        renderHeader();
        toast('¡Cuenta creada! Bienvenido(a)');
        location.hash = next;
      } catch (err) {
        if (err.status === 409) err.message = 'Ya existe una cuenta con ese correo o DNI en esta tienda';
        showFormError(form, err);
      }
    });
  });
}

/** Formulario de nueva dirección (se usa en checkout y en "Mi cuenta"). */
function addressFormHtml(id) {
  return `
    <form id="${id}" novalidate>
      <div class="form-msg"></div>
      <div class="grid-2">
        <div class="field"><label>Nombre (ej. Casa, Trabajo)</label><input name="label" maxlength="50" required></div>
        <div class="field"><label>Distrito</label><input name="district" maxlength="80" required></div>
      </div>
      <div class="field"><label>Dirección</label><input name="street" maxlength="200" required placeholder="Av. Ejército 123"></div>
      <div class="grid-2">
        <div class="field"><label>Ciudad</label><input name="city" maxlength="80" required value="Arequipa"></div>
        <div class="field"><label>Referencia (opcional)</label><input name="reference" maxlength="255"></div>
      </div>
      <label class="checkbox"><input type="checkbox" name="is_default" data-type="bool"> Usar como dirección principal</label>
      <p><button type="submit">Guardar dirección</button></p>
    </form>`;
}

async function viewCheckout() {
  if (!requireLogin()) return;
  const cart = getCart();
  if (cart.length === 0) {
    location.hash = '#/carrito';
    return;
  }
  const addresses = await meApi('/addresses');
  const defaultId = (addresses.find((a) => a.is_default) || addresses[0] || {}).id;
  const total = cart.reduce((sum, l) => sum + Number(l.price) * l.quantity, 0);

  app.innerHTML = `
    <h1>Finalizar compra</h1>
    <div class="layout-checkout">
      <div class="card stack">
        <h2>1. Dirección de envío</h2>
        <div id="address-list">
          ${
            addresses.length
              ? addresses
                  .map(
                    (a) => `
            <label class="address-option">
              <input type="radio" name="address_id" value="${a.id}" ${a.id === defaultId ? 'checked' : ''}>
              <span><b>${esc(a.label)}</b>${a.is_default ? ' <span class="muted small">(principal)</span>' : ''}<br>
              ${esc(a.street)}, ${esc(a.district)}, ${esc(a.city)}${a.reference ? `<br><span class="muted small">Ref: ${esc(a.reference)}</span>` : ''}</span>
            </label>`
                  )
                  .join('')
              : '<p class="muted">Aún no tienes direcciones. Agrega una para continuar.</p>'
          }
        </div>
        <details ${addresses.length ? '' : 'open'}>
          <summary>+ Agregar nueva dirección</summary>
          <div style="margin-top:1rem">${addressFormHtml('address-form')}</div>
        </details>
      </div>
      <aside class="card">
        <h2>2. Resumen</h2>
        ${cart.map((l) => `<div class="summary-line"><span>${l.quantity} × ${esc(l.name)}</span><span>${money(Number(l.price) * l.quantity)}</span></div>`).join('')}
        <div class="summary-line summary-total"><span>Total</span><span>${money(total)}</span></div>
        <div id="order-msg"></div>
        <button class="btn-block" id="confirm-btn" ${addresses.length ? '' : 'disabled'}>Confirmar pedido</button>
        <p class="muted small">Después de confirmar podrás pagar con tarjeta, Yape, Plin o transferencia (simulado).</p>
      </aside>
    </div>`;

  const form = document.getElementById('address-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withBusy(form, async () => {
      try {
        await meApi('/addresses', { method: 'POST', body: readForm(form) });
        toast('Dirección guardada');
        viewCheckout();
      } catch (err) {
        showFormError(form, err);
      }
    });
  });

  const confirmBtn = document.getElementById('confirm-btn');
  confirmBtn.addEventListener('click', async () => {
    const selected = app.querySelector('input[name="address_id"]:checked');
    const msg = document.getElementById('order-msg');
    if (!selected) {
      msg.innerHTML = '<div class="alert alert-error">Elige una dirección de envío</div>';
      return;
    }
    confirmBtn.disabled = true;
    try {
      const order = await meApi('/orders', {
        method: 'POST',
        body: {
          address_id: Number(selected.value),
          items: getCart().map((l) => ({ product_id: l.product_id, quantity: l.quantity })),
        },
      });
      saveCart([]);
      toast(`Pedido #${order.id} creado. Ahora puedes pagarlo.`);
      location.hash = `#/pedido/${order.id}`;
    } catch (err) {
      msg.innerHTML = errorBox(err);
      confirmBtn.disabled = false;
    }
  });
}

async function viewOrders() {
  if (!requireLogin()) return;
  const orders = await meApi('/orders');
  app.innerHTML = `
    <h1>Mis pedidos</h1>
    ${
      orders.length
        ? `<div class="card table-wrap"><table>
            <thead><tr><th>Pedido</th><th>Fecha</th><th>Estado</th><th class="right">Total</th><th></th></tr></thead>
            <tbody>${orders
              .map(
                (o) => `<tr>
                  <td>#${o.id}</td><td>${formatDate(o.order_date || o.created)}</td><td>${statusBadge(o.current_status)}</td>
                  <td class="right">${money(o.total)}</td>
                  <td class="right"><a class="btn btn-sm ${o.current_status === 'PENDING' ? '' : 'btn-secondary'}" href="#/pedido/${o.id}">${o.current_status === 'PENDING' ? 'Pagar' : 'Ver'}</a></td>
                </tr>`
              )
              .join('')}</tbody></table></div>`
        : `<div class="card">Todavía no tienes pedidos. <a href="#/">Ir al catálogo</a></div>`
    }`;
}

/** Detalle del pedido + pago simulado + seguimiento. */
async function viewOrder(id) {
  if (!requireLogin()) return;
  const order = await meApi(`/orders/${encodeURIComponent(id)}`);
  const pending = order.current_status === 'PENDING';
  const a = order.address || {};
  app.innerHTML = `
    <p><a href="#/pedidos">← Mis pedidos</a></p>
    <div class="row between"><h1>Pedido #${order.id}</h1>${statusBadge(order.current_status)}</div>
    ${refundAlert(order.refund)}
    <div class="layout-checkout">
      <div class="stack">
        <div class="card table-wrap">
          <h2>Productos</h2>
          <table>
            <thead><tr><th>Producto</th><th>Precio</th><th>Cant.</th><th class="right">Subtotal</th></tr></thead>
            <tbody>${order.items
              .map(
                (i) => `<tr>
                  <td><div class="row"><div class="thumb">${productImage({ id: i.product_id, name: (i.product || {}).name, image_url: (i.product || {}).image_url })}</div>
                  ${esc((i.product || {}).name || `Producto ${i.product_id}`)}</div></td>
                  <td>${money(i.unit_price)}</td><td>${i.quantity}</td><td class="right">${money(i.subtotal)}</td>
                </tr>`
              )
              .join('')}</tbody>
          </table>
          <div class="summary-line summary-total"><span>Total</span><span>${money(order.total)}</span></div>
        </div>
        <div class="card">
          <h2>Seguimiento</h2>
          <ul class="timeline">
            ${order.tracking
              .map((t) => `<li><b>${esc(t.name || STATUS_NAMES[t.code])}</b> <span class="muted small">${formatDate(t.changed_at)}</span>${t.notes ? `<div class="small">${esc(t.notes)}</div>` : ''}</li>`)
              .join('')}
          </ul>
        </div>
      </div>
      <aside class="stack">
        ${
          pending
            ? `<div class="card">
                <h2>Pagar pedido</h2>
                <form id="pay-form">
                  <div class="form-msg"></div>
                  ${Object.entries(PAYMENT_NAMES)
                    .map(([code, name], i) => `<label class="address-option"><input type="radio" name="method" value="${code}" ${i === 0 ? 'checked' : ''}> ${name}</label>`)
                    .join('')}
                  <label class="checkbox small"><input type="checkbox" name="simulate_reject" data-type="bool"> Simular pago rechazado (para probar)</label>
                  <p><button class="btn-block" type="submit">Pagar ${money(order.total)}</button></p>
                  <p class="muted small">Pago simulado: no se cobra dinero real.</p>
                </form>
              </div>`
            : ''
        }
        <div class="card">
          <h3>Envío a</h3>
          <p><b>${esc(a.label)}</b><br>${esc(a.street)}, ${esc(a.district)}, ${esc(a.city)}</p>
        </div>
        ${
          order.payments.length
            ? `<div class="card"><h3>Pagos</h3>${order.payments
                .map(
                  (p) => `<div class="summary-line small"><span>${esc(PAYMENT_NAMES[p.method] || p.method)} · ${formatDate(p.paid_at)}<br><span class="muted">${esc(p.transaction_code)}</span></span>
                  <span class="status ${p.result === 'APPROVED' ? 'status-DELIVERED' : 'status-CANCELLED'}">${p.result === 'APPROVED' ? 'Aprobado' : 'Rechazado'}</span></div>`
                )
                .join('')}</div>`
            : ''
        }
      </aside>
    </div>`;

  const form = document.getElementById('pay-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      withBusy(form, async () => {
        try {
          const result = await meApi(`/orders/${order.id}/payments`, { method: 'POST', body: readForm(form) });
          if (result.payment.result === 'APPROVED') toast('¡Pago aprobado! Tu pedido está en preparación.');
          else toast('El pago fue rechazado. Intenta con otro método.', 'error');
          viewOrder(order.id);
        } catch (err) {
          showFormError(form, err);
        }
      });
    });
  }
}

async function viewAccount() {
  if (!requireLogin()) return;
  const [me, addresses] = await Promise.all([meApi(''), meApi('/addresses')]);
  app.innerHTML = `
    <h1>Mi cuenta</h1>
    <div class="grid-2">
      <div class="card">
        <h2>Mis datos</h2>
        <p><b>${esc(me.first_name)} ${esc(me.last_name)}</b></p>
        <p>DNI: ${esc(me.document_number)}<br>Correo: ${esc(me.email)}<br>Celular: ${esc(me.phone || '—')}</p>
        <p class="muted small">Cliente desde ${formatDate(me.created)}</p>
        <p><a class="btn btn-secondary" href="#/pedidos">Ver mis pedidos</a></p>
      </div>
      <div class="card">
        <h2>Mis direcciones</h2>
        ${
          addresses.length
            ? addresses
                .map((a) => `<p><b>${esc(a.label)}</b>${a.is_default ? ' <span class="status status-on">Principal</span>' : ''}<br>${esc(a.street)}, ${esc(a.district)}, ${esc(a.city)}</p>`)
                .join('')
            : '<p class="muted">No tienes direcciones guardadas.</p>'
        }
        <details><summary>+ Agregar dirección</summary><div style="margin-top:1rem">${addressFormHtml('account-address-form')}</div></details>
      </div>
    </div>`;
  const form = document.getElementById('account-address-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withBusy(form, async () => {
      try {
        await meApi('/addresses', { method: 'POST', body: readForm(form) });
        toast('Dirección guardada');
        viewAccount();
      } catch (err) {
        showFormError(form, err);
      }
    });
  });
}

// ---------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------
async function router() {
  const { parts, query } = parseHash();
  const [page, id] = parts;
  app.innerHTML = '<div class="loading">Cargando...</div>';
  window.scrollTo(0, 0);
  try {
    if (!page) await viewCatalog(query);
    else if (page === 'producto' && id) await viewProduct(id);
    else if (page === 'carrito') await viewCart();
    else if (page === 'login') viewLogin(query);
    else if (page === 'registro') viewRegister(query);
    else if (page === 'checkout') await viewCheckout();
    else if (page === 'pedidos') await viewOrders();
    else if (page === 'pedido' && id) await viewOrder(id);
    else if (page === 'cuenta') await viewAccount();
    else app.innerHTML = '<div class="card"><h1>Página no encontrada</h1><a href="#/">Volver al inicio</a></div>';
  } catch (err) {
    if (err.status === 401) return; // meApi ya redirigió al login
    app.innerHTML = `${errorBox(err)}<p><a href="#/">Volver al inicio</a></p>`;
  }
}

(async function init() {
  await loadOrganizations();
  renderHeader();
  window.addEventListener('hashchange', router);
  router();
})();
