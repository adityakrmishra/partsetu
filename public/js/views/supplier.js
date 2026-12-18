// What a supplier sees after tapping the WhatsApp link. No account, three big buttons.
import { $, api, html, toast, shrinkPhoto } from '../ui.js';
import { t, lang, setLang, LANG_NAMES } from '../i18n.js';

let root;
let token;
let data;
let form = null; // null = the three buttons, otherwise the reply form
let problem = '';
let signature = '';

export async function show(container, linkToken) {
  root = container;
  token = linkToken;
  await refresh(true);
  const events = new EventSource(`/api/s/${token}/events`);
  events.onmessage = () => refresh();
}

async function refresh(force) {
  try {
    data = await api(`/api/s/${token}`);
    problem = '';
  } catch (error) {
    problem = error.message;
    data = null;
  }
  // Redraw only when something changed, so typing is never interrupted.
  const next = JSON.stringify([data?.status, data?.requestStatus, data?.handedOver, problem]);
  if (force || next !== signature) {
    signature = next;
    draw();
  }
}

function body() {
  if (problem) return html`<p class="notice warn">${problem}</p>`;
  if (data.status === 'chosen') {
    if (data.handedOver || data.requestStatus === 'done') return html`<div class="final good"><b>✓</b><p>${t('s_done')}</p></div>`;
    if (data.requestStatus === 'cancelled') return html`<p class="notice">${t('s_closed')}</p>`;
    return html`
      <h2>${t('s_chosen', { name: data.requester })}</h2>
      <p>${t('s_code')}</p>
      <form data-s="handover" class="stack">
        <input name="code" class="code-input" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="0000" required aria-label="${t('t_code')}">
        <button class="btn go big" type="submit">${t('s_handover')}</button>
      </form>`;
  }
  if (data.status === 'released' || !['searching', 'offered'].includes(data.requestStatus)) return html`<div class="final"><p>${t('s_closed')}</p></div>`;
  if (data.status === 'yes') return html`<div class="final good"><b>✓</b><p>${t('s_waiting')}</p><p class="mono">${data.offer.summary}</p></div>`;
  if (data.status === 'no') return html`<div class="final"><p>${t('s_noted')}</p></div>`;
  return form ? replyForm() : buttons();
}

const buttons = () => html`
  <div class="stack">
    <button type="button" class="btn go big" data-s="choose" data-answer="yes">✔ ${t('s_yes')}</button>
    <button type="button" class="btn big" data-s="choose" data-answer="similar">≈ ${t('s_similar')}</button>
    <button type="button" class="btn outline big" data-s="no">✕ ${t('s_no')}</button>
  </div>`;

const pick = (name, options, selected) => html`
  <div class="choices">
    ${options.map(([value, label]) => html`<label class="choice radio"><input type="radio" name="${name}" value="${value}" ${String(value) === String(selected) ? 'checked' : ''}><span>${label}</span></label>`)}
  </div>`;

function replyForm() {
  return html`
  <form data-s="reply" class="stack">
    ${form.answer === 'similar' && html`
      <label class="field">${t('s_type')}<input name="text" value="${form.text}" required maxlength="120" autocomplete="off" placeholder="6205 ZZ"></label>
      ${form.rejected && html`<p class="notice bad"><b>${t('s_wont_fit')}.</b> ${form.rejected}</p>`}`}
    <fieldset><legend>${t('s_ready')}</legend>${pick('readyMin', [[0, t('s_now')], [30, t('s_30')], [120, t('s_120')], [1440, t('s_tom')]], form.readyMin)}</fieldset>
    <label class="field">${t('s_howmany')}<input name="qty" type="number" min="1" max="999" value="${form.qty}" inputmode="numeric"></label>
    ${data.canLend && html`<fieldset>${pick('mode', [['lend', t('s_lend')], ['sell', t('s_sell')]], form.mode)}</fieldset>`}
    <label class="field">${t('s_price')}<input name="price" type="number" min="0" value="${form.price}" inputmode="numeric"></label>
    <label class="field file">📷 ${t('s_photo')}<input type="file" accept="image/*" data-s="photo"></label>
    ${form.photo && html`<img class="proof" src="${form.photo}" alt="">`}
    <button class="btn go big" type="submit">${t('s_send')}</button>
    <button class="link" type="button" data-s="back">${t('s_back')}</button>
  </form>`;
}

function draw() {
  root.innerHTML = html`
  <main class="supplier">
    <header class="supplier-head">
      <img src="/icon.svg" alt="" width="30" height="30"><b>PartSetu</b>
      <span class="langs">${Object.entries(LANG_NAMES).map(([code, name]) => html`<button type="button" data-s="lang" data-lang="${code}" class="${code === lang ? 'on' : ''}">${name}</button>`)}</span>
    </header>
    ${data && html`
    <section class="need-card">
      <p class="urgent">⚠ ${t('s_title')}</p>
      <p class="help">${t('s_away', { km: data.km, area: data.requesterArea })}</p>
      <p class="label">${t('s_need')}</p>
      <p class="part"><b>${data.categoryLabel[lang]}</b><span class="mono">${data.summary}</span></p>
      <p class="qty">${t('s_pieces', { n: data.qty })}</p>
      ${data.record && html`<p class="record"><b>${t('s_record')}:</b> <span class="mono">${data.record.summary}</span> (${t('s_pieces', { n: data.record.qty })}) <span class="badge v-${data.record.verdict}">${t(`v_${data.record.verdict}`)}</span></p>`}
    </section>`}
    <section class="reply">${body()}</section>
    <p class="help center">${t('s_nologin')}</p>
  </main>`.toString();
}

function capture() {
  const el = $('form[data-s=reply]', root);
  if (!el || !form) return;
  for (const [key, value] of new FormData(el)) if (typeof value === 'string') form[key] = value;
}

async function send(payload) {
  const result = await api(`/api/s/${token}/reply`, payload);
  if (payload.answer === 'similar' && !result.accepted) {
    form.rejected = result.reason;
    draw();
    return;
  }
  form = null;
  await refresh(true);
}

export function bind(container) {
  container.addEventListener('click', async (event) => {
    const el = event.target.closest('button[data-s]');
    if (!el || el.type === 'submit') return;
    const kind = el.dataset.s;
    try {
      if (kind === 'lang') { capture(); setLang(el.dataset.lang); draw(); }
      if (kind === 'choose') {
        form = { answer: el.dataset.answer, text: '', readyMin: 0, qty: data.qty, mode: data.canLend ? 'lend' : 'sell', price: data.record?.price ?? '', photo: null, rejected: '' };
        draw();
      }
      if (kind === 'back') { form = null; draw(); }
      if (kind === 'no') { el.disabled = true; await send({ answer: 'no' }); }
    } catch (error) {
      toast(error.message);
    }
  });
  container.addEventListener('change', async (event) => {
    if (event.target.dataset.s !== 'photo' || !event.target.files[0]) return;
    capture();
    try {
      form.photo = await shrinkPhoto(event.target.files[0]);
      draw();
    } catch {
      toast('Could not read that photo.');
    }
  });
  container.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      if (event.target.dataset.s === 'handover') {
        await api(`/api/s/${token}/handover`, { code: new FormData(event.target).get('code') });
        await refresh(true);
      } else {
        capture();
        await send(form);
      }
    } catch (error) {
      toast(error.message);
    }
  });
}
