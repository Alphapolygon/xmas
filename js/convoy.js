import { seeded } from './routes.js';

// One convoy per five-wave sector. Daily and Song Run shift its arrival.
export function isConvoy(g) {
  const block = Math.floor((g.wave - 1) / 5);
  const seed =
    g.mode === 'Daily' ? g.day : g.route.length ? g.route[(block * 5) % g.route.length]?.seed : null;
  const slot = seed ? 1 + Math.floor(seeded(seed + ' convoy ' + block)() * 3) : 2;
  return (g.wave - 1) % 5 === slot;
}

const gap = 0.078;
const center = (o) => ({ x: o.x + o.w / 2, y: o.y });
function train(members, dir, down = 1, turn = false) {
  const trail = members.map(center);
  const y = trail[0].y;
  const vertical = y > 0.55 ? -1 : y < 0.25 ? 1 : down;
  return { members, dir, vertical, trail, dest: turn ? y + vertical * gap : y };
}

export function linkFleet(g, species) {
  const count = Math.min(g.invaders.length, 14 + Math.min(5, Math.floor(g.wave / 4)));
  g.invaders.length = count;
  const dir = g.section?.shape % 2 ? -1 : 1;
  for (let i = 0; i < count; i++) {
    const o = g.invaders[i];
    const x = i <= 10 ? 0.89 - i * gap : i === 11 ? 0.11 : 0.11 + (i - 11) * gap;
    o.x = (dir === 1 ? x : 1 - x) - o.w / 2;
    o.y = i <= 10 ? 0.31 : 0.31 - gap;
    o.kind = i === 0 ? 3 : i % 3 === 0 ? 2 : 1;
    o.role = i === 6 ? 'bomb' : null;
    o.species = i % 3 === 1 ? species : null;
    o.hp = o.maxHp = (i === 0 ? 4 : i % 3 === 0 ? 2 : 1) + Math.floor((g.wave - 1) / 10);
    o.leader = i === 0;
  }
  return [train(g.invaders.slice(), dir)];
}

// A severed tail keeps its current positions, then turns away from the break.
export function sever(g, o) {
  const chain = g.trains.find((t) => t.members.includes(o));
  if (!chain) return;
  const index = chain.members.indexOf(o);
  const tail = chain.members.splice(index);
  tail.shift();
  if (!chain.members.length) g.trains.splice(g.trains.indexOf(chain), 1);
  if (tail.length) {
    tail[0].leader = true;
    const next = train(tail, -chain.dir, chain.vertical, true);
    g.trains.push(next);
    if (index) g.float(o.x, o.y, 'SPLIT', '#6aeaff');
  }
}

// Follow a polyline measured in arena units. Each segment traverses the actual
// corners of the head's path, regardless of frame rate or direction changes.
export function moveTrains(g, dt) {
  for (const t of g.trains) {
    const head = t.members[0];
    const speed =
      (0.235 + Math.min(0.11, g.wave * 0.007) + 0.09 / t.members.length) * (g.section?.speed ?? 1);
    const step = speed * dt * (t.members.some((o) => o.chill > 0) ? 0.55 : 1);
    const pos = center(head);
    if (Math.abs(pos.y - t.dest) > 0.00001) {
      pos.y += Math.sign(t.dest - pos.y) * Math.min(step, Math.abs(t.dest - pos.y));
    } else {
      pos.x += step * t.dir;
      if (pos.x <= 0.08 || pos.x >= 0.92) {
        pos.x = t.dir > 0 ? 0.92 : 0.08;
        t.dir *= -1;
        if (pos.y > 0.54) t.vertical = -1;
        if (pos.y < 0.25) t.vertical = 1;
        t.dest = pos.y + t.vertical * gap;
      }
    }
    const path = t.trail;
    // Keep only corners, plus the moving start and end of the path.
    if (
      path.length > 1 &&
      ((pos.x === path[0].x && pos.x === path[1].x) || (pos.y === path[0].y && pos.y === path[1].y))
    )
      path[0] = pos;
    else path.unshift(pos);
    let at = 0,
      dist = 0;
    for (let i = 0; i < t.members.length; i++) {
      const target = i * gap,
        o = t.members[i];
      while (at + 1 < path.length) {
        const a = path[at],
          b = path[at + 1];
        const len = Math.hypot(a.x - b.x, a.y - b.y);
        if (len > 0 && dist + len >= target) {
          const f = (target - dist) / len;
          o.x = a.x + (b.x - a.x) * f - o.w / 2;
          o.y = a.y + (b.y - a.y) * f;
          break;
        }
        dist += len;
        at++;
      }
      if (at === path.length - 1) {
        o.x = path[at].x - o.w / 2;
        o.y = path[at].y;
      }
    }
    path.length = Math.min(path.length, at + 2);
  }
}
