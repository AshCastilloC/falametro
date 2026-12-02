/**
 * Utilidades compartidas por la tienda (tienda.js) y el panel (admin.js).
 * Sin frameworks: fetch + plantillas de texto.
 */

const API_BASE = '/api';

/** Error de la API con su código HTTP y el detalle por campo (400 de validación). */
class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * Llama a la API y devuelve el JSON. Lanza ApiError si la respuesta no es 2xx.
 *   api('/orgs/falametro/products')
 *   api('/auth/login', { method: 'POST', body: { email, password } })
 */
async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (err) {
    throw new ApiError(0, 'No se pudo conectar con el servidor. ¿Está corriendo npm run dev?');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, (data && data.error) || `Error ${res.status}`, data && data.details);
  }
  return data;
}

/** Escapa texto antes de meterlo en HTML (evita XSS con datos de la BD o del usuario). */
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const moneyFormat = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
function money(value) {
  return moneyFormat.format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
}

const STATUS_NAMES = {
  PENDING: 'Pendiente',
  PAID: 'Pagado',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};
function statusBadge(code) {
  return `<span class="status status-${esc(code)}">${esc(STATUS_NAMES[code] || code || '—')}</span>`;
}

const PAYMENT_NAMES = { CARD: 'Tarjeta', YAPE: 'Yape', PLIN: 'Plin', TRANSFER: 'Transferencia' };

/**
 * Aviso de devolución de un pedido cancelado que ya estaba pagado.
 * refund viene de la API: { amount, methods: ['PLIN'], status: 'IN_PROCESS' }
 */
function refundAlert(refund, who = 'customer') {
  if (!refund) return '';
  const methods = refund.methods.map((m) => PAYMENT_NAMES[m] || m).join(', ');
  return who === 'admin'
    ? `<div class="alert alert-info"><b>Devolución pendiente:</b> se deben devolver ${money(refund.amount)} al cliente por ${esc(methods)}.</div>`
    : `<div class="alert alert-info"><b>Tu pedido fue cancelado.</b> Te devolveremos ${money(refund.amount)} por ${esc(methods)}, el mismo medio con el que pagaste.</div>`;
}

/** Imagen de relleno (SVG) para productos sin foto: inicial del nombre sobre un color. */
function placeholderImage(name, id) {
  const colors = ['#1f7a4d', '#1565c0', '#6a1b9a', '#c62828', '#ef6c00', '#00838f', '#4e342e'];
  const color = colors[(Number(id) || 0) % colors.length];
  const letter = (String(name || '?').trim()[0] || '?').toUpperCase();
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">` +
    `<rect width="400" height="300" fill="${color}"/>` +
    `<text x="200" y="190" font-family="Segoe UI, Arial" font-size="140" font-weight="700" fill="rgba(255,255,255,0.9)" text-anchor="middle">${esc(letter)}</text>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/**
 * <img> del producto. image_url en la BD es una ruta relativa (img/products/x.jpg):
 * si el archivo existe en public/ se muestra; si no, se usa el relleno.
 */
function productImage(product, cls = 'product-img') {
  const fallback = placeholderImage(product.name, product.id);
  const url = product.image_url || '';
  const src = /^https?:\/\//.test(url) ? url : url ? '/' + url.replace(/^\/+/, '') : fallback;
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(product.name)}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'">`;
}

/** Mensaje flotante temporal. */
function toast(message, type = 'ok') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = type === 'error' ? 'error' : '';
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.hidden = true), 3500);
}

/** HTML de un error de la API (incluye la lista de campos inválidos si viene). */
function errorBox(err) {
  const details = Array.isArray(err.details)
    ? `<ul>${err.details.map((d) => `<li><b>${esc(d.field)}</b>: ${esc(d.message)}</li>`).join('')}</ul>`
    : '';
  return `<div class="alert alert-error">${esc(err.message || 'Ocurrió un error')}${details}</div>`;
}

/**
 * Lee un <form> y devuelve un objeto. Respeta los tipos con data-type:
 *   data-type="int" | "number" | "bool". Los campos vacíos opcionales se omiten
 *   (o se mandan como null si el input tiene data-nullable, útil al editar).
 */
function readForm(form) {
  const data = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    const type = el.dataset.type;
    if (type === 'bool') {
      data[el.name] = el.checked;
      continue;
    }
    if (el.type === 'radio' && !el.checked) continue;
    const raw = el.value.trim();
    if (raw === '') {
      if (el.dataset.nullable !== undefined) data[el.name] = null;
      continue;
    }
    data[el.name] = type === 'int' || type === 'number' ? Number(raw) : raw;
  }
  return data;
}

/** Muestra un error (o lo quita) en el contenedor .form-msg de un formulario. */
function showFormError(form, err) {
  const box = form.querySelector('.form-msg');
  if (box) box.innerHTML = err ? errorBox(err) : '';
  else if (err) toast(err.message, 'error');
}

/** Deshabilita el botón submit mientras corre la acción (evita doble envío). */
async function withBusy(form, fn) {
  const btn = form.querySelector('[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    return await fn();
  } finally {
    if (btn) btn.disabled = false;
  }
}

/** Lectura/escritura segura en localStorage (puede fallar en modo privado). */
const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* sin almacenamiento: la sesión dura solo mientras la pestaña esté abierta */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignorar */
    }
  },
};

/** Parte la ruta del hash: "#/producto/3?x=1" -> { parts: ['producto','3'], query: URLSearchParams } */
function parseHash() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, qs] = hash.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(qs || '') };
}
