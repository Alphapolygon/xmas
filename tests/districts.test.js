import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { belts, gates, moveGround, pressOffset, span, towerHeight, towerOffset } from '../js/ground.js';
import { career, newProfile, record } from '../js/progress.js';

const dt = 1 / 120;
function flight(wave, mode = 'Endless', stats = {}) {
  const profile = { ...newProfile(), ...stats };
  const g = new Game({ random: () => 0.9, progress: (event, game) => record(profile, event, game) });
  g.start(mode, { profile });
  g.deploy(wave);
  return { g, profile };
}

function scroll(g, seconds) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    g.elapsed += dt;
    moveGround(g, dt);
  }
}
test('factory launches once per belt from its moving press and limits live robots', () => {
  const { g } = flight(6);
  const seen = new Set(),
    passes = new Set();
  for (let i = 0; i < 120 * 27; i++) {
    g.p.x = 0.5 + 0.4 * Math.sin(i / 23);
    scroll(g, dt);
    assert.ok(g.toys.length <= 2);
    for (const o of g.toys) {
      if (seen.has(o)) continue;
      seen.add(o);
      const id = o.phase + '/' + g.usedBelts[o.phase];
      assert.ok(!passes.has(id));
      passes.add(id);
      assert.equal(o.homeX, (216 + g.ground.pan - 2 * o.dir * pressOffset) / 432);
      const y = (Math.round(g.elapsed * 104) + 2 * belts[o.phase]) % span;
      assert.equal(o.homeY, y / 768);
      assert.ok(g.targets.includes(o));
    }
  }
  assert.ok(seen.size >= 7);
  assert.equal(new Set([...seen].map((o) => o.phase)).size, 4);
  g.deploy(8);
  scroll(g, 6);
  assert.equal(g.toys.length, 0);
});

test('robots fire two telegraphed bolts and do not hold the wave open', () => {
  const { g, profile } = flight(6);
  scroll(g, 0.94);
  const robot = g.toys[0];
  assert.ok(robot.warn > 0);
  g.invaders.length = 0;
  g.step(dt, {});
  assert.equal(g.wave, 7);
  assert.ok(g.targets.includes(robot));
  scroll(g, 0.65);
  const shots = g.bullets.filter((b) => b.species === 'robot');
  assert.equal(shots.length, 2);
  assert.equal(shots[0].vx, shots[1].vx);
  assert.ok(shots[0].x < shots[1].x);
  const xp = profile.xp;
  g.hit(robot, 3);
  assert.ok(!g.targets.includes(robot));
  assert.equal(profile.xp, xp + 10);
  assert.equal(g.score, 250);
  g.hit(robot, 99);
  assert.equal(profile.xp, xp + 10);
});

test('the fortress pairs gun positions with the scrolled gate towers and staggers attacks', () => {
  const { g } = flight(9);
  const fired = new Set();
  g.shoot = (x, y, b) => {
    if (!b.tower) return;
    const mount = g.ground.towers.find((t) => t.x / 432 === x && t.y / 768 === y);
    assert.ok(mount && mount.gun.hp);
    assert.ok(!fired.has(mount.gun));
    fired.add(mount.gun);
  };
  for (let i = 0; i < 120 * 19; i++) {
    g.p.x = 0.5 + 0.4 * Math.sin(i / 30);
    scroll(g, dt);
    assert.ok(g.ground.towers.filter((t) => t.gun.warn > 0).length <= 1);
    for (const [index, t] of g.ground.towers.entries()) {
      assert.equal(t.x, 216 + g.ground.pan + (index % 2 ? 1 : -1) * towerOffset * 2);
      const local = t.y - g.ground.top - 2 * (gates[Math.floor(index / 2)] + towerHeight);
      assert.ok(local === 0 || local === span);
    }
  }
  assert.ok(fired.size >= 4);
});

test('destroying a tower cancels the warning, pays once and leaves the boss escorts intact', () => {
  const { g, profile } = flight(9);
  g.elapsed = 5.1;
  scroll(g, 0.6);
  const cannon = g.defenses.find((o) => o.tower && o.warn > 0);
  assert.ok(cannon);
  g.hit(cannon, 3);
  g.hit(cannon, 3);
  assert.equal(cannon.warn, 0);
  assert.equal(g.score, 400);
  assert.equal(profile.xp, 15);
  g.clear();
  scroll(g, 0.85);
  assert.ok(g.defenses.includes(cannon));
  assert.ok(!g.targets.includes(cannon));
  assert.equal(g.invaders.length, 3);
  assert.ok(!g.bullets.some((b) => b.tower));
  g.elapsed += span / 104;
  scroll(g, dt);
  assert.ok(!g.defenses.includes(cannon));
});

test('career bonuses apply once per level and stack with refits across a saved job change', () => {
  const { g, profile } = flight(1, 'Endless', { xp: 50 });
  g.p.max += 25;
  g.p.shield = 10;
  g.clear();
  assert.equal(g.pilot.level, 2);
  assert.equal(g.p.max, 79);
  assert.equal(g.p.shield, 14);
  assert.equal(g.pilot.earned, 30);
  profile.job = 1;
  g.deploy(5);
  g.clear();
  assert.equal(profile.xp, 140);
  assert.equal(g.p.damage, 1);
  g.start('Survival', { profile: JSON.parse(JSON.stringify(profile)) });
  assert.equal(g.p.damage, 1.03);
  assert.equal(g.p.max, 50);
  profile.job = 2;
  g.start('Endless', { profile });
  assert.equal(g.p.resonance, 1);
});

test('Daily earns XP without job stats, Autopilot earns none and pilot level caps at ten', () => {
  const { g, profile } = flight(1, 'Daily', { xp: 78 });
  record(profile, 'perfect', g);
  assert.equal(profile.xp, 80);
  assert.equal(g.p.max, 50);
  g.start('Autopilot', { profile });
  g.clear();
  assert.equal(profile.xp, 80);
  assert.equal(g.p.max, 50);
  profile.xp = 1439;
  g.start('Endless', { profile });
  g.clear();
  g.clear();
  assert.equal(g.pilot.earned, 1);
  assert.equal(g.pilot.level, 10);
  assert.equal(g.p.max, 86);
  assert.equal(career(profile.xp).needed, 0);
  assert.equal(career(undefined).level, 1);
});
