// The shape of a save: one object holding the season clock, the purse, the terraces,
// the animals and the ledger, plus the tuning numbers the rest of the game reads.
// Everything here is plain data so save.js can round-trip it through JSON.

import { CROPS, seedStockFor } from './crops.js';
import { TIERS } from './terraces.js';

export const SEASON_NAME = 'Mistrise';
export const SEASON_DAYS = 28;
export const DAY_START = 6 * 60;
export const DAY_END = 22 * 60;

// Levels buy land, not power: each one raises the energy ceiling a little.
export const LEVEL_XP = [0, 120, 320, 700, 1400, 2400];
export const ENERGY_AT_LEVEL = [100, 112, 124, 136, 148, 160];

export const TOOLS = [
  { id: 'hoe', key: '1', name: 'Hoe', hint: 'break new ground' },
  { id: 'can', key: '2', name: 'Watering can', hint: 'water a plot' },
  { id: 'seed', key: '3', name: 'Seed pouch', hint: 'sow the chosen seed' },
  { id: 'sickle', key: '4', name: 'Sickle', hint: 'cut a ripe crop' },
];

// What each act costs in minutes of daylight and in energy.
export const COST = {
  till: { minutes: 10, energy: 3 },
  plant: { minutes: 5, energy: 1 },
  water: { minutes: 5, energy: 1 },
  harvest: { minutes: 5, energy: 1 },
  feed: { minutes: 5, energy: 1 },
  stock: { minutes: 10, energy: 2 },
};

export const FEED_PRICE = 15;
export const FEED_CROP = { id: 'mistbarley', qty: 2 };

export function newGame() {
  return {
    version: 1,
    seasonName: SEASON_NAME,
    day: 1,
    minutes: DAY_START,
    coins: 240,
    energy: ENERGY_AT_LEVEL[0],
    level: 1,
    xp: 0,
    terracesOpen: 1,
    plots: [],
    animals: { hen: 0, buffalo: 0, goat: 0 },
    feed: 6,
    seeds: seedStockFor(),
    store: {},          // harvested crop ids -> counts
    goods: { egg: 0, milk: 0, wool: 0, carp: 0 },
    orders: [],
    ledger: {
      earnedToday: 0,
      spentToday: 0,
      energyToday: 0,
      earnedSeason: 0,
      bestDay: 0,
      harvests: 0,
      sold: {},
      dayLog: [],
    },
    weather: 'clear',
    prices: {},
    tool: 'hoe',
    seed: 'dewpea',
    player: { x: 690, y: 600, face: -1, swing: 0, tool: 'hoe', walk: 0 },
    toasts: [],
    tutorial: 0,
    won: false,
    ended: [],
  };
}

/** The crop records a town sells; the shop lists them all and marks the locked ones. */
export function cropList() {
  return Object.values(CROPS);
}

/** Level for a lifetime XP total. */
export function levelForXp(xp) {
  let lv = 1;
  for (let i = 0; i < LEVEL_XP.length; i += 1) if (xp >= LEVEL_XP[i]) lv = i + 1;
  return lv;
}

export function energyCeiling(level) {
  return ENERGY_AT_LEVEL[Math.min(level, ENERGY_AT_LEVEL.length) - 1];
}

export function nextLevelXp(level) {
  if (level >= LEVEL_XP.length) return null;
  return LEVEL_XP[level];
}

export function clockLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')}${suffix}`;
}

export function tierCount() {
  return TIERS.length;
}
