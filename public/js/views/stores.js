// Turning a paper register or a messy spreadsheet into private, searchable stock.
import { $, api, html, toast, shrinkPhoto, rupees } from '../ui.js';
import { t } from '../i18n.js';

let root;
let items = [];
let draft = null;
let source = 'upload';
let photoReader = false;
const SOURCES = { sample: 'Sample data', upload: 'From your list', manual: 'Typed', photo: 'From photo', reply: 'Learned from your reply' };

export async function show(container) {
  root = container;
  draft = null;
  const [stock, me] = await Promise.all([api('/api/stock'), api('/api/me')]);
  items = stock;
  photoReader = me.photoReader;
  draw();
}

export async function refresh() {
  if (!root?.isConnected) return;
  items = await api('/api/stock');
  draw();
}
export const redraw = () => draw();

const age = (at) => {
  const days = Math.floor((Date.now() - at) / 86400000);
  return days <= 0 ? 'today' : `${days} d ago`;
};

function draw() {
  if (!root?.isConnected) return;
  const typed = $('#lines', root)?.value ?? '';
  root.innerHTML = html`
  <h1>${t('nav_stores')}</h1>
  <p class="notice">🔒 <b>Private.</b> Nobody can browse this list. You are asked only when a neighbour needs a part that matches, and your name is shown only if you say yes and they choose you.</p>

  <section class="card">
    <h2>Add stock the way you already keep it</h2>
    <div class="add-grid">
      <form class="stack" data-action="read-text">
        <label class="field">Type or paste, one part per line
          <textarea id="lines" name="text" rows="5" placeholder="6204 zz 6 nos&#10;V belt B42 x3&#10;contactor 25A 230V, 2 pcs">${typed}</textarea>
        </label>
        <button class="btn primary" type="submit">Read these lines</button>
      </form>
      <div class="stack">
        <label class="field file">📄 Upload Excel (.xlsx) or CSV<input type="file" accept=".xlsx,.csv,text/csv" data-action="file"></label>
        <p class="help">Any column order. Try the <a href="/samples/store-register.xlsx" download>sample Excel</a> or <a href="/samples/store-register.csv" download>sample CSV</a>.</p>
        ${photoReader ? html`<label class="field file">📷 Photo of the paper register<input type="file" accept="image/*" data-action="photo"></label>` : html`<p class="help">Photo reading of paper registers is off on this server (it needs a free AI key).</p>`}
        <p class="help">No list at all? Just answer alerts. Every “yes” and “no” is remembered, so the register builds itself.</p>
      </div>
    </div>
  </section>

  ${draft && html`
  <section class="card" id="review">
    <h2>Check before saving: ${draft.length} lines</h2>
    <div class="table-wrap"><table class="review-table">
      <thead><tr><th>Save</th><th>As written</th><th>Read as</th><th>Qty</th><th></th></tr></thead>
      <tbody>${draft.map((r, i) => html`
        <tr class="${r.status}">
          <td><input type="checkbox" data-row="${i}" ${r.status === 'unread' ? '' : 'checked'} aria-label="save line ${i + 1}"></td>
          <td class="mono">${r.text}</td>
          <td>${r.status === 'unread' ? 'Not recognised' : html`<b>${r.categoryLabel}</b> <span class="mono">${r.summary}</span>`}</td>
          <td><input type="number" class="qty-input" data-qty="${i}" value="${r.qty}" min="0" aria-label="quantity"></td>
          <td><span class="badge q-${r.status}">${{ good: 'Clear', check: 'Check', unread: 'Words only' }[r.status]}</span></td>
        </tr>`)}
      </tbody>
    </table></div>
    <div class="row"><button type="button" class="btn go" data-action="save">Save ticked lines</button><button type="button" class="btn ghost" data-action="discard">Discard</button></div>
  </section>`}

  <section class="card">
    <h2>In your stores (${items.filter((i) => i.qty > 0).length})</h2>
    ${items.length === 0 ? html`<p class="help">Nothing yet. Orange City starts empty on purpose: add a few lines above, or answer an alert.</p>` : html`
    <div class="table-wrap"><table>
      <thead><tr><th>Part</th><th>Qty</th><th>Price</th><th>Source</th><th></th></tr></thead>
      <tbody>${items.map((s) => html`
        <tr class="${s.qty ? '' : 'zero'}">
          <td><span class="mono">${s.summary}</span></td>
          <td>${s.qty || 'none'}</td>
          <td>${s.price != null ? rupees(s.price) : ''}</td>
          <td>${SOURCES[s.source]}, ${age(s.confirmedAt)}</td>
          <td><button type="button" class="link danger" data-action="remove" data-id="${s.id}">Remove</button></td>
        </tr>`)}
      </tbody>
    </table></div>`}
  </section>`.toString();
}

async function review(request, from) {
  source = from;
  draft = await request;
  if (!draft.length) { draft = null; toast('No lines found.'); }
  draw();
  $('#review', root)?.scrollIntoView({ behavior: 'smooth' });
}

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export const actions = {
  'read-text': (el) => review(api('/api/stock/preview', { text: new FormData(el).get('text') }), 'manual'),
  async file(el) {
    const file = el.files[0];
    if (!file) return;
    if (file.size > 2_000_000) { toast('Keep the file under 2 MB.'); return; }
    await review(api('/api/stock/preview', { name: file.name, file: await toBase64(file) }), 'upload');
  },
  async photo(el) {
    if (!el.files[0]) return;
    toast('Reading the photo…');
    await review(api('/api/stock/photo', { image: await shrinkPhoto(el.files[0], 1600) }), 'photo');
  },
  discard() { draft = null; draw(); },
  async save() {
    const picked = draft
      .map((r, i) => ({ ...r, qty: Number($(`[data-qty="${i}"]`, root).value), keep: $(`[data-row="${i}"]`, root).checked }))
      .filter((r) => r.keep);
    if (!picked.length) { toast('Tick at least one line.'); return; }
    const { saved } = await api('/api/stock', { items: picked.map(({ text, qty, price }) => ({ text, qty, price })), source });
    draft = null;
    if ($('#lines', root)) $('#lines', root).value = '';
    await refresh();
    toast(`${saved} lines saved to your private stores.`);
  },
  async remove(el) {
    await api(`/api/stock/${el.dataset.id}`, undefined, 'DELETE');
    await refresh();
  },
};
