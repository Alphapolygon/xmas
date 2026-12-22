import { items, hints } from './loot.js';
import { upgrades } from './combat.js';

const tau = Math.PI * 2;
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
        top = (g.p.y > 0.74 ? 0.65 : 0.83) * 768;
      const color = ['#63edff', '#ffdc7f', '#dca2ff'][i];
      ctx.fillStyle = color + (nearest === i ? 'ee' : '85');
      ctx.fillRect(x - 57, top + 24, 114 * Math.min(1, (y - 0.29) / 0.535), 4);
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
