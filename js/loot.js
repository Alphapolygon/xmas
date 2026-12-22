import { weapons } from './combat.js';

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

export function drift(g, dt) {
  const { p } = g;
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

// Boss rewards belong to the pilot. Only a snapshot of the chosen pair flies.
export const maxRank = 3;
export const arsenal = [
  {
    id: 'Noel',
    boss: 'santa',
    slot: 'weapon',
    name: 'Noel Star',
    detail: 'Three bolts fan out. Five on every fourth beat.',
  },
  {
    id: 'sack',
    boss: 'santa',
    slot: 'gear',
    name: 'Gift Reactor',
    detail: (r) => '+' + 10 * r + '% base gun damage.',
    apply: (p, r) => (p.damage += 0.1 * r),
  },
  {
    id: 'Rime',
    boss: 'frost',
    slot: 'weapon',
    name: 'Rime Twins',
    detail: 'Twin ice bolts slow movement and attacks.',
  },
  {
    id: 'crown',
    boss: 'frost',
    slot: 'gear',
    name: 'Ice Crown',
    job: 'guardian',
    detail: (r) => 'Aegis spans an extra ' + 8 * r + '% of the arena.',
    apply: (p, r) => (p.wallBonus = 0.08 * r),
  },
  {
    id: 'Brass',
    boss: 'nutcracker',
    slot: 'weapon',
    name: 'Brass Cannon',
    detail: 'A piercing shell every beat.',
  },
  {
    id: 'sight',
    boss: 'nutcracker',
    slot: 'gear',
    name: 'Royal Sight',
    job: 'ranger',
    detail: (r) => '+' + r + ' damage per Lance beam.',
    apply: (p, r) => (p.lanceBonus = r),
  },
  {
    id: 'Snap',
    boss: 'ginger',
    slot: 'weapon',
    name: 'Snap Volley',
    detail: 'Three wide shots with a free wall bounce.',
  },
  {
    id: 'icing',
    boss: 'ginger',
    slot: 'gear',
    name: 'Icing Plating',
    detail: (r) => '+' + 15 * r + ' maximum shield.',
    apply: (p, r) => (p.shield = p.max += 15 * r),
  },
  {
    id: 'Chime',
    boss: 'fairy',
    slot: 'weapon',
    name: 'Plum Chime',
    detail: 'Lightning chains to two foes. Twin shots on even beats.',
  },
  {
    id: 'harp',
    boss: 'fairy',
    slot: 'gear',
    name: 'Crystal Harp',
    job: 'bard',
    detail: (r) => 'Carol strikes ' + r + ' extra ' + (r === 1 ? 'target' : 'targets') + ' per pulse.',
    apply: (p, r) => (p.carolBonus = r),
  },
  {
    id: 'Ember',
    boss: 'krampus',
    slot: 'weapon',
    name: 'Ember Fork',
    detail: 'A hot core flanked by piercing bolts on even beats.',
  },
  {
    id: 'coal',
    boss: 'krampus',
    slot: 'gear',
    name: 'Coal Engine',
    detail: (r) => 10 * r + '% shorter job attack cooldown.',
    apply: (p, r) => (p.haste = 0.1 * r),
  },
];

export function rankOf(profile, item) {
  const rank = profile?.inventory?.[item.id];
  return Number.isInteger(rank) && rank >= 1 && rank <= maxRank ? rank : 0;
}
export function equipped(profile, job, slot) {
  const id = profile?.loadouts?.[job]?.[slot];
  return arsenal.find(
    (item) =>
      item.id === id && item.slot === slot && (!item.job || item.job === job) && rankOf(profile, item)
  );
}
export function toggleItem(profile, job, id) {
  const item = arsenal.find((item) => item.id === id);
  if (!item || (item.job && item.job !== job) || !rankOf(profile, item)) return false;
  const slots = (profile.loadouts[job] ??= {});
  if (slots[item.slot] === id) delete slots[item.slot];
  else slots[item.slot] = id;
  return true;
}

export function awardLoot(profile, boss, job, random = Math.random) {
  // Prefer new finds, then the lower rank. Never consume the encounter RNG.
  const pool = arsenal.filter((item) => item.boss === boss);
  const lowest = Math.min(...pool.map((item) => rankOf(profile, item)));
  if (lowest === maxRank) return { name: 'Salvage', salvage: true };
  const candidates = pool.filter((item) => rankOf(profile, item) === lowest);
  const usable = candidates.filter((item) => !item.job || item.job === job);
  const options = usable.length ? usable : candidates;
  const item = options[Math.floor(random() * options.length)];
  profile.inventory[item.id] = lowest + 1;
  profile.latestLoot = item.id;
  return { name: item.name, rank: lowest + 1, job: item.job };
}

export function outfit(g, profile) {
  const { job, active } = g.pilot;
  const weapon = active && equipped(profile, job.id, 'weapon');
  const gear = active && equipped(profile, job.id, 'gear');
  if (gear) gear.apply(g.p, rankOf(profile, gear));
  g.weapons = weapon ? [...weapons, weapon.id] : weapons;
  g.relic = weapon?.id;
  g.weapon = g.relic ?? weapons[0];
  g.weaponRank = weapon ? rankOf(profile, weapon) : 0;
}

export function relicVolley(id, rank, beat, damage) {
  const shots = [];
  function bolt(vx, power, weapon = id, rail = false, bounces = 0) {
    shots.push({
      vx,
      vy: rail ? -1.32 : -1,
      weapon,
      rail,
      bounces,
      damage: damage * power * (1 + 0.15 * (rank - 1)),
    });
  }
  switch (id) {
    case 'Noel':
      for (let i = beat % 4 ? 1 : 2; i >= 1; i--) {
        bolt(-0.13 * i, 0.55);
        bolt(0.13 * i, 0.55);
      }
      bolt(0, 1);
      break;
    case 'Rime':
      for (const vx of [-0.025, 0.025]) bolt(vx, 0.8, 'Frost');
      break;
    case 'Brass':
      bolt(0, 1.35, id, true);
      break;
    case 'Snap':
      for (const vx of [-0.56, 0, 0.56]) bolt(vx, 0.95, id, false, 1);
      break;
    case 'Chime':
      for (const vx of beat % 2 ? [0] : [-0.06, 0.06]) bolt(vx, 0.9, 'Arc');
      break;
    case 'Ember':
      bolt(0, 1.25);
      if (!(beat % 2)) for (const vx of [-0.18, 0.18]) bolt(vx, 0.85, id, true);
      break;
  }
  return shots;
}
