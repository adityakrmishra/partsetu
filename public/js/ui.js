// Small helpers shared by every screen. `html` escapes everything that is interpolated.

class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const render = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(render).join('') : v instanceof Safe ? v.s : esc(v));

export function html(strings, ...values) {
  return new Safe(values.reduce((out, v, i) => out + render(v) + strings[i + 1], strings[0]));
}

export const $ = (selector, root = document) => root.querySelector(selector);

export async function api(path, body, method) {
  const response = await fetch(path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No connection. Try again.');
  return data;
}

let toastTimer;
export function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

export const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const clock = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const duration = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m}:${String(s % 60).padStart(2, '0')}`;
};
export const minutes = (m) => (m == null ? 'n/a' : m < 90 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`);

// Keeps running timers current without redrawing the screen.
export let skew = 0;
export const setServerTime = (serverNow) => { skew = serverNow - Date.now(); };
export function tickTimers() {
  const now = Date.now() + skew;
  for (const el of document.querySelectorAll('[data-since]')) el.textContent = duration(now - Number(el.dataset.since));
  for (const el of document.querySelectorAll('[data-until]')) el.textContent = `${Math.max(0, Math.ceil((Number(el.dataset.until) - now) / 1000))} s`;
}

export async function shrinkPhoto(file, max = 900) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}
