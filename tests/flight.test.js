import { Rhythm } from '../js/rhythm.js';
import { arm, moveFleet } from '../js/fleet.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { moveTrains } from '../js/convoy.js';
import { collect, drift } from '../js/loot.js';
import { newProfile, record } from '../js/progress.js';
import { seeded, songRoute } from '../js/routes.js';

function setup(wave = 1, mode = 'Endless', options = {}) {
  const g = new Game({ random: seeded('pilot') });
  g.start(mode, options);
  if (wave > 1) g.deploy(wave);
  return g;
}

test('no refit menu, no paused timer and one automatic choice at the nearest lane', () => {
  const g = setup();
  g.invaders.length = 0;
  g.step(1 / 120, { dir: 0 });
  assert.equal(g.screen, 'play');
  assert.equal(g.wave, 2);
  assert.ok(g.invaders.every((o) => o.y >= 0.14));
  const x = g.invaders[0].x;
  g.step(1 / 120, { dir: 0 });
  assert.notEqual(g.invaders[0].x, x);
  const picks = [];
  g.refit.options = g.refit.options.map(([name, desc], index) => [name, desc, () => picks.push(index)]);
  for (let i = 0; i < 380; i++) g.step(1 / 120, { dir: 1 }, i % 48 === 0 ? 1 : 0);
  assert.deepEqual(picks, [2]);
  assert.equal(g.level, 2);
  assert.ok(g.elapsed > 3);
  assert.equal(g.refit, null);
});

test('refits remain selectable during a dash and cannot block the next deployment', () => {
  const g = setup();
  g.clear();
  g.p.x = 0.5;
  g.p.dir = -1;
  g.dash();
  g.p.x = 0.18;
  const option = g.refit.options[0];
  g.refit.y = 0.83;
  drift(g, 0.01);
  assert.equal(g.texts.at(-1).text, option[0]);
  assert.equal(g.refit, null);
  g.clear();
  g.clear();
  assert.equal(g.level, 3);
});

test('temporary pickups expire and a mystery drop resolves to a real effect', () => {
  const g = setup();
  g.p.shield = g.p.hull = 2;
  for (let i = 0; i < 8; i++) collect(g, i);
  assert.equal(g.p.shield, g.p.max);
  assert.equal(g.p.hull, 100);
  assert.ok(g.p.immune >= 5 && g.buffs.Freeze);
  assert.equal(g.buffs.Mystery, undefined);
  drift(g, 11);
  assert.deepEqual(g.buffs, {});
});

test('FEVER doubles score and adds half-beat shots for sixteen beats', () => {
  const g = setup();
  g.charge(100);
  assert.equal(g.multiplier, 2);
  for (let i = 1; i <= 16; i++) g.step(1 / 120, { dir: 0 }, i);
  assert.equal(g.fever, 1);
  assert.ok(g.echoShot > 0);
  g.step(1 / 120, { dir: 0 }, 17);
  assert.equal(g.fever, 0);
  assert.equal(g.multiplier, 1);
});

test('a graze pays once, even across several physics ticks', () => {
  const g = setup();
  g.shoot(g.p.x + 0.045, 0.875, { vx: 0, vy: 0.4 });
  for (let i = 0; i < 12; i++) g.step(1 / 120, { dir: 0 });
  assert.equal(g.score, 35);
  assert.equal(g.meter, 7);
});

test('convoy rounds a corner, then two independent heads survive a middle hit', () => {
  const g = setup(3);
  const chain = g.trains[0],
    head = chain.members[0];
  const initial = head.y;
  for (let i = 0; i < 72; i++) moveTrains(g, 1 / 120);
  assert.ok(head.y > initial);
  assert.ok(chain.members.at(-1).y < head.y);
  g.hit(chain.members[4], 100);
  assert.equal(g.trains.length, 2);
  assert.equal(g.trains[0].dir, -g.trains[1].dir);
  for (let i = 0; i < 6000; i++) {
    moveTrains(g, 1 / 120);
    for (const o of g.invaders) assert.ok(o.x > 0 && o.x + o.w < 1 && o.y > 0.14 && o.y < 0.68);
  }
  assert.equal(g.trains.flatMap((t) => t.members).length, g.invaders.length);
  for (const o of [...g.invaders]) g.hit(o, 100);
  assert.equal(g.trains.length, 0);
});

test('shields protect neighbors and explosive gifts chain', () => {
  const g = setup(6);
  const guard = g.invaders.find((o) => o.role === 'guard');
  const friend = g.invaders.find((o) => o !== guard && Math.hypot(o.x - guard.x, o.y - guard.y) < 0.12);
  g.hit(friend, 50);
  assert.equal(friend.hp, friend.maxHp);
  g.hit(guard, 50);
  const gift = g.invaders.find((o) => o.role === 'bomb');
  g.hit(gift, 50);
  assert.equal(g.invaders.filter((o) => o.role === 'bomb').length, 0);
});

test('daily challenge fixes ship and seed and changes between dates', () => {
  const daily = (day) => setup(1, 'Daily', { day, ship: 3 });
  const a = daily('2026-12-24'),
    b = daily('2026-12-24'),
    c = daily('2026-12-25');
  assert.equal(a.ship, 0);
  assert.deepEqual(a.invaders, b.invaders);
  assert.equal(a.random(), b.random());
  assert.notDeepEqual(a.invaders, c.invaders);
});

test('song sections reflect beat spacing and local scores retain the highest result', () => {
  const beats = Array.from({ length: 161 }, (_, i) => i * 0.42);
  const route = songRoute(beats);
  assert.equal(route.length, 10);
  assert.deepEqual(route, songRoute(beats));
  assert.notDeepEqual(route, songRoute(beats.map((t) => t * 0.91)));
  assert.deepEqual(songRoute([]), []);
  const g = setup(1, 'Song Run', { beats, track: 'Night flight' });
  const profile = newProfile();
  for (const score of [100, 90, 120, 110]) {
    g.score = score;
    record(profile, 'loss', g);
  }
  assert.deepEqual(profile.songs, [{ name: 'Night flight', score: 120 }]);
  assert.equal(profile.scores[0].score, 120);
});

test('Endless escalates after ten waves and ship bonuses reset with a new run', () => {
  const g = setup(10, 'Endless', { ship: 3 });
  assert.equal(g.p.drones, 1);
  g.invaders.length = 0;
  for (let i = 0; i < 180; i++) g.step(1 / 120, { dir: 0 });
  assert.equal(g.wave, 11);
  assert.ok(g.invaders[0].hp > 1);
  g.start('Endless', { ship: 1 });
  assert.equal(g.p.drones, 0);
  assert.equal(g.p.shield, 90);
});
test('a warning releases its projectile on the indicated beat, with a fallback on silence', () => {
  const g = setup();
  const clock = (g.clock = new Rhythm());
  clock.reset([0, 0.4, 0.8, 1.2]);
  clock.update(0.01, 0);
  const o = g.invaders[0];
  arm(o, 0.5);
  moveFleet(g, 0.01);
  assert.equal(o.cue.index, 2);
  clock.update(0.01, 0.7);
  moveFleet(g, 0.01);
  assert.equal(g.bullets.length, 0);
  clock.update(0.01, 0.8);
  moveFleet(g, 0.01, 3);
  assert.equal(g.bullets.length, 1);
  clock.reset([]);
  arm(o, 0.5);
  for (let i = 0; i < 60; i++) moveFleet(g, 0.01);
  assert.equal(g.bullets.length, 2);
});

test('every fourth perfect tap deflects nearby projectiles and preserves distant ones', () => {
  const g = setup();
  g.shoot(0.5, 0.8, { vx: 0, vy: 0.4 });
  g.shoot(0.2, 0.3, { vx: 0, vy: 0.4 });
  for (let count = 1; count <= 4; count++) {
    g.elapsed += 0.4;
    g.tap({ count, phase: 0, distance: 0.01 });
  }
  assert.equal(g.bullets.filter((b) => !b.fromPlayer).length, 1);
  assert.ok(g.p.parry > 0);
});

for (const mode of ['Endless', 'Daily', 'Song Run', 'Survival', 'Autopilot']) {
  test(mode + ' continues through waves 10 and 20 with loadout, score and projectiles intact', () => {
    const beats = Array.from({ length: 160 }, (_, i) => i * 0.39);
    const profile = newProfile();
    const g = setup(1, mode, { beats });
    g.progress = (event, game) => record(profile, event, game);
    g.score = 3200;
    g.p.damage = 3;
    g.weapon = 'Rail';
    for (let n = 1; n <= 20; n++) {
      g.invaders.length = 0;
      g.shoot(0.35, 0.55, { vx: 0, vy: -0.8, damage: 1 }, true);
      const shot = g.bullets.at(-1);
      g.step(1 / 120, { dir: 0 });
      assert.equal(g.wave, n + 1);
      assert.equal(g.screen, 'play');
      assert.ok(g.invaders.length > 0 && g.bullets.includes(shot));
      if (mode === 'Song Run') assert.equal(g.section, g.route[n % 10]);
    }
    assert.equal(g.weapon, 'Rail');
    assert.ok(g.p.damage >= 3);
    assert.ok(g.score >= 3200);
    assert.equal(profile.scores.length, 0);
    if (mode !== 'Autopilot') {
      assert.ok(profile.awards.includes(5));
      assert.equal(profile.wins, 2);
      g.finish();
      assert.equal(profile.scores[0].wave, 21);
    }
  });
}
