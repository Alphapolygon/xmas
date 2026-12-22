import { ships, today } from './routes.js';
import { weapons, weaponInfo } from './combat.js';
import { medals, liveries, jobs, career } from './progress.js';

export const $ = (id) => document.getElementById(id);
export function label(id, value) {
  const node = $(id);
  if (node && node.textContent !== value) node.textContent = value;
}

const logo = `<svg class="crest" viewBox="0 0 120 54" aria-hidden="true">
  <path fill="#2c7595" d="M1 22h28l13 11H15zm118 0H91L78 33h27z"/>
  <path fill="#62ffec" d="M60 2 89 44 60 33 31 44Z"/>
  <path fill="#081329" d="M60 14 72 33 60 28 48 33Z"/>
  <path fill="#ff5386" d="m60 37 6 3-6 13-6-13z"/>
</svg>`;
const eyebrow = (text) => '<small class="eyebrow">' + text + '</small>';
const back = '<button class="primary" id="back">Back</button>';
function select(id, name, options) {
  return `<label>${name}<select id="${id}">${options.map((o) => '<option>' + o + '</option>').join('')}</select></label>`;
}
const escapeText = (value) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const entry = (title, text) => `<div class="entry"><b>${title}</b><span>${text}</span></div>`;

function pilotMeter(profile) {
  const { level, points, needed } = career(profile.xp);
  return `<div class="pilot-meter">
   <div><b>Pilot Lv ${level}</b><small>${needed ? points + ' / ' + needed + ' XP' : 'MAX'}</small></div>
   <progress aria-label="Pilot experience" max="${needed || 1}" value="${needed ? points : 1}"></progress>
 </div>`;
}

export function panelContent(page, g, profile) {
  switch (page) {
    case 'menu':
    case 'paused': {
      const paused = page === 'paused';
      return (
        logo +
        eyebrow(paused ? 'Flight paused · W' + g.wave : 'Polar Circuit   /   Best ' + profile.best) +
        `<h1>XENO <i>BEAT</i></h1>
        <p>WASD, arrows or drag. Guns fire on the beat.<br>Line up with a capsule to upgrade in flight.</p>
        ${select('mode', 'New run', ['Endless', 'Daily', 'Song Run', 'Survival', 'Autopilot'])}
        <label>Ship<select id="ship">${ships.map(([name, waves], i) => '<option value="' + i + '" ' + (profile.waves < waves ? 'disabled' : '') + '>' + name + (profile.waves < waves ? ' · ' + waves + ' waves' : '') + '</option>').join('')}</select></label>
        <small id="trait"></small>
        <button class="primary" id="go">${paused ? 'Resume' : 'Launch  ›'}</button>
        <div class="row"><button id="songs">♫ Music</button><button id="settings">Settings</button></div>
        <div class="row"><button id="help">How to play</button><button id="profile">Pilot log · Lv ${career(profile.xp).level}</button></div>
        <button id="scores" class="sub">Leaderboard</button><br>
        ${
          paused
            ? '<button id="restart" class="sub">Restart run</button><button id="quit" class="sub">End run</button>'
            : '<small id="hint">Endless · Three lives</small>'
        }`
      );
    }
    case 'scores':
      return (
        eyebrow('Personal records · this browser') +
        '<h2>Leaderboard</h2>' +
        (profile.scores
          .map((s, i) =>
            entry(
              '#' + (i + 1) + ' · ' + s.score,
              escapeText(s.mode) + ' · W' + s.wave + ' · ' + escapeText(s.date)
            )
          )
          .join('') || '<p>Finish a manual run to place your score.</p>') +
        '<h3>Daily challenges</h3>' +
        entry('Today', today() + ' UTC') +
        profile.daily
          .slice(0, 7)
          .map((s) => entry(escapeText(s.name), s.score + ' pts'))
          .join('') +
        '<h3>Song records</h3>' +
        (profile.songs.map((s) => entry(escapeText(s.name), s.score + ' pts')).join('') ||
          '<p>Start a Song Run to set your first record.</p>') +
        back
      );
    case 'songs':
      return (
        eyebrow('Audio deck') +
        `<h2>Soundtrack</h2>
        <span id="title"></span>
        <button class="card" id="pick"><b>+ Load MP3s</b>Play one track or select a local playlist.</button>
        <div class="row"><button id="next">Next ▶</button><button id="resetSong">Default</button></div>
        <p id="songHelp">Files stay on your device. Guns fire automatically while the track is being analyzed.</p>` +
        back
      );
    case 'settings':
      return (
        eyebrow('Flight console') +
        '<h2>Settings</h2>' +
        '<label>Music<input id="vol" type="range" min="0" max="1" step=".01"></label>' +
        '<label>Effects<input id="fx" type="range" min="0" max=".4" step=".01"></label>' +
        '<label>Beat delay <output id="offsetValue"></output><input id="latency" type="range" min="-200" max="350" step="5"></label><small>Increase if the beat light appears before the sound.</small>' +
        select('quality', 'Lighting', ['auto', 'fast', 'balanced', 'ultra']) +
        select('renderer', 'Bloom', ['Auto', 'Canvas2D', 'WebGPU']) +
        '<label>Reduce motion and flashes<input id="reduced" type="checkbox"></label>' +
        '<label>High contrast<input id="contrast" type="checkbox"></label>' +
        '<label>Left-handed controls<input id="left" type="checkbox"></label>' +
        back
      );
    case 'help':
      return (
        eyebrow('Flight manual') +
        '<h2>How to play</h2>' +
        entry(
          'Steer',
          'WASD, arrows or drag anywhere to fly. Avoid collisions. Your tail gun fires automatically when enemies pass behind you.'
        ) +
        entry(
          'Space',
          'Tap Space or the beat meter in time. Every four perfect taps adds a score multiplier. Hold for faster fire without music.'
        ) +
        entry(
          'Defense',
          'Red beat marks show when enemies will fire. Every fourth perfect tap clears nearby shots. Adjust beat delay in Settings to match your speakers.'
        ) +
        entry(
          'Music',
          'Bass rings push enemy shots aside. Snare hits cue incoming fire. Rising energy charges FEVER and warns of a wider boss volley.'
        ) +
        entry(
          'Refits',
          'Steer into one of three lanes. The closest capsule applies if you miss. Each lasts for the run.'
        ) +
        entry(
          'Pickups',
          'Catch colored drops for rapid fire, extra shots, chain lightning, repairs, shields, freeze, immunity or a surprise. Gold crystals give points.'
        ) +
        entry(
          'FEVER',
          'Kills, grazes and timed taps charge 16 beats of automatic rapid fire and double points.'
        ) +
        entry(
          'Convoys',
          'Linked enemies snake down the arena. Destroy a middle segment and the tail turns into a second squad.'
        ) +
        entry(
          'Winter patrol',
          'Penguins leave a gap between shots. Elves fire crossing bolts. Peppermints fire a weaving shot. Snowmen follow a fast shot with a slow one. Bells cover a wide arc.'
        ) +
        entry(
          'Threats',
          'Break cyan shield generators. Orange bombs chain. Watch for rammers, vanishing fighters, pickup thieves and gold aces.'
        ) +
        entry(
          'Modes',
          'All modes continue until defeat or End run. Bosses arrive every fifth wave. Daily uses a UTC seed. Song Run cycles through ten sections of your track. Survival gives you one life.'
        ) +
        entry('Shift', 'Dash in your last direction. On-beat dashes recharge twice as fast.') +
        entry('E', 'Nova clears hostile shots. Tap the upper arena to aim. Time it for extra damage.') +
        entry('Esc', 'Pause or resume. Change weapons with 1–5 or the weapon button.') +
        weapons.map((w, i) => entry(i + 1 + ' · ' + w, weaponInfo[i])).join('') +
        entry(
          'Turrets',
          'Shoot the striped cannons on roofs and bridges for 200 points. Dodge the amber targeting line. Fly over them safely or use Nova.'
        ) +
        entry(
          'Toy factory',
          'Robots spring from the presses. Dodge their paired bolts and dive. Shoot them for 250 points and 10 XP.'
        ) +
        entry(
          'Fortress',
          'Shoot the brass cannons on the gate towers to stop their fire and black out their searchlights. Each awards 400 points and 15 XP.'
        ) +
        entry(
          'Pilot jobs',
          'Choose Guardian, Ranger or Bard in Pilot log. Each level adds shield, damage or shield recovery on perfect taps. Earn 30 XP per wave, 60 for boss waves and 2 per perfect tap.'
        ) +
        entry(
          'Christmas express',
          'On the frozen railway, each train carries two guns. Follow the moving cars and shoot the striped cannons for 200 points each. A wrecked gun stays on the train.'
        ) +
        entry(
          'Toy tanks',
          'Red and green tanks drive across the bridges. Destroy them for 300 points. Dodge their amber aim lines.'
        ) +
        entry(
          'Bosses',
          'Destroy both escorts in green shields to expose the boss. Dashed lines preview its attack. Endless and Survival continue the rotation across runs.'
        ) +
        back
      );
    case 'profile': {
      const options = liveries.map(
        ([name, , waves], i) =>
          `<option value="${i}" ${profile.waves < waves ? 'disabled' : ''}>${name}${waves ? ' · ' + waves + ' waves' : ''}</option>`
      );
      return (
        eyebrow('Career · manual runs only') +
        '<h2>Pilot log</h2>' +
        pilotMeter(profile) +
        select(
          'job',
          'Next launch',
          jobs.map((j) => j.name)
        ) +
        '<b id="bonus"></b><small id="growth"></small>' +
        '<p>Switch jobs freely between runs. Daily earns XP with bonuses off. Autopilot is practice.</p>' +
        entry('Best', profile.best + ' points · Wave ' + profile.deepest) +
        entry('Cleared', profile.waves + ' waves · ' + profile.wins + ' ten-wave clears') +
        entry('Perfect', profile.perfects + ' taps · Best streak ' + profile.streak) +
        '<label>Hull paint<select id="paint">' +
        options.join('') +
        '</select></label>' +
        medals
          .map(([name, info], i) => entry((profile.awards.includes(i) ? '✓ ' : '○ ') + name, info))
          .join('') +
        back
      );
    }
    default:
      return (
        logo +
        eyebrow('Wave ' + g.wave + ' · ' + g.mode) +
        '<h2>' +
        'Signal lost' +
        '</h2><p>' +
        g.score +
        ' points</p>' +
        (g.mode === 'Autopilot'
          ? ''
          : '<b>+' + g.pilot.earned + ' XP this run</b>' + pilotMeter(profile)) +
        '<p id="toast"></p>' +
        '<button class="primary" id="retry">Replay</button><button id="home">Menu</button>'
      );
  }
}

export function hud(g, audio, award) {
  const { p } = g,
    r = audio.rhythm;
  label('wave', 'Wave ' + g.wave);
  label('score', String(g.score).padStart(6, '0'));
  label('lives', '♥' + p.lives + ' ' + p.hull);
  label('armor', '◇ ' + Math.ceil(p.shield));
  $('hull').value = p.hull;
  $('shield').max = p.max;
  $('shield').value = p.shield;
  const boss = g.invaders.find((o) => o.kind === 4);
  $('boss').hidden = !boss;
  if (boss) {
    label(
      'phase',
      boss.burst || g.bossCharge
        ? 'Surge · dodge'
        : [g.boss.name, 'Shielded', 'Exposed', 'Overdrive'][g.phase]
    );
    $('health').max = boss.maxHp;
    $('health').value = boss.hp;
  }
  label('cycle', g.weapon);
  label(
    'notice',
    g.refit
      ? g.trains.length
        ? 'SERPENT CONVOY  ·  STEER TO CHOOSE'
        : 'W' + g.wave + '  ·  STEER TO CHOOSE'
      : award || (g.noticeTime > 0 ? g.notice : boss ? g.boss.name + ' · ' + g.boss.hint : '')
  );
  label(
    'buffs',
    Object.entries(g.buffs)
      .map(([name, t]) => name + ' ' + Math.ceil(t))
      .join('  ·  ')
  );
  $('fever').classList.toggle('hot', !!g.fever);
  $('fever').style.setProperty('--energy', (g.fever ? g.fever / 16 : g.meter / 100) * 100 + '%');
  label('fever', g.fever ? 'FEVER ×2  /  ' + g.fever + ' BEATS' : 'FEVER  ' + Math.floor(g.meter) + '%');
  label('track', audio.label);
  for (const key of ['dash', 'nova']) {
    const button = $(key);
    button.disabled = p[key] > 0;
    label(key, key.toUpperCase() + (p[key] ? ' ' + Math.ceil(p[key]) : ''));
    button.style.setProperty(
      '--charge',
      (1 - p[key] / (key === 'dash' ? p.dashDuration || 2.4 : 9 / (1 + p.boost * 0.25))) * 100 + '%'
    );
  }
  label('multiplier', '×' + g.multiplier + ' · ' + g.combo);
  label('timing', r.fallback ? 'AUTO FIRE' : g.perfectTime > 0 ? 'PERFECT' : 'TAP ON BEAT');
  $('ticks').style.setProperty('--phase', r.phase * 100 + '%');
  const targets = g.targets;
  for (let i = 0; i < 4; i++) {
    const tick = $('ticks').children[i];
    const next = i === r.count % 4;
    const active = r.count && i === (r.count - 1) % 4;
    const attack =
      !r.fallback &&
      targets.some(
        (o) =>
          o.warn > 0 &&
          o.cue?.grid === r.beats &&
          o.cue.index % 4 === i &&
          o.cue.index >= r.cursor &&
          o.cue.index < r.cursor + 4
      );
    tick.className = (active ? 'on' : next ? 'next' : '') + (attack ? ' incoming' : '');
  }
}
