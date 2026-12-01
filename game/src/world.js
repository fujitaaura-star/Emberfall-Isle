// Emberfall Isle — builds the island and holds everything that lives on it:
// the clock, the weather, the player, the resources, the creatures and the
// things the player has built. One fresh state per game, one seed per world.
import { CFG } from './config.js';
import { makeRng, range, rangeInt } from './random.js';

// ---- terrain -------------------------------------------------------------
// The island is not flat: rolling hills over the grass, a beach that slopes
// into the sea, and a lake hollow in the north-west meadow. The height is a
// pure function of position and seed, so the 3D terrain, the creatures and
// the camera all agree on where the ground is.

export const POND = { x: 620, y: 430, r: 300, depth: 24, waterY: -1 };

function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296);
}

export function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function heightAt(x, y, seed = 7) {
  const n = valueNoise(x / 420, y / 420, seed) * 22 + valueNoise(x / 170, y / 170, seed + 11) * 9 - 6;
  // d is the distance inside the grass rect (negative outside it).
  const d = Math.min(x - CFG.beach, CFG.worldW - CFG.beach - x, y - CFG.beach, CFG.worldH - CFG.beach - y);
  let h;
  if (d >= 120) h = n;
  else if (d >= 0) h = n * (d / 120) + 2 * (1 - d / 120);
  else h = 2 + (d / 90) * 8; // beach: +2 at the grass edge, -6 at the water
  // Lake hollow.
  const pd = Math.hypot(x - POND.x, y - POND.y);
  if (pd < POND.r) h -= POND.depth * (1 - pd / POND.r) * (1 - pd / POND.r);
  // The grass stays dry: only the lake hollow may dip below the water.
  if (pd >= POND.r && d >= 0) h = Math.max(h, 1.5);
  return h;
}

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
  // Nothing rooted grows in the lake: trees, rocks and bushes stay clear
  // of the pond hollow (creatures may wade, plants may not).
  const spot = () => {
    for (let tries = 0; tries < 10; tries++) {
      const p = {
        x: range(rng, margin, CFG.worldW - margin),
        y: range(rng, margin, CFG.worldH - margin),
      };
      if (Math.hypot(p.x - POND.x, p.y - POND.y) > POND.r + 60) return p;
    }
    return {
      x: range(rng, margin, CFG.worldW - margin),
      y: range(rng, margin, CFG.worldH - margin),
    };
  };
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
