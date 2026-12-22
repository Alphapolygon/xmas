// Pixel hulls are drawn from the cockpit outwards. The outer dark edge
// separates bright metal from the terrain, even without the bloom pass.
const interceptor = [
  'w',
  'ww',
  'ws',
  'cs',
  'cws',
  'csl',
  'wsl',
  'wwsl',
  'wssl',
  'wsbl',
  'wbbl',
  'bbbl     w',
  'bcbl     s',
  'ccbl    ws',
  'cabl    ws',
  'aabl   wsl',
  'aabl  wwsl',
  'bbls wwssl    w',
  'llsswwssll    w',
  'sswwssllsl    s',
  'swsslllacbl   s',
  'lssllacccbl  ws',
  'lllacccllss wws',
  'saccllsswwswssl',
  'sllsswwswwsssll',
  'bsswwssswssllca',
  'blssllslsslaccb',
  'blblllslbbcll b',
  'slbbsllblll   l',
  'llblllbbl     l',
  '  blslb       b',
  '  blllb',
  '  accca',
];
const hulls = [
  interceptor,
  // Antlered interceptors, with luminous noses and red scarves.
  [
    '      g',
    '      g  g',
    '    g gggg',
    '    ggg    g',
    '    gg  gggg',
    ' aaagg gg',
    'aaaassgg  ss',
    'aaaasssssss',
    'saaaaasbbb',
    'sabbbaa',
    'aabwbas',
    'assssss',
    'lllwssb',
    'lllwwsb',
    'bwwwwb',
    'lllllll',
    'ggb  ll',
    ' g    l',
  ],
  // Gift carriers with bow loops, ribbon and twin drive jets.
  [
    '   gggg',
    '  gg  gg',
    ' gg  gg',
    'gggggg',
    'ggwwwwwwww',
    'ggllllllll',
    'ggllllllll',
    'bbbbbbbbbb',
    'gglllllls',
    'gglllllls',
    'ggggggggg',
    'ggggggggg',
    'gglllllls',
    'gglllllls',
    'ggsssssbs',
    '    bbbb',
    '     aa',
  ],
  // Star-topped fir bombers.
  [
    'g',
    'gg',
    'gggg',
    'gg',
    'g g',
    'll',
    'lll',
    'llla',
    'wllls',
    'wwwwww',
    'llls',
    'gllll',
    'llllll',
    'lllassl',
    'wwwwwwww',
    'llllll',
    'llgllll',
    'llllllal',
    'lllllllll',
    'ssssslllls',
    'ggb  bbb',
    'gg    a',
  ],
  null, // Kind 4 has an asymmetric sleigh.
  [
    '   aa',
    '  bbbb',
    '  llls  c',
    ' llsssl c',
    'lllswwsll',
    'lbbllslls',
    'bbcbllbls',
    'bcccblbls',
    'bcwcbllls',
    'bcccblllb',
    'bbcblslbb',
    'lbbllslb',
    'slllsslb',
    'wswssl l',
    ' ssll  a',
    '  sl',
    '  c',
  ],
];
// Half-sprites mirror about the nose. The pilot's unlocked paint is
// used for the cockpit and light strips on every job's airframe.
const jobHulls = {
  guardian: [
    '   w',
    '  wws',
    ' wwscs',
    'wwssccs',
    'wsllccsw',
    'ssllllssw    w',
    'llbbbbllsw  wgw',
    'bbccccbllswwsgw',
    'ccwwwccbblwslsw',
    'cwcccccblbsslls',
    'ccaaaccblbslccsw',
    'caaaacblsgslccsw',
    'aaaabblsggslaasw',
    'bbbbbllswwslllsw',
    'ssgsswwwwwsscclw',
    'wwggwwsllsslaalw',
    'llgggllbbbslllsw',
    'llssllbccbsswwsw',
    'sswwslbccblssgsl',
    'wwssslbaabllggsl',
    'sslllblbbblssgsl',
    'llbbblswwslssss',
    'blwwslsssslllss',
    'blssllbaabblsl',
    'blbbblbcwcbll',
    '  ccc  bbb',
  ],
  ranger: [
    'w',
    'g',
    'w',
    'g',
    'ws',
    'gs',
    'gs   w',
    'ws   g',
    'wsl  w',
    'csl  s',
    'cwl  s',
    'ccb  gl',
    'wcb  gl',
    'cab sgl',
    'aab wgl',
    'abbwsgl',
    'bbswsgl',
    'llsggsl',
    'ggsssslw',
    'ssllbbggw',
    'wslbblsggw',
    'wglccblsggw',
    'sglccblssggw',
    'lglbblllsaggw',
    'bblwwslllsaggw',
    'bbssssb   lsagw',
    ' blgglb    lsagw',
    ' blbblb     lsaaw',
    '  ccc        lsaa',
    '               la',
  ],
  bard: [
    '            w',
    '           gwg',
    '          gwcwg',
    '   w      gcacg',
    '  wgw      glg',
    '  geg    w  ge',
    '  geg    e  eg',
    '  wsw   we  eg',
    ' wslsw  eg  eg',
    'wscclsw ge wsg',
    'wcccclw ge wsg',
    'ccwwccl ge gsg',
    'cwcccal we gsg',
    'caaacal se gcg',
    'acaaabl se gccg',
    'abbbblw ge gscg',
    'bbgggsw wg gwsg',
    'ggswsswwgggwwsg',
    'sswllsswwwssgg',
    'wwlccblsssggg',
    'llbccbllgggg',
    'bbblblggse',
    'egwwsggse',
    'egscsgge',
    ' blclbe',
    '  ccc',
    '   a',
  ],
};
export function jobSprite(id, paint) {
  const warm = id === 'ranger',
    violet = id === 'bard';
  return build(
    0,
    {
      w: '#fffce5',
      s: warm ? '#ffa36e' : violet ? '#f3a5ff' : '#8bdcff',
      l: violet ? '#8541bb' : warm ? '#b42e41' : '#2958a3',
      b: '#122344',
      a: violet ? '#9637c0' : warm ? '#fa3e2e' : '#1680be',
      g: '#ffd052',
      e: '#ff74c8',
      c: paint,
    },
    0,
    jobHulls[id]
  );
}
function build(kind, ink, frame, rows = hulls[kind]) {
  const t = (frame * Math.PI) / 4;
  const stride = Math.round(2 * Math.sin(t)),
    bob = Math.round(1.5 * Math.cos(t));
  const pad = kind === 0 ? 0 : 2;
  const canvas = document.createElement('canvas');
  const radius = pad + Math.max(...rows.map((s) => s.length));
  canvas.width = radius * 2 + 1;
  canvas.height = rows.length + 2 + pad * 2;
  const c = canvas.getContext('2d');
  for (const edge of [true, false]) {
    rows.forEach((row, y) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === ' ') continue;
        const d = edge ? 1 : 0;
        for (const side of i ? [-1, 1] : [1]) {
          let x = radius + i * side,
            v = y + 1 + pad;
          let color = ink[row[i]];
          if (kind === 1) {
            // Bounding hooves, nodding antlers and a blinking nose.
            if (y < 8) v += Math.round((bob * (8 - y)) / 8);
            if (y >= 16 && i >= 4) v += stride * side;
            if (y === 13 && i <= 1) color = frame < 3 ? '#ff8b89' : ink.l;
          } else if (kind === 2) {
            if (y <= 7) v -= Math.round(1 + Math.cos(t));
            if (y < 4) x += Math.round((stride * (4 - y)) / 4);
            if (y === 16) v += side * stride;
          } else if (kind === 3) {
            x += Math.round((stride * (21 - y)) / 21);
            if (y <= 4) v += Math.round(bob * 0.7);
            if (row[i] === 'a' || (i <= 2 && y <= 4))
              color = ['#fff5b2', '#ff5468', '#60ffdf', '#ffd665'][(frame + y + (side > 0 ? 0 : 1)) % 4];
          } else if (kind === 5) {
            if (i >= 6) x += side * bob;
            if (row[i] === 'c' && (frame + y) % 8 < 3) color = '#ffffff';
          }
          c.fillStyle = edge ? '#030a1c' : color;
          c.fillRect(x - d, v - d, 1 + 2 * d, 1 + 2 * d);
        }
      }
    });
  }
  return canvas;
}

function brushes(c, ink) {
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function oval(x, y, rx, ry, color) {
    for (let j = -ry; j <= ry; j++) {
      const dx = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.25)) ** 2));
      box(x - dx, y + j, dx * 2 + 1, 1, color);
    }
  }
  function line(color, width, ...points) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  }
  function shape(color, ...points) {
    line(ink, 1.8, ...points, points[0], points[1]);
    c.fillStyle = color;
    c.fill();
  }

  function pivot(x, y, angle, paint) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.translate(-x, -y);
    paint();
    c.restore();
  }
  return { box, oval, line, shape, pivot };
}

// Small character sprites share the bosses' lined pixel drawing tools.
function character(species, frame, accent) {
  const img = document.createElement('canvas');
  img.width = img.height = 32;
  const c = img.getContext('2d');
  const ink = '#0b102c',
    white = '#fffbe7',
    red = '#f7325b',
    gold = '#ffbb38',
    snow = '#96dcff';
  const { oval, box, shape, line, pivot } = brushes(c, ink);
  const t = (frame * Math.PI) / 4,
    s = Math.sin(t),
    a = Math.round(3 * s),
    b = Math.round(2 * Math.cos(t));
  function eyes(y) {
    for (const x of [12, 20]) {
      oval(x, y, 1, frame === 6 ? 0 : 2, ink);
      if (frame !== 6) box(x, y - 1, 1, 1, white);
    }
  }
  function ball(x, y, r, color) {
    oval(x, y, r + 1, r + 1, ink);
    oval(x, y, r, r, color);
    box(x - 1, y - 1, 2, 1, white);
  }
  if (species === 'robot') {
    // A brass winding key, boxing gloves and alternating rocket boots.
    box(15, 2, 2, 5, gold);
    for (const d of [-1, 1]) {
      const key = 16 + d * (2 + Math.round(2 * Math.cos(t)));
      ball(key, 3, 2, gold);
      box(key, 2, 1, 2, ink);
      const hand = 20 + d * a;
      line(ink, 4, 16 + d * 6, 17, 16 + d * 12, hand);
      ball(16 + d * 12, hand, 3, red);
      box(13 + d * 5, 23 + d * b, 6, 5, ink);
      box(14 + d * 5, 24 + d * b, 4, 2, snow);
      box(15 + d * 5, 27 + d * b, 2, 3 - d * b, '#ffb239');
    }
    box(8, 15, 16, 10, ink);
    box(9, 16, 14, 7, red);
    box(10, 18, 12, 2, gold);
    box(14, 17, 4, 5, gold);
    box(5, 6, 22, 10, ink);
    box(6, 7, 20, 8, '#49b9cf');
    box(7, 7, 17, 2, white);
    box(8, 10, 16, 4, ink);
    for (const x of [10, 18]) box(x, 11, 4, 2, frame === 4 ? red : '#fffa73');
  } else if (species === 'penguin') {
    // Feet scissor as the flippers lift in opposite directions.
    for (const d of [-1, 1]) {
      oval(16 + d * 5, 27 + d * b, 5, 2, ink);
      oval(16 + d * 5, 27 + d * b, 4, 1, gold);
      line(ink, 5, 16 + d * 7, 16, 16 + d * 13, 18 + d * a);
      line('#4161be', 2, 16 + d * 7, 16, 16 + d * 13, 18 + d * a);
    }
    oval(16, 16, 10, 12, ink);
    oval(16, 15, 9, 11, '#354ea1');
    for (const x of [13, 19]) oval(x, 12, 4, 5, white);
    oval(16, 21, 6, 5, white);
    eyes(12);
    shape(gold, 12, 14, 20, 14, 16, 17);
    line(red, 3, 7, 17, 14, 19, 23, 17, 28, 15 - b);
    oval(16, 6, 8, 4, red);
    box(7, 6, 18, 2, white);
    oval(17 + a, 2, 2, 2, white);
  } else if (species === 'elf') {
    for (const d of [-1, 1]) {
      shape('#ffb585', 16 + d * 6, 14, 16 + d * 15, 11 + b, 16 + d * 13, 18, 16 + d * 6, 21);
      ball(16 + d * 10, 24 + d * a, 3, red);
      oval(16 + d * 4, 28 - d * b, 3, 2, ink);
    }
    oval(16, 23, 7, 6, ink);
    oval(16, 23, 6, 5, '#00cb85');
    box(15, 24, 3, 3, gold);
    oval(16, 16, 10, 8, ink);
    oval(16, 16, 9, 7, '#ffb88c');
    eyes(16);
    line(ink, 1.5, 14, 19, 16, 20, 18, 19);
    shape('#06c888', 6, 12, 12, 3, 21, 2, 26 + a, 6 + b, 18, 6, 25, 12);
    ball(26 + a, 6 + b, 2, gold);
    box(6, 9, 20, 4, ink);
    box(7, 9, 18, 3, red);
    box(12, 9, 3, 3, white);
  } else if (species === 'snowman') {
    for (const d of [-1, 1]) {
      line(ink, 2.5, 16 + d * 6, 22, 16 + d * 13, 20 + d * a);
      ball(16 + d * 12, 19 + d * a, 2, red);
    }
    oval(16, 22, 10, 9, ink);
    oval(16, 22, 9, 8, snow);
    oval(15, 22, 7, 7, white);
    box(15, 21, 2, 2, ink);
    box(15, 25, 2, 2, ink);
    line(red, 4, 10, 17, 17, 19, 23, 17, 29, 18 + b);
    pivot(16, 18, 0.16 * s, () => {
      oval(16, 12, 9, 7, ink);
      oval(16, 12, 8, 6, white);
      eyes(12);
      shape('#ff892a', 15, 13, 23, 15, 15, 16);
      box(10, 1, 12, 7, ink);
      box(11, 4, 10, 2, red);
      box(6, 7, 20, 2, ink);
    });
  } else if (species === 'mint') {
    // Spiral candy turns inside a crinkled wrapper.
    for (const d of [-1, 1])
      shape('#05d492', 16 + d * 7, 16, 16 + d * 15, 8 + b, 16 + d * 14, 16, 16 + d * 15, 24 + b);
    ball(16, 16, 11, white);
    pivot(16, 16, t / 6, () => {
      for (let i = 0; i < 6; i++) {
        c.translate(16, 16);
        c.rotate(Math.PI / 3);
        c.translate(-16, -16);
        line(red, 4, 16, 16, 21, 14, 25, 10);
      }
    });
    oval(16, 16, 4, 4, ink);
    box(14, 15, 2, 2, white);
    box(18, 15, 2, 2, white);
    box(10, 8, 4, 2, white);
  } else if (species === 'bell') {
    pivot(16, 6, 0.24 * s, () => {
      ball(16 - b, 26, 3, gold);
      shape('#df7323', 4, 24, 8, 19, 9, 11, 12, 7, 20, 7, 23, 11, 24, 19, 28, 24);
      oval(15, 15, 6, 8, gold);
      box(11, 11, 2, 7, white);
      box(5, 22, 22, 3, ink);
      box(6, 22, 20, 2, '#ffef7f');
      shape(red, 16, 6, 8, 1, 7, 9, 16, 7, 25, 9, 24, 1);
      ball(16, 6, 2, '#22de89');
      line(ink, 2, 14, 16, 16, 17, 16, 19);
      line(ink, 2, 20, 16, 18, 17, 18, 19);
    });
  }
  if (accent) {
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.4;
    box(0, 0, 32, 32, accent);
  }
  return img;
}

// Paint at sprite resolution, then reuse the boss and its shadow.
function bossSprite(driver, frame) {
  const ice = driver === 'frost';
  const img = document.createElement('canvas');
  img.width = 86;
  img.height = 58;
  const c = img.getContext('2d');
  const ink = '#170f2f',
    white = '#fff9de',
    shade = '#9ec8e3',
    red = '#e42242',
    green = '#058464';
  const gold = ice ? '#95faff' : '#ffc74b',
    highlight = ice ? '#f1ffff' : '#fff49a';
  const body = ice ? '#3678d5' : '#d61539',
    dark = ice ? '#252d82' : '#720f38';
  const { box, oval, line, shape, pivot } = brushes(c, ink);
  const t = (frame * Math.PI) / 4,
    swing = Math.sin(t),
    lift = Math.round(2 * Math.cos(t));
  function present(x, y, w, h, color, ribbon) {
    box(x - 1, y - 1, w + 2, h + 2, ink);
    box(x, y, w, h, color);
    const mid = x + Math.floor(w / 2);
    box(mid - 1, y, 3, h, ribbon);
    box(x, y + 3, w, 2, ribbon);
    line(
      ribbon,
      1.7,
      mid,
      y,
      mid - 4,
      y - 2,
      mid - 3,
      y - 4,
      mid,
      y,
      mid + 4,
      y - 4,
      mid + 4,
      y - 2,
      mid,
      y
    );
  }
  // Mirrored features share the same centerline as the hit box.
  function pair(draw) {
    c.save();
    draw();
    c.translate(86, 0);
    c.scale(-1, 1);
    draw();
    c.restore();
  }
  function star(x, y, r) {
    shape(
      highlight,
      x,
      y - r,
      x + 2,
      y - 2,
      x + r,
      y,
      x + 2,
      y + 2,
      x,
      y + r,
      x - 2,
      y + 2,
      x - r,
      y,
      x - 2,
      y - 2
    );
  }

  if (driver === 'nutcracker') {
    // Toy soldier with a tall shako, epaulettes and brass field guns.
    const blue = '#1b3870';
    pair(() => {
      shape(red, 43, 32, 14, 30, 7, 36, 13, 51, 43, 55);
      box(9, 30, 19, 6, ink);
      box(10, 31, 17, 3, gold);
      for (let x = 11; x < 25; x += 4) box(x, 34, 2, 6, '#ef9b36');
      c.save();
      c.translate(0, lift);
      oval(12, 46, 10, 9, ink);
      oval(12, 46, 9, 8, '#b06028');
      oval(12, 46, 8, 7, gold);
      oval(12, 46, 6, 5, blue);
      oval(12, 47, 4, 4, ink);
      box(9, 40, 6, 1, white);
      c.restore();
      box(22, 20, 7, 14, shade);
      box(21, 19, 6, 11, white);
    });
    box(28, 16, 30, 22, ink);
    box(29, 17, 28, 18, '#ffb476');
    box(29, 35, 28, 16, blue);
    box(27, 3, 32, 17, ink);
    box(29, 4, 28, 13, blue);
    box(30, 5, 25, 3, red);
    box(27, 15, 32, 3, gold);
    box(24, 18, 38, 3, ink);
    star(43, 10, 7);
    pair(() => {
      line(ink, 2, 31, 22, 39, 24);
      box(34, 24, 3, 4, ink);
      box(35, 24, 1, 1, white);
      oval(31, 29, 2, 2, '#ee5262');
      shape(ink, 43, 30, 36, 29, 31, 32, 25, 30, 30, 36, 36, 36, 43, 33);
      for (let y = 42; y <= 49; y += 5) {
        box(23, y, 17, 2, gold);
        box(23, y - 1, 3, 4, white);
      }
    });
    box(40, 23, 6, 9, '#b04134');
    box(40, 23, 4, 7, '#ff8853');
    box(34, 34, 18, 9, ink);
    const jaw = Math.round(2 + 2 * swing);
    for (let i = 35; i <= 50; i += 3) box(i, 38 + jaw, 2, 2, shade);
    for (let i = 35; i <= 50; i += 3) box(i, 35, 2, 4, white);
    box(39, 44, 8, 12, gold);
    box(41, 46, 4, 8, red);
    return img;
  }

  if (driver === 'ginger') {
    // A gingerbread baker popping out of a frosted candy cottage.
    const biscuit = '#c86a27',
      cream = '#fff2ca';
    pair(() => {
      line(ink, 8, 9, 44, 9, 19, 6, 16, 3, 19);
      line(cream, 6, 9, 44, 9, 19, 6, 16, 3, 19);
      for (let y = 20; y < 40; y += 6) line(red, 3, 6, y + 2, 12, y - 1);
      shape('#854029', 9, 32, 23, 23, 43, 28, 43, 54, 10, 54);
      box(12, 38, 13, 13, ink);
      box(13, 39, 11, 11, '#ffbc38');
      box(17, 39, 2, 11, '#854029');
      box(13, 43, 11, 2, '#854029');
      shape(biscuit, 5, 36, 21, 18, 42, 30, 42, 36);
      line(cream, 4, 5, 35, 21, 19, 36, 30);
      for (let i = 0; i < 4; i++) oval(9 + i * 5, 35, 3, 2, i % 2 ? red : green);
    });
    c.translate(Math.round(3 * swing), 1 + lift);
    oval(43, 41, 17, 14, ink);
    oval(43, 41, 16, 13, biscuit);
    oval(43, 20, 20, 19, ink);
    oval(43, 20, 19, 18, biscuit);
    oval(43, 18, 17, 15, '#ed9847');
    line(cream, 3, 28, 14, 32, 9, 37, 12, 43, 7, 48, 12, 53, 9, 58, 14);
    pair(() => {
      oval(36, 18, 3, frame === 5 ? 1 : 4, ink);
      box(35, 16, 2, 2, white);
      oval(31, 24, 3, 2, red);
    });
    line(cream, 3, 35, 25, 40, 29, 46, 29, 51, 25);
    shape(red, 43, 37, 33, 33, 33, 42, 43, 39, 53, 42, 53, 33);
    oval(43, 38, 3, 3, gold);
    for (let y = 45; y < 53; y += 6) oval(43, y, 2, 2, green);
    return img;
  }

  if (driver === 'fairy') {
    // Stained-glass wings, a berry crown and a crystal skirt.
    const violet = '#793abe',
      rose = '#ff79be';
    pair(() => {
      c.save();
      c.translate(38, 31);
      c.scale(0.81 + 0.19 * swing, 1);
      c.rotate(0.12 * Math.cos(t));
      c.translate(-38, -31);
      shape(violet, 38, 30, 24, 10, 3, 4, 5, 20, 14, 31, 32, 36);
      shape('#62e7f6', 32, 29, 20, 15, 7, 10, 12, 23, 23, 30);
      shape(rose, 38, 31, 19, 28, 6, 38, 9, 48, 25, 45);
      line(white, 1.5, 6, 8, 15, 23, 33, 31, 13, 42);
      star(16, 19, 4);
      star(18, 37, 4);
      c.restore();
      oval(32, 23, 7, 10, ink);
      oval(32, 23, 6, 9, '#d33682');
    });
    shape(
      violet,
      36,
      26,
      50,
      26,
      48,
      35,
      64,
      47,
      55,
      47,
      54,
      53,
      43,
      50,
      33,
      54,
      30,
      47,
      22,
      47,
      38,
      35
    );
    shape(rose, 43, 32, 54, 47, 43, 45, 33, 48);
    oval(43, 19, 13, 12, ink);
    oval(43, 19, 12, 11, '#ffbb94');
    pair(() => {
      oval(36, 12, 7, 5, rose);
      oval(39, 10, 5, 4, '#ffb6db');
      box(37, 18, 3, 4, ink);
      box(34, 23, 4, 2, '#ef728c');
      line(highlight, 3, 37, 30, 25, 35 + lift, 19, 31 + lift * 2);
    });
    shape(gold, 34, 4, 40, 8, 43, 1, 47, 8, 53, 4, 50, 12, 36, 12);
    oval(43, 9, 2, 3, violet);
    box(41, 25, 4, 1, red);
    star(43, 33, 6);
    star(43, 50, 6);
    return img;
  }

  if (driver === 'krampus') {
    // Curled horns, chains and a pair of clanging bells.
    const fur = '#462557',
      ember = '#ff6c30';
    pair(() => {
      shape(fur, 43, 20, 20, 10, 28, 25, 14, 19, 23, 37, 15, 38, 32, 50, 43, 55);
      shape('#ad6438', 29, 23, 17, 23, 8, 18, 4, 8, 8, 1, 10, 10, 17, 14, 30, 13);
      line('#ffcd75', 3, 6, 5, 10, 14, 19, 18, 29, 16);
      for (let x = 13; x < 26; x += 5) line(ink, 2, x, 14, x - 2, 21);
      pivot(26, 31, 0.18 * swing, () => {
        line(gold, 2, 26, 31, 11, 40);
        shape(gold, 5, 48, 7, 40, 13, 37, 18, 41, 19, 47, 23, 51, 2, 51);
        box(9, 52, 6, 3, '#e59236');
        box(9, 41, 3, 6, white);
      });
    });
    shape('#831c46', 25, 20, 43, 11, 61, 20, 55, 36, 43, 47, 30, 36);
    pair(() => {
      shape(ink, 25, 20, 40, 26, 37, 32, 31, 29);
      line(highlight, 3, 32, 26, 38, 28);
      line(ember, 2, 27, 17, 36, 17, 41, 21);
      shape(white, 30, 33, 35, 34, 34, 42);
    });
    oval(43, 32, 5, 3, ink);
    box(40, 30, 6, 2, ember);
    line(ink, 4, 34, 38, 43, 42, 52, 38);
    shape(red, 40, 39, 47, 39, 47, 47 + lift, 43, 51 + lift, 40, 48 + lift);
    star(43, 12, 5);
    return img;
  }

  // Gift sack, parcels and driver.
  oval(21, 27, 15, 12, ink);
  oval(21, 27, 14, 11, green);
  present(10, 18, 11, 14, ice ? '#854cca' : red, white);
  present(20, 14, 12, 15, '#1563af', '#ffcd38');
  present(15, 24, 14, 10, '#069266', '#ffdb43');
  c.save();
  c.translate(0, 2 + lift);
  oval(44, 34, 19, 12, ink);
  oval(44, 34, 18, 11, ice ? shade : red);
  if (ice) {
    oval(44, 33, 14, 10, '#e3ffff');
    box(43, 32, 3, 3, ink);
    pivot(53, 33, 0.34 * swing, () => {
      line(ink, 3, 53, 33, 63, 29, 67, 22);
      line(ink, 2, 63, 29, 71, 26);
    });
    // Windblown scarf, coal smile and carrot nose.
    shape(
      red,
      32,
      25,
      48,
      25,
      57,
      27,
      54,
      31,
      34,
      31,
      26,
      24 + lift,
      19,
      24 + lift * 2,
      22,
      19 + lift * 2,
      29,
      20 + lift
    );
    box(36, 26, 4, 5, '#ffc450');
    box(50, 27, 3, 4, '#ffc450');
    oval(44, 18, 13, 10, ink);
    oval(44, 18, 12, 9, shade);
    oval(44, 17, 11, 8, '#f1ffff');
    for (const x of [39, 48]) box(x, 15, 2, 3, ink);
    for (const [x, y] of [
      [38, 20],
      [40, 22],
      [43, 23],
      [46, 23],
      [49, 22],
      [51, 20],
    ])
      box(x, y, 2, 2, ink);
    shape('#ff9f28', 43, 17, 57, 19, 43, 21);
    box(34, 2, 20, 10, ink);
    box(36, 3, 16, 6, '#35486c');
    box(35, 8, 18, 3, red);
    box(29, 11, 30, 3, ink);
    box(30, 11, 27, 1, '#758bac');
    shape(gold, 34, 8, 32, 1, 39, 5, 44, 0, 49, 5, 55, 1, 53, 8);
    box(43, 4, 3, 3, '#27bfea');
  } else {
    // Santa's beard, cheeks and curled moustache.
    oval(44, 21, 14, 13, ink);
    oval(44, 21, 13, 12, shade);
    oval(44, 23, 11, 10, white);
    oval(44, 19, 10, 7, '#ffb385');
    for (const x of [39, 48]) {
      box(x - 1, 15, 5, 2, '#fff8dd');
      box(x, 17, 2, 3, ink);
    }
    for (const x of [36, 52]) oval(x, 21, 2, 2, '#f77365');
    oval(44, 26, 3, 2, '#88213b');
    oval(39, 23, 5, 2, '#ffffff');
    oval(49, 23, 5, 2, '#ffffff');
    oval(44, 21, 3, 2, '#ff755c');
    box(43, 20, 2, 1, '#ffd7a3');
    shape(red, 31, 13, 34, 7, 43, 1, 51, 2, 59, 8, 62, 14, 57, 15, 51, 10, 55, 14);
    line('#ff7859', 2, 34, 11, 38, 7, 45, 4);
    oval(61, 14 + lift, 4, 4, ink);
    oval(61, 14 + lift, 3, 3, white);
    box(30, 11, 27, 5, ink);
    box(31, 11, 25, 4, white);
    box(33, 10, 20, 2, '#fff');
    pivot(58, 30, 0.76 * swing - 0.45, () => {
      line(ink, 8, 58, 30, 69, 30);
      line(red, 6, 58, 30, 69, 30);
      box(59, 28, 5, 7, white);
      oval(66, 30, 4, 4, ink);
      oval(66, 30, 3, 3, green);
    });
  }
  c.restore();
  // Curled runners under the lacquered side panel.
  for (const x of [19, 58]) {
    line(ink, 5, x, 46, x - 4, 54);
    line(gold, 3, x, 46, x - 4, 54);
  }
  const runner = [4, 54, 69, 54, 78, 50, 82, 44, 81, 39, 76, 38, 74, 41, 77, 43];
  line(ink, 5, ...runner);
  line(gold, 3, ...runner);
  line(highlight, 1, ...runner);
  shape(dark, 4, 25, 12, 25, 24, 34, 58, 36, 71, 27, 78, 28, 75, 38, 66, 47, 19, 48, 10, 40);
  shape(body, 6, 26, 12, 26, 24, 34, 60, 35, 73, 28, 76, 29, 70, 37, 62, 44, 18, 44, 12, 38);
  line(gold, 3, 3, 25, 11, 25, 23, 34, 59, 35, 72, 27, 78, 28);
  line(highlight, 1, 3, 24, 12, 24, 24, 33, 59, 34, 72, 26, 78, 27);
  line(gold, 2, 15, 43, 20, 47, 64, 46, 71, 40);
  for (const x of [22, 30, 54, 62]) box(x, 39, 3, 2, highlight);
  if (ice) {
    for (const x of [25, 31, 50, 58]) shape('#70eafa', x, 47, x + 4, 47, x + 2, 52);
    for (let i = 0; i < 3; i++) {
      const dx = 7 * Math.cos((i * Math.PI) / 3),
        dy = 7 * Math.sin((i * Math.PI) / 3);
      line(white, 2, 42 - dx, 40 - dy, 42 + dx, 40 + dy);
    }
  } else {
    shape(gold, 42, 33, 44, 38, 50, 38, 45, 42, 47, 47, 42, 44, 37, 47, 39, 42, 34, 38, 40, 38);
    box(41, 39, 3, 3, highlight);
  }
  return img;
}

export function createAircraft() {
  const cache = new Map();
  function sprite(kind, color, driver, species, frame = 0, job) {
    const accent = color === 'white' || color === '#75faff' ? color : null;
    const key = (driver || (species ? species + accent : (job ?? kind) + color)) + ':' + frame;
    if (!cache.has(key)) {
      const palette = [
        { w: '#f7ffff', s: '#aacced', l: '#496699', b: '#132551', c: color, a: '#2288b8' },
        { w: '#fff8eb', s: '#ffce87', l: color, b: '#3b1832', a: '#b86a36', g: '#ffdb83' },
        { w: '#d4ffde', s: '#136251', l: color, b: '#162637', a: '#ff544e', g: '#ffd75c' },
        { w: '#efffff', s: '#197357', l: color, b: '#4d273b', a: '#fc3154', g: '#ffd665' },
        null,
        { w: '#f5ffe7', s: color, l: '#279989', b: '#17304f', c: '#a2ffc3', a: color },
      ][kind];
      const img = job
        ? jobSprite(job, color)
        : driver
          ? bossSprite(driver, frame)
          : species
            ? character(species, frame, accent)
            : build(kind, palette, frame);
      const shade = document.createElement('canvas');
      shade.width = img.width;
      shade.height = img.height;
      const c = shade.getContext('2d');
      c.drawImage(img, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#01091c78';
      c.fillRect(0, 0, img.width, img.height);
      cache.set(key, { img, shade });
    }
    return cache.get(key);
  }
  function blit(c, { img, shade }, width, height, bank, lit) {
    c.rotate(bank * 0.13);
    c.scale(1 - Math.abs(bank) * 0.2, 1);
    c.imageSmoothingEnabled = false;
    c.drawImage(
      shade,
      Math.min(width * 0.42, 15) - width * 0.47,
      Math.min(height * 0.78, 30) - height * 0.42,
      width * 0.94,
      height * 0.84
    );
    c.drawImage(img, -width / 2, -height / 2, width, height);
    if (lit) {
      c.globalCompositeOperation = 'lighter';
      c.drawImage(img, -width / 2, -height / 2, width, height);
    }
  }
  function fighter(c, o, color, w, h, reduced, elapsed) {
    const frame = reduced
      ? 0
      : Math.floor(elapsed * 10 + (o.phase ?? 0) * 2 + (o.harness === 1 ? 4 : 0)) % 8;
    const width = o.w * w * (o.kind === 4 ? 1.06 : 1.16),
      height = o.h * h;
    const bank = reduced || o.kind >= 4 ? 0 : o.bank || 0;

    if (o.harness) {
      c.strokeStyle = '#50ffab';
      c.lineWidth = w * 0.004;
      c.fillStyle = '#094b4588';
      c.beginPath();
      c.arc(0, 0, width * 0.56, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    const spriteKind = o.escort ?? o.kind;
    const scale = o.driver ? 1 : o.species ? 1.12 : 1.16;
    blit(
      c,
      sprite(spriteKind, color, o.driver, o.species, frame),
      width * scale,
      height * scale,
      -bank,
      !reduced && o.hitFlash > 0.45
    );
  }
  function pilot(c, g, paint, dpr, reduced) {
    const { p } = g,
      bank = reduced ? 0 : p.bank;
    c.save();
    c.translate(p.x * 432 * dpr, p.y * 768 * dpr);
    c.scale(dpr, dpr);

    const job = g.pilot.active ? g.pilot.job.id : null;
    const span = [36, 42, 30, 38][g.ship] * (job === 'guardian' ? 1.2 : job === 'bard' ? 1.09 : 1);
    const height = job === 'ranger' ? 42 : 36;
    const thrust = reduced ? 12 : 14 + g.flash * 6 + Math.sin(g.elapsed * 45) * 3;
    for (const side of [-1, 1]) {
      const x = side * span * 0.133;
      c.save();
      c.translate(x, height / 2 - 4);
      c.rotate(bank * 0.33);
      for (const [color, r, len] of [
        ['#1687ff77', 4, thrust * 1.6],
        [paint, 2.5, thrust],
        ['#fff', 1.4, thrust * 0.64],
      ]) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(-r, 0);
        c.lineTo(r, 0);
        c.lineTo(0, len);
        c.fill();
      }
      c.restore();
      for (let j = 0; j < Math.min(4, Math.floor(g.level / 2)); j++) {
        c.fillStyle = ['#94faff', '#fff28c', '#ff76b5', '#e7c2ff'][j];
        c.fillRect(side * (span * 0.47 + j * 2) - 1, 4 - j * 2, 2, 9);
      }
    }
    blit(
      c,
      sprite(0, p.hitFlash && !reduced ? '#ff5362' : paint, null, null, 0, job),
      span,
      height,
      bank,
      p.immune && !reduced && Math.sin(g.elapsed * 30) > 0
    );
    c.restore();
  }
  return { fighter, pilot };
}
