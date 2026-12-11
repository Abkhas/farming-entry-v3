// The mountain itself: four terraces stacked up the slope, each a band of plots, each
// bought with coins and a level. Geometry lives here so the renderer, the hover test and
// the click handler all read the same numbers.

import { CROPS } from './crops.js';

// Bottom terrace first: the farm grows upward as the farmer does.
export const TIERS = [
  {
    index: 0, id: 't1', name: 'Home step', kind: 'field', count: 8, w: 68,
    x0: 404, y0: 482, y1: 628, plotH: 48, cost: 0, level: 1,
    caption: 'dry terrace',
  },
  {
    index: 1, id: 't2', name: 'Paddy step', kind: 'paddy', count: 10, w: 64,
    x0: 170, y0: 382, y1: 478, plotH: 44, cost: 240, level: 2,
    caption: 'flooded paddy',
  },
  {
    index: 2, id: 't3', name: 'Wind step', kind: 'field', count: 10, w: 60,
    x0: 190, y0: 286, y1: 378, plotH: 38, cost: 620, level: 3,
    caption: 'dry terrace',
  },
  {
    index: 3, id: 't4', name: 'Suncrest', kind: 'paddy', count: 6, w: 56,
    x0: 322, y0: 190, y1: 282, plotH: 34, cost: 1480, level: 4,
    caption: 'flooded paddy',
  },
];

// The barn and one fenced yard stand on the flat left of the bottom terrace. The yard
// holds all three kinds of stock, drawn where YARD_SPOTS says so.
export const FARMSTEAD = [
  { id: 'barn', label: 'Hay barn', x: 26, y: 486, w: 160, h: 132 },
  { id: 'yard', label: 'Pens', x: 196, y: 512, w: 194, h: 110 },
];

export const YARD_SPOTS = {
  hen: { x: 232, y: 592 },
  buffalo: { x: 300, y: 572 },
  goat: { x: 356, y: 594 },
};

export function plotRect(tier, i) {
  const x = tier.x0 + i * tier.w + 3;
  const y = tier.y1 - tier.plotH - 8;
  return { x, y, w: tier.w - 6, h: tier.plotH };
}

/** Fresh plot records for every terrace, whether or not it is open yet. */
export function buildPlots() {
  const plots = [];
  for (const tier of TIERS) {
    for (let i = 0; i < tier.count; i += 1) {
      const r = plotRect(tier, i);
      plots.push({
        id: `${tier.id}p${i}`,
        tier: tier.index,
        slot: i,
        kind: tier.kind,
        x: r.x, y: r.y, w: r.w, h: r.h,
        cx: r.x + r.w / 2,
        cy: r.y + r.h / 2,
        soil: tier.kind === 'paddy' ? 'flooded' : 'wild',
        watered: false,
        crop: null,
        fish: false,
      });
    }
  }
  return plots;
}

/** Plots a player may touch: only the terraces already bought. */
export function openPlots(game) {
  return game.plots.filter((p) => p.tier < game.terracesOpen);
}

export function tierOpen(game, index) {
  return index < game.terracesOpen;
}

export function canBuyTier(game, tier) {
  return !tierOpen(game, tier.index) && tier.index === game.terracesOpen
    && game.level >= tier.level && game.coins >= tier.cost;
}

/** Why the next terrace is not for sale yet, in words the shop can print. */
export function tierGate(game, tier) {
  if (tierOpen(game, tier.index)) return { ok: false, why: 'open' };
  if (tier.index !== game.terracesOpen) return { ok: false, why: 'one step at a time' };
  if (game.level < tier.level) return { ok: false, why: `needs level ${tier.level}` };
  if (game.coins < tier.cost) return { ok: false, why: `${tier.cost - game.coins}g short` };
  return { ok: true, why: 'for sale' };
}

export function countPlots(game, pred) {
  return game.plots.filter((p) => p.tier < game.terracesOpen && pred(p)).length;
}

/** Is this crop legal on this plot's soil? Rice wants water, everything else dry land. */
export function cropFits(crop, plot) {
  const wantsWater = crop.wet === true;
  const isPaddy = plot.kind === 'paddy';
  return wantsWater === isPaddy && CROPS[crop.id] !== undefined;
}

export function soilLabel(plot) {
  if (plot.kind === 'paddy') return plot.fish ? 'paddy + carp' : 'paddy';
  return plot.soil === 'tilled' ? 'tilled' : 'wild';
}
