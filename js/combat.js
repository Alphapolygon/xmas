export const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
export const weapons = ['Pulse', 'Rail', 'Scatter', 'Arc', 'Frost'];
export const weaponInfo = [
  'Straight shots. Perfect beats add a second hit.',
  'Pierces cover and enemies every other beat.',
  'Three lighter bolts spread across the fleet.',
  'Chains to two nearby targets on impact.',
  'Slows enemy movement and attack timers.',
];

// Angled extras on every fourth beat always use normal ammunition.
export function volley(weapon, beat, damage) {
  if (weapon === 'Rail' && beat % 2) return [];
  const width = (weapon === 'Scatter' ? 1 : 0) + (beat % 4 === 0 ? 1 : 0);
  const shots = [];
  for (let i = -width; i <= width; i++) {
    const rail = weapon === 'Rail' && !i;
    const power = rail ? 1.65 : weapon === 'Scatter' ? 0.62 : weapon === 'Arc' ? 0.8 : 1;
    shots.push({
      vx: i * 0.16,
      vy: rail ? -1.32 : -0.93,
      rail,
      damage: damage * power,
      weapon,
    });
  }
  return shots;
}

export const upgrades = [
  ['Overclock', '+35% base damage', (p) => (p.damage += 0.35)],
  ['Capacitor', '+25 max shield and refill', (p) => (p.shield = p.max += 25)],
  [
    'Repair',
    'Restore hull and shield',
    (p) => {
      p.hull = 100;
      p.shield = p.max;
    },
  ],
  ['Warp coil', 'Faster dash and nova recharge', (p) => p.boost++],
  ['Resonance', '+10 shield per perfect beat', (p) => (p.resonance += 10)],
  ['Aftershock', 'Kills damage nearby enemies', (p) => (p.splash += 0.45)],
  ['Wingman', 'Extra drone shot every other beat', (p) => p.drones++, 2, 'drones'],
  ['Echo', 'Nova repeats after half a second', (p) => p.echo++, 1, 'echo'],
  ['Ricochet', 'Shots bounce off side walls', (p) => p.bounces++, 1, 'bounces'],
  ['Critical mass', '+12% chance for double damage', (p) => (p.crit += 0.12), 0.48, 'crit'],
];

export function choices(player, random) {
  const available = upgrades.filter(([, , , limit, key]) => !key || player[key] < limit);
  return Array.from(
    { length: 3 },
    () => available.splice(Math.floor(random() * available.length), 1)[0]
  );
}

// Segment versus rectangle, returning the entry fraction.
export function entry(x, y, dx, dy, o) {
  let a = (o.x - x) / (dx || 1e-12),
    b = (o.x + o.w - x) / (dx || 1e-12),
    c = (o.y - y) / (dy || 1e-12),
    d = (o.y + o.h - y) / (dy || 1e-12);
  let t = Math.max(0, Math.min(a, b), Math.min(c, d));
  return t <= Math.min(1, Math.max(a, b), Math.max(c, d)) ? t : Infinity;
}

// Sweep through the destructible mask instead of testing just the endpoint.
export function erode(o, b, dx, dy) {
  const t = entry(b.x, b.y, dx, dy, o);
  if (t > 1) return false;
  const steps = Math.max(1, Math.ceil(Math.hypot((dx / o.w) * 48, (dy / o.h) * 24) * 2));
  for (let j = 0; j <= steps; j++) {
    const f = t + ((1 - t) * j) / steps;
    const u = Math.floor(((b.x + dx * f - o.x) * 48) / o.w);
    const v = Math.floor(((b.y + dy * f - o.y) * 24) / o.h);
    if (u < 0 || u >= 48 || v < 0 || v >= 24 || !o.cells[u + 48 * v]) continue;
    const r = b.rail ? 6 : 4;
    for (let a = Math.max(0, u - r); a <= Math.min(47, u + r); a++) {
      for (let k = Math.max(0, v - r); k <= Math.min(23, v + r); k++) {
        if ((a - u) ** 2 + (k - v) ** 2 <= r * r) o.cells[a + k * 48] = 0;
      }
    }
    o.dirty = true;
    return true;
  }
  return false;
}
