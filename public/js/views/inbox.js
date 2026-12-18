// A firm's private inbox: alerts arrive live and ring. Reached only through its own link.
import { $, api, html, toast } from '../ui.js';
import { t, lang, setLang, LANG_NAMES } from '../i18n.js';

let root;
let token;
let data;
let audio = null;
let known = null;
let problem = '';

export async function show(container, inboxToken) {
  root = container;
  token = inboxToken;
  await refresh();
  const events = new EventSource(`/api/f/${token}/events`);
  events.onmessage = () => refresh();
}

async function refresh() {
  try {
    data = await api(`/api/f/${token}`);
    problem = '';
  } catch (error) {
    problem = error.message;
    data = null;
  }
  const fresh = data?.alerts.filter((a) => a.status === 'sent' || a.status === 'chosen') ?? [];
  const keys = fresh.map((a) => `${a.token}:${a.status}`);
  if (known && keys.some((k) => !known.has(k))) ring();
  known = new Set([...(known ?? []), ...keys]);
  draw();
}

function ring() {
  document.title = '⚠ PartSetu';
  navigator.vibrate?.([300, 150, 300]);
  if (!audio) return;
  for (const [delay, pitch] of [[0, 880], [0.25, 1175], [0.5, 880], [0.75, 1175]]) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = pitch;
    volume.gain.value = 0.25;
    tone.connect(volume).connect(audio.destination);
    tone.start(audio.currentTime + delay);
    tone.stop(audio.currentTime + delay + 0.2);
  }
}

const action = (a) => ({ yes: t('i_waiting'), chosen: t('i_chosen') }[a.status] ?? t('i_answer'));

function draw() {
  const typed = $('#stock-lines', root)?.value ?? '';
  root.innerHTML = html`
  <main class="supplier">
    <header class="supplier-head">
      <img src="/icon.svg" alt="" width="30" height="30"><b>PartSetu</b>
      <span class="langs">${Object.entries(LANG_NAMES).map(([code, name]) => html`<button type="button" data-f="lang" data-lang="${code}" class="${code === lang ? 'on' : ''}">${name}</button>`)}</span>
    </header>
    ${problem && html`<p class="notice warn">${problem}</p>`}
    ${data && html`
      <h1>${t('i_title')}</h1>
      <p><b>${data.name}</b> · ${data.area}</p>
      <p class="help">${t('i_keep')}</p>
      <button type="button" class="btn ${audio ? 'outline' : 'primary'} big" data-f="sound">🔔 ${audio ? t('i_on') : t('i_sound')}</button>
      <div class="inbox-list">
        ${data.alerts.length === 0 ? html`<div class="final"><p>${t('i_none')}</p></div>` : data.alerts.map((a) => html`
          <a class="need-card inbox-item s-${a.status}" href="/s/${a.token}">
            <span class="urgent">⚠ ${t('s_title')}</span>
            <span class="part"><b>${t(`cat_${a.category}`)}</b> <span class="mono">${a.summary}</span></span>
            <span class="help">${t('s_pieces', { n: a.qty })} · ${t('s_away', { km: a.km, area: a.area })}</span>
            <span class="btn ${a.status === 'yes' ? 'outline' : 'go'} big">${action(a)}</span>
          </a>`)}
      </div>
      <form class="card stack" data-f="stock">
        <label class="field">${t('i_stock')}<textarea id="stock-lines" name="text" rows="3" placeholder="6205 2RS 10 nos&#10;V belt B-56 x4">${typed}</textarea></label>
        <button class="btn" type="submit">${t('i_save')}</button>
      </form>
      <p class="help center">${t('s_nologin')}</p>`}
  </main>`.toString();
}

export function bind(container) {
  container.addEventListener('click', (event) => {
    const el = event.target.closest('button[data-f]');
    if (!el) return;
    if (el.dataset.f === 'lang') { setLang(el.dataset.lang); draw(); }
    if (el.dataset.f === 'sound') {
      // Browsers allow sound only after a tap, so the ring has to be switched on by hand.
      audio = new AudioContext();
      ring();
      document.title = 'PartSetu';
      draw();
    }
  });
  container.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const { saved } = await api(`/api/f/${token}/stock`, { text: new FormData(event.target).get('text') });
      $('#stock-lines', root).value = '';
      await refresh();
      toast(t('i_saved', { n: saved, total: data.stockLines }));
    } catch (error) {
      toast(error.message);
    }
  });
}
