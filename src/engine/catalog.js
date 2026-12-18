// Reference data used by the parser and the fit checker.
// Bearing boundary dimensions are the ISO 15 / ISO 355 metric series: [bore, outer, width] in mm.

export const BEARINGS = {
  // 60xx light series
  '6000': [10, 26, 8], '6001': [12, 28, 8], '6002': [15, 32, 9], '6003': [17, 35, 10],
  '6004': [20, 42, 12], '6005': [25, 47, 12], '6006': [30, 55, 13], '6007': [35, 62, 14],
  '6008': [40, 68, 15], '6009': [45, 75, 16], '6010': [50, 80, 16],
  // 62xx medium series
  '6200': [10, 30, 9], '6201': [12, 32, 10], '6202': [15, 35, 11], '6203': [17, 40, 12],
  '6204': [20, 47, 14], '6205': [25, 52, 15], '6206': [30, 62, 16], '6207': [35, 72, 17],
  '6208': [40, 80, 18], '6209': [45, 85, 19], '6210': [50, 90, 20], '6211': [55, 100, 21],
  '6212': [60, 110, 22],
  // 63xx heavy series
  '6300': [10, 35, 11], '6301': [12, 37, 12], '6302': [15, 42, 13], '6303': [17, 47, 14],
  '6304': [20, 52, 15], '6305': [25, 62, 17], '6306': [30, 72, 19], '6307': [35, 80, 21],
  '6308': [40, 90, 23], '6309': [45, 100, 25], '6310': [50, 110, 27],
  // spherical roller
  '22205': [25, 52, 18], '22206': [30, 62, 20], '22208': [40, 80, 23], '22210': [50, 90, 23],
  '22212': [60, 110, 28],
  // taper roller
  '30204': [20, 47, 15.25], '30205': [25, 52, 16.25], '30206': [30, 62, 17.25],
  '30207': [35, 72, 18.25], '30208': [40, 80, 19.75],
  // insert bearings used in conveyor pillow blocks
  'UC204': [20, 47, 31], 'UC205': [25, 52, 34.1], 'UC206': [30, 62, 38.1],
  'UC207': [35, 72, 42.9], 'UC208': [40, 80, 49.2],
};

export const BEARING_BRANDS = ['SKF', 'FAG', 'NBC', 'NTN', 'NSK', 'TIMKEN', 'ZKL', 'URB', 'NACHI', 'KOYO'];
export const OTHER_BRANDS = [
  'FENNER', 'PIX', 'GATES', 'CONTITECH', 'OMRON', 'PEPPERL', 'AUTONICS', 'SICK', 'BALLUFF', 'IFM',
  'FESTO', 'SMC', 'JANATICS', 'TECHNO', 'SCHNEIDER', 'SIEMENS', 'ABB', 'L&T',
];

// Classical V-belts: top width x height (mm). Wedge belts follow ISO 4184.
export const BELT_SECTIONS = {
  Z: { width: 10, kind: 'classical' }, A: { width: 13, kind: 'classical' },
  B: { width: 17, kind: 'classical' }, C: { width: 22, kind: 'classical' },
  D: { width: 32, kind: 'classical' },
  SPZ: { width: 9.7, kind: 'wedge' }, SPA: { width: 12.7, kind: 'wedge' },
  SPB: { width: 16.3, kind: 'wedge' }, SPC: { width: 22, kind: 'wedge' },
};

export const CATEGORIES = {
  bearing: { en: 'Bearing', hi: 'बेयरिंग', mr: 'बेअरिंग' },
  vbelt: { en: 'V-belt', hi: 'वी-बेल्ट', mr: 'व्ही-बेल्ट' },
  sensor: { en: 'Proximity sensor', hi: 'प्रॉक्सिमिटी सेंसर', mr: 'प्रॉक्सिमिटी सेन्सर' },
  valve: { en: 'Solenoid valve', hi: 'सोलेनॉइड वाल्व', mr: 'सोलेनॉइड व्हॉल्व्ह' },
  contactor: { en: 'Contactor', hi: 'कॉन्टैक्टर', mr: 'कॉन्टॅक्टर' },
  oilseal: { en: 'Oil seal', hi: 'ऑयल सील', mr: 'ऑइल सील' },
  other: { en: 'Other part', hi: 'अन्य पार्ट', mr: 'इतर सुटा भाग' },
};

// Questions asked only when the answer changes whether a part will fit.
export const QUESTIONS = {
  bearing: [
    {
      key: 'seal', ask: 'What covers the balls on the old bearing?',
      help: 'Black or red rubber = 2RS. Flat metal discs = ZZ. Balls visible = open.',
      options: [['2RS', 'Rubber seals (2RS)'], ['ZZ', 'Metal shields (ZZ)'], ['OPEN', 'Open, balls visible']],
    },
    {
      key: 'clearance', ask: 'Is C3 printed on the old bearing?',
      help: 'C3 means extra internal play. Motor bearings usually need it.',
      options: [['C3', 'Yes, C3'], ['CN', 'No, nothing printed']],
    },
  ],
  vbelt: [],
  sensor: [
    {
      key: 'output', ask: 'PNP or NPN?',
      help: 'Printed on the sensor label or its wiring diagram.',
      options: [['PNP', 'PNP'], ['NPN', 'NPN']],
    },
    {
      key: 'contact', ask: 'Normally open or normally closed?',
      help: 'Look for NO or NC on the label.',
      options: [['NO', 'NO (normally open)'], ['NC', 'NC (normally closed)']],
    },
    {
      key: 'supply', ask: 'What voltage feeds the sensor?',
      help: '3 thin wires into a PLC is usually 24 V DC.',
      options: [['DC', '10-30 V DC'], ['AC', '230 V AC']],
    },
  ],
  valve: [
    {
      key: 'coil', ask: 'What is written on the coil?',
      help: 'The black block on top of the valve shows the voltage.',
      options: [['24VDC', '24 V DC'], ['230VAC', '230 V AC'], ['110VAC', '110 V AC']],
    },
    {
      key: 'port', ask: 'Pipe port size?',
      help: '1/4 inch is the most common on small cylinders.',
      options: [['1/8', '1/8"'], ['1/4', '1/4"'], ['3/8', '3/8"'], ['1/2', '1/2"']],
    },
  ],
  contactor: [
    {
      key: 'coil', ask: 'What is the coil voltage?',
      help: 'Printed near terminals A1 and A2.',
      options: [['24VDC', '24 V DC'], ['24VAC', '24 V AC'], ['230VAC', '230 V AC'], ['415VAC', '415 V AC']],
    },
  ],
  oilseal: [],
  other: [],
};
