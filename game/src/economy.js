// The purse and everything that touches it: buying seed and livestock, selling at the
// stall, experience, the season ledger, and the arithmetic behind the hold-or-sell choice.

import { CROPS, GOODS } from './crops.js';
import { ANIMALS } from './animals.js';
import { FEED_PRICE, FEED_CROP, levelForXp, energyCeiling, nextLevelXp, LEVEL_XP } from './state.js';
import { priceBoard, priceMultiplier, nextEvent, nextMarket } from './calendar.js';
import { TIERS, tierGate } from './terraces.js';

const coinFormat = new Intl.NumberFormat('en-US');

export function fmt(n) {
  return coinFormat.format(Math.round(n));
}

export function toast(game, text, kind = 'note') {
  // A repeated line (five feed bought in two taps) refreshes the note already on screen
  // instead of stacking the same sentence twice.
  const last = game.toasts[game.toasts.length - 1];
  if (last && last.text === text) {
    last.t = 0;
    return;
  }
  game.toasts.push({ text, kind, t: 0 });
  if (game.toasts.length > 4) game.toasts.shift();
}

export function addXp(game, amount) {
  game.xp += amount;
  const level = levelForXp(game.xp);
  if (level > game.level) {
    const gained = level - game.level;
    game.level = level;
    game.energy = Math.min(energyCeiling(level), game.energy + 18 * gained);
    toast(game, `Level ${level} — the next terrace is on sale`, 'level');
  }
}

export function xpProgress(game) {
  const floor = LEVEL_XP[Math.max(0, game.level - 1)] ?? 0;
  const ceil = nextLevelXp(game.level);
  if (ceil === null) return 1;
  return Math.min(1, (game.xp - floor) / Math.max(1, ceil - floor));
}

export function spend(game, coins) {
  if (game.coins < coins) return false;
  game.coins -= coins;
  game.ledger.spentToday += coins;
  return true;
}

export function earn(game, coins, what) {
  game.coins += coins;
  game.ledger.earnedToday += coins;
  game.ledger.earnedSeason += coins;
  void what;
  return coins;
}

/** Today's stall price for one id, from the shared board. */
export function priceOf(game, id) {
  const board = game.prices ?? priceBoard(game.day);
  return board[id]?.price ?? CROPS[id]?.sell ?? GOODS[id]?.sell ?? 0;
}

/** What the same unit would fetch on the next Market Day: the hold-or-sell number. */
export function holdPrice(game, id) {
  const event = nextMarket(game.day);
  const base = CROPS[id]?.sell ?? GOODS[id]?.sell ?? 0;
  const price = Math.round(base * priceMultiplier(event.day, id));
  return { price, day: event.day, gain: price - priceOf(game, id) };
}

/** What the whole barn would fetch on the next Market Day, against today's price. */
export function holdValue(game) {
  const event = nextMarket(game.day);
  let now = 0;
  let later = 0;
  for (const book of [game.store, game.goods]) {
    for (const [id, qty] of Object.entries(book)) {
      if (qty <= 0) continue;
      now += priceOf(game, id) * qty;
      later += holdPrice(game, id).price * qty;
    }
  }
  return { now, later, day: event.day, gain: later - now };
}

export function buySeed(game, cropId, qty = 1) {
  const crop = CROPS[cropId];
  if (!crop) return { ok: false, why: 'no such seed' };
  if (game.level < crop.level) return { ok: false, why: `needs level ${crop.level}` };
  const total = crop.seed * qty;
  if (!spend(game, total)) return { ok: false, why: `${fmt(total - game.coins)}g short` };
  game.seeds[cropId] = (game.seeds[cropId] ?? 0) + qty;
  toast(game, `Bought ${qty} ${crop.name} seed for ${fmt(total)}g`, 'buy');
  return { ok: true };
}

export function buyAnimal(game, id) {
  const animal = ANIMALS[id];
  if (!animal) return { ok: false, why: 'no such animal' };
  if (!spend(game, animal.price)) return { ok: false, why: `${fmt(animal.price - game.coins)}g short` };
  game.animals[id] = (game.animals[id] ?? 0) + 1;
  toast(game, `${animal.name} joined the farm`, 'buy');
  return { ok: true };
}

export function buyFeed(game, qty = 1) {
  if (!spend(game, FEED_PRICE * qty)) return { ok: false, why: `${fmt(FEED_PRICE * qty - game.coins)}g short` };
  game.feed += qty;
  toast(game, `${qty} feed from the stall (${fmt(FEED_PRICE * qty)}g)`, 'buy');
  return { ok: true };
}

export function craftFeed(game) {
  const held = game.store[FEED_CROP.id] ?? 0;
  if (held < FEED_CROP.qty) return { ok: false, why: `needs ${FEED_CROP.qty} Mistbarley` };
  game.store[FEED_CROP.id] = held - FEED_CROP.qty;
  if (game.store[FEED_CROP.id] === 0) delete game.store[FEED_CROP.id];
  game.feed += 1;
  toast(game, 'Milled 2 barley into 1 feed', 'buy');
  return { ok: true };
}

/** Sell `qty` of anything the stall takes; returns coins earned. */
export function sell(game, id, qty = null) {
  const isCrop = CROPS[id] !== undefined;
  const held = isCrop ? (game.store[id] ?? 0) : (game.goods[id] ?? 0);
  const n = Math.min(qty ?? held, held);
  if (n <= 0) return { ok: false, why: 'nothing to sell', coins: 0 };
  const unit = priceOf(game, id);
  const coins = unit * n;
  if (isCrop) {
    game.store[id] = held - n;
    if (game.store[id] === 0) delete game.store[id];
  } else {
    game.goods[id] = held - n;
  }
  earn(game, coins, id);
  game.ledger.sold[id] = (game.ledger.sold[id] ?? 0) + n;
  return { ok: true, coins, unit, qty: n };
}

export function sellAll(game) {
  let coins = 0;
  let units = 0;
  for (const id of Object.keys(game.store)) {
    const r = sell(game, id, game.store[id]);
    if (r.ok) { coins += r.coins; units += r.qty; }
  }
  for (const id of Object.keys(game.goods)) {
    const r = sell(game, id, game.goods[id]);
    if (r.ok) { coins += r.coins; units += r.qty; }
  }
  if (units === 0) return { ok: false, why: 'the cart is empty' };
  toast(game, `Sold ${units} units at the stall for ${fmt(coins)}g`, 'sell');
  return { ok: true, coins, units };
}

export function buyTier(game) {
  const tier = TIERS[game.terracesOpen];
  if (!tier) return { ok: false, why: 'every terrace is open' };
  const gate = tierGate(game, tier);
  if (!gate.ok) return { ok: false, why: gate.why };
  if (!spend(game, tier.cost)) return { ok: false, why: 'not enough coin' };
  game.terracesOpen += 1;
  addXp(game, 25);
  toast(game, `${tier.name} opened — ${tier.count} more plots`, 'level');
  return { ok: true, tier };
}

/** Coins the farm would bring if the ripe crops and full pens were sold now. */
export function readyValue(game) {
  let total = 0;
  for (const [id, qty] of Object.entries(game.store)) total += priceOf(game, id) * qty;
  for (const [id, qty] of Object.entries(game.goods)) total += priceOf(game, id) * qty;
  return total;
}

/** The best single thing to hold for Market Day, for the market card's advice line. */
export function bestHold(game) {
  let best = null;
  const held = { ...game.store, ...game.goods };
  for (const [id, qty] of Object.entries(held)) {
    if (qty <= 0) continue;
    const hold = holdPrice(game, id);
    const gain = hold.gain * qty;
    if (gain > 0 && (best === null || gain > best.gain)) best = { id, qty, ...hold, gain };
  }
  return best;
}
