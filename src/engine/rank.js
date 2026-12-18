// Ranks sources by how soon the line can restart, not just by distance.

import { checkFit, VERDICTS } from './fit.js';

export const ASSUMPTIONS = {
  roadFactor: 1.3,      // road distance / straight-line distance
  speedKmh: 22,         // two-wheeler in city and industrial-area traffic
  handoverMin: 5,
  packMin: { factory: 10, dealer: 5, repair: 15 },
  replyMin: { factory: 8, dealer: 4, repair: 10 },
  maxKm: 45,
};

export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)) * ASSUMPTIONS.roadFactor;
}

export function bearingDeg(a, b) {
  const x = (b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180);
  const y = b.lat - a.lat;
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

export const travelMin = (km) => Math.ceil((km / ASSUMPTIONS.speedKmh) * 60);

const DAY = 86_400_000;

/** How much we believe the stock record. Imperfect data is the normal case. */
export function freshness(record, now = Date.now()) {
  if (!record) return { score: 45, label: 'No stock record', level: 'none', days: null };
  const days = Math.floor((now - record.confirmed_at) / DAY);
  if (days <= 7) return { score: 0, label: days <= 0 ? 'Confirmed today' : `Confirmed ${days} day${days === 1 ? '' : 's'} ago`, level: 'fresh', days };
  if (days <= 45) return { score: 10, label: `Listed ${days} days ago`, level: 'recent', days };
  return { score: 25, label: `Old record, ${Math.round(days / 30)} months`, level: 'old', days };
}

const PENALTY = { 0: 0, 1: 25, 2: 75, 3: 30 }; // minutes added by fit tier

export function rankCandidates({ requester, request, orgs, stock, machines, now = Date.now() }) {
  const { category, spec, qty = 1 } = request;
  const candidates = [];
  const rejected = [];

  for (const org of orgs) {
    if (org.id === requester.id) continue;
    const km = distanceKm(requester, org);
    if (km > ASSUMPTIONS.maxKm) continue;

    const records = stock.filter((s) => s.org_id === org.id && s.category === category);
    const scored = records
      .filter((r) => r.qty > 0)
      .map((record) => ({ record, fit: checkFit(category, spec, record.spec) }))
      .sort((a, b) => a.fit.tier - b.fit.tier || freshness(a.record, now).score - freshness(b.record, now).score);
    let best = scored.find((s) => s.fit.verdict !== 'no');

    // They recently told us they do not have this exact part: do not bother them again.
    const saidNo = records.some((r) => r.qty === 0 && checkFit(category, spec, r.spec).tier === 0 && now - r.confirmed_at < 14 * DAY);

    let basis = 'record';
    if (saidNo && (!best || best.fit.tier > 0)) continue;
    if (!best) {
      // Same part on their machine counts even if the seal or clearance note differs.
      const usesIt = machines.find((m) => m.org_id === org.id && m.parts.some((p) => p.category === category && checkFit(category, spec, p.spec).tier <= 1));
      const trades = org.categories.includes(category) || (category === 'other' && org.type !== 'factory');
      if (scored.length && scored[0].fit.verdict === 'no') {
        rejected.push({ org, km, record: scored[0].record, fit: scored[0].fit });
      }
      if (!usesIt && !trades) continue;
      basis = usesIt ? 'runs-same-part' : 'deals-in-it';
      const why = usesIt
        ? `Runs a machine that uses this part (${usesIt.name}), so may hold a spare.`
        : `${org.type === 'repair' ? 'Repair shop' : org.type === 'dealer' ? 'Dealer' : 'Factory'} that handles this kind of part. No stock record yet.`;
      best = { record: null, fit: { verdict: 'ask', label: VERDICTS.ask.label, tier: VERDICTS.ask.tier, reasons: [{ level: 'care', text: why }] } };
    }

    const { record, fit } = best;
    const fresh = freshness(record, now);
    const reply = org.reply_min ?? ASSUMPTIONS.replyMin[org.type];
    const ride = travelMin(km);
    const pack = ASSUMPTIONS.packMin[org.type];
    const etaMin = reply + pack + ride + ASSUMPTIONS.handoverMin;
    const reasons = [...fit.reasons];
    if (record && record.qty < qty) reasons.unshift({ level: 'care', text: `Only ${record.qty} listed, you need ${qty}.` });
    if (record && record.condition !== 'new') reasons.push({ level: 'care', text: `Part is ${record.condition}, not new.` });

    const shortBy = record ? Math.max(0, qty - record.qty) : 0;
    candidates.push({
      orgId: org.id,
      type: org.type,
      area: org.area,
      verified: Boolean(org.verified),
      km: Math.round(km * 10) / 10,
      angle: Math.round(bearingDeg(requester, org)),
      etaMin,
      eta: { reply, pack, ride, handover: ASSUMPTIONS.handoverMin },
      basis,
      verdict: fit.verdict,
      verdictLabel: fit.label,
      tier: fit.tier,
      reasons,
      freshness: fresh,
      qtyListed: record?.qty ?? null,
      price: record?.price ?? null,
      lends: org.type === 'factory',
      score: etaMin + PENALTY[fit.tier] + fresh.score + shortBy * 10,
    });
  }

  candidates.sort((a, b) => a.score - b.score);
  rejected.sort((a, b) => a.km - b.km);
  return { candidates, rejected };
}
