// Emberfall Isle — the day-night cycle and the weather. The clock drives
// everything dangerous: wolves only hunt after dusk, rain only falls by day,
// and the sky tells the player which it is without a word.
import { CFG } from './config.js';
import { dayLength, isNight } from './world.js';
import { spawnNightWolves } from './creatures.js';

export function tickClock(state, dt) {
  const wasNight = isNight(state);
  state.time += dt;
  const total = dayLength();
  const newDay = Math.floor(state.time / total) + 1;
  if (newDay !== state.day) {
    state.day = newDay;
    state.stats.daysLived = newDay - 1;
  }
  const nowNight = isNight(state);
  if (!wasNight && nowNight) {
    spawnNightWolves(state);
  }
  if (nowNight && state.wolves.length === 0 && state.time < CFG.daysToWin * total - 10) {
    // A quiet night never lasts: one more wolf slips from the trees.
    if (state.rng() < dt * 0.05) spawnNightWolves(state);
  }
}

export function tickWeather(state, dt) {
  state.rainTimer -= dt;
  if (state.rainTimer <= 0) {
    state.rainTimer = state.rng() * 40 + 25;
    if (!isNight(state)) {
      state.rain = state.rain > 0 ? 0 : 1;
    } else {
      state.rain = 0;
    }
  }
  if (isNight(state)) state.rain = 0;
}

// Sky colour for this moment, as [r, g, b] of the tint washed over the world.
export function skyTint(state) {
  const t = state.time % dayLength();
  const day = CFG.daySeconds;
  if (t < day * 0.7) return [122, 178, 222];
  if (t < day) {
    const k = (t - day * 0.7) / (day * 0.3);
    return [Math.round(122 + 110 * k), Math.round(178 - 60 * k), Math.round(222 - 110 * k)];
  }
  const night = CFG.nightSeconds;
  if (t < day + night * 0.25) return [70, 60, 110];
  if (t < day + night * 0.75) return [16, 20, 52];
  const k = (t - (day + night * 0.75)) / (night * 0.25);
  return [Math.round(16 + 106 * k), Math.round(20 + 158 * k), Math.round(52 + 170 * k)];
}

export function phaseName(state) {
  const t = state.time % dayLength();
  if (t < CFG.daySeconds * 0.7) return 'Day';
  if (t < CFG.daySeconds) return 'Dusk';
  if (t < CFG.daySeconds + CFG.nightSeconds * 0.75) return 'Night';
  return 'Dawn';
}
