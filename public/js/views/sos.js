// The first screen: say what broke, check what was understood, see who can help, send SOS.
import { $, api, html, toast, clock, rupees } from '../ui.js';
import { t, lang, question, option, sourceName, freshLabel, SPEECH_LOCALE } from '../i18n.js';
import { radar } from '../radar.js';

const EXAMPLES = ['6205 2RS C3 bearing gaya, 2 nos', 'V belt B-56', 'M18 PNP NO sensor 24V', '5/2 valve 1/4 24V DC', '६२०५ बेअरिंग २ नग'];
const state = { text: '', part: null, preview: null, qty: 1, cost: 15000, skipped: new Set() };
let root;
let machines = [];
let requests = [];

export async function show(container, params) {
  root = container;
  [machines, requests] = await Promise.all([api('/api/machines'), api('/api/requests')]);
  const q = params.get('q');
  if (q) {
    reset(q);
    draw();
    await analyse();
  } else draw();
}

export const redraw = () => draw();

function reset(text) {
  Object.assign(state, { text, part: null, preview: null, qty: 1, skipped: new Set() });
}

async function analyse() {
  if (!state.text.trim()) { toast(t('hero_sub')); return; }
  state.part = await api('/api/understand', { text: state.text });
  state.qty = state.part.qty || 1;
  await refresh();
  $('#understood', root)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function refresh() {
  const { part } = state;
  state.preview = part.identified ? await api('/api/preview', { category: part.category, spec: part.spec, qty: state.qty }) : null;
  draw();
}

const verdictBadge = (c) => html`<span class="badge v-${c.verdict}">${t(`v_${c.verdict}`)}</span>`;

function sourceCard(c, i) {
  return html`
  <li class="source v-${c.verdict}" id="source-${i + 1}">
    <span class="num">${i + 1}</span>
    <div class="source-main">
      <div class="source-title"><strong>${sourceName(c)}</strong> ${verdictBadge(c)}</div>
      <div class="meta">
        <span>${c.km} ${t('km')}</span>
        <span class="fresh-${c.freshness.level}">${freshLabel(c.freshness)}</span>
        ${c.qtyListed != null && html`<span>${t('s_pieces', { n: c.qtyListed })}</span>`}
        ${c.price != null && html`<span>${rupees(c.price)}</span>`}
        ${c.lends && html`<span>${t('lends')}</span>`}
      </div>
      ${c.reasons.slice(0, 2).map((r) => html`<p class="reason r-${r.level}">${r.level === 'same' ? t('r_same') : r.text}</p>`)}
    </div>
    <div class="eta" title="Reply ${c.eta.reply} + pack ${c.eta.pack} + ride ${c.eta.ride} + handover ${c.eta.handover} minutes">
      <strong>~${c.etaMin}</strong><span>${t('min')}</span>
    </div>
  </li>`;
}

function understoodCard() {
  const { part } = state;
  if (!part) return '';
  const open = part.questions.filter((q) => !state.skipped.has(q.key));
  return html`
  <section class="card" id="understood">
    <h2>${t('understood')}</h2>
    <div class="spec-line"><span class="cat">${t(`cat_${part.category}`)}</span><strong class="mono">${part.summary}</strong></div>
    ${!part.identified && html`<p class="notice warn">${t('need_more')}</p>`}
    <div class="row">
      <label class="field small">${t('qty')}
        <span class="stepper">
          <button type="button" data-action="qty" data-step="-1" aria-label="less">−</button>
          <output>${state.qty}</output>
          <button type="button" data-action="qty" data-step="1" aria-label="more">+</button>
        </span>
      </label>
      <label class="field small">${t('cost_hr')}
        <input id="cost" type="number" min="0" step="1000" value="${state.cost}" inputmode="numeric">
      </label>
    </div>
    ${part.identified && open.map((q) => {
      const words = question(part.category, q);
      return html`
      <fieldset class="question">
        <legend>${words.ask}</legend>
        <p class="help">${words.help}</p>
        <div class="choices">
          ${q.options.map(([value, label]) => html`<button type="button" class="choice" data-action="answer" data-key="${q.key}" data-value="${value}">${option(part.category, q.key, value, label)}</button>`)}
          <button type="button" class="choice ghost" data-action="skip" data-key="${q.key}">${t('dont_know')}</button>
        </div>
      </fieldset>`;
    })}
  </section>`;
}

function results() {
  const p = state.preview;
  if (!p) return '';
  const best = p.candidates[0];
  const n = Math.min(3, p.candidates.length);
  return html`
  <section class="results">
    <div class="action-bar card">
      ${best ? html`
        <div class="promise">
          <span>${t('restart_by')}</span>
          <strong>${clock(Date.now() + best.etaMin * 60000)}</strong>
          <small>${t('if_confirmed')}</small>
        </div>` : html`<p class="notice warn">${t('none_found')}</p>`}
      <button type="button" class="btn sos" data-action="send">${best ? t('send_sos', { n }) : 'SOS'}</button>
      <p class="help">${t('privacy_line')}</p>
    </div>
    ${best && html`
    <div class="grid">
      <div class="card map-card">${radar(p.candidates)}</div>
      <div>
        <h2>${t('sources', { n: p.candidates.length })}</h2>
        <p class="help">${t('ranked')}</p>
        <ol class="sources">${p.candidates.map(sourceCard)}</ol>
      </div>
    </div>`}
    ${p.rejected.length > 0 && html`
    <details class="card rejected" open>
      <summary>${t('filtered', { n: p.rejected.length })}</summary>
      <ul>${p.rejected.map((r) => html`<li><span class="badge v-no">${t('v_no')}</span> <strong class="mono">${r.offered}</strong><span class="help"> ${r.name}, ${r.km} ${t('km')}. ${r.reason}</span></li>`)}</ul>
    </details>`}
  </section>`;
}

function draw() {
  if (!root?.isConnected) return;
  const focused = document.activeElement?.id;
  const speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  root.innerHTML = html`
  <section class="hero">
    <h1>${t('hero_title')}</h1>
    <p>${t('hero_sub')}</p>
    <form class="ask" data-action="analyse">
      <label class="sr-only" for="part-text">${t('hero_title')}</label>
      <input id="part-text" name="text" value="${state.text}" placeholder="${t('input_ph')}" autocomplete="off" maxlength="300">
      ${speech && html`<button type="button" class="btn mic" data-action="speak">🎤 <span>${t('speak')}</span></button>`}
      <button type="submit" class="btn primary">${t('find')}</button>
    </form>
    <div class="chips"><span>${t('try')}:</span>${EXAMPLES.map((e) => html`<button type="button" class="chip" data-action="example" data-text="${e}">${e}</button>`)}</div>
  </section>
  ${understoodCard()}
  ${results()}
  ${!state.part && html`
  <section>
    <h2>${t('machines_title')}</h2>
    <div class="machines">
      ${machines.map((m) => html`
      <article class="card machine">
        <h3>${m.name}</h3>
        ${m.parts.map((p) => html`
        <div class="machine-part">
          <button type="button" class="chip strong" data-action="example" data-text="${p.label}">${p.label}</button>
          <button type="button" class="link" data-action="sticker" data-text="${p.label}" data-machine="${m.name}">${t('sticker')}</button>
        </div>`)}
      </article>`)}
    </div>
  </section>`}
  ${requests.length > 0 && html`
  <section>
    <h2>${t('your_requests')}</h2>
    <ul class="request-list">
      ${requests.map((r) => html`<li><a href="#/r/${r.id}"><strong class="mono">${r.summary}</strong><span class="badge s-${r.status}">${t(`t_${r.status}`)}</span></a></li>`)}
    </ul>
  </section>`}
  `.toString();
  if (focused) $(`#${focused}`, root)?.focus();
}

function listen() {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Speech();
  rec.lang = SPEECH_LOCALE[lang];
  rec.interimResults = false;
  rec.onresult = async (e) => {
    reset(e.results[0][0].transcript);
    draw();
    await analyse().catch((err) => toast(err.message));
  };
  rec.onerror = () => toast('Could not hear you. Allow the microphone, or type it.');
  rec.start();
  toast(t('listening'));
}

function showSticker(text, machine) {
  const link = `${location.origin}/#/?q=${encodeURIComponent(text)}`;
  const modal = $('#modal');
  modal.innerHTML = html`
    <div class="sheet sticker">
      <p class="sticker-head">PartSetu SOS</p>
      <h3>${machine}</h3>
      <img src="/api/qr?data=${encodeURIComponent(link)}" alt="QR code that opens an SOS for this part" width="220" height="220">
      <p class="mono">${text}</p>
      <p class="help">Stick on the machine. Scan when it stops.</p>
      <div class="row center">
        <button type="button" class="btn primary" data-print>Print</button>
        <button type="button" class="btn" data-close>Close</button>
      </div>
    </div>`.toString();
  modal.hidden = false;
  modal.onclick = (e) => {
    if (e.target.closest('[data-print]')) window.print();
    if (e.target === modal || e.target.closest('[data-close]')) modal.hidden = true;
  };
}

export const actions = {
  async analyse(el) {
    reset(new FormData(el).get('text').trim());
    await analyse();
  },
  async example(el) {
    reset(el.dataset.text);
    draw();
    await analyse();
  },
  speak: listen,
  sticker: (el) => showSticker(el.dataset.text, el.dataset.machine),
  async qty(el) {
    state.qty = Math.min(999, Math.max(1, state.qty + Number(el.dataset.step)));
    state.cost = Number($('#cost', root)?.value ?? state.cost);
    await refresh();
  },
  async answer(el) {
    state.cost = Number($('#cost', root)?.value ?? state.cost);
    state.part.spec[el.dataset.key] = el.dataset.value;
    state.part.questions = state.part.questions.filter((q) => q.key !== el.dataset.key);
    await refresh();
    state.part.summary = state.preview?.summary ?? state.part.summary;
    draw();
  },
  skip(el) {
    state.skipped.add(el.dataset.key);
    draw();
  },
  'focus-source'(el) {
    const card = $(`#source-${el.dataset.n}`, root);
    card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card?.classList.add('flash');
    setTimeout(() => card?.classList.remove('flash'), 1400);
  },
  async send(el) {
    el.disabled = true;
    const { id } = await api('/api/requests', {
      category: state.part.category, spec: state.part.spec, qty: state.qty, raw: state.text,
      costPerHour: Number($('#cost', root)?.value ?? state.cost),
    });
    reset('');
    location.hash = `#/r/${id}`;
  },
};
