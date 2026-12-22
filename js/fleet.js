import { bossAt, bossVolley } from './bosses.js';
import { moveTrains } from './convoy.js';
export const sectors = [
  'Reindeer pass',
  'Elf workshop',
  'Sugarplum valley',
  'Blizzard',
  null,
  'Toy factory',
  'Krampus fleet',
  'Midnight sleigh ride',
  'North Pole defense',
  null,
];

export function formation(wave, offset = 0) {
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
    add(0.5, 0.218, 4, 16 + 2 * wave, 0.36, 0.144);
    const boss = bossAt(wave, offset);
    Object.assign(fleet[0], { driver: boss.id, pattern: boss, salvo: 0 });
    for (const side of [-1, 1]) {
      add(0.5 + side * 0.165, 0.398, 5, 4 + Math.floor(wave / 5), 0.087, 0.058);
      Object.assign(fleet.at(-1), { harness: side, escort: boss.escort });
    }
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
      const offset = [(3 - d) * 0.035, d * 0.027, Math.sin(c * 1.6) * 0.036, (c % 2) * 0.048][
        (stage - 1) % 4
      ];
      const y = 0.2 + r * 0.084 + offset;
      const hp = (kind === 3 || (kind === 2 && stage === 2) ? 2 : 1) + Math.floor((wave - 1) / 10);
      add(0.5 + (c - 3) * 0.094, y, kind, hp, 0.05 + 0.005 * kind, 0.034, c * 0.35 + r * 1.05);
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
          [o.slot, peer.slot] = [peer.slot, o.slot];
        } else if (o.slot) o.slot.x = 1 - o.slot.x - o.w;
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
    if (o.y > 0.97) {
      g.explode(o.x, o.y);
      g.invaders.splice(g.invaders.indexOf(o), 1);
    }
  }
  if (o.role === 'ace' && o.clock <= 0) {
    arm(o, g.p.x, 0.7, g.p.y);
    o.clock = 1.95;
  }
}

export function arm(o, target, delay = 0.52, targetY = null) {
  if (o.warn > 0) return false;
  o.cue = null;
  o.warn = delay;
  o.targetY = targetY;
  o.target = o.kind === 2 ? o.x + o.w / 2 : target;
  return true;
}

export function warningReady(g, o, dt) {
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

  if (o.warn > 0) return false;
  o.cue = null;
  return true;
}

export function moveFleet(g, dt, beat = 0) {
  const { invaders, p, stage, wave, random } = g;
  for (const o of [...invaders]) special(g, o, dt);
  if (!invaders.length || g.screen !== 'play') return;
  const chained = g.trains.length > 0;
  if (chained) moveTrains(g, dt);
  const boss = invaders.find((o) => o.kind === 4);
  const phase = !boss
    ? 0
    : invaders.length > 1
      ? 1
      : boss.hp <= boss.maxHp / 2 && boss.pattern.overdrive
        ? 3
        : 2;
  if (g.phase !== phase) {
    g.phase = phase;
    if (phase > 1) g.message(phase === 3 ? 'OVERDRIVE · ' + boss.pattern.hint : 'Shields down · Fire!');
  }
  const formation = invaders.filter((o) => !o.ramming);
  const chilled = invaders.some((o) => o.chill > 0);
  const tempo =
    (0.84 + Math.min(1, wave * 0.049)) *
    (g.section?.speed ?? 1) *
    (phase === 3 ? 1.42 : 1) *
    (boss?.pattern.pace ?? 1);
  g.flightTime += dt * tempo * (chilled ? 0.65 : 1);
  // A pair breaks rank on a downbeat, or on a timer in silence.
  if (!boss && !chained && formation.length > 2) {
    g.sortieTimer -= dt;
    if (g.sortieTimer <= 0 || (beat && beat % 4 === 0 && g.sortieTimer < 0.72)) {
      const wings = formation.filter((o) => !o.role && !o.dive && o.warn <= 0);
      for (const wing of [wings[0], wings.at(-1)]) {
        if (!wing || wing.dive) continue;
        wing.dive = 3.6;
        wing.aim = 0.5 + (p.x - 0.5) * 0.64 + (wing.x < 0.5 ? -0.13 : 0.13);
      }
      g.sortieTimer = Math.max(2.1, 4.4 - wave * 0.15);
    }
  }
  for (const o of invaders) {
    if (o.ramming || o.vanish > 0) continue;
    o.chill = Math.max(0, o.chill - dt);
    o.hitFlash = Math.max(0, o.hitFlash - 6 * dt);
    if (!chained) {
      // Evaluate from the formation slot to avoid drift across repeated runs.
      const slot = (o.slot ??= { x: o.x, y: o.y });
      const t = g.flightTime,
        s = o.phase;
      const lastX = o.x;
      o.x = slot.x + (boss ? 0.22 : 0.111) * Math.sin(t + s * 0.3) + 0.023 * Math.sin(t * 1.83 + s);
      o.y = slot.y + 0.024 * Math.sin(t * 1.51 + s) + 0.015 * (1 - Math.cos(t + s));
      if (boss) {
        if (boss.driver === 'fairy') o.y += 0.045 * (1 - Math.cos(t * 2));
        if (boss.driver === 'nutcracker') o.x = slot.x + 0.21 * Math.tanh(2 * Math.sin(t));
        if (boss.driver === 'krampus') o.y += 0.065 * Math.max(0, Math.sin(t * 1.6)) ** 3;
      }
      if (o.harness) {
        // The pair bounds in alternating strides ahead of its sleigh.
        o.y += o.harness * 0.013 * Math.sin(t * 5);
        o.x += o.harness * 0.012 * Math.cos(t * 2.5);
      }
      if (o.dive) {
        o.dive = Math.max(0, o.dive - dt * (o.chill ? 0.6 : 1));
        const turn = Math.PI * (1 - o.dive / 3.6);
        const u = Math.sin(turn) ** 2;
        o.x += (o.aim - o.w / 2 - o.x) * u + 0.085 * Math.sin(turn * 2);
        o.y += (0.82 - o.y) * u;
      }
      o.x = Math.max(0.026, Math.min(0.974 - o.w, o.x));
      o.bank = Math.max(-1, Math.min(1, ((o.x - lastX) * 3) / dt));
    }
    if (o.warn > 0 && warningReady(g, o, dt)) {
      if (o.driver) {
        for (const { x, y, ...shot } of bossVolley(o, phase)) g.shoot(x, y, shot);
        o.salvo++;
        o.burst = false;
        continue;
      }
      const x = o.x + o.w / 2,
        y = o.y + o.h;
      // Normalize in screen pixels so a target alongside the shooter
      // can't produce an arbitrarily fast horizontal projectile.
      const dx = o.kind === 2 ? 0 : o.target - x,
        dy = (o.targetY ?? p.y) - y;
      const speed = o.kind === 1 ? 0.65 : 0.4;
      const length = Math.hypot((dx * 9) / 16, dy);
      const aim = length ? (speed * dx) / length : 0,
        vy = length ? (speed * dy) / length : speed;
      const fan = o.role === 'ace' ? 2 : o.kind === 3 ? 1 : 0;
      for (let i = -fan; i <= fan; i++) g.shoot(x, y, { vx: aim + i * 0.16, vy });
    }
  }
  // Do not cancel an already telegraphed attack when a build begins.
  if (boss && g.bossCharge && arm(boss, p.x, 1.05, p.y)) {
    boss.burst = true;
    g.bossCharge = false;
    g.bossTimer = 2.3;
  } else if (boss && (g.bossTimer -= dt) <= 0 && arm(boss, p.x, 0.52, p.y)) {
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
      arm(o, p.x, 0.52, p.y);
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
      for (const o of formation) if (o.slot) o.slot.x = 1 - o.slot.x - o.w;
    }
    g.hazardTimer = stage === 8 ? 0.78 : 3.2;
  }
}
