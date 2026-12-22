export const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
export const weapons = ['Pulse', 'Rail', 'Scatter', 'Arc', 'Frost'];
export const weaponInfo = [
  'Straight shots. Perfect beats add a second hit.',
  'Pierces enemies every other beat.',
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

export function autoUpgrade(player, random) {
  const available = upgrades.filter(([name, , , limit, key]) =>
    name === 'Repair' ? player.hull < 100 : !key || player[key] < limit
  );
  const [name, , apply] =
    player.hull <= 35
      ? upgrades.find(([name]) => name === 'Repair')
      : available[Math.floor(random() * available.length)];
  apply(player);
  return name;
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

// Job attacks have their own cooldown. Snapshot the unlocked skills so
// a level-up during an attack only changes the next cast.
export function castSpecial(g, perfect = false) {
  const { pilot, p } = g;
  if (g.screen !== 'play' || !pilot.active || p.special > 0) return false;
  const s = (g.special = {
    id: pilot.job.id,
    skills: pilot.skills,
    color: pilot.job.color,
    x: p.x,
    y: p.y,
    age: 0,
  });
  p.special = p.specialDuration = (perfect ? 9 : 12) * (1 - (p.haste || 0));
  if (s.id === 'guardian') {
    if (s.skills.has('restore')) p.shield = Math.min(p.max, p.shield + 15);
    if (s.skills.has('ward')) p.immune = Math.max(p.immune, 1.5);
    s.width = wallWidth(g);
    s.walls = [{ y: p.y, delay: 0, hit: new Set() }];
    if (s.skills.has('fortify')) s.walls.push({ y: p.y, delay: 0.32, hit: new Set() });
    g.tone(200, 720, 0.32);
  } else if (s.id === 'ranger') {
    s.lanes = lanceLanes(g);
    s.repeat = s.skills.has('repeat');
    lance(g, s);
  } else {
    s.left = s.skills.has('encore') ? 5 : 3;
    pulse(g, s);
  }
  return true;
}

const mid = (o) => o.x + o.w / 2;
const wallWidth = (g) => (g.pilot.skills.has('wide') ? 0.64 : 0.4) + (g.p.wallBonus || 0);
const lanceLanes = (g) => (g.pilot.skills.has('split') ? [0, -0.16, 0.16] : [0]);

// Check alignment on firing beats so a ready Lance waits for a real hit.
export function autoAttack(g) {
  const { p, pilot } = g;
  const ready = g.autoSpecial && pilot.active && !p.special;
  const danger = g.autoNova && !p.nova && g.bullets.filter((b) => !b.fromPlayer).length >= 5;
  if (!ready && !danger) return;
  const shielded = g.invaders.some((o) => o.kind === 5);
  const targets = g.targets.filter((o) => !(o.vanish > 0) && !(shielded && o.kind === 4));
  if (danger) {
    // Prefer a shield escort or an exposed boss, then the closest firing lane.
    const score = (o) => (o.kind === 5 || o.kind === 4 ? 2 : 0) - Math.abs(mid(o) - p.x);
    const target = targets.reduce((best, o) => (!best || score(o) > score(best) ? o : best), null);
    if (target) g.nova(mid(target), target.y + target.h / 2, true);
    else g.nova(undefined, undefined, true);
    return;
  }
  const job = pilot.job.id;
  const lanes = lanceLanes(g);
  if (
    targets.some((o) => {
      if (job === 'bard') return true;
      if (o.y > p.y) return false;
      if (job === 'guardian') return Math.abs(mid(o) - p.x) <= (wallWidth(g) + o.w) / 2;
      return lanes.some((u) => Math.abs(mid(o) - p.x - u) <= 0.035 + o.w / 2);
    })
  )
    castSpecial(g, true);
}

const inLane = (x, y, s, u) => y <= s.y && Math.abs(x - s.x - u) <= 0.035;
function lance(g, s) {
  s.age = 0;
  for (const o of g.targets) {
    if (o.y > s.y) continue;
    const lane = s.lanes.find((u) => Math.abs(mid(o) - s.x - u) <= 0.035 + o.w / 2);
    if (lane === undefined) continue;
    let damage = lane !== 0 && !s.skills.has('full') ? 2 : 4;
    if (s.skills.has('focus')) damage += 2;
    if (s.skills.has('hunter') && o.driver) damage += 3;
    if (s.skills.has('frost')) o.chill = Math.max(o.chill, 3);
    g.hit(o, damage + (g.p.lanceBonus || 0));
  }
  if (s.skills.has('flare')) {
    for (let i = g.bullets.length - 1; i >= 0; i--) {
      const b = g.bullets[i];
      if (!b.fromPlayer && s.lanes.some((u) => inLane(b.x, b.y, s, u))) g.bullets.splice(i, 1);
    }
  }
  g.tone(1500, 100, 0.32);
}
function wall(g, s, w, dt) {
  if (s.age < w.delay || w.y < -0.05) return;
  w.y -= dt * 0.96;
  for (const o of g.targets) {
    if (
      w.hit.has(o) ||
      Math.abs(mid(o) - s.x) > (s.width + o.w) / 2 ||
      w.y < o.y - 0.016 ||
      w.y > o.y + o.h + 0.016
    )
      continue;
    w.hit.add(o);
    g.hit(o, s.skills.has('ram') ? 4 : 2);
  }
  for (let i = g.bullets.length - 1; i >= 0; i--) {
    const b = g.bullets[i];
    if (b.fromPlayer || Math.abs(b.x - s.x) > s.width / 2 || Math.abs(b.y - w.y) > 0.02) continue;
    g.bullets.splice(i, 1);
    if (s.skills.has('absorb')) g.p.shield = Math.min(g.p.max, g.p.shield + 3);
    if (s.skills.has('reflect')) g.shoot(b.x, b.y, { vx: 0, vy: -0.95, damage: 2 }, true);
  }
}
function pulse(g, s) {
  const { p } = g;
  s.x = p.x;
  s.y = p.y;
  s.age = 0;
  s.left--;
  const distance = (x, y) => Math.hypot(((x - s.x) * 9) / 16, y - s.y);
  const range = (o) => distance(mid(o), o.y + o.h / 2);
  const targets = g.targets
    .filter((o) => !(o.vanish > 0) && !(o.driver && g.invaders.some((i) => i.harness)))
    .sort((a, b) => range(a) - range(b))
    .slice(0, (s.skills.has('chorus') ? 4 : 2) + (p.carolBonus || 0));
  s.notes = targets.map((o) => ({ x: mid(o), y: o.y + o.h / 2 }));
  for (const o of targets) g.hit(o, s.left === 0 && s.skills.has('accent') ? 4 : 2);
  if (s.skills.has('mend')) p.shield = Math.min(p.max, p.shield + 5);
  if (s.skills.has('heal')) p.hull = Math.min(100, p.hull + 3);
  if (s.skills.has('tempo')) g.charge(4);
  if (s.skills.has('cleanse')) {
    for (let i = g.bullets.length - 1; i >= 0; i--) {
      const b = g.bullets[i];
      if (!b.fromPlayer && distance(b.x, b.y) < 0.16) g.bullets.splice(i, 1);
    }
  }
  const pitch = [880, 784, 659, 587, 523][s.left];
  g.tone(pitch, pitch, 0.24);
}
export function stepSpecial(g, dt, beat) {
  const s = g.special;
  g.p.special = Math.max(0, g.p.special - dt);
  if (!s) return;
  s.age += dt;
  if (s.id === 'guardian') {
    for (const w of s.walls) wall(g, s, w, dt);
    if (s.walls.at(-1).y < -0.05) g.special = null;
  } else if (s.id === 'ranger') {
    if (s.age >= 0.4) {
      if (s.repeat) {
        s.repeat = false;
        lance(g, s);
      } else g.special = null;
    }
  } else if (!s.left) {
    if (s.age > 0.36) g.special = null;
  } else if ((beat && s.age > 0.12) || s.age > g.beatLength + 0.18) {
    // A silent or stalled track cannot strand the rest of the melody.
    pulse(g, s);
  }
}
