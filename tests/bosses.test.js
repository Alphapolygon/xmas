import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { bossAt, bosses, bossVolley } from '../js/bosses.js';
import { arm, moveFleet, formation } from '../js/fleet.js';
import { newProfile, record } from '../js/progress.js';

test('Endless and Survival advance the saved roster even when a run ends at the first boss', () => {
  const profile = newProfile();
  const g = new Game({ progress: (event, game) => record(profile, event, game) });
  const seen = [];
  for (let i = 0; i < 7; i++) {
    g.start(i % 2 ? 'Survival' : 'Endless', { bossOffset: profile.nextBoss });
    g.deploy(5);
    seen.push(g.boss.id);
    g.finish();
  }
  assert.equal(new Set(seen.slice(0, 6)).size, 6);
  assert.equal(seen[0], seen[6]);
  assert.equal(profile.nextBoss, 1);
  for (const mode of ['Daily', 'Song Run', 'Autopilot']) {
    const encounters = [];
    for (const offset of [1, 4]) {
      g.start(mode, {
        bossOffset: offset,
        day: '2026-12-24',
        beats: Array.from({ length: 120 }, (_, i) => i * 0.42),
      });
      g.deploy(5);
      encounters.push(g.boss);
    }
    assert.equal(encounters[0], encounters[1]);
    assert.equal(profile.nextBoss, 1);
  }
});

test('each 30-wave block has all six bosses with no immediate repeats', () => {
  for (let offset = 0; offset < bosses.length; offset++) {
    for (let first = 5; first < 1000; first += 30) {
      const picks = Array.from({ length: 6 }, (_, i) => bossAt(first + i * 5, offset));
      assert.equal(new Set(picks).size, 6);
      assert.notEqual(picks.at(-1), bossAt(first + 30, offset));
    }
  }
});

test('each attack has its own geometry and a stronger music surge', () => {
  const plans = bosses.map((boss, i) => {
    const [o] = formation(5 * (i + 1));
    arm(o, 0.5, 0.5, 0.85);
    const shots = bossVolley(o, 1);
    o.burst = true;
    assert.ok(bossVolley(o, 1).length > shots.length);
    o.burst = false;
    o.salvo++;
    return { shots, next: bossVolley(o, 1) };
  });
  const [santa, frost, soldier, cookie, fairy, horns] = plans;
  assert.equal(santa.shots[1].vx, 0);
  assert.ok(santa.shots[0].vx < 0 && santa.shots[2].vx > 0);
  assert.ok(frost.shots.every((b) => b.sway !== 0));
  assert.equal(frost.shots[0].sway, -frost.next[0].sway);
  assert.equal(new Set(soldier.shots.map((b) => b.x)).size, 3);
  assert.equal(new Set(soldier.shots.map((b) => b.vx)).size, 1);
  assert.equal(soldier.shots[0].vx, -soldier.next[0].vx);
  assert.ok(cookie.shots.every((b) => b.bounces === 1));
  assert.ok(fairy.shots.some((b) => b.vy < 0) && fairy.shots.some((b) => b.vy > 0));
  assert.notEqual(fairy.shots[0].vx, fairy.next[0].vx);
  assert.ok(horns.shots.every((b) => (b.x - 0.5) * b.vx < 0));
});

test('a live volley matches its preview and cookie shots reflect once', () => {
  const g = new Game();
  g.start('Endless');
  g.deploy(20);
  g.enemyTimer = 20;
  const boss = g.invaders[0];
  arm(boss, 0.5, 0.001, 0.86);
  moveFleet(g, 1 / 120);
  boss.salvo--;
  const expected = bossVolley(boss, g.phase);
  assert.equal(g.bullets.length, expected.length);
  for (const [i, b] of g.bullets.entries()) {
    assert.equal(b.vx, expected[i].vx);
    assert.equal(b.vy, expected[i].vy);
  }
  const cookie = g.bullets[0];
  cookie.x = 0.001;
  g.step(1 / 120, {});
  assert.ok(cookie.vx > 0 && cookie.bounces === 0);
  cookie.x = 0.999;
  g.step(1 / 120, {});
  assert.ok(!g.bullets.includes(cookie));
});
