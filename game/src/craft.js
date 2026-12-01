// Emberfall Isle — crafting: turning what the day gave into what the night
// demands. Every recipe spends one resource to save another — wood for a
// campfire instead of a wall, berries eaten instead of kept as wolf bait.
import { CFG } from './config.js';
import { addFloater, addParticles, say } from './world.js';

export function canCraft(state, key) {
  const recipe = CFG.recipes[key];
  const p = state.player;
  return recipe && p.wood >= recipe.wood && p.stone >= recipe.stone;
}

export function craft(state, key) {
  const recipe = CFG.recipes[key];
  const p = state.player;
  if (!recipe || !canCraft(state, key)) return null;
  p.wood -= recipe.wood;
  p.stone -= recipe.stone;
  state.stats.crafted += 1;
  if (key === 'torch') {
    p.torch += 1;
    p.torchLit = true;
    addFloater(state, p.x, p.y - 40, 'Torch crafted!', '#ffb347');
    say(state, 'Torch lit — wolves will think twice.');
    return 'craft';
  }
  if (key === 'campfire') {
    const fx = p.x + Math.cos(p.facing) * 52;
    const fy = p.y + Math.sin(p.facing) * 52;
    state.fires.push({ x: fx, y: fy, fuel: 9999, flame: 0, lit: true });
    addParticles(state, fx, fy - 10, 20, '#ff9d2e', 120);
    addFloater(state, fx, fy - 40, 'Campfire built!', '#ffb347');
    say(state, 'Campfire built — warmth, light and slow healing.');
    return 'craft';
  }
  if (key === 'spear') {
    p.spear += 1;
    addFloater(state, p.x, p.y - 40, 'Spear crafted!', '#ffd27a');
    say(state, 'Spear ready — click to strike, hunt deer for meat.');
    return 'craft';
  }
  if (key === 'wall') {
    const wx = p.x + Math.cos(p.facing) * 46;
    const wy = p.y + Math.sin(p.facing) * 46;
    state.walls.push({ x: wx, y: wy, hp: CFG.wallHp, maxHp: CFG.wallHp });
    addParticles(state, wx, wy - 10, 12, '#c98f4e', 90);
    addFloater(state, wx, wy - 34, 'Wall raised!', '#e8b06a');
    say(state, 'Wood wall raised — wolves must chew through it.');
    return 'craft';
  }
  return null;
}

export function toggleTorch(state) {
  const p = state.player;
  if (p.torch <= 0) return false;
  p.torchLit = !p.torchLit;
  say(state, p.torchLit ? 'Torch lit.' : 'Torch doused — save it for the dark.');
  return true;
}
