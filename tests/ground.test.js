import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { moveGround, bridgeAngle, roofs, span, tankLane } from '../js/ground.js';
import { Rhythm } from '../js/rhythm.js';

const dt = 1 / 120;
function flight() {
  const g = new Game({ random: () => 0.95 });
  g.start('Endless');
  g.enemyTimer = 100;
  return g;
}
function advance(g, seconds) {
  for (let i = 0; i < Math.round(seconds / dt); i++) g.step(dt, { dir: 0 });
}
const cx = (o) => o.x + o.w / 2;
const cy = (o) => o.y + o.h / 2;

test('roof and bridge hit boxes follow the painted tile through camera shifts and wraps', () => {
  const g = flight();
  for (let i = 0; i < 600; i++) {
    g.elapsed = i * 0.15;
    g.p.x = 0.5 + 0.4 * Math.sin(i / 9);
    moveGround(g, dt);
    const { deck, pan, top } = g.ground;
    for (const [j, o] of g.turrets.entries()) {
      const x = cx(o) * 432,
        y = cy(o) * 768;
      if (y < 0 || y > 768) continue;
      if (j < 2) {
        assert.ok(Math.abs(x - roofs[j].x - pan) < 0.001);
        assert.ok(Math.abs(Math.sin(((y - top - roofs[j].y) * Math.PI) / span)) < 0.001);
      } else {
        // Project onto the local normal of the rotated road.
        const lane = (y - deck.y) * Math.cos(bridgeAngle) - (x - deck.x) * Math.sin(bridgeAngle);
        assert.ok(Math.abs(lane - 44) < 0.001);
      }
    }
  }
});

test('rooftop telegraph locks its target, then shoots along the line in silence', () => {
  const g = flight();
  advance(g, 1.55);
  const gun = g.turrets[0];
  assert.ok(gun.warn > 0);
  const x = gun.target,
    y = gun.targetY;
  g.p.x = 0.8;
  advance(g, 0.7);
  const shot = g.bullets.find((b) => b.ground);
  assert.ok(shot);
  assert.equal(shot.hex, '#ff8b38');
  assert.ok(Math.abs((x - shot.x) * shot.vy - (y - shot.y) * shot.vx) < 1e-6);
  assert.ok(Math.abs(Math.hypot(shot.vx * 432, shot.vy * 768) - 295) < 1e-6);
});

test('a bridge gun respects an announced snare and damages the ship', () => {
  const g = flight();
  g.elapsed = 3;
  const clock = (g.clock = new Rhythm());
  clock.reset([0, 0.4, 0.8, 1.2, 1.6], '00020');
  clock.update(dt, 0);
  const gun = g.turrets[2];
  gun.cooldown = 0;
  moveGround(g, dt);
  moveGround(g, dt);
  assert.equal(gun.cue.index, 3);
  clock.update(dt, 0.8);
  moveGround(g, dt);
  assert.equal(g.bullets.length, 0);
  clock.update(dt, 1.2);
  moveGround(g, dt);
  assert.equal(g.bullets.length, 1);
  const b = g.bullets[0];
  assert.ok(b.ground);
  for (let i = 0; i < 300; i++) {
    if (g.collide(b, dt)) break;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  assert.equal(g.p.shield, g.p.max - 24);
});

test('a wreck cancels its shot, pays once and persists until the next pass', () => {
  const g = flight();
  advance(g, 1.55);
  const gun = g.turrets[0];
  assert.ok(gun.warn > 0);
  const fleet = g.invaders.length;
  for (let i = 0; i < 2; i++) {
    g.shoot(cx(gun), gun.y + gun.h + 0.002, { vx: 0, vy: -0.93, damage: 1 }, true);
    assert.ok(g.collide(g.bullets.pop(), dt));
  }
  assert.equal(gun.hp, 0);
  assert.equal(gun.warn, 0);
  assert.equal(g.invaders.length, fleet);
  g.hit(gun, 4);
  assert.equal(g.score, 200);
  assert.equal(g.meter, 6);
  assert.equal(g.loot.length, 1);
  advance(g, 0.7);
  assert.ok(!g.bullets.some((b) => b.ground));
  g.invaders.length = 0;
  g.step(dt, {});
  assert.equal(g.wave, 2);
  assert.equal(g.turrets[0], gun);
  assert.ok(!g.targets.includes(gun));
  g.elapsed += span / 104;
  moveGround(g, dt);
  assert.notEqual(g.turrets[0], gun);
  assert.equal(g.turrets[0].hp, 2);
});

test('ground targets can be flown over, pierced once by Rail and finished by Nova', () => {
  const g = flight();
  const gun = g.turrets[0];
  g.p.y = cy(gun);
  g.p.x = cx(gun);
  g.step(dt, {});
  assert.equal(g.p.shield, g.p.max);
  g.shoot(cx(gun), cy(gun), { rail: true, vx: 0, vy: -1, damage: 1 }, true);
  const rail = g.bullets[0];
  assert.equal(g.collide(rail, dt), false);
  g.collide(rail, dt);
  assert.equal(gun.hp, 1);
  g.nova(cx(gun), cy(gun));
  assert.equal(gun.hp, 0);
});

test('destroying bridge defenses does not affect the boss, its nodes or wave progression', () => {
  const g = flight();
  g.deploy(5);
  g.elapsed = 4.5;
  moveGround(g, dt);
  for (const gun of g.turrets.slice(2)) {
    assert.ok(g.targets.includes(gun));
    g.hit(gun, 3);
  }
  assert.equal(g.invaders.length, 3);
  g.hit(g.invaders[0], 100);
  assert.equal(g.invaders[0].hp, g.invaders[0].maxHp);
  for (const o of [...g.invaders].reverse()) g.hit(o, 100);
  g.step(dt, {});
  assert.equal(g.wave, 6);
  assert.equal(g.screen, 'play');
});

test('toy tanks stay in their own lane and reverse on the next bridge', () => {
  const g = flight();
  for (let pass = 0; pass < 2; pass++) {
    const direction = pass ? -1 : 1;
    let last;
    for (let i = 0; i < 36; i++) {
      g.elapsed = 3 + i * 0.1 + (pass * span) / 104;
      g.p.x = 0.5 + 0.3 * Math.sin(i * 0.5);
      moveGround(g, dt);
      const { deck } = g.ground;
      const positions = g.tanks.map((o) => {
        const x = cx(o) * 432 - deck.x,
          y = cy(o) * 768 - deck.y;
        const lane = y * Math.cos(bridgeAngle) - x * Math.sin(bridgeAngle);
        assert.ok(Math.abs(lane - tankLane) < 0.001);
        return x * Math.cos(bridgeAngle) + y * Math.sin(bridgeAngle);
      });
      assert.ok(Math.abs(positions[0] - positions[1] - direction * 138) < 0.001);
      if (last) assert.ok((positions[0] - last[0]) * direction > 0);
      last = positions;
    }
  }
});

test('both moving cannons fire from the bridge and never aim from offscreen', () => {
  const g = flight(),
    fired = new Set();
  g.shoot = (x, y, b) => {
    if (!b.tank) return;
    assert.ok(x > 0 && x < 1 && y > 0.16 && y < 0.81);
    const tank = g.tanks.find((o) => Math.abs(cx(o) - x) < 1e-6);
    assert.ok(tank);
    assert.ok(Math.abs((tank.target - x) * b.vy - (tank.targetY - y) * b.vx) < 1e-6);
    fired.add(tank);
  };
  for (let i = 0; i < 120 * 9; i++) {
    g.elapsed = i * dt;
    moveGround(g, dt);
    assert.ok(g.tanks.filter((o) => o.warn > 0).length <= 1);
  }
  assert.equal(fired.size, 2);
});

test('a destroyed tank stops moving, cancels its attack and stays down across a wave', () => {
  const g = flight();
  for (let i = 0; i < 120 * 5 && g.tanks[0].warn <= 0; i++) {
    g.elapsed = i * dt;
    moveGround(g, dt);
  }
  const tank = g.tanks[0],
    pos = tank.travel;
  assert.ok(tank.warn > 0);
  g.nova(cx(tank), cy(tank));
  assert.equal(tank.hp, 0);
  assert.equal(tank.warn, 0);
  assert.ok(g.score >= 300);
  const score = g.score;
  g.hit(tank, 3);
  assert.equal(g.score, score);
  g.clear();
  advance(g, 0.75);
  assert.equal(g.tanks[0], tank);
  assert.equal(tank.travel, pos);
  assert.ok(!g.targets.includes(tank));
  g.elapsed += span / 104;
  moveGround(g, dt);
  assert.notEqual(g.tanks[0], tank);
  assert.equal(g.tanks[0].hp, 3);
});

for (const [wave, driver, count] of [
  [5, 'santa', 3],
  [10, 'frost', 3],
  [15, 'nutcracker', 3],
  [20, 'ginger', 3],
  [25, 'fairy', 8],
  [30, 'krampus', 4],
  [35, 'santa', 3],
]) {
  test('wave ' + wave + ' has the correct boss, shield escorts and projectiles', () => {
    const g = flight();
    g.deploy(wave);
    const [boss, a, b] = g.invaders;
    assert.equal(boss.driver, driver);
    assert.deepEqual([a.harness, b.harness], [-1, 1]);
    g.bossTimer = 0;
    g.enemyTimer = 20;
    advance(g, 0.6);
    assert.equal(g.bullets.filter((shot) => shot.driver === driver).length, count);
    g.hit(a, 100);
    g.hit(boss, 10);
    assert.equal(boss.hp, boss.maxHp);
    g.hit(b, 100);
    g.hit(boss, boss.maxHp / 2);
    g.step(dt, {});
    assert.equal(g.phase, driver === 'frost' || driver === 'krampus' ? 3 : 2);
    g.hit(boss, 100);
    g.step(dt, {});
    assert.equal(g.wave, wave + 1);
    assert.equal(g.screen, 'play');
  });
}
