// Answers one question: "If they send this part, will it actually work?"
// Every verdict comes with plain-language reasons so a technician can check them.

import { BELT_SECTIONS } from './catalog.js';

const RANK = { same: 0, info: 1, care: 2, change: 3, no: 4 };
export const VERDICTS = {
  exact: { tier: 0, label: 'Exact match' },
  fits: { tier: 0, label: 'Fits' },
  care: { tier: 1, label: 'Fits, take care' },
  change: { tier: 2, label: 'Needs a change' },
  ask: { tier: 3, label: 'Not confirmed, ask' },
  no: { tier: 9, label: 'Will not fit' },
};

function conclude(reasons) {
  const worst = reasons.reduce((max, r) => Math.max(max, RANK[r.level]), 0);
  const verdict = ['exact', 'fits', 'care', 'change', 'no'][worst];
  if (!reasons.length) reasons = [{ level: 'same', text: 'Matches everything you told me.' }];
  // Show the most serious reason first.
  const ordered = [...reasons].sort((a, b) => RANK[b.level] - RANK[a.level]);
  return { verdict, label: VERDICTS[verdict].label, tier: VERDICTS[verdict].tier, reasons: ordered };
}

const R = (level, text) => ({ level, text });

function brandNote(need, offer) {
  return need.brand && offer.brand && need.brand !== offer.brand
    ? [R('info', `Different make (${offer.brand}, not ${need.brand}), same standard size.`)]
    : [];
}

function fitBearing(need, offer) {
  if (!offer.designation) return [R('care', 'Seller record does not show the bearing number. Ask for a photo.')];
  if (need.designation !== offer.designation) {
    const a = need.dims;
    const b = offer.dims;
    if (a && b && a[0] === b[0]) {
      return [R('no', `Same ${a[0]} mm shaft, but it is ${b[1]}×${b[2]} mm outside against ${a[1]}×${a[2]} mm. It will not sit in the housing.`)];
    }
    return [R('no', `Different bearing: ${offer.designation}${b ? ` is ${b.join('×')} mm` : ''}, you need ${need.designation}.`)];
  }
  const out = [];
  if (need.housing && !offer.housing) out.push(R('change', `This is the insert bearing only. Your ${need.housing} housing must be reused.`));
  if (need.seal && offer.seal && need.seal !== offer.seal) {
    if (need.seal === '2RS' && offer.seal === 'ZZ') out.push(R('care', 'Metal shields instead of rubber seals: dust and water can get in. Fine in a dry, clean spot.'));
    else if (need.seal === 'ZZ' && offer.seal === '2RS') out.push(R('care', 'Rubber seals instead of metal shields: runs warmer at high speed.'));
    else if (offer.seal === 'OPEN') out.push(R('change', 'Open bearing: needs grease and dust protection. Temporary use only.'));
    else if (need.seal === 'OPEN') out.push(R('care', 'Sealed type offered: remove the seals if this runs in an oil bath.'));
    else out.push(R('care', 'Sealed on one side only. Fit the covered side towards the dirt.'));
  } else if (need.seal && !offer.seal) {
    out.push(R('care', 'Seller has not said if it is sealed or shielded. Confirm before dispatch.'));
  }
  if (need.clearance === 'C3' && offer.clearance !== 'C3') {
    if (offer.clearance === 'C4') out.push(R('care', 'C4 has more play than C3. Watch for noise.'));
    else if (offer.clearance === 'CN') out.push(R('change', 'You need C3 (extra play for heat). A normal bearing can overheat: emergency use only.'));
    else out.push(R('care', 'Confirm C3 is printed on the box before dispatch.'));
  } else if (need.clearance === 'CN' && offer.clearance && offer.clearance !== 'CN') {
    out.push(R('care', `${offer.clearance} has a little more play. Usually fine on conveyors and motors.`));
  }
  return [...out, ...brandNote(need, offer)];
}

function fitBelt(need, offer) {
  if (!offer.section || !offer.length) return [R('care', 'Seller record does not show section and length. Ask for a photo.')];
  if (need.section !== offer.section) {
    const a = BELT_SECTIONS[need.section]?.width;
    const b = BELT_SECTIONS[offer.section]?.width;
    return [R('no', `${offer.section} section (${b} mm wide) will not seat in a ${need.section} pulley groove (${a} mm).`)];
  }
  if (!need.length) return [R('care', 'You have not given a length. Match it on the old belt.')];
  const out = [];
  const diff = (offer.length - need.length) / need.length;
  const pct = Math.abs(diff * 100);
  const word = diff > 0 ? 'longer' : 'shorter';
  const unit = need.unit === 'mm' ? 'mm' : 'inch';
  if (pct > 2.5) out.push(R('no', `${Math.abs(offer.length - need.length)} ${unit} ${word}: too far out to tension.`));
  else if (pct > 1.2) out.push(R('change', `${Math.abs(offer.length - need.length)} ${unit} ${word}: only if the motor has enough take-up travel.`));
  else if (pct > 0) out.push(R('care', `${Math.abs(offer.length - need.length)} ${unit} ${word}: adjust the motor position to set tension.`));
  if (!need.cogged && offer.cogged) out.push(R('info', 'Cogged version. Runs in the same pulley.'));
  if (need.cogged && !offer.cogged) out.push(R('care', 'Plain belt instead of cogged: may run hotter on small pulleys.'));
  return [...out, ...brandNote(need, offer)];
}

function fitSensor(need, offer) {
  if (!offer.thread) return [R('care', 'Seller record does not show the thread size. Ask for a photo.')];
  if (need.thread !== offer.thread) return [R('no', `${offer.thread} body will not fit a ${need.thread} mounting hole.`)];
  const out = [];
  const unsure = [];
  if (need.supply && offer.supply && need.supply !== offer.supply) {
    out.push(R('no', `${offer.supply} sensor on a ${need.supply} circuit will not work and may burn.`));
  } else if (need.supply && !offer.supply) unsure.push('voltage');
  if (need.output && offer.output && need.output !== offer.output) {
    out.push(R('change', `${offer.output} instead of ${need.output}: your PLC input will not read it without rewiring or a relay.`));
  } else if (need.output && !offer.output) unsure.push('PNP/NPN');
  if (need.contact && offer.contact && need.contact !== offer.contact) {
    out.push(R('change', `${offer.contact} instead of ${need.contact}: the signal is reversed, so the PLC logic must change.`));
  } else if (need.contact && !offer.contact) unsure.push('NO/NC');
  if (need.mount && offer.mount && need.mount !== offer.mount) {
    if (need.mount === 'FLUSH') out.push(R('change', 'Non-flush type: if buried in metal it can stay ON. Needs a clear collar around the tip.'));
    else out.push(R('care', 'Flush type has a shorter sensing distance. Set the gap again.'));
  }
  if (need.range && offer.range && offer.range < need.range) {
    out.push(R(offer.range < need.range * 0.75 ? 'change' : 'care', `Senses ${offer.range} mm against ${need.range} mm: move the bracket closer.`));
  }
  if (need.connection && offer.connection && need.connection !== offer.connection) {
    out.push(R('care', `Comes with ${offer.connection.toLowerCase()} instead of ${need.connection.toLowerCase()}: the end needs rewiring.`));
  }
  if (unsure.length) out.push(R('care', `Confirm ${unsure.join(', ')} from the label before dispatch.`));
  return [...out, ...brandNote(need, offer)];
}

function fitValve(need, offer) {
  if (!offer.func) return [R('care', 'Seller record does not show the valve type. Ask for a photo.')];
  const out = [];
  if (need.func !== offer.func) {
    if (need.func === '3/2' && offer.func === '5/2') out.push(R('change', 'A 5/2 valve can work as 3/2 if one outlet port is plugged.'));
    else out.push(R('no', `${offer.func} cannot do the job of a ${need.func} valve.`));
  }
  if (need.port && offer.port && need.port !== offer.port) out.push(R('change', `${offer.port}" ports, not ${need.port}": needs reducer fittings.`));
  else if (need.port && !offer.port) out.push(R('care', 'Confirm port size before dispatch.'));
  if (need.coil && offer.coil && need.coil !== offer.coil) out.push(R('change', `Coil is ${offer.coil}, you need ${need.coil}. Swap the coil before powering it.`));
  else if (need.coil && !offer.coil) out.push(R('care', 'Confirm coil voltage before dispatch.'));
  if (need.solenoid && offer.solenoid && need.solenoid !== offer.solenoid) {
    out.push(R('change', `${offer.solenoid.toLowerCase()} solenoid instead of ${need.solenoid.toLowerCase()}: control logic must change.`));
  }
  return [...out, ...brandNote(need, offer)];
}

function fitContactor(need, offer) {
  if (!offer.amps) return [R('care', 'Seller record does not show the current rating. Ask for a photo.')];
  const out = [];
  if (offer.amps < need.amps) out.push(R('no', `${offer.amps} A is under-rated for a ${need.amps} A duty. Contacts will burn.`));
  else if (offer.amps > need.amps * 2) out.push(R('care', `${offer.amps} A is much larger. Check panel space and overload setting.`));
  else if (offer.amps > need.amps) out.push(R('info', `${offer.amps} A is above what you need. Check panel space.`));
  if (need.coil && offer.coil && need.coil !== offer.coil) out.push(R('change', `Coil is ${offer.coil}, you need ${need.coil}. Do not fit without changing the coil.`));
  else if (need.coil && !offer.coil) out.push(R('care', 'Confirm coil voltage before dispatch.'));
  return [...out, ...brandNote(need, offer)];
}

function fitOilSeal(need, offer) {
  if (!offer.dims) return [R('care', 'Seller record does not show the size. Ask for a photo.')];
  const [id, od, w] = need.dims;
  const [oid, ood, ow] = offer.dims;
  if (id !== oid || od !== ood) return [R('no', `${offer.dims.join('×')} will not fit a ${need.dims.join('×')} seat.`)];
  const out = [];
  if (Math.abs(w - ow) > 2) out.push(R('change', `Width ${ow} mm against ${w} mm: check the housing depth.`));
  else if (w !== ow) out.push(R('care', `Width differs by ${Math.abs(w - ow)} mm.`));
  if (need.material === 'VITON' && offer.material !== 'VITON') {
    out.push(R(offer.material ? 'change' : 'care', offer.material ? 'NBR rubber fails at high temperature. You need Viton.' : 'Confirm the material is Viton.'));
  }
  return out;
}

function fitOther(need, offer) {
  const tokens = (s) => new Set(String(s || '').toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter((w) => w.length > 1));
  const a = tokens(need.text);
  const b = tokens(offer.text);
  const shared = [...a].filter((w) => b.has(w)).length;
  if (!a.size || shared / a.size < 0.5) return [R('no', 'Description does not match.')];
  return [R('care', 'Matched on words only. Compare photos before dispatch.')];
}

const CHECKS = {
  bearing: fitBearing, vbelt: fitBelt, sensor: fitSensor, valve: fitValve,
  contactor: fitContactor, oilseal: fitOilSeal, other: fitOther,
};

export function checkFit(category, need, offer) {
  const reasons = CHECKS[category](need, offer || {});
  return conclude(reasons);
}
