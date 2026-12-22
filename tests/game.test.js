import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { volley, autoUpgrade, upgrades, weapons } from '../js/combat.js';
import { arm, moveFleet } from '../js/fleet.js';
import { newProfile, record } from '../js/progress.js';
import { PERIOD } from '../js/rhythm.js';

function setup(wave = 1) {
  let seed = 123;
  const g = new Game({
    random: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  });
  g.start('Endless');
  if (wave !== 1) {
    g.deploy(wave);
  }
  return g;
}

test('arming a pending attack never resets its countdown', () => {
  const o = { warn: 0 };
  assert.ok(arm(o, 0.4));
  o.warn = 0.01;
  assert.equal(arm(o, 0.2), false);
  assert.equal(o.warn, 0.01);
  assert.equal(o.target, 0.4);
});

for (const wave of [8, 9, 10, 11, 15]) {
  test('a lone enemy fires on wave ' + wave, () => {
    const g = setup(wave);
    for (const o of g.invaders.slice(1)) {
      if (g.trains.length) g.hit(o, 100);
      else g.invaders.splice(g.invaders.indexOf(o), 1);
    }
    let attacks = 0;
    g.shoot = (x, y, shot) => {
      if (!shot.hazard) attacks++;
    };
    for (let i = 0; i < 120 * 10; i++) moveFleet(g, 1 / 120);
    assert.ok(attacks >= 5);
  });
}

test('boss requires both nodes, enters overdrive and hands off to wave eleven', () => {
  const g = setup(10);
  const [boss, a, b] = g.invaders;
  g.hit(a, 100);
  g.hit(boss, 100);
  assert.equal(boss.hp, boss.maxHp);
  g.hit(b, 100);
  moveFleet(g, 0.01);
  assert.equal(g.phase, 2);
  g.hit(boss, boss.maxHp / 2);
  moveFleet(g, 0.01);
  assert.equal(g.phase, 3);
  g.hit(boss, 100);
  g.step(0.01, {});
  assert.ok(g.encore > 0);
  for (let i = 0; i < 180; i++) g.step(1 / 120, { dir: 0 });
  assert.equal(g.screen, 'play');
  assert.equal(g.wave, 11);
});

test('Survival continues past ten waves and ends on the first lost life', () => {
  const g = setup();
  g.start('Survival');
  g.deploy(10);
  g.invaders.length = 0;
  g.step(0.01, {});
  assert.equal(g.screen, 'play');
  for (let i = 0; i < 180; i++) g.step(1 / 120, { dir: 0 });
  assert.equal(g.wave, 11);
  g.damage(200);
  assert.equal(g.screen, 'lost');
});

test('weapon tradeoffs include half-rate Rail and lighter Scatter', () => {
  assert.equal(volley('Rail', 1, 1).length, 0);
  assert.ok(volley('Rail', 2, 1)[0].rail);
  assert.equal(volley('Pulse', 4, 1).length, 3);
  assert.equal(volley('Scatter', 4, 1).length, 5);
  assert.ok(volley('Scatter', 2, 1)[0].damage < 1);
});

test('perfect taps stack once per beat and breaking timing resets the streak', () => {
  const g = setup();
  const r = { fallback: false, distance: 0.01, phase: 0.02 };
  for (let count = 1; count <= 8; count++) {
    g.elapsed += PERIOD;
    g.tap({ ...r, count });
    g.tap({ ...r, count });
  }
  assert.equal(g.combo, 8);
  assert.equal(g.multiplier, 3);
  assert.equal(g.bullets.length, 8);
  g.tap({ ...r, count: 9, distance: 0.16 });
  assert.equal(g.combo, 0);
});

test('shots cross the old shield positions unobstructed', () => {
  const g = setup();
  for (const [x, y] of [
    [0.1, 0.57],
    [0.9, 0.08],
  ]) {
    for (const friendly of [true, false]) {
      g.shoot(x, y - 0.01, { vx: 0, vy: 1, damage: 1 }, friendly);
      assert.equal(g.collide(g.bullets.pop(), 0.07), false);
    }
  }
});

test('auto upgrades stack, skip full hull repairs and respect caps', () => {
  const g = setup();
  for (const [, , apply] of upgrades) apply(g.p);
  assert.equal(g.p.drones, 1);
  assert.ok(g.p.damage > 1);
  for (let i = 0; i < 30; i++) {
    const upgrade = autoUpgrade(g.p, g.random);
    assert.ok(!['Repair', 'Echo', 'Ricochet'].includes(upgrade));
    assert.ok(g.p.crit <= 0.48);
    assert.ok(g.p.drones <= 2);
  }
  g.nova();
  assert.ok(g.echo);
  for (let i = 0; i < 70; i++) g.step(1 / 120, { dir: 0 });
  assert.equal(g.echo, null);
});

test('achievements unlock once, persist as data, and exclude Autopilot', () => {
  const profile = newProfile();
  const g = setup();
  assert.ok(record(profile, 'clear', g).includes('First light'));
  assert.deepEqual(record(profile, 'clear', g), []);
  assert.ok(record(profile, 'clear', g).includes('Aurora hull unlocked'));
  g.start('Autopilot');
  const snapshot = JSON.parse(JSON.stringify(profile));
  record(profile, 'loss', g);
  assert.deepEqual(profile, snapshot);
});

test('all weapons clear the opening formation under seeded Autopilot', () => {
  for (const weapon of weapons) {
    const g = setup();
    g.start('Autopilot');
    g.weapon = weapon;
    let next = 0.114,
      count = 0;
    for (let i = 0; i < 120 * 120 && g.screen === 'play' && g.wave === 1; i++) {
      let beat = 0;
      if (i / 120 >= next) {
        beat = ++count;
        next += PERIOD;
      }
      g.step(1 / 120, { dir: 0 }, beat);
    }
    assert.equal(g.wave, 2, weapon);
    assert.equal(g.screen, 'play');
  }
});
