// End-to-end rules through the real HTTP server, with an in-memory database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../src/db.js';
import { createService } from '../src/service.js';
import { createApp } from '../src/http.js';
import { parseCsv, parseXlsx, rowsToItems } from '../src/files.js';
import { readRegisterPhoto } from '../src/ai.js';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let clock = Date.now();
let service;
let server;
let base;

before(async () => {
  service = createService(openDb(), { waveMs: 60_000, now: () => clock });
  server = createApp({ service, publicDir: join(root, 'public'), env: {} });
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

function visitor() {
  let jar = '';
  return async (path, body, method) => {
    const res = await fetch(base + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: jar },
      body: body ? JSON.stringify(body) : undefined,
    });
    jar = res.headers.get('set-cookie')?.split(';')[0] || jar;
    return { status: res.status, data: await res.json() };
  };
}

const NEED = { category: 'bearing', spec: { designation: '6205', dims: [25, 52, 15], seal: '2RS', clearance: 'C3' }, qty: 2 };

test('ranks sources, filters parts that will not fit and hides names', async () => {
  const api = visitor();
  const { data } = await api('/api/preview', NEED);
  assert.ok(data.candidates.length >= 5);
  assert.equal(data.candidates[0].verdict, 'exact');
  assert.equal(data.candidates[0].area, 'Hingna MIDC');
  assert.ok(data.rejected.some((r) => r.offered.startsWith('6305')), 'near miss is shown with a reason');
  assert.ok(!JSON.stringify(data).includes('Vainganga'), 'firm names stay private');
  assert.ok(data.candidates.some((c) => c.basis === 'runs-same-part'), 'finds holders without any stock record');
});

test('full journey: SOS, reply, confirm, code handover, line running', async () => {
  const api = visitor();
  const { data: { id } } = await api('/api/requests', { ...NEED, costPerHour: 20000 });
  let view = (await api(`/api/requests/${id}`)).data;
  assert.equal(view.status, 'searching');
  assert.equal(view.alerts.length, 3);
  const [first, second] = view.alerts;

  const seller = await visitor()(`/api/s/${first.token}`);
  assert.equal(seller.data.requester, null, 'requester is anonymous before being chosen');

  const early = await api(`/api/requests/${id}/confirm`, { alertId: first.id });
  assert.equal(early.status, 409);

  clock += 3 * 60_000;
  const reply = await visitor()(`/api/s/${first.token}/reply`, { answer: 'yes', qty: 2, readyMin: 0, mode: 'lend' });
  assert.equal(reply.data.accepted, true);
  await api(`/api/requests/${id}/confirm`, { alertId: first.id });

  view = (await api(`/api/requests/${id}`)).data;
  assert.equal(view.status, 'confirmed');
  assert.match(view.pickupCode, /^\d{4}$/);
  assert.ok(view.alerts[0].map, 'location shared after confirm');
  assert.equal(view.alerts.find((a) => a.id === second.id).status, 'released');

  const late = await visitor()(`/api/s/${second.token}/reply`, { answer: 'yes' });
  assert.equal(late.status, 409);

  const wrong = await visitor()(`/api/s/${first.token}/handover`, { code: '0000' });
  assert.equal(wrong.status, 400);
  const right = await visitor()(`/api/s/${first.token}/handover`, { code: view.pickupCode });
  assert.equal(right.status, 200);

  clock += 20 * 60_000;
  await api(`/api/requests/${id}/received`, {});
  view = (await api(`/api/requests/${id}`)).data;
  assert.equal(view.status, 'done');
  assert.ok(view.loanDue > clock, 'borrowed part gets a return date');
  await api(`/api/requests/${id}/returned`, {});

  const mine = (await api('/api/metrics?sample=0')).data;
  assert.equal(mine.filled, 1);
  assert.equal(mine.medianMinToYes, 3);
  assert.equal(mine.medianMinToPart, 23);
  assert.ok(mine.rupeesSaved > 0);
});

test('a counter offer is checked for fit before it reaches the factory', async () => {
  const api = visitor();
  const { data: { id } } = await api('/api/requests', NEED);
  const [first] = (await api(`/api/requests/${id}`)).data.alerts;
  const bad = await visitor()(`/api/s/${first.token}/reply`, { answer: 'similar', text: '6305 2RS' });
  assert.equal(bad.data.accepted, false);
  assert.match(bad.data.reason, /will not sit/);
  const ok = await visitor()(`/api/s/${first.token}/reply`, { answer: 'similar', text: '6205 ZZ C3' });
  assert.equal(ok.data.accepted, true);
  assert.equal(ok.data.verdict, 'care');
  const unreadable = await visitor()(`/api/s/${first.token}/reply`, { answer: 'similar', text: 'haan hai' });
  assert.equal(unreadable.status, 400);
});

test('search widens with time and at once when everyone says no', async () => {
  const api = visitor();
  const { data: { id } } = await api('/api/requests', NEED);
  const count = async () => (await api(`/api/requests/${id}`)).data.alerts.length;
  assert.equal(await count(), 3);
  clock += 61_000;
  service.tick();
  assert.equal(await count(), 6);

  for (let round = 0; round < 6; round++) {
    const view = (await api(`/api/requests/${id}`)).data;
    for (const a of view.alerts.filter((x) => ['sent', 'seen'].includes(x.status))) {
      await visitor()(`/api/s/${a.token}/reply`, { answer: 'no' });
    }
  }
  const view = (await api(`/api/requests/${id}`)).data;
  assert.equal(view.status, 'unfilled');
  const metrics = (await api('/api/metrics?sample=0')).data;
  assert.equal(metrics.unmet[0].count, 1);
});

test('visitors get separate sandboxes', async () => {
  const a = visitor();
  const b = visitor();
  await a('/api/requests', NEED);
  assert.equal((await a('/api/requests')).data.length, 1);
  assert.equal((await b('/api/requests')).data.length, 0);
  assert.equal((await b('/api/requests/1')).status, 404);
});

test('paper-style lines become reviewed stock', async () => {
  const api = visitor();
  const { data } = await api('/api/stock/preview', { text: '6204 zz 6 nos\nV belt B42 x3\nold motor cover\n' });
  assert.deepEqual(data.map((r) => [r.category, r.qty, r.status]), [['bearing', 6, 'good'], ['vbelt', 3, 'good'], ['other', 1, 'unread']]);
  const before = (await api('/api/stock')).data.length;
  await api('/api/stock', { items: data.slice(0, 2) });
  assert.equal((await api('/api/stock')).data.length, before + 2);
});

test('reads csv with any column order', () => {
  const items = rowsToItems(parseCsv('Sr,Qty,"Item Description",Make,Rate\n1,4,"bearing 6205, 2RS",SKF,"₹ 410"\n2,,V belt B-56,,\n'));
  assert.deepEqual(items[0], { text: 'bearing 6205, 2RS SKF', qty: '4', price: '410' });
  assert.equal(items[1].text, 'V belt B-56');
});

test('reads an Excel file', () => {
  const rows = parseXlsx(readFileSync(join(root, 'test/fixtures/stock.xlsx')));
  const items = rowsToItems(rows);
  assert.equal(items.length, 4);
  assert.deepEqual(items[0], { text: '6205 2RS bearing SKF', qty: '12', price: '410' });
});

test('photo reader parses a vision model answer and stays off without a key', async () => {
  await assert.rejects(readRegisterPhoto('data:image/png;base64,AA==', { key: '' }), /not switched on/);
  const fake = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '```json\n{"lines":["6205 2RS qty 4"]}\n```' } }] }) });
  assert.deepEqual(await readRegisterPhoto('data:image/png;base64,AA==', { key: 'k', base: 'http://x', model: 'm' }, fake), ['6205 2RS qty 4']);
});

test('rejects oversize, non-JSON and path traversal requests', async () => {
  const form = await fetch(`${base}/api/reset`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' });
  assert.equal(form.status, 415);
  const traversal = await fetch(`${base}/..%2fserver.js`);
  assert.equal(traversal.status, 404);
  const huge = await fetch(`${base}/api/understand`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(3_100_000) }).catch(() => ({ status: 413 }));
  assert.equal(huge.status, 413);
});

test('a part-quantity offer starts a second search for the rest', async () => {
  const api = visitor();
  const { data: { id } } = await api('/api/requests', { ...NEED, qty: 10 });
  const [first] = (await api(`/api/requests/${id}`)).data.alerts;
  await visitor()(`/api/s/${first.token}/reply`, { answer: 'yes', qty: 4, readyMin: 0 });
  await api(`/api/requests/${id}/confirm`, { alertId: first.id });
  const parent = (await api(`/api/requests/${id}`)).data;
  assert.ok(parent.followUpId);
  const rest = (await api(`/api/requests/${parent.followUpId}`)).data;
  assert.equal(rest.qty, 6);
  assert.equal(rest.status, 'searching');
  assert.ok(rest.alerts.length > 0);
  assert.ok(rest.alerts.every((a) => !(a.area === first.area && a.km === first.km && a.type === first.type)), 'first supplier is not asked twice');
});

test('a firm that joins gets alerts in its private inbox and can add stock there', async () => {
  const api = visitor();
  const mine = (await api('/api/me')).data;
  const joined = await api('/api/network', { name: 'Corner Seals', area: 'Hingna MIDC', type: 'dealer', categories: ['oilseal'], lat: mine.lat + 0.001, lng: mine.lng });
  const { inbox } = joined.data;
  assert.equal((await visitor()(`/api/f/${inbox}`)).data.alerts.length, 0);

  await api('/api/requests', { category: 'oilseal', spec: { dims: [45, 62, 8], material: 'VITON' }, qty: 1 });
  const view = (await visitor()(`/api/f/${inbox}`)).data;
  assert.equal(view.alerts.length, 1);
  const supplier = await visitor()(`/api/s/${view.alerts[0].token}`);
  assert.equal(supplier.data.you, 'Corner Seals');

  const added = await visitor()(`/api/f/${inbox}/stock`, { text: 'oil seal 45x62x8 viton qty 5\n6203 zz 2 nos' });
  assert.equal(added.data.saved, 2);
  assert.equal((await visitor()(`/api/f/${inbox}`)).data.stockLines, 2);
  assert.equal((await api('/api/stock')).data.length, 0, 'another firm’s stock never appears in yours');
  assert.equal((await visitor()('/api/f/notarealtoken123')).status, 404);
});
