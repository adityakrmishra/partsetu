// The "reach map": who can get the part to you, placed by real direction and road distance.
import { html } from './ui.js';
import { sourceName } from './i18n.js';

const SIZE = 340;
const C = SIZE / 2;
const R = 148;
const MAX_KM = 34;
const RINGS = [2, 5, 15, 30];

// Square-root scale spreads out the close neighbours, which matter most.
const radius = (km) => Math.max(20, Math.sqrt(Math.min(km, MAX_KM) / MAX_KM) * R);
const point = (km, angle) => {
  const a = (angle * Math.PI) / 180;
  return { x: C + radius(km) * Math.sin(a), y: C - radius(km) * Math.cos(a) };
};

export function radar(sources) {
  const dots = sources.map((s, i) => ({ ...point(s.km, s.angle), n: i + 1, s }));
  // Nudge overlapping markers apart so every one can be read and tapped.
  for (let pass = 0; pass < 24; pass++) {
    for (const a of dots) {
      for (const b of dots) {
        if (a === b) continue;
        const dx = a.x - b.x || 0.5 - (a.n % 2);
        const dy = a.y - b.y || 0.5;
        const d = Math.hypot(dx, dy);
        if (d < 22) {
          const push = (22 - d) / 2 / d;
          a.x += dx * push; a.y += dy * push;
          b.x -= dx * push; b.y -= dy * push;
        }
      }
      const d = Math.hypot(a.x - C, a.y - C);
      if (d < 24) { a.x = C + ((a.x - C) / (d || 1)) * 24; a.y = C + ((a.y - C) / (d || 1)) * 24; }
    }
  }
  return html`
  <svg class="radar" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="Map of nearby sources by direction and distance">
    ${RINGS.map((km) => html`<circle cx="${C}" cy="${C}" r="${radius(km).toFixed(1)}" class="ring"/>`)}
    ${RINGS.map((km) => html`<text x="${C}" y="${(C + radius(km) - 3).toFixed(1)}" class="ring-label">${km} km</text>`)}
    <text x="${C}" y="14" class="north">N</text>
    <circle cx="${C}" cy="${C}" r="9" class="pulse"/>
    <circle cx="${C}" cy="${C}" r="7" class="you"/>
    ${dots.map((d) => html`
      <g class="dot v-${d.s.verdict} ${d.s.status ? `s-${d.s.status}` : ''}" data-action="focus-source" data-n="${d.n}">
        <title>${d.n}. ${sourceName(d.s)}, ${d.s.km} km</title>
        <circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="10.5"/>
        <text x="${d.x.toFixed(1)}" y="${(d.y + 3.8).toFixed(1)}">${d.n}</text>
      </g>`)}
  </svg>`;
}
