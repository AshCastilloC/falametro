/**
 * Panel de administración de Falametro.
 *
 * El usuario del panel inicia sesión con POST /api/auth/login; el token ya
 * indica su organización y su rol. Cada sección se muestra solo si su rol
 * tiene permiso (las mismas reglas que adminRoutes.js en el backend; el
 * backend las vuelve a validar, el front solo oculta lo que no se puede usar).
 *
 *   #/              resumen
 *   #/productos  #/categorias  #/vendedores   CRUD del catálogo
 *   #/pedidos  #/pedido/9                     pedidos y cambio de estado
 *   #/clientes                                clientes de la tienda
 */

const app = document.getElementById('app');
const dialog = document.getElementById('dialog');
const dialogBody = document.getElementById('dialog-body');

// ---------------------------------------------------------------------
// Sesión y permisos
// ---------------------------------------------------------------------
const SESSION_KEY = 'flm.admin';
const getSession = () => store.get(SESSION_KEY);
const role = () => ((getSession() || {}).user || {}).roles?.code;
const orgSlug = () => ((getSession() || {}).user || {}).organizations?.slug;

const ROLE_NAMES = {
  ADMIN: 'Administrador',
  CATALOG_MANAGER: 'Gestor de catálogo',
  ORDER_MANAGER: 'Gestor de pedidos',
  CUSTOMER_SUPPORT: 'Atención al cliente',
  AUDITOR: 'Auditor',
};
const PERMISSIONS = {
  catalogWrite: ['ADMIN', 'CATALOG_MANAGER'],
  customersRead: ['ADMIN', 'ORDER_MANAGER', 'CUSTOMER_SUPPORT', 'AUDITOR'],
  ordersRead: ['ADMIN', 'ORDER_MANAGER', 'CUSTOMER_SUPPORT', 'AUDITOR'],
  ordersWrite: ['ADMIN', 'ORDER_MANAGER'],
};
const can = (permission) => PERMISSIONS[permission].includes(role());

// Mismas transiciones que NEXT_STATUSES en orderService.js
const NEXT_STATUSES = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Llamada a /api/orgs/:slug/admin/...; si el token venció vuelve al login. */
async function adminApi(path, options = {}) {
  try {
    return await api(`/orgs/${orgSlug()}/admin${path}`, { ...options, token: getSession().token });
  } catch (err) {
    if (err.status === 401) {
      store.remove(SESSION_KEY);
      toast('Tu sesión expiró. Vuelve a ingresar.', 'error');
      start();
    }
    throw err;
  }
}

function logout() {
  store.remove(SESSION_KEY);
  // Si cambia el hash, el evento hashchange ya muestra el login; si no, se muestra aquí
  if (location.hash && location.hash !== '#/') location.hash = '#/';
  else start();
}

// ---------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------
function viewLogin() {
  document.getElementById('admin-nav').innerHTML = '';
  document.getElementById('org-name').innerHTML = 'Falametro<small>panel</small>';
  app.innerHTML = `
    <div class="card form-narrow">
      <h1>Panel de administración</h1>
      <p class="muted">Ingresa con tu usuario del panel. La organización y los permisos dependen de tu cuenta.</p>
      <form id="login-form" novalidate>
        <div class="form-msg"></div>
        <div class="field"><label for="email">Correo</label><input id="email" name="email" type="email" autocomplete="username" required></div>
        <div class="field"><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
        <button class="btn-block" type="submit">Ingresar</button>
      </form>
      <details class="small muted" style="margin-top:1rem">
        <summary>Cuentas de prueba (contraseña Admin12345)</summary>
        <ul>
          <li>admin@falametro.pe — Administrador</li>
          <li>jramirez@falametro.pe — Gestor de catálogo</li>
          <li>mtorres@falametro.pe — Gestor de pedidos</li>
          <li>lquispe@andesmarket.pe — Administrador de Andes Market</li>
        </ul>
      </details>
    </div>`;
  const form = document.getElementById('login-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withBusy(form, async () => {
      try {
        const data = await api('/auth/login', { method: 'POST', body: readForm(form) });
        store.set(SESSION_KEY, data);
        toast(`Bienvenido(a), ${data.user.full_name}`);
        start();
      } catch (err) {
        showFormError(form, err);
      }
    });
  });
}

// ---------------------------------------------------------------------
// Estructura del panel
// ---------------------------------------------------------------------
const MENU = [
  { href: '#/', label: 'Resumen', show: () => true },
  { href: '#/productos', label: 'Productos', show: () => true },
  { href: '#/categorias', label: 'Categorías', show: () => true },
  { href: '#/vendedores', label: 'Vendedores', show: () => true },
  { href: '#/pedidos', label: 'Pedidos', show: () => can('ordersRead') },
  { href: '#/clientes', label: 'Clientes', show: () => can('customersRead') },
];

function renderShell(content) {
  const current = '#/' + (parseHash().parts[0] || '');
  const active = current === '#/pedido' ? '#/pedidos' : current;
  app.innerHTML = `
    <div class="layout-side">
      <aside class="card side-menu">
        ${MENU.filter((m) => m.show())
          .map((m) => `<a href="${m.href}" class="${m.href === active ? 'active' : ''}">${m.label}</a>`)
          .join('')}
      </aside>
      <section id="content">${content}</section>
    </div>`;
  return document.getElementById('content');
}

function renderHeader() {
  const { user } = getSession();
  document.getElementById('org-name').innerHTML = `${esc(user.organizations.name)}<small>panel</small>`;
  document.title = `${user.organizations.name} - Panel`;
  document.getElementById('admin-nav').innerHTML = `
    <a href="index.html?org=${encodeURIComponent(user.organizations.slug)}" target="_blank" rel="noopener">Ver tienda ↗</a>
    <span class="small">${esc(user.full_name)} · ${esc(ROLE_NAMES[user.roles.code] || user.roles.code)}</span>
    <button class="link" id="logout-btn" type="button">Salir</button>`;
  document.getElementById('logout-btn').addEventListener('click', logout);
}

function openDialog(html) {
  dialogBody.innerHTML = html;
  dialog.showModal();
}
function closeDialog() {
  dialog.close();
}
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) closeDialog(); // clic fuera del cuadro
});

// ---------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------
async function viewDashboard() {
  const content = renderShell('<div class="loading">Cargando...</div>');
  const [products, categories, orders, customers] = await Promise.all([
    adminApi('/products'),
    adminApi('/categories'),
    can('ordersRead') ? adminApi('/orders') : Promise.resolve(null),
    can('customersRead') ? adminApi('/customers') : Promise.resolve(null),
  ]);
  const active = products.filter((p) => p.status === 1);
  const lowStock = active.filter((p) => p.stock <= 5);
  const kpi = (label, value, href) =>
    `<a class="card kpi" href="${href}" style="color:inherit;text-decoration:none"><div class="muted small">${label}</div><div class="value">${value}</div></a>`;

  let ordersHtml = '';
  if (orders) {
    const byStatus = {};
    orders.forEach((o) => (byStatus[o.current_status] = (byStatus[o.current_status] || 0) + 1));
    const sales = orders
      .filter((o) => ['PAID', 'SHIPPED', 'DELIVERED'].includes(o.current_status))
      .reduce((sum, o) => sum + Number(o.total), 0);
    ordersHtml = `
      ${kpi('Pedidos', orders.length, '#/pedidos')}
      ${kpi('Por pagar', byStatus.PENDING || 0, '#/pedidos')}
      ${kpi('Por enviar (pagados)', byStatus.PAID || 0, '#/pedidos')}
      ${kpi('Ventas cobradas', money(sales), '#/pedidos')}`;
  }

  content.innerHTML = `
    <h1>Resumen</h1>
    <div class="kpis">
      ${kpi('Productos activos', active.length, '#/productos')}
      ${kpi('Categorías', categories.filter((c) => c.status === 1).length, '#/categorias')}
      ${customers ? kpi('Clientes', customers.length, '#/clientes') : ''}
      ${ordersHtml}
    </div>
    ${
      lowStock.length
        ? `<div class="card" style="margin-top:1.5rem"><h2>Stock bajo (5 o menos)</h2>
           <table><thead><tr><th>Producto</th><th>Stock</th></tr></thead><tbody>
           ${lowStock.map((p) => `<tr><td>${esc(p.name)}</td><td class="stock-low">${p.stock}</td></tr>`).join('')}
           </tbody></table></div>`
        : ''
    }`;
}

// ---------------------------------------------------------------------
// CRUD genérico del catálogo (productos, categorías, vendedores)
// ---------------------------------------------------------------------
const RESOURCES = {
  productos: {
    path: '/products',
    title: 'Productos',
    singular: 'producto',
    columns: [
      { label: '', render: (p) => `<div class="thumb">${productImage(p)}</div>` },
      { label: 'Nombre', render: (p) => `<b>${esc(p.name)}</b><div class="muted small">${esc(p.brand)}</div>` },
      { label: 'Categoría', render: (p, ctx) => esc(ctx.categories[p.category_id] || p.category_id) },
      { label: 'Vendedor', render: (p, ctx) => esc(ctx.sellers[p.seller_id] || p.seller_id) },
      { label: 'Precio', render: (p) => money(p.price) },
      { label: 'Stock', render: (p) => `<span class="${p.stock <= 5 ? 'stock-low' : ''}">${p.stock}</span>` },
    ],
    // Las categorías y vendedores se cargan para los <select> y para mostrar nombres
    async context() {
      const [categories, sellers] = await Promise.all([adminApi('/categories'), adminApi('/sellers')]);
      return { categoryList: categories, sellerList: sellers, categories: byId(categories, 'name'), sellers: byId(sellers, 'business_name') };
    },
    fields: (ctx) => [
      { name: 'name', label: 'Nombre', required: true, max: 150 },
      { name: 'brand', label: 'Marca', required: true, max: 80 },
      { name: 'category_id', label: 'Categoría', required: true, type: 'select', dataType: 'int', options: ctx.categoryList.filter((c) => c.status === 1).map((c) => [c.id, c.name]) },
      { name: 'seller_id', label: 'Vendedor', required: true, type: 'select', dataType: 'int', options: ctx.sellerList.filter((s) => s.status === 1).map((s) => [s.id, s.business_name]) },
      { name: 'price', label: 'Precio (S/)', required: true, type: 'number', step: '0.01', min: 0, dataType: 'number' },
      { name: 'stock', label: 'Stock', type: 'number', step: '1', min: 0, dataType: 'int' },
      { name: 'image_url', label: 'Imagen (URL o ruta img/products/...)', max: 255, nullable: true },
      { name: 'description', label: 'Descripción', type: 'textarea', nullable: true },
    ],
  },
  categorias: {
    path: '/categories',
    title: 'Categorías',
    singular: 'categoría',
    columns: [
      { label: 'Nombre', render: (c) => `<b>${esc(c.name)}</b>` },
      { label: 'Descripción', render: (c) => esc(c.description || '—') },
    ],
    fields: () => [
      { name: 'name', label: 'Nombre', required: true, max: 80 },
      { name: 'description', label: 'Descripción', max: 255, type: 'textarea', nullable: true },
    ],
  },
  vendedores: {
    path: '/sellers',
    title: 'Vendedores',
    singular: 'vendedor',
    columns: [
      { label: 'Razón social', render: (s) => `<b>${esc(s.business_name)}</b>` },
      { label: 'RUC', render: (s) => esc(s.ruc) },
      { label: 'Correo', render: (s) => esc(s.email) },
      { label: 'Teléfono', render: (s) => esc(s.phone || '—') },
    ],
    fields: () => [
      { name: 'business_name', label: 'Razón social', required: true, max: 150 },
      { name: 'ruc', label: 'RUC (11 dígitos)', required: true, pattern: '\\d{11}', max: 11 },
      { name: 'email', label: 'Correo', required: true, type: 'email', max: 100 },
      { name: 'phone', label: 'Teléfono', max: 15, nullable: true },
    ],
  },
};

function byId(list, field) {
  return Object.fromEntries(list.map((x) => [x.id, x[field]]));
}

async function viewResource(key) {
  const res = RESOURCES[key];
  const content = renderShell('<div class="loading">Cargando...</div>');
  const [rows, ctx] = await Promise.all([adminApi(res.path), res.context ? res.context() : Promise.resolve({})]);
  const writable = can('catalogWrite');
  const showInactive = store.get(`flm.admin.inactive.${key}`, false);
  const visible = showInactive ? rows : rows.filter((r) => r.status === 1);

  content.innerHTML = `
    <div class="row between">
      <h1>${res.title}</h1>
      <div class="row">
        <label class="checkbox small"><input type="checkbox" id="toggle-inactive" ${showInactive ? 'checked' : ''}> Mostrar inactivos</label>
        ${writable ? `<button id="new-btn">+ Nuevo ${res.singular}</button>` : ''}
      </div>
    </div>
    ${writable ? '' : `<div class="alert alert-info">Tu rol solo puede ver ${res.title.toLowerCase()}. Para editarlos se necesita rol Administrador o Gestor de catálogo.</div>`}
    <div class="card table-wrap">
      <table>
        <thead><tr><th>ID</th>${res.columns.map((c) => `<th>${c.label}</th>`).join('')}<th>Estado</th>${writable ? '<th></th>' : ''}</tr></thead>
        <tbody>
          ${
            visible.length
              ? visible
                  .map(
                    (r) => `<tr class="${r.status === 1 ? '' : 'inactive'}">
                      <td>${r.id}</td>
                      ${res.columns.map((c) => `<td>${c.render(r, ctx)}</td>`).join('')}
                      <td>${r.status === 1 ? '<span class="status status-on">Activo</span>' : '<span class="status status-off">Inactivo</span>'}</td>
                      ${
                        writable
                          ? `<td><div class="row">
                              <button class="btn-secondary btn-sm" data-edit="${r.id}">Editar</button>
                              ${
                                r.status === 1
                                  ? `<button class="btn-danger btn-sm" data-delete="${r.id}">Desactivar</button>`
                                  : `<button class="btn-sm" data-restore="${r.id}">Reactivar</button>`
                              }
                            </div></td>`
                          : ''
                      }
                    </tr>`
                  )
                  .join('')
              : `<tr><td colspan="${res.columns.length + 3}" class="muted">No hay registros.</td></tr>`
          }
        </tbody>
      </table>
    </div>
    <p class="muted small">Desactivar es un borrado lógico (status = 0): el registro se oculta de la tienda pero no se pierde.</p>`;

  document.getElementById('toggle-inactive').addEventListener('change', (e) => {
    store.set(`flm.admin.inactive.${key}`, e.target.checked);
    viewResource(key);
  });
  if (!writable) return;

  document.getElementById('new-btn').addEventListener('click', () => openResourceForm(key, ctx, null));
  content.querySelectorAll('[data-edit]').forEach((btn) =>
    btn.addEventListener('click', () => openResourceForm(key, ctx, rows.find((r) => r.id === Number(btn.dataset.edit))))
  );
  content.querySelectorAll('[data-delete]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const row = rows.find((r) => r.id === Number(btn.dataset.delete));
      if (!confirm(`¿Desactivar este ${res.singular}? Dejará de verse en la tienda.`)) return;
      try {
        await adminApi(`${res.path}/${row.id}`, { method: 'DELETE' });
        toast(`${capitalize(res.singular)} desactivado(a)`);
        viewResource(key);
      } catch (err) {
        toast(err.message, 'error');
      }
    })
  );
  content.querySelectorAll('[data-restore]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await adminApi(`${res.path}/${btn.dataset.restore}`, { method: 'PUT', body: { status: 1 } });
        toast(`${capitalize(res.singular)} reactivado(a)`);
        viewResource(key);
      } catch (err) {
        toast(err.message, 'error');
      }
    })
  );
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Formulario de crear/editar en un cuadro de diálogo. */
function openResourceForm(key, ctx, row) {
  const res = RESOURCES[key];
  const fields = res.fields(ctx);
  const value = (f) => (row && row[f.name] !== null && row[f.name] !== undefined ? row[f.name] : '');
  const input = (f) => {
    const common = `id="f-${f.name}" name="${f.name}" ${f.required ? 'required' : ''} ${f.dataType ? `data-type="${f.dataType}"` : ''} ${
      f.nullable && row ? 'data-nullable' : ''
    }`;
    if (f.type === 'select') {
      return `<select ${common}><option value="">Elige...</option>${f.options
        .map(([id, name]) => `<option value="${id}" ${String(value(f)) === String(id) ? 'selected' : ''}>${esc(name)}</option>`)
        .join('')}</select>`;
    }
    if (f.type === 'textarea') return `<textarea ${common}>${esc(value(f))}</textarea>`;
    return `<input ${common} type="${f.type || 'text'}" value="${esc(value(f))}" ${f.max ? `maxlength="${f.max}"` : ''} ${
      f.step ? `step="${f.step}"` : ''
    } ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.pattern ? `pattern="${f.pattern}"` : ''}>`;
  };

  openDialog(`
    <h2>${row ? `Editar ${res.singular} #${row.id}` : `Nuevo ${res.singular}`}</h2>
    <form id="resource-form" novalidate>
      <div class="form-msg"></div>
      ${fields.map((f) => `<div class="field"><label for="f-${f.name}">${f.label}${f.required ? ' *' : ''}</label>${input(f)}</div>`).join('')}
      <div class="row" style="justify-content:flex-end">
        <button type="button" class="btn-secondary" id="cancel-btn">Cancelar</button>
        <button type="submit">Guardar</button>
      </div>
    </form>`);
  document.getElementById('cancel-btn').addEventListener('click', closeDialog);
  const form = document.getElementById('resource-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withBusy(form, async () => {
      try {
        const body = readForm(form);
        if (row) await adminApi(`${res.path}/${row.id}`, { method: 'PUT', body });
        else await adminApi(res.path, { method: 'POST', body });
        closeDialog();
        toast(row ? 'Cambios guardados' : `${capitalize(res.singular)} creado(a)`);
        viewResource(key);
      } catch (err) {
        if (err.status === 409) err.message = 'Ya existe un registro con esos datos (nombre o RUC repetido)';
        showFormError(form, err);
      }
    });
  });
}

// ---------------------------------------------------------------------
// Pedidos
// ---------------------------------------------------------------------
async function viewOrders(query) {
  const content = renderShell('<div class="loading">Cargando...</div>');
  const [orders, customers] = await Promise.all([adminApi('/orders'), adminApi('/customers')]);
  const names = Object.fromEntries(customers.map((c) => [c.id, `${c.first_name} ${c.last_name}`]));
  const filter = query.get('estado') || '';
  const visible = filter ? orders.filter((o) => o.current_status === filter) : orders;

  content.innerHTML = `
    <div class="row between">
      <h1>Pedidos</h1>
      <select id="status-filter" style="width:auto">
        <option value="">Todos los estados</option>
        ${Object.entries(STATUS_NAMES).map(([code, name]) => `<option value="${code}" ${filter === code ? 'selected' : ''}>${name}</option>`).join('')}
      </select>
    </div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Pedido</th><th>Cliente</th><th>Fecha</th><th>Estado</th><th class="right">Total</th><th></th></tr></thead>
        <tbody>
          ${
            visible.length
              ? visible
                  .map(
                    (o) => `<tr>
                      <td>#${o.id}</td><td>${esc(names[o.customer_id] || `Cliente ${o.customer_id}`)}</td>
                      <td>${formatDate(o.order_date || o.created)}</td><td>${statusBadge(o.current_status)}</td>
                      <td class="right">${money(o.total)}</td>
                      <td class="right"><a class="btn btn-secondary btn-sm" href="#/pedido/${o.id}">Ver</a></td>
                    </tr>`
                  )
                  .join('')
              : '<tr><td colspan="6" class="muted">No hay pedidos.</td></tr>'
          }
        </tbody>
      </table>
    </div>`;
  document.getElementById('status-filter').addEventListener('change', (e) => {
    location.hash = e.target.value ? `#/pedidos?estado=${e.target.value}` : '#/pedidos';
  });
}

async function viewOrder(id) {
  const content = renderShell('<div class="loading">Cargando...</div>');
  const [order, customers] = await Promise.all([adminApi(`/orders/${encodeURIComponent(id)}`), adminApi('/customers')]);
  const customer = customers.find((c) => c.id === order.customer_id) || {};
  const next = NEXT_STATUSES[order.current_status] || [];
  const a = order.address || {};
  // Lo que se devolvería si se cancela ahora (pagos aprobados)
  const approved = order.payments.filter((p) => p.result === 'APPROVED');
  const paidAmount = approved.reduce((sum, p) => sum + Number(p.amount), 0);
  const paidMethods = [...new Set(approved.map((p) => PAYMENT_NAMES[p.method] || p.method))].join(', ');

  content.innerHTML = `
    <p><a href="#/pedidos">← Pedidos</a></p>
    <div class="row between"><h1>Pedido #${order.id}</h1>${statusBadge(order.current_status)}</div>
    ${refundAlert(order.refund, 'admin')}
    <div class="grid-2">
      <div class="card">
        <h3>Cliente</h3>
        <p><b>${esc(customer.first_name)} ${esc(customer.last_name)}</b><br>DNI ${esc(customer.document_number)}<br>${esc(customer.email)}<br>${esc(customer.phone || '')}</p>
        <h3>Envío</h3>
        <p>${esc(a.label)}: ${esc(a.street)}, ${esc(a.district)}, ${esc(a.city)}${a.reference ? `<br><span class="muted small">Ref: ${esc(a.reference)}</span>` : ''}</p>
      </div>
      <div class="card">
        <h3>Cambiar estado</h3>
        ${
          !can('ordersWrite')
            ? '<p class="muted">Tu rol solo puede ver pedidos.</p>'
            : next.length
              ? `<form id="status-form">
                  <div class="form-msg"></div>
                  <div class="field"><label for="code">Nuevo estado</label>
                    <select id="code" name="code">${next.map((c) => `<option value="${c}">${STATUS_NAMES[c]}</option>`).join('')}</select></div>
                  <div id="cancel-info" class="alert alert-info small hidden">
                    ${
                      approved.length
                        ? `Al cancelar se registrará la <b>devolución de ${money(paidAmount)}</b> al cliente por ${esc(paidMethods)}, y los productos volverán al stock.`
                        : 'El cliente todavía no pagó: no hay dinero que devolver. Los productos volverán al stock.'
                    }
                  </div>
                  <div class="field"><label for="notes">Nota (opcional)</label><input id="notes" name="notes" maxlength="255" placeholder="Ej. Enviado con Olva Courier"></div>
                  <button type="submit">Actualizar estado</button>
                </form>
                ${order.current_status === 'PENDING' ? '<p class="muted small">Normalmente el pedido pasa a Pagado cuando el cliente paga en la tienda.</p>' : ''}`
              : '<p class="muted">Este pedido ya está cerrado: no admite más cambios.</p>'
        }
      </div>
    </div>
    <div class="card table-wrap" style="margin-top:1.5rem">
      <h2>Productos</h2>
      <table>
        <thead><tr><th>Producto</th><th>Precio</th><th>Cant.</th><th class="right">Subtotal</th></tr></thead>
        <tbody>${order.items
          .map((i) => `<tr><td>${esc((i.product || {}).name || `Producto ${i.product_id}`)}</td><td>${money(i.unit_price)}</td><td>${i.quantity}</td><td class="right">${money(i.subtotal)}</td></tr>`)
          .join('')}</tbody>
      </table>
      <div class="summary-line summary-total"><span>Total</span><span>${money(order.total)}</span></div>
    </div>
    <div class="grid-2" style="margin-top:1.5rem">
      <div class="card">
        <h2>Historial</h2>
        <ul class="timeline">${order.tracking
          .map((t) => `<li><b>${esc(t.name || STATUS_NAMES[t.code])}</b> <span class="muted small">${formatDate(t.changed_at)}</span>${t.notes ? `<div class="small">${esc(t.notes)}</div>` : ''}</li>`)
          .join('')}</ul>
      </div>
      <div class="card">
        <h2>Pagos</h2>
        ${
          order.payments.length
            ? order.payments
                .map(
                  (p) => `<div class="summary-line small"><span>${esc(PAYMENT_NAMES[p.method] || p.method)} · ${money(p.amount)}<br><span class="muted">${esc(p.transaction_code)} · ${formatDate(p.paid_at)}</span></span>
                  <span class="status ${p.result === 'APPROVED' ? 'status-DELIVERED' : 'status-CANCELLED'}">${p.result === 'APPROVED' ? 'Aprobado' : 'Rechazado'}</span></div>`
                )
                .join('')
            : '<p class="muted">Sin pagos registrados.</p>'
        }
      </div>
    </div>`;

  const form = document.getElementById('status-form');
  if (form) {
    const select = document.getElementById('code');
    const toggleInfo = () => document.getElementById('cancel-info').classList.toggle('hidden', select.value !== 'CANCELLED');
    select.addEventListener('change', toggleInfo);
    toggleInfo();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = readForm(form);
      const question = approved.length
        ? `¿Cancelar este pedido? Se devolverán ${money(paidAmount)} al cliente. No se puede deshacer.`
        : '¿Cancelar este pedido? No se puede deshacer.';
      if (body.code === 'CANCELLED' && !confirm(question)) return;
      withBusy(form, async () => {
        try {
          await adminApi(`/orders/${order.id}/status`, { method: 'POST', body });
          toast(`Pedido #${order.id}: ${STATUS_NAMES[body.code]}`);
          viewOrder(order.id);
        } catch (err) {
          showFormError(form, err);
        }
      });
    });
  }
}

// ---------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------
async function viewCustomers() {
  const content = renderShell('<div class="loading">Cargando...</div>');
  const customers = await adminApi('/customers');
  content.innerHTML = `
    <h1>Clientes</h1>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>ID</th><th>Nombre</th><th>DNI</th><th>Correo</th><th>Celular</th><th>Registro</th><th>Estado</th></tr></thead>
        <tbody>${customers
          .map(
            (c) => `<tr class="${c.status === 1 ? '' : 'inactive'}"><td>${c.id}</td><td>${esc(c.first_name)} ${esc(c.last_name)}</td><td>${esc(c.document_number)}</td>
              <td>${esc(c.email)}</td><td>${esc(c.phone || '—')}</td><td>${formatDate(c.created)}</td>
              <td>${c.status === 1 ? '<span class="status status-on">Activo</span>' : '<span class="status status-off">Inactivo</span>'}</td></tr>`
          )
          .join('')}</tbody>
      </table>
    </div>`;
}

// ---------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------
async function router() {
  if (!getSession()) return viewLogin();
  const { parts, query } = parseHash();
  const [page, id] = parts;
  window.scrollTo(0, 0);
  try {
    if (!page) await viewDashboard();
    else if (RESOURCES[page]) await viewResource(page);
    else if (page === 'pedidos' && can('ordersRead')) await viewOrders(query);
    else if (page === 'pedido' && id && can('ordersRead')) await viewOrder(id);
    else if (page === 'clientes' && can('customersRead')) await viewCustomers();
    else renderShell('<div class="card"><h1>Sección no disponible</h1><p>No existe o tu rol no tiene acceso.</p></div>');
  } catch (err) {
    if (err.status === 401) return;
    const content = document.getElementById('content');
    (content || app).innerHTML = `${errorBox(err)}<p><a href="#/">Volver al resumen</a></p>`;
  }
}

function start() {
  if (getSession()) renderHeader();
  router();
}

window.addEventListener('hashchange', router);
start();
