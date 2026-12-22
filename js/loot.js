import { choices, clamp } from './combat.js';

export const items = [
  ['Overdrive', '»', '#ff766a', 10],
  ['Shield', '◇', '#5ccaff', 0],
  ['Repair', '+', '#8cff97', 0],
  ['Multishot', 'Ⅲ', '#db91ff', 10],
  ['Lightning', 'ϟ', '#ffe26d', 9],
  ['Freeze', '❄', '#91edff', 6],
  ['Star', '★', '#ffbc66', 5],
  ['Mystery', '?', '#ff88be', 0],
];
export const hints = [
  '+35% damage',
  '+25 shield',
  'Full restore',
  'Cooldowns ↓',
  'Tap shield',
  'Blast kills',
  'Drone',
  'Double nova',
  'Wall bounce',
  'Crit +12%',
];

export function newLanes(g) {
  return { options: choices(g.p, g.random), y: 0.29, lanes: [0.18, 0.5, 0.82] };
}

export function collect(g, index) {
  if (index === 7) index = Math.floor(g.random() * 7);
  const [name, , color, seconds] = items[index];
  if (index === 1) g.p.shield = g.p.max;
  if (index === 2) g.p.hull = 100;
  if (index === 6) g.p.immune = Math.max(g.p.immune, seconds);
  if (seconds) g.buffs[name] = seconds;
  g.float(g.p.x, g.p.y - 0.05, name, color);
  g.tone(550, 1100, 0.14);
}

export function drop(g, o) {
  const x = o.x + o.w / 2,
    y = o.y + o.h / 2;
  g.loot.push({ x, y, type: -1, vy: 0.32 });
  if (o.role === 'ace' || g.random() < 0.14)
    g.loot.push({ x, y, type: Math.floor(g.random() * items.length), vy: 0.23 });
}

export function takeRefit(g, lane) {
  const [name, , apply] = g.refit.options[lane];
  apply(g.p);
  g.level++;
  g.float(g.p.x, g.p.y - 0.05, name, '#6dffdb');
  g.tone(450, 1320, 0.23);
  g.refit = null;
}

export function drift(g, dt) {
  const { p, refit } = g;
  if (refit) {
    refit.y += dt * 0.225;
    if (refit.y >= 0.825) {
      const lane = clamp(Math.round((p.x - 0.18) / 0.32), 0, 2);
      if (Math.abs(refit.lanes[lane] - p.x) < 0.09 || refit.y >= 0.88) {
        takeRefit(g, lane);
      }
    }
  }
  for (const name in g.buffs) {
    g.buffs[name] -= dt;
    if (g.buffs[name] <= 0) delete g.buffs[name];
  }
  for (let i = g.loot.length - 1; i >= 0; i--) {
    const d = g.loot[i],
      dx = p.x - d.x,
      dy = p.y - d.y;
    if (d.type === -1 && (g.magnet > 0 || Math.hypot(dx, dy) < 0.26)) {
      d.x += dx * dt * 9;
      d.y += dy * dt * 9;
    } else d.y += d.vy * dt;
    if (Math.abs(d.x - p.x) < 0.058 && Math.abs(d.y - p.y) < 0.035) {
      if (d.type === -1) {
        g.score += 10 * g.multiplier;
        g.charge(1);
      } else collect(g, d.type);
      g.loot.splice(i, 1);
    } else if (d.y > 0.946) g.loot.splice(i, 1);
  }
}
