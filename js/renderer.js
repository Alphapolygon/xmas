import { flightVolley } from './fleet.js';
import { createTerrain } from './terrain.js';
import { createAircraft } from './aircraft.js';
import { batteries, badges, roles, effects, specialEffects } from './space.js';
import { bossVolley, swayOffset } from './bosses.js';
import { createBloom } from './bloom.js';

export function createRenderer(canvas, overlay) {
  const terrain = createTerrain();
  const aircraft = createAircraft();
  const ctx = canvas.getContext('2d', { alpha: false });
  const display = createBloom(overlay);
  const QUALITY_PRESETS = {
    fast: { lightW: 90, lightH: 160, dprCap: 1, lights: 5 },
    balanced: { lightW: 126, lightH: 224, dprCap: 1.25, lights: 10 },
    ultra: { lightW: 162, lightH: 288, dprCap: 1.5, lights: 20 },
  };
  let state, player, p, invaders, bullets, saucer, explosions, sparks, flares;
  let reduced,
    contrast,
    paint,
    frame = 0;
  let quality = 'balanced',
    lastQuality,
    slow = 0,
    fast = 0;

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
  // Occupancy, Manhattan distance transform and three radiance intervals.
  // Each coarser layer doubles angular resolution and halves spatial resolution.
  const W = 60,
    H = 96,
    N = W * H,
    dist = new Uint16Array(N);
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
    function fill(o) {
      for (let y = Math.max(0, Math.floor(o.y * H)); y < Math.min(H, Math.ceil((o.y + o.h) * H)); y++)
        for (
          let x = Math.max(0, Math.floor(o.x * W));
          x < Math.min(W, Math.ceil((o.x + o.w) * W));
          x++
        ) {
          dist[y * W + x] = 0;
        }
    }
    for (const o of invaders) fill(o);
    for (const o of state.toys) fill(o);
    for (const o of state.defenses) if (o.hp > 0) fill(o);
    if (saucer.active) fill(saucer);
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
              if (found >= 0) data[a + c] = (src[found * 4 + c] * (c === 1 ? 0.5 : 1)) / (1 + t * 0.09);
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

  const colors = ['', '#ef3856', '#32cf91', '#25bf86', '#ff3964', '#45ffbe'];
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
      if (o.driver || o.species) {
        // Preview the real paths including the snow drift and cookie ricochet.
        ctx.globalAlpha = contrast ? 1 : 0.74;
        const plan = o.driver ? bossVolley(o, state.phase) : flightVolley(o);
        for (const shot of plan) {
          ctx.moveTo(shot.x * w, shot.y * h);
          for (let t = 0.04; t <= (o.driver === 'fairy' ? 0.55 : 1.04); t += 0.04) {
            let u = shot.x + t * shot.vx + swayOffset(shot, t);
            if (shot.bounces) u = 1 - Math.abs(1 - Math.abs(u));
            ctx.lineTo(u * w, (shot.y + t * shot.vy) * h);
          }
        }
      } else {
        ctx.moveTo(x, (o.y + o.h) * h);
        ctx.lineTo(k === 2 ? x : o.target * w, (o.targetY ?? p.y) * h);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    ctx.translate(x, y);
    aircraft.fighter(ctx, o, contrast ? 'white' : o.chill ? '#75faff' : c, w, h, reduced, state.elapsed);
    ctx.restore();
  }
  function details(w, h) {
    ctx.globalCompositeOperation = 'source-over';
    batteries(ctx, state, w, h, reduced, contrast);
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
      ctx.fillRect((p.x + (i ? -0.045 : 0.045)) * w - 4, (p.y - 0.024) * h - 6, 8, 12);
    }
    const flagship = invaders.find((o) => o.kind === 4);
    if (flagship) {
      ctx.save();
      ctx.strokeStyle = '#79ffcc';
      ctx.lineWidth = w * 0.004;
      ctx.globalAlpha = reduced ? 0.85 : 0.72 + state.flash * 0.28;
      for (const node of invaders)
        if (node.harness) {
          ctx.beginPath();
          const startX = (flagship.x + flagship.w * (0.5 + node.harness * 0.27)) * w;
          const startY = (flagship.y + flagship.h * 0.91) * h;
          const endX = (node.x + node.w / 2) * w;
          const endY = (node.y + node.h / 2) * h;
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(startX, endY, endX, endY);
          ctx.stroke();
        }
      ctx.restore();
    }
    for (const o of invaders) enemy(o, w, h);
    for (const o of state.toys) enemy(o, w, h);
    badges(ctx, state, w, h);
    if (saucer.active) enemy({ ...saucer, kind: 2 }, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (p.shield > 0 || p.immune > 0) {
      ctx.strokeStyle = p.immune ? 'white' : '#38ffdf';
      ctx.globalAlpha = p.immune ? 1 : 0.2 + (0.55 * p.shield) / p.max;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x * w, p.y * h, w * 0.05, h * 0.031, 0, 0, 7);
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

    ctx.save();
    if (!reduced && state.shake > 0) {
      const shake = Math.min(0.4, state.shake) * 8 * dpr;
      ctx.translate(Math.sin(state.elapsed * 83) * shake, Math.cos(state.elapsed * 113) * shake);
    }

    terrain(ctx, state, w, h, reduced, contrast);
    if (state.screen === 'menu') {
      ctx.restore();
      return;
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
    ctx.globalAlpha = 0.24;
    ctx.drawImage(lightCanvas, 0, 0, w, h);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = reduced ? 0.08 : 0.19;
    ctx.drawImage(lightCanvas, 0, 0, w, h);
    ctx.globalAlpha = 1.0;

    details(w, h);
    ctx.globalCompositeOperation = 'source-over';
    specialEffects(ctx, state, w, h, reduced);
    aircraft.pilot(ctx, state, paint, dpr, reduced);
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
      } else if (b.tower) {
        ctx.fillStyle = '#ff7e39';
        ctx.beginPath();
        ctx.arc(bx, by, 7 * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff9bf';
        ctx.fillRect(bx - 3 * dpr, by - 3 * dpr, 6 * dpr, 6 * dpr);
      } else if (b.driver === 'santa') {
        ctx.fillStyle = '#ff2554';
        ctx.fillRect(bx - 6 * dpr, by - 6 * dpr, 12 * dpr, 12 * dpr);
        ctx.fillStyle = '#fff4a8';
        ctx.fillRect(bx - dpr, by - 7 * dpr, 2 * dpr, 13 * dpr);
        ctx.fillRect(bx - 6 * dpr, by - 2 * dpr, 12 * dpr, 2 * dpr);
        for (const side of [-1, 1])
          ctx.fillRect(bx + (side * 3 - 1.5) * dpr, by - 8 * dpr, 3 * dpr, 2 * dpr);
      } else if (b.driver && b.driver !== 'frost') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = '#ff2554';
        ctx.lineWidth = 2;
        if (b.driver === 'ginger') {
          ctx.fillStyle = '#ffbf5b';
          ctx.beginPath();
          ctx.arc(0, 0, 6, 0, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#743044';
          for (const [x, y] of [
            [-3, -2],
            [1, -3],
            [0, 1],
          ])
            ctx.fillRect(x, y, 2, 2);
        } else if (b.driver === 'fairy') {
          ctx.fillStyle = '#fff3c9';
          ctx.beginPath();
          for (let j = 0; j < 10; j++) {
            const angle = (j * Math.PI) / 5 - Math.PI / 2,
              r = j % 2 ? 3.7 : 7;
            ctx.lineTo(r * Math.cos(angle), r * Math.sin(angle));
          }
          ctx.closePath();
          ctx.stroke();
          ctx.fill();
        } else {
          ctx.rotate(Math.atan2(b.vy * h, b.vx * w));
          ctx.fillStyle = b.driver === 'nutcracker' ? '#ffde64' : '#ff6238';
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(-4, -5);
          ctx.lineTo(-7, 0);
          ctx.lineTo(-4, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'white';
          ctx.fillRect(-3, -1, 6, 2);
        }
        ctx.restore();
      } else if (b.driver === 'frost' || b.species === 'snowman') {
        ctx.fillStyle = '#ff3373';
        ctx.beginPath();
        ctx.arc(bx, by, 6.8 * dpr, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#baf9ff';
        ctx.beginPath();
        ctx.arc(bx, by, 4.8 * dpr, 0, 7);
        ctx.fill();
        ctx.fillStyle = 'white';
        ctx.fillRect(bx - 3 * dpr, by - 3 * dpr, 4 * dpr, 4 * dpr);
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, (b.hazard ? 6 : b.ground ? 5.6 : 4.6) * dpr, 0, Math.PI * 2);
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
    ({ p, invaders, bullets, saucer, explosions, sparks, flares } = game);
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
    if (game.screen !== 'menu') field();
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
