import { awardLoot } from './loot.js';
import { bosses } from './bosses.js';
import { ships } from './routes.js';
export const medals = [
  ['First light', 'Clear your first wave'],
  ['In time', 'Reach a perfect streak of 8'],
  ['Unscathed', 'Clear a wave without taking a hit'],
  ['Shield breaker', 'Defeat a Christmas boss'],
  ['Deep orbit', 'Reach wave 12 in Survival'],
  ['Polar hero', 'Clear wave 10 in one run'],
];

export const liveries = [
  ['Glacier', '#46f6ff', 0],
  ['Aurora', '#85ff98', 3],
  ['Solstice', '#ffc45f', 10],
  ['Nebula', '#ea99ff', 25],
];

// Career levels are separate from in-flight refits. Applying only the
// difference on level-up preserves the player's current build and damage.
export const jobs = [
  {
    name: 'Guardian',
    id: 'guardian',
    color: '#69edff',
    attack: 'Aegis',
    description: 'Launch a shield wall that blocks shots and hits enemies as it advances.',
    branches: [
      {
        name: 'Bastion',
        nodes: [
          ['restore', 'Patch up', 'Restore 15 shield on cast'],
          ['ward', 'Sanctuary', 'Gain 1.5s of immunity'],
          ['absorb', 'Absorb', 'Recover 3 shield per blocked shot'],
        ],
      },
      {
        name: 'Vanguard',
        nodes: [
          ['ram', 'Shield bash', 'Double wall damage'],
          ['reflect', 'Riposte', 'Return blocked shots as bolts'],
          ['wide', 'Phalanx', 'Widen the wall by 60%'],
        ],
      },
    ],
    mastery: ['fortify', 'Citadel', 'A second wall follows the first'],

    bonus: (n) => '+' + 4 * n + ' max shield',
    apply(p, n) {
      p.max += 4 * n;
      p.shield += 4 * n;
    },
  },
  {
    name: 'Ranger',
    id: 'ranger',
    color: '#ffbd67',
    attack: 'Lance',
    description: 'Fire a piercing beam straight ahead through every target in its path.',
    branches: [
      {
        name: 'Marksman',
        nodes: [
          ['focus', 'Focus', 'Add 2 beam damage'],
          ['hunter', 'Big game', 'Deal 3 extra damage to bosses'],
          ['repeat', 'Double tap', 'Repeat the beam after 0.4s'],
        ],
      },
      {
        name: 'Volley',
        nodes: [
          ['split', 'Trident', 'Fire two lighter side beams'],
          ['flare', 'Flare', 'Erase bullets along the beams'],
          ['full', 'Broadside', 'Side beams hit at full power'],
        ],
      },
    ],
    mastery: ['frost', 'Deep freeze', 'Chill surviving targets for 3 s'],

    bonus: (n) => '+' + 3 * n + '% base damage',
    apply(p, n) {
      p.damage += 0.03 * n;
    },
  },
  {
    name: 'Bard',
    id: 'bard',
    color: '#ff94ed',
    attack: 'Carol',
    description: 'Strike two nearby enemies with each of three musical pulses.',
    branches: [
      {
        name: 'Harmony',
        nodes: [
          ['mend', 'Refrain', 'Restore 5 shield per pulse'],
          ['heal', 'Lullaby', 'Repair 3 hull per pulse'],
          ['cleanse', 'Clear air', 'Erase nearby bullets each pulse'],
        ],
      },
      {
        name: 'Discord',
        nodes: [
          ['chorus', 'Chorus', 'Strike two more targets'],
          ['accent', 'Accent', 'Double the final pulse damage'],
          ['tempo', 'Crescendo', 'Gain 4 FEVER per pulse'],
        ],
      },
    ],
    mastery: ['encore', 'Encore', 'Play two additional pulses'],

    bonus: (n) => '+' + n + ' shield per perfect tap',
    apply(p, n) {
      p.resonance += n;
    },
  },
];
const thresholds = [0, 80, 180, 300, 440, 600, 780, 980, 1200, 1440];
export function career(xp) {
  const total = Number.isSafeInteger(xp) ? Math.min(Math.max(0, xp), thresholds.at(-1)) : 0;
  const level = thresholds.filter((t) => total >= t).length;
  const base = thresholds[level - 1];
  return { level, total, points: total - base, needed: (thresholds[level] ?? base) - base };
}
export const skillLevels = [2, 5, 8];
export const masteryLevel = 10;
export function branchIndex(profile, index) {
  return profile?.paths?.[index] === 1 ? 1 : 0;
}
function unlock(pilot) {
  const skills = new Set();
  if (pilot.active) {
    pilot.job.branches[pilot.path].nodes.forEach(([key], i) => {
      if (pilot.level >= skillLevels[i]) skills.add(key);
    });
    if (pilot.level >= masteryLevel) skills.add(pilot.job.mastery[0]);
  }
  pilot.skills = skills;
}
export function startPilot(game, profile) {
  const level = career(profile?.xp).level;
  const job = (Number.isInteger(profile?.job) && jobs[profile.job]) || jobs[0];
  const active = game.mode !== 'Daily' && game.mode !== 'Autopilot';
  game.pilot = { level, job, active, earned: 0, path: branchIndex(profile, jobs.indexOf(job)) };
  unlock(game.pilot);
  game.special = null;
  game.p.special = 0;
  if (active) job.apply(game.p, level - 1);
}

const xpRewards = { salvage: 20, perfect: 2, robot: 10, cannon: 15 };
function gainXP(profile, event, game) {
  const xp = event === 'clear' ? (game.wave % 5 === 0 ? 60 : 30) : xpRewards[event];
  if (!xp) return;
  const before = career(profile.xp);
  const after = career(before.total + xp);
  profile.xp = after.total;
  const pilot = game.pilot;
  if (!pilot) return;
  pilot.earned += after.total - before.total;
  if (after.level > before.level) {
    if (pilot.active) pilot.job.apply(game.p, after.level - before.level);
    const previous = pilot.skills;
    pilot.level = after.level;
    unlock(pilot);
    const learned = [...pilot.job.branches[pilot.path].nodes, pilot.job.mastery].find(
      ([key]) => pilot.skills.has(key) && !previous.has(key)
    );
    if (learned) game.float(0.5, 0.665, learned[1] + ' unlocked', pilot.job.color);
    game.float(0.5, 0.71, 'PILOT LV ' + after.level, '#ffdb72');
    game.tone(660, 1320, 0.22, 0.55);
  }
}

export const newProfile = () => ({
  inventory: {},
  loadouts: {},
  xp: 0,
  job: 0,
  paths: [0, 0, 0],
  best: 0,
  waves: 0,
  wins: 0,
  perfects: 0,
  streak: 0,
  deepest: 0,
  awards: [],
  paint: 0,
  ship: 0,
  scores: [],
  songs: [],
  daily: [],
});

export function record(profile, event, game) {
  if (game.mode === 'Autopilot') return [];
  if (event === 'bossLoot') {
    const reward = awardLoot(profile, game.boss.id, game.pilot.job.id);
    if (reward.salvage) {
      const before = game.pilot.earned;
      gainXP(profile, 'salvage', game);
      reward.xp = game.pilot.earned - before;
    }
    game.rewards.push(reward);
    game.rewardTime = 3;
  }
  gainXP(profile, event, game);
  const earned = [];
  if (event === 'wave' && game.boss && (game.mode === 'Endless' || game.mode === 'Survival')) {
    profile.nextBoss = (game.bossOffset + game.wave / 5) % bosses.length;
  }
  function award(id) {
    if (profile.awards.includes(id)) return;
    profile.awards.push(id);
    earned.push(medals[id][0]);
  }
  profile.best = Math.max(profile.best, game.score);
  profile.deepest = Math.max(profile.deepest, game.wave);
  if (event === 'perfect') {
    profile.perfects++;
    profile.streak = Math.max(profile.streak, game.combo);
    if (game.combo >= 8) award(1);
  }
  if (game.mode === 'Survival' && game.wave >= 12) award(4);
  if (event === 'clear') {
    profile.waves++;
    const ship = ships.find((row) => row[1] === profile.waves);
    if (ship) earned.push(ship[0] + ' unlocked');
    award(0);
    if (!game.hitsTaken) award(2);
    if (game.wave % 5 === 0) award(3);
    if (game.wave % 10 === 0) {
      profile.wins++;
      award(5);
    }
    const paint = liveries.find((row) => row[2] === profile.waves);
    if (paint) earned.push(paint[0] + ' hull unlocked');
  }
  if (event === 'loss') {
    const result = { score: game.score, wave: game.wave, mode: game.mode, date: game.day };
    profile.scores = [...profile.scores, result].sort((a, b) => b.score - a.score).slice(0, 10);
    if (game.mode === 'Daily' || game.mode === 'Song Run') {
      const key = game.mode === 'Daily' ? 'daily' : 'songs';
      const name = key === 'daily' ? game.day : game.track;
      const best = profile[key].find((s) => s.name === name)?.score || 0;
      profile[key] = [
        { name, score: Math.max(best, game.score) },
        ...profile[key].filter((s) => s.name !== name),
      ].slice(0, 20);
    }
  }
  return earned;
}
