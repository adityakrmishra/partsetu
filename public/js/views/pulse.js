// "How would you know it is working?" Every number is computed from the requests themselves.
import { $, api, html, rupees, minutes } from '../ui.js';
import { t } from '../i18n.js';

let root;
let data;
let includeSample = true;
let baseline = 48;

export async function show(container) {
  root = container;
  await refresh();
}

export async function refresh() {
  if (!root?.isConnected) return;
  data = await api(`/api/metrics?sample=${includeSample ? 1 : 0}&baseline=${baseline}`);
  draw();
}
export const redraw = () => draw();

const shown = (m) => (m != null && m < 1 ? '<1 min' : minutes(m));
const tile = (label, value, note) => html`<div class="tile"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;

function draw() {
  if (!root?.isConnected) return;
  const max = Math.max(60, ...data.recent.map((r) => r.minutes));
  root.innerHTML = html`
  <h1>${t('nav_pulse')}</h1>
  <div class="row wrap controls">
    <label class="check"><input type="checkbox" data-action="sample" ${includeSample ? 'checked' : ''}> Include sample history (${data.sampleRequests} requests)</label>
    <label class="check">Compare with waiting
      <select data-action="baseline">${[[24, '1 day'], [48, '2 days'], [96, '4 days']].map(([h, label]) => html`<option value="${h}" ${h === baseline ? 'selected' : ''}>${label}</option>`)}</select>
      for the usual purchase
    </label>
  </div>
  <div class="tiles">
    ${tile('Time to first “yes”', shown(data.medianMinToYes), 'median')}
    ${tile('SOS to part in hand', shown(data.medianMinToPart), 'median')}
    ${tile('Requests filled', data.fillRate == null ? 'n/a' : `${data.fillRate}%`, `${data.filled} parts delivered`)}
    ${tile('Downtime avoided', `${data.hoursSaved.toLocaleString('en-IN')} h`, `estimate against ${data.baselineHours} h wait`)}
    ${tile('Money saved', rupees(data.rupeesSaved), `estimate at each request’s loss per hour${includeSample && data.sampleRequests ? ', mostly sample data' : ''}`)}
  </div>
  <section class="card">
    <h2>Minutes from SOS to part, last ${data.recent.length} filled</h2>
    ${data.recent.length === 0 ? html`<p class="help">No filled requests yet. Raise an SOS and complete it.</p>` : html`
    <div class="bars">
      ${data.recent.map((r) => html`
      <div class="bar ${r.sample ? 'sample' : ''}" title="${r.part}: ${r.minutes} min">
        <span class="bar-label mono">${r.part.split(' · ')[0]}</span>
        <span class="bar-track"><span style="width:${Math.max(3, (r.minutes / max) * 100).toFixed(1)}%"></span></span>
        <b>${r.minutes || '<1'}</b>
      </div>`)}
    </div>
    <p class="help">Faded bars are sample history. Solid bars are requests made in this sandbox.</p>`}
  </section>
  <div class="two">
    <section class="card">
      <h2>Demand nobody could meet</h2>
      <p class="help">What local dealers should start stocking.</p>
      ${data.unmet.length === 0 ? html`<p>None so far.</p>` : html`<ul class="plain">${data.unmet.map((u) => html`<li><span class="mono">${u.part}</span><b>${u.count}×</b></li>`)}</ul>`}
    </section>
    <section class="card">
      <h2>Health of the shared register</h2>
      <ul class="plain">
        <li><span>Stock lines available</span><b>${data.stock.total}</b></li>
        <li><span>Confirmed in the last 7 days</span><b>${data.stock.fresh}</b></li>
        <li><span>Learned from replies, no data entry</span><b>${data.stock.learnedFromReplies}</b></li>
      </ul>
    </section>
  </div>`.toString();
}

export const actions = {
  async sample(el) { includeSample = el.checked; await refresh(); },
  async baseline(el) { baseline = Number(el.value); await refresh(); },
};
