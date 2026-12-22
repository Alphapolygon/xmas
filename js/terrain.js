import { createLandmarks } from './landmarks.js';
import { span, roofs, bridgeAngle, environment } from './ground.js';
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
const route = [0, 2, 1, 3, 4, 3, 1, 2, 0, 3];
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
  if (coast) c.drawImage(coast, 0, 0);
  return layer;
}

const lights = ['#ff5266', '#ffdb62', '#50f7b7', '#8adfff'];
function garland(c, x, y, width, step) {
  for (let j = 0; j < width; j++) {
    const sag = Math.round(3 * Math.abs(Math.sin((j * Math.PI) / (step * 4))));
    c.fillStyle = '#063232';
    c.fillRect(x + j, y + sag, 1, 4);
    c.fillStyle = '#2e8867';
    c.fillRect(x + j, y + sag, 1, 1);
    if (j % step === 0) {
      c.fillStyle = lights[(j / step) % 4];
      c.fillRect(x + j - 1, y + sag + 2, 3, 3);
      c.fillStyle = '#fff7ce';
      c.fillRect(x + j, y + sag + 2, 1, 1);
    }
  }
}

function fir(size) {
  const tile = surface(Math.round(32 * size), Math.round(32 * size));
  const c = tile.getContext('2d');
  c.save();
  c.translate(Math.round(tile.width / 2), tile.height - 4);
  c.scale(size, size);
  c.fillStyle = '#03152c85';
  c.beginPath();
  c.ellipse(4, 2, 10, 4, 0.3, 0, 7);
  c.fill();
  c.fillStyle = '#553845';
  c.fillRect(-2, -4, 4, 6);
  for (let layer = 0; layer < 3; layer++) {
    const w = 10 - layer * 2,
      base = -layer * 6;
    for (let j = 0; j < w + 2; j++) {
      const half = Math.floor(((j + 1) * w) / (w + 2));
      const top = base - w - 3 + j;
      c.fillStyle = j < w * 0.48 ? '#bddce9' : '#075454';
      c.fillRect(-half, top, half * 2 + 1, 1);
      c.fillStyle = j < w * 0.48 ? '#81aec9' : '#063343';
      c.fillRect(1, top, half, 1);
      if (j === w) {
        c.fillStyle = '#051e34';
        c.fillRect(-half, top, half * 2, 2);
      }
    }
    // Snow gathers at each bough's outer tips.
    c.fillStyle = '#b9def0';
    c.fillRect(-w + 1, base - 4, 4, 2);
    c.fillRect(-w + 2, base - 5, 3, 1);
    c.fillStyle = '#74a3bd';
    c.fillRect(w - 3, base - 4, 3, 2);
    if (size > 0.86)
      for (let k = -1; k <= 1; k++) {
        c.fillStyle = lights[(layer + k + 1) % 4];
        c.fillRect(k * (w - 4), base - 4 - Math.abs(k), 2, 2);
      }
  }
  if (size > 0.86) {
    c.fillStyle = '#ffe296';
    c.fillRect(-2, -23, 5, 1);
    c.fillRect(0, -25, 1, 5);
  }
  c.restore();
  return tile;
}

function forest(c, map) {
  const lit = fir(1),
    plain = fir(0.66);
  const rng = seeded('north pole');
  const trees = [];
  for (let i = 0; i < 640; i++) {
    const x = Math.floor(12 + rng() * (W - 24)),
      y = Math.floor(30 + rng() * (H - 38));
    if (map[y * W + x] < 150 || map[y * W + x - 5] < 129 || map[y * W + x + 5] < 129) continue;
    if (trees.some((tree) => Math.abs(tree.x - x) < 9 && Math.abs(tree.y - y) < 14)) continue;
    trees.push({ x, y, size: rng() < 0.45 ? 1 : 0.66 });
  }
  for (const { x, y, size } of trees.sort((a, b) => a.y - b.y)) {
    const sprite = size === 1 ? lit : plain;
    c.drawImage(sprite, x - Math.round(sprite.width / 2), y - sprite.height + 4);
  }
}

function causeway() {
  const tile = surface(600, 202),
    c = tile.getContext('2d');
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  c.translate(0, 50);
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
  // Snow-covered parapets, candy-striped warning paint and festoon lights.
  for (let x = 0; x < 600; x += 12) {
    rect(x, 25, 12, 6, '#a8c8d8');
    rect(x, 25, 12, 3, '#e3f6ff');
    for (let i = 0; i < 5; i++) rect(x + i, 31 - i, 6, 1, '#bd334a');
    rect(x + 3, 65, 2, 5 + (x % 5), '#b2d8e6');
  }
  garland(c, 0, 61, 600, 10);
  for (const x of [133, 461]) {
    rect(x - 9, 1, 29, 6, '#dcf8ff');
    rect(x - 9, 7, 5, 4, '#a8c8d8');
    rect(x - 4, 7, 3, 8, '#a8c8d8');
    rect(x + 10, 7, 7, 5, '#a8c8d8');
  }
  // A separate snow-dusted road above the gun emplacements.
  rect(0, -29, 600, 53, '#0b1c34');
  rect(0, -25, 600, 46, '#344e68');
  rect(0, -21, 600, 38, '#1b3148');
  for (let x = 0; x < 600; x += 24) {
    rect(x, -28, 23, 4, '#bdd8ef');
    rect(x, 18, 23, 2, '#7697a9');
    rect(x, -5, 13, 2, '#b3b193');
    rect(x, 8, 24, 2, '#0f223a');
    rect(x, -15, 24, 2, '#0f223a');
    rect(x + 3, -25, 7, 3, '#cf3952');
  }
  garland(c, 0, -29, 600, 12);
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
    box(x, y, w, 2, '#acccdf');
    if (w > 24) garland(c, x + 1, y + h - 3, w - 2, 6);
    if (w > 27) {
      // A tiny snow-covered gabled workshop, chimney and warm windows.
      box(x + 3, y + 5, w - 6, h - 10, '#763349');
      box(x + 2, y + 4, w - 4, 6, '#bb5061');
      box(x + 2, y + 3, w - 4, 3, '#daeff7');
      box(x + 6, y + 1, 4, 4, '#85384c');
      box(x + 5, y, 6, 2, '#b8e3fb');
      for (let j = 5; j < w - 6; j += 6) box(x + j, y + 11, 3, 4, '#fbd08a');
    }
  }
  // Paint headlands into the same scrolling tile as their workshops.
  // The ragged coast tapers out beyond the sides of the viewport.
  const rock = seeded('workshop coast'),
    firTree = fir(0.8);
  for (const roof of roofs) {
    c.save();
    c.translate((roof.x + 72) / 2, roof.y / 2);
    if (roof.x > 216) c.scale(-1, 1);
    for (let i = -89; i <= 89; i++) {
      const reach = Math.floor(25 - 128 * (i / 90) ** 2 + 5 * Math.sin(i * 0.22) + rock() * 4);
      if (reach < -100) continue;
      box(-110, i, 111 + reach, 1, '#153752');
      box(-110, i - 4, 109 + reach, 1, '#315680');
      box(-110, i - 8, 107 + reach, 1, '#688cb2');
      for (let j = -82; j < reach - 5; j += 3) {
        const ridge = Math.sin(j * 0.29 + i * 0.23) + Math.sin(i * 0.41 - j * 0.13) + rock();
        box(j, i - 9, 3, 1, ridge > 1.3 ? '#8aaacd' : ridge > 0 ? '#567ba4' : '#3e5e89');
      }
    }
    for (const [x, y] of [
      [-60, -59],
      [-40, -41],
      [-21, -57],
      [1, -43],
      [-47, 36],
      [-30, 50],
      [-18, 34],
    ])
      c.drawImage(firTree, x - 12, y - 18);
    c.restore();
  }
  hamlet(c, true);
  hamlet(c, false);
  // Reinforced roofs share their mount centers with ground combat.
  for (const roof of roofs) {
    const x = (roof.x + 72) / 2,
      y = roof.y / 2;
    // Anchor the roof in a continuous strip of snowy shoreline.
    c.save();
    c.translate(x, y);
    if (roof.x > 216) c.scale(-1, 1);
    tower(-75, -27, 31, 42, 12);
    tower(-45, -22, 30, 30, 15);
    c.restore();
    tower(x - 18, y - 18, 36, 36, 23);
    box(x - 14, y - 14, 28, 28, '#0e293a');
    box(x - 13, y - 13, 26, 26, '#347369');
    box(x - 8, y - 8, 16, 16, '#071d36');
  }
  return tile;
}

// Low on the opposite bank, warm window light and long shadows make
// the village readable even while the taller gun roofs scroll past.
function hamlet(c, right) {
  c.save();
  c.translate(right ? W - 65 : 65, right ? 205 : 427);
  const d = right ? 1 : -1;
  const rng = seeded('advent village' + d);
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function halo(x, y, r) {
    const glow = c.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, '#ffb74c72');
    glow.addColorStop(1, '#ff863600');
    rect(x - r, y - r, r * 2, r * 2, glow);
  }
  // An uneven, snow-covered spit of land extends out of the bank.
  for (let y = -66; y < 65; y++) {
    const length = Math.floor(110 - 95 * (y / 66) ** 2 + Math.sin(y * 0.34) * 3 + rng() * 4);
    const x = right ? 66 - length : -66;
    rect(x, y + 7, length, 1, '#113a58');
    rect(x + d, y + 4, length, 1, '#377996');
    rect(x + d * 2, y, length, 1, '#98c9e6');
    rect(x + d * 4, y, length, 1, '#627fac');
    for (let i = 8; i < length - 8; i += 3) {
      if (rng() < 0.45) rect(x + i, y, 3, 1, rng() < 0.5 ? '#84a4c5' : '#506997');
    }
  }
  const pine = fir(0.79);
  for (let i = 0; i < 17; i++)
    c.drawImage(pine, Math.round((rng() * 58 - 19) * d) - 12, Math.round(rng() * 33) - 66);
  const night = '#17203f',
    light = '#ffd27c';
  function roof(x, y, r, h, red) {
    for (let j = 0; j < h; j++) {
      const a = Math.round(((j + 1) * r) / h);
      rect(x - a, y - h + j, 2 * a + 1, 1, red ? '#c44959' : '#296391');
      rect(x, y - h + j, a + 1, 1, red ? '#72213e' : '#143156');
      rect(x - a, y - h + j, Math.min(3, a + 1), 1, '#ceecff');
    }
    rect(x - r, y, r * 2 + 1, 4, night);
    rect(x - r, y, r * 2 + 1, 2, '#bce3f6');
    for (let k = -r; k < r; k += 6) rect(x + k, y, 2, 2 + Math.floor(rng() * 4), '#9ccde3');
  }
  function home(x, y) {
    rect(x - 7, y + 6, 30, 17, '#16244a97');
    rect(x - 12, y, 25, 17, night);
    rect(x - 11, y, 16, 15, '#803348');
    rect(x + 4, y, 8, 15, '#462341');
    rect(x + 4, y - 10, 4, 8, '#743949');
    rect(x + 3, y - 11, 6, 2, '#e1faff');
    roof(x, y, 15, 12, true);
    for (const k of [-9, -3, 6]) {
      rect(x + k, y + 6, 4, 6, light);
      rect(x + k, y + 8, 4, 1, '#962f30');
      halo(x + k + 2, y + 9, 8);
    }
  }
  home(30 * d, -26);
  home(-23, -8);
  home(19, 1);
  // Clock tower and midnight star, or a decorated town square tree.
  if (right) {
    rect(-8, -27, 25, 60, night);
    rect(-6, -26, 15, 55, '#943954');
    rect(9, -26, 6, 55, '#5e2948');
    for (const x of [-4, 2, 11]) {
      rect(x, 4, 3, 14, light);
      for (let y = 5; y < 18; y += 4) rect(x, y, 3, 1, '#9b5039');
    }
    roof(4, -27, 17, 33, false);
    for (const [radius, color] of [
      [11, night],
      [9, '#b96b35'],
      [8, '#ffdf95'],
    ]) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(3, -13, radius, 0, Math.PI * 2);
      c.fill();
    }
    rect(2, -20, 2, 8, night);
    for (let j = 0; j < 5; j++) rect(3 - j, -13 - j, 2, 2, night);
    halo(3, -13, 22);
    garland(c, -9, -3, 27, 5);
    rect(3, -67, 2, 9, '#ffd77f');
    rect(0, -64, 8, 2, '#fff6bf');
    halo(4, -63, 13);
    home(-19, 18);
  } else {
    c.drawImage(fir(2.85), -47, -55);
    for (let i = 0; i < 4; i++) garland(c, -7 - i * 4, -18 + 12 * i, 12 + 8 * i, 5);
    halo(-1, -42, 25);
    for (let i = 0; i < 6; i++) rect(-i - 1, -43 + i, 1 + i * 2, 2, '#ffd86b');
    home(19, 25);
  }
  for (const x of [-31, 32, 1]) c.drawImage(pine, x - 12, 24 - Math.abs(x) * 0.28);
  c.restore();
}

// Bake a pair of northern light curtains into a transparent river layer.
// Stagger the vertical streaks and broken ripples to avoid a flat gradient.
function aurora() {
  const tile = surface(W, H),
    c = tile.getContext('2d'),
    rng = seeded('winter sky');
  for (const [center, sign] of [
    [182, 1],
    [500, -1],
  ]) {
    for (let x = 0; x < W; x++) {
      const u = x * sign;
      const y = Math.round(
        center + 44 * Math.sin(0.024 * u) + 15 * Math.sin(0.049 * u + 1) + 0.14 * (x - W / 2)
      );
      const height = Math.round(92 + 23 * Math.sin(0.13 * u) + 24 * rng());
      const g = c.createLinearGradient(0, y - height, 0, y + 29);
      g.addColorStop(0, '#6317fa00');
      g.addColorStop(0.38, '#8164ff5f');
      g.addColorStop(0.67, sign > 0 ? '#13e3c9bd' : '#20a8ffd9');
      g.addColorStop(0.78, '#69ffcfdf');
      g.addColorStop(0.81, '#14caada6');
      g.addColorStop(1, '#00cbba00');
      c.globalAlpha = 0.48 + 0.22 * Math.sin(u * 0.39) + rng() * 0.29;
      c.fillStyle = g;
      c.fillRect(x, y - height, 1, height + 29);
      if (rng() < 0.4) {
        c.fillStyle = '#87fff9a6';
        c.fillRect(x, y + Math.round(rng() * 30) - 8, Math.floor(rng() * 6) + 1, 1);
      }
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 430; i++) {
    c.fillStyle = i % 4 ? '#a1daff7d' : '#fff9bebe';
    c.fillRect(Math.floor(rng() * W), Math.floor(rng() * H), 1 + (i % 3), 1);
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
    evergreens = surface(W, H),
    village = harbor(),
    bridge = causeway(),
    landmarks = createLandmarks(surface, garland),
    lightsOnWater = aurora(),
    nearPine = fir(3.1),
    mist = cloud();
  forest(evergreens.getContext('2d'), maps[1]);
  let last,
    previous,
    changed = 0;
  function layers(id) {
    if (!cache.has(id))
      cache.set(
        id,
        maps.map((map, i) => tint(map, themes[id], i ? evergreens : null))
      );
    return cache.get(id);
  }
  return (ctx, g, w, h, reduced, contrast) => {
    const stage = g.stage,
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
      const theme = environment(sector);
      const index = theme === 'railway' ? 3 : route[sector - 1],
        mirrored = index === 1 || index === 2;
      const [water, cliffs] = layers(index);
      // Reverse alternate coastlines and vary the approach along the river.
      ctx.save();
      if (mirrored) {
        ctx.translate(432, 0);
        ctx.scale(-1, 1);
      }
      strip(water, 39, 0.32, mirrored);
      if (!contrast) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= reduced
          ? 0.26
          : 0.32 + 0.06 * Math.sin(t * 0.8) + (g.fever ? 0.12 : 0) + g.flash * 0.075;
        strip(lightsOnWater, 22, 0.55, mirrored);
        ctx.restore();
      }
      if (theme === 'railway') strip(landmarks.frost, 53, 0.62, mirrored);
      strip(cliffs, 80, 1, mirrored);
      ctx.restore();
      const { top, pan: structurePan } = g.ground;
      if (theme === 'factory' || theme === 'fortress') {
        landmarks.district(ctx, theme, g.ground, t, reduced ? 0 : g.flash);
      } else {
        for (let y = top; y < 774; y += span) ctx.drawImage(village, -72 + structurePan, y, 576, span);
      }
    }
    if (previous != null && !reduced && t >= changed && t - changed < 0.8) {
      ground(previous);
      ctx.globalAlpha = (t - changed) / 0.8;
    }
    ground(stage);
    ctx.globalAlpha = 1;
    const { deck } = g.ground;
    const crossing = deck.y;
    if (crossing > -210 && crossing < 865) {
      ctx.save();
      ctx.translate(deck.x, crossing);
      ctx.rotate(bridgeAngle);
      ctx.drawImage(bridge, -300, -50);
      ctx.fillStyle = g.fever ? '#fc8bc3' : '#ffcd73';
      ctx.globalAlpha = reduced ? 0.64 : 0.3 + g.flash * 0.65;
      for (let i = -273; i < 300; i += 42) ctx.fillRect(i, 57, 15, 3);
      ctx.restore();
    }
    for (const crossing of g.ground.crossings) landmarks.express(ctx, crossing, t, reduced);
    // Near branches pass faster than rooftops. Keep their tips to the
    // outer edges so the road and cannons remain visible.
    if (!contrast && environment(stage) !== 'factory') {
      ctx.save();
      ctx.globalAlpha = 0.83;
      for (let i = 0; i < 6; i++) {
        const side = i % 2;
        const y = ((i * 203 + t * 157 + forward + 1200) % 1200) - 201;
        const x = (side ? 432 : -160) + pan * 0.66 + (side ? -1 : 1) * (41 + (i % 3) * 9);
        ctx.drawImage(nearPine, x, y, 160, 160);
      }
      ctx.restore();
    }
    // Two depths of drifting snow. Larger flakes have a pixel cross silhouette.
    if (!reduced && !contrast) {
      for (let i = 0; i < 98; i++) {
        const speed = 87 + (i % 6) * 32;
        const x = ((i * 197 + pan * 1.7 + 700 + 17 * Math.sin(t + i)) % 640) - 104;
        const y = ((i * 313 + t * speed) % 810) - 21;
        ctx.fillStyle = i % 3 ? '#e1faff82' : '#efffffbc';
        const s = i % 2 ? 1 : 2;
        ctx.fillRect(x, y, s, s);
        if (i % 7 === 0) {
          ctx.fillRect(x - 2, y, 5, 1);
          ctx.fillRect(x, y - 2, 1, 5);
        }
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
