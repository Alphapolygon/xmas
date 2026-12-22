export const sectors = [
  'Orbital ornaments',
  'Gift convoy',
  'Reindeer dive',
  'Blizzard',
  'Santa Prime',
  'Frozen satellite',
  'Krampus fleet',
  'Meteor storm',
  'North Pole defense',
  'Santa Prime · Overdrive',
];

export function formation(wave) {
  const stage = ((wave - 1) % 10) + 1;
  const fleet = [];
  function add(x, y, kind, hp, w, h, phase = 0) {
    fleet.push({
      x: x - w / 2,
      y,
      w,
      h,
      kind,
      hp,
      maxHp: hp,
      phase,
      hitFlash: 0,
      warn: 0,
      chill: 0,
      dive: 0,
      target: x,
    });
  }
  if (stage % 5 === 0) {
    add(0.5, 0.21, 4, 16 + 2 * wave, 0.15, 0.134);
    for (const x of [0.36, 0.64]) add(x, 0.35, 5, 4 + Math.floor(wave / 5), 0.074, 0.065);
    return fleet;
  }
  const rows = stage === 1 ? 3 : 4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const d = Math.abs(c - 3);
      if (stage === 2 && r === 3 && d === 3) continue;
      if (stage === 3 && r === 1 && d === 2) continue;
      if (stage === 6 && (r === 1 || r === 2) && d < 2) continue;
      if ((stage === 4 || stage === 8) && (r + c) % 2 && r > 0) continue;
      const kind = stage === 1 || r === 0 ? 1 : stage === 2 || (stage !== 3 && r < 3) ? 2 : 3;
      const y = 0.2 + r * 0.066 + (stage === 3 ? (3 - d) * 0.028 : 0);
      const hp = (kind === 3 || (kind === 2 && stage === 2) ? 2 : 1) + Math.floor((wave - 1) / 10);
      add(0.5 + (c - 3) * 0.094, y, kind, hp, 0.04 + 0.006 * kind, 0.032, c * 0.7 + r * 1.1);
    }
  }
  return fleet;
}

export function arm(o, target, delay = 0.52) {
  if (o.warn > 0) return false;
  o.warn = delay;
  o.target = o.kind === 2 ? o.x + o.w / 2 : target;
  return true;
}

export function moveFleet(g, dt) {
  const { invaders, p, stage, wave, random } = g;
  const boss = invaders.find((o) => o.kind === 4);
  const phase = !boss ? 0 : invaders.length > 1 ? 1 : boss.hp <= boss.maxHp / 2 && stage === 10 ? 3 : 2;
  if (g.phase !== phase) {
    g.phase = phase;
    if (phase > 1) g.message(phase === 3 ? 'OVERDRIVE · Watch the fans' : 'Shields down · Fire!');
  }
  const speed =
    (0.055 + Math.min(0.075, wave * 0.006) + 0.04 / invaders.length) *
    (phase === 3 || stage === 7 ? 1.45 : 1);
  // Clamp movement once for the whole formation so edges cannot jitter.
  let dx = g.direction * speed * dt;
  const min = Math.min(...invaders.map((o) => o.x));
  const max = Math.max(...invaders.map((o) => o.x + o.w));
  const edge = min + dx < 0.035 || max + dx > 0.965;
  if (edge) {
    dx = g.direction > 0 ? 0.965 - max : 0.035 - min;
    g.direction *= -1;
  }
  const chilled = invaders.some((o) => o.chill > 0);
  for (const o of invaders) {
    o.x += dx * (chilled && !edge ? 0.65 : 1);
    if (edge && !boss) o.y += 0.019;
    o.chill = Math.max(0, o.chill - dt);
    o.hitFlash = Math.max(0, o.hitFlash - 6 * dt);
    if (o.dive > 0) {
      const height = (t) => Math.sin((t * Math.PI) / 1.8) * 0.18;
      const next = Math.max(0, o.dive - dt);
      o.y += height(next) - height(o.dive);
      o.dive = next;
    }
    if (o.warn > 0) {
      o.warn -= dt * (o.chill ? 0.5 : 1);
      if (o.warn <= 0) {
        const x = o.x + o.w / 2,
          y = o.y + o.h;
        const vy = o.kind === 1 ? 0.65 : 0.4;
        const aim = o.kind === 2 ? 0 : ((o.target - x) * vy) / Math.max(0.12, p.y - y);
        const fan = o.kind === 4 ? phase : o.kind === 3 ? 1 : 0;
        for (let i = -fan; i <= fan; i++) g.shoot(x, y, { vx: aim + i * 0.16, vy });
      }
    }
  }
  if (invaders.some((o) => o.y + o.h > 0.68 && !o.dive)) {
    for (const o of invaders) o.y -= 0.17;
    g.damage(110);
  }

  if (boss && (g.bossTimer -= dt) <= 0 && arm(boss, p.x)) {
    g.bossTimer = [0, 1.8, 1.32, 0.94][phase];
  }
  if ((g.enemyTimer -= dt) <= 0) {
    const ready = invaders.filter((o) => o !== boss && o.warn <= 0);
    if (ready.length) {
      const o = ready[Math.floor(random() * ready.length)];
      arm(o, p.x);
      if ([3, 7, 9].includes(stage) && !o.dive && o.y < 0.47) o.dive = 1.8;
      g.enemyTimer = Math.max(0.31, 1.05 - 0.067 * wave);
    } else g.enemyTimer = 0.08;
  }
  if ((g.hazardTimer -= dt) <= 0) {
    if ([4, 8, 9].includes(stage)) {
      const count = stage === 4 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        g.shoot(random(), 0.1, {
          vx: stage === 4 ? -0.12 : 0.08,
          vy: stage === 4 ? 0.27 : 0.57,
          hazard: true,
        });
      }
    }
    if (stage === 6) {
      // The satellite formation rotates its outer columns through a half turn.
      for (const o of invaders) o.x = 1 - o.x - o.w;
    }
    g.hazardTimer = stage === 8 ? 0.78 : 3.2;
  }
}
