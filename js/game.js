import { bosses, swayOffset } from './bosses.js';
import { startPilot } from './progress.js';
import { moveGround } from './ground.js';
import { isConvoy, linkFleet, sever } from './convoy.js';
import { drop, drift, outfit, relicVolley } from './loot.js';
import { remix, seeded, today, songRoute } from './routes.js';
import { clamp, entry, volley, autoUpgrade, autoAttack, castSpecial, stepSpecial } from './combat.js';
import { formation, moveFleet, sectors, featured } from './fleet.js';
import { PERFECT, KICK, BUILD } from './rhythm.js';

const center = (o) => o.x + o.w / 2;

export class Game {
  constructor({ random = Math.random, tone = () => {}, progress = () => {} } = {}) {
    this.baseRandom = random;
    this.autoSpecial = true;
    this.autoNova = true;
    this.tone = tone;
    this.progress = progress;
    this.start('Endless');
    this.screen = 'menu';
  }

  start(
    mode,
    { ship = 0, day = today(), beats = [], track = 'Polar Circuit', bossOffset = 0, profile } = {}
  ) {
    this.day = day;
    this.ship = mode === 'Daily' ? 0 : ship;
    this.track = track;
    this.clock = null;
    this.bass = null;
    this.rise = this.buildCooldown = 0;
    this.route = mode === 'Song Run' ? songRoute(beats) : [];
    // Daily and song encounters remain reproducible regardless of career history.
    const songSeed = this.route.map((s) => s.seed).join('|');
    if (mode === 'Daily' || mode === 'Song Run') {
      const key = mode === 'Daily' ? day : songSeed;
      this.bossOffset = Math.floor(seeded('boss:' + key)() * bosses.length);
    } else {
      this.bossOffset =
        mode !== 'Autopilot' && Number.isSafeInteger(bossOffset) && bossOffset >= 0
          ? bossOffset % bosses.length
          : 0;
    }
    this.random =
      mode === 'Daily' ? seeded(day) : mode === 'Song Run' ? seeded(songSeed) : this.baseRandom;
    this.level = 1;
    this.meter = this.fever = this.shake = this.magnet = this.encore = 0;
    this.bullets = [];
    this.echo = null;
    this.saucer = { active: false, x: -0.1, y: 0.145, w: 0.085, h: 0.032, timer: 8 };
    this.echoShot = 0;
    this.rewards = [];
    this.rewardTime = this.upgradeTime = 0;
    this.upgrade = '';
    this.loot = [];
    this.texts = [];
    this.fragments = [];
    this.buffs = {};
    this.sparks = [];
    this.explosions = [];
    this.flares = [];
    this.arcs = [];
    this.beatLength = 0.387;
    this.lastBeat = -1;
    this.beatNo = 0;
    this.mode = mode;
    this.lastTap = null;
    this.tapTime = -Infinity;
    this.score = this.elapsed = this.combo = this.flash = this.perfectTime = 0;
    this.p = {
      x: 0.5,
      y: 0.86,
      w: 0.056,
      h: 0.034,
      dir: 1,
      vertical: 0,
      bank: 0,
      hull: 100,
      max: 50,
      shield: 50,
      lives: mode === 'Survival' ? 1 : 3,
      immune: 0,
      regen: 0,
      dash: 0,
      nova: 0,
      damage: 1,
      boost: 0,
      muzzleFlash: 0,
      parry: 0,
      muzzleRgb: [0.2, 1, 0.95],
      hitFlash: 0,
      resonance: 0,
      splash: 0,
      drones: 0,
      echo: 0,
      bounces: 0,
      crit: 0,
    };
    if (this.ship === 1) this.p.shield = this.p.max = 90;
    if (this.ship === 2) this.p.boost = 2;
    if (this.ship === 3) this.p.drones = 1;
    startPilot(this, profile);
    outfit(this, profile);
    this.ground = null;
    this.toys = [];
    this.usedBelts = [];
    this.turrets = [];
    this.tanks = [];
    this.deploy(1);
    moveGround(this, 0);
  }

  deploy(n) {
    this.wave = n;
    this.stage = ((n - 1) % 10) + 1;
    this.flightTime = 0;
    this.sortieTimer = 1.6;
    this.openingVolley = true;
    this.hitsTaken = this.phase = 0;
    this.enemyTimer = n === 1 ? 1.1 : 0.25;
    this.bossTimer = 1.6;
    this.hazardTimer = 3;
    this.section = this.route[this.stage - 1];
    this.waveBeat = 0;
    this.bossCharge = false;
    // The overlap timer only attracts dropped crystals. Combat is live from tick one.
    this.magnet = n > 1 ? 0.42 : 0;
    this.invaders = formation(n, this.bossOffset);
    this.boss = this.invaders[0].pattern;
    if (this.section || this.mode === 'Daily')
      this.invaders = remix(this.invaders, n, this.section ? 'song' : this.day, this.section);
    this.trains = isConvoy(this) ? linkFleet(this, featured(n)) : [];
    // A new formation can appear around a ship flying near the top.
    if (n > 1 && this.p.y < 0.62) this.p.immune = Math.max(this.p.immune, 0.85);
    this.screen = 'play';
    this.message(
      'W' +
        n +
        ' · ' +
        (this.trains.length
          ? 'Serpent convoy · Break the chain'
          : this.boss
            ? this.boss.name + ' · Break both green shields'
            : sectors[this.stage - 1])
    );
    if (this.boss) this.noticeTime = 4.5;
    this.progress('wave', this);
  }

  message(text) {
    this.notice = text;
    this.noticeTime = 2.6;
  }

  get multiplier() {
    return (this.fever ? 2 : 1) * (1 + Math.min(4, Math.floor(this.combo / 4)));
  }

  finish() {
    this.screen = 'lost';
    this.progress('loss', this);
  }

  clear() {
    if (this.wave % 5 === 0) {
      this.encore = 1.35;
      this.shake = 0.32;
      this.float(0.5, 0.32, this.boss.name.toUpperCase() + ' DOWN', '#ffed9a');
      this.tone(470, 36, 1.1);
    }
    if (this.wave % 10 === 0) this.float(0.5, 0.56, 'WAVE ' + this.wave + ' CLEARED', '#64ffed');
    this.progress('clear', this);
    this.upgrade = autoUpgrade(this.p, this.random);
    this.upgradeTime = 2;
    this.level++;
    this.deploy(this.wave + 1);
  }

  float(x, y, text, color = '#ffed9a') {
    this.texts.push({ x: clamp(x, 0.13, 0.87), y, text, color, life: 1 });
    if (this.texts.length > 16) this.texts.shift();
  }

  charge(points) {
    if (this.fever) return;
    this.meter = clamp(this.meter + points, 0, 100);
    if (this.meter >= 100) {
      this.meter = 0;
      this.fever = 16;
      this.feverStarted = false;
      this.tone(360, 1440, 0.32);
      this.float(0.5, 0.62, 'FEVER ×2', '#ff93ef');
    }
  }

  damage(amount) {
    const p = this.p;
    if (p.immune > 0) return;
    this.combo = 0;
    this.hitsTaken++;
    this.shake = 0.28;
    this.charge(-10);
    p.regen = 3;
    p.immune = 0.8;
    p.hitFlash = 1;
    this.tone(170, 38, 0.22);
    p.hull -= Math.ceil(Math.max(0, amount - p.shield));
    p.shield = Math.max(0, p.shield - amount);
    if (p.hull <= 0) {
      if (--p.lives <= 0) return this.finish();
      Object.assign(p, { hull: 100, shield: p.max, immune: 2 });
    }
  }

  explode(x, y, rgb = [1, 0.2, 0.4], hex = '#ff477a', radius = 0.28, count = 14) {
    const { explosions, sparks } = this;
    const sparkCount = count;
    explosions.push({
      x,
      y,
      r: rgb[0],
      g: rgb[1],
      b: rgb[2],
      hex,
      radius,
      age: 0,
      maxAge: 0.48,
      life: 1,
    });
    if (explosions.length > 10) explosions.shift();
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.12 + Math.random() * 0.32;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        hex,
        life: 1,
        decay: 1.6 + Math.random() * 1.4,
        size: 1.5 + Math.random() * 2.0,
      });
    }
    if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
  }

  get targets() {
    return this.invaders.concat(
      this.toys,
      this.defenses.filter((o) => o.hp > 0 && o.y > 0.1 && o.y < 0.92 && o.x + o.w > 0 && o.x < 1)
    );
  }

  hit(o, amount, splash = true) {
    if (o.hp <= 0 || (o.kind === 4 && this.invaders.some((i) => i.kind === 5))) return;
    if (o.vanish > 0) return;
    if (
      !o.ground &&
      !o.toy &&
      o.role !== 'guard' &&
      this.invaders.some(
        (i) => i.role === 'guard' && Math.hypot(center(i) - center(o), i.y - o.y) < 0.135
      )
    ) {
      o.block = 0.18;
      return;
    }
    o.hitFlash = 1;
    o.hp -= amount;
    if (o.hp > 0.00001) return;
    o.hp = 0;
    if (o.ground) {
      o.warn = 0;
      o.cue = null;
    } else if (o.toy) {
      this.toys.splice(this.toys.indexOf(o), 1);
    } else {
      if (this.trains.length) sever(this, o);
      this.invaders.splice(this.invaders.indexOf(o), 1);
    }
    const points =
      (o.tower
        ? 400
        : o.toy
          ? 250
          : o.tank
            ? 300
            : o.ground
              ? 200
              : o.role === 'ace'
                ? 500
                : o.kind * 50) * this.multiplier;
    this.score += points;
    const previousXP = this.pilot.earned;
    if (o.tower || o.toy) this.progress(o.tower ? 'cannon' : 'robot', this);
    const xp = this.pilot.earned - previousXP;
    this.float(center(o), o.y, '+' + points + (xp ? ' · ' + xp + ' XP' : ''));
    this.charge(6);
    if (o.ground) this.loot.push({ x: center(o), y: o.y + o.h / 2, type: -1, vy: 0.32 });
    else drop(this, o);
    if (o.kind === 4) {
      this.finaleX = center(o);
      if (this.boss) this.progress('bossLoot', this);
    }
    if (o.role === 'bomb' || o.role === 'ace') this.shake = 0.3;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + this.elapsed;
      this.fragments.push({
        x: center(o),
        y: o.y,
        vx: Math.cos(a) * 0.24,
        vy: Math.sin(a) * 0.18 - 0.14,
        angle: a,
        life: 1,
      });
    }
    if (this.fragments.length > 96) this.fragments.splice(0, this.fragments.length - 96);
    this.explode(center(o), o.y + o.h / 2);
    this.tone(300, 42, 0.16, 0.65);
    if ((splash && this.p.splash) || o.role === 'bomb') {
      for (const near of this.targets) {
        if (Math.hypot(center(near) - center(o), near.y - o.y) < 0.14) {
          this.hit(near, this.p.splash + (o.role === 'bomb' ? 3 : 0), false);
        }
      }
    }
  }

  dash(perfect = false) {
    const p = this.p;
    if (this.screen !== 'play' || p.dash > 0) return;
    p.dashDuration = (perfect ? 1.2 : 2.4) / (1 + 0.25 * p.boost);
    p.dash = p.dashDuration;
    p.immune = Math.max(0.36, p.immune);
    p.x = clamp(p.x + 0.16 * p.dir, 0.043, 0.957);
    p.y = clamp(p.y + 0.09 * p.vertical, 0.19, 0.86);
    this.tone(450, 1250, 0.12);
  }

  useSpecial(perfect = false) {
    return castSpecial(this, perfect);
  }

  nova(x = this.p.x, y = Math.max(0.19, Math.min(0.4, this.p.y - 0.11)), perfect = false) {
    if (this.screen !== 'play' || this.p.nova > 0) return;
    this.p.nova = 9 / (1 + this.p.boost * 0.25);
    this.shake = 0.22;
    this.blast(x, y, perfect ? 5 : 3);
    if (this.p.echo) this.echo = { x, y, delay: 0.5 };
  }

  blast(x, y, damage) {
    this.flares.push({ x, y, r: 0.3, g: 1, b: 0.9, hex: '#5fffe3', life: 1, age: 0 });
    for (const o of this.targets) {
      if (Math.hypot(center(o) - x, o.y + o.h / 2 - y) < 0.185) this.hit(o, damage);
    }
    this.bullets = this.bullets.filter((b) => b.fromPlayer);
    this.tone(95, 1120, 0.38);
  }

  tap(rhythm) {
    if (this.screen !== 'play' || rhythm.fallback) return;
    const beat = rhythm.count + (rhythm.phase > 0.5 ? 1 : 0);
    if (this.lastTap === beat && this.elapsed - this.tapTime < 0.24) return;
    if (this.lastTap !== beat - 1) this.combo = 0;
    this.lastTap = beat;
    this.tapTime = this.elapsed;
    if (rhythm.distance > PERFECT) {
      this.charge(-3);
      this.combo = 0;
      this.perfectTime = 0;
      return;
    }
    this.combo++;
    this.charge(5);
    // Four consecutive perfect taps deflect nearby hostile fire.
    if (this.combo % 4 === 0) {
      this.bullets = this.bullets.filter(
        (b) => b.fromPlayer || Math.hypot((b.x - this.p.x) * 0.5625, b.y - this.p.y) > 0.16
      );
      this.p.parry = 0.3;
      this.float(this.p.x, this.p.y - 0.05, 'DEFLECT', '#83f9ff');
    }
    this.perfectTime = 0.22;
    const p = this.p;
    p.shield = Math.min(p.max, p.shield + p.resonance);
    // A late tap on Pulse still earns its extra shot.
    if (this.weapon === 'Pulse')
      this.shoot(p.x, p.y - 0.022, { vx: 0, vy: -1.08, damage: p.damage }, true);
    this.score += 25 * this.multiplier;
    this.tone(1320, 980, 0.08, 0.5);
    this.progress('perfect', this);
  }

  shoot(x, y, shot, friendly = false) {
    if (this.bullets.length >= 110) return;
    const rgb = !friendly ? [1, 0.13, 0.32] : shot.rail ? [1, 0.75, 0.1] : [0.1, 1, 0.95];
    const rainbow = ['#ff79cb', '#ffe764', '#5dff9d', '#66e4ff', '#bf8fff'];
    const hex =
      friendly && this.fever
        ? rainbow[(this.beatNo + this.bullets.length) % 5]
        : !friendly
          ? shot.hazard || shot.ground
            ? '#ff8b38'
            : '#ff2459'
          : shot.rail
            ? '#ffd35a'
            : shot.weapon === 'Arc'
              ? '#ce9aff'
              : '#42fffc';
    this.bullets.push({
      ...shot,
      x,
      y,
      fromPlayer: friendly,
      rgb,
      hex,
      rad: 0.21,
      intensity: 0.8,
      hits: shot.rail ? new Set() : null,
      bounces: (friendly ? this.p.bounces : 0) + (shot.bounces ?? 0),
    });
  }

  musicAccent(flags) {
    if (flags & KICK) this.bass = { x: this.p.x, y: this.p.y, age: 0 };
    if (flags & BUILD && this.buildCooldown <= 0) {
      this.rise = 1.6;
      this.buildCooldown = 6;
      this.charge(2);
      this.bossCharge = this.invaders.some((o) => o.kind === 4);
    }
  }

  pushFromBass(b) {
    if (!this.bass || b.fromPlayer || b.pushedBy === this.bass) return;
    const dx = b.x - this.bass.x;
    const d = Math.hypot(dx * 432, (b.y - this.bass.y) * 768);
    if (d > this.bass.age * 400) return;
    b.pushedBy = this.bass;
    b.vx += Math.sign(dx) * 0.105;
    b.vy *= 0.86;
  }

  fire(beat, repeat = false) {
    const p = this.p;
    this.flash = 1;
    const shots =
      this.weapon === this.relic
        ? relicVolley(this.weapon, this.weaponRank, beat, p.damage)
        : volley(this.weapon, beat, p.damage);
    if (shots.length && this.buffs.Multishot) {
      for (const vx of [-0.29, 0.29]) shots.push({ vx, vy: -0.92, damage: p.damage * 0.75 });
    }
    if (shots.length && !repeat && (this.buffs.Overdrive || this.fever)) {
      this.echoShot = this.beatLength / 2;
      this.repeatBeat = beat;
    }
    if (shots.length) {
      p.muzzleFlash = 1;
      this.tone(beat % 4 === 0 ? 1100 : 810, 180, 0.085, 0.45);
    }
    for (const shot of shots) {
      if (p.crit && this.random() < p.crit) shot.damage *= 2;
      this.shoot(p.x, p.y - 0.022, shot, true);
    }
    // Tail gun covers fighters that slip behind a forward-flying ship.
    if (!repeat && shots.length && this.targets.some((o) => o.y > p.y + 0.02)) {
      this.shoot(p.x, p.y + 0.02, { vx: 0, vy: 0.82, damage: p.damage * 0.75 }, true);
    }
    if (beat % 2 === 0) {
      for (let i = 0; i < p.drones; i++) {
        this.shoot(p.x + (i ? -0.045 : 0.045), p.y - 0.036, { vx: 0, vy: -0.92, damage: 1 }, true);
      }
    }
  }

  collide(b, dt, sway = 0) {
    const dx = b.vx * dt + sway,
      dy = b.vy * dt;
    const { p, saucer } = this;
    if (!b.fromPlayer) {
      if (entry(b.x, b.y, dx, dy, { x: p.x - 0.022, y: p.y - 0.017, w: 0.044, h: 0.034 }) <= 1) {
        this.damage(b.ground ? 24 : 36);
        return true;
      }
      return false;
    }
    for (const o of this.targets) {
      if (o.vanish > 0 || b.hits?.has(o) || entry(b.x, b.y, dx, dy, o) > 1) continue;
      b.hits?.add(o);
      if (b.weapon === 'Frost') o.chill = 1.4;
      this.hit(o, b.damage);
      if (b.weapon === 'Arc' || this.buffs.Lightning) {
        const near = this.targets.filter(
          (i) => i !== o && Math.hypot(center(i) - center(o), i.y - o.y) < 0.145
        );
        for (const target of near.slice(0, 2)) {
          this.arcs.push({ from: o, to: target, life: 0.16 });
          this.hit(target, b.damage * 0.75);
        }
      }
      return !b.rail;
    }
    if (saucer.active && entry(b.x, b.y, dx, dy, saucer) <= 1) {
      if (--saucer.hp <= 0) {
        saucer.active = false;
        this.score += 300 * this.multiplier;
        this.explode(b.x, b.y, b.rgb, b.hex);
      }
      return true;
    }
    return false;
  }

  step(dt, input, beat = 0, clock = null) {
    this.clock = clock;
    if (this.screen !== 'play') return;
    if (!this.invaders.length) this.clear();
    if (this.screen !== 'play') return;
    if (this.echo && (this.echo.delay -= dt) <= 0) {
      this.blast(this.echo.x, this.echo.y, 2);
      this.echo = null;
      if (!this.invaders.length) this.clear();
    }
    const { p, invaders, saucer } = this;
    this.elapsed += dt;
    this.rise = Math.max(0, this.rise - dt);
    this.buildCooldown = Math.max(0, this.buildCooldown - dt);
    if (this.bass && (this.bass.age += dt) > 0.24) this.bass = null;
    this.shake = Math.max(0, this.shake - dt);
    this.texts = this.texts.filter((t) => {
      t.y -= dt * 0.055;
      return (t.life -= dt * 1.4) > 0;
    });
    this.fragments = this.fragments.filter((f) => {
      f.vy += dt * 0.68;
      f.angle += dt * 6;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      return (f.life -= dt * 1.2) > 0;
    });
    if (beat) {
      if (this.lastBeat >= 0) this.beatLength = clamp(this.elapsed - this.lastBeat, 0.2, 0.85);
      this.lastBeat = this.elapsed;
      if (clock && !clock.fallback) this.musicAccent(Number(clock.marks?.[beat - 1] || 0));
      this.beatNo++;
      this.waveBeat++;
      if (this.fever) {
        if (this.feverStarted) this.fever--;
        this.feverStarted = true;
      } else if (this.elapsed - this.tapTime > this.beatLength * 1.36) this.charge(-0.45);
    }
    this.magnet = Math.max(0, this.magnet - dt);
    drift(this, dt);
    this.noticeTime -= dt;
    this.rewardTime -= dt;
    this.upgradeTime -= dt;
    this.perfectTime -= dt;
    if (this.elapsed - this.tapTime > 1.1) this.combo = 0;
    for (const k of ['dash', 'nova', 'immune', 'regen', 'hitFlash', 'muzzleFlash', 'parry']) {
      const rate = k === 'muzzleFlash' ? 6 : k === 'hitFlash' ? 4 : 1;
      p[k] = Math.max(0, p[k] - dt * rate);
    }
    if (!p.regen) p.shield = Math.min(p.max, p.shield + dt * 10);

    // Measure both axes in arena widths. Normalize the pair together so
    // the ship keeps the drag heading while slowing down near its target.
    let vertical =
      input.dragY == null
        ? (input.vertical ?? 0)
        : ((clamp(input.dragY, 0.19, 0.86) - p.y) * 20 * 16) / 9;
    let dir = input.drag == null ? (input.dir ?? 0) : (clamp(input.drag, 0.043, 0.957) - p.x) * 20;
    if (this.mode === 'Autopilot' && invaders.length) {
      vertical = clamp((0.795 - p.y) * 10, -1, 1);
      const rank = (o) => o.y - Math.abs(center(o) - p.x);
      const target =
        invaders.find((o) => o.kind === 5) || invaders.reduce((a, b) => (rank(a) > rank(b) ? a : b));
      dir = clamp((center(target) - p.x) * 18, -1, 1);
      const danger = this.bullets.find(
        (b) => !b.fromPlayer && Math.abs(b.x - p.x) < 0.06 && b.y > p.y - 0.17 && b.y < p.y
      );
      if (danger) dir = danger.x < p.x ? 1 : -1;
    }
    const length = Math.hypot(dir, vertical);
    if (length > 0.025) {
      p.dir = dir / length;
      p.vertical = vertical / length;
    }
    const distance = (dt * (this.ship === 0 ? 0.73 : 0.65)) / Math.max(1, length);
    p.x = clamp(p.x + distance * dir, 0.043, 0.957);
    p.y = clamp(p.y + (distance * vertical * 9) / 16, 0.19, 0.86);
    p.bank += (dir / Math.max(1, length) - p.bank) * Math.min(1, dt * 11);
    if (this.encore) {
      const last = this.encore;
      this.encore = Math.max(0, last - dt);
      if (Math.floor(last * 9) !== Math.floor(this.encore * 9))
        this.explode(
          (this.finaleX ?? 0.5) + 0.1 * Math.sin(last * 16),
          0.29 + 0.08 * Math.cos(last * 19),
          [1, 0.48, 0.2],
          '#ffad77',
          0.44,
          20
        );
    }

    if (this.echoShot > 0 && (this.echoShot -= dt) <= 0) this.fire(this.repeatBeat, true);
    if (beat) this.fire(beat);
    moveGround(this, dt);
    moveFleet(this, dt * (this.buffs.Freeze ? 0.32 : 1), beat);
    stepSpecial(this, dt, beat);
    if (beat && this.elapsed >= 1.2) autoAttack(this);
    const bullets = this.bullets;
    if (this.screen !== 'play') return;
    if (!p.immune) {
      const aircraft = this.toys.length ? invaders.concat(this.toys) : invaders;
      const contact = aircraft.find(
        (o) =>
          !(o.vanish > 0) &&
          (!o.toy || o.age > 0.55) &&
          Math.abs(center(o) - p.x) < o.w / 2 + 0.016 &&
          Math.abs(o.y + o.h / 2 - p.y) < o.h / 2 + 0.012
      );
      if (contact) {
        this.damage(contact.ramming ? 48 : 32);
        if (this.screen !== 'play') return;
        if (contact.kind < 4) this.hit(contact, 1);
      }
    }
    if (!saucer.active && (saucer.timer -= dt) <= 0) {
      Object.assign(saucer, { active: true, x: -0.1, hp: 2, timer: 16 });
    }
    if (saucer.active && (saucer.x += dt * 0.15) > 1) saucer.active = false;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      this.pushFromBass(b);
      const sway = b.sway ? swayOffset(b, b.age + dt) - swayOffset(b, b.age) : 0;
      if (b.sway) b.age += dt;
      const spent = this.collide(b, dt, sway);
      b.x += b.vx * dt + sway;
      b.y += b.vy * dt;
      if (
        !spent &&
        !b.fromPlayer &&
        !b.grazed &&
        b.y > p.y + 0.017 &&
        b.y < p.y + 0.03 &&
        Math.abs(b.x - p.x) < 0.058 &&
        !p.immune
      ) {
        b.grazed = true;
        this.score += 35 * this.multiplier;
        this.charge(7);
        this.float(p.x, p.y - 0.05, 'GRAZE +' + 35 * this.multiplier, '#88fcff');
      }
      if (b.bounces && (b.x < 0 || b.x > 1)) {
        b.bounces--;
        b.vx *= -1;
        b.x = clamp(b.x, 0, 1);
      }
      if (spent || b.x < 0 || b.x > 1 || b.y < 0 || b.y > 1) bullets.splice(i, 1);
      if (this.screen !== 'play') return;
    }
    this.flash = Math.max(0, this.flash - dt * 4);
    this.arcs = this.arcs.filter((a) => (a.life -= dt) > 0);
    const { explosions, sparks, flares } = this;
    for (let i = explosions.length - 1; i >= 0; i--) {
      explosions[i].age += dt;
      explosions[i].life = Math.max(0, 1 - explosions[i].age / explosions[i].maxAge);
      if (explosions[i].life <= 0) explosions.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= Math.max(0, 1 - dt * 2.2);
      sp.vy *= Math.max(0, 1 - dt * 2.2);
      sp.life -= sp.decay * dt;
      if (sp.life <= 0) sparks.splice(i, 1);
    }
    for (let i = flares.length - 1; i >= 0; i--) {
      flares[i].age += dt; // Real-time 2.2s decay
      flares[i].life = Math.max(0, 1 - flares[i].age / 2.2);
      if (flares[i].life <= 0) flares.splice(i, 1);
    }
  }
}
