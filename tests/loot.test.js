import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { autoAttack } from '../js/combat.js';
import { bosses } from '../js/bosses.js';
import { newProfile, record, jobs } from '../js/progress.js';
import { arsenal, awardLoot, equipped, rankOf, toggleItem } from '../js/loot.js';

function launch(profile = newProfile(), mode = 'Endless') {
  const g = new Game({ random: () => 0.8, progress: (event, game) => record(profile, event, game) });
  g.start(mode, { profile });
  return g;
}

function defeat(g) {
  g.deploy(5);
  const boss = g.invaders.find((o) => o.kind === 4);
  g.hit(boss, 999);
  assert.ok(boss.hp > 0);
  for (const o of [...g.invaders].reverse()) g.hit(o, 999);
  assert.equal(boss.hp, 0);
  g.hit(boss, 999);
}

test('each boss drops one saved item on defeat, prioritizing missing pieces then lower ranks', () => {
  const profile = newProfile();
  const g = launch(profile);
  bosses.forEach((boss, i) => {
    const items = arsenal.filter((item) => item.boss === boss.id);
    assert.deepEqual(
      items.map((item) => item.slot),
      ['weapon', 'gear']
    );
    g.bossOffset = i;
    const before = g.rewards.length;
    for (let rank = 1; rank <= 3; rank++) {
      defeat(g);
      assert.equal(g.rewards.length, before + rank * 2 - 1);
      assert.equal(g.rewards.at(-1).rank, rank);
      defeat(g);
      assert.deepEqual(
        items.map((item) => rankOf(profile, item)),
        [rank, rank]
      );
    }
    const xp = profile.xp;
    defeat(g);
    assert.equal(profile.xp, xp + 20);
    assert.equal(g.rewards.at(-1).salvage, true);
    assert.deepEqual(
      items.map((item) => rankOf(profile, item)),
      [3, 3]
    );
  });
  assert.equal(Object.keys(profile.inventory).length, 12);
});

test('inventory survives JSON and active loadouts are frozen until next launch', () => {
  const profile = newProfile();
  assert.equal(toggleItem(profile, 'guardian', 'Noel'), false);
  assert.equal(toggleItem(profile, 'guardian', 'unknown'), false);
  awardLoot(profile, 'santa', 'guardian', () => 0);
  awardLoot(profile, 'santa', 'guardian', () => 0);
  toggleItem(profile, 'guardian', 'Noel');
  toggleItem(profile, 'guardian', 'sack');
  const g = launch(JSON.parse(JSON.stringify(profile)));
  assert.equal(g.weapon, 'Noel');
  assert.equal(g.p.damage, 1.1);
  assert.equal(g.weapons.length, 6);
  defeat(g);
  assert.equal(g.weaponRank, 1);
  assert.equal(g.p.damage, 1.1);
  profile.job = 1;
  g.start('Endless', { profile });
  assert.equal(g.weapon, 'Pulse');
  assert.equal(g.p.damage, 1);
  assert.equal(g.weapons.length, 5);
  toggleItem(profile, 'guardian', 'Noel');
  assert.equal(equipped(profile, 'guardian', 'weapon'), undefined);
  assert.equal(equipped(profile, 'guardian', 'gear').id, 'sack');
});

test('unowned, corrupt and wrong-job equipment cannot be activated', () => {
  const profile = newProfile();
  profile.inventory = { crown: 2, Noel: 40, Brass: '1' };
  profile.job = 1;
  profile.loadouts.ranger = { gear: 'crown', weapon: 'Noel' };
  assert.equal(toggleItem(profile, 'ranger', 'crown'), false);
  assert.equal(toggleItem(profile, 'ranger', 'Brass'), false);
  const g = launch(profile);
  assert.equal(g.weapon, 'Pulse');
  assert.equal(g.p.wallBonus, undefined);
  assert.equal(awardLoot(newProfile(), 'frost', 'bard', () => 0.95).name, 'Rime Twins');
});

test('all six guns launch with distinct volleys and scale per rank', () => {
  const patterns = new Set();
  for (const item of arsenal.filter((item) => item.slot === 'weapon')) {
    const profile = newProfile();
    profile.inventory[item.id] = 1;
    toggleItem(profile, 'guardian', item.id);
    const g = launch(profile);
    g.fire(2);
    assert.equal(g.weapon, item.id);
    assert.ok(g.bullets.length);
    patterns.add(JSON.stringify(g.bullets.map((b) => [b.vx, b.vy, b.rail, b.bounces, b.weapon])));
    const damage = g.bullets[0].damage;
    profile.inventory[item.id] = 3;
    g.start('Endless', { profile });
    g.fire(2);
    assert.equal(g.bullets[0].damage, damage * 1.3);
  }
  assert.equal(patterns.size, 6);
});

test('Daily awards gear without using it or changing encounter rolls, practice earns nothing', () => {
  const profile = newProfile();
  profile.inventory = { icing: 2, Brass: 1 };
  toggleItem(profile, 'guardian', 'icing');
  toggleItem(profile, 'guardian', 'Brass');
  const a = launch(profile, 'Daily'),
    b = launch(newProfile(), 'Daily');
  assert.equal(a.weapon, 'Pulse');
  assert.equal(a.p.max, 50);
  defeat(a);
  defeat(b);
  assert.equal(a.rewards.length, 1);
  assert.equal(a.random(), b.random());
  const before = JSON.stringify(profile);
  const practice = launch(profile, 'Autopilot');
  defeat(practice);
  assert.equal(practice.rewards.length, 0);
  assert.equal(practice.weapon, 'Pulse');
  assert.equal(JSON.stringify(profile), before);
});

for (const [job, { id }] of jobs.entries()) {
  test(id + ' auto-casts at an eligible target, uses its exclusive gear and respects cooldown', () => {
    const profile = newProfile();
    profile.job = job;
    const item = arsenal.find((item) => item.job === id);
    profile.inventory[item.id] = 2;
    toggleItem(profile, id, item.id);
    const g = launch(profile);
    g.invaders = g.invaders.slice(0, 5);
    for (const o of g.invaders) o.hp = 20;
    const target = g.invaders[0];
    g.p.x = target.x + target.w / 2;
    g.autoSpecial = false;
    autoAttack(g);
    assert.equal(g.special, null);
    g.autoSpecial = true;
    autoAttack(g);
    assert.equal(g.special.id, id);
    assert.equal(g.p.special, 9);
    if (id === 'guardian') assert.equal(g.special.width, 0.56);
    if (id === 'ranger') assert.equal(target.hp, 14);
    if (id === 'bard') assert.equal(g.special.notes.length, 4);
    const cast = g.special;
    autoAttack(g);
    assert.equal(g.special, cast);
  });
}

test('job specials wait for a firing beat and a lined-up target', () => {
  const profile = newProfile();
  profile.job = 1;
  const g = launch(profile);
  g.elapsed = 2;
  g.step(1 / 120, {});
  assert.equal(g.p.special, 0);
  g.invaders = [g.invaders[0]];
  g.p.x = 0.93;
  g.step(1 / 120, {}, 1);
  assert.equal(g.p.special, 0);
  g.p.x = g.invaders[0].x + g.invaders[0].w / 2;
  g.step(1 / 120, {}, 2);
  assert.ok(g.p.special > 0);
});

test('auto Nova ignores friendly shots, can be disabled, and preserves friendly fire', () => {
  const g = launch();
  g.autoSpecial = false;
  g.fire(4);
  const friendly = g.bullets.length;
  for (let i = 0; i < 4; i++) g.shoot(0.5, 0.5, { vx: 0, vy: 1 });
  autoAttack(g);
  assert.equal(g.p.nova, 0);
  g.autoNova = false;
  g.shoot(0.5, 0.5, { vx: 0, vy: 1 });
  autoAttack(g);
  assert.equal(g.p.nova, 0);
  g.autoNova = true;
  autoAttack(g);
  assert.ok(g.p.nova > 0);
  assert.equal(g.bullets.length, friendly);
  assert.ok(g.bullets.every((b) => b.fromPlayer));
});
