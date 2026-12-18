// Live view of one SOS: replies, confirmation, pickup code and the restart.
import { $, api, html, toast, clock, duration, rupees, setServerTime, skew, tickTimers } from '../ui.js';
import { t, sourceName } from '../i18n.js';
import { radar } from '../radar.js';

let root;
let id;
let view;
let simulating = false;

export async function show(container, params, requestId) {
  root = container;
  id = requestId;
  view = null;
  root.innerHTML = '<p class="help">…</p>';
  await refresh();
}

export async function refresh() {
  if (!root?.isConnected) return;
  view = await api(`/api/requests/${id}`);
  setServerTime(view.serverNow);
  draw();
}

export const redraw = () => view && draw();

const STEPS = ['searching', 'offered', 'confirmed', 'picked_up', 'done'];

function alertCard(a, n) {
  const open = ['searching', 'offered'].includes(view.status);
  return html`
  <li class="source s-${a.status} v-${a.verdict}" id="source-${n}">
    <span class="num">${n}</span>
    <div class="source-main">
      <div class="source-title">
        <strong>${sourceName(a)}</strong>
        <span class="status s-${a.status}">${t(`st_${a.status}`)}</span>
      </div>
      <div class="meta"><span>${a.km} ${t('km')}</span><span>${t('t_round', { n: a.wave })}</span></div>
      ${a.offer ? html`
        <div class="offer">
          <p><span class="badge v-${a.verdict}">${t(`v_${a.verdict}`)}</span> <strong class="mono">${a.offer.summary}</strong></p>
          <div class="meta">
            <span>${t('s_pieces', { n: a.offer.qty })}</span>
            ${a.offer.price != null && html`<span>${rupees(a.offer.price)}</span>`}
            <span>${a.offer.mode === 'lend' ? t('s_lend') : t('s_sell')}</span>
            <span><b>${t('t_restart')} ${clock(a.offer.restartAt - skew)}</b></span>
          </div>
          ${a.reasons.slice(0, 3).map((r) => html`<p class="reason r-${r.level}">${r.level === 'same' ? t('r_same') : r.text}</p>`)}
          ${a.offer.photo && html`<img class="proof" src="${a.offer.photo}" alt="Photo of the part sent by the source">`}
        </div>` : a.reasons.length > 0 && html`<p class="reason r-${a.reasons[0].level}">${a.reasons[0].level === 'same' ? t('r_same') : a.reasons[0].text}</p>`}
      <div class="row wrap">
        ${open && a.status === 'yes' && html`<button type="button" class="btn go" data-action="confirm" data-alert="${a.id}">${t('t_confirm')}</button>`}
        ${a.status !== 'released' && a.status !== 'no' && view.status !== 'done' && view.status !== 'cancelled' && html`
          <button type="button" class="btn ${a.status === 'yes' || a.status === 'chosen' ? '' : 'outline'}" data-action="phone" data-token="${a.token}" data-name="${sourceName(a)}">📱 ${t('t_phone')}</button>`}
        ${a.map && html`<a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${a.map.lat},${a.map.lng}">${t('t_directions')}</a>`}
      </div>
    </div>
  </li>`;
}

function head() {
  const step = STEPS.indexOf(view.status);
  const open = ['searching', 'offered', 'confirmed', 'picked_up'].includes(view.status);
  return html`
  <section class="card status-card st-${view.status}">
    <div>
      <p class="help mono">${view.summary} × ${view.qty}</p>
      <h1>${t(`t_${view.status}`)}</h1>
      ${view.status === 'searching' && view.nextWaveAt && html`<p>${t('t_widen')} <b data-until="${view.nextWaveAt}"></b></p>`}
    </div>
    ${open && html`<div class="timer"><span>${t('t_down_for')}</span><strong data-since="${view.createdAt}"></strong></div>`}
    ${step >= 0 && html`<ol class="progress">${STEPS.map((s, i) => html`<li class="${i <= step ? 'on' : ''}" aria-label="${t(`t_${s}`)}"></li>`)}</ol>`}
  </section>`;
}

function outcome() {
  if (view.status === 'confirmed') {
    return html`
    <section class="card code-card">
      <div><h2>${t('t_code')}</h2><p class="help">${t('t_code_help')}</p></div>
      <strong class="code">${view.pickupCode}</strong>
      <button type="button" class="btn go" data-action="received">✔ ${t('t_fitted')}</button>
    </section>`;
  }
  if (view.status === 'picked_up') {
    return html`<section class="card code-card"><button type="button" class="btn go big" data-action="received">✔ ${t('t_fitted')}</button></section>`;
  }
  if (view.status === 'done') {
    const down = view.doneAt - view.createdAt;
    return html`
    <section class="card done-card">
      <div class="stats">
        <div><span>${t('t_found_in')}</span><strong>${duration(view.firstYesAt - view.createdAt)}</strong></div>
        <div><span>${t('t_total')}</span><strong>${duration(down)}</strong></div>
      </div>
      ${view.loanDue && !view.returnedAt && html`
        <p class="notice warn">${t('t_return_due', { date: new Date(view.loanDue).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) })}</p>
        <button type="button" class="btn" data-action="returned">${t('t_returned')}</button>`}
      ${view.returnedAt && html`<p class="notice good">${t('t_returned_done')}</p>`}
      <a class="btn primary" href="#/pulse">${t('nav_pulse')} →</a>
    </section>`;
  }
  return '';
}

function draw() {
  if (!root?.isConnected) return;
  const open = ['searching', 'offered'].includes(view.status);
  const order = { chosen: 0, yes: 1, seen: 2, sent: 2, no: 3, released: 4 };
  const numbered = view.alerts.map((a, i) => ({ a, n: i + 1 }));
  const sorted = [...numbered].sort((x, y) => order[x.a.status] - order[y.a.status] || x.n - y.n);
  root.innerHTML = html`
  ${head()}
  ${outcome()}
  ${view.followUpId && html`<p class="notice warn"><a href="#/r/${view.followUpId}">${t('t_followup')}</a></p>`}
  ${open && html`
  <section class="demo-hint">
    <p>${t('t_demo_hint')}</p>
    <button type="button" class="btn outline" data-action="simulate" ${simulating ? 'disabled' : ''}>▶ ${t('t_simulate')}</button>
  </section>`}
  <div class="grid">
    <div>
      <div class="card map-card">${radar(view.alerts)}</div>
      <div class="card">
        <h2>${t('t_timeline')}</h2>
        <ol class="timeline">${view.events.map((e) => html`<li class="e-${e.kind}"><time>${clock(e.at - skew)}</time> ${e.text}</li>`)}</ol>
      </div>
    </div>
    <ol class="sources">${sorted.map(({ a, n }) => alertCard(a, n))}</ol>
  </div>
  ${['searching', 'offered', 'confirmed'].includes(view.status) && html`<p class="center"><button type="button" class="link danger" data-action="cancel">${t('t_cancel')}</button></p>`}
  `.toString();
  tickTimers();
}

export function openPhone(token, name) {
  const drawer = $('#drawer');
  drawer.innerHTML = html`
    <div class="phone-head"><span>Supplier’s phone: <b>${name}</b></span><button type="button" data-close aria-label="Close">✕</button></div>
    <div class="phone"><iframe src="/s/${token}" title="Supplier view"></iframe></div>
    <div class="phone-scan"><img src="/api/qr?data=${encodeURIComponent(`${location.origin}/s/${token}`)}" alt="QR code for this supplier link" width="76" height="76"><span>${t('t_scan')}</span></div>`.toString();
  drawer.hidden = false;
  document.body.classList.add('with-drawer');
  drawer.onclick = (e) => { if (e.target.closest('[data-close]')) closePhone(); };
}

export function closePhone() {
  $('#drawer').hidden = true;
  $('#drawer').innerHTML = '';
  document.body.classList.remove('with-drawer');
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Demo only: play the suppliers through the same public reply API a real phone would use. */
async function simulate() {
  simulating = true;
  draw();
  const current = id;
  try {
    let yes = 0;
    for (const a of view.alerts.filter((x) => ['sent', 'seen'].includes(x.status))) {
      await pause(900);
      if (current !== id || yes >= 2) break;
      await api(`/api/s/${a.token}`).catch(() => {});
      await pause(900);
      const has = a.verdict !== 'ask';
      await api(`/api/s/${a.token}/reply`, has
        ? { answer: 'yes', qty: view.qty, readyMin: yes ? 30 : 0, mode: a.type === 'factory' ? 'lend' : 'sell' }
        : { answer: 'no' }).catch(() => {});
      if (has) yes += 1;
      await refresh();
    }
  } finally {
    simulating = false;
    if (current === id) await refresh();
  }
}

export const actions = {
  async confirm(el) {
    closePhone();
    await api(`/api/requests/${id}/confirm`, { alertId: Number(el.dataset.alert) });
    await refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  async received() {
    closePhone();
    await api(`/api/requests/${id}/received`, {});
    await refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  async returned() {
    await api(`/api/requests/${id}/returned`, {});
    await refresh();
  },
  async cancel() {
    closePhone();
    await api(`/api/requests/${id}/cancel`, {});
    await refresh();
    toast(t('t_cancelled'));
  },
  phone: (el) => openPhone(el.dataset.token, el.dataset.name),
  simulate,
  'focus-source'(el) {
    const card = $(`#source-${el.dataset.n}`, root);
    card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card?.classList.add('flash');
    setTimeout(() => card?.classList.remove('flash'), 1400);
  },
};
