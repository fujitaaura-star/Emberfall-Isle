// Emberfall Isle — gathering: chopping trees for wood, striking rocks for
// stone, picking berry bushes for food. Each hit answers at once: a shake,
// flying chips, a floating "+1" and a sound.
import { CFG } from './config.js';
import { addFloater, addParticles, say } from './world.js';

function nearestOf(list, x, y, range) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < range && d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return { item: best, dist: bestD };
}

export function findGatherTarget(state) {
  const p = state.player;
  const tree = nearestOf(state.trees, p.x, p.y, CFG.gatherRange);
  const rock = nearestOf(state.rocks, p.x, p.y, CFG.gatherRange);
  const bush = nearestOf(state.bushes.filter((b) => b.berries > 0), p.x, p.y, CFG.gatherRange);
  const options = [
    { kind: 'tree', ...tree },
    { kind: 'rock', ...rock },
    { kind: 'bush', ...bush },
  ].filter((o) => o.item);
  options.sort((a, b) => a.dist - b.dist);
  return options.length ? options[0] : null;
}

// One gather swing. Returns the sound the swing should make.
export function gatherSwing(state) {
  const p = state.player;
  const target = findGatherTarget(state);
  if (!target) return null;
  p.gatherTarget = target;
  if (target.kind === 'tree') {
    const tree = target.item;
    tree.hp -= 1;
    tree.shake = 0.25;
    p.wood += 1;
    state.stats.gathered += 1;
    addParticles(state, tree.x, tree.y - 20, 8, '#c98f4e', 110);
    addFloater(state, tree.x, tree.y - 46, '+1 Wood', '#ffd27a');
    if (tree.hp <= 0) {
      state.trees.splice(state.trees.indexOf(tree), 1);
      p.wood += 2;
      addParticles(state, tree.x, tree.y - 10, 18, '#8a5a2b', 150);
      addFloater(state, tree.x, tree.y - 60, '+2 Wood — tree felled!', '#ffd27a');
      say(state, 'Tree felled. +3 wood in all.');
    }
    return 'chop';
  }
  if (target.kind === 'rock') {
    const rock = target.item;
    rock.hp -= 1;
    rock.shake = 0.25;
    p.stone += 1;
    state.stats.gathered += 1;
    addParticles(state, rock.x, rock.y - 8, 7, '#9aa3ad', 100);
    addFloater(state, rock.x, rock.y - 30, '+1 Stone', '#cfd6dd');
    if (rock.hp <= 0) {
      state.rocks.splice(state.rocks.indexOf(rock), 1);
      p.stone += 2;
      addParticles(state, rock.x, rock.y - 6, 16, '#7c8590', 140);
      addFloater(state, rock.x, rock.y - 40, '+2 Stone — rock broken!', '#cfd6dd');
      say(state, 'Rock broken. +3 stone in all.');
    }
    return 'strike';
  }
  const bush = target.item;
  bush.berries -= 1;
  bush.regrow = CFG.bushRegrowSeconds;
  p.berry += 1;
  state.stats.gathered += 1;
  addParticles(state, bush.x, bush.y - 12, 6, '#e2607a', 80);
  addFloater(state, bush.x, bush.y - 30, '+1 Berry', '#ff8fa3');
  return 'pick';
}

export function tickBushes(state, dt) {
  for (const bush of state.bushes) {
    if (bush.berries < CFG.bushBerries) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) {
        bush.berries = CFG.bushBerries;
        bush.regrow = 0;
      }
    }
  }
}

export function tickShakes(state, dt) {
  for (const t of state.trees) if (t.shake > 0) t.shake -= dt;
  for (const r of state.rocks) if (r.shake > 0) r.shake -= dt;
}
