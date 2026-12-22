// The wave number selects the encounter independently of the ten terrain tiles.
export const bosses = [
  { id: 'santa', name: 'Santa Prime', hint: 'Dodge the gift fan', escort: 1, pace: 1 },
  {
    id: 'frost',
    name: 'Frost King',
    hint: 'Watch the weaving snowballs',
    escort: 1,
    pace: 1.04,
    overdrive: true,
  },
  { id: 'nutcracker', name: 'Nutcracker', hint: 'Slip between the columns', escort: 2, pace: 0.84 },
  { id: 'ginger', name: 'Ginger Snap', hint: 'Cookies rebound off the walls', escort: 3, pace: 1.12 },
  { id: 'fairy', name: 'Sugar Plum', hint: 'Follow the gaps in the stars', escort: 5, pace: 0.9 },
  {
    id: 'krampus',
    name: 'Krampus',
    hint: 'Sidestep the crossing fire',
    escort: 3,
    pace: 1.16,
    overdrive: true,
  },
];

export function bossAt(wave, offset = 0) {
  if (wave % 5) return null;
  return bosses[(wave / 5 - 1 + offset) % bosses.length];
}

// All velocities are measured in screen heights per second, then converted
// to the game's portrait coordinates. Rendering uses the same volley plan.
export function bossVolley(o, phase) {
  const shots = [];
  const x = o.x + o.w / 2,
    y = o.y + o.h;
  const rank = phase + (o.burst ? 1 : 0);
  const turn = o.salvo % 2 ? 1 : -1;
  const aimed = Math.atan2(((o.target - x) * 9) / 16, (o.targetY ?? 0.86) - y);
  function fire(u, angle, speed, extra) {
    shots.push({
      x: u,
      y,
      driver: o.driver,
      vx: (Math.sin(angle) * speed * 16) / 9,
      vy: Math.cos(angle) * speed,
      ...extra,
    });
  }
  switch (o.driver) {
    case 'santa':
      for (let i = -rank; i <= rank; i++) fire(x, aimed + i * 0.24, 0.4);
      break;
    case 'frost':
      for (let i = -rank; i <= rank; i++)
        fire(x, aimed + i * 0.18, 0.365, { sway: turn * (i % 2 ? -0.054 : 0.054), age: 0 });
      break;
    case 'nutcracker': {
      // March alternating ranks straight out of the brass cannon ports.
      const count = rank + 2;
      for (let i = 0; i < count; i++) {
        const u = x + (i / (count - 1) - 0.5) * o.w * 0.88;
        fire(u, (o.targetY < y ? Math.PI : 0) + turn * 0.095, 0.46);
      }
      break;
    }
    case 'ginger':
      for (let i = 0; i < rank + 2; i++) {
        const angle = (i / (rank + 1) - 0.5) * 1.95 + turn * 0.14;
        fire(x, (o.targetY < y ? Math.PI : 0) + angle, 0.39, { bounces: 1 });
      }
      break;
    case 'fairy': {
      const count = 6 + rank * 2;
      for (let i = 0; i < count; i++) fire(x, o.salvo * 0.37 + (i * 2 * Math.PI) / count, 0.315);
      break;
    }
    case 'krampus':
      // Fire from opposite ends of the horns through a shared crossing point.
      for (const side of [-1, 1]) {
        const u = x + side * o.w * 0.39;
        const aim = Math.atan2(((o.target - u) * 9) / 16, (o.targetY ?? 0.86) - y);
        for (let i = 0; i <= rank; i++) fire(u, aim - side * (0.13 + i * 0.16), 0.405 + i * 0.015);
      }
      break;
  }
  return shots;
}

export function swayOffset(b, t) {
  return b.sway ? b.sway * Math.sin(7 * t) : 0;
}
