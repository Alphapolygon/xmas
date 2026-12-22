import { choices, clamp, entry, erode, volley, weapons } from './combat.js';
import { formation, moveFleet, sectors } from './fleet.js';
import { PERFECT } from './rhythm.js';

const center = (o) => o.x + o.w / 2;

export class Game {
  constructor({ random = Math.random, tone = () => {}, progress = () => {} } = {}) {
    this.random = random;
    this.tone = tone;
    this.progress = progress;
    this.start('Arcade');
    this.screen = 'menu';
  }

  start(mode) {
    this.mode = mode;
    this.lastTap = null;
    this.tapTime = -Infinity;
    this.score = this.elapsed = this.combo = this.flash = this.perfectTime = 0;
    this.weapon = weapons[0];
    this.p = {
      x: 0.5,
      y: 0.86,
      w: 0.056,
      h: 0.034,
      dir: 1,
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
      muzzleRgb: [0.2, 1, 0.95],
      hitFlash: 0,
      resonance: 0,
      splash: 0,
      drones: 0,
      echo: 0,
      bounces: 0,
      crit: 0,
    };
    this.deploy(1);
  }

  deploy(n) {
    this.wave = n;
    this.stage = ((n - 1) % 10) + 1;
    this.direction = 1;
    this.hitsTaken = this.phase = 0;
    this.enemyTimer = 1.1;
    this.bossTimer = 1.6;
    this.hazardTimer = 3;
    this.bullets = [];
    this.explosions = [];
    this.sparks = [];
    this.flares = [];
    this.arcs = [];
    this.echo = null;
    this.saucer = { active: false, x: -0.1, y: 0.145, w: 0.085, h: 0.032, timer: 8 };
    this.invaders = formation(n);
    const bunkers = (this.bunkers = []);
    for (const x of [0.16, 0.386, 0.614, 0.84]) {
      const cells = new Uint8Array(48 * 24);
      for (let i = 0; i < cells.length; i++) {
        const u = Math.abs((i % 48) - 23.5),
          v = (i / 48) | 0;
        if (u <= 18 + v && (v < 13 || u > 7 + (v - 13) * 0.42)) cells[i] = v < 4 ? 2 : 1;
      }
      bunkers.push({ x: x - 0.065, y: 0.725, w: 0.13, h: 0.064, cells });
    }
    this.screen = 'play';
    this.message('W' + n + ' · ' + sectors[this.stage - 1] + (n % 5 ? '' : ' · Break both green nodes'));
    this.progress('wave', this);
  }

  message(text) {
    this.notice = text;
    this.noticeTime = 2.6;
  }

  get multiplier() {
    return 1 + Math.min(4, Math.floor(this.combo / 4));
  }

  finish(win) {
    this.screen = win ? 'won' : 'lost';
    this.progress(win ? 'win' : 'loss', this);
  }

  clear() {
    if (this.mode === 'Arcade' && this.wave === 10) return this.finish(true);
    this.options = choices(this.p, this.random);
    this.screen = 'upgrade';
    this.progress('clear', this);
  }

  refit(index) {
    if (this.screen !== 'upgrade') return;
    this.options[index][2](this.p);
    this.deploy(this.wave + 1);
  }

  damage(amount) {
    const p = this.p;
    if (p.immune > 0) return;
    this.combo = 0;
    this.hitsTaken++;
    p.regen = 3;
    p.immune = 0.8;
    p.hitFlash = 1;
    this.tone(170, 38, 0.22);
    p.hull -= Math.ceil(Math.max(0, amount - p.shield));
    p.shield = Math.max(0, p.shield - amount);
    if (p.hull <= 0) {
      if (--p.lives <= 0) return this.finish(false);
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

  hit(o, amount, splash = true) {
    if (o.hp <= 0 || (o.kind === 4 && this.invaders.some((i) => i.kind === 5))) return;
    o.hitFlash = 1;
    o.hp -= amount;
    if (o.hp > 0.00001) return;
    this.invaders.splice(this.invaders.indexOf(o), 1);
    this.score += o.kind * 50 * this.multiplier;
    this.explode(center(o), o.y + o.h / 2);
    this.tone(300, 42, 0.16, 0.65);
    if (splash && this.p.splash) {
      for (const near of [...this.invaders]) {
        if (Math.hypot(center(near) - center(o), near.y - o.y) < 0.14) {
          this.hit(near, this.p.splash, false);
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
    p.x = clamp(p.x + 0.16 * p.dir, 0.035, 0.965);
    this.tone(450, 1250, 0.12);
  }

  nova(x = this.p.x, y = 0.4, perfect = false) {
    if (this.screen !== 'play' || this.p.nova > 0) return;
    this.p.nova = 9 / (1 + this.p.boost * 0.25);
    this.blast(x, y, perfect ? 5 : 3);
    if (this.p.echo) this.echo = { x, y, delay: 0.5 };
  }

  blast(x, y, damage) {
    this.flares.push({ x, y, r: 0.3, g: 1, b: 0.9, hex: '#5fffe3', life: 1, age: 0 });
    for (const o of [...this.invaders]) {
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
      this.combo = 0;
      this.perfectTime = 0;
      return;
    }
    this.combo++;
    this.perfectTime = 0.22;
    const p = this.p;
    p.shield = Math.min(p.max, p.shield + p.resonance);
    // A late tap on Pulse still earns its extra shot.
    if (this.weapon === 'Pulse') this.shoot(p.x, 0.838, { vx: 0, vy: -1.08, damage: p.damage }, true);
    this.score += 25 * this.multiplier;
    this.tone(1320, 980, 0.08, 0.5);
    this.progress('perfect', this);
  }

  shoot(x, y, shot, friendly = false) {
    if (this.bullets.length >= 110) return;
    const rgb = !friendly ? [1, 0.13, 0.32] : shot.rail ? [1, 0.75, 0.1] : [0.1, 1, 0.95];
    const hex = !friendly
      ? shot.hazard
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
      bounces: friendly ? this.p.bounces : 0,
    });
  }

  fire(beat) {
    const p = this.p;
    this.flash = 1;
    const shots = volley(this.weapon, beat, p.damage);
    if (shots.length) {
      p.muzzleFlash = 1;
      this.tone(beat % 4 === 0 ? 1100 : 810, 180, 0.085, 0.45);
    }
    for (const shot of shots) {
      if (p.crit && this.random() < p.crit) shot.damage *= 2;
      this.shoot(p.x, 0.838, shot, true);
    }
    if (beat % 2 === 0) {
      for (let i = 0; i < p.drones; i++) {
        this.shoot(p.x + (i ? -0.045 : 0.045), 0.824, { vx: 0, vy: -0.92, damage: 1 }, true);
      }
    }
  }

  collide(b, dt) {
    const dx = b.vx * dt,
      dy = b.vy * dt;
    for (const o of this.bunkers) {
      if (erode(o, b, dx, dy)) {
        this.explode(b.x, b.y, b.rgb, b.hex, 0.11, 6);
        if (!b.rail) return true;
      }
    }
    const { p, saucer } = this;
    if (!b.fromPlayer) {
      if (entry(b.x, b.y, dx, dy, { x: p.x - 0.022, y: p.y - 0.017, w: 0.044, h: 0.034 }) <= 1) {
        this.damage(36);
        return true;
      }
      return false;
    }
    for (const o of this.invaders) {
      if (b.hits?.has(o) || entry(b.x, b.y, dx, dy, o) > 1) continue;
      b.hits?.add(o);
      if (b.weapon === 'Frost') o.chill = 1.4;
      this.hit(o, b.damage);
      if (b.weapon === 'Arc') {
        const near = this.invaders.filter(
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

  step(dt, input, beat = 0) {
    if (this.screen !== 'play') return;
    if (!this.invaders.length) return this.clear();
    const { p, invaders, bullets, saucer } = this;
    this.elapsed += dt;
    this.noticeTime -= dt;
    this.perfectTime -= dt;
    if (this.elapsed - this.tapTime > 1.1) this.combo = 0;
    for (const k of ['dash', 'nova', 'immune', 'regen', 'hitFlash', 'muzzleFlash']) {
      const rate = k === 'muzzleFlash' ? 6 : k === 'hitFlash' ? 4 : 1;
      p[k] = Math.max(0, p[k] - dt * rate);
    }
    if (!p.regen) p.shield = Math.min(p.max, p.shield + dt * 10);
    if (this.echo && (this.echo.delay -= dt) <= 0) {
      this.blast(this.echo.x, this.echo.y, 2);
      this.echo = null;
      return;
    }

    let dir = input.drag == null ? input.dir : clamp((input.drag - p.x) * 20, -1, 1);
    if (this.mode === 'Autopilot') {
      const rank = (o) => o.y - Math.abs(center(o) - p.x);
      const target =
        invaders.find((o) => o.kind === 5) || invaders.reduce((a, b) => (rank(a) > rank(b) ? a : b));
      dir = clamp((center(target) - p.x) * 18, -1, 1);
      const danger = bullets.find(
        (b) => !b.fromPlayer && Math.abs(b.x - p.x) < 0.06 && b.y > 0.66 && b.y < p.y
      );
      if (danger) dir = danger.x < p.x ? 1 : -1;
    }
    if (dir) p.dir = Math.sign(dir);
    p.x = clamp(p.x + dt * 0.65 * dir, 0.035, 0.965);
    if (beat) this.fire(beat);
    moveFleet(this, dt);
    if (this.screen !== 'play') return;
    if (!saucer.active && (saucer.timer -= dt) <= 0) {
      Object.assign(saucer, { active: true, x: -0.1, hp: 2, timer: 16 });
    }
    if (saucer.active && (saucer.x += dt * 0.15) > 1) saucer.active = false;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i],
        spent = this.collide(b, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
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
