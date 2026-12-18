import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePart } from '../src/engine/parse.js';
import { checkFit } from '../src/engine/fit.js';

const spec = (text) => parsePart(text).spec;

const PARSE_CASES = [
  ['6205 2RS C3 bearing gaya, 2 nos', 'bearing', { designation: '6205', seal: '2RS', clearance: 'C3' }, 2],
  ['SKF 6205-2RS1/C3', 'bearing', { designation: '6205', seal: '2RS', clearance: 'C3', brand: 'SKF' }],
  ['6205zz', 'bearing', { designation: '6205', seal: 'ZZ' }],
  ['Brg 6305 open', 'bearing', { designation: '6305', seal: 'OPEN' }],
  ['bearing 25x52x15', 'bearing', { designation: '6205' }],
  ['६२०५ बेअरिंग २ नग', 'bearing', { designation: '6205' }, 2],
  ['UCP205 pillow block', 'bearing', { designation: 'UC205', housing: 'UCP' }],
  ['22208 spherical bearing', 'bearing', { designation: '22208' }],
  ['V belt B-56', 'vbelt', { section: 'B', length: 56, unit: 'in' }],
  ['belt B56 fenner qty 4', 'vbelt', { section: 'B', length: 56, brand: 'FENNER' }, 4],
  ['SPB 2000 belt', 'vbelt', { section: 'SPB', length: 2000, unit: 'mm' }],
  ['AX-42', 'vbelt', { section: 'A', length: 42, cogged: true }],
  ['A 42 व्ही बेल्ट', 'vbelt', { section: 'A', length: 42 }],
  ['prox sensor M18 PNP NO 8mm 24vdc', 'sensor', { thread: 'M18', output: 'PNP', contact: 'NO', range: 8, supply: 'DC' }],
  ['M12 npn nc sensor flush with cable', 'sensor', { thread: 'M12', output: 'NPN', contact: 'NC', mount: 'FLUSH', connection: 'CABLE' }],
  ['M18 sensor M12 connector PNP', 'sensor', { thread: 'M18', connection: 'CONNECTOR', output: 'PNP' }],
  ['solenoid valve 5/2 1/4 24v dc', 'valve', { func: '5/2', port: '1/4', coil: '24VDC' }],
  ['5/2 valve 1/8" 230V AC double solenoid', 'valve', { func: '5/2', port: '1/8', coil: '230VAC', solenoid: 'DOUBLE' }],
  ['contactor 18A 230V coil', 'contactor', { amps: 18, coil: '230VAC' }],
  ['LC1D25BD', 'contactor', { amps: 25, coil: '24VDC', brand: 'SCHNEIDER' }],
  ['oil seal 25x40x7 viton 10 nos', 'oilseal', { dims: [25, 40, 7], material: 'VITON' }, 10],
  ['hydraulic pump coupling spider', 'other', {}],
  ['2 bearing 6205 chahiye', 'bearing', { designation: '6205' }, 2],
  ['6205 बेयरिंग चाहिए', 'bearing', { designation: '6205' }],
  ['V belt SPB2000', 'vbelt', { section: 'SPB', length: 2000 }],
  ['LC1D09M7', 'contactor', { amps: 9, coil: '230VAC' }],
];

for (const [text, category, expected, qty] of PARSE_CASES) {
  test(`reads "${text}"`, () => {
    const got = parsePart(text);
    assert.equal(got.category, category);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(got.spec[key], value, key);
    assert.equal(got.qty, qty ?? null, 'quantity');
  });
}

test('sensor "NO" contact is not read as a quantity', () => {
  const got = parsePart('M12 PNP NO sensor');
  assert.equal(got.qty, null);
  assert.equal(got.spec.contact, 'NO');
});

const FIT_CASES = [
  ['bearing', '6205 2RS C3', '6205-2RS C3', 'exact'],
  ['bearing', 'SKF 6205 2RS', 'NBC 6205 2RS', 'fits'],
  ['bearing', '6205 2RS', '6205 ZZ', 'care'],
  ['bearing', '6205 2RS C3', '6205 2RS CN', 'change'],
  ['bearing', '6205', '6305', 'no'],
  ['bearing', '6205', '6206', 'no'],
  ['vbelt', 'B-56', 'B-56', 'exact'],
  ['vbelt', 'B-56', 'B-57', 'change'],
  ['vbelt', 'B-100', 'B-101', 'care'],
  ['vbelt', 'B-56', 'B-60', 'no'],
  ['vbelt', 'B-56', 'A-56', 'no'],
  ['sensor', 'M18 PNP NO 24V sensor', 'M18 PNP NO DC sensor', 'exact'],
  ['sensor', 'M18 PNP NO sensor', 'M18 NPN NO sensor', 'change'],
  ['sensor', 'M18 PNP sensor', 'M12 PNP sensor', 'no'],
  ['sensor', 'M18 sensor 24vdc', 'M18 sensor 230v ac', 'no'],
  ['valve', '5/2 valve 1/4 24V DC', '5/2 valve 1/4 230V AC', 'change'],
  ['valve', '5/2 valve', '3/2 valve', 'no'],
  ['contactor', 'contactor 18A 230V', 'contactor 12A 230V', 'no'],
  ['contactor', 'contactor 18A 230V', 'contactor 25A 230V', 'fits'],
  ['oilseal', 'oil seal 25x40x7', 'oil seal 25x42x7', 'no'],
];

for (const [category, need, offer, verdict] of FIT_CASES) {
  test(`${category}: need ${need}, offered ${offer} => ${verdict}`, () => {
    const result = checkFit(category, spec(need), spec(offer));
    assert.equal(result.verdict, verdict, JSON.stringify(result.reasons));
    if (verdict !== 'exact') assert.ok(result.reasons.length, 'explains itself');
  });
}
