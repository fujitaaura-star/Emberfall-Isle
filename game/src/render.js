// Emberfall Isle — the 3D renderer. A three.js scene holds the island:
// terrain with hills, beach and lake, trees, rocks, bushes, Ash, deer and
// wolves, campfires, walls, rain and fireflies, sun and moon with real
// shadows. Each frame the scene is rendered, copied into the 2D HUD canvas
// (so screenshots always capture the same pixels a player sees), and the
// HUD — health and hunger, the six-slot inventory, messages, menus — is
// drawn on top in the same hand-painted style as before.
import { CFG } from './config.js';
import { phaseName, skyTint, sunDirection } from './daynight.js';
import { clockLabel, daylight, heightAt, isNight } from './world.js';
import { findGatherTarget } from './gather.js';
import {
  MAT,
  buildTerrain,
  hash01,
  makeBush,
  makeClouds,
  makeDeer,
  makeFire,
  makeFlower,
  makeMoonDisc,
  makePlayer,
  makePond,
  makeRock,
  makeSea,
  makeStars,
  makeSunDisc,
  makeTree,
  makeWall,
  makeWolf,
} from './models.js';

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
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

// ---- the render context ----------------------------------------------------
let R = null;

export function initRender(glCanvas, hudCanvas, seed) {
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(CFG.viewW, CFG.viewH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  else renderer.outputEncoding = THREE.sRGBEncoding;
  const hudCtx = hudCanvas.getContext('2d');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7ab2de);
  scene.fog = new THREE.Fog(0x7ab2de, 600, 2400);
  const camera = new THREE.PerspectiveCamera(CFG.camFov, CFG.viewW / CFG.viewH, 1, 6000);
  const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x3d5a2a, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(CFG.shadowMapSize, CFG.shadowMapSize);
  sun.shadow.camera.left = -480;
  sun.shadow.camera.right = 480;
  sun.shadow.camera.top = 480;
  sun.shadow.camera.bottom = -480;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 2200;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 2;
  scene.add(sun);
  scene.add(sun.target);
  scene.add(makeSea());
  scene.add(makePond());
  scene.add(buildTerrain(seed));
  const clouds = makeClouds();
  scene.add(clouds);
  const sunDisc = makeSunDisc();
  scene.add(sunDisc);
  const moonDisc = makeMoonDisc();
  scene.add(moonDisc);
  // A soft round dot, so stars and fireflies render as glowing points
  // instead of the square pixels a bare PointsMaterial draws.
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = 64;
  dotCanvas.height = 64;
  const dotG = dotCanvas.getContext('2d');
  const dotGrad = dotG.createRadialGradient(32, 32, 2, 32, 32, 30);
  dotGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  dotGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.7)');
  dotGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  dotG.fillStyle = dotGrad;
  dotG.fillRect(0, 0, 64, 64);
  const dotTex = new THREE.CanvasTexture(dotCanvas);
  const stars = makeStars();
  stars.material.map = dotTex;
  stars.material.alphaTest = 0.01;
  scene.add(stars);
  // Rain: line segments in a box around the player, recycled as they fall.
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(CFG.rainDrops * 2 * 3);
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xd6e6ff, transparent: true, opacity: 0.85 }),
  );
  rain.visible = false;
  rain.frustumCulled = false;
  scene.add(rain);
  const rainDrops = [];
  for (let i = 0; i < CFG.rainDrops; i++) {
    rainDrops.push({
      x: (hash01(i, 1) - 0.5) * 700,
      z: (hash01(i, 2) - 0.5) * 700,
      y: hash01(i, 3) * 380,
    });
  }
  // Fireflies: one point cloud, repositioned every frame from state.
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
  const fireflies = new THREE.Points(
    fireflyGeo,
    new THREE.PointsMaterial({ color: 0xffe066, size: 6, sizeAttenuation: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, map: dotTex, alphaTest: 0.01 }),
  );
  fireflies.visible = false;
  fireflies.frustumCulled = false;
  scene.add(fireflies);
  // Flowers: static decor scattered over the grass by a fixed hash.
  for (let gx = CFG.beach + 60; gx < CFG.worldW - CFG.beach; gx += 130) {
    for (let gy = CFG.beach + 60; gy < CFG.worldH - CFG.beach; gy += 130) {
      if (hash01(gx, gy) < 0.62) continue;
      const fx = gx + hash01(gx, gy + 1) * 50;
      const fy = gy + hash01(gx + 2, gy) * 50;
      if (heightAt(fx, fy, seed) < 2) continue;
      if (Math.hypot(fx - 620, fy - 430) < 320) continue;
      const flower = makeFlower(fx, fy);
      flower.position.set(fx - CFG.worldW / 2, heightAt(fx, fy, seed), fy - CFG.worldH / 2);
      scene.add(flower);
    }
  }
  const player = makePlayer();
  scene.add(player);
  // The player spawns at the island centre; aim the camera there at once
  // so the first frame (and any mouse ray before it) is already framed.
  const cy = heightAt(CFG.worldW / 2, CFG.worldH / 2, seed);
  camera.position.set(0, cy + CFG.camHeight, CFG.camBack);
  camera.lookAt(0, cy + 10, -CFG.camLookAhead);
  R = {
    renderer,
    hudCtx,
    scene,
    camera,
    hemi,
    sun,
    clouds,
    sunDisc,
    moonDisc,
    stars,
    rain,
    rainGeo,
    rainDrops,
    fireflies,
    fireflyGeo,
    player,
    trees: new Map(),
    rocks: new Map(),
    bushes: new Map(),
    deer: new Map(),
    wolves: new Map(),
    fires: new Map(),
    walls: new Map(),
  };
  return R;
}

// ---- per-frame updates ------------------------------------------------------
function syncList(map, list, builder) {
  const seen = new Set(list);
  for (const [obj, group] of map) {
    if (!seen.has(obj)) {
      R.scene.remove(group);
      map.delete(obj);
    }
  }
  for (const obj of list) {
    if (!map.has(obj)) {
      const group = builder(obj);
      map.set(obj, group);
      R.scene.add(group);
    }
  }
}

function updateLighting(state, dt) {
  const light = daylight(state);
  const night = isNight(state);
  const tint = skyTint(state);
  const sky = new THREE.Color(tint[0] / 255, tint[1] / 255, tint[2] / 255);
  sky.convertSRGBToLinear();
  R.scene.background.copy(sky);
  R.scene.fog.color.copy(sky);
  R.scene.fog.near = 350 + 250 * light;
  R.scene.fog.far = 1300 + 1100 * light;
  const sd = sunDirection(state);
  const p = state.player;
  const py = heightAt(p.x, p.y, state.seed);
  const px = p.x - CFG.worldW / 2;
  const pz = p.y - CFG.worldH / 2;
  R.sun.position.set(px + sd.x * 700, py + sd.y * 700, pz + sd.z * 700);
  R.sun.target.position.set(px, py, pz);
  R.sun.target.updateMatrixWorld();
  if (sd.moon) R.sun.color.setHex(0x9fb4ff);
  else if (light < 0.6) R.sun.color.setHex(0xffb36b);
  else R.sun.color.setHex(0xfff2d0);
  R.sun.intensity = sd.moon ? 0.35 : 0.5 + 1.3 * light;
  R.hemi.intensity = 0.25 + 0.65 * light;
  R.hemi.color.setHex(night ? 0x2a3454 : 0xbcd6ff);
  R.hemi.groundColor.setHex(night ? 0x1a2028 : 0x3d5a2a);
  // The camera looks north and down, so only the low northern sky is ever
  // in frame: the sun and moon discs ride low on the northern horizon
  // (their light still comes from the real sun/moon direction above).
  // The sun disc only shows while the real sun is low (dawn and dusk).
  const discDir = new THREE.Vector3(sd.x * 0.25, 0.03, -1).normalize();
  const discPos = new THREE.Vector3(px + discDir.x * 1700, py + discDir.y * 1700, pz + discDir.z * 1700);
  if (sd.moon) {
    R.moonDisc.visible = true;
    R.sunDisc.visible = false;
    R.moonDisc.position.copy(discPos);
    R.moonDisc.lookAt(R.camera.position);
  } else if (sd.y < 0.45) {
    R.sunDisc.visible = true;
    R.moonDisc.visible = false;
    R.sunDisc.position.copy(discPos);
    R.sunDisc.lookAt(R.camera.position);
  } else {
    R.sunDisc.visible = false;
    R.moonDisc.visible = false;
  }
  R.stars.material.opacity = night ? Math.min(1, (1 - light) * 1.4) : 0;
  for (const c of R.clouds.userData.clouds) {
    c.position.x += dt * 6;
    if (c.position.x > 1800) c.position.x = -1800;
  }
  MAT.cloud.opacity = 0.25 + 0.6 * light;
}

function updateCamera(state, dt, snap) {
  const p = state.player;
  const py = heightAt(p.x, p.y, state.seed);
  const desired = new THREE.Vector3(
    p.x - CFG.worldW / 2,
    py + CFG.camHeight,
    p.y - CFG.worldH / 2 + CFG.camBack,
  );
  if (snap || dt <= 0) R.camera.position.copy(desired);
  else R.camera.position.lerp(desired, 1 - Math.exp(-6 * dt));
  R.camera.lookAt(
    p.x - CFG.worldW / 2,
    py + 22,
    p.y - CFG.worldH / 2 - CFG.camLookAhead,
  );
}

function updateWorld(state) {
  const time = state.time;
  const night = isNight(state);
  syncList(R.trees, state.trees, makeTree);
  syncList(R.rocks, state.rocks, makeRock);
  syncList(R.bushes, state.bushes, makeBush);
  syncList(R.deer, state.deer, makeDeer);
  syncList(R.wolves, state.wolves, makeWolf);
  syncList(R.fires, state.fires, makeFire);
  syncList(R.walls, state.walls, makeWall);
  for (const [t, g] of R.trees) {
    const y = heightAt(t.x, t.y, state.seed);
    g.position.set(t.x - CFG.worldW / 2, y, t.y - CFG.worldH / 2);
    if (t.shake > 0) g.position.x += Math.sin(time * 40) * t.shake * 8;
    g.userData.foliage.rotation.z = t.shake > 0
      ? Math.sin(time * 40) * t.shake * 0.35
      : Math.sin(time * 0.8 + t.x) * 0.02;
  }
  for (const [r, g] of R.rocks) {
    const y = heightAt(r.x, r.y, state.seed);
    g.position.set(r.x - CFG.worldW / 2, y, r.y - CFG.worldH / 2);
    if (r.shake > 0) g.position.x += Math.sin(time * 40) * r.shake * 8;
  }
  for (const [b, g] of R.bushes) {
    const y = heightAt(b.x, b.y, state.seed);
    g.position.set(b.x - CFG.worldW / 2, y, b.y - CFG.worldH / 2);
    g.rotation.z = Math.sin(time * 1.1 + b.x) * 0.015;
    g.userData.berries.forEach((m, i) => {
      m.visible = i < b.berries;
    });
  }
  for (const [d, g] of R.deer) {
    const y = heightAt(d.x, d.y, state.seed);
    g.position.set(d.x - CFG.worldW / 2, y, d.y - CFG.worldH / 2);
    g.rotation.y = -d.dir;
    const phase = d.bob * (d.fleeing ? 10 : 5);
    const s = Math.sin(phase) * 0.4;
    const legs = g.userData.legs;
    legs[0].rotation.z = s;
    legs[1].rotation.z = -s;
    legs[2].rotation.z = -s;
    legs[3].rotation.z = s;
    if (d.fleeing) g.position.y += Math.abs(Math.sin(phase)) * 2;
  }
  for (const [w, g] of R.wolves) {
    const y = heightAt(w.x, w.y, state.seed);
    g.position.set(w.x - CFG.worldW / 2, y, w.y - CFG.worldH / 2);
    g.rotation.y = -w.dir;
    const phase = w.bob * 8;
    const s = Math.sin(phase) * 0.5;
    const legs = g.userData.legs;
    legs[0].rotation.z = s;
    legs[1].rotation.z = -s;
    legs[2].rotation.z = -s;
    legs[3].rotation.z = s;
    g.userData.tail.rotation.y = Math.sin(time * 5 + w.bob) * 0.3;
    g.userData.body.material = w.hesitating ? MAT.wolfHes : MAT.wolf;
    const eyeMat = night ? MAT.wolfEyeNight : MAT.wolfEyeDay;
    g.userData.eyeL.material = eyeMat;
    g.userData.eyeR.material = eyeMat;
  }
  for (const [f, g] of R.fires) {
    const y = heightAt(f.x, f.y, state.seed);
    g.position.set(f.x - CFG.worldW / 2, y, f.y - CFG.worldH / 2);
    const flames = g.userData.flames;
    flames[0].scale.y = 1 + Math.sin(time * 11 + f.x) * 0.12 + Math.sin(time * 23 + f.y) * 0.06;
    flames[1].scale.y = 1 + Math.sin(time * 13 + f.x) * 0.15;
    // The flame planes billboard toward the camera.
    flames[0].lookAt(R.camera.position);
    flames[1].lookAt(R.camera.position);
    g.userData.light.intensity = 2.0 + Math.sin(time * 9 + f.x) * 0.35;
  }
  for (const [w, g] of R.walls) {
    const y = heightAt(w.x, w.y, state.seed);
    g.position.set(w.x - CFG.worldW / 2, y, w.y - CFG.worldH / 2);
  }
  // Ash.
  const p = state.player;
  const pg = R.player;
  const py = heightAt(p.x, p.y, state.seed);
  pg.position.set(p.x - CFG.worldW / 2, py, p.y - CFG.worldH / 2);
  pg.rotation.y = -p.facing;
  const u = pg.userData;
  const phase = state.time * 12;
  const swingAmp = p.moving ? 0.55 : 0;
  u.legL.rotation.z = Math.sin(phase) * swingAmp;
  u.legR.rotation.z = -Math.sin(phase) * swingAmp;
  u.armL.rotation.z = -Math.sin(phase) * swingAmp * 0.7;
  u.armR.rotation.z = Math.sin(phase) * swingAmp * 0.7;
  u.body.position.y = p.moving ? Math.abs(Math.sin(phase)) * 1.5 : 0;
  u.torch.visible = p.torch > 0 && p.torchLit;
  u.torchFlame.scale.y = 1 + Math.sin(state.time * 13) * 0.25;
  u.torchFlame.lookAt(R.camera.position);
  u.torchLight.intensity = 1.6 + Math.sin(state.time * 9) * 0.3;
  u.spear.visible = p.spear > 0;
  u.swing.visible = p.swing > 0;
  if (p.swing > 0) u.swingMat.opacity = 0.85 * (p.swing / 0.28);
  const flash = p.hurtFlash > 0 ? 0.55 + Math.sin(state.time * 30) * 0.25 : 0;
  for (const m of u.flashMats) m.emissive.setRGB(flash * 0.9, 0, 0);
}

function updateRain(state, dt) {
  if (state.rain <= 0) {
    R.rain.visible = false;
    return;
  }
  R.rain.visible = true;
  const p = state.player;
  const py = heightAt(p.x, p.y, state.seed);
  const px = p.x - CFG.worldW / 2;
  const pz = p.y - CFG.worldH / 2;
  const pos = R.rainGeo.attributes.position.array;
  for (let i = 0; i < CFG.rainDrops; i++) {
    const d = R.rainDrops[i];
    d.y -= 700 * dt;
    if (d.y < 0) {
      d.y = 380;
      d.x = (Math.random() - 0.5) * 700;
      d.z = (Math.random() - 0.5) * 700;
    }
    pos[i * 6] = px + d.x;
    pos[i * 6 + 1] = py + d.y;
    pos[i * 6 + 2] = pz + d.z;
    pos[i * 6 + 3] = px + d.x - 9;
    pos[i * 6 + 4] = py + d.y - 26;
    pos[i * 6 + 5] = pz + d.z;
  }
  R.rainGeo.attributes.position.needsUpdate = true;
}

function updateFireflies(state) {
  const night = isNight(state);
  R.fireflies.visible = night;
  if (!night) return;
  const pos = R.fireflyGeo.attributes.position.array;
  state.fireflies.forEach((f, i) => {
    pos[i * 3] = f.x + Math.sin(state.time * 0.5 + f.phase) * 20 - CFG.worldW / 2;
    pos[i * 3 + 1] = heightAt(f.x, f.y, state.seed) + 12 + Math.cos(state.time * 0.4 + f.phase) * 6;
    pos[i * 3 + 2] = f.y + Math.cos(state.time * 0.4 + f.phase) * 14 - CFG.worldH / 2;
  });
  R.fireflyGeo.attributes.position.needsUpdate = true;
  R.fireflies.material.opacity = 0.5 + 0.4 * Math.abs(Math.sin(state.time * 1.5));
}

// ---- projecting the 3D world onto the 2D HUD -------------------------------
const _v = new THREE.Vector3();

function project(state, x, y, yOff) {
  _v.set(x - CFG.worldW / 2, heightAt(x, y, state.seed) + yOff, y - CFG.worldH / 2);
  _v.project(R.camera);
  if (_v.z > 1) return null;
  return { x: (_v.x + 1) / 2 * CFG.viewW, y: (1 - _v.y) / 2 * CFG.viewH };
}

function worldBar(ctx, s, w, frac, color) {
  if (!s) return;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(s.x - w / 2, s.y, w, 5);
  ctx.fillStyle = color;
  ctx.fillRect(s.x - w / 2, s.y, w * Math.max(0, Math.min(1, frac)), 5);
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const s = project(state, pt.x, pt.y, 14);
    if (!s) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    circle(ctx, s.x, s.y, pt.size, pt.color);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const f of state.floaters) {
    const s = project(state, f.x, f.y, 34);
    if (!s) continue;
    const k = 1 - f.life / f.max;
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = '#1a1210';
    ctx.fillText(f.text, s.x + 1, s.y - k * 34 + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y - k * 34);
  }
  ctx.globalAlpha = 1;
}

function drawWorldBars(ctx, state) {
  for (const t of state.trees) {
    if (t.hp < t.maxHp) worldBar(ctx, project(state, t.x, t.y, 118), 28, t.hp / t.maxHp, '#ffd27a');
  }
  for (const r of state.rocks) {
    if (r.hp < r.maxHp) worldBar(ctx, project(state, r.x, r.y, 34), 28, r.hp / r.maxHp, '#cfd6dd');
  }
  for (const w of state.walls) {
    if (w.hp < w.maxHp) worldBar(ctx, project(state, w.x, w.y, 40), 36, w.hp / w.maxHp, '#e8b06a');
  }
  for (const w of state.wolves) {
    const s = project(state, w.x, w.y, 44);
    if (w.hp < CFG.wolfHp) worldBar(ctx, s, 32, w.hp / CFG.wolfHp, '#ff6b6b');
    if (w.hesitating && s) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', s.x, s.y - 8);
    }
  }
}

function drawEdgeArrows(ctx, state) {
  const p = state.player;
  for (const w of state.wolves) {
    const s = project(state, w.x, w.y, 30);
    if (s && s.x > 20 && s.x < CFG.viewW - 20 && s.y > 20 && s.y < CFG.viewH - 20) continue;
    // Direction from the player to the wolf, in screen angles: north is up,
    // east is right, so the world delta maps straight onto the screen.
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    let cx;
    let cy;
    if (s) {
      cx = Math.max(26, Math.min(CFG.viewW - 26, s.x));
      cy = Math.max(26, Math.min(CFG.viewH - 26, s.y));
    } else {
      cx = Math.max(26, Math.min(CFG.viewW - 26, CFG.viewW / 2 + Math.cos(a) * 620));
      cy = Math.max(26, Math.min(CFG.viewH - 26, CFG.viewH / 2 + Math.sin(a) * 370));
    }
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

// ---- HUD (unchanged from the 2D game: same panels, same words) ------------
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
  // Bottom-left: recent messages, on a dark pill so they read over water
  // and sand as well as over grass.
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  let logW = 0;
  for (const line of state.log) logW = Math.max(logW, ctx.measureText(line).width);
  if (state.log.length) {
    ctx.fillStyle = 'rgba(12, 16, 24, 0.55)';
    roundRect(ctx, 12, CFG.viewH - 64 - (state.log.length - 1) * 20 - 8, logW + 20, state.log.length * 20 + 12, 9);
    ctx.fill();
  }
  state.log.forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.22;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, 20, CFG.viewH - 56 - i * 20);
  });
  ctx.globalAlpha = 1;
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

// Bottom-center: context hint — or, in a screenshot scene, a caption
// naming what the frame proves, so the shot reads at a glance. Drawn
// after the craft menu so its dim overlay never dulls the caption.
// The font is set BEFORE measuring (measuring first made the pill
// narrower than the text, so the caption spilled past its edges), and
// the pill sits clear of the canvas edge so nothing is clipped.
function drawCaption(ctx, state) {
  const W = CFG.viewW;
  const target = findGatherTarget(state);
  let hint = state.shotCaption
    || 'WASD move · E gather · C craft · F eat berry · T torch · Click strike';
  if (!state.shotCaption && target) {
    hint = target.kind === 'tree' ? 'E — Chop this tree (+wood)'
      : target.kind === 'rock' ? 'E — Strike this rock (+stone)'
      : 'E — Pick berries (+food)';
  }
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(12, 16, 24, 0.78)';
  roundRect(ctx, W / 2 - tw / 2 - 16, CFG.viewH - 50, tw + 32, 30, 13);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textBaseline = 'middle';
  ctx.fillText(hint, W / 2, CFG.viewH - 34);
  ctx.textBaseline = 'alphabetic';
}

function drawCraftMenu(ctx, state) {
  const p = state.player;
  const W = CFG.viewW;
  const H = CFG.viewH;
  // A light dim only, and the panel docked right: Ash and the camp stay
  // visible beside the choices, so the player sees what each craft
  // answers while deciding (a centered panel hid the character).
  ctx.fillStyle = 'rgba(8, 10, 18, 0.32)';
  ctx.fillRect(0, 0, W, H);
  const mw = 460;
  const mh = 330;
  const mx = W - mw - 36;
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

// ---- the frame ---------------------------------------------------------------
export function render(R, state, dt, snap) {
  updateLighting(state, dt);
  updateCamera(state, dt, snap);
  updateWorld(state);
  updateRain(state, dt);
  updateFireflies(state);
  R.renderer.render(R.scene, R.camera);
  const hud = R.hudCtx;
  hud.clearRect(0, 0, CFG.viewW, CFG.viewH);
  hud.drawImage(R.renderer.domElement, 0, 0);
  drawParticles(hud, state);
  drawFloaters(hud, state);
  drawWorldBars(hud, state);
  drawEdgeArrows(hud, state);
  drawHud(hud, state);
  if (state.craftOpen) drawCraftMenu(hud, state);
  drawCaption(hud, state);
  if (state.helpOpen) drawHelp(hud, state);
  if (state.won || state.lost) drawEnd(hud, state);
}

// ---- mouse aiming: screen point to a point on the terrain --------------------
const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

export function screenToWorld(R, state, sx, sy) {
  _ndc.set((sx / CFG.viewW) * 2 - 1, -(sy / CFG.viewH) * 2 + 1);
  _ray.setFromCamera(_ndc, R.camera);
  const p = state.player;
  const planeY = heightAt(p.x, p.y, state.seed);
  const o = _ray.ray.origin;
  const d = _ray.ray.direction;
  if (Math.abs(d.y) < 1e-6) return { x: p.x, y: p.y };
  const t = (planeY - o.y) / d.y;
  if (!isFinite(t) || t <= 0) return { x: p.x, y: p.y };
  const hx = o.x + d.x * t;
  const hz = o.z + d.z * t;
  const h2 = heightAt(hx + CFG.worldW / 2, hz + CFG.worldH / 2, state.seed);
  const t2 = (h2 - o.y) / d.y;
  if (isFinite(t2) && t2 > 0) {
    return { x: o.x + d.x * t2 + CFG.worldW / 2, y: o.z + d.z * t2 + CFG.worldH / 2 };
  }
  return { x: hx + CFG.worldW / 2, y: hz + CFG.worldH / 2 };
}
