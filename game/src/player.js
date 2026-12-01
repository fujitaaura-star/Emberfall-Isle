// Emberfall Isle — the player: Ash, keeper of the ember. Movement, the two
// survival meters (health and hunger), eating, and the swing of an attack.
import { CFG } from './config.js';
import { daylight, isNight, nearestFire } from './world.js';

export function movePlayer(state, dt, keys) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (len > 0) {
    dx /= len;
    dy /= len;
    p.facing = Math.atan2(dy, dx);
    p.x += dx * CFG.playerSpeed * dt;
    p.y += dy * CFG.playerSpeed * dt;
  }
  const m = CFG.beach + 14;
  p.x = Math.max(m, Math.min(CFG.worldW - m, p.x));
  p.y = Math.max(m, Math.min(CFG.worldH - m, p.y));
  // Walls are solid to the player as well as to wolves.
  for (const w of state.walls) {
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    if (d < 30 && d > 0.01) {
      p.x = w.x + ((p.x - w.x) / d) * 30;
      p.y = w.y + ((p.y - w.y) / d) * 30;
    }
  }
  if (p.attackTimer > 0) p.attackTimer -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
}

export function survivalTick(state, dt) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - CFG.hungerDrainPerSecond * dt);
  if (p.hunger <= 0) {
    p.hp -= CFG.starveDamagePerSecond * dt;
  }
  const { fire, dist } = nearestFire(state, p.x, p.y);
  if (fire && dist < CFG.fireHealRange && p.hp < 100) {
    p.hp = Math.min(100, p.hp + CFG.fireHealPerSecond * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.lost = true;
    state.overMessage = 'Ash fell on Emberfall Isle. The ember went out on day ' + state.day + '.';
  }
  if (state.time >= CFG.daysToWin * (CFG.daySeconds + CFG.nightSeconds)) {
    state.won = true;
    state.overMessage = 'Five dawns survived! Ash kept the ember alive on Emberfall Isle.';
  }
}

export function eatBerry(state) {
  const p = state.player;
  if (p.berry <= 0 || p.hunger >= 100) return false;
  p.berry -= 1;
  p.hunger = Math.min(100, p.hunger + CFG.berryHunger);
  return true;
}

export function eatMeat(state) {
  const p = state.player;
  if (p.meat <= 0 || p.hunger >= 100) return false;
  p.meat -= 1;
  p.hunger = Math.min(100, p.hunger + CFG.meatHunger);
  return true;
}

export function hurtPlayer(state, amount) {
  const p = state.player;
  if (state.won || state.lost) return;
  p.hp = Math.max(0, p.hp - amount);
  p.hurtFlash = 0.35;
  if (p.hp <= 0) {
    state.lost = true;
    state.overMessage = 'Ash fell on Emberfall Isle. The ember went out on day ' + state.day + '.';
  }
}

// Aim the player's facing at a point (used for mouse attacks).
export function aimAt(state, wx, wy) {
  const p = state.player;
  p.facing = Math.atan2(wy - p.y, wx - p.x);
}

export function nightDanger(state) {
  // How threatened the player is right now: 0 by day, rising at night.
  if (!isNight(state)) return 0;
  const light = daylight(state);
  return Math.round((1 - light) * 100) / 100;
}
