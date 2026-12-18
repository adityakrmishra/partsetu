// HTTP layer: JSON API, live updates (server-sent events) and static files.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import qrcode from 'qrcode-generator';
import { AppError, understand } from './service.js';
import { parseCsv, parseXlsx, rowsToItems } from './files.js';
import { aiConfig, readRegisterPhoto } from './ai.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
  '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const BODY_LIMIT = 3_000_000;

const SECURITY = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-src 'self'; frame-ancestors 'self'",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...SECURITY, ...headers });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req) {
  // Requiring a JSON content type blocks cross-site form posts.
  if (!String(req.headers['content-type']).startsWith('application/json')) throw new AppError('Send JSON.', 415);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new AppError('That file is too large. Keep it under 2 MB.', 413);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || '{}');
  } catch {
    throw new AppError('Bad request.');
  }
}

const cookie = (req, name) => req.headers.cookie?.split(';').map((c) => c.trim().split('=')).find(([k]) => k === name)?.[1];

export function createApp({ service, publicDir, streams = new Map(), env = process.env }) {
  const ai = aiConfig(env);

  function worldFor(req, res) {
    const existing = service.world(cookie(req, 'ps_world'));
    if (existing) return existing.id;
    const id = service.createWorld();
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    res.setHeader('set-cookie', `ps_world=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secure}`);
    return id;
  }

  function subscribe(req, res, worldId) {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.write('retry: 3000\n\n');
    const set = streams.get(worldId) ?? new Set();
    set.add(res);
    streams.set(worldId, set);
    const beat = setInterval(() => res.write(': ping\n\n'), 25_000);
    req.on('close', () => {
      clearInterval(beat);
      set.delete(res);
      if (!set.size) streams.delete(worldId);
    });
  }

  // [method, pattern, handler(params, body, ctx)]. "World" routes belong to the visitor's sandbox.
  const worldRoutes = [
    ['GET', /^\/api\/me$/, (_, __, w) => {
      const mine = service.me(w);
      return { name: mine.name, area: mine.area, lat: mine.lat, lng: mine.lng, photoReader: Boolean(ai.key) };
    }],
    ['GET', /^\/api\/machines$/, (_, __, w) => service.machines(w)],
    ['POST', /^\/api\/preview$/, (_, b, w) => service.preview(w, b)],
    ['GET', /^\/api\/requests$/, (_, __, w) => service.listRequests(w)],
    ['POST', /^\/api\/requests$/, (_, b, w) => ({ id: service.createRequest(w, b) })],
    ['GET', /^\/api\/requests\/(\d+)$/, ([id], __, w) => service.requestView(w, id)],
    ['POST', /^\/api\/requests\/(\d+)\/confirm$/, ([id], b, w) => (service.confirm(w, id, b.alertId), { ok: true })],
    ['POST', /^\/api\/requests\/(\d+)\/received$/, ([id], _, w) => (service.received(w, id), { ok: true })],
    ['POST', /^\/api\/requests\/(\d+)\/returned$/, ([id], _, w) => (service.markReturned(w, id), { ok: true })],
    ['POST', /^\/api\/requests\/(\d+)\/cancel$/, ([id], _, w) => (service.cancel(w, id), { ok: true })],
    ['GET', /^\/api\/stock$/, (_, __, w) => service.inventory(w)],
    ['POST', /^\/api\/stock\/preview$/, (_, b) => {
      if (b.file) {
        const buffer = Buffer.from(String(b.file), 'base64');
        let rows;
        try {
          rows = /\.xlsx$/i.test(b.name) ? parseXlsx(buffer) : parseCsv(buffer.toString('utf8'));
        } catch {
          throw new AppError('Could not open that file. Save it as .xlsx or .csv and try again.');
        }
        return service.previewLines(rowsToItems(rows));
      }
      return service.previewLines(String(b.text || '').split('\n').filter((l) => l.trim()));
    }],
    ['POST', /^\/api\/stock\/photo$/, async (_, b) => {
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(b.image || '')) throw new AppError('Attach a photo.');
      let lines;
      try {
        lines = await readRegisterPhoto(b.image, ai);
      } catch (error) {
        throw new AppError(error.message, 502);
      }
      return service.previewLines(lines);
    }],
    ['POST', /^\/api\/stock$/, (_, b, w) => ({ saved: service.addStock(w, b.items, b.source) })],
    ['DELETE', /^\/api\/stock\/(\d+)$/, ([id], _, w) => (service.removeStock(w, id), { ok: true })],
    ['GET', /^\/api\/network$/, (_, __, w) => service.network(w)],
    ['POST', /^\/api\/network$/, (_, b, w) => service.addFirm(w, b)],
    ['GET', /^\/api\/metrics$/, (_, __, w, url) => service.metrics(w, {
      includeSample: url.searchParams.get('sample') !== '0',
      baselineHours: url.searchParams.get('baseline') ?? 48,
    })],
  ];

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;

    if (path === '/health') return send(res, 200, { ok: true });

    // Supplier links work without any account or cookie.
    let m = path.match(/^\/api\/s\/([\w-]{10,40})(\/reply|\/handover|\/events)?$/);
    if (m) {
      const [, token, action] = m;
      if (action === '/events') {
        const worldId = service.tokenWorld(token);
        if (!worldId) throw new AppError('Not found.', 404);
        return subscribe(req, res, worldId);
      }
      if (req.method === 'GET' && !action) return send(res, 200, service.supplierView(token));
      if (req.method === 'POST' && action === '/reply') return send(res, 200, service.supplierReply(token, await readJson(req)));
      if (req.method === 'POST' && action === '/handover') {
        service.handover(token, (await readJson(req)).code);
        return send(res, 200, { ok: true });
      }
    }

    m = path.match(/^\/api\/f\/([\w-]{10,40})(\/stock|\/events)?$/);
    if (m) {
      const [, token, action] = m;
      if (action === '/events') {
        const worldId = service.inboxWorld(token);
        if (!worldId) throw new AppError('Not found.', 404);
        return subscribe(req, res, worldId);
      }
      if (req.method === 'GET' && !action) return send(res, 200, service.inbox(token));
      if (req.method === 'POST' && action === '/stock') return send(res, 200, { saved: service.inboxAddStock(token, (await readJson(req)).text) });
    }

    if (path === '/api/understand' && req.method === 'POST') return send(res, 200, understand((await readJson(req)).text));
    if (path === '/api/qr') {
      const data = url.searchParams.get('data') || '';
      if (!data || data.length > 500) throw new AppError('Nothing to encode.');
      const qr = qrcode(0, 'M');
      qr.addData(data);
      qr.make();
      return send(res, 200, qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true }), { 'content-type': 'image/svg+xml' });
    }

    if (path === '/api/events') return subscribe(req, res, worldFor(req, res));
    if (path === '/api/reset' && req.method === 'POST') {
      await readJson(req);
      const old = service.world(cookie(req, 'ps_world'));
      if (old) service.deleteWorld(old.id);
      req.headers.cookie = '';
      worldFor(req, res);
      return send(res, 200, { ok: true });
    }

    if (path.startsWith('/api/')) {
      for (const [method, pattern, handler] of worldRoutes) {
        m = path.match(pattern);
        if (!m || req.method !== method) continue;
        const body = method === 'POST' ? await readJson(req) : {};
        const worldId = worldFor(req, res);
        return send(res, 200, await handler(m.slice(1), body, worldId, url));
      }
      throw new AppError('Not found.', 404);
    }

    // Static files. Unknown paths (like /s/<token> or /f/<token>) get the app shell.
    let file = normalize(join(publicDir, decodeURIComponent(path)));
    if (file !== publicDir && !file.startsWith(publicDir + sep)) throw new AppError('Not found.', 404);
    if (!extname(file)) file = join(publicDir, 'index.html');
    try {
      const body = await readFile(file);
      return send(res, 200, body, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    } catch {
      throw new AppError('Not found.', 404);
    }
  }

  return createServer((req, res) => {
    handle(req, res).catch((error) => {
      const known = error instanceof AppError;
      if (!known) console.error(error);
      if (!res.headersSent) send(res, known ? error.status : 500, { error: known ? error.message : 'Something went wrong. Try again.' });
      else res.end();
    });
  });
}
