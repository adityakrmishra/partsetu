// Turns messy free text ("6205 2rs c3 bearing gaya, 2 nos") into a structured part spec.
// Rule based on purpose: it runs offline, costs nothing and every decision can be explained.

import { BEARINGS, BEARING_BRANDS, OTHER_BRANDS, BELT_SECTIONS, CATEGORIES } from './catalog.js';

const DEVANAGARI_WORDS = [
  [/बे(अ|य)रिंग|बियरिंग|बेरिंग/g, ' bearing '],
  [/बेल्ट|पट्टा|पट्टी/g, ' belt '],
  [/से(न्|ं)सर/g, ' sensor '],
  [/(व्हॉल्व्ह|वॉल्व्ह|वाल्व|वॉल्व|व्हाल्व)/g, ' valve '],
  [/(कॉन्टॅक्टर|कॉन्टैक्टर|कांटेक्टर|कोन्टेक्टर)/g, ' contactor '],
  [/(ऑइल|ऑयल|तेल)\s*सील/g, ' oil seal '],
  [/नग|पीस/g, ' nos '],
];

export function normalise(text) {
  let t = String(text ?? '').slice(0, 400);
  t = t.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
  for (const [re, word] of DEVANAGARI_WORDS) t = t.replace(re, word);
  return t
    .toLowerCase()
    .replace(/[×✕]/g, 'x')
    .replace(/[“”″]/g, '"')
    .replace(/[,;|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function takeQty(t) {
  const patterns = [
    /\b(?:qty|quantity)\s*[:=-]?\s*(\d{1,3})\b/,
    /\b(\d{1,3})\s*(?:nos\b|pcs\b|pc\b|pieces?\b|nag\b|numbers?\b|sets?\b)/,
    /\bx\s?(\d{1,2})\s*$/,
    /^(\d{1,2})\s+(?=(?:v\s?-?)?(?:bearing|belt|sensor|valve|contactor|oil seal)s?\b)/,
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) return { qty: Math.max(1, Number(m[1])), rest: (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).trim() };
  }
  return { qty: null, rest: t };
}

function findBrand(t, list) {
  const upper = t.toUpperCase();
  return list.find((b) => new RegExp(`(^|[^A-Z])${b.replace('&', '\\&')}([^A-Z]|$)`).test(upper)) || null;
}

function parseDimensions(t) {
  const m = t.match(/(\d{1,3}(?:\.\d+)?)\s*(?:mm)?\s*[x*]\s*(\d{1,3}(?:\.\d+)?)\s*(?:mm)?\s*[x*]\s*(\d{1,3}(?:\.\d+)?)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

const UC_UNIT = /\b(uc|ucp|ucf|ucfl)\s?-?(20[4-8])\b/;
const BEARING_NO = /(?<![\d.])(6[023]\d{2}|222\d{2}|302\d{2})(?![\d.])/;

function parseBearing(t) {
  const spec = {};
  const unit = t.match(UC_UNIT);
  if (unit) {
    spec.designation = `UC${unit[2]}`;
    if (unit[1] !== 'uc') spec.housing = unit[1].toUpperCase();
  } else {
    const num = t.match(BEARING_NO);
    if (num && BEARINGS[num[1]]) spec.designation = num[1];
    else {
      const dims = parseDimensions(t);
      if (dims) {
        const hit = Object.entries(BEARINGS).find(([, d]) => d.every((v, i) => v === dims[i]));
        if (hit) spec.designation = hit[0];
        spec.dims = dims;
      }
    }
  }
  if (spec.designation) spec.dims = BEARINGS[spec.designation];

  // Suffixes are often glued to the number: 6205zz, 6205-2rs1/c3
  if (/2\s?rs|2\s?hrs|ddu|llu|2nsl|rubber seal/.test(t)) spec.seal = '2RS';
  else if (/zz|2\s?z(?![a-z])|metal shield/.test(t)) spec.seal = 'ZZ';
  else if (/(?<![a-z])open(?![a-z])/.test(t)) spec.seal = 'OPEN';
  else if (/(\d|[-\s])rs1?(?![a-z])/.test(t)) spec.seal = 'RS';
  else if (/(\d|-)z(?![a-z])/.test(t)) spec.seal = 'Z';

  if (/c3(?!\d)/.test(t)) spec.clearance = 'C3';
  else if (/c4(?!\d)/.test(t)) spec.clearance = 'C4';
  else if (/(?<![a-z])cn(?![a-z])/.test(t)) spec.clearance = 'CN';

  const brand = findBrand(t, BEARING_BRANDS);
  if (brand) spec.brand = brand;
  return spec;
}

const WEDGE_BELT = /\b(spz|spa|spb|spc|xpz|xpa|xpb|xpc)\s?-?\s?(\d{3,4})\b/;
const CLASSIC_BELT = /(?<![a-z0-9/])(ax|bx|cx|z|a|b|c|d)\s?-?\s?(\d{2,3})(?![a-z0-9/.])/;

function parseBelt(t) {
  const spec = {};
  const w = t.match(WEDGE_BELT);
  if (w) {
    spec.section = w[1].toUpperCase().replace(/^X/, 'SP');
    spec.cogged = w[1].startsWith('x') || undefined;
    spec.length = Number(w[2]);
    spec.unit = 'mm';
  } else {
    const c = t.match(CLASSIC_BELT);
    if (c) {
      const code = c[1].toUpperCase();
      spec.cogged = code.length === 2 || undefined;
      spec.section = code[0];
      spec.length = Number(c[2]);
      spec.unit = 'in';
    } else {
      const only = t.match(/\b([abcdz])\s*(?:section|type)\b|\b(?:section|type)\s*([abcdz])\b/);
      if (only) spec.section = (only[1] || only[2]).toUpperCase();
    }
  }
  const brand = findBrand(t, OTHER_BRANDS);
  if (brand) spec.brand = brand;
  return spec;
}

function parseSensor(t) {
  const spec = {};
  const connector = t.match(/\bm(8|12)\s*(connector|plug|socket)/);
  if (connector) spec.connection = 'CONNECTOR';
  else if (/connector|plug type/.test(t)) spec.connection = 'CONNECTOR';
  else if (/cable|\d\s?m(tr|eter)?\s+lead|wire type/.test(t)) spec.connection = 'CABLE';
  const body = connector ? t.replace(connector[0], ' ') : t;
  const thread = body.match(/\bm\s?-?(8|12|18|30)(?![\d])/);
  if (thread) spec.thread = `M${thread[1]}`;
  if (/(?<![a-z])pnp(?![a-z])/.test(t)) spec.output = 'PNP';
  else if (/(?<![a-z])npn(?![a-z])/.test(t)) spec.output = 'NPN';
  if (/(?<![a-z])no(?![a-z.])|normally open/.test(t)) spec.contact = 'NO';
  else if (/(?<![a-z])nc(?![a-z])|normally closed/.test(t)) spec.contact = 'NC';
  if (/non[\s-]?flush|unshielded/.test(t)) spec.mount = 'NONFLUSH';
  else if (/flush|shielded/.test(t)) spec.mount = 'FLUSH';
  const range = body.match(/(?<![a-z\d.])(\d{1,2}(?:\.\d)?)\s*mm/);
  if (range) spec.range = Number(range[1]);
  if (/(10\s*-\s*30|12|24)\s*v?\s*(dc)|\bdc\b|\b24\s*v\b|10\s*-\s*30\s*v/.test(t)) spec.supply = 'DC';
  else if (/\bac\b|230\s*v|220\s*v|110\s*v|90\s*-\s*250/.test(t)) spec.supply = 'AC';
  const brand = findBrand(t, OTHER_BRANDS);
  if (brand) spec.brand = brand;
  return spec;
}

function coilVoltage(t) {
  const m = t.match(/(?<![\d/])(24|110|220|230|240|380|415|440)\s*(?:v(?:olts?)?)?\s*(ac|dc)?(?![\d])(?=\s|$|[^a-z0-9])/);
  if (!m) return null;
  let volts = Number(m[1]);
  if (volts === 220 || volts === 240) volts = 230;
  if (volts === 380 || volts === 440) volts = 415;
  let kind = m[2] ? m[2].toUpperCase() : null;
  if (!kind) kind = volts === 24 ? (/\bac\b/.test(t) ? 'AC' : /\bdc\b/.test(t) ? 'DC' : null) : 'AC';
  return kind ? `${volts}V${kind}` : null;
}

function parseValve(t) {
  const spec = {};
  const fn = t.match(/\b([235])\s*\/\s*([23])\b(?!\s*")/);
  if (fn && ['5/2', '3/2', '5/3', '2/2'].includes(`${fn[1]}/${fn[2]}`)) spec.func = `${fn[1]}/${fn[2]}`;
  const port = t.match(/(?<![\d/])(1\/8|1\/4|3\/8|1\/2)(?![\d/])/);
  if (port) spec.port = port[1];
  const coil = coilVoltage(t);
  if (coil) spec.coil = coil;
  if (/double\s*(solenoid|coil|acting coil)/.test(t)) spec.solenoid = 'DOUBLE';
  else if (/single\s*(solenoid|coil)|spring return/.test(t)) spec.solenoid = 'SINGLE';
  const brand = findBrand(t, OTHER_BRANDS);
  if (brand) spec.brand = brand;
  return spec;
}

function parseContactor(t) {
  const spec = {};
  const tesys = t.match(/lc1\s?d\s?(\d{2})\s?-?(m7|bd|b7|q7|p7|n7|f7)?/);
  if (tesys) {
    spec.amps = Number(tesys[1]);
    const coil = { m7: '230VAC', p7: '230VAC', bd: '24VDC', b7: '24VAC', q7: '415VAC', n7: '415VAC', f7: '110VAC' }[tesys[2]];
    if (coil) spec.coil = coil;
    spec.brand = 'SCHNEIDER';
  }
  const amps = t.match(/(?<![\d.])(\d{1,3})\s*(?:a\b|amps?\b|amp\b)/);
  if (amps && !spec.amps) spec.amps = Number(amps[1]);
  if (!spec.coil) {
    const coil = coilVoltage(t);
    if (coil) spec.coil = coil;
  }
  const brand = findBrand(t, OTHER_BRANDS);
  if (brand) spec.brand = brand;
  return spec;
}

function parseOilSeal(t) {
  const spec = {};
  let dims = parseDimensions(t);
  if (!dims) {
    const m = t.match(/(?<![\d.])(\d{2,3})\s+(\d{2,3})\s+(\d{1,2})(?![\d.])/);
    if (m) dims = [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  if (dims) spec.dims = dims;
  if (/viton|fkm|fpm/.test(t)) spec.material = 'VITON';
  else if (/nbr|nitrile/.test(t)) spec.material = 'NBR';
  return spec;
}

function detectCategory(t) {
  if (/oil\s*seal/.test(t)) return 'oilseal';
  if (/contactor|lc1\s?d\s?\d{2}/.test(t)) return 'contactor';
  if (/valve|solenoid|(?<!\d)[35]\s*\/\s*[23]\s*way/.test(t)) return 'valve';
  if (/sensor|prox|(?<![a-z])(pnp|npn)(?![a-z])/.test(t)) return 'sensor';
  if (/belt|(?<![a-z])(spz|spa|spb|spc|xpz|xpa|xpb|xpc)\s?-?\s?\d{3}/.test(t)) return 'vbelt';
  if (/bearing|\bbrg\b|pillow block/.test(t) || UC_UNIT.test(t)) return 'bearing';
  const num = t.match(BEARING_NO);
  if (num && BEARINGS[num[1]]) return 'bearing';
  if (/\b(ax|bx|cx)\s?-?\s?\d{2,3}\b|\b[abcdz]-\d{2,3}\b/.test(t)) return 'vbelt';
  if (/\b5\s*\/\s*[23]\b|\b3\s*\/\s*2\b/.test(t)) return 'valve';
  if (/^\s*[abc]\s?\d{2,3}\s*$/.test(t)) return 'vbelt';
  return 'other';
}

const PARSERS = {
  bearing: parseBearing, vbelt: parseBelt, sensor: parseSensor,
  valve: parseValve, contactor: parseContactor, oilseal: parseOilSeal,
};

/** True when the spec identifies a specific part, not just a family. */
export function isIdentified(category, spec) {
  switch (category) {
    case 'bearing': return Boolean(spec.designation);
    case 'vbelt': return Boolean(spec.section && spec.length);
    case 'sensor': return Boolean(spec.thread);
    case 'valve': return Boolean(spec.func);
    case 'contactor': return Boolean(spec.amps);
    case 'oilseal': return Boolean(spec.dims);
    default: return Boolean(spec.text);
  }
}

export function describe(category, spec = {}) {
  const join = (...parts) => parts.filter(Boolean).join(' · ');
  switch (category) {
    case 'bearing': {
      const size = spec.dims ? `${spec.dims.join('×')} mm` : null;
      const seal = { '2RS': 'rubber seals (2RS)', ZZ: 'metal shields (ZZ)', OPEN: 'open', RS: 'one rubber seal', Z: 'one shield' }[spec.seal];
      return join(`${spec.housing || ''}${spec.housing ? ' / ' : ''}${spec.designation || 'Bearing'}`, size, seal, spec.clearance === 'CN' ? 'normal clearance' : spec.clearance, spec.brand);
    }
    case 'vbelt':
      return join(spec.section && spec.length ? `${spec.section}${spec.cogged ? ' cogged' : ''}-${spec.length}${spec.unit === 'mm' ? ' mm' : ''}` : 'V-belt', spec.brand);
    case 'sensor':
      return join(spec.thread || 'Sensor', spec.output, spec.contact, spec.range && `${spec.range} mm range`, spec.supply && `${spec.supply} supply`,
        spec.mount && (spec.mount === 'FLUSH' ? 'flush' : 'non-flush'), spec.connection && spec.connection.toLowerCase(), spec.brand);
    case 'valve':
      return join(spec.func ? `${spec.func} valve` : 'Solenoid valve', spec.port && `${spec.port}" port`, spec.coil, spec.solenoid && `${spec.solenoid.toLowerCase()} solenoid`, spec.brand);
    case 'contactor':
      return join(spec.amps ? `${spec.amps} A contactor` : 'Contactor', spec.coil && `${spec.coil} coil`, spec.brand);
    case 'oilseal':
      return join(spec.dims ? `Oil seal ${spec.dims.join('×')}` : 'Oil seal', spec.material);
    default:
      return spec.text || 'Part';
  }
}

export function parsePart(text) {
  const clean = normalise(text);
  const { qty, rest } = takeQty(clean);
  const category = clean ? detectCategory(rest) : 'other';
  const spec = category === 'other' ? { text: String(text ?? '').trim().slice(0, 120) } : PARSERS[category](rest);
  for (const k of Object.keys(spec)) if (spec[k] === undefined) delete spec[k];
  const identified = isIdentified(category, spec);
  return {
    category,
    categoryLabel: CATEGORIES[category].en,
    spec,
    qty,
    identified,
    summary: describe(category, spec),
  };
}

export { BELT_SECTIONS };
