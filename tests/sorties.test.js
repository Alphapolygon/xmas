import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { moveFleet, arm } from '../js/fleet.js';

const dt = 1 / 120;
function flight() {
  const g = new Game({ random: () => 0.1 });
  g.start('Endless');
  return g;
}

test('diagonal flight and dash cover the same pixel distance as horizontal movement', () => {
  const g = flight(),
    p = g.p;
  const distance = (x, y) => Math.hypot((p.x - x) * 432, (p.y - y) * 768);
  for (let i = 0; i < 30; i++) g.step(dt, { dir: 1, vertical: -1 });
  assert.ok(Math.abs(distance(0.5, 0.86) - 0.73 * 0.25 * 432) < 1e-6);
  assert.ok(p.x > 0.5 && p.y < 0.86 && p.bank > 0);
  const { x, y } = p;
  g.dash();
  assert.ok(Math.abs(distance(x, y) - 0.16 * 432) < 1e-6);
  assert.ok(p.x > x && p.y < y);
  for (let i = 0; i < 240; i++) g.step(dt, { dir: 1, vertical: -1 });
  assert.equal(p.x, 0.957);
  assert.equal(p.y, 0.19);
});

test('guns, escorts, bonus taps and tail gun fire from the moving ship', () => {
  const g = flight(),
    p = g.p;
  p.y = 0.31;
  p.drones = 1;
  g.fire(2);
  g.tap({ count: 2, phase: 0, distance: 0, fallback: false });
  const forward = g.bullets.filter((b) => b.vy < 0);
  assert.equal(forward.length, 3);
  assert.ok(forward.every((b) => b.y < p.y && b.y > p.y - 0.04));
  const rear = g.bullets.find((b) => b.vy > 0);
  assert.ok(rear.fromPlayer && rear.y > p.y);
});

test('a forward ship can take contact damage, with a grace period on deployment', () => {
  const g = flight(),
    p = g.p;
  p.y = 0.32;
  g.deploy(2);
  const o = g.invaders[0];
  p.x = o.x + o.w / 2;
  p.y = o.y + o.h / 2;
  g.step(dt, {});
  assert.equal(p.shield, p.max);
  p.immune = 0;
  g.step(dt, {});
  assert.equal(p.shield, p.max - 32);
  assert.ok(!g.invaders.includes(o));
});

test('a diving pair rejoins its flight without displacing other ranks', () => {
  const g = flight();
  g.sortieTimer = 0.3;
  moveFleet(g, dt, 4);
  const pair = g.invaders.filter((o) => o.dive);
  assert.equal(pair.length, 2);
  for (let i = 0; i < 216; i++) moveFleet(g, dt);
  assert.ok(pair.every((o) => o.y > 0.8));
  for (let i = 0; i < 220; i++) moveFleet(g, dt);
  assert.ok(pair.every((o) => !o.dive && o.y < 0.56));
});

test('aim stays locked to the warning even after the player crosses the attacker', () => {
  const g = flight(),
    o = g.invaders[0];
  arm(o, 0.68, 0.01, 0.19);
  g.p.y = 0.74;
  moveFleet(g, 0.02);
  const [b] = g.bullets;
  assert.ok(b.vy < 0 && b.vx > 0);
  assert.ok(Math.abs(Math.hypot((b.vx * 9) / 16, b.vy) - 0.65) < 1e-6);
});

test('cover moves continuously through deployment and repairs on the next pass', () => {
  const g = flight(),
    shield = g.bunkers[0];
  const y = shield.y;
  shield.cells.fill(0);
  g.step(dt, {});
  g.clear();
  assert.equal(g.bunkers[0], shield);
  assert.ok(shield.y > y && !shield.cells.some(Boolean));
  shield.y = 1;
  g.step(dt, {});
  assert.ok(shield.y < 0 && shield.cells.some(Boolean));
});

test('a diagonal drag keeps its heading as the ship arrives and dashes', () => {
  const g = flight(),
    p = g.p;
  for (let i = 0; i < 130; i++) g.step(dt, { drag: 0.75, dragY: 0.61 });
  const { x, y } = p;
  assert.ok(Math.abs(x - 0.75) < 0.001 && Math.abs(y - 0.61) < 0.001);
  assert.ok(Math.abs(p.bank) < 0.01);
  g.dash();
  assert.ok(p.x > x && p.y < y);
  assert.ok(Math.abs(p.x - x - (y - p.y)) < 1e-6);
});
