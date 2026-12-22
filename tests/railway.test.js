import test from 'node:test';
import assert from 'node:assert/strict';
import { Rhythm } from '../js/rhythm.js';
import { Game } from '../js/game.js';
import { moveGround, environment, carPitch, gunDeck, railAngle, span } from '../js/ground.js';

const dt = 1 / 120;
const centerX = (o) => o.x + o.w / 2;
const centerY = (o) => o.y + o.h / 2;
function railway() {
  const g = new Game();
  g.start('Endless');
  g.deploy(2);
  moveGround(g, 0);
  return g;
}

test('the route repeats with the wave cycle and a restart clears rail traffic', () => {
  const g = railway();
  for (let base = 0; base < 40; base += 10) {
    for (const [name, stages] of Object.entries({
      village: [1, 4, 5],
      railway: [2, 3, 8],
      factory: [6, 7],
      fortress: [9, 10],
    })) {
      for (const stage of stages) {
        g.deploy(base + stage);
        assert.equal(environment(g.stage), name);
      }
    }
  }
  g.start('Endless');
  assert.equal(g.ground.crossings.length, 0);
  assert.ok(g.defenses.every((o) => !o.railGun));
});

test('guns stay centered on the train cars through steering, both directions and tile wraps', () => {
  const g = railway();
  const passed = new Set();
  const last = new Map();
  for (let i = 0; i < 500; i++) {
    g.elapsed = i * 0.06;
    g.p.x = 0.5 + 0.4 * Math.sin(i / 9);
    moveGround(g, dt);
    for (const track of g.ground.crossings) {
      assert.equal(track.guns.length, 2);
      if (last.has(track.id)) assert.ok((track.engine - last.get(track.id)) * track.dir > 0);
      last.set(track.id, track.engine);
      for (const gun of track.guns) {
        const x = centerX(gun) * 432 - track.x,
          y = centerY(gun) * 768 - track.y;
        const u = x * Math.cos(railAngle) + y * Math.sin(railAngle);
        assert.ok(Math.abs(y * Math.cos(railAngle) - x * Math.sin(railAngle) - gunDeck) < 1e-6);
        assert.ok(Math.abs(track.engine - u - track.dir * carPitch * gun.car) < 1e-6);
        if (g.targets.includes(gun)) passed.add(track.dir);
      }
    }
  }
  assert.equal(passed.size, 2);
});

test('both train cannons fire once in either direction from their moving mounts along the warning', () => {
  const g = railway(),
    fired = new Set();
  g.shoot = (x, y, b) => {
    if (!b.railGun) return;
    assert.ok(b.ground && !b.rail);
    assert.ok(x > 0 && x < 1 && y > 0.16 && y < 0.81);
    const gun = g.defenses.find(
      (o) => o.railGun && Math.abs(centerX(o) - x) < 1e-6 && Math.abs(centerY(o) - y) < 1e-6
    );
    assert.ok(gun);
    assert.ok(Math.abs((gun.target - x) * b.vy - (gun.targetY - y) * b.vx) < 1e-6);
    assert.ok(!fired.has(gun));
    fired.add(gun);
  };
  for (let i = 0; i < 120 * 13; i++) {
    g.elapsed = i * dt;
    moveGround(g, dt);
    assert.ok(g.defenses.filter((o) => o.railGun && o.warn > 0).length <= 1);
  }
  assert.equal(new Set([...fired].map((o) => [o.dir, o.car].join(','))).size, 4);
});

test('a destroyed gun cannot fire or score twice and its car keeps rolling through a wave change', () => {
  const g = railway();
  const [front, rear] = g.ground.crossings.find((t) => t.id === 0).guns;
  for (let i = 0; i < 4 * 120 && !front.warn; i++) {
    g.elapsed = i * dt;
    moveGround(g, dt);
  }
  assert.ok(front.warn > 0);
  const x = centerX(front);
  g.shoot(x, front.y + front.h + 0.001, { vx: 0, vy: -1, damage: front.hp }, true);
  assert.equal(g.collide(g.bullets.pop(), dt), true);
  assert.equal(front.hp, 0);
  assert.equal(front.warn, 0);
  assert.equal(g.score, 200);
  assert.equal(g.loot.length, 1);
  g.hit(front, 1);
  assert.equal(g.score, 200);
  g.clear();
  assert.equal(g.wave, 3);
  for (let i = 0; i < 120; i++) {
    g.elapsed += dt;
    moveGround(g, dt);
  }
  assert.ok(centerX(front) > x);
  assert.ok(!g.bullets.some((b) => b.railGun));
  assert.ok(!g.targets.includes(front));
  assert.ok(g.targets.includes(rear));
  g.nova(centerX(rear), centerY(rear));
  assert.equal(rear.hp, 0);
  g.clear();
  assert.equal(g.wave, 4);
  moveGround(g, dt);
  assert.ok(g.defenses.includes(rear));
  g.elapsed += span / 104;
  moveGround(g, dt);
  assert.ok(!g.defenses.some((o) => o.railGun));
});

test('a train turret tracks the snare from its new position without retargeting the ship', () => {
  const g = railway();
  const gun = g.ground.crossings.find((t) => t.id === 0).guns[0];
  for (let i = 0; i < 4 * 120 && !gun.warn; i++) {
    g.elapsed = i * dt;
    moveGround(g, dt);
  }
  const clock = (g.clock = new Rhythm());
  clock.reset([0, 0.4, 0.8, 1.2, 1.6], '00020');
  const start = g.elapsed,
    aim = gun.target;
  const origin = centerX(gun);
  g.p.x = 0.76;
  for (let i = 0; i <= 144; i++) {
    clock.update(dt, i * dt);
    g.elapsed = start + i * dt;
    moveGround(g, dt);
    if (i === 0) assert.equal(gun.cue.index, 3);
    if (i < 144) assert.ok(!g.bullets.some((b) => b.railGun));
  }
  const shot = g.bullets.find((b) => b.railGun);
  assert.ok(shot && shot.x > origin + 0.3);
  assert.equal(shot.x, centerX(gun));
  assert.ok(Math.abs((aim - shot.x) * shot.vy - (gun.targetY - shot.y) * shot.vx) < 1e-6);
  g.clear();
  assert.ok(g.bullets.includes(shot));
});
