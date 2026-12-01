// Emberfall Isle — everything the eye sees: the island, its trees and rocks,
// the deer and the wolves, Ash and the campfire light, the rain and the
// fireflies, and the HUD drawn in the same hand-painted style as the world.
import { CFG } from './config.js';
import { phaseName, skyTint } from './daynight.js';
import { clockLabel, daylight, isNight } from './world.js';
import { findGatherTarget } from './gather.js';

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function poly(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(12, 16, 24, 0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 8);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon + ' ' + label, x + 8, y + h / 2 + 0.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTree(ctx, t, time) {
  const sway = t.shake > 0 ? Math.sin(time * 40) * t.shake * 14 : Math.sin(time * 0.8 + t.x) * 1.5;
  const x = t.x + sway;
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 4, t.y - 26, 8, 28);
  const greens = ['#2e7d32', '#388e3c', '#43a047'];
  const g = greens[t.kind % 3];
  poly(ctx, [[x, t.y - 78], [x - 24, t.y - 28], [x + 24, t.y - 28]], g);
  poly(ctx, [[x, t.y - 96], [x - 18, t.y - 56], [x + 18, t.y - 56]], greens[(t.kind + 1) % 3]);
  circle(ctx, x - 12, t.y - 58, 4, '#66bb6a');
  circle(ctx, x + 14, t.y - 44, 4, '#66bb6a');
  if (t.hp < t.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(t.x - 14, t.y - 104, 28, 5);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(t.x - 14, t.y - 104, 28 * (t.hp / t.maxHp), 5);
  }
}

function drawRock(ctx, r, time) {
  const shake = r.shake > 0 ? Math.sin(time * 40) * r.shake * 8 : 0;
  const x = r.x + shake;
  const shade = r.kind === 0 ? '#8d97a3' : '#7a828d';
  poly(ctx, [[x - 20, r.y + 4], [x - 14, r.y - 18], [x + 4, r.y - 24], [x + 20, r.y - 8], [x + 16, r.y + 6]], shade);
  poly(ctx, [[x - 12, r.y - 14], [x + 2, r.y - 20], [x + 12, r.y - 8], [x - 2, r.y - 6]], '#aab3bd');
  if (r.hp < r.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(r.x - 14, r.y - 34, 28, 5);
    ctx.fillStyle = '#cfd6dd';
    ctx.fillRect(r.x - 14, r.y - 34, 28 * (r.hp / r.maxHp), 5);
  }
}

function drawBush(ctx, b, time) {
  const sway = Math.sin(time * 1.1 + b.x) * 1.5;
  circle(ctx, b.x + sway - 12, b.y - 6, 13, '#2f6b2f');
  circle(ctx, b.x + sway + 10, b.y - 8, 14, '#357a35');
  circle(ctx, b.x + sway, b.y - 16, 13, '#3d8b40');
  for (let i = 0; i < b.berries; i++) {
    const a = (i / Math.max(1, b.berries)) * Math.PI * 2 + b.x;
    circle(ctx, b.x + sway + Math.cos(a) * 11, b.y - 10 + Math.sin(a) * 6, 3.4, '#e2607a');
  }
}

function drawFire(ctx, f, time) {
  const flick = Math.sin(time * 11 + f.x) * 0.5 + Math.sin(time * 23 + f.y) * 0.5;
  circle(ctx, f.x - 14, f.y + 2, 6, '#8d97a3');
  circle(ctx, f.x + 14, f.y + 3, 6, '#7a828d');
  circle(ctx, f.x, f.y + 6, 6, '#9aa3ad');
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(f.x - 12, f.y + 2);
  ctx.lineTo(f.x + 12, f.y - 2);
  ctx.moveTo(f.x + 12, f.y + 2);
  ctx.lineTo(f.x - 12, f.y - 2);
  ctx.stroke();
  const h = 26 + flick * 3;
  poly(ctx, [[f.x, f.y - h], [f.x - 11, f.y + 2], [f.x + 11, f.y + 2]], '#ff7a1a');
  poly(ctx, [[f.x, f.y - h * 0.66], [f.x - 7, f.y + 2], [f.x + 7, f.y + 2]], '#ffc93c');
  poly(ctx, [[f.x, f.y - h * 0.36], [f.x - 3.5, f.y + 2], [f.x + 3.5, f.y + 2]], '#fff3b0');
}

function drawWall(ctx, w) {
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(w.x - 22, w.y - 26, 44, 30);
  ctx.fillStyle = '#a9743c';
  ctx.fillRect(w.x - 22, w.y - 26, 44, 8);
  ctx.fillRect(w.x - 22, w.y - 12, 44, 8);
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 2;
  ctx.strokeRect(w.x - 22, w.y - 26, 44, 30);
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
    ctx.fillStyle = '#e8b06a';
    ctx.fillRect(w.x - 18, w.y - 34, 36 * (w.hp / w.maxHp), 5);
  }
}

function drawDeer(ctx, d, time) {
  const bob = Math.sin(time * 6 + d.bob) * (d.fleeing ? 3 : 1);
  ctx.fillStyle = '#b98a56';
  ctx.fillRect(d.x - 14, d.y + 2, 4, 12 + bob * 0.3);
  ctx.fillRect(d.x + 10, d.y + 2, 4, 12 - bob * 0.3);
  const body = d.fleeing ? '#c99a63' : '#b98a56';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(d.x, d.y - 8, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const hx = d.x + Math.cos(d.dir) * 20;
  const hy = d.y - 8 + Math.sin(d.dir) * 8 - 8;
  circle(ctx, hx, hy, 7, body);
  ctx.strokeStyle = '#8a6a3d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(hx - 3, hy - 6);
  ctx.lineTo(hx - 7, hy - 14);
  ctx.moveTo(hx + 3, hy - 6);
  ctx.lineTo(hx + 7, hy - 14);
  ctx.stroke();
  ctx.fillStyle = '#2b1d12';
  circle(ctx, hx + Math.cos(d.dir) * 4, hy - 1, 1.6, '#2b1d12');
}

function drawWolf(ctx, w, time, night) {
  const bob = Math.sin(time * 8 + w.bob) * 2;
  const body = w.hesitating ? '#5a5f6b' : '#4a4e59';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y - 8 + bob * 0.4, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const hx = w.x + Math.cos(w.dir) * 22;
  const hy = w.y - 8 + Math.sin(w.dir) * 6 - 4;
  poly(ctx, [[hx - 6, hy - 4], [hx - 10, hy - 14], [hx - 1, hy - 8]], body);
  poly(ctx, [[hx + 4, hy - 5], [hx + 8, hy - 15], [hx + 9, hy - 5]], body);
  circle(ctx, hx, hy, 8, body);
  poly(ctx, [[hx + Math.cos(w.dir) * 7, hy + Math.sin(w.dir) * 3], [hx + Math.cos(w.dir) * 13, hy + Math.sin(w.dir) * 5 - 2], [hx + Math.cos(w.dir) * 13, hy + Math.sin(w.dir) * 5 + 3]], '#3a3d47');
  const tx = w.x - Math.cos(w.dir) * 22;
  const ty = w.y - 8 - Math.sin(w.dir) * 4;
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx - Math.cos(w.dir) * 12, ty + 8 + Math.sin(time * 5 + w.bob) * 4);
  ctx.stroke();
  ctx.fillStyle = night ? '#ffd23e' : '#c33';
  circle(ctx, hx + Math.cos(w.dir) * 3 - 2, hy - 3, 1.8, night ? '#ffd23e' : '#c33');
  circle(ctx, hx + Math.cos(w.dir) * 3 + 2, hy - 3, 1.8, night ? '#ffd23e' : '#c33');
  if (w.hp < CFG.wolfHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 16, w.y - 32, 32, 5);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(w.x - 16, w.y - 32, 32 * (w.hp / CFG.wolfHp), 5);
  }
  if (w.hesitating) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', w.x, w.y - 38);
  }
}

function drawPlayer(ctx, p, time) {
  const walk = p.moving ? Math.sin(time * 12) * 3 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(time * 30) * 0.25;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak — ember orange, the keeper's own colour.
  ctx.fillStyle = '#c65a1e';
  ctx.beginPath();
  ctx.moveTo(-13, 8);
  ctx.quadraticCurveTo(-15, -14, 0, -16);
  ctx.quadraticCurveTo(15, -14, 13, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e07b2e';
  ctx.fillRect(-13, 4, 26, 4);
  // Hood and face
  circle(ctx, 0, -18, 9, '#a34a16');
  circle(ctx, Math.cos(p.facing) * 3, -18 + Math.sin(p.facing) * 2, 5.5, '#f2c79b');
  // Torch in hand, flame when lit
  const hx = Math.cos(p.facing) * 16;
  const hy = -6 + Math.sin(p.facing) * 6;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.facing) * 8, -4);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  if (p.torch > 0 && p.torchLit) {
    const fl = Math.sin(time * 13) * 2;
    poly(ctx, [[hx, hy - 14 - fl], [hx - 5, hy], [hx + 5, hy]], '#ff7a1a');
    poly(ctx, [[hx, hy - 9 - fl], [hx - 3, hy], [hx + 3, hy]], '#ffc93c');
  }
  // Spear over the shoulder when carried
  if (p.spear > 0) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(p.facing) * 10, -14);
    ctx.lineTo(-Math.cos(p.facing) * 22, -30);
    ctx.stroke();
    poly(ctx, [[-Math.cos(p.facing) * 22, -30], [-Math.cos(p.facing) * 26, -22], [-Math.cos(p.facing) * 18, -22]], '#cfd6dd');
  }
  // Swing arc
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 44, p.facing - 0.9, p.facing + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    circle(ctx, pt.x, pt.y, pt.size, pt.color);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const f of state.floaters) {
    const k = 1 - f.life / f.max;
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = '#1a1210';
    ctx.fillText(f.text, f.x + 1, f.y - k * 34 + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - k * 34);
  }
  ctx.globalAlpha = 1;
}

function drawGround(ctx, state, cam) {
  const { x0, y0, x1, y1 } = cam;
  // Sea
  ctx.fillStyle = '#1d4e6b';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const wy = y0 + ((i * 137 + state.time * 12) % (y1 - y0));
    ctx.beginPath();
    ctx.moveTo(x0 + (i * 211) % (x1 - x0), wy);
    ctx.quadraticCurveTo(x0 + (i * 211) % (x1 - x0) + 30, wy - 6, x0 + (i * 211) % (x1 - x0) + 60, wy);
    ctx.stroke();
  }
  // Sand beach ring
  ctx.fillStyle = '#e0c98f';
  roundRect(ctx, CFG.beach - 46, CFG.beach - 46, CFG.worldW - 2 * CFG.beach + 92, CFG.worldH - 2 * CFG.beach + 92, 70);
  ctx.fill();
  // Grass
  ctx.fillStyle = '#5da24a';
  roundRect(ctx, CFG.beach, CFG.beach, CFG.worldW - 2 * CFG.beach, CFG.worldH - 2 * CFG.beach, 60);
  ctx.fill();
  // Grass patches and flowers, seeded by position so they never move.
  for (let gx = CFG.beach + 40; gx < CFG.worldW - CFG.beach; gx += 90) {
    for (let gy = CFG.beach + 40; gy < CFG.worldH - CFG.beach; gy += 90) {
      const h = (gx * 31 + gy * 17) % 100;
      if (h < 34) {
        ctx.fillStyle = h < 17 ? '#549640' : '#68ad55';
        ctx.beginPath();
        ctx.ellipse(gx + (h % 40), gy + (h % 30), 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 88) {
        circle(ctx, gx + 20, gy + 10, 3, '#f2d06b');
        circle(ctx, gx + 44, gy + 34, 3, '#e2607a');
      }
    }
  }
  // A worn dirt path from the landing clearing to the old fire ring.
  ctx.strokeStyle = 'rgba(160, 120, 70, 0.5)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CFG.worldW / 2, CFG.worldH / 2);
  ctx.quadraticCurveTo(CFG.worldW / 2 - 160, CFG.worldH / 2 + 90, CFG.worldW / 2 - 320, CFG.worldH / 2 + 40);
  ctx.stroke();
}

// Scratch canvas for the night dark: the dark is painted and punched with
// light-holes here, never on the main canvas, so a hole can never erase
// the world underneath it.
const darkCanvas = document.createElement('canvas');
darkCanvas.width = CFG.viewW;
darkCanvas.height = CFG.viewH;

function drawNightDarkness(ctx, state, cam) {
  const light = daylight(state);
  const night = isNight(state);
  const dark = night ? CFG.nightDarkness * (1 - light * 0.4) : (1 - light) * 0.35;
  if (dark <= 0.01) return;
  const off = darkCanvas.getContext('2d');
  off.clearRect(0, 0, CFG.viewW, CFG.viewH);
  off.fillStyle = `rgba(8, 10, 32, ${dark})`;
  off.fillRect(0, 0, CFG.viewW, CFG.viewH);
  off.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (const f of state.fires) holes.push([f.x - cam.x0, f.y - cam.y0, CFG.fireLight]);
  const p = state.player;
  if (p.torch > 0 && p.torchLit) holes.push([p.x - cam.x0, p.y - cam.y0, CFG.torchLight]);
  holes.push([p.x - cam.x0, p.y - cam.y0, 90]);
  for (const [hx, hy, hr] of holes) {
    const g = off.createRadialGradient(hx, hy, 10, hx, hy, hr);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    off.fillStyle = g;
    off.beginPath();
    off.arc(hx, hy, hr, 0, Math.PI * 2);
    off.fill();
  }
  off.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCanvas, 0, 0);
  // Warm glow pools over the dark, drawn additively.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of state.fires) {
    const flick = 0.85 + Math.sin(state.time * 9 + f.x) * 0.1;
    const sx = f.x - cam.x0;
    const sy = f.y - cam.y0;
    const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, CFG.fireLight * 0.8);
    g.addColorStop(0, `rgba(255, 150, 40, ${0.38 * flick})`);
    g.addColorStop(1, 'rgba(255, 150, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, CFG.fireLight * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLighting(ctx, state, cam, night) {
  // Moon, fireflies and rain live in world space; the dark itself is
  // painted after the world transform ends (see drawNightDarkness).
  // Moon, kept clear of the HUD panels (left panel ends ~x264, inventory starts ~x890).
  if (night) {
    const mx = cam.x0 + 340;
    const my = cam.y0 + 82;
    circle(ctx, mx, my, 30, '#f4ead0');
    circle(ctx, mx - 10, my - 6, 7, '#ddd0b2');
    circle(ctx, mx + 8, my + 10, 5, '#ddd0b2');
  }
  // Fireflies
  if (night) {
    for (const f of state.fireflies) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * f.speed + f.phase));
      ctx.globalAlpha = tw * 0.9;
      circle(ctx, f.x + Math.sin(state.time * 0.5 + f.phase) * 20, f.y + Math.cos(state.time * 0.4 + f.phase) * 14, 2.4, '#ffe066');
    }
    ctx.globalAlpha = 1;
  }
  // Rain
  if (state.rain > 0) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const rx = cam.x0 + ((i * 173 + state.time * 420) % (cam.x1 - cam.x0));
      const ry = cam.y0 + ((i * 97 + state.time * 640) % (cam.y1 - cam.y0));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  }
}

function drawEdgeArrows(ctx, state, cam) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.x > cam.x0 && w.x < cam.x1 && w.y > cam.y0 && w.y < cam.y1) continue;
    const cx = Math.max(cam.x0 + 26, Math.min(cam.x1 - 26, w.x));
    const cy = Math.max(cam.y0 + 26, Math.min(cam.y1 - 26, w.y));
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WOLF', cx, cy + 26);
  }
}

function drawHud(ctx, state) {
  const p = state.player;
  const W = CFG.viewW;
  // Top-left: day, clock, phase + meters
  ctx.fillStyle = 'rgba(12, 16, 24, 0.66)';
  roundRect(ctx, 14, 12, 250, 108, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('EMBERFALL ISLE', 26, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const night = isNight(state);
  ctx.fillText(`Day ${Math.min(state.day, CFG.daysToWin)} / ${CFG.daysToWin}  ·  ${clockLabel(state)}  ·  ${phaseName(state)}`, 26, 62);
  bar(ctx, 26, 74, 226, 16, p.hp / 100, p.hp > 30 ? '#e5484d' : '#ff2222', Math.round(p.hp) + ' HP', '');
  bar(ctx, 26, 98, 226, 16, p.hunger / 100, '#f59e0b', Math.round(p.hunger) + ' Hunger', '🍖');
  if (night) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('⚠ Night — wolves are out!', 26, 138);
  }
  // Top-right: inventory
  const slots = [
    ['🪵', 'Wood', p.wood],
    ['🪨', 'Stone', p.stone],
    ['🫐', 'Berry', p.berry],
    ['🍖', 'Meat', p.meat],
    ['🔥', 'Torch', p.torch],
    ['🗡', 'Spear', p.spear],
  ];
  ctx.fillStyle = 'rgba(12, 16, 24, 0.66)';
  roundRect(ctx, W - 14 - slots.length * 62, 12, slots.length * 62, 62, 12);
  ctx.fill();
  slots.forEach(([icon, name, count], i) => {
    const x = W - 14 - slots.length * 62 + i * 62;
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icon, x + 31, 40);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(String(count), x + 31, 60);
    ctx.fillStyle = '#c8cdd4';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(name, x + 31, 70);
  });
  // Bottom-left: recent messages
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  state.log.forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.22;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, 20, CFG.viewH - 56 - i * 20);
  });
  ctx.globalAlpha = 1;
  // Bottom-center: context hint — or, in a screenshot scene, a caption
  // naming what the frame proves, so the shot reads at a glance.
  const target = findGatherTarget(state);
  let hint = state.shotCaption
    || 'WASD move · E gather · C craft · F eat berry · T torch · Click strike';
  if (!state.shotCaption && target) {
    hint = target.kind === 'tree' ? 'E — Chop this tree (+wood)'
      : target.kind === 'rock' ? 'E — Strike this rock (+stone)'
      : 'E — Pick berries (+food)';
  }
  ctx.fillStyle = 'rgba(12, 16, 24, 0.66)';
  const tw = ctx.measureText(hint).width;
  roundRect(ctx, W / 2 - tw / 2 - 14, CFG.viewH - 34, tw + 28, 26, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(hint, W / 2, CFG.viewH - 16);
  // Objective banner under the top bar
  ctx.fillStyle = 'rgba(12, 16, 24, 0.55)';
  const obj = state.won || state.lost ? '' : 'Survive 5 days — gather by day, craft before dark, keep the ember alive.';
  if (obj) {
    const ow = ctx.measureText(obj).width;
    roundRect(ctx, W / 2 - ow / 2 - 12, 128, ow + 24, 24, 11);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(obj, W / 2, 145);
  }
}

function drawCraftMenu(ctx, state) {
  const p = state.player;
  const W = CFG.viewW;
  const H = CFG.viewH;
  ctx.fillStyle = 'rgba(8, 10, 18, 0.6)';
  ctx.fillRect(0, 0, W, H);
  const mw = 460;
  const mh = 330;
  const mx = W / 2 - mw / 2;
  const my = H / 2 - mh / 2;
  ctx.fillStyle = '#1c222c';
  roundRect(ctx, mx, my, mw, mh, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8b06a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Crafting — what the night needs', mx + 22, my + 36);
  ctx.fillStyle = '#c8cdd4';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Wood is spent on fire OR walls OR a torch — choose what saves you.', mx + 22, my + 58);
  const keys = ['1', '2', '3', '4'];
  const names = ['torch', 'campfire', 'spear', 'wall'];
  names.forEach((key, i) => {
    const r = CFG.recipes[key];
    const y = my + 82 + i * 56;
    const afford = p.wood >= r.wood && p.stone >= r.stone;
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    roundRect(ctx, mx + 16, y, mw - 32, 46, 9);
    ctx.fill();
    ctx.fillStyle = afford ? '#ffffff' : '#8a919c';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`[${keys[i]}] ${r.label}`, mx + 30, y + 19);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(r.hint, mx + 30, y + 37);
    ctx.textAlign = 'right';
    ctx.fillText(`${r.wood}🪵 ${r.stone}🪨`, mx + mw - 30, y + 28);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#8a919c';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('C or Esc closes · F eats a berry · G eats meat', mx + 22, my + mh - 16);
}

function drawHelp(ctx, state) {
  const W = CFG.viewW;
  const H = CFG.viewH;
  ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const mw = 560;
  const mh = 340;
  const mx = W / 2 - mw / 2;
  const my = H / 2 - mh / 2;
  ctx.fillStyle = '#1c222c';
  roundRect(ctx, mx, my, mw, mh, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8b06a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL ISLE', W / 2, my + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'You are Ash, keeper of the ember, stranded on a wild isle.',
    'Gather wood, stone and berries by day. Craft a campfire,',
    'a torch, a spear and walls before dark — wolves hunt at night.',
    'Eat berries to stay fed. Survive 5 days to keep the ember alive.',
    '',
    'WASD / arrows — move      E — gather      C — craft menu',
    '1–4 — craft      F — eat berry      G — eat meat',
    'T — light torch      Click — strike with spear',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, my + 92 + i * 24);
  });
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Press any key to begin', W / 2, my + mh - 26);
}

function drawEnd(ctx, state) {
  const W = CFG.viewW;
  const H = CFG.viewH;
  ctx.fillStyle = state.won ? 'rgba(20, 40, 16, 0.72)' : 'rgba(40, 12, 12, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.won ? 'THE EMBER LIVES!' : 'THE EMBER WENT OUT', W / 2, H / 2 - 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(state.overMessage, W / 2, H / 2 + 6);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c8cdd4';
  ctx.fillText(`Gathered ${state.stats.gathered} · Crafted ${state.stats.crafted} · Wolves driven off ${state.stats.wolvesDriven}`, W / 2, H / 2 + 38);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Press R to play again', W / 2, H / 2 + 74);
}

export function render(ctx, state) {
  const p = state.player;
  const cam = {
    x0: Math.max(0, Math.min(CFG.worldW - CFG.viewW, p.x - CFG.viewW / 2)),
    y0: Math.max(0, Math.min(CFG.worldH - CFG.viewH, p.y - CFG.viewH / 2)),
  };
  cam.x1 = cam.x0 + CFG.viewW;
  cam.y1 = cam.y0 + CFG.viewH;
  const night = isNight(state);
  const tint = skyTint(state);
  ctx.save();
  ctx.clearRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.translate(-cam.x0, -cam.y0);
  drawGround(ctx, state, cam);
  // World objects, roughly sorted by depth.
  const drawables = [];
  for (const t of state.trees) drawables.push([t.y, () => drawTree(ctx, t, state.time)]);
  for (const r of state.rocks) drawables.push([r.y, () => drawRock(ctx, r, state.time)]);
  for (const b of state.bushes) drawables.push([b.y, () => drawBush(ctx, b, state.time)]);
  for (const w of state.walls) drawables.push([w.y, () => drawWall(ctx, w)]);
  for (const f of state.fires) drawables.push([f.y, () => drawFire(ctx, f, state.time)]);
  for (const d of state.deer) drawables.push([d.y, () => drawDeer(ctx, d, state.time)]);
  for (const w of state.wolves) drawables.push([w.y, () => drawWolf(ctx, w, state.time, night)]);
  drawables.push([p.y, () => drawPlayer(ctx, p, state.time)]);
  drawables.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of drawables) fn();
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  drawLighting(ctx, state, cam, night);
  drawEdgeArrows(ctx, state, cam);
  ctx.restore();
  drawNightDarkness(ctx, state, cam);
  // Sky tint wash over everything, day to dusk.
  ctx.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${night ? 0.10 : 0.06})`;
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  drawHud(ctx, state);
  if (state.craftOpen) drawCraftMenu(ctx, state);
  if (state.helpOpen) drawHelp(ctx, state);
  if (state.won || state.lost) drawEnd(ctx, state);
}
