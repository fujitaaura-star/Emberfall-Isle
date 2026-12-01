// Emberfall Isle — the screenshot scenes. Each one builds a real game state
// through the game's own functions (gather, craft, spawn) and then lets the
// normal renderer draw it, so every screenshot is a true render of the code
// that players run. Same seed, same frame, every time.
import { CFG } from './config.js';
import { craft } from './craft.js';
import { spawnWolf } from './creatures.js';
import { gatherSwing } from './gather.js';
import { dayLength } from './world.js';
import { say } from './world.js';

function give(state, wood, stone, berry, meat) {
  const p = state.player;
  p.wood += wood;
  p.stone += stone;
  p.berry += berry;
  p.meat += meat;
}

function movePlayerNear(state, x, y) {
  state.player.x = x;
  state.player.y = y;
}

function setClock(state, seconds) {
  state.time = seconds;
  state.day = Math.floor(seconds / dayLength()) + 1;
}

function nearestTree(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const t of state.trees) {
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function stepBackFromFire(state) {
  // After building a campfire in front of Ash, step back so the flame itself
  // is visible in frame instead of hidden behind the player.
  const fire = state.fires[state.fires.length - 1];
  if (!fire) return;
  state.player.x = fire.x;
  state.player.y = fire.y + 85;
  state.player.facing = -Math.PI / 2;
}

export const SHOT_NAMES = ['cover', 'gather', 'night', 'craft'];

export function setupShot(state, name) {
  state.helpOpen = false;
  const p = state.player;
  if (name === 'cover') {
    // Mid-game daylight: campfire built, stores gathered, a wolf watching
    // from the treeline and a deer grazing nearby.
    state.shotCaption = 'DAY — Ash by his campfire: health + hunger, inventory, a wolf at the treeline';
    setClock(state, 42);
    give(state, 12, 8, 5, 1);
    movePlayerNear(state, CFG.worldW / 2, CFG.worldH / 2);
    p.facing = -Math.PI / 2;
    craft(state, 'campfire');
    stepBackFromFire(state);
    craft(state, 'torch');
    craft(state, 'spear');
    // Three-quarter view toward the camera, so Ash's face and torch show
    // while the campfire stays in frame ahead of him.
    p.facing = -Math.PI / 4;
    // Third-person camera looks north from behind Ash: everything in frame
    // sits north of him (smaller y), within ~250 of his east-west line.
    spawnWolf(state, p.x + 250, p.y - 150);
    const deer = state.deer[0];
    deer.x = p.x - 240;
    deer.y = p.y - 120;
    deer.dir = Math.PI;
    say(state, 'Campfire built — warmth, light and slow healing.');
    say(state, 'A wolf watches from the treeline…');
  } else if (name === 'gather') {
    // Daylight, mid-chop: the axe is in the tree, chips flying, berries near.
    state.shotCaption = 'DAY — chopping a tree for wood; a berry bush grows beside him';
    setClock(state, 30);
    const tree = nearestTree(state);
    movePlayerNear(state, tree.x - 52, tree.y + 8);
    p.facing = 0;
    gatherSwing(state);
    gatherSwing(state);
    const bush = state.bushes[0];
    bush.x = p.x + 150;
    bush.y = p.y - 90;
    bush.berries = 3;
    say(state, 'Chop chop — the tree is almost down.');
  } else if (name === 'night') {
    // Deep night: the campfire blazes, two wolves close in through the dark,
    // torch lit, moon up, fireflies out.
    state.shotCaption = 'NIGHT — campfire light holds back two wolves; torch lit, moon up';
    setClock(state, CFG.daySeconds + 22);
    give(state, 9, 6, 4, 0);
    movePlayerNear(state, CFG.worldW / 2, CFG.worldH / 2);
    p.facing = Math.PI / 4;
    craft(state, 'campfire');
    stepBackFromFire(state);
    craft(state, 'torch');
    spawnWolf(state, p.x + 230, p.y - 140);
    spawnWolf(state, p.x - 230, p.y - 170);
    p.hp = 78;
    p.hunger = 61;
    say(state, 'Night falls — wolves are out!');
    say(state, 'Stay near the fire. Keep your spear ready.');
  } else if (name === 'craft') {
    // Dusk: the crafting menu open, a wall already raised, spear in hand,
    // a deer in the meadow behind.
    state.shotCaption = 'DUSK — crafting: torch, campfire, spear, wall; a deer in the meadow';
    setClock(state, CFG.daySeconds - 8);
    give(state, 14, 9, 6, 2);
    movePlayerNear(state, CFG.worldW / 2, CFG.worldH / 2);
    p.facing = -Math.PI / 2;
    craft(state, 'spear');
    craft(state, 'wall');
    craft(state, 'torch');
    // Slide the raised wall out from behind the menu so it shows in frame.
    if (state.walls.length) {
      state.walls[0].x = p.x - 260;
      state.walls[0].y = p.y - 80;
    }
    state.craftOpen = true;
    const deer = state.deer[1] || state.deer[0];
    deer.x = p.x + 260;
    deer.y = p.y - 180;
    deer.dir = Math.PI / 2;
    say(state, 'Dusk — craft now, before the wolves come.');
  } else {
    setClock(state, 20);
  }
}
