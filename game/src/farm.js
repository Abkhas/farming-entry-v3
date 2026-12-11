// Everything a tool does to a plot, in one place: break ground, sow, water, cut, and the
// carp that swim with the rice. Each act returns {ok, why} so the HUD can say why a
// click did nothing instead of silently swallowing it.

import { CROPS, stageIndex } from './crops.js';
import { COST } from './state.js';
import { cropFits, openPlots } from './terraces.js';
import { addXp, toast, spend, fmt } from './economy.js';
import { totalAnimals, ANIMALS } from './animals.js';

export const CARP_PRICE = 25;

export function plotUnder(game, x, y) {
  for (const plot of openPlots(game)) {
    if (x >= plot.x - 2 && x <= plot.x + plot.w + 2 && y >= plot.y - 2 && y <= plot.y + plot.h + 12) return plot;
  }
  return null;
}

function pay(game, kind) {
  const cost = COST[kind];
  if (game.energy < cost.energy) return { ok: false, why: 'out of energy — end the day at the barn' };
  if (game.minutes + cost.minutes > 22 * 60) return { ok: false, why: 'too late in the day' };
  game.energy -= cost.energy;
  game.minutes += cost.minutes;
  game.ledger.energyToday += cost.energy;
  return { ok: true };
}

export function till(game, plot) {
  if (plot.kind === 'paddy') return { ok: false, why: 'the paddy is already worked — sow it' };
  if (plot.soil === 'tilled') return { ok: false, why: 'this ground is already broken' };
  const cost = pay(game, 'till');
  if (!cost.ok) return cost;
  plot.soil = 'tilled';
  addXp(game, 1);
  return { ok: true, effect: 'dust' };
}

export function plant(game, plot, cropId) {
  const crop = CROPS[cropId];
  if (!crop) return { ok: false, why: 'no seed chosen' };
  if (plot.crop) return { ok: false, why: 'something is already growing here' };
  if (game.level < crop.level) return { ok: false, why: `${crop.name} needs level ${crop.level}` };
  if ((game.seeds[cropId] ?? 0) <= 0) return { ok: false, why: `no ${crop.name} seed in the pouch` };
  if (plot.kind === 'field' && plot.soil !== 'tilled') return { ok: false, why: 'break the ground with the hoe first' };
  if (!cropFits(crop, plot)) {
    return { ok: false, why: crop.wet ? 'Sunrice needs a flooded paddy' : 'this seed wants dry ground, not a paddy' };
  }
  const cost = pay(game, 'plant');
  if (!cost.ok) return cost;
  game.seeds[cropId] -= 1;
  if (game.seeds[cropId] === 0) delete game.seeds[cropId];
  plot.crop = { id: cropId, growth: 0, days: crop.days, justPlanted: true };
  plot.watered = false;
  return { ok: true, effect: 'sow' };
}

export function water(game, plot) {
  if (plot.watered) return { ok: false, why: 'already watered today' };
  if (plot.kind === 'field' && plot.soil === 'wild') return { ok: false, why: 'nothing to water on wild grass' };
  const cost = pay(game, 'water');
  if (!cost.ok) return cost;
  plot.watered = true;
  return { ok: true, effect: 'splash' };
}

export function harvest(game, plot) {
  if (!plot.crop) return { ok: false, why: 'nothing ripe here' };
  const crop = CROPS[plot.crop.id];
  const stage = stageIndex(crop, plot.crop.growth);
  if (stage < 3) return { ok: false, why: `${crop.name} is ${['sown', 'sprouting', 'leafing'][stage]} — not ripe` };
  const cost = pay(game, 'harvest');
  if (!cost.ok) return cost;
  game.store[crop.id] = (game.store[crop.id] ?? 0) + 1;
  let extra = null;
  if (plot.kind === 'paddy' && plot.fish) {
    game.goods.carp = (game.goods.carp ?? 0) + 1;
    extra = 'carp';
  }
  game.ledger.harvests += 1;
  addXp(game, crop.xp);
  if (crop.regrow) {
    plot.crop.growth = Math.max(0, crop.days - crop.regrow);
    plot.watered = false;
  } else {
    plot.crop = null;
    plot.fish = false;
  }
  return { ok: true, effect: 'harvest', extra, crop };
}

/** The tool the player holds, applied to a plot. */
export function useTool(game, plot) {
  switch (game.tool) {
    case 'hoe': return till(game, plot);
    case 'can': return water(game, plot);
    case 'seed': return plant(game, plot, game.seed);
    case 'sickle': return harvest(game, plot);
    default: return { ok: false, why: 'no tool in hand' };
  }
}

/** What the hover card says this tool would do here, without doing it. */
export function previewAct(game, plot) {
  if (!plot) return null;
  const crop = plot.crop ? CROPS[plot.crop.id] : null;
  switch (game.tool) {
    case 'hoe':
      if (plot.kind === 'paddy') return 'paddy — sow it';
      return plot.soil === 'tilled' ? 'already broken' : 'break ground · 3 energy';
    case 'can':
      return plot.watered ? 'watered today' : 'water · 1 energy';
    case 'seed': {
      const want = CROPS[game.seed];
      if (plot.crop) return `${crop.name} · ${stageIndex(crop, plot.crop.growth)}/3`;
      if (!want) return 'no seed chosen';
      if (!cropFits(want, plot)) return want.wet ? 'needs a paddy' : 'needs dry ground';
      return `sow ${want.name} · ${want.days}d`;
    }
    case 'sickle':
      if (!crop) return 'nothing to cut';
      return stageIndex(crop, plot.crop.growth) >= 3 ? `cut ${crop.name}` : `${crop.name} unripe`;
    default:
      return null;
  }
}

/** Feed owed tonight: one per hen and goat, two per buffalo. */
export function feedNeeded(game) {
  let need = 0;
  for (const [id, n] of Object.entries(game.animals)) need += (ANIMALS[id]?.feed ?? 0) * n;
  return need;
}

export function buyFeedFor(game, nights = 1) {
  const need = feedNeeded(game) * nights;
  if (need <= 0) return { ok: false, why: 'no animals to feed' };
  if (!spend(game, need * 15)) return { ok: false, why: `${fmt(need * 15 - game.coins)}g short` };
  game.feed += need;
  return { ok: true, qty: need };
}

/** Carp ride with the rice: stock every rice paddy that has none. */
export function stockCarp(game) {
  const plots = openPlots(game).filter((p) => p.kind === 'paddy' && p.crop && p.crop.id === 'sunrice' && !p.fish);
  if (plots.length === 0) return { ok: false, why: 'no rice paddy is waiting for carp' };
  let stocked = 0;
  for (const p of plots) {
    if (game.coins < CARP_PRICE) break;
    spend(game, CARP_PRICE);
    p.fish = true;
    stocked += 1;
  }
  if (stocked === 0) return { ok: false, why: `${CARP_PRICE}g short` };
  toast(game, `${stocked} paddy stocked with carp (+1 carp per rice cut)`, 'buy');
  return { ok: true, stocked };
}

export function animalCount(game) {
  return totalAnimals(game.animals);
}
