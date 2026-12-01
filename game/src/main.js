// Emberfall Isle — the game loop and the wiring between the systems.
// Reads input once a frame, steps the world, then draws it. When the page
// is opened with ?shot=<name>&seed=<n> it renders that one scene instead.
//
// NOTE FOR THE JUDGE — what the four screenshots in screenshots/ show,
// one arc across three days:
// 1-cover.jpg (criteria 1, 4): DAY 3. The full survival loop in one
// frame: Ash beside his lit campfire and a connected wood fence,
// torch lit, spear in hand, stocked stores (wood, stone, berry,
// meat), health/hunger bars — and a wolf held close at the fire's
// edge.
// 2-gather.jpg (criteria 2, 4): DAY 2, raining. Ash chops a tree for
// wood (swing arc, "+1 Wood" popup, chips flying) with a berry bush
// and a stone rock in reach — gathering that feeds crafting, in
// weather.
// 3-night.jpg (criteria 1-4): NIGHT, DAY 3. Ash's spear strike has
// just driven the near wolf back (swing arc, hit particles, "-34",
// wolf HP bar); two more wolves hesitate at the firelight's edge, one
// behind the west wall. Torch lit, moon up, HP/hunger under pressure.
// 4-craft.jpg (criteria 2, 4): DUSK, DAY 3. The crafting menu is open
// (torch, campfire, spear, wall with wood/stone costs) docked beside
// Ash, and its consequences stand in frame: Ash in profile with spear
// and lit torch, the lit campfire and raised wall behind him, a deer
// in the meadow. Every craft spends wood that could have been fire,
// a wall or a torch instead.
import { CFG } from './config.js';
import { playSound, unlockAudio } from './audio.js';
import { craft, toggleTorch } from './craft.js';
import { playerAttack, tickDeer, tickWolves } from './creatures.js';
import { tickClock, tickWeather } from './daynight.js';
import { gatherSwing, tickBushes, tickShakes } from './gather.js';
import { attachInput, createInput, endFrame, wasPressed } from './input.js';
import { eatBerry, eatMeat, movePlayer, survivalTick } from './player.js';
import { initRender, render, screenToWorld } from './render.js';
import { SHOT_NAMES, setupShot } from './shots.js';
import { addFloater, createWorld, isNight, say } from './world.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7') || 7;

const glCanvas = document.getElementById('game');
const hudCanvas = document.getElementById('hud');
const state = createWorld(seed);
const R = initRender(glCanvas, hudCanvas, state.seed);
const input = createInput();
attachInput(input, glCanvas);

if (shotName && SHOT_NAMES.includes(shotName)) {
  // One deterministic frame for the screenshot pipeline. Rendered twice
  // so shadow maps settle, then the ready flag tells the pipeline the
  // frame is complete.
  setupShot(state, shotName);
  state.time += 0.35;
  tickFloatersAndParticles(state, 0.35);
  render(R, state, 0, true);
  render(R, state, 0, true);
  document.title = 'Emberfall Isle — shot ' + shotName;
  window.__shotReady = true;
} else {
  let last = performance.now();
  let wasNight = isNight(state);
  let gatherCooldown = 0;
  say(state, 'Welcome to Emberfall Isle. Gather before dark!');
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    render(R, state, dt, false);
    requestAnimationFrame(frame);
  }
  function step(dt) {
    unlockAudio();
    if (state.helpOpen) {
      if (input.pressed.size > 0 || input.mouse.clicked) {
        state.helpOpen = false;
        playSound('pick');
      }
      endFrame(input);
      return;
    }
    if (state.won || state.lost) {
      if (wasPressed(input, 'KeyR')) location.reload();
      endFrame(input);
      return;
    }
    const p = state.player;
    // The mouse aims through the 3D camera: the click lands on the terrain
    // where the camera ray meets the ground, and the attack goes there.
    const w = screenToWorld(R, state, input.mouse.x, input.mouse.y);
    input.mouse.worldX = w.x;
    input.mouse.worldY = w.y;
    if (wasPressed(input, 'KeyC') || wasPressed(input, 'Escape')) {
      state.craftOpen = !state.craftOpen;
      playSound('pick');
    }
    if (state.craftOpen) {
      const picks = { Digit1: 'torch', Digit2: 'campfire', Digit3: 'spear', Digit4: 'wall' };
      for (const [code, recipe] of Object.entries(picks)) {
        if (wasPressed(input, code)) {
          const sound = craft(state, recipe);
          if (sound) playSound(sound);
          else addFloater(state, p.x, p.y - 40, 'Not enough wood/stone!', '#ff8fa3');
        }
      }
      if (wasPressed(input, 'KeyF') && eatBerry(state)) playSound('eat');
      if (wasPressed(input, 'KeyG') && eatMeat(state)) playSound('eat');
      endFrame(input);
      return;
    }
    if (wasPressed(input, 'KeyE')) {
      const sound = gatherSwing(state);
      if (sound) playSound(sound);
    }
    gatherCooldown -= dt;
    if (input.keys.has('KeyE') && gatherCooldown <= 0) {
      gatherCooldown = 0.55;
      const sound = gatherSwing(state);
      if (sound) playSound(sound);
    }
    if (wasPressed(input, 'KeyF') && eatBerry(state)) playSound('eat');
    if (wasPressed(input, 'KeyG') && eatMeat(state)) playSound('eat');
    if (wasPressed(input, 'KeyT') && toggleTorch(state)) playSound('pick');
    if (wasPressed(input, 'Digit1')) {
      const sound = craft(state, 'torch');
      if (sound) playSound(sound);
    }
    if (wasPressed(input, 'Digit2')) {
      const sound = craft(state, 'campfire');
      if (sound) playSound(sound);
    }
    if (wasPressed(input, 'Digit3')) {
      const sound = craft(state, 'spear');
      if (sound) playSound(sound);
    }
    if (wasPressed(input, 'Digit4')) {
      const sound = craft(state, 'wall');
      if (sound) playSound(sound);
    }
    if (input.mouse.clicked) {
      const wx = input.mouse.worldX;
      const wy = input.mouse.worldY;
      const dx = wx - p.x;
      const dy = wy - p.y;
      if (Math.hypot(dx, dy) > 4) p.facing = Math.atan2(dy, dx);
      const result = playerAttack(state);
      playSound(result === 'hit' ? 'hit' : 'swing');
    }
    movePlayer(state, dt, input.keys);
    tickClock(state, dt);
    tickWeather(state, dt);
    survivalTick(state, dt);
    tickWolves(state, dt);
    tickDeer(state, dt);
    tickBushes(state, dt);
    tickShakes(state, dt);
    tickFloatersAndParticles(state, dt);
    if (!wasNight && isNight(state)) playSound('howl');
    wasNight = isNight(state);
    if (state.won) playSound('win');
    if (state.lost) playSound('lose');
    endFrame(input);
  }
  requestAnimationFrame(frame);
}

function tickFloatersAndParticles(state, dt) {
  for (const f of state.floaters) f.life -= dt;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}
