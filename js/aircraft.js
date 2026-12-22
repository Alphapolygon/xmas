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
  [
    '       s   a',
    '  aa   s  aa',
    '  ll   l aa',
    ' ssslllsaaa',
    'swwssllasss',
    'wsllaasssl',
    'slaacccllb',
    'blccwssbb',
    'abclllsbb',
    'ablssslb',
    'lblbbbls',
    'blbsab l',
    'blbsa  l',
    'bbb    a',
    'ba',
    'a',
  ],
  [
    ' ss    ss',
    ' bb    ll',
    'lllssslsss',
    'sswwsssaass',
    'wwssaaccaal',
    'ssllaaalllb',
    'blbbbbssllb',
    'cclwwslbslb',
    'ccbslllbslb',
    'aabblsbbblb',
    'lll  b  bcb',
    'bsb  l  bcb',
    ' bb  l  blb',
    '     a   l',
  ],
  [
    '  aa    s',
    '  ll   sw',
    ' llsl  ww    a',
    'swssllsssl  sa',
    'wwslllaaassss',
    'wssaaaccasllb',
    'slacccllllbbl',
    'blclllssbb  l',
    'blbwwsllb   l',
    'blbssllbb   a',
    'clbbbbslb',
    'acllb blb',
    'lacl  blb',
    'bllb   l',
    'bbb    a',
    'blb',
    ' a',
  ],
  // Santa Prime's double nacelles, armored bow and hot reactor.
  [
    '    ccc    aa',
    '    aaa    aa',
    '   bllll  blll',
    '   bbbbl  bbbb',
    '  wslllllsllssw',
    ' wwsbblbsllsswws',
    'wsllbbllsllbllls',
    'slllllllsllbllbl    a',
    'llbbbbllsllbbbbl   ala',
    'llbbbblbssslbblss  ala',
    'bbbbbblblsllbblssl lal',
    'bblllbblblslbblssswlsl',
    'bblcllbllblslblsswwlsll',
    'blcccblssllslblsswllbbb',
    'blcwcblssslssllssllbccc',
    'blcccblswwssllssssblccc',
    'bblclbswwsslllsssblsbbb',
    'sbllbswwsbblblllblsslll',
    'wsbbswwsblclsslllssllls',
    'wwwwwwslblclllsswssllss',
    'sssssslbbblblswwssllsww',
    'bbbbbblaalbbssssslllsws',
    'cccccllaalsllblllblllsb',
    'aaccllbblwsllbblcblblbb',
    'bbblblllswslbbblcblblb',
    'lbbllsswsslbbbblbblblb',
    'sllsswwslbbaaabl  bblb',
    'wwswwsslbbballlb  bclb',
    'sswwsslb  lllsl    cl',
    'llsslllb  lsssl    bl',
    'sbllblb   sswsl    bl',
    'wsbbslb   blslb     l',
    'sswwsl    bblbb',
    'blssl      bcb',
    'blllb      bab',
    'bbbl       bab',
    'blb         a',
    'bcb',
    'bcb',
    ' a',
  ],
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
function build(rows, ink) {
  const canvas = document.createElement('canvas');
  const radius = Math.max(...rows.map((s) => s.length));
  canvas.width = radius * 2 + 1;
  canvas.height = rows.length + 2;
  const c = canvas.getContext('2d');
  for (const edge of [true, false]) {
    rows.forEach((row, y) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === ' ') continue;
        c.fillStyle = edge ? '#030a1c' : ink[row[i]];
        const d = edge ? 1 : 0;
        for (const x of [radius + i, radius - i]) c.fillRect(x - d, y + 1 - d, 1 + 2 * d, 1 + 2 * d);
      }
    });
  }
  return canvas;
}

export function createAircraft() {
  const cache = new Map();
  function sprite(kind, color) {
    const key = kind + color;
    if (!cache.has(key)) {
      const palette = [
        { w: '#f7ffff', s: '#aacced', l: '#496699', b: '#132551', c: color, a: '#2288b8' },
        { w: '#fff4ce', s: '#ffbc79', l: color, b: '#49204b', c: '#fff8b6', a: '#ff7141' },
        { w: '#e6f4ff', s: '#abbcff', l: color, b: '#372150', c: '#ffdbe7', a: '#f97abb' },
        { w: '#fff4ce', s: '#ffbc79', l: color, b: '#692249', c: '#fff8b6', a: '#ff7141' },
        { w: '#fffde6', s: '#c8c0d0', l: color, b: '#532147', c: '#ffdb65', a: '#fb6b28' },
        { w: '#f5ffe7', s: color, l: '#279989', b: '#17304f', c: '#a2ffc3', a: color },
      ][kind];
      const img = build(hulls[kind], palette);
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
  function fighter(c, o, color, w, h, reduced) {
    const width = o.w * w * (o.kind === 4 ? 1.06 : 1.16),
      height = o.h * h;
    const bank = reduced || o.kind >= 4 ? 0 : o.bank || 0;

    blit(c, sprite(o.kind, color), width, height, -bank, !reduced && o.hitFlash > 0.45);
  }
  function pilot(c, g, paint, dpr, reduced) {
    const { p } = g,
      bank = reduced ? 0 : p.bank;
    c.save();
    c.translate(p.x * 432 * dpr, p.y * 768 * dpr);
    c.scale(dpr, dpr);

    const span = [36, 42, 30, 38][g.ship];
    const thrust = reduced ? 12 : 14 + g.flash * 6 + Math.sin(g.elapsed * 45) * 3;
    for (const side of [-1, 1]) {
      const x = side * span * 0.133;
      c.save();
      c.translate(x, 14);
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
      sprite(0, p.hitFlash && !reduced ? '#ff5362' : paint),
      span,
      36,
      bank,
      p.immune && !reduced && Math.sin(g.elapsed * 30) > 0
    );
    c.restore();
  }
  return { fighter, pilot };
}
