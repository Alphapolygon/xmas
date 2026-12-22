import { ships, today } from './routes.js';
import { Soundtrack } from './audio.js';
import { toggleItem, rankOf, arsenal, equipped } from './loot.js';
import { clamp } from './combat.js';
import { Game } from './game.js';
import { newProfile, record, liveries, jobs, career } from './progress.js';
import { PERFECT } from './rhythm.js';
import { jobSprite } from './aircraft.js';
import { createRenderer } from './renderer.js';
import { $, label, hud, panelContent, skillTree, hangarContent } from './ui.js';

const settings = {
  music: 0.67,
  latency: 0,
  effects: 0.12,
  quality: 'auto',
  renderer: 'Auto',
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  contrast: false,
  left: false,
  autoSpecial: true,
  autoNova: true,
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
if (!Number.isInteger(profile.job) || !jobs[profile.job]) profile.job = 0;
// Rebuild saved slots from known, owned items (also upgrades older saves).
profile.inventory = Object.fromEntries(
  arsenal.filter((item) => rankOf(profile, item)).map((item) => [item.id, rankOf(profile, item)])
);
profile.loadouts = Object.fromEntries(
  jobs.map(({ id }) => [
    id,
    {
      weapon: equipped(profile, id, 'weapon')?.id,
      gear: equipped(profile, id, 'gear')?.id,
    },
  ])
);
profile.paths = jobs.map((_, i) => (profile.paths?.[i] === 1 ? 1 : 0));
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
const input = { drag: null, dragY: null, dir: 0, vertical: 0 };
let pointer = null;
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
    if (['clear', 'wave', 'robot', 'cannon', 'perfect'].includes(event)) {
      if (!pendingSave)
        pendingSave = setTimeout(() => {
          pendingSave = null;
          save();
        }, 250);
    } else save();
  },
});
function applySettings() {
  game.autoSpecial = settings.autoSpecial;
  game.autoNova = settings.autoNova;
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
  game.start(mode, {
    bossOffset: profile.nextBoss ?? (profile.awards.includes(3) ? 2 : 0),
    ship: profile.ship,
    profile,
    beats: audio.rhythm.beats,
    track: audio.name,
  });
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
  endDrag();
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
      const job = jobs[profile.job];
      const power = job.name + (settings.autoSpecial ? ' · Auto ' : ' · Q ') + job.attack;
      label(
        'hint',
        {
          Endless: power + ' · Three lives',
          Daily: today() + ' UTC · Seeded challenge',
          'Song Run': power + ' · ' + audio.name,
          Survival: power + ' · One life',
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
  for (const id of ['help', 'settings', 'profile', 'songs', 'scores', 'hangar'])
    bind(id, () => panel(id));
  bind('back', back);
  bind('done', back);
  bind('pick', () => $('files').click());
  bind('next', () => audio.next());
  bind('resetSong', () => audio.select([]));
  label('title', audio.label);
  label('toast', awardTime > 0 ? award : '');
  function preview() {
    const job = jobs[profile.job];
    const hull = jobSprite(job.id, liveries[profile.paint][1]);
    const c = $('shipView').getContext('2d');
    c.clearRect(0, 0, 88, 88);
    c.imageSmoothingEnabled = false;
    const width = job.id === 'guardian' ? 84 : job.id === 'bard' ? 76 : 66;
    const height = job.id === 'ranger' ? 80 : 68;
    c.drawImage(hull, 44 - width / 2, 44 - height / 2, width, height);
  }
  if (name === 'hangar') {
    const field = $('loadoutJob');
    const rack = $('rack');
    let slot =
      arsenal.find((item) => item.id === profile.latestLoot && rankOf(profile, item))?.slot ?? 'weapon';
    field.selectedIndex = profile.job;
    const refresh = () => {
      rack.innerHTML = hangarContent(profile, slot);
      preview();
    };
    field.onchange = () => {
      profile.job = field.selectedIndex;
      refresh();
      save();
    };
    rack.onclick = (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const { slot: key, item } = button.dataset;
      if (key) slot = key;
      else if (toggleItem(profile, jobs[profile.job].id, item)) save();
      refresh();
      rack
        .querySelector(key ? '[data-slot="' + key + '"]' : '[data-item="' + item + '"]')
        .focus({ preventScroll: true });
    };
    refresh();
  }
  if ($('job')) {
    const field = $('job');
    field.selectedIndex = profile.job;
    const describe = () => {
      const job = jobs[profile.job];
      const tree = $('tree');
      tree.style.setProperty('--job', job.color);
      tree.innerHTML = skillTree(profile);
      preview();
      const { level, points, needed } = career(profile.xp);
      const rank = level - 1;
      label('bonus', rank ? job.bonus(rank) : 'At level 2 · ' + job.bonus(1));
      label(
        'growth',
        !needed
          ? 'Level cap reached'
          : rank
            ? 'Next level · ' + job.bonus(rank + 1)
            : 'Earn ' + (needed - points) + ' XP to unlock the first bonus.'
      );
    };
    describe();
    $('tree').onclick = (e) => {
      const node = e.target.closest('button[data-branch]');
      if (!node) return;
      const branch = Number(node.dataset.branch);
      profile.paths[profile.job] = branch;
      describe();
      $('tree')
        .querySelector('[data-branch="' + branch + '"]')
        .focus({ preventScroll: true });
      save();
    };
    field.onchange = () => {
      profile.job = field.selectedIndex;
      describe();
      save();
    };
  }
  if ($('paint')) {
    $('paint').value = profile.paint;
    $('paint').onchange = (e) => {
      profile.paint = Number(e.target.value);
      preview();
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
bind('cycle', () => {
  const weapons = game.weapons;
  game.weapon = weapons[(weapons.indexOf(game.weapon) + 1) % weapons.length];
});
function dash() {
  const { x, y } = game.p;
  game.dash(perfect());
  if (pointer) {
    pointer.startX += game.p.x - x;
    pointer.startY += game.p.y - y;
    if (input.drag != null) {
      input.drag += game.p.x - x;
      input.dragY += game.p.y - y;
    }
  }
}
bind('dash', dash);
bind('special', () => game.useSpecial(perfect()));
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
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Space') game.tap(timing());
  if (e.key === 'Shift') dash();
  if (e.code === 'KeyQ') game.useSpecial(perfect());
  if (e.code === 'KeyE') game.nova(undefined, undefined, perfect());
  if (game.weapons[+e.key - 1]) game.weapon = game.weapons[+e.key - 1];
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
// Relative dragging keeps the ship clear of the player's thumb. A short
// upper-field tap aims Nova only after we know it wasn't a steering gesture.
function endDrag(e) {
  if (e && e.pointerId !== pointer?.id) return;
  pointer = null;
  input.drag = input.dragY = null;
}
canvas.onpointerdown = (e) => {
  if (page !== 'play' || pointer) return;
  pointer = { id: e.pointerId, ...position(e), startX: game.p.x, startY: game.p.y };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (e.pointerId !== pointer?.id) return;
  const { x, y } = position(e);
  const dx = x - pointer.x,
    dy = y - pointer.y;
  if (input.drag === null && Math.hypot(dx, (dy * 16) / 9) < 0.016) return;
  input.drag = clamp(pointer.startX + dx * 1.25, 0, 1);
  input.dragY = clamp(pointer.startY + dy * 1.25, 0, 1);
};
canvas.onpointerup = (e) => {
  if (e.pointerId !== pointer?.id) return;
  if (input.drag === null && pointer.y < 0.66) game.nova(pointer.x, pointer.y, perfect());
  endDrag(e);
};
canvas.onpointercancel = canvas.onlostpointercapture = endDrag;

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
    input.vertical =
      Number(keys.has('KeyS') || keys.has('ArrowDown')) -
      Number(keys.has('KeyW') || keys.has('ArrowUp'));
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
