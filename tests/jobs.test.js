import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { jobs, newProfile, record } from '../js/progress.js';
import { stepSpecial } from '../js/combat.js';

function setup(job, path = 0, xp = 0, mode = 'Endless') {
  const profile = { ...newProfile(), job, xp };
  profile.paths[job] = path;
  const g = new Game({ progress: (event, game) => record(profile, event, game) });
  g.start(mode, { profile });
  g.invaders = [];
  g.defenses = [];
  return { g, profile };
}

function enemy(g, x = 0.5, y = 0.52) {
  const o = { kind: 1, x: x - 0.02, y, w: 0.04, h: 0.04, hp: 50, maxHp: 50, chill: 0 };
  g.invaders.push(o);
  return o;
}

function advance(g, seconds) {
  for (let i = 0; i < Math.round(120 * seconds); i++) stepSpecial(g, 1 / 120, false);
}

test('each job has two separate branches, three gates and a common mastery', () => {
  for (const [job, info] of jobs.entries()) {
    for (const path of [0, 1]) {
      for (const [xp, count] of [
        [0, 0],
        [79, 0],
        [80, 1],
        [439, 1],
        [440, 2],
        [979, 2],
        [980, 3],
        [1440, 4],
      ]) {
        const { g } = setup(job, path, xp);
        const expected = info.branches[path].nodes.slice(0, count).map((n) => n[0]);
        if (count === 4) expected.push(info.mastery[0]);
        assert.deepEqual([...g.pilot.skills], expected);
        assert.equal(g.pilot.job, info);
      }
    }
  }
});

test('leveling mid-cast unlocks the selected branch without changing a running wall', () => {
  const { g, profile } = setup(0, 1, 78);
  g.useSpecial();
  profile.paths[0] = 0;
  record(profile, 'perfect', g);
  assert.ok(g.pilot.skills.has('ram'));
  assert.ok(!g.special.skills.has('ram'));
  assert.ok(g.texts.some((t) => t.text.includes('Shield bash')));
  g.start('Endless', { profile: JSON.parse(JSON.stringify(profile)) });
  assert.ok(g.pilot.skills.has('restore'));
  assert.equal(g.p.special, 0);
  assert.equal(g.special, null);
});

test('a special has a separate cooldown, respects pause and resets on restart', () => {
  const { g } = setup(1);
  g.screen = 'paused';
  assert.equal(g.useSpecial(), false);
  g.screen = 'play';
  g.nova();
  assert.ok(g.useSpecial(true));
  assert.equal(g.p.special, 9);
  assert.equal(g.useSpecial(), false);
  g.deploy(6);
  assert.equal(g.p.special, 9);
  g.screen = 'paused';
  g.step(0.1, {});
  assert.equal(g.p.special, 9);
  g.screen = 'play';
  advance(g, 9.1);
  assert.ok(g.useSpecial());
  assert.equal(g.p.special, 12);
});

test('Daily, practice and legacy profiles use safe job defaults', () => {
  for (const mode of ['Daily', 'Autopilot']) {
    const { g } = setup(2, 1, 1440, mode);
    assert.equal(g.useSpecial(), false);
    assert.equal(g.pilot.skills.size, 0);
  }
  const g = new Game();
  g.start('Endless', { profile: { xp: 80 } });
  assert.equal(g.pilot.job.name, 'Guardian');
  assert.ok(g.pilot.skills.has('restore'));
});

test('Aegis blocks hostile shots, hits once per wall and supports defense or retaliation', () => {
  for (const path of [0, 1]) {
    const { g } = setup(0, path, 1440);
    const foe = enemy(g),
      edge = enemy(g, 0.78);
    g.p.shield = 1;
    g.shoot(0.5, 0.68, { vx: 0, vy: 0.45 });
    g.shoot(0.5, 0.68, { vx: 0, vy: -0.9, damage: 1 }, true);
    g.useSpecial();
    advance(g, 1.4);
    assert.equal(g.special, null);
    assert.equal(foe.hp, path ? 42 : 46);
    assert.equal(edge.hp, path ? 42 : 50);
    assert.equal(g.p.shield, path ? 1 : 19);
    assert.equal(g.p.immune, path ? 0 : 1.5);
    assert.ok(g.bullets.every((b) => b.fromPlayer));
    assert.equal(g.bullets.length, path ? 2 : 1);
  }
});

test('Lance hits aligned targets, spares rear targets and repeats on the original line', () => {
  const { g } = setup(1, 0, 1440);
  const boss = enemy(g),
    second = enemy(g, 0.5, 0.21),
    rear = enemy(g, 0.5, 0.9);
  boss.driver = 'santa';
  g.useSpecial();
  assert.equal(boss.hp, 41);
  assert.equal(second.hp, 44);
  g.p.x = 0.7;
  advance(g, 0.45);
  assert.equal(boss.hp, 32);
  assert.equal(second.hp, 38);
  assert.equal(second.chill, 3);
  assert.equal(rear.hp, 50);
});

test('Volley splits Lance and only clears shots in the beam lanes', () => {
  const { g } = setup(1, 1, 980);
  const side = enemy(g, 0.34);
  const gap = enemy(g, 0.42);
  for (const x of [0.34, 0.42, 0.5, 0.66]) g.shoot(x, 0.6, { vx: 0, vy: 0.35 });
  g.useSpecial();
  assert.equal(side.hp, 46);
  assert.equal(gap.hp, 50);
  assert.deepEqual(
    g.bullets.map((b) => b.x),
    [0.42]
  );
});

test('Carol pulses follow beats, restore shield and hull, and finish when audio stalls', () => {
  const { g } = setup(2, 0, 1440);
  const foe = enemy(g);
  g.p.hull = 70;
  g.p.shield = 0;
  g.shoot(0.5, 0.83, { vx: 0, vy: 0.3 });
  g.useSpecial();
  assert.equal(g.bullets.length, 0);
  assert.equal(foe.hp, 48);
  advance(g, 0.25);
  stepSpecial(g, 0.01, true);
  assert.equal(foe.hp, 46);
  advance(g, 3);
  assert.equal(g.p.hull, 85);
  assert.equal(g.p.shield, 25);
  assert.equal(foe.hp, 40);
  assert.equal(g.special, null);
});

test('Discord hits four targets and doubles the last pulse', () => {
  const { g } = setup(2, 1, 980);
  const foes = [0.5, 0.4, 0.6, 0.7, 0.9].map((x) => enemy(g, x));
  g.useSpecial();
  advance(g, 2);
  assert.deepEqual(
    foes.map((o) => o.hp),
    [42, 42, 42, 42, 50]
  );
  assert.equal(g.meter, 12);
});
