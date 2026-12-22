import test from 'node:test';
import assert from 'node:assert/strict';
import { accents } from '../js/beat-worker.js';
import { Rhythm, KICK, SNARE, BUILD, makeGrid } from '../js/rhythm.js';
import { POLAR_MARKS } from '../js/polar-circuit.js';
import { Game } from '../js/game.js';

const dt = 1 / 120;
function gameAt(wave) {
  const g = new Game({ random: () => 0.65 });
  g.start('Autopilot');
  g.deploy(wave);
  return g;
}

test('the bundled cue map matches the entire recording', () => {
  assert.equal(POLAR_MARKS.length, makeGrid(909.81877551).length);
  for (const mask of [KICK, SNARE, BUILD]) assert.ok([...POLAR_MARKS].some((n) => n & mask));
});

test('filter bank distinguishes silence, kick, snare and rising energy', () => {
  const rate = 22050;
  const samples = new Float32Array(rate * 5);
  const beats = [0.1, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];
  const sine = (hz, i) => Math.sin((2 * Math.PI * i * hz) / rate);
  for (let i = 0; i < rate * 0.12; i++) {
    samples[rate * 0.5 + i] = 0.7 * sine(76, i);
    samples[rate + i] = 0.24 * sine(205, i) + 0.26 * sine(3400, i);
  }
  for (let i = 3 * rate; i < samples.length; i++) samples[i] = 0.6 * sine(210, i);
  const marks = accents(samples, rate, beats);
  assert.equal(marks[0], '0');
  assert.equal(marks[1], '1');
  assert.equal(Number(marks[2]), SNARE);
  assert.ok(marks[9] & BUILD);
});

test('an announced attack prefers a snare without waiting past the next beat', () => {
  const r = new Rhythm();
  r.reset([0, 0.4, 0.8, 1.2, 1.6], '01020');
  r.update(dt, 0);
  assert.equal(r.cue(0.5).index, 3);
  r.reset([0, 0.4, 0.8, 1.2, 1.6], '00002');
  r.update(dt, 0);
  assert.equal(r.cue(0.5).index, 2);
  r.update(dt, 1.6);
  r.update(dt, 0);
  assert.equal(r.marks, '00002');
});

test('bass shockwave pushes a nearby hostile shot once and leaves friendly fire alone', () => {
  const g = gameAt(1);
  g.shoot(0.55, 0.8, { vx: 0, vy: 0.4 });
  g.shoot(0.54, 0.8, { vx: 0, vy: -0.8, damage: 1 }, true);
  const [enemy, friend] = g.bullets;
  g.musicAccent(KICK);
  for (let i = 0; i < 15; i++) g.step(dt, { dir: 0 });
  assert.equal(enemy.vx, 0.105);
  assert.equal(friend.vx, 0);
  assert.ok(enemy.vy < 0.4);
});

test('a build queues a wider boss volley without replacing a pending attack', () => {
  const g = gameAt(5),
    boss = g.invaders[0];
  boss.warn = 0.08;
  g.enemyTimer = 50;
  g.musicAccent(BUILD);
  g.step(dt, { dir: 0 });
  assert.ok(boss.warn < 0.08 && g.bossCharge);
  for (let i = 0; i < 12; i++) g.step(dt, { dir: 0 });
  assert.ok(boss.burst && boss.warn > 0.9);
  g.bullets.length = 0;
  for (let i = 0; i < 130; i++) g.step(dt, { dir: 0 });
  assert.equal(g.bullets.filter((b) => !b.fromPlayer).length, 5);
});

for (const n of [1, 2, 4, 5, 8, 9, 10]) {
  test('wave ' + n + ' hands straight to active combat, including Autopilot and in-flight shots', () => {
    const g = gameAt(n);
    g.invaders.length = 0;
    g.p.x = 0.08;
    g.shoot(0.24, 0.56, { vx: 0, vy: -0.4, damage: 1 }, true);
    g.shoot(0.64, 0.45, { vx: 0, vy: 0.4 });
    const [friend, hostile] = g.bullets;
    g.step(dt, { dir: 0 }, 1);
    const target = g.invaders[0];
    assert.equal(g.wave, n + 1);
    assert.ok(g.p.x > 0.08);
    assert.ok(g.bullets.includes(friend) && friend.y < 0.56);
    assert.ok(g.bullets.includes(hostile) && hostile.y > 0.45);
    assert.ok(g.bullets.length >= 3);
    const x = target.x,
      y = target.y;
    g.step(dt, { dir: 0 });
    assert.ok(target.x !== x || target.y !== y);
    const o = g.invaders.find((o) => o.kind === 5) || target;
    const hp = o.hp;
    g.hit(o, 0.1);
    assert.ok(o.hp < hp);
  });
}
