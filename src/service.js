// Business rules: finding sources, alert waves, replies, handover, stock and metrics.
import { randomBytes, randomInt } from 'node:crypto';
import { parsePart, describe, isIdentified, normalise } from './engine/parse.js';
import { checkFit } from './engine/fit.js';
import { rankCandidates, distanceKm, travelMin, ASSUMPTIONS } from './engine/rank.js';
import { CATEGORIES, QUESTIONS } from './engine/catalog.js';
import { seedWorld } from './seed.js';

const MIN = 60_000;
const DAY = 86_400_000;
const OPEN = ['searching', 'offered'];
export const WAVE_SIZE = 3;
const MAX_WORLDS = 1500;

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const need = (cond, message, status) => {
  if (!cond) throw new AppError(message, status);
};
const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const TYPE_WORD = { factory: 'Factory', dealer: 'Dealer', repair: 'Repair shop' };

const SPEC_KEYS = {
  bearing: ['designation', 'dims', 'seal', 'clearance', 'brand', 'housing'],
  vbelt: ['section', 'length', 'unit', 'cogged', 'brand'],
  sensor: ['thread', 'output', 'contact', 'supply', 'mount', 'range', 'connection', 'brand'],
  valve: ['func', 'port', 'coil', 'solenoid', 'brand'],
  contactor: ['amps', 'coil', 'brand'],
  oilseal: ['dims', 'material'],
  other: ['text'],
};

/** Accept only known attributes from the browser. */
export function cleanSpec(category, spec) {
  need(CATEGORIES[category], 'Unknown part type.');
  const out = {};
  for (const key of SPEC_KEYS[category]) {
    const v = spec?.[key];
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) out[key] = v.slice(0, 3).map(Number);
    else if (typeof v === 'number' || typeof v === 'boolean') out[key] = v;
    else out[key] = String(v).slice(0, 120);
  }
  return out;
}

export function understand(text) {
  need(String(text ?? '').trim(), 'Type or say which part failed.');
  const parsed = parsePart(text);
  const questions = (QUESTIONS[parsed.category] || []).filter((q) => parsed.spec[q.key] === undefined);
  return { ...parsed, questions };
}

export function createService(db, { waveMs = 60_000, now = () => Date.now(), onChange = () => {} } = {}) {
  const log = (worldId, requestId, kind, text) => db.insert('events', { world_id: worldId, request_id: requestId, at: now(), kind, text });

  // ---------- sandboxes ----------
  function createWorld() {
    const count = db.get('SELECT COUNT(*) AS n FROM worlds').n;
    if (count >= MAX_WORLDS) {
      for (const { id } of db.all('SELECT id FROM worlds ORDER BY seen_at LIMIT ?', count - MAX_WORLDS + 1)) deleteWorld(id);
    }
    const id = randomBytes(9).toString('base64url');
    const me = seedWorld(db, id, now());
    db.insert('worlds', { id, me_org_id: me, created_at: now(), seen_at: now() });
    return id;
  }

  function deleteWorld(id) {
    for (const table of ['orgs', 'stock', 'machines', 'requests', 'alerts', 'events']) db.run(`DELETE FROM ${table} WHERE world_id = ?`, id);
    db.run('DELETE FROM worlds WHERE id = ?', id);
  }

  function world(id) {
    const w = id && db.get('SELECT * FROM worlds WHERE id = ?', id);
    if (w) db.run('UPDATE worlds SET seen_at = ? WHERE id = ?', now(), id);
    return w || null;
  }

  const org = (id) => db.get('SELECT * FROM orgs WHERE id = ?', id);
  const me = (worldId) => org(db.get('SELECT me_org_id FROM worlds WHERE id = ?', worldId).me_org_id);

  // ---------- matching ----------
  function rank(worldId, requester, request) {
    return rankCandidates({
      requester,
      request,
      orgs: db.all('SELECT * FROM orgs WHERE world_id = ?', worldId),
      stock: db.all('SELECT * FROM stock WHERE world_id = ? AND category = ?', worldId, request.category),
      machines: db.all('SELECT * FROM machines WHERE world_id = ?', worldId),
      now: now(),
    });
  }

  const maskedName = (o) => `${o.verified ? 'Verified ' : ''}${TYPE_WORD[o.type].toLowerCase()} in ${o.area}`.replace(/^./, (c) => c.toUpperCase());

  function publicCandidate(worldId, c) {
    const o = org(c.orgId);
    const { orgId, score, ...rest } = c;
    return { ...rest, name: maskedName(o) };
  }

  function preview(worldId, input) {
    const category = input.category;
    const spec = cleanSpec(category, input.spec);
    need(isIdentified(category, spec), 'Add the part number or size so the fit can be checked.');
    const qty = clampInt(input.qty, 1, 999, 1);
    const { candidates, rejected } = rank(worldId, me(worldId), { category, spec, qty });
    return {
      category, spec, qty, summary: describe(category, spec),
      candidates: candidates.map((c) => publicCandidate(worldId, c)),
      rejected: rejected.map((r) => ({
        name: maskedName(r.org), km: Math.round(r.km * 10) / 10,
        offered: describe(category, r.record.spec), reason: r.fit.reasons[0].text,
      })),
    };
  }

  // ---------- requests and waves ----------
  function sendWave(request) {
    const requester = org(request.requester_id);
    const { candidates } = rank(request.world_id, requester, request);
    const asked = new Set(db.all('SELECT org_id FROM alerts WHERE request_id = ?', request.id).map((a) => a.org_id));
    const open = candidates.filter((c) => !asked.has(c.orgId) && c.orgId !== request.skip_org);
    const next = open.slice(0, WAVE_SIZE);
    if (!next.length) {
      db.update('requests', request.id, { next_wave_at: null });
      return 0;
    }
    const wave = request.wave + 1;
    for (const c of next) {
      db.insert('alerts', {
        world_id: request.world_id, request_id: request.id, org_id: c.orgId,
        token: randomBytes(12).toString('base64url'), wave, status: 'sent', candidate: c, sent_at: now(),
      });
    }
    const more = open.length > next.length;
    db.update('requests', request.id, { wave, next_wave_at: more ? now() + waveMs : null });
    request.wave = wave;
    log(request.world_id, request.id, 'wave', `Alert round ${wave} sent to ${next.length} nearby ${next.length === 1 ? 'source' : 'sources'}.`);
    return next.length;
  }

  function createRequest(worldId, input) {
    const category = input.category;
    const spec = cleanSpec(category, input.spec);
    need(isIdentified(category, spec), 'Add the part number or size so the fit can be checked.');
    const open = db.get(`SELECT COUNT(*) AS n FROM requests WHERE world_id = ? AND status IN ('searching','offered','confirmed','picked_up')`, worldId).n;
    need(open < 10, 'Too many open requests. Close one first.', 429);
    const id = db.insert('requests', {
      world_id: worldId, requester_id: me(worldId).id, raw: String(input.raw || describe(category, spec)).slice(0, 300),
      category, spec, qty: clampInt(input.qty, 1, 999, 1), status: 'searching', created_at: now(), line_down_at: now(),
      wave: 0, cost_per_hr: clampInt(input.costPerHour, 0, 10_000_000, 15000),
    });
    log(worldId, id, 'sos', `SOS raised: ${describe(category, spec)}.`);
    const request = db.get('SELECT * FROM requests WHERE id = ?', id);
    if (!sendWave(request)) {
      db.update('requests', id, { status: 'unfilled' });
      log(worldId, id, 'unfilled', 'No nearby source handles this part yet. It is recorded as unmet demand.');
    }
    onChange(worldId);
    return id;
  }

  /** Called every second: widen the search when nobody has said yes in time. */
  function tick() {
    const due = db.all(`SELECT * FROM requests WHERE status = 'searching' AND next_wave_at IS NOT NULL AND next_wave_at <= ?`, now());
    for (const request of due) {
      sendWave(request);
      onChange(request.world_id);
    }
  }

  /** Move on at once when everybody asked so far has said no. */
  function escalateIfAllSaidNo(requestId) {
    const request = db.get('SELECT * FROM requests WHERE id = ?', requestId);
    if (request.status !== 'searching') return;
    const waiting = db.get(`SELECT COUNT(*) AS n FROM alerts WHERE request_id = ? AND status IN ('sent','seen','yes')`, requestId).n;
    if (waiting) return;
    if (!sendWave(request)) {
      db.update('requests', requestId, { status: 'unfilled' });
      log(request.world_id, requestId, 'unfilled', 'Everyone nearby said no. It is recorded as unmet demand.');
    }
  }

  const requestRow = (worldId, id) => {
    const r = db.get('SELECT * FROM requests WHERE id = ? AND world_id = ?', Number(id), worldId);
    need(r, 'Request not found.', 404);
    return r;
  };

  function requestView(worldId, id) {
    const r = requestRow(worldId, id);
    const requester = org(r.requester_id);
    const revealed = ['confirmed', 'picked_up', 'done'].includes(r.status);
    const alerts = db.all('SELECT * FROM alerts WHERE request_id = ? ORDER BY wave, id', r.id).map((a) => {
      const o = org(a.org_id);
      const chosen = a.id === r.chosen_alert_id;
      const ride = travelMin(distanceKm(requester, o));
      return {
        id: a.id, token: a.token, wave: a.wave, status: a.status, type: o.type, area: o.area, verified: Boolean(o.verified),
        revealed: chosen && revealed,
        name: chosen && revealed ? o.name : maskedName(o),
        km: a.candidate.km, angle: a.candidate.angle, etaMin: a.candidate.etaMin,
        verdict: a.offer?.verdict ?? a.candidate.verdict,
        verdictLabel: a.offer?.verdictLabel ?? a.candidate.verdictLabel,
        reasons: a.offer?.reasons ?? a.candidate.reasons,
        basis: a.candidate.basis,
        offer: a.offer && {
          summary: a.offer.summary, qty: a.offer.qty, price: a.offer.price, mode: a.offer.mode,
          readyMin: a.offer.readyMin, photo: a.offer.photo,
          restartAt: a.replied_at + (a.offer.readyMin + ride + ASSUMPTIONS.handoverMin) * MIN,
        },
        map: chosen && revealed ? { lat: o.lat, lng: o.lng } : null,
      };
    });
    return {
      id: r.id, status: r.status, category: r.category, spec: r.spec, summary: describe(r.category, r.spec), qty: r.qty,
      wave: r.wave, nextWaveAt: r.status === 'searching' ? r.next_wave_at : null, serverNow: now(),
      createdAt: r.created_at, firstYesAt: r.first_yes_at, confirmedAt: r.confirmed_at, pickedAt: r.picked_at, doneAt: r.done_at,
      followUpId: db.get('SELECT id FROM requests WHERE parent_id = ?', r.id)?.id ?? null,
      chosenAlertId: r.chosen_alert_id, pickupCode: ['confirmed'].includes(r.status) ? r.pickup_code : null,
      loanDue: r.loan_due, returnedAt: r.returned_at, costPerHour: r.cost_per_hr,
      alerts,
      events: db.all('SELECT at, kind, text FROM events WHERE request_id = ? ORDER BY id', r.id),
    };
  }

  function listRequests(worldId) {
    return db.all('SELECT * FROM requests WHERE world_id = ? AND sample = 0 ORDER BY id DESC LIMIT 20', worldId)
      .map((r) => ({ id: r.id, status: r.status, summary: describe(r.category, r.spec), qty: r.qty, createdAt: r.created_at }));
  }

  function confirm(worldId, id, alertId) {
    const r = requestRow(worldId, id);
    need(OPEN.includes(r.status), 'This request is already settled.', 409);
    const alert = db.get('SELECT * FROM alerts WHERE id = ? AND request_id = ?', Number(alertId), r.id);
    need(alert?.status === 'yes', 'That source has not said yes.', 409);
    const code = String(randomInt(1000, 10000));
    db.update('requests', r.id, { status: 'confirmed', confirmed_at: now(), chosen_alert_id: alert.id, pickup_code: code, next_wave_at: null });
    db.update('alerts', alert.id, { status: 'chosen' });
    db.run(`UPDATE alerts SET status = 'released' WHERE request_id = ? AND id <> ? AND status IN ('sent','seen','yes')`, r.id, alert.id);
    log(worldId, r.id, 'confirmed', `${org(alert.org_id).name} confirmed. Others told it is no longer needed.`);
    const short = r.qty - alert.offer.qty;
    if (short > 0) followUp(r, alert.org_id, short);
    onChange(worldId);
  }

  /** A source could give only part of the quantity: keep looking for the rest. */
  function followUp(parent, supplierId, qty) {
    const id = db.insert('requests', {
      world_id: parent.world_id, requester_id: parent.requester_id, raw: parent.raw, category: parent.category, spec: parent.spec,
      qty, status: 'searching', created_at: now(), line_down_at: parent.line_down_at, wave: 0, cost_per_hr: parent.cost_per_hr,
      skip_org: supplierId, parent_id: parent.id,
    });
    log(parent.world_id, parent.id, 'sos', `Searching for the remaining ${qty} in a second request.`);
    log(parent.world_id, id, 'sos', `SOS for the remaining ${qty}: ${describe(parent.category, parent.spec)}.`);
    if (!sendWave(db.get('SELECT * FROM requests WHERE id = ?', id))) {
      db.update('requests', id, { status: 'unfilled' });
      log(parent.world_id, id, 'unfilled', 'No other nearby source. It is recorded as unmet demand.');
    }
  }

  function received(worldId, id) {
    const r = requestRow(worldId, id);
    need(['confirmed', 'picked_up'].includes(r.status), 'Nothing is on the way for this request.', 409);
    const alert = db.get('SELECT * FROM alerts WHERE id = ?', r.chosen_alert_id);
    const lend = alert.offer.mode === 'lend';
    db.update('requests', r.id, { status: 'done', done_at: now(), loan_due: lend ? now() + 7 * DAY : null });
    db.run('UPDATE orgs SET delivered = delivered + 1 WHERE id = ?', alert.org_id);
    // Take the handed-over quantity off the seller's list.
    const record = db.all('SELECT * FROM stock WHERE org_id = ? AND category = ? AND qty > 0', alert.org_id, r.category)
      .find((s) => describe(s.category, s.spec) === alert.offer.summary);
    if (record) db.update('stock', record.id, { qty: Math.max(0, record.qty - r.qty), confirmed_at: now() });
    log(worldId, r.id, 'done', 'Part fitted. Line running again.');
    onChange(worldId);
  }

  function markReturned(worldId, id) {
    const r = requestRow(worldId, id);
    need(r.loan_due && !r.returned_at, 'No loan is open for this request.', 409);
    db.update('requests', r.id, { returned_at: now() });
    log(worldId, r.id, 'returned', 'Loaned part returned or replaced.');
    onChange(worldId);
  }

  function cancel(worldId, id) {
    const r = requestRow(worldId, id);
    need([...OPEN, 'confirmed'].includes(r.status), 'This request can no longer be cancelled.', 409);
    db.update('requests', r.id, { status: 'cancelled', next_wave_at: null });
    db.run(`UPDATE alerts SET status = 'released' WHERE request_id = ? AND status IN ('sent','seen','yes','chosen')`, r.id);
    log(worldId, r.id, 'cancelled', 'Request cancelled. Sources told it is no longer needed.');
    onChange(worldId);
  }

  // ---------- supplier side (reached only through a private link) ----------
  function alertByToken(token) {
    const alert = db.get('SELECT * FROM alerts WHERE token = ?', String(token));
    need(alert, 'This link is not valid any more.', 404);
    return { alert, request: db.get('SELECT * FROM requests WHERE id = ?', alert.request_id), supplier: org(alert.org_id) };
  }

  const matchingRecord = (supplierId, request) => db.all('SELECT * FROM stock WHERE org_id = ? AND category = ? AND qty > 0', supplierId, request.category)
    .map((record) => ({ record, fit: checkFit(request.category, request.spec, record.spec) }))
    .filter((x) => x.fit.verdict !== 'no')
    .sort((a, b) => a.fit.tier - b.fit.tier)[0];

  function supplierView(token) {
    const { alert, request, supplier } = alertByToken(token);
    if (alert.status === 'sent') {
      db.update('alerts', alert.id, { status: 'seen', seen_at: now() });
      alert.status = 'seen';
      onChange(alert.world_id);
    }
    const requester = org(request.requester_id);
    const match = matchingRecord(supplier.id, request);
    const chosen = alert.status === 'chosen';
    return {
      status: alert.status, requestStatus: request.status,
      you: supplier.name,
      requester: chosen ? requester.name : null,
      requesterArea: requester.area,
      km: Math.round(distanceKm(requester, supplier) * 10) / 10,
      category: request.category, categoryLabel: CATEGORIES[request.category],
      summary: describe(request.category, request.spec), qty: request.qty,
      askedAt: request.created_at,
      record: match && { summary: describe(request.category, match.record.spec), qty: match.record.qty, price: match.record.price, verdict: match.fit.verdict },
      offer: alert.offer && { summary: alert.offer.summary, verdict: alert.offer.verdict, mode: alert.offer.mode },
      handedOver: Boolean(request.picked_at) && chosen,
      canLend: supplier.type === 'factory',
    };
  }

  function supplierReply(token, input) {
    const { alert, request, supplier } = alertByToken(token);
    need(OPEN.includes(request.status) && ['sent', 'seen', 'yes'].includes(alert.status), 'This need has already been filled or closed. Thank you.', 409);
    const answer = input.answer;
    need(['yes', 'no', 'similar'].includes(answer), 'Choose yes, no or similar.');

    if (answer === 'no') {
      db.update('alerts', alert.id, { status: 'no', replied_at: now() });
      rememberNo(supplier, request);
      log(alert.world_id, request.id, 'no', `${maskedName(supplier)} does not have it.`);
      escalateIfAllSaidNo(request.id);
      onChange(alert.world_id);
      return { accepted: false };
    }

    const match = matchingRecord(supplier.id, request);
    let offerSpec;
    if (answer === 'similar' && request.category === 'other') {
      need(String(input.text || '').trim(), 'Describe the part you have.');
      offerSpec = { text: String(input.text).trim().slice(0, 120) };
    } else if (answer === 'similar') {
      const typed = understand(input.text);
      const parsed = typed.category === request.category ? typed : understand(`${CATEGORIES[request.category].en} ${input.text}`);
      need(parsed.category === request.category && parsed.identified, 'Could not read that marking. Type the number printed on your part.');
      offerSpec = parsed.spec;
    } else {
      offerSpec = match ? match.record.spec : request.spec;
    }
    const fit = checkFit(request.category, request.spec, offerSpec);
    if (fit.verdict === 'no') return { accepted: false, verdict: fit.verdict, reason: fit.reasons[0].text };

    const reasons = [...fit.reasons];
    let verdict = fit.verdict;
    let label = fit.label;
    if (answer === 'yes' && !match) {
      reasons.push({ level: 'care', text: 'Said yes without a stock record. Check the photo or label before dispatch.' });
      if (verdict === 'exact') [verdict, label] = ['care', 'Fits, take care'];
    }
    const qty = clampInt(input.qty, 1, 999, request.qty);
    if (qty < request.qty) reasons.unshift({ level: 'care', text: `Can give only ${qty} of ${request.qty}.` });
    const photo = typeof input.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.photo) && input.photo.length < 1_500_000 ? input.photo : null;
    const mode = supplier.type === 'factory' && input.mode !== 'sell' ? 'lend' : 'sell';
    const offer = {
      spec: offerSpec, summary: describe(request.category, offerSpec), verdict, verdictLabel: label, reasons, qty, photo, mode,
      price: input.price === '' || input.price == null ? null : clampInt(input.price, 0, 10_000_000, null),
      readyMin: clampInt(input.readyMin, 0, 24 * 60, 10),
    };
    db.update('alerts', alert.id, { status: 'yes', offer, replied_at: now() });
    rememberYes(supplier, request, offer);
    if (!request.first_yes_at) db.update('requests', request.id, { first_yes_at: now() });
    db.update('requests', request.id, { status: 'offered', next_wave_at: null });
    log(alert.world_id, request.id, 'yes', `${maskedName(supplier)} has it: ${offer.summary}.`);
    onChange(alert.world_id);
    return { accepted: true, verdict };
  }

  // The stock register builds itself: every answer is remembered.
  function rememberYes(supplier, request, offer) {
    const same = db.all('SELECT * FROM stock WHERE org_id = ? AND category = ?', supplier.id, request.category)
      .find((s) => describe(s.category, s.spec) === offer.summary);
    if (same) {
      db.update('stock', same.id, { qty: Math.max(same.qty, offer.qty), price: offer.price ?? same.price, confirmed_at: now() });
    } else {
      db.insert('stock', {
        world_id: supplier.world_id, org_id: supplier.id, category: request.category, spec: offer.spec, label: offer.summary,
        qty: offer.qty, price: offer.price, condition: 'new', source: 'reply', confirmed_at: now(),
      });
    }
  }

  function rememberNo(supplier, request) {
    const exact = db.all('SELECT * FROM stock WHERE org_id = ? AND category = ?', supplier.id, request.category)
      .filter((s) => checkFit(request.category, request.spec, s.spec).tier === 0);
    if (exact.length) {
      for (const s of exact) db.update('stock', s.id, { qty: 0, confirmed_at: now() });
    } else {
      db.insert('stock', {
        world_id: supplier.world_id, org_id: supplier.id, category: request.category, spec: request.spec,
        label: describe(request.category, request.spec), qty: 0, price: null, condition: 'new', source: 'reply', confirmed_at: now(),
      });
    }
  }

  function handover(token, code) {
    const { alert, request } = alertByToken(token);
    need(alert.status === 'chosen' && request.status === 'confirmed', 'No handover is pending on this link.', 409);
    need(request.code_tries < 5, 'Too many wrong codes. Call the factory to check.', 429);
    if (String(code).trim() !== request.pickup_code) {
      db.update('requests', request.id, { code_tries: request.code_tries + 1 });
      throw new AppError('That code does not match. Ask the rider again.');
    }
    db.update('requests', request.id, { status: 'picked_up', picked_at: now() });
    log(alert.world_id, request.id, 'picked', 'Code matched. Part handed to the rider.');
    onChange(alert.world_id);
  }

  // ---------- own stores ----------
  function inventory(worldId) {
    const mine = me(worldId);
    return db.all('SELECT * FROM stock WHERE org_id = ? ORDER BY id DESC', mine.id).map((s) => ({
      id: s.id, category: s.category, summary: describe(s.category, s.spec), label: s.label,
      qty: s.qty, price: s.price, source: s.source, confirmedAt: s.confirmed_at,
    }));
  }

  /** Read lines from a register or spreadsheet. Nothing is saved until the user confirms. */
  function previewLines(rows) {
    need(Array.isArray(rows) && rows.length, 'No lines found.');
    return rows.slice(0, 300).map((row) => {
      const item = typeof row === 'string' ? { text: row } : row;
      const parsed = parsePart(item.text);
      const qty = item.qty != null && item.qty !== '' ? clampInt(item.qty, 0, 99999, 1) : parsed.qty ?? 1;
      const status = parsed.category === 'other' ? 'unread' : parsed.identified ? 'good' : 'check';
      return {
        text: String(item.text).slice(0, 200), category: parsed.category, categoryLabel: parsed.categoryLabel,
        summary: parsed.summary, qty, price: item.price ? clampInt(item.price, 0, 10_000_000, null) : null, status,
      };
    }).filter((r) => normalise(r.text));
  }

  function addStock(worldId, items, source = 'upload', owner = me(worldId)) {
    need(Array.isArray(items) && items.length, 'Nothing to save.');
    let saved = 0;
    for (const item of items.slice(0, 300)) {
      const parsed = parsePart(item.text);
      if (!normalise(item.text)) continue;
      db.insert('stock', {
        world_id: worldId, org_id: owner.id, category: parsed.category, spec: parsed.spec, label: String(item.text).slice(0, 200),
        qty: clampInt(item.qty, 0, 99999, 1), price: item.price ? clampInt(item.price, 0, 10_000_000, null) : null,
        condition: 'new', source: ['upload', 'photo', 'manual'].includes(source) ? source : 'upload', confirmed_at: now(),
      });
      saved += 1;
    }
    onChange(worldId);
    return saved;
  }

  function removeStock(worldId, id) {
    const row = db.get('SELECT * FROM stock WHERE id = ? AND org_id = ?', Number(id), me(worldId).id);
    need(row, 'Item not found.', 404);
    db.run('DELETE FROM stock WHERE id = ?', row.id);
    onChange(worldId);
  }

  function machines(worldId) {
    return db.all('SELECT * FROM machines WHERE world_id = ? AND org_id = ? ORDER BY id', worldId, me(worldId).id)
      .map((m) => ({ id: m.id, name: m.name, parts: m.parts }));
  }

  // ---------- network ----------
  function network(worldId) {
    const rows = db.all('SELECT area, type, COUNT(*) AS n FROM orgs WHERE world_id = ? GROUP BY area, type', worldId);
    const mine = me(worldId);
    return {
      me: { name: mine.name, area: mine.area, lat: mine.lat, lng: mine.lng },
      total: rows.reduce((sum, r) => sum + r.n, 0),
      groups: rows,
      // Demo only: lets a visitor watch alerts arrive on a sample dealer's side.
      sampleInbox: db.get(`SELECT inbox FROM orgs WHERE world_id = ? AND name = 'Hingna Transmission Stores'`, worldId)?.inbox ?? null,
    };
  }

  function addFirm(worldId, input) {
    const name = String(input.name || '').trim().slice(0, 60);
    const area = String(input.area || '').trim().slice(0, 40);
    need(name && area, 'Give the firm a name and an area.');
    need(TYPE_WORD[input.type], 'Choose factory, dealer or repair shop.');
    const lat = Number(input.lat);
    const lng = Number(input.lng);
    need(lat > 18 && lat < 23 && lng > 75 && lng < 81, 'Location must be in or around Vidarbha.');
    need(db.get('SELECT COUNT(*) AS n FROM orgs WHERE world_id = ?', worldId).n < 100, 'This sandbox is full.', 429);
    const categories = (Array.isArray(input.categories) ? input.categories : []).filter((c) => CATEGORIES[c]);
    const inbox = randomBytes(12).toString('base64url');
    db.insert('orgs', { world_id: worldId, name, type: input.type, area, lat, lng, categories, verified: 0, reply_min: ASSUMPTIONS.replyMin[input.type], inbox });
    onChange(worldId);
    return { inbox };
  }

  // ---------- each firm's private inbox: where alerts arrive, live ----------
  function firmByInbox(token) {
    const firm = db.get('SELECT * FROM orgs WHERE inbox = ?', String(token));
    need(firm, 'This inbox link is not valid any more.', 404);
    return firm;
  }

  function inbox(token) {
    const firm = firmByInbox(token);
    const rows = db.all(
      `SELECT a.token, a.status, a.sent_at, r.id AS request_id, r.category, r.spec, r.qty, r.requester_id, r.status AS request_status
       FROM alerts a JOIN requests r ON r.id = a.request_id
       WHERE a.org_id = ? AND a.status IN ('sent','seen','yes','chosen') AND r.status IN ('searching','offered','confirmed')
       ORDER BY a.id DESC LIMIT 20`,
      firm.id,
    );
    return {
      name: firm.name, area: firm.area,
      stockLines: db.get('SELECT COUNT(*) AS n FROM stock WHERE org_id = ? AND qty > 0', firm.id).n,
      alerts: rows.map((r) => {
        const requester = org(r.requester_id);
        return {
          token: r.token, status: r.status, at: r.sent_at, category: r.category, summary: describe(r.category, r.spec), qty: r.qty,
          area: requester.area, km: Math.round(distanceKm(requester, firm) * 10) / 10,
        };
      }),
    };
  }

  function inboxAddStock(token, text) {
    const firm = firmByInbox(token);
    const lines = previewLines(String(text || '').split('\n').filter((l) => l.trim()));
    return addStock(firm.world_id, lines, 'manual', firm);
  }

  // ---------- proof that it works ----------
  function metrics(worldId, { includeSample = true, baselineHours = 48 } = {}) {
    const all = db.all('SELECT * FROM requests WHERE world_id = ?', worldId).filter((r) => includeSample || !r.sample);
    const median = (list) => {
      if (!list.length) return null;
      const s = [...list].sort((a, b) => a - b);
      const mid = Math.floor(s.length / 2);
      return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    };
    const closed = all.filter((r) => ['done', 'unfilled'].includes(r.status));
    const done = all.filter((r) => r.status === 'done');
    const stoppages = done.filter((r) => !r.parent_id); // a split order is one stoppage
    const baseline = clampInt(baselineHours, 1, 720, 48);
    const hoursSaved = stoppages.reduce((sum, r) => sum + Math.max(0, baseline - (r.done_at - r.line_down_at) / 3_600_000), 0);
    const rupees = stoppages.reduce((sum, r) => sum + Math.max(0, baseline - (r.done_at - r.line_down_at) / 3_600_000) * (r.cost_per_hr || 0), 0);

    const unmet = {};
    for (const r of all.filter((x) => x.status === 'unfilled')) {
      const key = describe(r.category, r.spec);
      unmet[key] = (unmet[key] || 0) + 1;
    }
    const stock = db.all('SELECT source, confirmed_at FROM stock WHERE world_id = ? AND qty > 0', worldId);

    return {
      requests: all.length,
      sampleRequests: all.filter((r) => r.sample).length,
      filled: done.length,
      fillRate: closed.length ? Math.round((done.length / closed.length) * 100) : null,
      medianMinToYes: median(all.filter((r) => r.first_yes_at).map((r) => (r.first_yes_at - r.created_at) / MIN)),
      medianMinToPart: median(done.map((r) => (r.done_at - r.line_down_at) / MIN)),
      baselineHours: baseline,
      hoursSaved: Math.round(hoursSaved),
      rupeesSaved: Math.round(rupees),
      unmet: Object.entries(unmet).map(([part, count]) => ({ part, count })).sort((a, b) => b.count - a.count),
      recent: done.sort((a, b) => a.done_at - b.done_at).slice(-12).map((r) => ({
        part: describe(r.category, r.spec), at: r.done_at, minutes: Math.round((r.done_at - r.line_down_at) / MIN), sample: Boolean(r.sample),
      })),
      stock: {
        total: stock.length,
        fresh: stock.filter((s) => now() - s.confirmed_at <= 7 * DAY).length,
        learnedFromReplies: stock.filter((s) => s.source === 'reply').length,
      },
    };
  }

  return {
    createWorld, deleteWorld, world, me, preview, createRequest, requestView, listRequests, confirm, received, markReturned, cancel,
    supplierView, supplierReply, handover, inventory, previewLines, addStock, removeStock, machines, network, addFirm, metrics, tick, inbox, inboxAddStock,
    inboxWorld: (token) => db.get('SELECT world_id FROM orgs WHERE inbox = ?', String(token))?.world_id ?? null,
    tokenWorld: (token) => db.get('SELECT world_id FROM alerts WHERE token = ?', String(token))?.world_id ?? null,
  };
}
