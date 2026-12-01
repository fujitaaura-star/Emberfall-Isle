// Emberfall Isle — the 3D models. Everything the eye sees is built here
// from three.js primitives: the terrain with its hills, beach and lake,
// the trees and rocks and berry bushes, Ash the humanoid keeper, the deer
// and the wolves, the campfire and the walls. No textures, no network —
// just geometry, light and shadow. Models face +X when their rotation is 0;
// the renderer turns them with rotation.y = -facing.
import { CFG } from './config.js';
import { heightAt, POND, valueNoise } from './world.js';

// A small deterministic hash from a world position, for per-instance
// variation that never changes between frames or loads.
export function hash01(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// three.js r149 treats colours as linear values and brightens them on
// output (sRGB encoding), so every colour here is converted from sRGB to
// linear at creation — the rendered colour then matches the hex written.
const std = (color, roughness = 0.95) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  m.color.convertSRGBToLinear();
  return m;
};
const basic = (color) => {
  const m = new THREE.MeshBasicMaterial({ color });
  m.color.convertSRGBToLinear();
  return m;
};
const lin = (mat) => {
  mat.color.convertSRGBToLinear();
  return mat;
};

export const MAT = {
  trunk: std(0x6b4423),
  pine: [std(0x2e7d32), std(0x388e3c), std(0x43a047)],
  oakLeaf: [std(0x4c8a3a), std(0x5d9c46), std(0x6aab52)],
  rock: [std(0x8d97a3), std(0x7a828d)],
  rockLight: std(0xaab3bd),
  bush: [std(0x2f6b2f), std(0x357a35), std(0x3d8b40)],
  berry: basic(0xe2607a),
  wood: std(0x8a5a2b),
  woodLight: std(0xa9743c),
  skin: std(0xf2c79b, 0.7),
  tunic: std(0xc65a1e),
  hood: std(0xa34a16),
  boot: std(0x4a3220),
  belt: std(0x5d3a17),
  spearWood: std(0x8a5a2b),
  spearTip: std(0xcfd6dd, 0.35),
  wolf: std(0x4a4e59),
  wolfHes: std(0x5a5f6b),
  wolfDark: std(0x3a3d47),
  wolfEyeDay: basic(0xc33),
  wolfEyeNight: basic(0xffd23e),
  deer: std(0xb98a56),
  deerDark: std(0x8a6a3d),
  deerLeg: std(0xa87f4e),
  stone: std(0x8d97a3),
  flowerStem: std(0x3d7a35),
  flower: [basic(0xf2d06b), basic(0xe2607a), basic(0xffffff)],
  cloud: lin(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.85, fog: false })),
  water: lin(new THREE.MeshStandardMaterial({ color: 0x2e6f8e, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 })),
  sea: lin(new THREE.MeshStandardMaterial({ color: 0x1d4e6b, roughness: 0.35, metalness: 0.1 })),
};

// ---- shared geometries ---------------------------------------------------
const GEO = {
  trunk: new THREE.CylinderGeometry(5, 8, 42, 7),
  pineCone1: new THREE.ConeGeometry(26, 40, 8),
  pineCone2: new THREE.ConeGeometry(20, 36, 8),
  pineCone3: new THREE.ConeGeometry(13, 30, 8),
  oakTrunk: new THREE.CylinderGeometry(6, 10, 40, 7),
  oakBall1: new THREE.IcosahedronGeometry(20, 1),
  oakBall2: new THREE.IcosahedronGeometry(17, 1),
  oakBall3: new THREE.IcosahedronGeometry(15, 1),
  rock: new THREE.DodecahedronGeometry(15, 0),
  bushBall: new THREE.SphereGeometry(12, 10, 8),
  berry: new THREE.SphereGeometry(3, 8, 6),
  log: new THREE.CylinderGeometry(3, 3, 30, 7),
  stone: new THREE.DodecahedronGeometry(5, 0),
  plankV: new THREE.BoxGeometry(8, 30, 3),
  plankH: new THREE.BoxGeometry(30, 6, 2),
  wolfBody: new THREE.SphereGeometry(14, 14, 10),
  wolfHead: new THREE.BoxGeometry(13, 10, 11),
  wolfSnout: new THREE.BoxGeometry(9, 6, 7),
  wolfEar: new THREE.ConeGeometry(3, 7, 4),
  wolfEye: new THREE.SphereGeometry(2.2, 8, 6),
  wolfLeg: new THREE.CylinderGeometry(3, 3, 14, 6),
  wolfTail: new THREE.CylinderGeometry(2, 2, 14, 6),
  deerBody: new THREE.SphereGeometry(13, 14, 10),
  deerHead: new THREE.SphereGeometry(6.5, 10, 8),
  deerLeg: new THREE.CylinderGeometry(1.8, 1.8, 16, 6),
  deerEar: new THREE.BoxGeometry(6, 2.5, 3),
  antler: new THREE.CylinderGeometry(0.9, 0.9, 12, 5),
  flowerStem: new THREE.CylinderGeometry(0.5, 0.5, 8, 5),
  flowerHead: new THREE.ConeGeometry(2.5, 6, 6),
};

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// ---- trees, rocks, bushes ------------------------------------------------
export function makeTree(t) {
  const g = new THREE.Group();
  const v = hash01(t.x, t.y);
  const foliage = new THREE.Group();
  if (t.kind === 1) {
    // Oak: broad trunk and three leafy crowns, the trunk reaching into them.
    foliage.add(mesh(GEO.oakTrunk, MAT.trunk, 0, 20, 0));
    foliage.add(mesh(GEO.oakBall1, MAT.oakLeaf[0], 0, 48, 0));
    foliage.add(mesh(GEO.oakBall2, MAT.oakLeaf[1], -13, 38, 6));
    foliage.add(mesh(GEO.oakBall3, MAT.oakLeaf[2], 12, 40, -5));
  } else {
    // Pine: trunk and stacked cones; kind 2 is taller and narrower.
    const tall = t.kind === 2;
    foliage.add(mesh(GEO.trunk, MAT.trunk, 0, tall ? 25 : 21, 0));
    const c1 = mesh(GEO.pineCone1, MAT.pine[t.kind % 3], 0, tall ? 62 : 52, 0);
    const c2 = mesh(GEO.pineCone2, MAT.pine[(t.kind + 1) % 3], 0, tall ? 86 : 76, 0);
    const c3 = mesh(GEO.pineCone3, MAT.pine[(t.kind + 2) % 3], 0, tall ? 108 : 96, 0);
    if (tall) {
      c1.scale.set(0.85, 1.15, 0.85);
      c2.scale.set(0.85, 1.15, 0.85);
      c3.scale.set(0.85, 1.15, 0.85);
    }
    foliage.add(c1, c2, c3);
  }
  g.add(foliage);
  g.scale.setScalar(0.9 + v * 0.25);
  g.userData.foliage = foliage;
  return g;
}

export function makeRock(r) {
  const g = new THREE.Group();
  const v = hash01(r.x, r.y);
  const rock = mesh(GEO.rock, MAT.rock[r.kind % 2], 0, 8, 0);
  rock.scale.set(1.3 + v * 0.3, 0.8, 1 + v * 0.2);
  rock.rotation.y = v * Math.PI * 2;
  g.add(rock);
  const facet = mesh(GEO.rock, MAT.rockLight, 4, 14, -3);
  facet.scale.set(0.4, 0.3, 0.4);
  facet.rotation.set(v * 2, v * 3, 0);
  g.add(facet);
  return g;
}

export function makeBush(b) {
  const g = new THREE.Group();
  const v = hash01(b.x, b.y);
  g.add(mesh(GEO.bushBall, MAT.bush[0], -10, 8, 0));
  g.add(mesh(GEO.bushBall, MAT.bush[1], 9, 9, -2));
  g.add(mesh(GEO.bushBall, MAT.bush[2], 0, 14, 3));
  const berries = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + v * 6;
    const berry = mesh(GEO.berry, MAT.berry, Math.cos(a) * 11, 12 + Math.sin(a) * 5, 8);
    berry.castShadow = false;
    g.add(berry);
    berries.push(berry);
  }
  g.userData.berries = berries;
  return g;
}

// A flame is a billboard, not a cone: a procedural flame texture on a
// plane that always faces the camera reads as fire from every angle.
// The texture is drawn once at load; no image is downloaded.
let flameTex = null;
function getFlameTexture() {
  if (flameTex) return flameTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 84, 4, 64, 84, 62);
  grad.addColorStop(0, 'rgba(255, 243, 176, 1)');
  grad.addColorStop(0.35, 'rgba(255, 201, 60, 0.9)');
  grad.addColorStop(0.65, 'rgba(255, 122, 26, 0.55)');
  grad.addColorStop(1, 'rgba(255, 122, 26, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(64, 6);
  g.bezierCurveTo(94, 48, 102, 82, 64, 120);
  g.bezierCurveTo(26, 82, 34, 48, 64, 6);
  g.fill();
  flameTex = new THREE.CanvasTexture(c);
  return flameTex;
}

function makeFlamePlane(w, h) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    // Normal blending: the flame keeps its orange colour over a bright day
    // sky as well as over the dark night (additive washed it white by day).
    new THREE.MeshBasicMaterial({ map: getFlameTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  m.castShadow = false;
  return m;
}

// ---- campfire and wall ----------------------------------------------------
export function makeFire(f) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(GEO.stone, MAT.stone, Math.cos(a) * 20, 4, Math.sin(a) * 20));
  }
  const log1 = mesh(GEO.log, MAT.trunk, 0, 5, 0);
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = 0.5;
  const log2 = mesh(GEO.log, MAT.trunk, 0, 5, 0);
  log2.rotation.z = Math.PI / 2;
  log2.rotation.y = -0.5;
  g.add(log1, log2);
  const outer = makeFlamePlane(44, 62);
  outer.position.set(0, 28, 0);
  const inner = makeFlamePlane(26, 38);
  inner.position.set(0, 22, 0);
  g.add(outer, inner);
  const light = new THREE.PointLight(0xff8c2a, 2.2, 320, 1.8);
  light.position.set(0, 34, 0);
  g.add(light);
  g.userData.flames = [outer, inner];
  g.userData.light = light;
  return g;
}

export function makeWall(w) {
  const g = new THREE.Group();
  for (const x of [-8, 0, 8]) g.add(mesh(GEO.plankV, MAT.wood, x, 15, 0));
  g.add(mesh(GEO.plankH, MAT.woodLight, 0, 10, 1.5));
  g.add(mesh(GEO.plankH, MAT.woodLight, 0, 22, 1.5));
  // Broad face toward the south, where the camera is, so a raised wall
  // reads as a barrier instead of an edge-on board.
  g.rotation.y = 0;
  return g;
}

// ---- flowers (static decor) ----------------------------------------------
export function makeFlower(x, y) {
  const g = new THREE.Group();
  const v = hash01(x, y);
  for (let i = 0; i < 3; i++) {
    const dx = (v * 7 - 3) + i * 5 - 5;
    const stem = mesh(GEO.flowerStem, MAT.flowerStem, dx, 4, (v * 5 - 2.5) + i * 2 - 2);
    stem.castShadow = false;
    const head = mesh(GEO.flowerHead, MAT.flower[i % 3], dx, 9, stem.position.z);
    head.castShadow = false;
    g.add(stem, head);
  }
  return g;
}

// ---- Ash, the player -------------------------------------------------------
export function makePlayer() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  // Legs, pivoted at the hip so they can swing when walking.
  const legGeo = new THREE.BoxGeometry(6, 20, 7);
  const footGeo = new THREE.BoxGeometry(6, 4, 9);
  const legL = new THREE.Group();
  legL.position.set(0, 20, 4.5);
  legL.add(mesh(legGeo, MAT.boot, 0, -10, 0));
  legL.add(mesh(footGeo, MAT.boot, 0, -18, 1));
  const legR = new THREE.Group();
  legR.position.set(0, 20, -4.5);
  legR.add(mesh(legGeo, MAT.boot, 0, -10, 0));
  legR.add(mesh(footGeo, MAT.boot, 0, -18, 1));
  // Legs hang from the group itself, not from the upper body, so the walk
  // bob (applied to the upper body) never lifts the feet off the ground.
  g.add(legL, legR);
  // Tunic torso and belt.
  const torsoMat = MAT.tunic.clone();
  const torso = mesh(new THREE.CylinderGeometry(7, 10, 18, 10), torsoMat, 0, 29, 0);
  const belt = mesh(new THREE.CylinderGeometry(10.2, 10.2, 2, 10), MAT.belt, 0, 22, 0);
  body.add(torso, belt);
  // Cloak panel on the back.
  const cloak = mesh(new THREE.BoxGeometry(2, 20, 16), MAT.hood, -8, 28, 0);
  cloak.rotation.z = 0.22;
  body.add(cloak);
  // Head: hood with the face showing forward (+X).
  const hoodMat = MAT.hood.clone();
  const hood = mesh(new THREE.SphereGeometry(7.2, 12, 10), hoodMat, -1.5, 45, 0);
  hood.scale.set(1, 0.95, 1);
  const face = mesh(new THREE.SphereGeometry(6, 12, 10), MAT.skin, 1.5, 44, 0);
  const eyeGeo = new THREE.SphereGeometry(0.9, 8, 6);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2b1d12 });
  body.add(hood, face);
  body.add(mesh(eyeGeo, eyeMat, 6.5, 45.5, 2.5));
  body.add(mesh(eyeGeo, eyeMat, 6.5, 45.5, -2.5));
  // Arms, pivoted at the shoulder. The torch hangs from the near arm.
  const armGeo = new THREE.CylinderGeometry(3, 3, 16, 7);
  const handGeo = new THREE.SphereGeometry(3, 8, 6);
  const armL = new THREE.Group();
  armL.position.set(0, 36, -9);
  armL.add(mesh(armGeo, MAT.tunic, 0, -8, 0));
  armL.add(mesh(handGeo, MAT.skin, 0, -16, 0));
  const armR = new THREE.Group();
  armR.position.set(0, 36, 9);
  armR.add(mesh(armGeo, MAT.tunic, 0, -8, 0));
  armR.add(mesh(handGeo, MAT.skin, 0, -16, 0));
  body.add(armL, armR);
  // Torch in the near hand: stick, head, a billboard flame and its own
  // warm light.
  const torch = new THREE.Group();
  torch.position.set(2, -17, 0);
  const stick = mesh(new THREE.CylinderGeometry(1.2, 1.2, 10, 6), MAT.trunk, 0, 2, 0);
  const head = mesh(new THREE.ConeGeometry(2.5, 5, 6), MAT.wood, 0, 9, 0);
  const tFlame = makeFlamePlane(15, 21);
  tFlame.position.set(0, 15, 0);
  const torchLight = new THREE.PointLight(0xff8c2a, 1.8, 220, 1.8);
  torchLight.position.set(0, 14, 0);
  torch.add(stick, head, tFlame, torchLight);
  armR.add(torch);
  // Spear slung across the back when carried.
  const spear = new THREE.Group();
  spear.position.set(-4, 30, 0);
  spear.rotation.z = 0.9;
  const shaft = mesh(new THREE.CylinderGeometry(1.1, 1.1, 42, 6), MAT.spearWood, 0, 0, 0);
  const tip = mesh(new THREE.ConeGeometry(2, 7, 6), MAT.spearTip, 0, 24, 0);
  spear.add(shaft, tip);
  body.add(spear);
  // Swing arc: a flat ring sector in front, shown while striking.
  const swingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const swing = new THREE.Mesh(new THREE.RingGeometry(34, 50, 24, 1, -0.9, 1.8), swingMat);
  swing.rotation.x = -Math.PI / 2;
  swing.position.y = 2;
  swing.visible = false;
  g.add(swing);
  g.userData = {
    body, legL, legR, armL, armR, torch, torchFlame: tFlame, torchLight,
    spear, swing, swingMat, flashMats: [torsoMat, hoodMat],
  };
  return g;
}

// ---- deer and wolves --------------------------------------------------------
export function makeDeer(d) {
  const g = new THREE.Group();
  const body = mesh(GEO.deerBody, MAT.deer, 0, 18, 0);
  body.scale.set(1.5, 0.8, 0.75);
  g.add(body);
  g.add(mesh(GEO.deerHead, MAT.deer, 19, 24, 0));
  const snout = mesh(new THREE.BoxGeometry(7, 5, 6), MAT.deerDark, 24, 21, 0);
  g.add(snout);
  const earL = mesh(GEO.deerEar, MAT.deer, 15, 29, 4);
  const earR = mesh(GEO.deerEar, MAT.deer, 15, 29, -4);
  g.add(earL, earR);
  // Antlers: two thin beams with a tine each.
  for (const z of [3, -3]) {
    const beam = mesh(GEO.antler, MAT.deerDark, 14, 32, z);
    beam.rotation.z = -0.35;
    const tine = mesh(GEO.antler, MAT.deerDark, 17, 35, z);
    tine.rotation.z = 0.7;
    g.add(beam, tine);
  }
  const tail = mesh(new THREE.BoxGeometry(4, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), -19, 20, 0);
  g.add(tail);
  const legs = [];
  for (const [x, z] of [[11, 5], [11, -5], [-11, 5], [-11, -5]]) {
    const leg = new THREE.Group();
    leg.position.set(x, 16, z);
    leg.add(mesh(GEO.deerLeg, MAT.deerLeg, 0, -8, 0));
    g.add(leg);
    legs.push(leg);
  }
  g.userData.legs = legs;
  g.userData.body = body;
  return g;
}

export function makeWolf(w) {
  const g = new THREE.Group();
  const body = mesh(GEO.wolfBody, MAT.wolf, 0, 17, 0);
  body.scale.set(1.5, 0.9, 0.95);
  g.add(body);
  // A slightly lighter head than the body, so the face reads at a glance.
  g.add(mesh(GEO.wolfHead, MAT.wolfHes, 21, 24, 0));
  g.add(mesh(GEO.wolfSnout, MAT.wolfDark, 29, 21, 0));
  const earL = mesh(GEO.wolfEar, MAT.wolf, 18, 31, 4);
  const earR = mesh(GEO.wolfEar, MAT.wolf, 18, 31, -4);
  g.add(earL, earR);
  const eyeL = mesh(GEO.wolfEye, MAT.wolfEyeDay, 25, 26, 4);
  const eyeR = mesh(GEO.wolfEye, MAT.wolfEyeDay, 25, 26, -4);
  eyeL.castShadow = false;
  eyeR.castShadow = false;
  g.add(eyeL, eyeR);
  const tail = new THREE.Group();
  tail.position.set(-22, 22, 0);
  const tailMesh = mesh(GEO.wolfTail, MAT.wolfDark, -6, 4, 0);
  tailMesh.rotation.z = 0.7;
  tail.add(tailMesh);
  g.add(tail);
  const legs = [];
  for (const [x, z] of [[12, 6], [12, -6], [-12, 6], [-12, -6]]) {
    const leg = new THREE.Group();
    leg.position.set(x, 15, z);
    leg.add(mesh(GEO.wolfLeg, MAT.wolfDark, 0, -7, 0));
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { legs, tail, body, eyeL, eyeR };
  return g;
}

// ---- terrain, sea and lake ---------------------------------------------------
function terrainColor(x, y, h, seed, pathPts) {
  const n = valueNoise(x / 170, y / 170, seed + 23);
  // d is the distance inside the grass rect (negative on the beach ring).
  const d = Math.min(x - CFG.beach, CFG.worldW - CFG.beach - x, y - CFG.beach, CFG.worldH - CFG.beach - y);
  const grass = n < 0.4 ? [0.33, 0.59, 0.25] : n < 0.7 ? [0.36, 0.64, 0.29] : [0.41, 0.68, 0.33];
  const sand = [0.878, 0.788, 0.561];
  let r;
  let g;
  let b;
  if (d < 12) {
    // Beach: the sand ring plus a fringe just inside the grass edge.
    [r, g, b] = sand;
    if (d >= 0) {
      const k = d / 12;
      r += (grass[0] - r) * k;
      g += (grass[1] - g) * k;
      b += (grass[2] - b) * k;
    }
  } else if (d < 30) {
    // Sand fading into grass.
    const k = (d - 12) / 18;
    [r, g, b] = sand;
    r += (grass[0] - r) * k;
    g += (grass[1] - g) * k;
    b += (grass[2] - b) * k;
  } else if (h > 40) {
    // Rocky heights.
    r = 0.55;
    g = 0.59;
    b = 0.64;
    const k = Math.min(1, (h - 40) / 10);
    r += (0.42 - r) * k * 0.5;
    g += (0.46 - g) * k * 0.5;
    b += (0.51 - b) * k * 0.5;
  } else {
    [r, g, b] = grass;
  }
  // Wet lake bed.
  if (h < -1) {
    const k = Math.min(1, (-1 - h) / 8);
    r += (0.42 - r) * k;
    g += (0.35 - g) * k;
    b += (0.24 - b) * k;
  }
  // The worn dirt path from the landing clearing to the old fire ring.
  let minD = Infinity;
  for (const [px, py] of pathPts) {
    const dd = Math.hypot(x - px, y - py);
    if (dd < minD) minD = dd;
  }
  if (minD < 24) {
    const k = (1 - minD / 24) * 0.7;
    r += (0.63 - r) * k;
    g += (0.47 - g) * k;
    b += (0.27 - b) * k;
  }
  // Vertex colours are written in sRGB; convert to linear like the rest.
  const c = new THREE.Color(r, g, b);
  c.convertSRGBToLinear();
  return [c.r, c.g, c.b];
}

export function buildTerrain(seed) {
  const segX = 130;
  const segY = 95;
  const pos = [];
  const col = [];
  const idx = [];
  // The dirt path: quadratic Bezier from the clearing to the fire ring.
  const pathPts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const mt = 1 - t;
    pathPts.push([
      mt * mt * 1300 + 2 * mt * t * 1140 + t * t * 980,
      mt * mt * 950 + 2 * mt * t * 1040 + t * t * 990,
    ]);
  }
  for (let j = 0; j <= segY; j++) {
    for (let i = 0; i <= segX; i++) {
      const x = (i / segX) * CFG.worldW;
      const y = (j / segY) * CFG.worldH;
      const h = heightAt(x, y, seed);
      pos.push(x - CFG.worldW / 2, h, y - CFG.worldH / 2);
      col.push(...terrainColor(x, y, h, seed, pathPts));
    }
  }
  for (let j = 0; j < segY; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }),
  );
  terrain.receiveShadow = true;
  return terrain;
}

export function makeSea() {
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(5200, 3800),
    MAT.sea,
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -2.5;
  sea.receiveShadow = false;
  return sea;
}

export function makePond() {
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 40), MAT.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set(POND.x - CFG.worldW / 2, POND.waterY, POND.y - CFG.worldH / 2);
  water.receiveShadow = false;
  return water;
}

// ---- sky: clouds, sun, moon, stars -----------------------------------------
export function makeClouds() {
  const group = new THREE.Group();
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    const v = hash01(i * 91, i * 47);
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(v * 2);
    for (let k = 0; k < puffs; k++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(55 + v * 40, 10, 8),
        MAT.cloud,
      );
      puff.position.set((k - 1) * 70, (k % 2) * 12, (v * 60 - 30) + k * 10);
      puff.scale.set(1.6, 0.45, 1);
      puff.castShadow = false;
      cloud.add(puff);
    }
    cloud.position.set(-1400 + v * 2800, 130 + v * 90, -1200 + hash01(i * 13, i * 29) * 2400);
    group.add(cloud);
    clouds.push(cloud);
  }
  group.userData.clouds = clouds;
  return group;
}

export function makeSunDisc() {
  // A low sun is warm amber, never the pale noon white.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(90, 32),
    basic(0xffc46b),
  );
  sun.material.fog = false;
  return sun;
}

export function makeMoonDisc() {
  const moon = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(70, 32),
    basic(0xf4ead0),
  );
  disc.material.fog = false;
  const craterMat = basic(0xddd0b2);
  craterMat.fog = false;
  const c1 = new THREE.Mesh(new THREE.CircleGeometry(14, 12), craterMat);
  c1.position.set(-18, -10, 1);
  const c2 = new THREE.Mesh(new THREE.CircleGeometry(10, 12), craterMat);
  c2.position.set(16, 18, 1);
  moon.add(disc, c1, c2);
  return moon;
}

export function makeStars() {
  const n = 160;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = hash01(i * 3, i * 7) * Math.PI * 2;
    // Low over the horizon: the camera looks down, so only stars near the
    // horizon ever enter the frame.
    const e = 0.03 + hash01(i * 11, i * 5) * 0.12;
    const r = 2400;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }),
  );
  return stars;
}
