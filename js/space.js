import { seeded } from './routes.js';
import { items, hints } from './loot.js';
import { upgrades } from './combat.js';

const tau = Math.PI * 2;
const palette = ['#4aa3ff', '#1ce1b6', '#f09d54', '#89c7ff', '#b086ff', '#ff497d'];
function ring(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
}
function glow(c, x, y, r, color) {
  const grd = c.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, color);
  grd.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = grd;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function backdrop(id) {
  const layer = document.createElement('canvas');
  layer.width = 648;
  layer.height = 1152;
  const c = layer.getContext('2d'),
    rng = seeded('sky' + id);
  c.scale(1.5, 1.5);
  const tint = palette[id];
  glow(c, 65, 344, 315, tint + '41');
  glow(c, 396, 468, 237, '#9b60fe47');
  for (let i = 0; i < 470; i++) {
    const x = rng() * 432,
      y = rng() * 768;
    c.fillStyle = ['#ffffff50', '#78dbef65', '#bda8ff55'][i % 3];
    c.fillRect(x, y, 1, 1);
    if (i % 27 === 0) glow(c, x, y, 5, tint + '88');
  }
  if (id === 0 || id === 1 || id === 3) {
    // A narrow sunlit rim and cloud bands follow the planet's curvature.
    const x = id === 3 ? 363 : 130,
      y = id === 3 ? 350 : 1060,
      r = id === 3 ? 114 : 623;
    const limb = c.createRadialGradient(x, y, 0, x, y, r + 50);
    for (const [at, color] of [
      [0, '#000513'],
      [0.76, '#040d29'],
      [0.92, '#103158'],
      [0.98, '#2778b0'],
      [0.995, '#8de1ff'],
      [1, tint + '44'],
    ])
      limb.addColorStop((at * r) / (r + 50), color);
    limb.addColorStop(1, tint + '00');
    c.fillStyle = limb;
    c.fillRect(0, 0, 432, 768);
    c.save();
    ring(c, x, y, r - 2);
    c.clip();
    for (let i = 0; i < 130; i++) {
      const a = 4 + rng() * 1.45;
      c.strokeStyle = i % 2 ? '#bceaff20' : '#061c3830';
      c.lineWidth = rng() * 3;
      c.beginPath();
      c.arc(x, y, r - rng() * Math.min(120, r * 0.8), a, a + rng() * 0.19);
      c.stroke();
    }
    for (let i = 0; i < 35; i++) {
      const u = rng() * 432,
        v = 475 + rng() * 175;
      for (let j = 0; j < 20; j++) {
        c.fillStyle = '#ffcb7577';
        c.fillRect(u + (rng() - 0.5) * 35, v + (rng() - 0.5) * 14, 1.2, 1.1);
      }
    }
    c.restore();
  }
  if (id === 1) {
    for (let k = 0; k < 3; k++) {
      const gradient = c.createLinearGradient(0, 190, 0, 480);
      gradient.addColorStop(0, '#0aedc400');
      gradient.addColorStop(0.6, k === 0 ? '#64ffd56a' : '#5f76f854');
      gradient.addColorStop(1, '#23ffd000');
      c.fillStyle = gradient;
      for (let x = 0; x < 432; x += 2) {
        const y = 375 + Math.sin(k + x * 0.012) * 56 + Math.cos(x * 0.033) * 13;
        c.fillRect(x, y - 160 + rng() * 30, 2, 160);
      }
    }
  }
  if (id === 2 || id === 5) {
    c.translate(216, 350);
    glow(c, 0, 0, 190, tint + '8a');
    for (let i = 0; i < 11; i++) {
      c.rotate(i * 0.53);
      c.strokeStyle = tint + (i % 2 ? '44' : '75');
      c.lineWidth = i % 3 === 0 ? 10 : 2;
      c.setLineDash([rng() * 56 + 12, rng() * 34 + 7]);
      ring(c, 0, 0, 23 + i * 19);
      c.stroke();
    }
    c.setLineDash([]);
    if (id === 2)
      for (let j = 0; j < 6; j++) {
        c.rotate(tau / 6);
        c.fillStyle = '#233449';
        c.fillRect(-8, 50, 16, 158);
        c.fillStyle = '#ffb665aa';
        c.fillRect(-3, 151, 6, 46);
      }
  }
  return layer;
}

export function createSky() {
  let last, layer;
  return (ctx, g, w, h, reduced, contrast) => {
    const id = [0, 0, 0, 1, 1, 2, 3, 3, 4, 4, 5][g.stage];
    if (last !== id) {
      layer = backdrop(id);
      last = id;
    }
    const time = reduced ? 0 : g.elapsed,
      beat = reduced ? 0 : g.flash;
    ctx.save();
    ctx.scale(w / 432, h / 768);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = contrast ? 0.32 : 0.74;
    ctx.drawImage(layer, -3 + Math.sin(time * 0.06) * 3, -5 + Math.cos(time * 0.12) * 5, 438, 778);
    ctx.globalAlpha = 0.6;
    if (id === 3) {
      for (let i = 0; i < 26; i++) {
        const x = ((83 * i + time * 5) % 480) - 24,
          y = ((i * 139 + time * (7 + (i % 5))) % 824) - 28;
        ctx.fillStyle = '#193957';
        ctx.strokeStyle = '#497797';
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const a = (j * tau) / 8 + time * 0.12,
            r = 4 + ((i * 3 + j * 5) % 12);
          ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    if (id === 4 || g.fever) {
      for (let i = 0; i < 88; i++) {
        const a = i * 2.4,
          r = 22 + ((i * 37 + time * 79) % 410);
        const dx = Math.cos(a),
          dy = Math.sin(a);
        ctx.strokeStyle = g.fever ? '#fc7fe66a' : '#8c72ef80';
        ctx.beginPath();
        ctx.moveTo(216 + dx * r, 340 + dy * r);
        ctx.lineTo(216 + dx * r * 1.14, 340 + dy * r * 1.14);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.24 + beat * 0.24;
    const color = g.fever ? '#ff51c9' : palette[id];
    glow(ctx, 216, 382, 210, color + '7e');
    if (id === 5 || g.fever) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ring(ctx, 216, 350, 45 + beat * 30);
      ctx.stroke();
    }
    ctx.restore();
  };
}

export const roles = {
  guard: '#60ffed',
  bomb: '#ff8a40',
  elf: '#bb96ff',
  thief: '#ff6eae',
  ram: '#ff4949',
  ace: '#ffda56',
};
export function badges(c, g, w, h) {
  c.save();
  c.scale(w / 432, h / 768);
  c.textAlign = 'center';
  c.font = 'bold 14px monospace';
  for (const t of g.trains) {
    c.lineWidth = 2;
    c.strokeStyle = '#7edff597';
    c.beginPath();
    for (const o of t.members) c.lineTo((o.x + o.w / 2) * 432, (o.y + o.h / 2) * 768);
    c.stroke();
    const head = t.members[0];
    c.strokeStyle = '#ffd776';
    ring(c, (head.x + head.w / 2) * 432, (head.y + head.h / 2) * 768, 16);
    c.stroke();
  }
  for (const o of g.invaders) {
    if (!o.role && !o.block) continue;
    const x = (o.x + o.w / 2) * 432,
      y = (o.y + o.h / 2) * 768;
    c.strokeStyle = roles[o.role] || '#75f9e9';
    if (o.role === 'guard' || o.block > 0) {
      if (o.role === 'guard') {
        c.fillStyle = '#0fffea0d';
        c.beginPath();
        c.ellipse(x, y, 58, 104, 0, 0, tau);
        c.fill();
        c.strokeStyle = '#66f8ff55';
        c.stroke();
        c.strokeStyle = roles.guard;
      }
      ring(c, x, y, 18);
      c.stroke();
    }
    if (o.ramming) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(o.aim * 432, g.p.y * 768);
      c.stroke();
    }
    if (o.role) {
      c.fillStyle = roles[o.role];
      c.fillText({ guard: '◇', bomb: '✹', elf: '✧', thief: '↓', ram: '»', ace: '♛' }[o.role], x, y - 15);
    }
  }
  c.restore();
}

export function effects(ctx, g, w, h, reduced) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.scale(w / 432, h / 768);
  if (g.bass) {
    const { x, y, age } = g.bass;
    ctx.globalAlpha = (1 - age / 0.24) * (reduced ? 0.28 : 0.78);
    ctx.strokeStyle = '#55ffe0';
    ctx.lineWidth = 2;
    ring(ctx, x * 432, y * 768, reduced ? 92 : age * 400);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (g.rise > 0) {
    const rise = Math.min(1, g.rise * 3);
    const color = g.bossCharge || g.invaders.some((o) => o.burst) ? '#ff557d' : '#6defff';
    ctx.fillStyle = color;
    ctx.globalAlpha = rise * 0.65;
    for (const x of [3, 426]) ctx.fillRect(x, 768 * 0.72, 3, -(reduced ? 154 : (1.6 - g.rise) * 214));
    ctx.globalAlpha = 1;
  }
  if (g.p.parry > 0) {
    ctx.globalAlpha = g.p.parry / 0.3;
    ctx.strokeStyle = '#7bf4ff';
    ctx.lineWidth = 2;
    ring(ctx, g.p.x * 432, g.p.y * 768, reduced ? 122 : 122 * (1 - g.p.parry / 0.3));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!reduced)
    for (const f of g.fragments) {
      ctx.save();
      ctx.translate(f.x * 432, f.y * 768);
      ctx.rotate(f.angle);
      ctx.globalAlpha = f.life;
      ctx.fillStyle = '#f6a778';
      ctx.fillRect(-3, -1, 6, 2);
      ctx.restore();
    }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const d of g.loot) {
    const x = d.x * 432,
      y = d.y * 768;
    if (d.type === -1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.785);
      ctx.fillStyle = '#ffdf86';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
      continue;
    }
    const [, icon, color] = items[d.type];
    glow(ctx, x, y, 26, color + '99');
    ctx.fillStyle = '#071027';
    ring(ctx, x, y, 13);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.font = 'bold 17px system-ui';
    ctx.fillStyle = color;
    ctx.fillText(icon, x, y);
  }
  for (const t of g.texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = t.color;
    ctx.strokeStyle = '#04142a';
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x * 432, t.y * 768);
    ctx.fillText(t.text, t.x * 432, t.y * 768);
  }
  ctx.globalAlpha = 1;
  if (g.refit) {
    const { options, lanes, y } = g.refit;
    const nearest = Math.max(0, Math.min(2, Math.round((g.p.x - 0.18) / 0.32)));
    options.forEach((o, i) => {
      const x = lanes[i] * 432,
        top = Math.min(0.68, 0.51 + (y - 0.29) * 0.32) * 768;
      const color = ['#63edff', '#ffdc7f', '#dca2ff'][i];
      ctx.fillStyle = color + (nearest === i ? '15' : '05');
      ctx.fillRect(x - 57, top, 114, 666 - top);
      ctx.strokeStyle = color;
      ctx.lineWidth = nearest === i ? 2.5 : 1;
      ctx.fillStyle = nearest === i ? color + 'db' : '#07152ad0';
      ctx.beginPath();
      ctx.roundRect(x - 62, top - 23, 124, 46, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = nearest === i ? '#07142b' : color;
      ctx.font = 'bold 13px system-ui';
      ctx.fillText(o[0], x, top - 8);
      ctx.font = '12px system-ui';
      ctx.fillText(hints[upgrades.indexOf(o)], x, top + 9);
      ctx.fillStyle = color;
      if (y * 768 > top + 29) {
        ring(ctx, x, y * 768, 5);
        ctx.fill();
      }
    });
    // Preserve hostile shot visibility over the refit labels.
    for (const b of g.bullets)
      if (!b.fromPlayer) {
        ctx.fillStyle = b.hex;
        ring(ctx, b.x * 432, b.y * 768, 5);
        ctx.fill();
        ctx.fillStyle = 'white';
        ring(ctx, b.x * 432, b.y * 768, 2);
        ctx.fill();
      }
  }
  ctx.restore();
}
