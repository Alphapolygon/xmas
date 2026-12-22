import { arm, warningReady } from './fleet.js';

// One tile of defended structures, in logical screen pixels. Each mount
// keeps its identity across changes of scenery until it passes the camera.
export const span = 1280;
export const bridgeAngle = -0.16;
export const roofs = [
  { x: 78, y: 276 },
  { x: 354, y: 770 },
];
export const hasPort = (stage) => [2, 6, 7, 9, 10].includes(stage);
const bridgeMounts = [-98, 86].map((u) => ({
  x: u * Math.cos(bridgeAngle) - 44 * Math.sin(bridgeAngle),
  y: u * Math.sin(bridgeAngle) + 44 * Math.cos(bridgeAngle),
}));
export function groundFrame(g) {
  const scroll = Math.round(g.elapsed * 104);
  const pan = Math.round((0.5 - g.p.x) * 42);

  const deck = { x: 216 + pan, y: 1110 };
  const mounts = [
    ...roofs.map(({ x, y }) => ({ x: x + pan, y })),
    ...bridgeMounts.map(({ x, y }) => ({ x: deck.x + x, y: deck.y + y })),
  ];
  for (const m of [...mounts, deck]) {
    const y = m.y + scroll;
    m.pass = Math.floor((y + 240) / span);
    m.y = y - m.pass * span;
  }
  return { pan, top: (scroll % span) - span, deck, mounts };
}

export const tankLane = -4;
function defense(g, pass, tank, cooldown) {
  const hp = (tank ? 3 : 2) + Math.min(2, Math.floor((g.wave - 1) / 10));
  return {
    ground: true,
    tank,
    pass,
    w: (tank ? 44 : 32) / 432,
    h: (tank ? 28 : 32) / 768,
    hp,
    maxHp: hp,
    warn: 0,
    chill: 0,
    hitFlash: 0,
    cooldown,
  };
}

export function moveGround(g, dt) {
  const frame = (g.ground = groundFrame(g));
  for (const [index, m] of frame.mounts.entries()) {
    if (g.turrets[index]?.pass !== m.pass)
      g.turrets[index] = defense(g, m.pass, false, index === 3 ? 1.12 : 0.35);
    updateGun(g, g.turrets[index], m.x, m.y, dt);
  }
  const { deck } = frame;
  // Measure travel in the bridge's own coordinates. Destroyed hulls leave
  // a scorch mark fixed to the road until this crossing scrolls away.
  for (let i = 0; i < 2; i++) {
    if (g.tanks[i]?.pass !== deck.pass) {
      const tank = (g.tanks[i] = defense(g, deck.pass, true, 0.36));
      tank.dir = deck.pass % 2 ? 1 : -1;
      tank.lead = i === 0;
    }
    const tank = g.tanks[i];
    if (tank.hp > 0) tank.travel = tank.dir * ((deck.y - 309) * 0.94 - i * 138);
    const x = deck.x + tank.travel * Math.cos(bridgeAngle) - tankLane * Math.sin(bridgeAngle);
    const y = deck.y + tank.travel * Math.sin(bridgeAngle) + tankLane * Math.cos(bridgeAngle);
    updateGun(g, tank, x, y, dt);
  }
  g.defenses = g.turrets.concat(g.tanks);
}

function updateGun(g, o, px, py, dt) {
  const x = px / 432,
    y = py / 768;
  o.x = x - o.w / 2;
  o.y = y - o.h / 2;
  if (o.hp <= 0) return;
  o.hitFlash = Math.max(0, o.hitFlash - dt * 6);
  o.chill = Math.max(0, o.chill - dt);
  if (y < 0.16 || y > 0.81 || x < 0.045 || x > 0.955) {
    o.warn = 0;
    o.cue = null;
    return;
  }
  const tick = dt * (g.buffs.Freeze ? 0.32 : 1);
  const range = Math.hypot((g.p.x - x) * 432, (g.p.y - y) * 768);
  if (o.warn > 0) {
    if (!warningReady(g, o, tick)) return;
    const dx = o.target - x,
      dy = o.targetY - y;
    const dist = Math.hypot(dx * 432, dy * 768);
    if (dist > 48 && range > 56)
      g.shoot(x, y, { vx: (dx * 295) / dist, vy: (dy * 295) / dist, ground: true, tank: o.tank });
    o.cooldown = 1.6;
  } else if (g.elapsed >= 1.12 && y < 0.65) {
    o.cooldown -= tick * (o.chill ? 0.5 : 1);
    // Allow time for the whole warning before a moving gun reaches the edge.
    if (o.tank && ((x - 0.5) * o.dir > 0.16 || g.tanks.some((other) => other.warn > 0))) return;
    if (o.cooldown <= 0 && range > 130) arm(o, g.p.x, 0.68, g.p.y);
  }
}
