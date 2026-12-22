import { moveTrains } from './convoy.js';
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
  // Introduce one new threat at a time, keeping standard enemies in the mix.
  function specialize(index, role, bonus = 0) {
    const o = fleet.at(index);
    o.role = role;
    o.hp += bonus;
    o.maxHp = o.hp;
    o.clock = 2 + index * 0.17;
    if (role === 'ace') {
      o.w *= 1.46;
      o.h *= 1.46;
    }
  }
  if (stage >= 2) {
    specialize(-3, 'bomb');
    specialize(-4, 'bomb');
  }
  if ([3, 7, 9].includes(stage)) specialize(-1, 'ram');
  if (stage >= 4) specialize(1, 'elf');
  if (stage >= 6) specialize(-6, 'guard', 1);
  if (stage >= 7) specialize(5, 'thief');
  if ([4, 9].includes(stage)) specialize(3, 'ace', 5);
  return fleet;
}

function special(g, o, dt) {
  o.block = Math.max(0, (o.block || 0) - dt);
  if (!o.role) return;
  o.clock -= dt;
  if (o.role === 'elf') {
    if (o.vanish > 0) {
      o.vanish -= dt;
      if (o.vanish <= 0) {
        const peer = g.invaders.find((i) => i !== o && !i.ramming && Math.abs(i.x - o.x) > 0.16);
        if (peer) {
          [o.x, peer.x] = [peer.x, o.x];
          [o.y, peer.y] = [peer.y, o.y];
        } else o.x = 1 - o.x - o.w;
      }
    } else if (o.clock <= 0) {
      o.vanish = 0.48;
      o.clock = 5.2;
      o.warn = 0;
    }
  }
  if (o.role === 'thief') {
    const prize = g.loot.find((d) => d.type !== -1 && d.y < 0.72);
    if (prize) {
      prize.x += (o.x + o.w / 2 - prize.x) * dt * 2;
      prize.y -= dt * 0.34;
      if (Math.hypot(prize.x - o.x - o.w / 2, prize.y - o.y) < 0.055) {
        g.loot.splice(g.loot.indexOf(prize), 1);
        o.hp++;
        g.float(o.x, o.y, 'STOLEN', '#ff86ab');
      }
    }
  }
  if (o.role === 'ram' && o.clock <= 0 && !o.ramming) {
    o.ramming = true;
    o.warn = 0;
    o.aim = g.p.x;
    o.clock = 0.65;
  }
  if (o.ramming && o.clock <= 0) {
    o.x += (o.aim - o.w / 2 - o.x) * dt * 3;
    o.y += dt * 0.52;
    if (o.y >= g.p.y - 0.027) {
      if (Math.abs(o.x + o.w / 2 - g.p.x) < 0.054) g.damage(48);
      g.explode(o.x, o.y);
      g.invaders.splice(g.invaders.indexOf(o), 1);
    }
  }
  if (o.role === 'ace' && o.clock <= 0) {
    arm(o, g.p.x, 0.7);
    o.clock = 1.95;
  }
}

export function arm(o, target, delay = 0.52) {
  if (o.warn > 0) return false;
  o.cue = null;
  o.warn = delay;
  o.target = o.kind === 2 ? o.x + o.w / 2 : target;
  return true;
}

export function moveFleet(g, dt, beat = 0) {
  const { invaders, p, stage, wave, random } = g;
  for (const o of [...invaders]) special(g, o, dt);
  if (!invaders.length || g.screen !== 'play') return;
  const chained = g.trains.length > 0;
  if (chained) moveTrains(g, dt);
  const boss = invaders.find((o) => o.kind === 4);
  const phase = !boss ? 0 : invaders.length > 1 ? 1 : boss.hp <= boss.maxHp / 2 && stage === 10 ? 3 : 2;
  if (g.phase !== phase) {
    g.phase = phase;
    if (phase > 1) g.message(phase === 3 ? 'OVERDRIVE · Watch the fans' : 'Shields down · Fire!');
  }
  const speed =
    (0.055 + Math.min(0.075, wave * 0.006) + 0.04 / invaders.length) *
    (phase === 3 || stage === 7 ? 1.45 : 1) *
    (g.section?.speed ?? 1) *
    Math.min(1.6, 1 + Math.max(0, wave - 10) * 0.02);
  // Clamp movement once for the whole formation so edges cannot jitter.
  let dx = chained ? 0 : g.direction * speed * dt;
  const formation = invaders.filter((o) => !o.ramming);
  const min = Math.min(...formation.map((o) => o.x));
  const max = Math.max(...formation.map((o) => o.x + o.w));
  const edge = min + dx < 0.035 || max + dx > 0.965;
  if (edge) {
    dx = g.direction > 0 ? 0.965 - max : 0.035 - min;
    g.direction *= -1;
  }
  const chilled = invaders.some((o) => o.chill > 0);
  for (const o of invaders) {
    if (o.ramming || o.vanish > 0) continue;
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
      const clock = g.clock;
      if (
        !clock ||
        clock.fallback ||
        o.chill ||
        g.buffs.Freeze ||
        o.cue?.grid !== clock.beats ||
        (o.cue && o.cue.time - clock.lastTime > 1.6)
      )
        o.cue = null;
      if (!o.cue && !o.chill && !g.buffs.Freeze && clock) o.cue = clock.cue(o.warn);
      o.warn -= dt * (o.chill ? 0.5 : 1);
      if (o.cue) o.warn = o.cue.time - clock.lastTime;
      if (o.warn <= 0) {
        o.cue = null;
        const x = o.x + o.w / 2,
          y = o.y + o.h;
        const vy = o.kind === 1 ? 0.65 : 0.4;
        const aim = o.kind === 2 ? 0 : ((o.target - x) * vy) / Math.max(0.12, p.y - y);
        const fan =
          o.role === 'ace' ? 2 : o.kind === 4 ? phase + (o.burst ? 1 : 0) : o.kind === 3 ? 1 : 0;
        o.burst = false;
        for (let i = -fan; i <= fan; i++) g.shoot(x, y, { vx: aim + i * 0.16, vy });
      }
    }
  }
  if (formation.some((o) => o.y + o.h > 0.68 && !o.dive)) {
    for (const o of formation) o.y -= 0.17;
    g.damage(110);
  }

  // Do not cancel an already telegraphed attack when a build begins.
  if (boss && g.bossCharge && arm(boss, p.x, 1.05)) {
    boss.burst = true;
    g.bossCharge = false;
    g.bossTimer = 2.3;
  } else if (boss && (g.bossTimer -= dt) <= 0 && arm(boss, p.x)) {
    g.bossTimer = [0, 1.8, 1.32, 0.94][phase];
  }
  // Section accents cue fresh attacks while a timer covers long silent gaps.
  const accents = g.section?.accents;
  const cue = accents && beat && accents[(g.waveBeat - 1) % accents.length];
  g.enemyTimer -= dt;
  if (g.enemyTimer <= 0 || (cue && g.enemyTimer < 0.38)) {
    const ready = formation.filter((o) => o !== boss && o.warn <= 0 && !(o.vanish > 0));
    if (ready.length) {
      const o = ready[Math.floor(random() * ready.length)];
      arm(o, p.x);
      if (!chained && [3, 7, 9].includes(stage) && !o.role && !o.dive && o.y < 0.47) o.dive = 1.8;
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
    if (stage === 6 && !chained) {
      // The satellite formation rotates its outer columns through a half turn.
      for (const o of formation) o.x = 1 - o.x - o.w;
    }
    g.hazardTimer = stage === 8 ? 0.78 : 3.2;
  }
}
