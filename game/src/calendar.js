// The 28-day season: weather, the named days the player plans around, and the price
// multipliers those days put on the stall. Everything the calendar card shows is built here.

import { CROPS } from './crops.js';
import { GOODS } from './crops.js';

export const EVENTS = [
  { day: 7, id: 'market', kind: 'market', label: 'Market Day', note: 'stall pays ×1.5 all day' },
  { day: 12, id: 'fair', kind: 'fair', label: 'Mist Fair', note: 'tea and barley +40%' },
  { day: 14, id: 'market', kind: 'market', label: 'Market Day', note: 'stall pays ×1.5 all day' },
  { day: 19, id: 'frost', kind: 'frost', label: 'Frost Night', note: 'sown seed and sprouts die' },
  { day: 21, id: 'market', kind: 'market', label: 'Market Day', note: 'stall pays ×1.5 all day' },
  { day: 26, id: 'festival', kind: 'festival', label: 'Harvest Festival', note: 'orders pay double' },
  { day: 28, id: 'market', kind: 'market', label: 'Last Market Day', note: 'stall pays ×1.5, season closes' },
];

export const EVENT_COLOR = {
  market: '#f0b45a',
  fair: '#7fd6c6',
  frost: '#9fc6e8',
  festival: '#e8798a',
};

export function eventOn(day) {
  return EVENTS.find((e) => e.day === day) ?? null;
}

export function nextEvent(day) {
  const later = EVENTS.filter((e) => e.day > day);
  if (later.length > 0) return later[0];
  return EVENTS[EVENTS.length - 1];
}

/** The next day the stall pays the ×1.5 market price: what holding stock is worth. */
export function nextMarket(day) {
  const later = EVENTS.filter((e) => e.kind === 'market' && e.day > day);
  if (later.length > 0) return later[0];
  return EVENTS[EVENTS.length - 1];
}

/** Weather for a day, fixed by the season seed so a reload shows the same sky. */
export function weatherFor(day) {
  const table = ['clear', 'clear', 'mist', 'clear', 'rain', 'clear', 'mist',
    'clear', 'rain', 'clear', 'mist', 'clear', 'clear', 'mist',
    'clear', 'clear', 'rain', 'clear', 'clear', 'frost',
    'clear', 'mist', 'clear', 'rain', 'clear', 'clear', 'mist', 'clear'];
  return table[(day - 1) % table.length];
}

/** Today's multiplier for one sellable id: weather, events and the day's own wobble. */
export function priceMultiplier(day, id) {
  const event = eventOn(day);
  let mult = 1;
  if (event?.kind === 'market') mult *= 1.5;
  if (event?.kind === 'fair' && (id === 'cloudtea' || id === 'mistbarley')) mult *= 1.4;
  if (id === 'firepepper' && event?.kind === 'festival') mult *= 1.2;
  if (id === 'frostmelon' && event?.kind === 'frost') mult *= 1.15;
  return Math.round(mult * 100) / 100;
}

/** The stall's board for a day: every crop and every animal good with its price. */
export function priceBoard(day) {
  const board = {};
  for (const crop of Object.values(CROPS)) {
    const mult = priceMultiplier(day, crop.id);
    board[crop.id] = { base: crop.sell, mult, price: Math.round(crop.sell * mult) };
  }
  for (const good of Object.values(GOODS)) {
    const mult = priceMultiplier(day, good.id);
    board[good.id] = { base: good.sell, mult, price: Math.round(good.sell * mult) };
  }
  return board;
}

/** Day-of-week label for the calendar grid, Monday first. */
export function weekdayOf(day) {
  const names = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  return names[(day - 1) % 7];
}

export function seasonPhase(day) {
  if (day <= 7) return 'Sowing';
  if (day <= 14) return 'Growing';
  if (day <= 21) return 'Ripening';
  return 'Harvest';
}

/** What the next named day means for money, as one line the HUD can print. */
export function deadlineLine(day) {
  const event = nextEvent(day);
  const inDays = event.day - day;
  const when = inDays === 0 ? 'today' : inDays === 1 ? 'tomorrow' : `in ${inDays} days`;
  return { label: event.label, day: event.day, when, note: event.note, kind: event.kind };
}
