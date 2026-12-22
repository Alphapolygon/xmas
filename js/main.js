import { ships, today } from './routes.js';
import { Soundtrack } from './audio.js';
import { weapons, clamp } from './combat.js';
import { Game } from './game.js';
import { newProfile, record, liveries } from './progress.js';
import { PERFECT } from './rhythm.js';
import { createRenderer } from './renderer.js';
import { $, label, hud, panelContent } from './ui.js';

const settings = {
  music: 0.67,
  latency: 0,
  effects: 0.12,
  quality: 'auto',
  renderer: 'Auto',
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  contrast: false,
  left: false,
};
const profile = newProfile();
try {
  const saved = JSON.parse(localStorage.getItem('polarPilot') || '{}');
  Object.assign(settings, saved.settings);
  Object.assign(profile, saved.profile);
  profile.best = Math.max(profile.best, Number(localStorage.polarBest) || 0);
} catch {
  /* Storage is optional. */
}
if (!liveries[profile.paint] || liveries[profile.paint][2] > profile.waves) profile.paint = 0;
if (!ships[profile.ship] || ships[profile.ship][1] > profile.waves) profile.ship = 0;
function save() {
  try {
    localStorage.setItem('polarPilot', JSON.stringify({ settings, profile }));
  } catch {
    /* Keep playing when storage is disabled. */
  }
}

const canvas = $('viewport');
const draw = createRenderer(canvas, $('gpu'));
const keys = new Set();
const input = { drag: null, dir: 0 };
let pendingSave,
  dirty = true,
  award = '',
  awardTime = 0,
  page = 'menu',
  mode = 'Endless';
const audio = new Soundtrack(settings, (text) => game.message(text));
const game = new Game({
  tone: (...args) => audio.tone(...args),
  progress(event, g) {
    const earned = record(profile, event, g);
    if (earned.length) {
      award = earned.join(' · ');
      awardTime = 3;
    }
    // Do not block a wave change with two synchronous storage writes.
    if (event === 'clear' || event === 'wave') {
      if (!pendingSave)
        pendingSave = setTimeout(() => {
          pendingSave = null;
          save();
        }, 250);
    } else if (event !== 'perfect' || earned.length) save();
  },
});
function applySettings() {
  $('arena').classList.toggle('contrast', settings.contrast);
  $('arena').classList.toggle('left', settings.left);
  audio.media.volume = settings.music;
  dirty = true;
}

function resume() {
  page = game.screen = 'play';
  $('console').hidden = false;
  $('veil').hidden = true;
  document.activeElement?.blur();
  audio.play();
  dirty = true;
}

function start() {
  awardTime = 0;
  award = '';
  if (mode === 'Daily' && audio.files.length) audio.select([]);
  if (mode === 'Song Run' && audio.rhythm.beats.length < 8) {
    panel('songs');
    label('songHelp', 'Song Run needs at least eight beats. Wait for analysis or choose another track.');
    return;
  }
  audio.repeatOne = mode === 'Song Run';
  game.start(mode, { ship: profile.ship, beats: audio.rhythm.beats, track: audio.name });
  audio.rewind();
  resume();
}

function back() {
  panel(game.screen === 'paused' ? 'paused' : 'menu');
}
function bind(id, action) {
  if ($(id)) $(id).onclick = action;
}
function panel(name) {
  if (game.screen === 'play') game.screen = 'paused';
  if (name === 'menu') game.screen = 'menu';
  page = name;
  audio.pause();
  keys.clear();
  input.drag = null;
  $('console').hidden = true;
  $('veil').hidden = false;
  $('veil').scrollTop = 0;
  $('panel').innerHTML = panelContent(name, game, profile);
  dirty = true;
  save();

  if ($('mode')) {
    const select = $('mode');
    select.value = mode;
    const ship = $('ship');
    ship.onchange = () => {
      profile.ship = Number(ship.value);
      label('trait', ships[profile.ship][2]);
      save();
    };
    select.onchange = () => {
      mode = select.value;
      ship.disabled = mode === 'Daily';
      ship.value = ship.disabled ? 0 : profile.ship;
      label('trait', ship.disabled ? 'Daily · Comet + Polar Circuit' : ships[profile.ship][2]);
      label(
        'hint',
        {
          Endless: 'Endless · Three lives · Escalating waves',
          Daily: today() + ' UTC · Seeded challenge',
          'Song Run': 'Endless · ' + audio.name,
          Survival: 'Survival · One life',
          Autopilot: 'Autopilot · Practice without rewards',
        }[mode]
      );
    };
    select.onchange();
  }
  bind('go', name === 'paused' ? resume : start);
  bind('restart', start);
  bind('retry', () => {
    mode = game.mode;
    start();
  });
  bind('home', () => panel('menu'));
  for (const id of ['help', 'settings', 'profile', 'songs', 'scores']) bind(id, () => panel(id));
  bind('back', back);
  bind('pick', () => $('files').click());
  bind('next', () => audio.next());
  bind('resetSong', () => audio.select([]));
  label('title', audio.label);
  label('toast', awardTime > 0 ? award : '');
  if ($('paint')) {
    $('paint').value = profile.paint;
    $('paint').onchange = (e) => {
      profile.paint = Number(e.target.value);
      dirty = true;
      save();
    };
  }
  if (name === 'settings') {
    for (const key of Object.keys(settings)) {
      const field = $({ music: 'vol', effects: 'fx' }[key] || key);
      if (!field) continue;
      const prop = field.type === 'checkbox' ? 'checked' : 'value';
      field[prop] = settings[key];
      label('offsetValue', settings.latency + ' ms');
      field.oninput = () => {
        settings[key] = field.type === 'range' ? Number(field.value) : field[prop];
        label('offsetValue', settings.latency + ' ms');
        applySettings();
        save();
      };
    }
  }
  if (name === 'songs' && game.screen === 'paused' && ['Daily', 'Song Run'].includes(game.mode)) {
    for (const id of ['next', 'pick', 'resetSong']) $(id).disabled = true;
    label('songHelp', 'Music is fixed during this run. Return to the menu to change it.');
  }
  bind('quit', () => {
    game.finish();
    panel('menu');
  });
}

$('files').onchange = (e) => {
  const files = Array.from(e.target.files);
  e.target.value = '';
  if (files.length) audio.select(files);
};
const songTime = () => audio.media.currentTime - settings.latency / 1000;
const timing = () => audio.rhythm.judge(songTime());
const perfect = () => timing().distance <= PERFECT;
bind('pause', () => panel('paused'));
bind('music', () => panel('songs'));
bind('cycle', () => (game.weapon = weapons[(weapons.indexOf(game.weapon) + 1) % weapons.length]));
bind('dash', () => game.dash(perfect()));
bind('nova', () => game.nova(undefined, undefined, perfect()));
$('beat').onpointerdown = (e) => {
  e.preventDefault();
  game.tap(timing());
};
bind('beat', (e) => {
  if (!e.detail) game.tap(timing());
});

window.onkeydown = (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (page === 'play') panel('paused');
    else if (page === 'paused') resume();
    else if ($('back')) back();
    return;
  }
  if (page !== 'play') return;
  if (e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Space') game.tap(timing());
  if (e.key === 'Shift') game.dash(perfect());
  if (e.code === 'KeyE') game.nova(undefined, undefined, perfect());
  if (weapons[+e.key - 1]) game.weapon = weapons[+e.key - 1];
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  if (page === 'play') panel('paused');
};
document.onvisibilitychange = () => {
  if (document.hidden) window.onblur();
};
window.addEventListener('pagehide', save);
window.onresize = () => (dirty = true);

function position(e) {
  const box = canvas.getBoundingClientRect();
  return {
    x: clamp((e.clientX - box.left) / box.width, 0, 1),
    y: clamp((e.clientY - box.top) / box.height, 0, 1),
  };
}
canvas.onpointerdown = (e) => {
  const { x, y } = position(e);
  if (y < 0.66) return game.nova(x, y, perfect());
  canvas.setPointerCapture(e.pointerId);
  input.drag = x;
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) input.drag = position(e).x;
};
canvas.onlostpointercapture = () => (input.drag = null);

const dt = 1 / 120;
let previous = performance.now(),
  acc = 0,
  frames = 0,
  seconds = 0;
function loop(now) {
  const raw = (now - previous) / 1000;
  previous = now;
  const playing = page === 'play';
  if (playing) {
    acc += Math.min(raw, 0.15);
    input.dir =
      Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const time = songTime();
    while (acc >= dt && game.screen === 'play') {
      const r = audio.rhythm;
      const pulse = r.update(dt, time, keys.has('Space'));
      game.step(dt, input, pulse ? r.count : 0, r);
      awardTime -= dt;
      acc -= dt;
    }
    if (game.screen !== 'play') panel(game.screen);
  } else acc = 0;
  if (playing || dirty) {
    const quality = draw(game, settings, liveries[profile.paint][1], raw);
    if (playing) {
      hud(game, audio, awardTime > 0 ? award : '');
      frames++;
      seconds += raw;
      if (seconds >= 0.6) {
        label('stats', ($('gpu').hidden ? '2D ' : 'GPU ') + Math.round(frames / seconds));
        $('stats').title = quality + ' · frames per second';
        frames = seconds = 0;
      }
    }
    dirty = false;
  }
  if (page === 'songs') label('title', audio.label);
  requestAnimationFrame(loop);
}

applySettings();
panel('menu');
requestAnimationFrame(loop);
