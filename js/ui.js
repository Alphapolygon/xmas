import { weapons, weaponInfo } from './combat.js';
import { medals, liveries } from './progress.js';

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
const entry = (title, text) => `<div class="entry"><b>${title}</b><span>${text}</span></div>`;

export function panelContent(page, g, profile) {
  switch (page) {
    case 'menu':
    case 'paused': {
      const paused = page === 'paused';
      return (
        logo +
        eyebrow(paused ? 'Flight paused · W' + g.wave : 'Polar Circuit   /   Best ' + profile.best) +
        `<h1>XENO <i>BEAT</i></h1>
        <p>Steer through the fleet. Guns fire on the beat.<br>Tap Space or the beat meter for bonus Pulse shots.</p>
        ${select('mode', 'New run', ['Arcade', 'Survival', 'Autopilot'])}
        <button class="primary" id="go">${paused ? 'Resume' : 'Launch  ›'}</button>
        <div class="row"><button id="songs">♫ Music</button><button id="settings">Settings</button></div>
        <div class="row"><button id="help">How to play</button><button id="profile">Pilot log</button></div>
        ${
          paused
            ? '<button id="restart" class="sub">Restart run</button>'
            : '<small id="hint">Arcade · 10 waves</small>'
        }`
      );
    }
    case 'songs':
      return (
        eyebrow('Audio deck') +
        `<h2>Soundtrack</h2>
        <span id="title"></span>
        <button class="card" id="pick"><b>+ Load MP3s</b>Play one track or select a local playlist.</button>
        <div class="row"><button id="next">Next ▶</button><button id="resetSong">Default</button></div>
        <p>Files stay on your device. Guns fire automatically while the track is being analyzed.</p>` +
        back
      );
    case 'settings':
      return (
        eyebrow('Flight console') +
        '<h2>Settings</h2>' +
        '<label>Music<input id="vol" type="range" min="0" max="1" step=".01"></label>' +
        '<label>Effects<input id="fx" type="range" min="0" max=".4" step=".01"></label>' +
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
        entry('Steer', 'A / D, arrows or drag in the lower third.') +
        entry(
          'Space',
          'Tap Space or the beat meter in time. Every four perfect taps adds a score multiplier. Hold for faster fire without music.'
        ) +
        entry('Shift', 'Dash in your last direction. On-beat dashes recharge twice as fast.') +
        entry('E', 'Nova clears hostile shots. Tap the upper arena to aim. Time it for extra damage.') +
        entry('Esc', 'Pause or resume. Change weapons with 1–5 or the weapon button.') +
        weapons.map((w, i) => entry(i + 1 + ' · ' + w, weaponInfo[i])).join('') +
        entry('Santa', 'Break both green nodes, then hit the boss. Dodge the spread.') +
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
        entry('Best', profile.best + ' points · Wave ' + profile.deepest) +
        entry('Cleared', profile.waves + ' waves · ' + profile.wins + ' wins') +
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
    case 'upgrade':
      return (
        eyebrow('Wave ' + g.wave + ' cleared') +
        '<h2>Choose a refit</h2>' +
        g.options
          .map(([name, info], i) => `<button id="u${i}" class="card"><b>${name}</b>${info}</button>`)
          .join('') +
        '<p id="toast"></p>'
      );
    default:
      return (
        logo +
        eyebrow('Wave ' + g.wave + ' · ' + g.mode) +
        '<h2>' +
        (page === 'won' ? 'Grid saved' : 'Signal lost') +
        '</h2><p>' +
        g.score +
        ' points</p><p id="toast"></p>' +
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
    label('phase', ['Santa Prime', 'Shielded', 'Exposed', 'Overdrive'][g.phase]);
    $('health').max = boss.maxHp;
    $('health').value = boss.hp;
  }
  label('cycle', g.weapon);
  label('notice', award || (g.noticeTime > 0 ? g.notice : ''));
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
  for (let i = 0; i < 4; i++) {
    const tick = $('ticks').children[i];
    const next = i === r.count % 4;
    const active = r.count && i === (r.count - 1) % 4;
    tick.className = active ? 'on' : next ? 'next' : '';
  }
}
