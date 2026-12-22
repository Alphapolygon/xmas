import { bridgeAngle } from './ground.js';
import { items } from './loot.js';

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
// The chassis follows the road. Only the peppermint cannon tracks the pilot.
function toyTank(c, o, reduced, contrast, rect) {
  c.save();
  c.rotate(bridgeAngle);
  c.scale(o.dir, 1);
  if (o.hp <= 0) {
    rect(-21, -10, 42, 21, '#100d1cb0');
    for (let i = 0; i < 6; i++) rect(i * 6 - 18, (i % 3) * 5 - 7, 4, 3, i % 2 ? '#a35137' : '#534050');
    c.restore();
    return;
  }
  const body = o.lead ? '#c62249' : '#09855c';
  const trim = o.lead ? '#ff7b78' : '#54e1a3';
  const step = reduced ? 0 : Math.floor(512 + o.travel * o.dir) % 8;
  rect(-21, -11, 47, 29, '#040c2080');
  for (const y of [-15, 8]) {
    rect(-22, y, 44, 8, '#080c1d');
    rect(-20, y + 1, 40, 5, '#485675');
    for (let i = 0; i < 5; i++) {
      rect(-20 + i * 8 + step, y + 1, 3, 6, '#16233c');
      rect(-20 + i * 8 + step, y + 1, 3, 2, '#a4c9d4');
    }
  }
  rect(-24, -10, 48, 21, contrast ? 'white' : '#0a1429');
  rect(-22, -9, 44, 18, body);
  rect(-21, -9, 42, 3, trim);
  rect(-21, 6, 42, 2, '#63233b');
  for (const y of [-7, 4]) rect(20, y, 4, 4, '#fff7a4');
  // A ribboned parcel strapped over the engine.
  rect(-22, -7, 11, 15, '#142234');
  rect(-21, -6, 9, 13, o.lead ? '#0cbd86' : '#fb3051');
  rect(-21, -1, 9, 3, '#ffde69');
  rect(-18, -6, 3, 13, '#fff297');
  rect(-20, -9, 3, 3, '#ffda4c');
  rect(-16, -9, 3, 3, '#ffda4c');
  if (!reduced) {
    rect(-26 - step, -5, 4, 4, '#e1faff82');
    rect(-33 - step, 2, 6, 5, '#c4e6f15a');
  }
  c.restore();
}

// A brass turntable, evergreen armor and striped barrel distinguish these
// mounts from airborne enemies. Leave the burned socket after a kill.
export function batteries(c, g, w, h, reduced, contrast) {
  c.save();
  c.scale(w / 432, h / 768);
  for (const o of g.defenses) {
    const x = (o.x + o.w / 2) * 432,
      y = (o.y + o.h / 2) * 768;
    if (x < -38 || x > 470 || y < -32 || y > 800) continue;
    c.save();
    c.translate(x, y);
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const circle = (r, color, dy = 0) => {
      c.fillStyle = color;
      ring(c, 0, dy, r);
      c.fill();
    };
    const hot = o.warn > 0;
    const dx = (hot ? o.target : g.p.x) * 432 - x,
      dy = (hot ? o.targetY : g.p.y) * 768 - y;
    if (hot) {
      c.strokeStyle = '#ffb457';
      c.lineWidth = 1.6;
      c.setLineDash([6, 5]);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(dx, dy);
      c.stroke();
      c.setLineDash([]);
      ring(c, dx, dy, 7);
      c.stroke();
      if (!reduced) glow(c, 0, 0, 39, '#ff912db0');
    }
    if (o.tower) {
      // A brass collar, a pair of ruby vents and a heavy flared muzzle.
      circle(25, '#100d28', 3);
      circle(24, o.hp ? '#b47737' : '#453044');
      circle(21, '#2c2744');
      if (o.hp)
        for (const d of [-1, 1]) {
          rect(d * 19 - 3, -8, 6, 16, '#faca69');
          rect(d * 19 - 2, -5, 4, 10, hot ? '#fff5b4' : '#e12a50');
        }
    }
    if (o.tank) {
      toyTank(c, o, reduced, contrast, rect);
      if (!o.hp) {
        c.restore();
        continue;
      }
      circle(12, '#0e122a');
      circle(11, '#ffda66');
    } else {
      circle(19, '#03152c', 3);
      circle(18, o.hp > 0 ? (contrast ? 'white' : '#ffce67') : '#66555c');
      circle(16, '#123544');
      if (o.hp <= 0) {
        circle(14, '#110f20');
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          rect(-2, -14, 4, 6, i % 2 ? '#404259' : '#6d5853');
          rect(-1, -6, 2, 2, i % 3 ? '#87423a' : '#ffa043');
        }
        c.restore();
        continue;
      }
      circle(14, '#177459');
      const frame = reduced ? 0 : Math.floor(g.elapsed * 10) % 8;
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        rect(-2, -16, 4, 3, i === frame ? '#fff' : i % 2 ? '#f05059' : '#ffe6b4');
        if (i === frame) rect(-1, -18, 2, 7, '#ffec82');
      }
    }
    c.save();
    c.rotate(Math.atan2(dy, dx));
    if (o.tank) c.scale(1.13, 0.8);
    if (o.tower) {
      if (o.recoil && !reduced) {
        c.translate(-Math.round(30 * o.recoil), 0);
        glow(c, 40, 0, 85 * o.recoil, '#ffb747df');
      }
      rect(5, -8, 32, 16, '#161334');
      rect(7, -6, 26, 12, '#805336');
      rect(8, -5, 24, 4, '#ffdb6c');
      for (const x of [14, 25, 30]) rect(x, -7, 4, 14, '#f1a13d');
      rect(32, -9, 6, 18, hot ? '#fff4c4' : '#ffc350');
      rect(36, -6, 3, 12, hot ? '#ff602b' : '#331834');
    } else {
      rect(5, -5, 25, 10, '#240f2a');
      rect(7, -3, 22, 6, '#fff8df');
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) rect(8 + j * 6 + Math.floor(i / 2), i - 3, 3, 1, '#e02848');
      rect(27, -5, 4, 10, hot ? '#ffbb3c' : '#8c4052');
      rect(28, -4, 2, 4, '#fff9cf');
    }
    c.restore();
    circle(11, '#4e1931');
    circle(9, o.chill ? '#75faff' : hot ? '#ff861a' : o.tank && !o.lead ? '#03804a' : '#d71242', -1);
    circle(
      6,
      (!reduced && o.hitFlash > 0.45) || hot ? '#fffbd9' : o.tank && !o.lead ? '#34dd92' : '#ff4353',
      -3
    );
    rect(-5, -7, 4, 3, '#fff4d8');
    for (let i = 0; i < o.maxHp; i++) {
      const sx = (i - o.maxHp / 2) * 8;
      rect(sx, 19, 8, 5, '#030e20');
      rect(sx + 1, 20, 6 * Math.min(1, Math.max(0, o.hp - i)), 3, '#ffcd6c');
    }
    c.restore();
  }
  c.restore();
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

// Paint underneath ammunition cores so the cast never hides incoming fire.
export function specialEffects(ctx, g, w, h, reduced) {
  const s = g.special;
  if (!s) return;
  ctx.save();
  ctx.scale(w / 432, h / 768);
  ctx.lineCap = 'round';
  const x = s.x * 432,
    y = s.y * 768,
    color = s.color;
  function stroke(points, width, ink) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [a, b] of points) ctx.lineTo(a, b);
    ctx.stroke();
  }
  if (s.id === 'guardian') {
    const r = s.width * 216;
    for (const wall of s.walls) {
      if (s.age < wall.delay) continue;
      const v = wall.y * 768;
      ctx.fillStyle = color + '28';
      ctx.fillRect(x - r, v - 6, 2 * r, 20);
      const edge = [
        [x - r, v + 9],
        [x - r + 12, v - 5],
        [x + r - 12, v - 5],
        [x + r, v + 9],
      ];
      stroke(edge, reduced ? 5 : 13, color + '54');
      stroke(edge, 4, color);
      stroke(edge, 1.5, '#ffffff');
      for (let i = -1; i <= 1; i++) {
        const u = x + i * r * 0.63;
        stroke(
          [
            [u - 7, v + 8],
            [u, v + 2],
            [u + 7, v + 8],
          ],
          3,
          '#ecffff'
        );
      }
    }
  } else if (s.id === 'ranger') {
    ctx.globalAlpha = Math.max(0, 1 - s.age / 0.4);
    for (const lane of s.lanes) {
      const u = x + lane * 432;
      const beam = [
        [u, 0],
        [u, y - 14],
        [x, y - 8],
      ];
      stroke(beam, reduced ? 9 : 30, color + '41');
      stroke(beam, 10, color);
      stroke(beam, 4, '#ffffe2');
      if (!reduced) glow(ctx, u, y - 14, 42, '#ffc752bf');
    }
  } else {
    ctx.globalAlpha = Math.max(0, 1 - s.age / 0.36);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ring(ctx, x, y, reduced ? 32 : 22 + s.age * 240);
    ctx.stroke();
    for (const n of s.notes) {
      const u = n.x * 432,
        v = n.y * 768;
      const points = [];
      for (let j = 0; j <= 32; j++) {
        const a = j / 32;
        points.push([x + (u - x) * a + Math.sin(a * tau * 3) * 6, y + (v - y) * a]);
      }
      stroke(points, 6, color + '55');
      stroke(points, 2, color);
      ctx.fillStyle = '#ffddff';
      ctx.font = 'bold 23px system-ui';
      ctx.fillText('♫', u - 9, v - 8);
    }
  }
  ctx.restore();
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
  ctx.restore();
}
