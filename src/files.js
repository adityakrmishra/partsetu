// Reads stock lists as people actually keep them: CSV, or the first sheet of an .xlsx file.
// Both return an array of rows (arrays of strings).
import { inflateRawSync } from 'node:zlib';

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const clean = text.replace(/^\uFEFF/, '');
  const delimiter = (clean.split('\n')[0].match(/\t/) && '\t') || (clean.split('\n')[0].match(/;/) && !clean.split('\n')[0].includes(',') ? ';' : ',');
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const MAX_ENTRY = 8_000_000;

function unzip(buffer) {
  let end = -1;
  for (let i = buffer.length - 22; i >= 0 && i >= buffer.length - 22 - 65535; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('Not an .xlsx file.');
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    const method = buffer.readUInt16LE(at + 10);
    const size = buffer.readUInt32LE(at + 20);
    const nameLen = buffer.readUInt16LE(at + 28);
    const extraLen = buffer.readUInt16LE(at + 30);
    const commentLen = buffer.readUInt16LE(at + 32);
    const local = buffer.readUInt32LE(at + 42);
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLen);
    const dataStart = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    entries.set(name, () => {
      const data = buffer.subarray(dataStart, dataStart + size);
      return (method === 8 ? inflateRawSync(data, { maxOutputLength: MAX_ENTRY }) : data).toString('utf8');
    });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

const unescapeXml = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&');

const textOf = (xml) => unescapeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));

export function parseXlsx(buffer) {
  const zip = unzip(buffer);
  const sheetName = [...zip.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!sheetName) throw new Error('No sheet found in the file.');
  const sharedXml = zip.get('xl/sharedStrings.xml')?.() ?? '';
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  const rows = [];
  for (const [, body] of zip.get(sheetName)().matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const [, attrs, inner = ''] of body.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attrs.match(/r="([A-Z]+)\d+"/)?.[1] ?? '';
      const col = [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const type = attrs.match(/t="(\w+)"/)?.[1];
      const value = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let cell = '';
      if (type === 's') cell = shared[Number(value)] ?? '';
      else if (type === 'inlineStr') cell = textOf(inner);
      else if (value !== undefined) cell = unescapeXml(value);
      row[col >= 0 ? col : row.length] = cell;
    }
    rows.push(Array.from(row, (c) => c ?? ''));
  }
  return rows;
}

const HEADERS = {
  text: /part|item|desc|material|name|particular|सामान|सुटा/i,
  qty: /qty|quantity|stock|balance|nos|count|नग/i,
  price: /price|rate|cost|mrp|किंमत|दाम/i,
  brand: /brand|make/i,
  size: /size|spec|model|number|part\s*no/i,
};
const SERIAL = /^(s|sr|sl|serial)\.?\s*(no\.?|number)?$|^#$|^अ\.?\s*क्र/i;

/** Turn a sheet with any column order into { text, qty, price } items. */
export function rowsToItems(rows) {
  const filled = rows.filter((r) => r.some((c) => String(c).trim()));
  if (!filled.length) return [];
  const head = filled[0].map((c) => String(c).trim());
  const serial = head.map((h, i) => (SERIAL.test(h) ? i : -1)).filter((i) => i >= 0);
  const find = (re, taken = []) => head.findIndex((h, i) => !taken.includes(i) && !serial.includes(i) && re.test(h));
  const looksLikeHeader = head.some((h) => HEADERS.text.test(h) || HEADERS.qty.test(h)) && !head.some((h) => /\d{3,}/.test(h));
  if (!looksLikeHeader) return filled.map((r) => ({ text: r.map((c) => String(c).trim()).filter(Boolean).join(' ') }));

  const qty = find(HEADERS.qty);
  const price = find(HEADERS.price, [qty]);
  const text = find(HEADERS.text, [qty, price]);
  const extras = [find(HEADERS.size, [qty, price, text]), find(HEADERS.brand, [qty, price, text])].filter((i) => i >= 0);
  return filled.slice(1).map((r) => ({
    text: (text >= 0 ? [text, ...extras] : head.map((_, i) => i).filter((i) => i !== qty && i !== price && !serial.includes(i)))
      .map((i) => String(r[i] ?? '').trim()).filter(Boolean).join(' '),
    qty: qty >= 0 ? String(r[qty] ?? '').replace(/[^\d]/g, '') : undefined,
    price: price >= 0 ? String(r[price] ?? '').replace(/[^\d.]/g, '') : undefined,
  })).filter((i) => i.text);
}
