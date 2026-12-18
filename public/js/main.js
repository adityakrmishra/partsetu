// Routing and the page frame.
import { $, api, html, toast, tickTimers } from './ui.js';
import { t, lang, setLang, LANG_NAMES } from './i18n.js';
import * as sos from './views/sos.js';
import * as track from './views/track.js';
import * as stores from './views/stores.js';
import * as network from './views/network.js';
import * as pulse from './views/pulse.js';
import * as how from './views/how.js';
import * as supplier from './views/supplier.js';
import * as inbox from './views/inbox.js';

const app = $('#app');
const NAV = [['', 'nav_sos'], ['stores', 'nav_stores'], ['network', 'nav_network'], ['pulse', 'nav_pulse'], ['how', 'nav_how']];
let me;
let current = null;

function frame(section) {
  app.innerHTML = html`
  <header class="top">
    <a class="logo" href="#/"><img src="/icon.svg" alt="" width="34" height="34"><span><b>PartSetu</b><small>${t('tagline')}</small></span></a>
    <nav>${NAV.map(([path, key]) => html`<a href="#/${path}" class="${path === section ? 'on' : ''}">${t(key)}</a>`)}</nav>
    <span class="langs">${Object.entries(LANG_NAMES).map(([code, name]) => html`<button type="button" data-lang="${code}" class="${code === lang ? 'on' : ''}">${name}</button>`)}</span>
  </header>
  <div class="demo-bar"><span>${t('demo_note', { name: me.name, area: me.area })}</span><button type="button" data-reset>${t('reset')}</button></div>
  <main id="view" class="wrap"></main>`.toString();
}

async function route() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [section, arg] = path.split('/');
  const views = { '': sos, r: track, stores, network, pulse, how };
  const view = views[section] || sos;
  if (view !== track) track.closePhone();
  current = view;
  frame(view === track ? '' : section);
  const container = $('#view');
  try {
    await view.show(container, new URLSearchParams(query), arg);
  } catch (error) {
    container.innerHTML = html`<p class="notice bad">${error.message}</p><p><a href="#/">← ${t('nav_sos')}</a></p>`.toString();
  }
}

async function run(el, event) {
  const action = current?.actions?.[el.dataset.action];
  if (!action) return;
  try {
    await action(el, event);
  } catch (error) {
    toast(error.message);
    if (el.disabled) el.disabled = false;
  }
}

async function startApp() {
  me = await api('/api/me');

  app.addEventListener('click', async (event) => {
    const language = event.target.closest('[data-lang]');
    if (language) {
      setLang(language.dataset.lang);
      await route();
      return;
    }
    if (event.target.closest('[data-reset]')) {
      await api('/api/reset', {});
      location.hash = '#/';
      location.reload();
      return;
    }
    const el = event.target.closest('[data-action]');
    if (el && !['FORM', 'INPUT', 'SELECT'].includes(el.tagName)) await run(el, event);
  });
  app.addEventListener('change', (event) => {
    const el = event.target.closest('input[data-action], select[data-action]');
    if (el) run(el, event);
  });
  app.addEventListener('submit', (event) => {
    event.preventDefault();
    run(event.target, event);
  });

  window.addEventListener('hashchange', () => { window.scrollTo(0, 0); route(); });

  const events = new EventSource('/api/events');
  events.onmessage = () => current?.refresh?.().catch(() => {});

  setInterval(tickTimers, 1000);
  await route();
}

const link = location.pathname.match(/^\/([sf])\/([\w-]+)$/);
if (link) {
  const page = link[1] === 's' ? supplier : inbox;
  page.bind(app);
  page.show(app, link[2]);
} else {
  startApp().catch((error) => {
    app.innerHTML = html`<p class="notice bad">${error.message}</p>`.toString();
  });
}
