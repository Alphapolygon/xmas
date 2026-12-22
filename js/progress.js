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

export const newProfile = () => ({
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
