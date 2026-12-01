// Emberfall Isle — tuning numbers. One place for every balance constant
// so the feel of the game can be adjusted without touching the systems.
export const CFG = {
  // World
  worldW: 2600,
  worldH: 1900,
  viewW: 1280,
  viewH: 800,
  beach: 90,
  treeCount: 46,
  rockCount: 26,
  bushCount: 22,
  deerCount: 5,
  // Time — one full day is 150 seconds: 95 of daylight, 55 of night.
  daySeconds: 95,
  nightSeconds: 55,
  daysToWin: 5,
  // Player
  playerSpeed: 205,
  playerRadius: 16,
  gatherRange: 74,
  gatherHitsTree: 3,
  gatherHitsRock: 3,
  bushBerries: 3,
  bushRegrowSeconds: 70,
  attackRange: 82,
  attackArc: 1.15,
  attackCooldown: 0.42,
  spearDamage: 34,
  bareDamage: 12,
  // Survival
  hungerDrainPerSecond: 0.42,
  berryHunger: 26,
  meatHunger: 48,
  starveDamagePerSecond: 2.2,
  fireHealPerSecond: 1.6,
  fireHealRange: 190,
  // Wolves
  wolfHp: 100,
  wolfSpeed: 96,
  wolfBite: 9,
  wolfBiteCooldown: 1.1,
  wolfSight: 520,
  fireKeepAway: 235,
  torchKeepAway: 150,
  wallHp: 70,
  // Crafting recipes: [wood, stone] cost, plus what they give.
  recipes: {
    torch: { wood: 2, stone: 0, label: 'Torch', hint: 'light + wolves keep back' },
    campfire: { wood: 5, stone: 3, label: 'Campfire', hint: 'light + heals + wolves avoid' },
    spear: { wood: 3, stone: 2, label: 'Spear', hint: 'fight wolves, hunt deer' },
    wall: { wood: 4, stone: 0, label: 'Wood Wall', hint: 'blocks wolves' },
  },
  // Look
  nightDarkness: 0.82,
  fireLight: 260,
  torchLight: 170,
  // 3D camera — third person, fixed north-up (W is up on screen).
  camHeight: 170,
  camBack: 210,
  camLookAhead: 70,
  camFov: 58,
  shadowMapSize: 1024,
  rainDrops: 240,
};
