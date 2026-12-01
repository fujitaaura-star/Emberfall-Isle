// Emberfall Isle — the screenshot scenes. Each one builds a real game state
// through the game's own functions (gather, craft, spawn, attack) and then
// lets the normal renderer draw it, so every screenshot is a true render of
// the code that players run. Same seed, same frame, every time. The four
// scenes form one arc: Day 2 gathering in the rain, the Day 3 camp built
// (fire, walls, torch, spear, stocked stores), Day 3 dusk crafting, and
// the Day 3 night spear strike against a wolf pack.
import { CFG } from './config.js';
import { craft } from './craft.js';
import { playerAttack, spawnWolf } from './creatures.js';
import { gatherSwing } from './gather.js';
import { addParticles, dayLength } from './world.js';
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

function standBesideFire(state, dx, dy) {
  // After building a campfire, stand BESIDE it (offset from the fire by
  // dx, dy) and face it, so the flame renders next to Ash instead of
  // hidden behind his body on the camera axis.
  const fire = state.fires[state.fires.length - 1];
  if (!fire) return;
  const p = state.player;
  p.x = fire.x + dx;
  p.y = fire.y + dy;
  p.facing = Math.atan2(fire.y - p.y, fire.x - p.x);
}

function facePlayer(wolf, p) {
  wolf.dir = Math.atan2(p.y - wolf.y, p.x - wolf.x);
}

function parkDeer(state, keep) {
  // Scatter every deer except `keep` across the far northern horizon at
  // varied depths and headings, so no stray deer looms in the foreground
  // and the background herd does not line up in a row.
  const p = state.player;
  state.deer.forEach((d, i) => {
    if (d === keep) return;
    d.x = p.x - 420 + ((i * 211) % 840);
    d.y = p.y - 640 - (i % 3) * 70;
    d.dir = i * 1.37;
    d.fleeing = false;
  });
}

function clearNear(state, x, y, r) {
  // Move trees and rocks that would crowd a staged spot (the camp
  // clearing, a wolf's ground) out to the horizon band.
  const p = state.player;
  let n = 0;
  for (const list of [state.trees, state.rocks]) {
    for (const item of list) {
      if (Math.hypot(item.x - x, item.y - y) < r) {
        item.x = p.x - 380 + ((n * 167) % 760);
        item.y = p.y - 470 - (n % 3) * 40;
        n += 1;
      }
    }
  }
}

function buildWallAt(state, x, y) {
  // Craft a wall through the game's own craft(), then slide it to the
  // staged spot (the craft places it in front of Ash; the scene wants
  // a camp corner, not a wall on the camera axis).
  craft(state, 'wall');
  const wall = state.walls[state.walls.length - 1];
  if (wall) {
    wall.x = x;
    wall.y = y;
  }
}

export const SHOT_NAMES = ['cover', 'gather', 'night', 'craft'];

export function setupShot(state, name) {
  state.helpOpen = false;
  const p = state.player;
  const DL = dayLength();
  if (name === 'cover') {
    // Day 3, midday: the full survival loop in one frame — campfire lit
    // beside Ash, two wooden walls forming the camp corner, torch lit,
    // spear in hand, stores stocked, a wolf held close at the fire's
    // edge and a deer grazing by the lake.
    state.shotCaption = 'DAY 3 — camp built: fire, fence, torch + spear; wolf held by firelight';
    setClock(state, 2 * DL + 42);
    give(state, 34, 12, 7, 3);
    movePlayerNear(state, CFG.worldW / 2, CFG.worldH / 2);
    p.facing = -Math.PI / 2;
    craft(state, 'campfire');
    // Stand south-west of the fire, facing it: the flame sits up-right
    // of Ash in frame, clear of his silhouette. Face mostly east so
    // the lit torch and spear read in profile against the grass.
    standBesideFire(state, -105, 55);
    p.facing = -0.2;
    craft(state, 'torch');
    craft(state, 'spear');
    // One connected fence line north of the camp (walls spaced to
    // touch, so the barrier reads as a fence, not loose crates) plus a
    // west wall: a built corner the wolf prowls outside of.
    buildWallAt(state, p.x - 150, p.y - 70);
    buildWallAt(state, p.x - 80, p.y - 145);
    buildWallAt(state, p.x - 55, p.y - 145);
    buildWallAt(state, p.x - 30, p.y - 145);
    buildWallAt(state, p.x - 5, p.y - 145);
    // No floaters: the craft texts would stack over the camp and
    // garble; the log and the caption tell the story.
    state.floaters = [];
    p.hp = 92;
    p.hunger = 74;
    // Third-person camera looks north from behind Ash: everything in
    // frame sits north of him (smaller y), within ~260 of his
    // east-west line. The wolf is close and large, held back by the
    // firelight (hesitating, as the fire mechanic makes it).
    spawnWolf(state, p.x + 150, p.y - 95);
    const wolf = state.wolves[state.wolves.length - 1];
    facePlayer(wolf, p);
    wolf.hesitating = true;
    const deer = state.deer[0];
    deer.x = p.x - 215;
    deer.y = p.y - 120;
    deer.dir = Math.PI;
    deer.fleeing = false;
    parkDeer(state, deer);
    clearNear(state, p.x + 60, p.y - 60, 165);
    clearNear(state, wolf.x, wolf.y, 120);
    state.log = [];
    say(state, 'Walls up — the camp can hold the night.');
    say(state, 'Campfire built — warmth, light and slow healing.');
    say(state, 'A wolf waits beyond the firelight…');
  } else if (name === 'gather') {
    // Day 2, rain: mid-chop at a tree ("+1 Wood", chips flying), a
    // berry bush and a stone rock in frame, stores already started.
    state.shotCaption = 'DAY 2 — chopping wood in the rain; berries + stone in reach';
    setClock(state, DL + 30);
    state.rain = 1;
    give(state, 1, 2, 3, 0);
    const tree = nearestTree(state);
    movePlayerNear(state, tree.x - 40, tree.y + 14);
    p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
    gatherSwing(state);
    gatherSwing(state);
    // Show the chop mid-swing (the game's own swing arc toward the
    // trunk) and slide the "+1 Wood" floater off the foliage onto the
    // grass beside Ash, so the pickup reads at a glance.
    p.swing = 0.28;
    // One "+1 Wood" only: two swings stacked two texts on the tree.
    state.floaters = state.floaters.slice(-1);
    const woodFloater = state.floaters[state.floaters.length - 1];
    if (woodFloater) {
      woodFloater.x = tree.x - 58;
      woodFloater.y = tree.y - 34;
    }
    addParticles(state, tree.x - 6, tree.y - 16, 10, '#c98f4e', 120);
    p.hp = 88;
    p.hunger = 71;
    const bush = state.bushes[0];
    bush.x = p.x + 95;
    bush.y = p.y + 55;
    bush.berries = 3;
    const rock = state.rocks[0];
    rock.x = p.x - 120;
    rock.y = p.y - 30;
    const deer = state.deer[0];
    deer.x = p.x + 230;
    deer.y = p.y - 170;
    deer.dir = Math.PI / 2;
    deer.fleeing = false;
    parkDeer(state, deer);
    say(state, 'Berries + stone nearby — stock up for dusk.');
    say(state, 'Chop chop — the tree is almost down.');
  } else if (name === 'night') {
    // Day 3, deep night: Ash's spear strike has just driven the near
    // wolf back (swing arc, hit particles, "-34", wolf HP bar); a
    // second wolf hesitates behind the west wall at the firelight's
    // edge and a third circles in the dark behind. Campfire beside
    // Ash, torch lit, moon up, HP/hunger under pressure.
    state.shotCaption = 'NIGHT, DAY 3 — spear strike drives a wolf back; fire + walls hold';
    setClock(state, 2 * DL + CFG.daySeconds + 22);
    give(state, 20, 9, 5, 1);
    movePlayerNear(state, CFG.worldW / 2, CFG.worldH / 2);
    p.facing = -Math.PI / 2;
    craft(state, 'campfire');
    // Stand south-east of the fire so the flame sits up-left of Ash,
    // clear of the strike happening up-right.
    standBesideFire(state, 100, 60);
    craft(state, 'torch');
    craft(state, 'spear');
    buildWallAt(state, p.x - 150, p.y - 85);
    buildWallAt(state, p.x + 120, p.y - 165);
    // Clear the craft floaters so the strike's damage floater is the
    // one text over the action.
    state.floaters = [];
    // Near wolf inside spear range, east: face it and strike through
    // the game's own attack, so the frame shows a real hit with the
    // swing arc sweeping toward the wolf.
    spawnWolf(state, p.x + 58, p.y - 18);
    const struck = state.wolves[state.wolves.length - 1];
    p.facing = Math.atan2(struck.y - p.y, struck.x - p.x);
    playerAttack(state);
    // Keep the "-34" damage text close over the struck wolf instead of
    // drifting up toward the wall behind it.
    const dmgFloater = state.floaters[state.floaters.length - 1];
    if (dmgFloater) dmgFloater.y += 20;
    facePlayer(struck, p);
    struck.bob = 0.4;
    addParticles(state, struck.x, struck.y - 12, 8, '#ffd27a', 95);
    // West wolf behind the wall at the firelight's edge, hesitating
    // as the mechanic makes it near fire; third wolf in the dark
    // north-east, also held by the light.
    spawnWolf(state, p.x - 215, p.y - 100);
    const held = state.wolves[state.wolves.length - 1];
    facePlayer(held, p);
    held.hesitating = true;
    spawnWolf(state, p.x + 215, p.y - 185);
    const circling = state.wolves[state.wolves.length - 1];
    facePlayer(circling, p);
    circling.hesitating = true;
    parkDeer(state, null);
    clearNear(state, held.x, held.y, 130);
    clearNear(state, p.x + 40, p.y - 70, 150);
    clearNear(state, p.x, p.y + 60, 185);
    p.hp = 78;
    p.hunger = 61;
    state.log = [];
    say(state, 'The wall holds the west wolf back.');
    say(state, 'Night falls — wolves are out!');
    say(state, 'Spear strike! Stay near the fire.');
  } else if (name === 'craft') {
    // Day 3 dusk: the crafting menu open with its wood trade-off, and
    // the consequences already standing in frame — campfire lit and a
    // wall raised to the left of the menu, spear in hand, a deer in
    // the meadow behind.
    state.shotCaption = 'DUSK, DAY 3 — crafting beside the lit camp: spend wood on what saves you';
    setClock(state, 2 * DL + CFG.daySeconds - 8);
    give(state, 20, 10, 6, 2);
    movePlayerNear(state, CFG.worldW / 2, CFG.worldH / 2);
    p.facing = -Math.PI / 2;
    craft(state, 'spear');
    craft(state, 'torch');
    craft(state, 'campfire');
    buildWallAt(state, p.x - 205, p.y - 175);
    // Slide the lit campfire left of the menu so fire + wall both
    // read as built consequences beside the choices.
    const fire = state.fires[state.fires.length - 1];
    if (fire) {
      fire.x = p.x - 185;
      fire.y = p.y - 92;
    }
    state.floaters = [];
    // Face mostly east so Ash reads in profile beside the panel, spear
    // and lit torch visible, instead of a back turned to the camera.
    p.facing = -0.35;
    state.craftOpen = true;
    p.hp = 84;
    p.hunger = 66;
    // Deer in the north-west meadow: visible beside Ash and the camp,
    // clear of the right-docked crafting panel.
    const deer = state.deer[1] || state.deer[0];
    deer.x = p.x - 320;
    deer.y = p.y - 210;
    deer.dir = Math.PI / 2;
    deer.fleeing = false;
    parkDeer(state, deer);
    clearNear(state, p.x - 195, p.y - 130, 120);
    state.log = [];
    say(state, 'Dusk — craft now, before the wolves come.');
    say(state, 'Campfire lit, wall raised — spend wood wisely.');
  } else {
    setClock(state, 20);
  }
}
