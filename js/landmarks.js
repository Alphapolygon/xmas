import {
  carPitch,
  railAngle,
  roofs,
  span,
  belts,
  gates,
  pressCycle,
  pressOffset,
  towerOffset,
  towerHeight,
} from './ground.js';
import { seeded } from './routes.js';

// Scenery is painted at half the logical resolution. Keep the opaque
// masonry and machinery in cached tiles and animate their moving parts.
const ink = '#0b102b',
  snow = '#d8f6ff',
  gold = '#ffc35a',
  brass = '#a96837',
  red = '#b32143',
  pine = '#076453';
function art(c) {
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function disc(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function poly(color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fill();
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    box(x - r, y - r, 2 * r, 2 * r, g);
  }
  function star(x, y, r) {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        d = i % 2 ? r * 0.48 : r;
      p.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    poly(gold, ...p);
    disc(x, y, r * 0.24, '#fff9c7');
  }
  function parcel(x, y, w, h, color) {
    box(x - 1, y - 1, w + 2, h + 2, ink);
    box(x, y, w, h, color);
    box(x, y, w, 2, '#ffffff56');
    box(x, y + h - 2, w, 2, '#310e3c66');
    const mid = x + Math.floor(w / 2);
    box(mid - 1, y, 2, h, gold);
    box(x, y + Math.floor(h / 2) - 1, w, 2, gold);
    box(mid - 3, y - 2, 2, 2, gold);
    box(mid + 1, y - 2, 2, 2, gold);
  }
  return { box, disc, poly, glow, star, parcel };
}

function trestle(c, garland) {
  const { box, poly } = art(c);
  box(0, 30, 300, 17, '#070d237f');
  for (let x = 0; x < 300; x += 38) {
    box(x, 20, 7, 23, ink);
    box(x, 20, 3, 22, '#425474');
    poly('#23385d', x, 25, x + 4, 25, x + 22, 38, x + 18, 38);
    poly('#425474', x + 38, 25, x + 34, 25, x + 16, 38, x + 20, 38);
    box(x, 36, 38, 3, ink);
  }
  box(0, 5, 300, 23, ink);
  box(0, 6, 300, 18, '#42506b');
  for (let x = 0; x < 300; x += 7) {
    box(x, 7, 4, 16, '#1c263d');
    box(x, 7, 1, 16, '#79535a');
    box(x, 28, 2, 3 + (x % 5), '#abcce7');
  }
  for (const y of [10, 20]) {
    box(0, y, 300, 3, ink);
    box(0, y, 300, 1, '#b4d6eb');
  }
  box(0, 4, 300, 2, snow);
  garland(c, 0, 25, 300, 8);
}

function coach(c, kind, garland) {
  const { box, disc, star, poly, parcel } = art(c);
  c.translate(25, 27);
  box(-22, 3, 45, 9, '#06142fa3');
  box(-24, 4, 48, 3, ink);
  box(-21, -10, 42, 18, ink);
  box(-20, -8, 40, 13, kind === 'cargo' ? red : pine);
  box(-20, 3, 40, 2, gold);
  if (kind === 'engine') {
    // Red cab, a green boiler with brass bands and a striped snowplow.
    box(-20, -17, 18, 20, red);
    box(-19, -15, 16, 10, ink);
    for (const x of [-18, -10]) {
      box(x, -14, 6, 8, gold);
      box(x, -14, 6, 3, '#ffec98');
      box(x + 2, -14, 1, 8, brass);
    }
    box(-22, -20, 22, 5, ink);
    box(-22, -20, 22, 2, snow);
    box(-21, -18, 20, 2, '#f84559');
    garland(c, -20, -18, 18, 4);
    box(-3, -10, 21, 12, '#117861');
    box(-3, -9, 20, 3, '#39ad87');
    for (const x of [-3, 5, 14]) box(x, -10, 2, 12, gold);
    disc(2, -11, 3, brass);
    disc(2, -12, 2, gold);
    box(9, -17, 5, 8, ink);
    box(7, -20, 9, 5, ink);
    box(7, -19, 9, 2, red);
    box(9, -13, 5, 1, gold);
    box(17, -9, 4, 11, ink);
    box(18, -7, 4, 4, '#ffed86');
    poly(red, 17, 3, 21, 3, 24, 9, 16, 9);
    for (let j = 0; j < 3; j++) box(17 + j * 2, 4, 1, 5, snow);
    star(-11, -1, 4);
  } else if (kind === 'cargo') {
    for (let i = 0; i < 4; i++)
      parcel(-18 + 9 * i, -8 - (i % 2) * 4, 8, 11 + (i % 2) * 4, [pine, '#b74783', '#4284d6', red][i]);
    parcel(-10, -17, 10, 8, red);
    parcel(1, -16, 9, 7, pine);
    box(-19, -3, 38, 3, '#93263c');
    garland(c, -18, -3, 36, 5);
  } else {
    box(-20, -14, 40, 17, '#174359');
    box(-19, -13, 38, 13, pine);
    for (const x of [-18, 12]) {
      box(x, -11, 6, 10, red);
      box(x, -10, 6, 3, gold);
      box(x, -6, 6, 3, '#ffdf95');
    }
    box(-21, -15, 42, 2, snow);
    box(-17, -13, 3, 3, snow);
    box(12, -13, 2, 4, snow);
    garland(c, -19, 0, 38, 6);
  }
}

// The conveyor runs in opposite directions on each side of the workshop.
// One cycle advances exactly one parcel spacing through the wrapping press.

function factory(c, garland) {
  const { box, disc, glow, poly } = art(c);
  box(0, 0, 288, 640, '#09162bc4');
  for (let y = 0; y < 640; y += 32) {
    for (let x = 0; x < 288; x += 32) {
      const edge = x < 96 || x >= 192;
      box(x, y, 31, 31, edge ? '#324861' : '#162741');
      box(x + 1, y + 1, 30, 30, edge ? '#20334c' : '#101d33');
      box(x + 3, y + 3, 2, 2, '#59718a');
      box(x + 26, y + 26, 2, 2, '#0a1427');
      if (edge) for (let k = 0; k < 4; k++) box(x + 9, y + 8 + k * 4, 15, 2, '#122039');
    }
  }
  for (const x of [38, 83, 194, 238]) {
    box(x - 2, 0, 17, 640, ink);
    for (const [w, color] of [
      [12, '#603855'],
      [10, '#b26045'],
      [5, '#ffb164'],
      [2, '#935143'],
    ])
      box(x, 0, w, 640, color);
    for (let y = 4; y < 636; y += 40) {
      box(x - 2, y, 16, 6, ink);
      box(x - 1, y, 14, 4, '#537795');
      box(x, y, 9, 1, snow);
    }
  }
  for (let y = 2; y < 639; y += 40) {
    for (const x of [108, 174]) {
      box(x, y, 6, 34, ink);
      box(x + 1, y, 4, 22, '#1d6b7b');
      box(x + 1, y, 3, 7, '#6dc8c2');
      glow(x, y + 5, 10, '#34c8ea51');
    }
  }
  for (const y of belts) {
    box(0, y - 16, 288, 48, '#03081f88');
    box(0, y - 15, 288, 35, ink);
    box(0, y - 13, 288, 29, '#253c52');
    for (const h of [-14, 13]) {
      box(0, y + h, 288, 3, '#73533a');
      for (let i = 0; i < 288; i += 9)
        poly('#dda048', i, y + h, i + 4, y + h, i + 7, y + h + 3, i + 3, y + h + 3);
    }
    garland(c, 0, y + 16, 288, 9);
  }
  for (const [x, y] of machineCenters) {
    disc(x, y, 39, ink);
    disc(x, y, 36, '#416077');
    disc(x, y, 34, '#0a1429');
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      disc(x + 35 * Math.cos(a), y + 35 * Math.sin(a), 1, gold);
    }
  }
  for (const { x, y } of roofs) {
    const u = (x + 72) / 2,
      v = y / 2;
    box(u - 24, v - 23, 48, 53, ink);
    box(u - 22, v - 21, 44, 43, '#976043');
    box(u - 20, v - 19, 40, 39, '#385771');
    box(u - 18, v - 17, 36, 35, '#103747');
    for (let i = -16; i <= 16; i += 8) box(u + i, v + 23, 4, 3, gold);
  }
}
const machineCenters = [
  [211, 40],
  [211, 151],
  [70, 181],
  [214, 287],
  [71, 418],
  [219, 566],
  [78, 587],
];
function cog(c) {
  const { box, disc } = art(c);
  c.translate(36, 36);
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    box(-5, -33, 10, 10, ink);
    box(-4, -32, 8, 8, brass);
    box(-4, -32, 8, 2, gold);
  }
  disc(0, 0, 27, '#dfa14b');
  disc(0, 0, 24, brass);
  disc(0, 0, 19, '#192a42');
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3);
    box(-3, -22, 6, 22, '#bb6941');
    box(-3, -22, 2, 22, '#ffbd63');
    disc(0, -23, 1.7, '#442e40');
  }
  disc(0, 0, 10, ink);
  disc(0, 0, 8, '#be6c36');
  disc(0, 0, 5, gold);
  disc(0, 0, 3, '#47293b');
}
function machinery(c, t, gear) {
  const { box, parcel, glow, disc } = art(c);
  for (const [i, [x, y]] of machineCenters.entries()) {
    c.save();
    c.translate(x, y);
    c.rotate((i % 2 ? -1 : 1) * t * 0.87);
    c.drawImage(gear, -36, -36);
    c.restore();
  }
  for (const [i, y] of belts.entries()) {
    const cycle = pressCycle(t, i) % 1;
    c.save();
    c.translate(144, y);
    if (i % 2) c.scale(-1, 1);
    for (let j = -16; j <= 15; j++) {
      box(j * 10 + (Math.floor(cycle * 40) % 10), -12, 8, 24, '#142839');
      box(j * 10 + (Math.floor(cycle * 40) % 10), -11, 1, 22, '#466274');
    }
    for (let j = -5; j < 4; j++) {
      const x = -pressOffset + 40 * j + Math.round(cycle * 40);
      if (x < -54) {
        // Unwrapped wooden toy train heading into the press.
        box(x - 9, -4, 18, 8, '#a76444');
        box(x - 9, -9, 8, 6, '#db9862');
        for (const dx of [-5, 5]) disc(x + dx, 5, 3, ink);
      } else parcel(x - 8, -9, 16, 17, (j + Math.floor(pressCycle(t, i))) % 2 ? pine : red);
    }
    const drop = Math.round(13 * Math.max(0, Math.cos(cycle * 2 * Math.PI)) ** 3);
    box(-71, -38, 32, 14, ink);
    box(-69, -36, 28, 8, '#c65230');
    box(-62, -27, 14, 12 + drop, '#7899ad');
    box(-58, -27, 4, 12 + drop, '#dbffff');
    box(-71, -20 + drop, 32, 18, ink);
    box(-69, -18 + drop, 28, 12, '#b42a3c');
    box(-69, -9 + drop, 28, 3, gold);
    box(-65, -15 + drop, 4, 4, drop > 6 ? '#fff5b4' : '#36dbbc');
    if (drop > 6) glow(-55, 4, 25, '#ffc34780');
    c.restore();
  }
}
// The palace gate repeats beyond the ice moat. The red roofs and towers
// are painted from back to front so each one casts a shadow on the wall.
function palace(c, garland) {
  const { box, poly, disc, star, glow } = art(c);
  const rng = seeded('winter palace');
  function wall(x, y, w, h) {
    box(x + 6, y + 11, w + 6, h, '#0709279e');
    box(x, y, w, h, '#151430');
    for (let j = 0; j < h - 4; j += 5) {
      for (let k = 0; k < w; k += 12) {
        const u = (j % 2 ? 6 : 0) + k;
        if (u < w) box(x + u, y + j, Math.min(w - u, 11), 4, rng() > 0.45 ? '#494671' : '#403a64');
      }
    }
    box(x, y, w, 4, '#736d9d');
    box(x, y, w, 2, snow);
    box(x, y + h - 5, w, 2, '#937695');
    for (let i = 0; i < w - 5; i += 10) {
      box(x + i, y - 5, 7, 6, '#645f90');
      box(x + i, y - 6, 7, 2, snow);
      box(x + i, y - 4, 2, 2, '#a8b9cf');
    }
  }
  function windowAt(x, y) {
    disc(x, y, 5, ink);
    box(x - 5, y, 10, 14, ink);
    disc(x, y, 3, gold);
    box(x - 3, y, 6, 12, '#ffc460');
    box(x - 3, y + 1, 6, 3, '#ffec92');
    box(x, y - 3, 1, 15, '#914239');
    box(x - 3, y + 5, 6, 1, '#813249');
    glow(x, y + 5, 14, '#ffb03d76');
  }
  function tower(x, y, r) {
    const h = Math.round(r * 1.7);
    wall(x - r, y, r * 2, h);
    box(x + r - 7, y, 7, h, '#160d3890');
    box(x - r + 2, y, 3, h, '#8e8db7');
    for (const dx of [-7, 7]) windowAt(x + dx, y + 9);
    poly(ink, x - r - 4, y, x, y - 2 * r, x + r + 5, y);
    poly('#cd2e55', x - r - 2, y - 2, x, y - 2 * r + 2, x + r + 2, y - 2);
    poly('#741445', x, y - 2 * r + 2, x + r + 2, y - 2, x + 3, y - 2);
    poly('#f65068', x, y - 2 * r + 2, x - r + 3, y - 2, x - r + 9, y - 2);
    poly(
      snow,
      x - r - 3,
      y,
      x - r * 0.6,
      y - r * 0.8,
      x - r * 0.5,
      y - r * 0.5,
      x - r * 0.2,
      y - r * 0.65,
      x - r * 0.35,
      y - 2
    );
    box(x - r - 3, y - 2, r * 2 + 6, 3, snow);
    box(x - r - 3, y + 1, r * 2 + 6, 2, gold);
    garland(c, x - r, y + 2, r * 2, 5);
    box(x - 1, y - 2 * r - 9, 2, 13, gold);
    poly(red, x + 1, y - 2 * r - 8, x + 14, y - 2 * r - 4, x + 1, y - 2 * r);
    star(x, y - 2 * r - 9, 4);
  }
  function gate(y) {
    wall(0, y, 288, 62);
    for (let x = 14; x < 284; x += 17) windowAt(x, y + 16);
    garland(c, 0, y + 42, 288, 8);
    wall(108, y - 22, 72, 93);
    for (const [r, color] of [
      [25, ink],
      [23, '#b76a45'],
      [21, gold],
      [19, '#412042'],
      [17, '#171333'],
    ]) {
      disc(144, y + 28, r, color);
      box(144 - r, y + 28, r * 2, 42, color);
    }
    for (let x = 130; x < 161; x += 5) box(x, y + 18, 2, 52, '#572a49');
    box(127, y + 31, 34, 2, brass);
    box(127, y + 56, 34, 2, brass);
    for (let j = 0; j < 6; j++) box(121 - j * 2, y + 70 + 3 * j, 46 + j * 4, 2, '#80769d');
    disc(144, y - 4, 14, ink);
    disc(144, y - 4, 13, gold);
    disc(144, y - 4, 12, red);
    star(144, y - 4, 11);
    glow(144, y - 4, 22, '#ffb74c72');
    for (const side of [-1, 1]) {
      tower(144 + side * 91, y - 1, 18);
      tower(144 + side * towerOffset, y + towerHeight + 1, 19);
      const x = 144 + side * 23;
      poly(red, x - 5, y - 15, x + 5, y - 15, x + 5, y + 9, x, y + 5, x - 5, y + 9);
      star(x, y - 7, 4);
    }
  }
  for (const x of [0, 198]) {
    wall(x, 0, 90, 640);
    for (let y = 5; y < 625; y += 25) windowAt(x ? x + 12 : x + 78, y);
  }
  for (const y of gates) gate(y);
  for (const [x, y] of [
    [210, 74],
    [66, 357],
    [69, 601],
    [218, 601],
  ])
    tower(x, y, 23);
  for (const roof of roofs) {
    const x = (roof.x + 72) / 2,
      y = roof.y / 2;
    wall(x - 22, y - 20, 44, 55);
    box(x - 18, y - 16, 36, 32, '#242048');
    garland(c, x - 21, y + 21, 42, 6);
  }
}
function beacons(c, t, flash, towers) {
  const { poly, glow, disc } = art(c);
  for (const [i, y] of gates.entries()) {
    for (const side of [-1, 1]) {
      const x = 144 + side * towerOffset;
      const u = x - side * (38 + 35 * Math.sin(t * 0.85 + y));
      if (towers[i * 2 + (side === 1 ? 1 : 0)]?.gun.hp !== 0) {
        poly(
          '#ffdb8630',
          x - 3,
          y + towerHeight,
          x + 3,
          y + towerHeight,
          u + 21,
          y - 103,
          u - 21,
          y - 103
        );
        glow(x, y + towerHeight, 19, '#ffca4ab5');
      }
      for (let j = 0; j < 5; j++) {
        const a = 0.36 * j;
        const v = 144 + side * Math.round(22 * Math.cos(a)),
          w = y + 28 - Math.round(22 * Math.sin(a));
        disc(v, w, 1.5, '#fff2a1');
        if ((j + Math.floor(t * 5)) % 5 === 0) glow(v, w, 9, '#ffea90c4');
      }
    }
    glow(144, y - 4, 28 + flash * 12, '#ffc14560');
  }
}

function ice(c) {
  const { box, poly } = art(c);
  const rng = seeded('polar rails');
  box(0, 0, 288, 640, '#4ba8dfa0');
  for (let i = 0; i < 84; i++) {
    const x = Math.floor(rng() * 284),
      y = Math.floor(rng() * 635);
    const r = 6 + Math.floor(rng() * 33);
    poly(
      '#baf7ff2c',
      x - r,
      y,
      x,
      y - r * 0.5,
      x + r,
      y - 4,
      x + r * 0.7,
      y + r * 0.25,
      x,
      y + r * 0.38
    );
    box(x - 6, y, 16, 1, '#baf4ff68');
    if (i % 4) continue;
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 1; j < 6; j++) c.lineTo(x + Math.floor((rng() - 0.48) * 16) + j * 6, y + 6 * j);
    c.strokeStyle = '#cef5ff70';
    c.lineWidth = 1;
    c.stroke();
  }
}
export function createLandmarks(surface, garland) {
  function bake(w, h, paint) {
    const tile = surface(w, h);
    paint(tile.getContext('2d'));
    return tile;
  }
  const rail = bake(300, 50, (c) => trestle(c, garland));
  const gunCar = bake(50, 42, (c) => coach(c, 'gun', garland));
  const cars = [
    bake(50, 42, (c) => coach(c, 'engine', garland)),
    gunCar,
    bake(50, 42, (c) => coach(c, 'cargo', garland)),
    gunCar,
  ];
  function express(c, track, time, reduced) {
    const { box, disc, glow, poly } = art(c);
    c.save();
    c.translate(track.x, track.y);
    c.rotate(railAngle);
    c.scale(2, 2);
    c.drawImage(rail, -150, -16);
    c.translate(track.engine / 2, 0);
    c.scale(track.dir, 1);
    const roll = reduced ? 0 : (track.engine * track.dir) / 7;
    for (let i = cars.length - 1; i >= 0; i--) {
      c.save();
      c.translate((-i * carPitch) / 2, 0);
      c.drawImage(cars[i], -25, -27);
      for (const x of [-14, -6, 6, 14]) {
        disc(x, 7, 4, ink);
        disc(x, 7, 3, brass);
        disc(x, 7, 2, ink);
        box(x + Math.round(2 * Math.cos(roll)), 7 + Math.round(2 * Math.sin(roll)), 1, 1, snow);
      }
      if (!i) {
        box(-14 + Math.round(2 * Math.cos(roll)), 7 + Math.round(2 * Math.sin(roll)), 28, 1, '#e3bf86');
        poly('#ffe68f24', 21, -7, 52, -14, 52, 2, 21, -4);
        glow(20, -6, 17, '#ffe785ef');
        disc(21, -6, 2, '#ffffc8');
        if (!reduced)
          for (let j = 0; j < 6; j++) {
            const u = (time * 1.35 + j / 6) % 1;
            disc(11 - u * 29, -22 - 21 * u, 2 + u * 6, 'rgba(211,238,255,' + 0.75 * (1 - u) + ')');
          }
      }
      c.restore();
    }
    c.restore();
  }

  const frost = bake(288, 640, ice);
  const workshop = bake(288, 640, (c) => factory(c, garland));
  const castle = bake(288, 640, (c) => palace(c, garland));
  const gear = bake(72, 72, cog);
  function district(ctx, theme, frame, t, flash) {
    ctx.save();
    ctx.translate(-72 + frame.pan, frame.top);
    ctx.scale(2, 2);
    for (let y = frame.top; y < 774; y += span) {
      if (y + span >= -6) {
        if (theme === 'factory') {
          ctx.drawImage(workshop, 0, 0);
          machinery(ctx, t, gear);
        } else {
          ctx.drawImage(castle, 0, 0);
          beacons(ctx, t, flash, frame.towers);
        }
      }
      ctx.translate(0, span / 2);
    }
    ctx.restore();
  }
  return { express, frost, district };
}
