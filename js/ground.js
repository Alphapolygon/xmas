import { arm, warningReady, flightVolley } from './fleet.js';

// One tile of defended structures, in logical screen pixels. Each mount
// keeps its identity across changes of scenery until it passes the camera.
export const span = 1280;
export const bridgeAngle = -0.16;
export const roofs = [
  { x: 78, y: 276 },
  { x: 354, y: 770 },
];
export function environment(stage) {
  if ([2, 3, 8].includes(stage)) return 'railway';
  if (stage === 6 || stage === 7) return 'factory';
  if (stage === 9 || stage === 10) return 'fortress';
  return 'village';
}

// The art is painted at half size. Share the layout and press timing
// with landmarks.js so every launch and gun stays on its mount.
export const belts = [92, 234, 337, 481];
export const gates = [218, 470];
export const towerOffset = 48,
  towerHeight = 18,
  pressOffset = 55;
export const pressCycle = (t, i) => t * 0.8 + i * 0.35;

// Tracks stay clear of both roof mounts and the road.
const tracks = [42, 528];
export const carPitch = 88;
export const railAngle = -0.12;
export const gunDeck = -8;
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
  const crossings = [];
  for (const [index, base] of tracks.entries()) {
    const pass = Math.floor((base + scroll + 240) / span);
    const y = base + scroll - pass * span;
    if (y < -100 || y > 880) continue;
    const id = pass * tracks.length + index;
    const dir = id % 2 ? -1 : 1;
    const old = g.ground?.crossings.find((track) => track.id === id);
    // Finish the train already in view when the last railway wave clears.
    if (environment(g.stage) !== 'railway' && (!old || y < 0)) continue;
    // Time the full consist to pass below the busiest part of the formation.
    const engine = dir * ((y - 168) * 1.47 - 286);
    const guns =
      old?.guns ??
      [1, 3].map((car) => ({
        ...defense(g, pass, false, 0.26),
        railGun: true,
        car,
        dir,
      }));
    crossings.push({ x: 216 + pan, y, id, dir, engine, guns });
  }
  const top = (scroll % span) - span;
  const towers = [];
  if (environment(g.stage) === 'fortress') {
    for (const base of gates) {
      const y = scroll + 2 * (base + towerHeight);
      const pass = Math.floor((y + 240) / span);
      for (const side of [-1, 1]) {
        const index = towers.length;
        const old = g.ground?.towers[index];
        const gun =
          old?.pass === pass
            ? old.gun
            : {
                ...defense(g, pass, false, side < 0 ? 0.45 : 1.55),
                tower: true,
                w: 44 / 432,
                h: 42 / 768,
                hp: 3,
                maxHp: 3,
              };
        towers.push({ pass, gun, x: 216 + pan + side * towerOffset * 2, y: y - pass * span });
      }
    }
  }
  return { pan, top, deck, mounts, crossings, towers };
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
  for (const { gun, x, y } of frame.towers) {
    g.defenses.push(gun);
    updateGun(g, gun, x, y, dt);
  }
  for (const track of frame.crossings) {
    for (const gun of track.guns) {
      // A destroyed turret leaves a burned socket on the moving car.
      const u = track.engine - track.dir * gun.car * carPitch;
      const x = track.x + u * Math.cos(railAngle) - gunDeck * Math.sin(railAngle);
      const y = track.y + u * Math.sin(railAngle) + gunDeck * Math.cos(railAngle);
      g.defenses.push(gun);
      updateGun(g, gun, x, y, dt);
    }
  }
  moveToys(g, frame, dt);
}

function moveToys(g, frame, dt) {
  if (environment(g.stage) === 'factory') {
    for (const [i, base] of belts.entries()) {
      // The press lifts once per cycle. Produce at most one robot per
      // physical belt pass, even across a wave change.
      const turn = pressCycle(g.elapsed, i);
      if (Math.floor(turn - 0.12) === Math.floor(pressCycle(g.elapsed - dt, i) - 0.12)) continue;
      const scroll = Math.round(g.elapsed * 104) + 2 * base;
      const pass = Math.floor(scroll / span),
        y = scroll % span;
      if (y < 148 || y > 435 || g.usedBelts[i] === pass || g.toys.length >= 2) continue;
      g.usedBelts[i] = pass;
      const dir = i % 2 ? -1 : 1;
      const x = 216 + frame.pan - 2 * dir * pressOffset;
      const hp = 2 + Math.min(2, Math.floor(g.wave / 10));
      g.toys.push({
        toy: true,
        species: 'robot',
        kind: 1,
        phase: i,
        age: 0,
        dir,
        hp,
        maxHp: hp,
        homeX: x / 432,
        homeY: y / 768,
        w: 0.084,
        h: 0.049,
        hitFlash: 0,
        chill: 0,
        warn: 0,
      });
    }
  }
  const tick = dt * (g.buffs.Freeze ? 0.32 : 1);
  for (let i = g.toys.length - 1; i >= 0; i--) {
    const o = g.toys[i];
    o.hitFlash = Math.max(0, o.hitFlash - 6 * dt);
    o.chill = Math.max(0, o.chill - dt);
    o.age += tick * (o.chill ? 0.5 : 1);
    const t = o.age;
    // Pop out of the press, sweep inwards, then dive past the pilot.
    o.x = o.homeX - o.w / 2 + o.dir * (0.16 * t + 0.07 * Math.sin(3 * t));
    o.y =
      o.homeY -
      o.h / 2 -
      0.078 * Math.sin(Math.min(t * 3, Math.PI)) +
      0.08 * t +
      0.21 * Math.max(0, t - 2.25) ** 2;
    if (o.y > 1 || o.x > 1 || o.x + o.w < 0) {
      g.toys.splice(i, 1);
      continue;
    }
    if (!o.armed && t > 0.6) {
      arm(o, g.p.x, 0.58, g.p.y);
      o.armed = true;
    }
    if (o.warn > 0 && warningReady(g, o, tick)) {
      if (Math.hypot((o.x + o.w / 2 - g.p.x) * 432, (o.y + o.h - g.p.y) * 768) > 62)
        for (const { x, y, ...shot } of flightVolley(o)) g.shoot(x, y, shot);
    }
  }
}

function updateGun(g, o, px, py, dt) {
  const x = px / 432,
    y = py / 768;
  o.x = x - o.w / 2;
  o.y = y - o.h / 2;
  if (o.hp <= 0) return;
  o.hitFlash = Math.max(0, o.hitFlash - dt * 6);
  if (o.recoil) o.recoil = Math.max(0, o.recoil - dt);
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
    if (dist > 48 && range > 56) {
      if (o.tower) o.recoil = 0.2;
      g.shoot(x, y, {
        vx: (dx * 295) / dist,
        vy: (dy * 295) / dist,
        ground: true,
        tank: o.tank,
        railGun: o.railGun,
        tower: o.tower,
      });
    }
    // Each rail and tower cannon gets one attack per pass.
    o.cooldown = o.railGun || o.tower ? Infinity : 1.6;
  } else if (g.elapsed >= 1.12 && y < 0.65) {
    o.cooldown -= tick * (o.chill ? 0.5 : 1);
    // Allow time for the whole warning before a moving gun reaches the edge.
    if (
      o.railGun &&
      ((x - 0.5) * o.dir > 0.06 ||
        g.ground.crossings.some((track) => track.guns.some((other) => other.warn > 0)))
    )
      return;
    if (o.tower && g.ground.towers.some((other) => other.gun.warn > 0)) return;
    if (o.tank && ((x - 0.5) * o.dir > 0.16 || g.tanks.some((other) => other.warn > 0))) return;
    if (o.cooldown <= 0 && range > 130) arm(o, g.p.x, 0.68, g.p.y);
  }
}
