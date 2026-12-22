import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { arm, featured, flightVolley, moveFleet } from '../js/fleet.js';

const dt = 1 / 120;
function flight(wave) {
  const g = new Game({ random: () => 0 });
  g.start('Endless');
  g.deploy(wave);
  return g;
}

test('the patrol rotates through five species, with a featured shot even on convoy waves', () => {
  for (let stage = 1; stage <= 10; stage++) {
    const roster = new Set();
    for (let n = stage; n < 51; n += 10) {
      const g = flight(n);
      const species = featured(n);
      if (g.boss) {
        assert.equal(species, null);
        assert.ok(g.invaders.every((o) => !o.species));
        continue;
      }
      assert.ok(g.invaders.every((o) => !o.species || !o.role));
      g.enemyTimer = 0;
      moveFleet(g, dt);
      const first = g.invaders.find((o) => o.warn > 0);
      assert.equal(first.species, species);
      roster.add(species);
    }
    assert.equal(roster.size, stage % 5 === 0 ? 0 : 5);
  }
});

test('each species has a distinct attack, including against a ship above the formation', () => {
  const o = { x: 0.47, y: 0.4, w: 0.06, h: 0.035, kind: 2 };
  for (const targetY of [0.22, 0.86]) {
    const fire = (species) => {
      const unit = { ...o, species };
      arm(unit, 0.5, 0.5, targetY);
      const shots = flightVolley(unit);
      assert.ok(shots.every((b) => b.vy * (targetY - o.y) > 0));
      return shots;
    };
    const split = fire('penguin');
    assert.equal(split.length, 2);
    assert.ok(split[0].vx * split[1].vx < 0);
    const cross = fire('elf');
    assert.ok(cross[0].x < cross[1].x && cross[0].vx > 0 && cross[1].vx < 0);
    assert.ok(fire('mint')[0].sway > 0);
    const pair = fire('snowman');
    assert.ok(Math.abs(pair[0].vy) > Math.abs(pair[1].vy));
    const fan = fire('bell');
    assert.equal(fan.length, 3);
    assert.ok(Math.abs(fan[0].vx) > Math.abs(split[0].vx));
  }
});

test('the volley fired matches its preview after the player changes position', () => {
  for (const n of [1, 2, 3, 4, 6]) {
    const g = flight(n);
    const attacker = g.invaders.find((o) => o.species === featured(n));
    arm(attacker, 0.18, dt, 0.85);
    g.p.x = 0.92;
    moveFleet(g, dt);
    assert.equal(attacker.target, 0.18);
    const shots = flightVolley(attacker);
    assert.equal(g.bullets.length, shots.length);
    for (const [i, shot] of shots.entries()) {
      for (const key of Object.keys(shot)) assert.equal(g.bullets[i][key], shot[key]);
    }
  }
});

test('different patrols fly distinct bounded routes from the same starting slot', () => {
  const paths = new Set();
  for (const n of [1, 2, 3, 4, 6]) {
    const g = flight(1);
    const o = g.invaders[7];
    o.species = featured(n);
    g.invaders = [o];
    g.enemyTimer = 100;
    const path = [];
    for (let i = 0; i < 1200; i++) {
      moveFleet(g, dt);
      assert.ok(o.x > 0 && o.x + o.w < 1 && o.y > 0.14 && o.y < 0.56);
      if (i % 120 === 0) path.push([o.x, o.y]);
    }
    paths.add(JSON.stringify(path));
  }
  assert.equal(paths.size, 5);
});
