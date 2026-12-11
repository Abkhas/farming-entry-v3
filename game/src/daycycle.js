// One day: the clock the actions spend, the nightly settlement where watered crops grow
// and fed animals give, the frost that punishes late sowing, and the season close.

import { CROPS } from './crops.js';
import { ANIMALS } from './animals.js';
import { DAY_START, DAY_END, SEASON_DAYS, energyCeiling } from './state.js';
import { weatherFor, eventOn, priceBoard } from './calendar.js';
import { ageOrders } from './orders.js';
import { toast } from './economy.js';
import { stageIndex } from './crops.js';
import { feedNeeded } from './farm.js';
import { totalAnimals } from './animals.js';

export const SEASON_GOAL = 16000;
/** The daily pace that lands the season goal, shown next to the running average. */
export const SEASON_PACE = Math.round(SEASON_GOAL / SEASON_DAYS);

export function dayReport(game) {
  return {
    day: game.day,
    earned: game.ledger.earnedToday,
    spent: game.ledger.spentToday,
    energy: game.ledger.energyToday,
    harvests: game.ledger.harvests,
    animals: totalAnimals(game.animals),
    ready: Object.values(game.store).reduce((a, b) => a + b, 0),
  };
}

function settlePlots(game) {
  const frost = eventOn(game.day)?.kind === 'frost';
  const rain = game.weather === 'rain';
  let grew = 0;
  let lost = 0;
  for (const plot of game.plots) {
    if (plot.tier >= game.terracesOpen || !plot.crop) continue;
    const crop = CROPS[plot.crop.id];
    const wet = plot.watered || rain || plot.kind === 'paddy';
    if (frost) {
      const stage = stageIndex(crop, plot.crop.growth);
      if (stage <= 1 && plot.crop.id !== 'mistbarley' && plot.crop.id !== 'frostmelon') {
        plot.crop = null;
        plot.fish = false;
        lost += 1;
        continue;
      }
    }
    if (wet && plot.crop.growth < plot.crop.days) {
      plot.crop.growth += 1;
      grew += 1;
    }
    plot.watered = false;
    plot.crop.justPlanted = false;
  }
  return { grew, lost };
}

function settleAnimals(game) {
  const need = feedNeeded(game);
  if (need === 0) return { fed: 0, produced: [] };
  const fed = Math.min(need, game.feed);
  game.feed -= fed;
  if (fed < need) {
    toast(game, 'The pens went half-fed: no milk, eggs or wool tonight', 'bad');
    return { fed, produced: [] };
  }
  const produced = [];
  for (const [id, n] of Object.entries(game.animals)) {
    const animal = ANIMALS[id];
    if (!animal || n <= 0) continue;
    const every = animal.every ?? 1;
    const due = every === 1 || game.day % every === 0;
    if (!due) continue;
    game.goods[animal.product] = (game.goods[animal.product] ?? 0) + n;
    produced.push({ id: animal.product, qty: n });
  }
  return { fed, produced };
}

export function endDay(game) {
  const report = dayReport(game);
  const plots = settlePlots(game);
  const animals = settleAnimals(game);
  game.ledger.dayLog.push({ ...report, grew: plots.grew, lost: plots.lost });
  if (game.ledger.earnedToday > game.ledger.bestDay) game.ledger.bestDay = game.ledger.earnedToday;
  game.ledger.earnedToday = 0;
  game.ledger.spentToday = 0;
  game.ledger.energyToday = 0;
  game.ledger.harvests = 0;
  game.day += 1;
  game.minutes = DAY_START;
  game.energy = energyCeiling(game.level);
  game.weather = weatherFor(game.day);
  game.prices = priceBoard(game.day);
  for (const t of game.toasts) t.t = Math.max(t.t, 0);

  if (game.day > SEASON_DAYS) {
    game.day = SEASON_DAYS;
    game.ended.push(true);
    game.won = game.ledger.earnedSeason >= SEASON_GOAL;
  }
  ageOrders(game);
  if (plots.lost > 0) toast(game, `Frost took ${plots.lost} young crops`, 'bad');
  return { report, plots, animals, seasonOver: game.ended.length > 0 };
}

/** Rest early: sleeping before the light runs out still settles the night. */
export function sleep(game) {
  return endDay(game);
}

export function clockOut(game) {
  return game.minutes >= DAY_END;
}

export function dayFraction(game) {
  return (game.minutes - DAY_START) / (DAY_END - DAY_START);
}
