// Emberfall Isle — the creatures. Wolves come out of the trees at night and
// close in on Ash; fire makes them hesitate and walls make them chew.
// Deer drift through the meadows by day, flee when rushed, and feed a
// hunter who carries a spear.
import { CFG } from './config.js';
import { addFloater, addParticles, isNight, nearestFire } from './world.js';
import { hurtPlayer } from './player.js';

export function spawnWolf(state, x, y) {
  state.wolves.push({
    x, y,
    hp: CFG.wolfHp,
    dir: 0,
    state: 'stalk',
    biteTimer: 0,
    wallTarget: null,
    hesitating: false,
    howlTimer: 0,
    bob: state.rng() * 6,
  });
}

export function spawnNightWolves(state) {
  const { rng } = state;
  const count = 1 + Math.min(3, state.day);
  for (let i = 0; i < count; i++) {
    const side = Math.floor(rng() * 4);
    const m = 130;
    let x = 0;
    let y = 0;
    if (side === 0) { x = rng() * CFG.worldW; y = m; }
    if (side === 1) { x = rng() * CFG.worldW; y = CFG.worldH - m; }
    if (side === 2) { x = m; y = rng() * CFG.worldH; }
    if (side === 3) { x = CFG.worldW - m; y = rng() * CFG.worldH; }
    spawnWolf(state, x, y);
  }
}

function wolfIsScared(state, wolf) {
  const p = state.player;
  const { fire, dist } = nearestFire(state, wolf.x, wolf.y);
  if (fire && dist < CFG.fireKeepAway) return true;
  const pd = Math.hypot(p.x - wolf.x, p.y - wolf.y);
  if (p.torch > 0 && p.torchLit && pd < CFG.torchKeepAway) return true;
  return false;
}

export function tickWolves(state, dt) {
  const p = state.player;
  for (const wolf of state.wolves) {
    wolf.bob += dt;
    if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
    if (wolf.howlTimer > 0) wolf.howlTimer -= dt;
    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    wolf.dir = Math.atan2(dy, dx);
    const scared = wolfIsScared(state, wolf);
    wolf.hesitating = scared;
    if (scared) {
      // Circle at the edge of the light, snapping, waiting for an opening.
      const want = CFG.fireKeepAway + 30;
      const radial = dist < want ? -1 : 1;
      const tang = Math.sin(state.time * 0.7 + wolf.bob) > 0 ? 1 : -1;
      wolf.x += (dx / dist) * radial * CFG.wolfSpeed * 0.45 * dt;
      wolf.y += (dy / dist) * radial * CFG.wolfSpeed * 0.45 * dt;
      wolf.x += Math.cos(wolf.dir + Math.PI / 2) * tang * CFG.wolfSpeed * 0.4 * dt;
      wolf.y += Math.sin(wolf.dir + Math.PI / 2) * tang * CFG.wolfSpeed * 0.4 * dt;
      continue;
    }
    // A wall between wolf and player gets chewed first.
    let blocked = null;
    for (const w of state.walls) {
      const wd = Math.hypot(w.x - wolf.x, w.y - wolf.y);
      if (wd < 46) { blocked = w; break; }
    }
    if (blocked) {
      wolf.wallTarget = blocked;
      if (wolf.biteTimer <= 0) {
        wolf.biteTimer = CFG.wolfBiteCooldown;
        blocked.hp -= CFG.wolfBite;
        addParticles(state, blocked.x, blocked.y - 8, 5, '#c98f4e', 70);
        if (blocked.hp <= 0) {
          state.walls.splice(state.walls.indexOf(blocked), 1);
          addParticles(state, blocked.x, blocked.y - 8, 16, '#8a5a2b', 130);
        }
      }
      continue;
    }
    wolf.wallTarget = null;
    wolf.x += (dx / dist) * CFG.wolfSpeed * dt;
    wolf.y += (dy / dist) * CFG.wolfSpeed * dt;
    if (dist < 34 && wolf.biteTimer <= 0) {
      wolf.biteTimer = CFG.wolfBiteCooldown;
      hurtPlayer(state, CFG.wolfBite);
      addParticles(state, p.x, p.y - 10, 8, '#e5484d', 90);
      addFloater(state, p.x, p.y - 42, '-' + CFG.wolfBite + ' HP', '#ff6b6b');
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}

export function playerAttack(state) {
  const p = state.player;
  if (p.attackTimer > 0 || state.won || state.lost) return null;
  p.attackTimer = CFG.attackCooldown;
  p.swing = 0.28;
  const damage = p.spear > 0 ? CFG.spearDamage : CFG.bareDamage;
  const range = p.spear > 0 ? CFG.attackRange + 26 : CFG.attackRange - 22;
  let hitAnything = false;
  const arcHit = (tx, ty) => {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d > range) return false;
    let da = Math.atan2(dy, dx) - p.facing;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    return Math.abs(da) < CFG.attackArc;
  };
  for (const wolf of state.wolves) {
    if (arcHit(wolf.x, wolf.y)) {
      wolf.hp -= damage;
      const kb = 46;
      wolf.x += Math.cos(p.facing) * kb;
      wolf.y += Math.sin(p.facing) * kb;
      addParticles(state, wolf.x, wolf.y - 10, 10, '#e5484d', 110);
      addFloater(state, wolf.x, wolf.y - 34, '-' + damage, '#ffb3b3');
      hitAnything = true;
      if (wolf.hp <= 0) {
        state.stats.wolvesDriven += 1;
        addFloater(state, wolf.x, wolf.y - 52, 'Wolf driven off!', '#ffe9a8');
      }
    }
  }
  for (const deer of state.deer) {
    if (arcHit(deer.x, deer.y)) {
      deer.hp -= damage;
      deer.fleeing = true;
      addParticles(state, deer.x, deer.y - 10, 8, '#e5484d', 100);
      hitAnything = true;
      if (deer.hp <= 0) {
        p.meat += 3;
        addFloater(state, deer.x, deer.y - 40, '+3 Meat', '#ffb3b3');
        state.deer.splice(state.deer.indexOf(deer), 1);
      }
    }
  }
  return hitAnything ? 'hit' : 'swing';
}

export function tickDeer(state, dt) {
  const p = state.player;
  const { rng } = state;
  for (const deer of state.deer) {
    deer.bob += dt;
    const pd = Math.hypot(p.x - deer.x, p.y - deer.y);
    if (pd < 110) deer.fleeing = true;
    if (pd > 420) deer.fleeing = false;
    deer.wanderTimer -= dt;
    if (deer.wanderTimer <= 0) {
      deer.wanderTimer = rng() * 4 + 2;
      deer.dir = rng() * Math.PI * 2;
    }
    const speed = deer.fleeing ? 165 : 34;
    if (deer.fleeing) deer.dir = Math.atan2(deer.y - p.y, deer.x - p.x);
    deer.x += Math.cos(deer.dir) * speed * dt;
    deer.y += Math.sin(deer.dir) * speed * dt;
    const m = CFG.beach + 30;
    deer.x = Math.max(m, Math.min(CFG.worldW - m, deer.x));
    deer.y = Math.max(m, Math.min(CFG.worldH - m, deer.y));
  }
}
