// Who is in the cluster (counts only) and how a new firm joins.
import { $, api, html, toast } from '../ui.js';
import { t } from '../i18n.js';

let root;
let data;
let spot = null;
let joined = null;

export async function show(container) {
  root = container;
  spot = null;
  joined = null;
  data = await api('/api/network');
  draw();
}
export const redraw = () => draw();

const inboxCard = (name, token, note) => html`
  <section class="card inbox-card">
    <img src="/api/qr?data=${encodeURIComponent(`${location.origin}/f/${token}`)}" alt="QR code for the inbox" width="120" height="120">
    <div>
      <h2>${name}: private inbox</h2>
      <p class="help">${note}</p>
      <a class="btn outline" href="/f/${token}" target="_blank" rel="noopener">Open inbox</a>
    </div>
  </section>`;

function draw() {
  if (!root?.isConnected) return;
  const areas = [...new Set(data.groups.map((g) => g.area))].sort();
  const n = (area, type) => data.groups.find((g) => g.area === area && g.type === type)?.n || '';
  root.innerHTML = html`
  <h1>${t('nav_network')}</h1>
  <p>${data.total} firms in this sandbox. Only counts are shown: there is no directory to browse and no stock to scrape.</p>
  <section class="card">
    <div class="table-wrap"><table>
      <thead><tr><th>Area</th><th>Factories</th><th>Dealers</th><th>Repair shops</th></tr></thead>
      <tbody>${areas.map((a) => html`<tr><td>${a}</td><td>${n(a, 'factory')}</td><td>${n(a, 'dealer')}</td><td>${n(a, 'repair')}</td></tr>`)}</tbody>
    </table></div>
  </section>
  ${joined && inboxCard(joined.name, joined.inbox, 'This is this firm’s private inbox. Open it on their phone: alerts ring there.')}
  <section class="card">
    <h2>Join a firm to the network</h2>
    <p class="help">Takes a minute. No stock list is needed to start.</p>
    <form class="stack narrow" data-action="join">
      <label class="field">Firm name<input name="name" required maxlength="60"></label>
      <label class="field">Area<input name="area" required maxlength="40" placeholder="Hingna MIDC"></label>
      <label class="field">We are a<select name="type"><option value="factory">Factory</option><option value="dealer">Dealer</option><option value="repair">Repair shop</option></select></label>
      <fieldset><legend>Parts we deal in (dealers and repair shops)</legend>
        <div class="choices">${[['bearing', 'Bearings'], ['vbelt', 'V-belts'], ['sensor', 'Sensors'], ['valve', 'Valves'], ['contactor', 'Contactors'], ['oilseal', 'Oil seals'], ['other', 'Other']].map(([v, label]) => html`<label class="choice radio"><input type="checkbox" name="categories" value="${v}"><span>${label}</span></label>`)}</div>
      </fieldset>
      <div class="row">
        <button type="button" class="btn outline" data-action="locate">📍 Use my location</button>
        <span class="help" id="spot">${spot ? `${spot.lat.toFixed(4)}, ${spot.lng.toFixed(4)}` : `Otherwise placed next to ${data.me.area}.`}</span>
      </div>
      <button class="btn primary" type="submit">Join</button>
    </form>
  </section>
  ${data.sampleInbox && inboxCard('Sample dealer on Hingna Road', data.sampleInbox, 'Try it: scan with your phone, turn on the ring, then raise a bearing SOS here.')}`.toString();
}

export const actions = {
  locate() {
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        spot = { lat: coords.latitude, lng: coords.longitude };
        $('#spot', root).textContent = `${spot.lat.toFixed(4)}, ${spot.lng.toFixed(4)}`;
      },
      () => toast('Location not shared. Using a spot nearby.'),
    );
  },
  async join(el) {
    const f = new FormData(el);
    const { inbox } = await api('/api/network', {
      name: f.get('name'), area: f.get('area'), type: f.get('type'), categories: f.getAll('categories'),
      lat: spot?.lat ?? data.me.lat + 0.004, lng: spot?.lng ?? data.me.lng + 0.004,
    });
    joined = { name: f.get('name'), inbox };
    toast(`${f.get('name')} joined. It can now receive alerts.`);
    data = await api('/api/network');
    draw();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
};
