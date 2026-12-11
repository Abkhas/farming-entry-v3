// The seed catalogue: every crop is a deal between days of daylight and coins at the
// stall, and the shop prints both halves of that deal so the trade is on the screen.
//
//   days    how many watered days from sowing to ripe
//   seed    cost of one seed, sell  what the market pays for one unit on a normal day
//   regrow  if set, the plant is not cut down at harvest and ripens again in N days
//   wet     needs a flooded paddy tile (rice), else a dry terrace tile

export const CROPS = {
  dewpea: {
    id: 'dewpea', name: 'Dewpea', seed: 14, days: 1, sell: 30, xp: 5, level: 1,
    wet: false, art: 'pea', leaf: '#8ed067', stem: '#5f9c46', pod: '#c8e59a',
    blurb: 'One day, always ready — the safe daily bread.',
  },
  mistbarley: {
    id: 'mistbarley', name: 'Mistbarley', seed: 20, days: 2, sell: 52, xp: 7, level: 1,
    wet: false, art: 'grain', leaf: '#d9c07a', stem: '#a89150', pod: '#f0dfa4',
    blurb: 'Two days. Also the cheapest way to feed a coop: 2 barley = 1 feed.',
  },
  sunrice: {
    id: 'sunrice', name: 'Sunrice', seed: 38, days: 3, sell: 108, xp: 11, level: 1,
    wet: true, art: 'rice', leaf: '#bcd46c', stem: '#7f9a3e', pod: '#eae58f',
    blurb: 'Paddy only. Stock carp in the water and every cut brings one fish too.',
  },
  firepepper: {
    id: 'firepepper', name: 'Firepepper', seed: 52, days: 5, sell: 190, xp: 15, level: 2,
    wet: false, art: 'pepper', leaf: '#4f8a52', stem: '#3d6b41', pod: '#e0563c',
    blurb: 'Five days for the best margin off a dry terrace.',
  },
  cloudtea: {
    id: 'cloudtea', name: 'Cloudtea', seed: 80, days: 4, sell: 150, xp: 14, level: 2,
    wet: false, art: 'tea', leaf: '#5b9a5c', stem: '#7a5c3c', pod: '#cfe9b6', regrow: 3,
    blurb: 'A bush, not a seed: pick, wait 3 days, pick again. Slow money, forever.',
  },
  frostmelon: {
    id: 'frostmelon', name: 'Frostmelon', seed: 105, days: 7, sell: 420, xp: 22, level: 3,
    wet: false, art: 'melon', leaf: '#7fa86a', stem: '#5d7d4c', pod: '#c9d8dc',
    blurb: 'Seven days of plot for one fat purse. Frost-proof; the calendar is not.',
  },
};

export const STAGE_NAMES = ['sown', 'sprout', 'leafing', 'ripe'];

/** 0 sown, 1 sprout, 2 leafing, 3 ripe. */
export function stageIndex(crop, growth) {
  if (growth >= crop.days) return 3;
  if (growth <= 0) return 0;
  if (growth < crop.days * 0.45) return 1;
  return 2;
}

/** Coins per plot per day including the seed, for the shop's trade-off column. */
export function coinsPerDay(crop) {
  const runs = crop.regrow ? Math.max(1, (28 - crop.days) / crop.regrow) : 0;
  if (runs > 0) {
    // First cut pays back most of the seed; later cuts are pure profit.
    const cycle = crop.days + crop.regrow * Math.floor(runs);
    return Math.round((crop.sell * (1 + Math.floor(runs)) - crop.seed) / Math.max(1, cycle) * 10) / 10;
  }
  return Math.round(((crop.sell - crop.seed) / crop.days) * 10) / 10;
}

/** Everything a shopper sees on one seed row. */
export function seedOffer(crop) {
  return {
    id: crop.id,
    name: crop.name,
    seed: crop.seed,
    days: crop.days,
    sell: crop.sell,
    perDay: coinsPerDay(crop),
    level: crop.level,
    blurb: crop.blurb,
    wet: crop.wet,
  };
}

export function seedStockFor() {
  return { dewpea: 6, mistbarley: 4, sunrice: 2, firepepper: 0, cloudtea: 0, frostmelon: 0 };
}

/** How the stall values a unit: crop base, animal goods, and carp. */
export const GOODS = {
  egg: { id: 'egg', name: 'Hen egg', sell: 30, unit: 'egg', from: 'hen' },
  milk: { id: 'milk', name: 'Buffalo milk', sell: 95, unit: 'jar', from: 'buffalo' },
  wool: { id: 'wool', name: 'Goat wool', sell: 125, unit: 'fleece', from: 'goat' },
  carp: { id: 'carp', name: 'Mist carp', sell: 60, unit: 'fish', from: 'paddy' },
};
