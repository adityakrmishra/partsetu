// Sample industrial cluster around Nagpur. Every firm, stock record and past request here is
// FICTIONAL and exists so the product can be tried without signing anyone up.
import { randomBytes } from 'node:crypto';
import { parsePart } from './engine/parse.js';

const DAY = 86_400_000;
const MIN = 60_000;

// key, name, type, area, lat, lng, categories handled, verified, usual reply (min)
const FIRMS = [
  ['me', 'Orange City Packaging', 'factory', 'Hingna MIDC', 21.1062, 78.9752, [], 1, 6],
  ['vain', 'Vainganga Gear Works', 'factory', 'Hingna MIDC', 21.1140, 78.9676, [], 1, 6],
  ['pench', 'Pench Polymers', 'factory', 'Hingna MIDC', 21.0975, 78.9836, [], 1, 9],
  ['tadoba', 'Tadoba Foods', 'factory', 'MIHAN', 21.0452, 79.0428, [], 1, 12],
  ['kanhan', 'Kanhan Textiles', 'factory', 'Butibori MIDC', 20.9362, 78.9985, [], 1, 15],
  ['gorewada', 'Gorewada Auto Parts', 'factory', 'Wadi', 21.1508, 78.9952, [], 0, 10],
  ['ramtek', 'Ramtek Cement Products', 'factory', 'Kalmeshwar', 21.2265, 78.9215, [], 1, 14],
  ['itwari', 'Itwari Bearing House', 'dealer', 'Itwari', 21.1532, 79.1090, ['bearing', 'oilseal'], 1, 4],
  ['hpts', 'Hingna Transmission Stores', 'dealer', 'Hingna Road', 21.1185, 78.9928, ['bearing', 'vbelt', 'oilseal'], 1, 3],
  ['futala', 'Futala Automation', 'dealer', 'Amravati Road', 21.1512, 79.0424, ['sensor', 'contactor'], 1, 5],
  ['wadipn', 'Wadi Pneumatics', 'dealer', 'Wadi', 21.1551, 79.0012, ['valve'], 1, 5],
  ['butisup', 'Butibori Industrial Supplies', 'dealer', 'Butibori MIDC', 20.9408, 79.0052, ['bearing', 'vbelt', 'contactor', 'valve'], 0, 7],
  ['vmr', 'Vidarbha Motor Repairs', 'repair', 'Hingna MIDC', 21.1098, 78.9801, ['bearing', 'contactor', 'other'], 1, 8],
  ['mms', 'MIHAN Maintenance Services', 'repair', 'MIHAN', 21.0605, 79.0512, ['sensor', 'valve', 'other'], 1, 11],
  ['ambz', 'Ambazari Engineering Works', 'repair', 'Ambazari', 21.1302, 79.0331, ['oilseal', 'vbelt', 'other'], 0, 13],
];

// firm, description as it might be written in a register, qty, price (Rs), days since confirmed, condition
const STOCK = [
  ['vain', '6205 2RS C3 NBC bearing', 4, 260, 3],
  ['vain', 'M18 PNP NO 8mm 24vdc sensor', 2, 850, 3],
  ['vain', 'contactor 18A 230V', 1, 1450, 96],
  ['pench', 'V belt B-57', 3, 310, 20],
  ['pench', '5/2 solenoid valve 1/4 230V AC', 1, 1900, 34],
  ['tadoba', 'UCP205 pillow block', 2, 720, 12],
  ['tadoba', 'M18 NPN NO sensor 24v', 4, 700, 12],
  ['kanhan', '6305 2RS bearing', 6, 340, 8],
  ['kanhan', 'V belt B-56', 6, 290, 8],
  ['gorewada', 'V belt B-56 Fenner', 2, 330, 210],
  ['gorewada', '6206 ZZ bearing', 5, 280, 210],
  ['ramtek', 'contactor 32A 230V', 2, 2400, 41],
  ['ramtek', 'V belt SPB 2000', 4, 620, 41],
  ['itwari', 'SKF 6205-2RS C3 bearing', 25, 410, 1],
  ['itwari', '6305 2RS C3 bearing', 12, 520, 1],
  ['itwari', 'oil seal 25x40x7 NBR', 40, 35, 1],
  ['itwari', 'UC205 insert bearing', 10, 260, 1],
  ['hpts', '6205 ZZ bearing', 8, 230, 0],
  ['hpts', 'V belt B-56 PIX', 14, 340, 0],
  ['hpts', 'V belt A-42', 20, 180, 0],
  ['hpts', 'oil seal 35x52x7', 10, 45, 0],
  ['futala', 'M18 PNP NO sensor 8mm 24vdc Omron', 6, 1350, 2],
  ['futala', 'M12 PNP NO sensor 4mm 24vdc', 9, 900, 2],
  ['futala', 'contactor 18A 230V coil Schneider', 5, 1750, 2],
  ['futala', 'contactor 18A 24V DC coil', 2, 2100, 2],
  ['wadipn', '5/2 solenoid valve 1/4 24V DC Janatics', 3, 2200, 5],
  ['wadipn', '5/2 valve 1/8 24V DC', 6, 1700, 5],
  ['butisup', '6205 2RS bearing', 10, 250, 55],
  ['butisup', 'contactor 25A 230V', 3, 2050, 55],
  ['vmr', '6205 2RS CN bearing', 4, 210, 6],
  ['vmr', '6306 ZZ bearing', 3, 380, 6],
  ['mms', '5/2 solenoid valve 1/4 24V DC', 1, 1200, 60, 'refurbished'],
  ['ambz', 'oil seal 25x40x7 viton', 6, 120, 70],
];

const MACHINES = [
  ['me', 'Conveyor 2, carton line', ['6205 2RS C3 bearing', 'V belt B-56']],
  ['me', 'Carton sealer', ['M18 PNP NO 8mm 24vdc sensor']],
  ['me', 'Pusher cylinder', ['5/2 solenoid valve 1/4 24V DC']],
  ['me', 'Air compressor', ['contactor 18A 230V', 'oil seal 25x40x7']],
  ['pench', 'Granule conveyor', ['6205 2RS bearing', 'V belt B-56']],
  ['tadoba', 'Filling line', ['M18 PNP NO 24v sensor', '5/2 valve 1/4 24v dc']],
  ['ramtek', 'Block press', ['contactor 18A 230V']],
];

// Past requests shown on the dashboard, clearly flagged as sample history.
// description, days ago, minutes to first yes (null = never found), minutes to part received
const HISTORY = [
  ['6206 ZZ bearing', 26, 6, 58], ['V belt B-56', 24, 4, 41], ['M18 PNP NO sensor', 21, 11, 72],
  ['contactor 18A 230V', 19, 5, 66], ['SPB 2000 belt', 17, 19, 130], ['oil seal 45x62x8 viton', 15, null, null],
  ['6305 2RS C3 bearing', 12, 3, 55], ['5/2 valve 1/4 24v dc', 10, 8, 49], ['UCP205 pillow block', 8, 14, 88],
  ['oil seal 45x62x8 viton', 6, null, null], ['V belt A-42', 4, 2, 37], ['6205 2RS C3 bearing', 2, 5, 34],
];

export function seedWorld(db, worldId, now = Date.now()) {
  const ids = {};
  for (const [key, name, type, area, lat, lng, categories, verified, replyMin] of FIRMS) {
    ids[key] = db.insert('orgs', { world_id: worldId, name, type, area, lat, lng, categories, verified, reply_min: replyMin, inbox: randomBytes(12).toString('base64url') });
  }
  for (const [firm, label, qty, price, days, condition = 'new'] of STOCK) {
    const { category, spec } = parsePart(label);
    db.insert('stock', {
      world_id: worldId, org_id: ids[firm], category, spec, label, qty, price, condition,
      source: 'sample', confirmed_at: now - days * DAY,
    });
  }
  for (const [firm, name, parts] of MACHINES) {
    db.insert('machines', {
      world_id: worldId, org_id: ids[firm], name,
      parts: parts.map((label) => {
        const { category, spec, summary } = parsePart(label);
        return { label, category, spec, summary };
      }),
    });
  }
  for (const [label, daysAgo, yes, done] of HISTORY) {
    const { category, spec } = parsePart(label);
    const at = now - daysAgo * DAY;
    db.insert('requests', {
      world_id: worldId, requester_id: ids.me, raw: label, category, spec, qty: 1,
      status: done ? 'done' : 'unfilled', created_at: at, line_down_at: at,
      first_yes_at: yes ? at + yes * MIN : null, done_at: done ? at + done * MIN : null,
      cost_per_hr: 15000, sample: 1,
    });
  }
  return ids.me;
}
