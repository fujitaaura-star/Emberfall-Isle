// Emberfall Isle — builds the island and holds everything that lives on it:
// the clock, the weather, the player, the resources, the creatures and the
// things the player has built. One fresh state per game, one seed per world.
import { CFG } from './config.js';
import { makeRng, range, rangeInt } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    time: 0,
    day: 1,
    won: false,
    lost: false,
    overMessage: '',
    rain: 0,
    rainTimer: range(rng, 25, 60),
    shotCaption: null,
    fireflies: [],
    floaters: [],
    particles: [],
    log: [],
    craftOpen: false,
    helpOpen: true,
    trees: [],
    rocks: [],
    bushes: [],
    deer: [],
    wolves: [],
    fires: [],
    walls: [],
    player: null,
    stats: { gathered: 0, crafted: 0, wolvesDriven: 0, daysLived: 0 },
  };
  scatterResources(state);
  scatterDeer(state);
  state.player = makePlayer(state);
  seedFireflies(state);
  return state;
}

function makePlayer(state) {
  return {
    x: CFG.worldW / 2,
    y: CFG.worldH / 2,
    facing: -Math.PI / 2,
    moving: false,
    hp: 100,
    hunger: 100,
    wood: 0,
    stone: 0,
    berry: 0,
    meat: 0,
    torch: 0,
    torchLit: false,
    spear: 0,
    attackTimer: 0,
    swing: 0,
    hurtFlash: 0,
    gatherTarget: null,
    gatherProgress: 0,
  };
}

function farFromCenter(state, x, y, min) {
  const dx = x - CFG.worldW / 2;
  const dy = y - CFG.worldH / 2;
  return Math.hypot(dx, dy) > min;
}

function scatterResources(state) {
  const { rng } = state;
  const margin = CFG.beach + 60;
  const spot = () => ({
    x: range(rng, margin, CFG.worldW - margin),
    y: range(rng, margin, CFG.worldH - margin),
  });
  for (let i = 0; i < CFG.treeCount; i++) {
    const p = spot();
    state.trees.push({ ...p, hp: CFG.gatherHitsTree, maxHp: CFG.gatherHitsTree, shake: 0, kind: rangeInt(rng, 0, 2) });
  }
  for (let i = 0; i < CFG.rockCount; i++) {
    const p = spot();
    state.rocks.push({ ...p, hp: CFG.gatherHitsRock, maxHp: CFG.gatherHitsRock, shake: 0, kind: rangeInt(rng, 0, 1) });
  }
  for (let i = 0; i < CFG.bushCount; i++) {
    const p = spot();
    if (farFromCenter(state, p.x, p.y, 120)) {
      state.bushes.push({ ...p, berries: CFG.bushBerries, regrow: 0 });
    }
  }
}

function scatterDeer(state) {
  const { rng } = state;
  for (let i = 0; i < CFG.deerCount; i++) {
    state.deer.push({
      x: range(rng, 300, CFG.worldW - 300),
      y: range(rng, 300, CFG.worldH - 300),
      dir: rng() * Math.PI * 2,
      speed: 0,
      wanderTimer: range(rng, 2, 6),
      fleeing: false,
      hp: 40,
      bob: rng() * 6,
    });
  }
}

function seedFireflies(state) {
  const { rng } = state;
  for (let i = 0; i < 40; i++) {
    state.fireflies.push({
      x: range(rng, 0, CFG.worldW),
      y: range(rng, 0, CFG.worldH),
      phase: rng() * Math.PI * 2,
      speed: range(rng, 0.3, 0.9),
    });
  }
}

// ---- clock helpers -------------------------------------------------------

export function dayLength() {
  return CFG.daySeconds + CFG.nightSeconds;
}

export function timeOfDay(state) {
  return state.time % dayLength();
}

export function isNight(state) {
  return timeOfDay(state) >= CFG.daySeconds;
}

export function daylight(state) {
  // 1 at noon, 0 in the deep night, with soft dawn and dusk ramps.
  const t = timeOfDay(state);
  const day = CFG.daySeconds;
  const night = CFG.nightSeconds;
  if (t < day * 0.75) return 1;
  if (t < day) return 1 - ((t - day * 0.75) / (day * 0.25)) * 0.55;
  if (t < day + night * 0.2) return 0.45 - ((t - day) / (night * 0.2)) * 0.45;
  if (t < day + night * 0.8) return 0;
  return ((t - (day + night * 0.8)) / (night * 0.2)) * 0.55;
}

export function clockLabel(state) {
  const t = timeOfDay(state);
  const total = dayLength();
  const hours = 6 + (t / total) * 24;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function nearestFire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of state.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return { fire: best, dist: bestD };
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.4, max: 1.4 });
}

export function addParticles(state, x, y, count, color, spread) {
  const { rng } = state;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const sp = range(rng, 30, spread || 90);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      life: range(rng, 0.4, 0.9),
      max: 0.9,
      color,
      size: range(rng, 2, 5),
    });
  }
}

export function say(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.pop();
}
