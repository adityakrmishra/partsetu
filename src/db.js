// SQLite storage using Node's built-in driver (no native build step, nothing to install).
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS worlds (
  id TEXT PRIMARY KEY, me_org_id INTEGER, created_at INTEGER, seen_at INTEGER
);
CREATE TABLE IF NOT EXISTS orgs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, world_id TEXT, name TEXT, type TEXT, area TEXT,
  lat REAL, lng REAL, categories TEXT, verified INTEGER, reply_min INTEGER, delivered INTEGER DEFAULT 0,
  inbox TEXT
);
CREATE TABLE IF NOT EXISTS stock (
  id INTEGER PRIMARY KEY AUTOINCREMENT, world_id TEXT, org_id INTEGER, category TEXT, spec TEXT,
  label TEXT, qty INTEGER, price INTEGER, condition TEXT, source TEXT, confirmed_at INTEGER
);
CREATE TABLE IF NOT EXISTS machines (
  id INTEGER PRIMARY KEY AUTOINCREMENT, world_id TEXT, org_id INTEGER, name TEXT, parts TEXT
);
CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, world_id TEXT, requester_id INTEGER, raw TEXT,
  category TEXT, spec TEXT, qty INTEGER, status TEXT, created_at INTEGER, line_down_at INTEGER,
  first_yes_at INTEGER, confirmed_at INTEGER, picked_at INTEGER, done_at INTEGER,
  wave INTEGER DEFAULT 0, next_wave_at INTEGER, chosen_alert_id INTEGER, pickup_code TEXT,
  code_tries INTEGER DEFAULT 0, cost_per_hr INTEGER, loan_due INTEGER, returned_at INTEGER,
  sample INTEGER DEFAULT 0, skip_org INTEGER, parent_id INTEGER
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, world_id TEXT, request_id INTEGER, org_id INTEGER,
  token TEXT UNIQUE, wave INTEGER, status TEXT, candidate TEXT, offer TEXT,
  sent_at INTEGER, seen_at INTEGER, replied_at INTEGER
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, world_id TEXT, request_id INTEGER, at INTEGER,
  kind TEXT, text TEXT
);
CREATE INDEX IF NOT EXISTS orgs_inbox ON orgs(inbox);
CREATE INDEX IF NOT EXISTS stock_world ON stock(world_id, category);
CREATE INDEX IF NOT EXISTS alerts_req ON alerts(request_id);
CREATE INDEX IF NOT EXISTS requests_world ON requests(world_id, status);
`;

const JSON_COLUMNS = ['categories', 'spec', 'parts', 'candidate', 'offer'];

function decode(row) {
  if (!row) return row;
  const out = { ...row };
  for (const key of JSON_COLUMNS) {
    if (typeof out[key] === 'string') out[key] = JSON.parse(out[key]);
  }
  return out;
}

const encode = (v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v !== null && typeof v === 'object' ? JSON.stringify(v) : v);

export function openDb(file = ':memory:') {
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  raw.exec(SCHEMA);
  return {
    all: (sql, ...args) => raw.prepare(sql).all(...args.map(encode)).map(decode),
    get: (sql, ...args) => decode(raw.prepare(sql).get(...args.map(encode))),
    run: (sql, ...args) => raw.prepare(sql).run(...args.map(encode)),
    insert(table, row) {
      const keys = Object.keys(row);
      const res = raw
        .prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`)
        .run(...keys.map((k) => encode(row[k])));
      return Number(res.lastInsertRowid);
    },
    update(table, id, patch) {
      const keys = Object.keys(patch);
      raw.prepare(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
        .run(...keys.map((k) => encode(patch[k])), id);
    },
    close: () => raw.close(),
  };
}
