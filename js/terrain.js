import { seeded } from './routes.js';
import { clamp } from './combat.js';

// Light travels from the upper left. Each strip wraps vertically, including
// the cliff faces that project beyond the bottom of the height map.
const W = 288,
  H = 640;
const themes = [
  // deep water, shallows, surf, rock shadow, stone, sunlit peaks
  [0x061536, 0x087b99, 0x69ffef, 0x101b42, 0x4165a0, 0xc0fbff],
  [0x120e36, 0x4749a5, 0xbda2ff, 0x201438, 0x894673, 0xffc991],
  [0x081a32, 0x087765, 0xb1ffc6, 0x101e37, 0x316a69, 0xbeca75],
  [0x09152d, 0x2560a7, 0xa7faff, 0x142344, 0x627bb7, 0xfffaff],
  [0x230f2e, 0xc03f2c, 0xffdc5d, 0x160e25, 0x613451, 0xf59356],
];
const hasPort = (stage) => [2, 6, 7, 9, 10].includes(stage);
const route = [0, 2, 1, 3, 4, 3, 1, 2, 0, 4];
function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
function noise(rng, scale) {
  const cols = Math.ceil(W / scale) + 1,
    rows = H / scale;
  const grid = Float32Array.from({ length: cols * rows }, () => rng() * 2 - 1);
  return (x, y) => {
    x /= scale;
    y /= scale;
    const i = Math.floor(x),
      j = Math.floor(y),
      u = ease(x - i);
    const a = j * cols + i,
      b = ((j + 1) % rows) * cols + i;
    return mix(mix(grid[a], grid[a + 1], u), mix(grid[b], grid[b + 1], u), ease(y - j));
  };
}

// Bake the relief once. Recoloring it for a new sector only needs a lookup.
function relief() {
  const rng = seeded('glacier');
  const [a, b, c, d, e, f] = [128, 64, 32, 16, 8, 4].map((s) => noise(rng, s));
  const heights = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const bend = 29 * Math.sin((y * Math.PI) / 160) + 16 * Math.cos((y * Math.PI) / 64);
    for (let x = 0; x < W; x++) {
      const bank = Math.abs(x - W / 2 + bend) / 115;
      heights[y * W + x] =
        bank -
        0.69 +
        0.44 * a(x, y) +
        0.36 * b(x, y) +
        0.24 * c(x, y) +
        0.115 * d(x, y) +
        0.065 * e(x, y) +
        0.038 * f(x, y) +
        0.024 * rng();
    }
  }
  const far = new Uint8Array(W * H),
    near = new Uint8Array(W * H);
  const height = (z) => Math.max(0, Math.floor(z * 7) * 2 + z * 13 + 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        z = heights[i];
      const dx = heights[i + (x < W - 1 ? 1 : 0)] - heights[i - (x ? 1 : 0)];
      const dy = heights[(i + W) % near.length] - heights[(i - W + near.length) % near.length];
      const light = clamp(7 * dx + 12 * dy, -0.5, 0.5);
      const ridge = Math.abs(c(x, y) + d(x, y) * 0.32 + e(x, y) * 0.14);
      far[i] = clamp(13 + ridge * 17 + 10 * b(x, y) + light * 16 + rng() * 4, 1, 51);
      if (z < -0.24) continue;
      if (z < 0) {
        near[i] = clamp(64 + z * 111 + rng() * 9, 1, 87);
        if (z > -0.047) near[i] = rng() > 0.24 ? 93 : 120;
        continue;
      }
      const elevation = Math.floor(height(z));
      const top = (i - elevation * W + near.length) % near.length;
      const shade = clamp(0.24 + light + z * 0.43 + (0.2 - ridge) * 0.23, 0, 1);
      near[top] = 129 + Math.floor(shade * 126);
      // Fill exposed vertical rock between projected rows with striated basalt.
      const next = heights[(i + W) % near.length];
      const wall = next < 0 ? elevation : elevation - Math.floor(height(next));
      for (let k = 1; k <= wall; k++)
        near[(top + k * W) % near.length] = 132 + clamp(15 + dx * 380 + f(x, y) * 9 - k * 3, 0, 35);
    }
  }
  return [far, near];
}
function tint(map, palette, coast) {
  const layer = surface(W, H),
    c = layer.getContext('2d');
  const pixels = c.createImageData(W, H);
  const colors = new Uint8ClampedArray(256 * 4);
  for (let i = 1; i < 256; i++) {
    const t = i < 128 ? i / 64 : 3 + (i - 128) / 64,
      n = Math.floor(t);
    for (let k = 0; k < 3; k++) {
      const rgb = (color) => (color >> ((2 - k) * 8)) & 255;
      colors[4 * i + k] = mix(rgb(palette[n]), rgb(palette[n + 1]), t - n);
    }
    colors[4 * i + 3] = coast ? clamp((i - 39) * 6, 0, 255) : 255;
  }
  const table = new Uint32Array(colors.buffer),
    out = new Uint32Array(pixels.data.buffer);
  for (let i = 0; i < map.length; i++) out[i] = table[map[i]];
  c.putImageData(pixels, 0, 0);
  return layer;
}

function causeway() {
  const tile = surface(600, 152),
    c = tile.getContext('2d');
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  rect(0, 73, 600, 63, '#07102482');
  rect(0, 31, 600, 61, '#08132a');
  for (let i = 0; i < 600; i += 24) {
    rect(i, 39, 22, 47, '#1b2a46');
    rect(i, 73, 19, 3, '#365071');
    rect(i + 2, 79, 6, 2, '#ffb96a');
    rect(i, 26, 23, 39, '#4e6786');
    rect(i, 27, 23, 3, '#9cc0cb');
    rect(i, 58, 23, 4, '#293551');
  }
  rect(0, 33, 600, 22, '#1d334a');
  for (let i = 0; i < 600; i += 20) rect(i, 43, 11, 2, '#667d87');
  for (const x of [132, 460]) {
    rect(x + 15, 31, 32, 115, '#04112788');
    rect(x - 12, 9, 38, 95, '#0e2037');
    rect(x - 10, 0, 33, 88, '#51708b');
    rect(x - 7, 1, 7, 85, '#85a5ae');
    rect(x + 3, 4, 16, 80, '#192a42');
    for (let i = 0; i < 7; i++) rect(x + 5, i * 11 + 7, 12, 6, i % 2 ? '#45647b' : '#cb9257');
  }
  return tile;
}

function platform() {
  const tile = surface(224, 326),
    g = tile.getContext('2d'),
    rng = seeded('station');
  const box = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  function plate(x, y, w, h, cut, depth, top) {
    function face(d, color) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x + cut, y + d);
      g.lineTo(x + w - cut, y + d);
      g.lineTo(x + w, y + cut + d);
      g.lineTo(x + w, y + h - cut + d);
      g.lineTo(x + w - cut, y + h + d);
      g.lineTo(x + cut, y + h + d);
      g.lineTo(x, y + h - cut + d);
      g.lineTo(x, y + cut + d);
      g.fill();
    }
    face(depth + 4, '#050e20');
    for (let d = depth; d > 0; d--) face(d, d % 8 < 3 ? '#1f3751' : '#0e203c');
    face(0, '#83adc5');
    face(2, top);
    box(x + cut, y + h - 1, w - cut * 2, 3, '#121b33');
  }
  // Landing arm, paired conduits and an octagonal heat exchanger.
  plate(-30, 109, 202, 59, 12, 16, '#293b5c');
  for (let i = 0; i < 2; i++) {
    const y = 117 + i * 21;
    box(65, y, 98, 17, '#0b172b');
    box(65, y + 2, 98, 10, '#46688b');
    box(65, y + 3, 98, 3, '#9cc1c6');
    for (let j = 77; j < 160; j += 21) box(j, y, 6, 15, '#2c405b');
  }
  plate(-18, 10, 109, 260, 18, 23, '#354e6b');
  for (let i = 0; i < 8; i++) {
    const y = 24 + i * 29;
    plate(10, y, 65, 21, 4, 3, i % 2 ? '#435977' : '#2a4160');
    for (let k = 0; k < 5; k++) box(17 + k * 5, y + 5, 3, 11, '#17243c');
    box(50, y + 6, 15, 4, i % 3 ? '#93aeb9' : '#ffb152');
  }
  plate(93, 78, 111, 118, 30, 30, '#4e6a84');
  for (let i = 0; i < 6; i++) box(125 + i * 8, 204, 5, 4, i % 3 ? '#ffc270' : '#78e6ea');
  for (let i = 0; i < 18; i++) {
    const x = 98 + rng() * 92,
      y = 101 + rng() * 72;
    box(x, y, 5, 3, '#122e49');
  }
  g.translate(148, 136);
  function disc(r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }
  disc(51, '#192840');
  disc(48, '#a5cbda');
  disc(45, '#304964');
  disc(38, '#0a1a34');
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    box(-3, -45, 6, 5, i % 3 ? '#567b93' : '#ffb059');
    g.fillStyle = '#445c76';
    g.beginPath();
    g.moveTo(0, -36);
    g.lineTo(7, -35);
    g.lineTo(-4, -10);
    g.fill();
  }
  disc(16, '#0a172a');
  disc(12, '#7197ae');
  disc(8, '#283b59');
  disc(4, '#63edfa');
  return tile;
}

// The towers lean away from the flight corridor so both banks show
// their illuminated inner walls. Their roofs pass faster than the cliffs.
function harbor() {
  const tile = surface(W, H),
    c = tile.getContext('2d'),
    rng = seeded('night port');
  const box = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function tower(x, y, w, h, rise) {
    const shift = Math.round(rise * 0.36);
    box(x + shift, y + rise + 10, w + shift, h, '#03092091');
    for (let i = rise; i > 0; i--) {
      const offset = Math.round(i * 0.36);
      box(x + offset, y + i, w, h, i % 5 ? '#18233f' : '#384b68');
      box(x + offset + w - 3, y + i, 3, h, '#09162d');
      if (i % 5 === 3) {
        for (let j = 2; j < w - 3; j += 4)
          if (rng() < 0.62)
            box(x + offset + j, y + i + h - 1, 2, 1, rng() < 0.28 ? '#ffc36b' : '#70acc4');
        for (let k = 2; k < h; k += 5)
          if (rng() < 0.6) box(x + offset + w - 1, y + i + k, 1, 2, '#6cc7e2');
      }
    }
    box(x, y, w, h, '#809bbc');
    box(x + 1, y + 1, w - 1, h - 1, '#334360');
    box(x + 3, y + 3, w - 6, h - 6, '#465777');
    if (w > 24) {
      box(x + 6, y + 5, 10, 9, '#172241');
      box(x + 7, y + 6, 7, 5, '#7289a3');
      box(x + 4, y + h - 5, w - 8, 1, '#eb9959');
    }
    for (let j = 4; j < h - 6; j += 3) box(x + w - 9, y + j, 5, 2, '#243349');
    box(x + w - 3, y + 1, 2, 2, '#ffb568');
  }
  for (const side of [0, 1]) {
    c.save();
    if (side) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    for (let y = side ? 8 : 60; y < 540; ) {
      const h = 21 + Math.floor(rng() * 26);
      const n = 1 + Math.floor(rng() * 3);
      for (let j = 0; j < n; j++)
        tower(9 + j * 31, y, 21 + Math.floor(rng() * 11), h, 10 + Math.floor(rng() * 34));
      y += h + 16 + Math.floor(rng() * 25);
    }
    c.restore();
  }
  return tile;
}

function cloud() {
  const layer = surface(320, 180),
    g = layer.getContext('2d'),
    rng = seeded('cirrus');
  for (let i = 0; i < 86; i++) {
    const x = rng() * 216 + 52,
      y = 100 + 32 * Math.sin(x * 0.025) + rng() * 28 - 14,
      r = 12 + rng() * 36;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, '#acdfff26');
    grad.addColorStop(1, '#86cdff00');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return layer;
}

export function createTerrain() {
  const maps = relief(),
    cache = new Map(),
    base = platform(),
    bridge = causeway(),
    city = harbor(),
    mist = cloud();
  let last,
    previous,
    changed = 0;
  function layers(id) {
    if (!cache.has(id))
      cache.set(
        id,
        maps.map((map, i) => tint(map, themes[id], i))
      );
    return cache.get(id);
  }
  return (ctx, g, w, h, reduced, contrast) => {
    const stage = g.stage,
      id = route[stage - 1],
      t = reduced ? 0 : g.elapsed;
    if (last !== stage) {
      previous = t > 0 ? last : null;
      last = stage;
      changed = t;
    }
    const pan = reduced ? 0 : (0.5 - g.p.x) * 42 + Math.sin(t * 0.47) * 6;
    const forward = reduced ? 0 : (0.7 - g.p.y) * 36;
    ctx.save();
    ctx.scale(w / 432, h / 768);
    ctx.imageSmoothingEnabled = false;
    function strip(tile, speed, depth, mirror = false) {
      const x = Math.round(-72 + depth * pan * (mirror ? -1 : 1));
      const top = Math.round((t * speed + depth * forward + 1286) % 1280) - 1286;
      for (let y = top; y < 774; y += 1280) ctx.drawImage(tile, x, y, 576, 1280);
    }
    function ground(sector) {
      const index = route[sector - 1],
        mirrored = index === 1 || index === 2;
      const [water, cliffs] = layers(index);
      // Reverse alternate coastlines and vary the approach along the river.
      ctx.save();
      if (mirrored) {
        ctx.translate(432, 0);
        ctx.scale(-1, 1);
      }
      strip(water, 39, 0.32, mirrored);
      strip(cliffs, 80, 1, mirrored);
      ctx.restore();
      if (hasPort(sector)) strip(city, 108, 1.3);
      // Detached pumping stations at a higher altitude, each with a cast shadow.
      else
        for (let i = 0; i < 2; i++) {
          const y = ((t * 119 + forward * 1.35 + 155 + i * 662) % 1430) - 332;
          const x = (i ? 432 : 0) + pan * 1.38;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(i ? -1 : 1, 1);
          const size = sector % 5 === 0 ? 1 : 0.76;
          ctx.scale(size, size);
          ctx.fillStyle = '#020c2390';
          ctx.beginPath();
          ctx.ellipse(70, 191, 136, 68, 0, 0, 7);
          ctx.fill();
          ctx.drawImage(base, -46, 0);
          ctx.fillStyle = '#ffae44';
          ctx.globalAlpha *= reduced ? 0.7 : 0.45 + g.flash * 0.55;
          for (let k = 0; k < 3; k++) ctx.fillRect(77 + k * 19, 88, 10, 3);
          ctx.restore();
        }
    }
    if (previous != null && !reduced && t >= changed && t - changed < 0.8) {
      ground(previous);
      ctx.globalAlpha = (t - changed) / 0.8;
    }
    ground(stage);
    ctx.globalAlpha = 1;
    const crossing = ((t * 101 + forward * 1.18 + 54) % 1830) - 263;
    if (crossing > -210 && crossing < 835) {
      ctx.save();
      ctx.translate(216 + pan * 1.2, crossing);
      ctx.rotate(-0.16);
      ctx.drawImage(bridge, -300, 0);
      ctx.fillStyle = g.fever ? '#fc8bc3' : '#89ffff';
      ctx.globalAlpha = reduced ? 0.64 : 0.3 + g.flash * 0.65;
      for (let i = -273; i < 300; i += 42) ctx.fillRect(i, 57, 15, 3);
      ctx.restore();
    }
    // Near-field ice crystals streak past the cockpit.
    if (!reduced && !contrast) {
      ctx.fillStyle = id === 4 ? '#ffb35085' : '#bdf6ff70';
      for (let i = 0; i < 48; i++) {
        const speed = 190 + (i % 5) * 44;
        const x = ((i * 197 + pan * 2.35 + 700) % 640) - 104;
        const y = ((i * 313 + t * speed) % 810) - 21;
        ctx.fillRect(x, y, 1, 2 + (i % 5) * 1.5);
      }
    }
    ctx.imageSmoothingEnabled = true;
    if (!reduced && !contrast) {
      for (let i = 0; i < 5; i++) {
        const y = ((t * 173 + forward * 1.8 + i * 235) % 1200) - 225;
        ctx.globalAlpha = 0.42;
        ctx.drawImage(
          mist,
          (i % 2 ? 174 : -113) + pan * 1.95 + 48 * Math.cos(t * 0.32 + i * 10),
          y,
          385,
          216
        );
      }
      ctx.globalAlpha = 1;
    }
    if (g.screen === 'menu') {
      ctx.restore();
      return;
    }
    const veil = ctx.createLinearGradient(0, 0, 0, 768);
    veil.addColorStop(0, '#03081bcf');
    veil.addColorStop(0.21, '#06082030');
    veil.addColorStop(0.7, '#040c2110');
    veil.addColorStop(1, '#04061bd0');
    ctx.fillStyle = contrast ? '#02081dbf' : veil;
    ctx.fillRect(-6, -6, 444, 780);
    ctx.restore();
  };
}
