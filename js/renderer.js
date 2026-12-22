import { createSky, badges, roles, effects } from './space.js';
import { clamp } from './combat.js';
import { createBloom } from './bloom.js';

export function createRenderer(canvas, overlay) {
  const sky = createSky();
  const ctx = canvas.getContext('2d', { alpha: false });
  const display = createBloom(overlay);
  const QUALITY_PRESETS = {
    fast: { lightW: 90, lightH: 160, dprCap: 1, lights: 5 },
    balanced: { lightW: 126, lightH: 224, dprCap: 1.25, lights: 10 },
    ultra: { lightW: 162, lightH: 288, dprCap: 1.5, lights: 20 },
  };
  let state, player, p, invaders, bunkers, bullets, saucer, explosions, sparks, flares;
  let reduced,
    contrast,
    flash,
    paint,
    frame = 0;
  let quality = 'balanced',
    lastQuality,
    slow = 0,
    fast = 0;
  const tiles = new WeakMap();
  function makeRayLUT(count) {
    const cos = new Float32Array(count);
    const sin = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      cos[i] = dx;
      sin[i] = dy;
    }
    return { count, cos, sin };
  }

  const LUT_MAJOR = makeRayLUT(48); // Flares, explosions, saucer
  const LUT_MINOR = makeRayLUT(28); // Bullets, muzzle flashes
  const rayPts = new Float32Array(64 * 2);
  // Dedicated offscreen low-res lightmap canvas (zero ctx.clip!)
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = QUALITY_PRESETS.balanced.lightW;
  lightCanvas.height = QUALITY_PRESETS.balanced.lightH;
  const lightCtx = lightCanvas.getContext('2d', { alpha: false });
  const tex = {};
  function buildProceduralTextures() {
    // 1. Deep Orbital Deck / Hull Plating
    const hc = document.createElement('canvas');
    hc.width = 256;
    hc.height = 256;
    const hctx = hc.getContext('2d');
    hctx.fillStyle = '#182235';
    hctx.fillRect(0, 0, 256, 256);

    // Brushed slate-titanium horizontal grain
    for (let y = 0; y < 256; y += 2) {
      hctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      hctx.fillRect(0, y, 256, 1);
    }

    // Recessed girder seams & beveled plates
    const tiles = [
      [0, 0, 128, 128],
      [128, 0, 128, 128],
      [0, 128, 128, 128],
      [128, 128, 128, 128],
    ];
    for (let i = 0; i < tiles.length; i++) {
      const [x, y, w, h] = tiles[i];
      hctx.strokeStyle = 'rgba(3, 6, 12, 0.85)';
      hctx.lineWidth = 3;
      hctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
      hctx.strokeStyle = 'rgba(180, 220, 255, 0.16)';
      hctx.lineWidth = 1;
      hctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

      // Micro-rivets at corners
      const rv = [
        [x + 10, y + 10],
        [x + w - 10, y + 10],
        [x + 10, y + h - 10],
        [x + w - 10, y + h - 10],
      ];
      for (let r = 0; r < 4; r++) {
        hctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        hctx.beginPath();
        hctx.arc(rv[r][0] + 0.8, rv[r][1] + 0.8, 2.2, 0, Math.PI * 2);
        hctx.fill();
        hctx.fillStyle = 'rgba(195, 230, 255, 0.28)';
        hctx.beginPath();
        hctx.arc(rv[r][0], rv[r][1], 1.7, 0, Math.PI * 2);
        hctx.fill();
      }
    }

    // Subtle glowing circuit traces
    hctx.strokeStyle = 'rgba(0, 245, 255, 0.16)';
    hctx.lineWidth = 1.2;
    hctx.beginPath();
    hctx.moveTo(24, 64);
    hctx.lineTo(72, 64);
    hctx.lineTo(92, 84);
    hctx.lineTo(128, 84);
    hctx.moveTo(160, 20);
    hctx.lineTo(160, 58);
    hctx.lineTo(188, 86);
    hctx.lineTo(232, 86);
    hctx.moveTo(40, 196);
    hctx.lineTo(110, 196);
    hctx.lineTo(136, 170);
    hctx.lineTo(220, 170);
    hctx.stroke();
    tex.hull = hc;
  }
  function ensurePatterns(ctx) {
    if (!tex.hull) buildProceduralTextures();
    if (!tex.patHull) {
      tex.patHull = ctx.createPattern(tex.hull, 'repeat');
    }
  }
  const stars = [];
  for (let i = 0; i < 70; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      layer: (i % 3) + 1,
      size: 0.9 + (i % 3) * 0.65,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  // Occupancy, Manhattan distance transform and three radiance intervals.
  // Each coarser layer doubles angular resolution and halves spatial resolution.
  const W = 60,
    H = 96,
    N = W * H,
    dist = new Uint16Array(N),
    mat = new Uint8Array(N);
  const bounce = document.createElement('canvas');
  bounce.width = W;
  bounce.height = H;
  const bc = bounce.getContext('2d', { willReadFrequently: true }),
    image = bc.createImageData(W, H);
  const layers = [8, 16, 32].map((r, k) => ({
    r,
    w: W >> k,
    h: H >> k,
    lut: makeRayLUT(r),
    data: new Float32Array((N >> (2 * k)) * r * 3),
  }));
  function field() {
    dist.fill(256);
    mat.fill(0);
    function fill(o, m) {
      for (let y = Math.max(0, Math.floor(o.y * H)); y < Math.min(H, Math.ceil((o.y + o.h) * H)); y++)
        for (
          let x = Math.max(0, Math.floor(o.x * W));
          x < Math.min(W, Math.ceil((o.x + o.w) * W));
          x++
        ) {
          if (
            o.cells &&
            !o.cells[
              clamp(Math.floor((((y + 0.5) / H - o.y) / o.h) * 24), 0, 23) * 48 +
                clamp(Math.floor((((x + 0.5) / W - o.x) / o.w) * 48), 0, 47)
            ]
          )
            continue;
          mat[y * W + x] = m;
          dist[y * W + x] = 0;
        }
    }
    for (const o of bunkers) fill(o, 1);
    for (const o of invaders) fill(o, 2);
    if (saucer.active) fill(saucer, 2);
    for (let i = 0; i < N; i++)
      dist[i] = Math.min(dist[i], 1 + Math.min(i % W ? dist[i - 1] : 256, i >= W ? dist[i - W] : 256));
    for (let i = N - 1; i >= 0; i--)
      dist[i] = Math.min(
        dist[i],
        1 + Math.min(i % W < W - 1 ? dist[i + 1] : 256, i < N - W ? dist[i + W] : 256)
      );
  }
  function castVisibility(x, y, r, lut) {
    for (let i = 0; i < lut.count; i++) {
      let t = 0.003,
        inside = true;
      const dx = lut.cos[i],
        dy = (lut.sin[i] * 9) / 16;
      while (t < r) {
        const u = (x + t * dx) * W,
          v = (y + t * dy) * H;
        if (u < 0 || u >= W || v < 0 || v >= H) {
          t = r;
          break;
        }
        const d = dist[(v | 0) * W + (u | 0)];
        if (!d && !inside) break;
        if (d) inside = false;
        t += Math.max(0.5, (d - 1) * 0.7) / H;
      }
      rayPts[i * 2] = x + dx * Math.min(r, t);
      rayPts[i * 2 + 1] = y + dy * Math.min(r, t);
    }
  }
  function indirect() {
    bc.drawImage(lightCanvas, 0, 0, W, H);
    const src = bc.getImageData(0, 0, W, H).data,
      out = image.data;
    const bounds = [0, 4, 12, 34];
    for (let k = 2; k >= 0; k--) {
      const { r, w, h, lut, data } = layers[k],
        parent = layers[k + 1],
        scale = 1 << k;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const base = (y * w + x) * r * 3;
          for (let j = 0; j < r; j++) {
            const a = base + j * 3;
            let t = bounds[k] + 0.55,
              found = -1;
            while (t < bounds[k + 1]) {
              const u = (x + 0.5) * scale + lut.cos[j] * t,
                v = (y + 0.5) * scale + lut.sin[j] * t;
              if (u < 0 || u >= W || v < 0 || v >= H) break;
              const cell = (u | 0) + (v | 0) * W;
              if (!dist[cell]) {
                found = cell;
                break;
              }
              t += Math.max(0.8, (dist[cell] - 1) * 0.7);
            }
            const prev = parent ? (((y >> 1) * parent.w + (x >> 1)) * parent.r + j * 2) * 3 : 0;
            for (let c = 0; c < 3; c++) {
              if (found >= 0)
                data[a + c] =
                  (src[found * 4 + c] * (mat[found] === 1 ? (c ? 1 : 0.4) : c === 1 ? 0.5 : 1)) /
                  (1 + t * 0.09);
              else
                data[a + c] = parent?.data
                  ? (parent.data[prev + c] + parent.data[prev + c + 3]) * 0.5
                  : 0;
            }
          }
          if (k === 0) {
            const f = (y * w + x) * 4;
            for (let c = 0; c < 3; c++) {
              let sum = 0;
              for (let j = 0; j < r; j++) sum += data[base + j * 3 + c];
              out[f + c] = (sum * 1.35) / r;
            }
            out[f + 3] = 255;
          }
        }
    }
    bc.putImageData(image, 0, 0);
  }

  function drawLightPoly(lctx, ox, oy, maxDist, lut, r, g, b, alpha, lw, lh) {
    castVisibility(ox, oy, maxDist, lut);
    const sx = ox * lw;
    const sy = oy * lh;
    const rad = Math.max(3, maxDist * lw);
    const grad = lctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${Math.min(1, alpha)})`);
    grad.addColorStop(0.35, `rgba(${r},${g},${b},${Math.min(1, alpha * 0.56)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    lctx.fillStyle = grad;
    lctx.beginPath();
    const count = lut.count;
    for (let i = 0; i < count; i++) {
      const px = rayPts[i * 2] * lw;
      const py = rayPts[i * 2 + 1] * lh;
      if (i === 0) lctx.moveTo(px, py);
      else lctx.lineTo(px, py);
    }
    lctx.closePath();
    lctx.fill();
  }

  const colors = ['', '#44eaff', '#ff437c', '#ffbe54', '#ff3964', '#45ffbe'];
  function enemy(o, w, h) {
    const x = (o.x + o.w / 2) * w,
      y = (o.y + o.h / 2) * h,
      k = o.kind,
      c = roles[o.role] || colors[k];
    if (o.vanish > 0) return;
    ctx.save();
    if (o.warn > 0) {
      ctx.strokeStyle = '#ff427a';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 7]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(k === 2 ? x : o.target * w, p.y * h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.translate(x, y);
    const unit = Math.min((o.w * w) / 35, (o.h * h) / 24);
    ctx.scale(unit, Math.min(unit * 1.55, (o.h * h) / 28));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const glow = contrast ? '#fff' : o.chill ? '#b4ffff' : c;
    const steel = ctx.createLinearGradient(0, -14, 0, 14);
    steel.addColorStop(0, c);
    steel.addColorStop(0.42, '#263659');
    steel.addColorStop(0.56, '#080e28');
    steel.addColorStop(1, '#3b5174');
    function line(a, s = glow, l = 1.7, f) {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      for (let i = 2; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]);
      if (f) {
        ctx.closePath();
        ctx.fillStyle = o.hitFlash && !reduced ? 'white' : f;
        ctx.fill();
      }
      ctx.lineWidth = l;
      ctx.strokeStyle = s;
      ctx.stroke();
    }
    function dot(x, y, r, f) {
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    }
    ctx.shadowColor = c;
    ctx.shadowBlur = reduced ? 2 : 5 + flash * 4;
    if (k === 1) {
      // Orbital bauble with stabilizer fins
      dot(0, 1, 11, glow);
      dot(0, 1, 9.7, steel);
      line([-3, -10, -3, -14, 3, -14, 3, -10]);
      line([-10, 3, -5, 0, 0, 4, 5, 0, 10, 3]);
      dot(-3, -5, 2, 'white');
      for (const d of [-1, 1]) line([d * 11, 0, d * 18, -5, d * 15, 5, d * 11, 6]);
    } else if (k === 2 || k === 5) {
      line([-14, -8, 14, -8, 12, 11, -12, 11], glow, 1.5, steel);
      line([0, 10, 0, -8, -8, -14, -9, -10, 0, -8, 8, -14, 9, -10, 0, -8], '#fff4bf', 2);
      line([-15, -4, 15, -4], glow, 3);
      line([-7, 2, -3, 4], glow, 2);
      line([7, 2, 3, 4], glow, 2);
    } else if (k === 3) {
      for (const d of [-1, 1]) {
        line([6 * d, -4, 14 * d, -9, 15 * d, -16]);
        line([14 * d, -9, 19 * d, -10, 20 * d, -14]);
        line([9 * d, 0, 17 * d, -3, 14 * d, 3, 8 * d, 4], glow, 1, steel);
      }
      line([-10, -5, 10, -5, 5, 10, 0, 13, -5, 10], glow, 1.4, steel);
      line([-7, -1, -3, 1, 3, 1, 7, -1], '#9efaff', 2);
      dot(0, 8, 3.8, '#ff1544');
      dot(-1, 7, 1, 'white');
    } else {
      for (const d of [-1, 1])
        line([9 * d, -4, 18 * d, -7, 20 * d, 5, 14 * d, 4, 12 * d, 9], glow, 1, steel);
      line([-12, -5, -6, -16, 5, -18, 14, -11, 5, -12, 10, -5], c, 1, '#b10b3c');
      dot(14, -11, 2, 'white');
      line([-10, -5, 10, -5, 10, 5, 6, 12, 0, 17, -6, 12, -10, 5], '#cef9ff', 1, steel);
      line([-12, -5, 11, -5], 'white', 2.4);
      line([-8, -1, -3, 1, 3, 1, 8, -1], c, 2.4);
      line([-9, 4, -4, 8, 0, 5, 4, 8, 9, 4], 'white', 2);
      dot(0, 11, 1.8, '#44ffee');
      line([-18, 21, 18, 21], '#472641', 2);
      line([-18, 21, -18 + (36 * o.hp) / o.maxHp, 21], c, 2);
    }
    ctx.restore();
  }
  function details(w, h) {
    ctx.globalCompositeOperation = 'source-over';
    for (const o of bunkers) {
      if (!tiles.has(o) || o.dirty) {
        const tile = tiles.get(o) || document.createElement('canvas');
        tile.width = 48;
        tile.height = 24;
        const tc = tile.getContext('2d');
        for (let i = 0; i < 1152; i++)
          if (o.cells[i]) {
            const u = i % 48,
              v = (i / 48) | 0;
            tc.fillStyle = !o.cells[i - 48]
              ? '#aaffff'
              : o.cells[i] === 2
                ? '#2fb7cd'
                : v % 6 === 0 || u % 12 === 0
                  ? '#142239'
                  : (u + v) % 13 === 0
                    ? '#e85079'
                    : '#285271';
            tc.fillRect(u, v, 1, 1);
          }
        tiles.set(o, tile);
        o.dirty = false;
      }
      ctx.imageSmoothingEnabled = false;
      const build = reduced ? 1 : 1 - state.entrance / 1.35;
      if (build > 0)
        ctx.drawImage(tiles.get(o), 0, 0, 48, 24 * build, o.x * w, o.y * h, o.w * w, o.h * h * build);
      ctx.imageSmoothingEnabled = true;
    }
    for (const arc of state.arcs) {
      ctx.strokeStyle = '#e2c2ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo((arc.from.x + arc.from.w / 2) * w, (arc.from.y + 0.016) * h);
      ctx.lineTo((arc.to.x + arc.to.w / 2) * w, (arc.to.y + 0.016) * h);
      ctx.stroke();
    }
    for (let i = 0; i < p.drones; i++) {
      ctx.fillStyle = paint;
      ctx.fillRect((p.x + (i ? -0.045 : 0.045)) * w - 4, p.y * h - 6, 8, 12);
    }
    for (const o of invaders) enemy(o, w, h);
    badges(ctx, state, w, h);
    if (saucer.active) enemy({ ...saucer, kind: 5 }, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (p.shield > 0 || p.immune > 0) {
      ctx.strokeStyle = p.immune ? 'white' : '#38ffdf';
      ctx.globalAlpha = p.immune ? 1 : 0.2 + (0.55 * p.shield) / p.max;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x * w, p.y * h, w * 0.035, h * 0.032, 0, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    for (const b of bullets) {
      ctx.strokeStyle = b.hex;
      ctx.lineWidth = b.rail ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(b.x * w, b.y * h);
      ctx.lineTo((b.x - b.vx * 0.052) * w, (b.y - b.vy * 0.052) * h);
      ctx.stroke();
    }
    if (!reduced)
      for (const e of explosions) {
        ctx.globalAlpha = e.life * 0.75;
        ctx.strokeStyle = e.hex;
        ctx.beginPath();
        ctx.arc(e.x * w, e.y * h, (1 - e.life) * h * 0.079, 0, 7);
        ctx.stroke();
        for (let j = 0; j < 5; j++) {
          ctx.save();
          ctx.translate(e.x * w, e.y * h);
          ctx.rotate(j * 1.257 + e.age * 2);
          ctx.fillStyle = j % 2 ? e.hex : '#abdfff';
          ctx.fillRect(e.age * h * 0.18, 0, 5, 3);
          ctx.restore();
        }
      }
    ctx.restore();
  }

  function renderCanvas2D() {
    const q = QUALITY_PRESETS[quality];
    // Fixed internal resolution keeps geometry and particles identical on every screen.
    const dpr = q.dprCap;
    const w = Math.round(432 * dpr);
    const h = Math.round(768 * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ensurePatterns(ctx);
    ctx.save();
    if (!reduced && state.shake > 0) {
      const shake = Math.min(0.4, state.shake) * 8 * dpr;
      ctx.translate(Math.sin(state.elapsed * 83) * shake, Math.cos(state.elapsed * 113) * shake);
    }

    // -----------------------------------------------------------------------
    // PASS 1: Procedural Orbital Hull Deck, Parallax Stars, Bunkers & Invaders
    // -----------------------------------------------------------------------
    ctx.globalCompositeOperation = 'source-over';
    const scrollY = ((reduced ? 0 : state.elapsed) * 18 * dpr) % 256;
    ctx.save();
    ctx.translate(0, scrollY);
    ctx.fillStyle = tex.patHull;
    ctx.fillRect(0, -scrollY, w, h + 256);
    ctx.restore();

    // Parallax Starfield
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const tw = 0.45 + 0.55 * Math.sin(state.elapsed * 3.0 + st.twinkle);
      ctx.fillStyle = `rgba(190, 225, 255, ${(0.22 + st.layer * 0.14) * tw})`;
      ctx.fillRect(
        st.x * w,
        ((st.y + state.elapsed * 0.014 * st.layer) % 1) * h,
        st.size * dpr,
        st.size * dpr
      );
    }

    if (lightCanvas.width !== q.lightW) {
      lightCanvas.width = q.lightW;
      lightCanvas.height = q.lightH;
    }
    // -----------------------------------------------------------------------
    // PASS 2: Low-Res Offscreen Shadow-Casting Lightmap (Zero ctx.clip!)
    // -----------------------------------------------------------------------
    const lw = lightCanvas.width;
    const lh = lightCanvas.height;
    const amb = contrast ? 28 : 65;
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.fillStyle = `rgb(${Math.round(amb * 0.6)}, ${Math.round(amb * 0.85)}, ${Math.round(amb * 1.25)})`;
    lightCtx.fillRect(0, 0, lw, lh);
    lightCtx.globalCompositeOperation = 'lighter';

    const glowMul = reduced ? 0.52 : state.fever ? 1.8 : 1.28;

    // Player thruster + muzzle light
    drawLightPoly(
      lightCtx,
      player.x,
      player.y + 0.015,
      0.24,
      LUT_MINOR,
      0,
      210,
      255,
      0.52 * glowMul,
      lw,
      lh
    );
    if (player.muzzleFlash > 0.05) {
      drawLightPoly(
        lightCtx,
        player.x,
        player.y - 0.025,
        0.36,
        LUT_MINOR,
        Math.round(player.muzzleRgb[0] * 255),
        Math.round(player.muzzleRgb[1] * 255),
        Math.round(player.muzzleRgb[2] * 255),
        0.95 * player.muzzleFlash * glowMul,
        lw,
        lh
      );
    }

    // Prioritize recent projectiles when many are on screen.
    for (let i = bullets.length - 1; i >= Math.max(0, bullets.length - q.lights); i--) {
      const b = bullets[i];
      drawLightPoly(
        lightCtx,
        b.x,
        b.y,
        b.rad,
        LUT_MINOR,
        Math.round(b.rgb[0] * 255),
        Math.round(b.rgb[1] * 255),
        Math.round(b.rgb[2] * 255),
        0.78 * b.intensity * glowMul,
        lw,
        lh
      );
    }

    // Explosions cast radial god-rays through the swarm
    for (let i = 0; i < explosions.length; i++) {
      const ex = explosions[i];
      drawLightPoly(
        lightCtx,
        ex.x,
        ex.y,
        ex.radius,
        LUT_MAJOR,
        Math.round(ex.r * 255),
        Math.round(ex.g * 255),
        Math.round(ex.b * 255),
        1.15 * ex.life * glowMul,
        lw,
        lh
      );
    }

    // Command Saucer beacon
    if (saucer.active) {
      drawLightPoly(
        lightCtx,
        saucer.x + saucer.w * 0.5,
        saucer.y + saucer.h * 0.5,
        0.34,
        LUT_MINOR,
        255,
        195,
        45,
        0.72 * glowMul,
        lw,
        lh
      );
    }

    // Nova flares
    for (let i = 0; i < flares.length; i++) {
      const f = flares[i];
      drawLightPoly(
        lightCtx,
        f.x,
        f.y,
        0.85,
        LUT_MAJOR,
        Math.round(f.r * 255),
        Math.round(f.g * 255),
        Math.round(f.b * 255),
        1.35 * f.life * glowMul,
        lw,
        lh
      );
    }

    if (quality !== 'fast') {
      if (lastQuality !== quality || frame % (quality === 'ultra' ? 1 : 3) === 0) indirect();
      lightCtx.drawImage(bounce, 0, 0, lw, lh);
    }
    // -----------------------------------------------------------------------
    // PASS 3: Multiply Lightmap onto Textured World + Volumetric Bloom
    // -----------------------------------------------------------------------
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lightCanvas, 0, 0, w, h);
    sky(ctx, state, w, h, reduced, contrast);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = reduced ? 0.18 : 0.34;
    ctx.drawImage(lightCanvas, 0, 0, w, h);
    ctx.globalAlpha = 1.0;

    details(w, h);
    ctx.globalCompositeOperation = 'source-over';
    const px = player.x * w,
      py = player.y * h + (reduced ? 0 : player.muzzleFlash * 4 * dpr),
      pw = player.w * w,
      ph = player.h * h;
    ctx.fillStyle = !reduced && player.hitFlash > 0.1 ? '#ff4d6d' : paint;
    ctx.beginPath();
    ctx.moveTo(px, py - ph * 0.58);
    ctx.lineTo(px + pw * 0.52, py + ph * 0.48);
    ctx.lineTo(px + pw * 0.16, py + ph * 0.25);
    ctx.lineTo(px - pw * 0.16, py + ph * 0.25);
    ctx.lineTo(px - pw * 0.52, py + ph * 0.48);
    ctx.closePath();
    ctx.fill();

    // Side pods and weapon rails grow as the ship collects upgrades.
    for (const dir of [-1, 1]) {
      const wing = state.ship === 1 ? 0.63 : state.ship === 2 ? 0.35 : 0.49;
      ctx.fillStyle = paint;
      ctx.fillRect(
        px + dir * pw * wing - 1.6 * dpr,
        py - (state.ship === 3 ? 0.35 : 0.08) * ph,
        3.2 * dpr,
        0.53 * ph
      );
      for (let j = 0; j < Math.min(4, Math.floor(state.level / 2)); j++) {
        ctx.fillStyle = ['#94faff', '#fff28c', '#ff76b5', '#e7c2ff'][j];
        ctx.fillRect(
          px + dir * pw * (0.59 + j * 0.09) - dpr,
          py + ph * (0.21 - j * 0.06),
          2 * dpr,
          ph * 0.25
        );
      }
    }
    // Player Cockpit & Pulsing Thruster
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#00f5ff';
    ctx.beginPath();
    ctx.ellipse(px, py - ph * 0.1, pw * 0.11, ph * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    const thrustH = ph * (0.45 + 0.25 * Math.sin(state.elapsed * 32));
    ctx.fillStyle = 'rgba(0, 245, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.12, py + ph * 0.28);
    ctx.lineTo(px + pw * 0.12, py + ph * 0.28);
    ctx.lineTo(px, py + ph * 0.28 + thrustH);
    ctx.closePath();
    ctx.fill();

    // Crisp Glowing Ammunition Cores
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      const bx = b.x * w,
        by = b.y * h;
      ctx.fillStyle = b.hex;
      if (b.fromPlayer) {
        ctx.fillRect(bx - 2.2 * dpr, by - 9 * dpr, 4.4 * dpr, 18 * dpr);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 1.0 * dpr, by - 7 * dpr, 2.0 * dpr, 14 * dpr);
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, (b.hazard ? 6 : 4.6) * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 2.1 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Flying Glowing Sparks
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.hex;
      ctx.fillRect(sp.x * w, sp.y * h, sp.size * dpr, sp.size * dpr);
    }
    ctx.globalAlpha = 1.0;

    // Flare Shockwave Rings & Cores
    for (let i = 0; i < flares.length; i++) {
      const f = flares[i];
      const fx = f.x * w,
        fy = f.y * h;
      const ringR = Math.max(2, (0.03 + (1 - f.life) * 0.34) * Math.min(w, h));
      ctx.strokeStyle = f.hex;
      ctx.globalAlpha = Math.min(1, f.life * 0.9);
      ctx.lineWidth = Math.max(1.5, 2.8 * dpr * f.life);
      ctx.beginPath();
      ctx.arc(fx, fy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = f.life;
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(2, 10 * dpr * f.life), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    ctx.restore();
    effects(ctx, state, w, h, reduced);
  }
  return function render(game, settings, color, dt) {
    state = game;
    ({ p, invaders, bunkers, bullets, saucer, explosions, sparks, flares, flash } = game);
    player = p;
    ({ reduced, contrast } = settings);
    paint = color;
    if (settings.quality !== 'auto') quality = settings.quality;
    else if (game.screen === 'play') {
      slow = dt > 0.024 ? slow + dt : Math.max(0, slow - dt);
      fast = dt < 0.019 ? fast + dt : Math.max(0, fast - dt * 4);
      if (slow > 1 || fast > 8) {
        quality = slow > 1 ? 'fast' : 'balanced';
        slow = fast = 0;
      }
    }
    field();
    renderCanvas2D();
    display(
      canvas,
      settings.renderer !== 'Canvas2D' &&
        !reduced &&
        (settings.renderer === 'WebGPU' || quality !== 'fast')
    );
    frame++;
    lastQuality = quality;
    return quality;
  };
}
