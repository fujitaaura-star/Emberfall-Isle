# Emberfall Isle

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/fujitaaura-star/Emberfall-Isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/fujitaaura-star/Emberfall-Isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete third-person 3D survival game, built for the make.fun
**"Make the best survival game"** bounty. You are Ash, keeper of the ember,
stranded on a wild isle. Gather wood, stone and berries by day, craft a
campfire, torch, spear and walls before dark, and survive **5 days** while
wolves hunt at night. Eat to stay fed; keep the ember alive.

## How it plays

- **WASD / arrows** — move · **E** — gather (chop trees, strike rocks, pick berries)
- **C** — crafting menu · **1–4** — craft torch / campfire / spear / wall
- **F** — eat a berry · **G** — eat meat · **T** — light the torch
- **Click** — strike with your spear (drives wolves off, hunts deer for meat)
- **R** — play again after winning or falling

Day and night change what is safe: wolves only hunt after dusk, firelight
makes them hesitate, walls make them chew, and a campfire slowly heals you.
Wood is spent on fire *or* walls *or* a torch — every craft is a choice
about what saves you tonight.

## What the screenshots prove

- **1-cover.jpg (criterion 1)** — a complete survival game in one frame:
  Ash beside a built campfire and a connected wood fence in daylight,
  health + hunger bars, a six-slot inventory, gathered stores, and a wolf
  held back at the firelight's edge.
- **2-gather.jpg (criterion 2)** — gathering that leads to crafting: Ash
  mid-chop on a tree in the rain, swing arc and wood chips flying, "+1
  Wood" readable, a berry bush and a stone rock in reach.
- **3-night.jpg (criterion 3)** — the day-night rhythm changing what is
  safe: deep night, campfire blazing, Ash's spear strike driving a wolf
  back ("-34" and its HP bar showing), more wolves held by fire and wall,
  torch lit, moon and fireflies out.
- **4-craft.jpg (criterion 4)** — look and originality: dusk light, Ash in
  profile beside the open crafting menu (torch, campfire, spear, wall —
  each spending the same wood), the lit campfire and a raised wall already
  standing behind him, a deer grazing in the meadow.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network: every file the game loads lives under `game/`,
all art is built procedurally in 3D (three.js, vendored as one `*.min.js`
file) and all sounds are synthesized with WebAudio. Screenshots are real
renders of this code (`?shot=cover|gather|night|craft&seed=1`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's vendored `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
