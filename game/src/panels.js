// Three full screens that need room to be read: the farm office (ledger, land and seed
// shop with prices), the pens (livestock, feed, carp), and the season report with its
// goals ticked off. Row geometry is computed once per panel and shared by drawing and
// hit testing so a click always lands on the thing it looks like.

import { CROPS } from './crops.js';
import { ANIMALS, ANIMAL_ORDER, netPerDay, paybackDays } from './animals.js';
import { TIERS, tierGate, tierOpen } from './terraces.js';
import { SEASON_DAYS, energyCeiling, nextLevelXp } from './state.js';
import { fmt, buySeed, buyTier, buyAnimal, buyFeed, craftFeed, xpProgress, priceOf } from './economy.js';
import { feedNeeded, stockCarp } from './farm.js';
import { SEASON_GOAL, SEASON_PACE } from './daycycle.js';
import { EVENTS } from './calendar.js';
import { type } from './ui.js';

export const PANELS = {
  office: { x: 112, y: 96, w: 1056, h: 536, title: 'FARM OFFICE' },
  pens: { x: 240, y: 150, w: 800, h: 430, title: 'THE PENS' },
  report: { x: 260, y: 120, w: 760, h: 500, title: 'SEASON REPORT' },
};

function btn(x, y, w, h, id, label, enabled = true) {
  return { x, y, w, w2: w + x, h, y2: y + h, id, label, enabled };
}

function smallButton(ctx, b, tone = '#f0c98a') {
  ctx.fillStyle = b.enabled ? 'rgba(240, 201, 138, 0.92)' : 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 6);
  ctx.fill();
  if (!b.enabled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  type(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 4, 12, b.enabled ? '#1b2118' : '#7d938f', '700', 'center');
}

function frame(ctx, p, subtitle) {
  ctx.fillStyle = 'rgba(6, 12, 16, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(14, 22, 27, 0.98)';
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 201, 138, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  type(ctx, p.title, p.x + 24, p.y + 36, 20, '#ffe6bd', '700');
  type(ctx, subtitle, p.x + p.w - 24, p.y + 36, 12, '#8fa8a3', '500', 'right');
  ctx.fillStyle = 'rgba(240, 201, 138, 0.25)';
  ctx.fillRect(p.x + 24, p.y + 48, p.w - 48, 1);
}

function column(ctx, x, y, w, title, note) {
  type(ctx, title, x, y, 13, '#f0c98a', '700');
  if (note) type(ctx, note, x + w, y, 11, '#7d938f', '500', 'right');
}

/* ---------------------------------------------------------------- farm office */

export function officeRows(game) {
  const seedRows = [];
  const cols = Object.values(CROPS).sort((a, b) => a.level - b.level || a.seed - b.seed);
  cols.forEach((crop, i) => {
    const y = PANELS.office.y + 88 + i * 72;
    const x = PANELS.office.x + 664;
    const unlocked = game.level >= crop.level;
    seedRows.push({
      crop,
      y,
      x,
      w: 368,
      buy1: btn(x + 258, y + 14, 46, 26, `seed1:${crop.id}`, '+1', unlocked && game.coins >= crop.seed),
      buy5: btn(x + 310, y + 14, 46, 26, `seed5:${crop.id}`, '+5', unlocked && game.coins >= crop.seed * 5),
    });
  });

  const tierRows = [];
  TIERS.forEach((tier, i) => {
    const y = PANELS.office.y + 84 + i * 70;
    const x = PANELS.office.x + 336;
    const open = tierOpen(game, tier.index);
    const gate = tierGate(game, tier);
    tierRows.push({
      tier,
      y,
      x,
      w: 300,
      open,
      gate,
      buy: btn(x + 196, y + 18, 96, 28, `tier:${tier.index}`, open ? 'OPEN' : 'BUY', gate.ok),
    });
  });

  return { seedRows, tierRows };
}

function drawOffice(ctx, game) {
  const p = PANELS.office;
  frame(ctx, p, `day ${game.day} of ${SEASON_DAYS} · Mistrise · ${fmt(game.coins)}g in hand`);

  // Column one: the ledger, in numbers large enough to read at a glance.
  column(ctx, p.x + 24, p.y + 78, 288, 'SEASON LEDGER', 'this season');
  type(ctx, `${fmt(game.ledger.earnedSeason)}g`, p.x + 24, p.y + 136, 46, '#ffd98a', '700');
  type(ctx, 'banked since day 1', p.x + 26, p.y + 158, 12, '#8fa8a3', '500');

  const elapsed = Math.max(1, game.day - 1 + (game.minutes - 360) / 960);
  const perDay = game.ledger.earnedSeason / elapsed;
  type(ctx, `average`, p.x + 24, p.y + 196, 11, '#7d938f', '700');
  type(ctx, `${fmt(perDay)}g / day`, p.x + 24, p.y + 224, 26, perDay >= SEASON_PACE ? '#9fe0a0' : '#ffe6bd', '700');
  type(ctx, `target ${fmt(SEASON_PACE)}g/day · ${perDay >= SEASON_PACE ? 'on pace' : 'below pace'}`,
    p.x + 24, p.y + 242, 11.5, perDay >= SEASON_PACE ? '#9fe0a0' : '#c9b48a', '600');

  type(ctx, 'best day', p.x + 24, p.y + 274, 11, '#7d938f', '700');
  type(ctx, `${fmt(game.ledger.bestDay)}g`, p.x + 24, p.y + 296, 20, '#ffe6bd', '700');
  type(ctx, 'harvests', p.x + 150, p.y + 274, 11, '#7d938f', '700');
  type(ctx, `${fmt(Object.values(game.ledger.sold).reduce((a, b) => a + b, 0))}`, p.x + 150, p.y + 296, 20, '#ffe6bd', '700');

  const goalFrac = Math.min(1, game.ledger.earnedSeason / SEASON_GOAL);
  type(ctx, `SEASON GOAL ${fmt(SEASON_GOAL)}g`, p.x + 24, p.y + 336, 12, '#f0c98a', '700');
  type(ctx, `${Math.round(goalFrac * 100)}%`, p.x + 312, p.y + 336, 12, goalFrac >= 1 ? '#9fe0a0' : '#ffe6bd', '700', 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(p.x + 24, p.y + 346, 288, 16, 8);
  ctx.fill();
  ctx.fillStyle = goalFrac >= 1 ? '#8fd6a0' : '#f0c98a';
  ctx.beginPath();
  ctx.roundRect(p.x + 24, p.y + 346, Math.max(6, 288 * goalFrac), 16, 8);
  ctx.fill();
  type(ctx, goalFrac >= 1 ? '✓ BOUNTIFUL HARVEST' : 'harvest festival closes the season',
    p.x + 24, p.y + 380, 12, goalFrac >= 1 ? '#9fe0a0' : '#8fa8a3', '700');

  const open = game.plots.filter((pl) => pl.tier < game.terracesOpen);
  const ripe = open.filter((pl) => pl.crop && pl.crop.growth >= pl.crop.days).length;
  const planted = open.filter((pl) => pl.crop).length;
  const total = TIERS.reduce((sum, tier) => sum + tier.count, 0);
  type(ctx, `plots  ${planted} sown / ${open.length} open / ${total} total`, p.x + 24, p.y + 416, 12.5, '#c9dcd6', '600');
  type(ctx, `energy ${Math.round(game.energy)}/${energyCeiling(game.level)} · level ${game.level} · ${nextLevelXp(game.level) ? `${Math.round(game.xp)}/${nextLevelXp(game.level)} xp` : 'max level'}`,
    p.x + 24, p.y + 438, 12.5, '#c9dcd6', '600');
  type(ctx, `${ripe} ripe and ready to cut`, p.x + 24, p.y + 462, 12.5, ripe > 0 ? '#9fe0a0' : '#8fa8a3', '600');

  // Column two: land, one row per terrace.
  column(ctx, p.x + 336, p.y + 78, 300, 'LAND', 'each step adds plots');
  const { tierRows, seedRows } = officeRows(game);
  for (const row of tierRows) {
    const { tier } = row;
    ctx.fillStyle = row.open ? 'rgba(143, 214, 160, 0.10)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(row.x, row.y, row.w, 60, 8);
    ctx.fill();
    type(ctx, tier.name, row.x + 12, row.y + 20, 14, '#ffe6bd', '700');
    type(ctx, `${tier.count} plots · ${tier.caption}`, row.x + 12, row.y + 37, 11.5, '#a9c3bd', '500');
    type(ctx, row.open ? 'open' : `${fmt(tier.cost)}g · lvl ${tier.level}`,
      row.x + 12, row.y + 52, 11.5, row.open ? '#9fe0a0' : '#f0c98a', '700');
    smallButton(ctx, row.buy, row.open ? '#8fd6a0' : '#f0c98a');
  }

  column(ctx, p.x + 336, p.y + 372, 300, 'PENS', 'three kinds of stock');
  let y = p.y + 396;
  for (const id of ANIMAL_ORDER) {
    const animal = ANIMALS[id];
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(p.x + 336, y, 300, 34, 6);
    ctx.fill();
    type(ctx, animal.name, p.x + 346, y + 15, 12.5, '#e6f1ec', '700');
    type(ctx, `feed ${animal.feed}/night · ${fmt(animal.perDay)}g/${animal.every === 1 ? 'day' : `${animal.every} days`}`,
      p.x + 346, y + 28, 10.5, '#a9c3bd', '500');
    type(ctx, `×${game.animals[id]}`, p.x + 626, y + 22, 14, game.animals[id] > 0 ? '#9fe0a0' : '#7d938f', '700', 'right');
    y += 38;
  }

  // Column three: the seed shop with both halves of every trade printed.
  column(ctx, p.x + 664, p.y + 78, 368, 'SEED SHOP', 'price · days · sale · coin per day');
  for (const row of seedRows) {
    const { crop } = row;
    const unlocked = game.level >= crop.level;
    ctx.fillStyle = unlocked ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.roundRect(row.x, row.y, row.w, 66, 8);
    ctx.fill();
    ctx.fillStyle = crop.pod;
    ctx.beginPath();
    ctx.roundRect(row.x + 10, row.y + 12, 6, 44, 3);
    ctx.fill();
    type(ctx, crop.name, row.x + 24, row.y + 22, 14, unlocked ? '#ffe6bd' : '#8fa8a3', '700');
    type(ctx, unlocked ? `${crop.seed}g seed · ${crop.days}d${crop.regrow ? ` · regrows ${crop.regrow}d` : ''} · sells ${crop.sell}g`
      : `needs level ${crop.level}`, row.x + 24, row.y + 38, 11, unlocked ? '#a9c3bd' : '#7d938f', '500');
    type(ctx, unlocked ? `+${coinsPerDayText(crop)}g / plot / day` : crop.blurb.slice(0, 34),
      row.x + 24, row.y + 54, 11, unlocked ? '#9fe0a0' : '#7d938f', '600');
    type(ctx, `held ×${game.seeds[crop.id] ?? 0}`, row.x + 234, row.y + 22, 11, '#8fa8a3', '600', 'right');
    smallButton(ctx, row.buy1);
    smallButton(ctx, row.buy5);
  }

  type(ctx, 'click a row button to buy · press B or click outside to close',
    p.x + 24, p.y + p.h - 12, 11.5, '#7d938f', '500');
}

function coinsPerDayText(crop) {
  const runs = crop.regrow ? Math.floor((SEASON_DAYS - crop.days) / crop.regrow) : 0;
  const value = runs > 0
    ? (crop.sell * (1 + runs) - crop.seed) / (crop.days + runs * crop.regrow)
    : (crop.sell - crop.seed) / crop.days;
  return value.toFixed(1);
}

/* ------------------------------------------------------------------- the pens */

export function penRows(game) {
  const rows = [];
  ANIMAL_ORDER.forEach((id, i) => {
    const animal = ANIMALS[id];
    const x = PANELS.pens.x + 24 + i * 252;
    const y = PANELS.pens.y + 76;
    rows.push({
      animal,
      id,
      x,
      y,
      w: 236,
      h: 214,
      buy: btn(x + 16, y + 168, 100, 30, `animal:${id}`, 'BUY', game.coins >= animal.price),
      buy2: btn(x + 122, y + 168, 98, 30, `animal2:${id}`, '+2', game.coins >= animal.price * 2),
    });
  });
  const feed = btn(PANELS.pens.x + 24, PANELS.pens.y + 318, 176, 32, 'feed:5', `BUY 5 FEED`, game.coins >= 75);
  const mill = btn(PANELS.pens.x + 210, PANELS.pens.y + 318, 176, 32, 'mill', 'MILL 2 BARLEY', (game.store.mistbarley ?? 0) >= 2);
  const carp = btn(PANELS.pens.x + 396, PANELS.pens.y + 318, 196, 32, 'carp', 'STOCK RICE PADDIES', game.coins >= 25);
  const close = btn(PANELS.pens.x + PANELS.pens.w - 128, PANELS.pens.y + 318, 104, 32, 'close', 'CLOSE', true);
  return { rows, feed, mill, carp, close };
}

function drawPens(ctx, game) {
  const p = PANELS.pens;
  frame(ctx, p, `feed in store ${game.feed} · owed tonight ${feedNeeded(game)}`);
  const { rows, feed, mill, carp, close } = penRows(game);

  for (const row of rows) {
    const { animal } = row;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(row.x, row.y, row.w, row.h, 10);
    ctx.fill();
    // A soft portrait: body, head, accent.
    ctx.fillStyle = animal.body;
    ctx.beginPath();
    ctx.ellipse(row.x + 54, row.y + 54, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(row.x + 22, row.y + 34, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = animal.accent;
    if (animal.id === 'hen') {
      ctx.beginPath();
      ctx.arc(row.x + 20, row.y + 20, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (animal.id === 'buffalo') {
      ctx.beginPath();
      ctx.arc(row.x + 14, row.y + 22, 98 - 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(row.x + 22, row.y + 34, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(row.x + 26, row.y + 30, 6, 4, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    type(ctx, animal.name, row.x + 100, row.y + 34, 15, '#ffe6bd', '700');
    type(ctx, `owned ×${game.animals[animal.id]}`, row.x + 100, row.y + 52, 11.5, '#9fe0a0', '700');
    type(ctx, `${fmt(animal.price)}g`, row.x + 100, row.y + 78, 20, '#ffd98a', '700');
    type(ctx, `feed ${animal.feed} a night`, row.x + 100, row.y + 96, 11, '#a9c3bd', '500');
    type(ctx, `${fmt(animal.perDay)}g per ${animal.every === 1 ? 'day' : '2 days'}`, row.x + 100, row.y + 112, 11, '#a9c3bd', '500');
    type(ctx, `net ${fmt(netPerDay(animal))}g a night`, row.x + 100, row.y + 128, 11, '#9fe0a0', '600');
    type(ctx, paybackDays(animal) ? `pays back in ${paybackDays(animal)} days` : 'no profit',
      row.x + 100, row.y + 144, 10.5, '#8fa8a3', '500');
    smallButton(ctx, row.buy);
    smallButton(ctx, row.buy2);
  }

  type(ctx, `Feed bought at the stall costs 15g; milled from 2 Mistbarley it is nearly free.`,
    p.x + 24, p.y + 300, 11.5, '#a9c3bd', '500');
  smallButton(ctx, feed);
  smallButton(ctx, mill);
  smallButton(ctx, carp);
  smallButton(ctx, close, '#8fd6a0');
  type(ctx, `carp ride with the rice: every rice cut also brings a fish (25g each)`,
    p.x + 24, p.y + p.h - 16, 11.5, '#8fa8a3', '500');
}

/* ---------------------------------------------------------------- season report */

export function reportRows(game) {
  const close = btn(PANELS.report.x + PANELS.report.w - 140, PANELS.report.y + PANELS.report.h - 56, 116, 34, 'close', 'BACK TO FARM', true);
  return { close };
}

function drawReport(ctx, game) {
  const p = PANELS.report;
  frame(ctx, p, `Mistrise · day ${game.day} of ${SEASON_DAYS}`);
  const { close } = reportRows(game);

  const banked = game.ledger.earnedSeason;
  const goalMet = banked >= SEASON_GOAL;
  type(ctx, 'BANKED THIS SEASON', p.x + 28, p.y + 92, 12, '#8fa8a3', '700');
  type(ctx, `${fmt(banked)}g`, p.x + 28, p.y + 148, 54, '#ffd98a', '700');
  type(ctx, `of ${fmt(SEASON_GOAL)}g season goal · ${Math.round((banked / SEASON_GOAL) * 100)}%`,
    p.x + 30, p.y + 172, 13, '#c9dcd6', '600');

  const frac = Math.min(1, banked / SEASON_GOAL);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(p.x + 28, p.y + 186, 320, 18, 9);
  ctx.fill();
  ctx.fillStyle = goalMet ? '#8fd6a0' : '#f0c98a';
  ctx.beginPath();
  ctx.roundRect(p.x + 28, p.y + 186, Math.max(6, 320 * frac), 18, 9);
  ctx.fill();

  const bestDay = game.ledger.bestDay;
  const perDay = banked / Math.max(1, game.day - 1);
  const checks = [
    { label: `Bank ${fmt(SEASON_GOAL)}g this season`, done: goalMet },
    { label: `Average ${fmt(SEASON_PACE)}g or more a day`, done: perDay >= SEASON_PACE },
    { label: 'Open three terraces of the mountain', done: game.terracesOpen >= 3 },
    { label: 'Keep hens, buffalo and goats', done: ANIMAL_ORDER.every((id) => game.animals[id] > 0) },
  ];
  checks.forEach((c, i) => {
    const y = p.y + 238 + i * 32;
    ctx.fillStyle = c.done ? 'rgba(143, 214, 160, 0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(p.x + 28, y, 420, 28, 6);
    ctx.fill();
    type(ctx, c.done ? '✓' : '·', p.x + 42, y + 19, 15, c.done ? '#9fe0a0' : '#7d938f', '700');
    type(ctx, c.label, p.x + 62, y + 19, 12.5, c.done ? '#e6f1ec' : '#8fa8a3', '600');
  });

  // What the Market Day lever actually did: the two most recent takings, and the ×1.5 rule.
  const marketDays = EVENTS.filter((e) => e.kind === 'market').map((e) => e.day);
  const takings = game.ledger.dayLog.filter((e) => marketDays.includes(e.day) && e.earned > 0);
  ctx.fillStyle = 'rgba(240, 180, 90, 0.10)';
  ctx.beginPath();
  ctx.roundRect(p.x + 476, p.y + 200, 256, 84, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 180, 90, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  type(ctx, 'MARKET DAY ×1.5', p.x + 494, p.y + 222, 12, '#f0b45a', '700');
  if (takings.length > 0) {
    const recent = takings.slice(-2).reverse().map((e) => `d${e.day} ${fmt(e.earned)}g`).join(' · ');
    type(ctx, recent, p.x + 494, p.y + 245, 13, '#ffe6bd', '700');
    type(ctx, 'every stall sale that day paid +50%', p.x + 494, p.y + 265, 10.5, '#a9c3bd', '500');
  } else {
    type(ctx, 'no Market Day closed yet', p.x + 494, p.y + 245, 12, '#8fa8a3', '500');
    type(ctx, 'hold stock for the next one', p.x + 494, p.y + 263, 10.5, '#8fa8a3', '500');
  }

  // The ribbon: only when the goal is actually met.
  const ribbons = [
    ['best day', `${fmt(bestDay)}g`],
    ['average', `${fmt(perDay)}g / day`],
    ['terraces', `${game.terracesOpen} of 4`],
    ['level', `${game.level}`],
  ];
  ribbons.forEach(([label, value], i) => {
    const x = p.x + 476 + (i % 2) * 130;
    const y = p.y + 300 + Math.floor(i / 2) * 44;
    type(ctx, label, x, y + 12, 10.5, '#7d938f', '700');
    type(ctx, value, x, y + 31, 15, '#ffe6bd', '700');
  });

  // The revenue curve: every day the ledger closed, with the Market Days marked.
  const series = game.ledger.dayLog.map((e) => ({ day: e.day, earned: e.earned }));
  if (game.ledger.earnedToday > 0) series.push({ day: game.day, earned: game.ledger.earnedToday });
  const peak = Math.max(1, ...series.map((s) => s.earned));
  const chart = { x: p.x + 28, y: p.y + 374, w: p.w - 56, h: 58 };
  const gx = chart.x;
  const gy = chart.y + 18;
  const gw = chart.w;
  const gh = chart.h - 18;
  type(ctx, 'DAILY REVENUE', gx, chart.y + 11, 11, '#f0c98a', '700');
  type(ctx, `day ${series[0].day} – ${series[series.length - 1].day} · peak ${fmt(peak)}g`,
    gx + gw, chart.y + 11, 10.5, '#7d938f', '500', 'right');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 4);
  ctx.fill();
  const px = (i) => gx + (series.length <= 1 ? 0 : (i / (series.length - 1)) * gw);
  const py = (v) => gy + gh - 3 - (v / peak) * (gh - 6);
  for (const day of marketDays) {
    const i = series.findIndex((s) => s.day === day);
    if (i < 0) continue;
    ctx.strokeStyle = 'rgba(240, 180, 90, 0.45)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(px(i), gy);
    ctx.lineTo(px(i), gy + gh);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  series.forEach((s, i) => (i === 0 ? ctx.moveTo(px(i), py(s.earned)) : ctx.lineTo(px(i), py(s.earned))));
  ctx.lineTo(gx + gw, gy + gh);
  ctx.lineTo(gx, gy + gh);
  ctx.closePath();
  ctx.fillStyle = 'rgba(240, 201, 138, 0.14)';
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  series.forEach((s, i) => (i === 0 ? ctx.moveTo(px(i), py(s.earned)) : ctx.lineTo(px(i), py(s.earned))));
  ctx.stroke();
  series.forEach((s, i) => {
    if (!marketDays.includes(s.day)) return;
    ctx.fillStyle = '#f0b45a';
    ctx.beginPath();
    ctx.arc(px(i), py(s.earned), 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  if (goalMet) {
    ctx.fillStyle = 'rgba(143, 214, 160, 0.18)';
    ctx.beginPath();
    ctx.roundRect(p.x + 476, p.y + 92, 256, 96, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(159, 224, 160, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    type(ctx, '✓ BOUNTIFUL', p.x + 494, p.y + 126, 20, '#9fe0a0', '700');
    type(ctx, 'HARVEST!', p.x + 494, p.y + 152, 20, '#9fe0a0', '700');
    type(ctx, 'the season goal is met', p.x + 494, p.y + 174, 11, '#a9c3bd', '600');
  } else {
    type(ctx, `${fmt(SEASON_GOAL - banked)}g to go`, p.x + 476, p.y + 130, 18, '#f0c98a', '700');
    type(ctx, 'keep cutting and selling', p.x + 476, p.y + 152, 11.5, '#8fa8a3', '500');
  }

  type(ctx, `plots working ${game.plots.filter((pl) => pl.tier < game.terracesOpen && pl.crop).length} · animals ${Object.values(game.animals).reduce((a, b) => a + b, 0)} · sold ${Object.values(game.ledger.sold).reduce((a, b) => a + b, 0)} units`,
    p.x + 28, p.y + p.h - 52, 12, '#a9c3bd', '600');
  smallButton(ctx, close, '#8fd6a0');
}

/* ------------------------------------------------------------------- dispatch */

export function drawPanel(ctx, game, id) {
  if (id === 'office') drawOffice(ctx, game);
  else if (id === 'pens') drawPens(ctx, game);
  else if (id === 'report') drawReport(ctx, game);
}

export function panelButtons(game, id) {
  if (id === 'office') {
    const { seedRows, tierRows } = officeRows(game);
    return [...seedRows.flatMap((r) => [r.buy1, r.buy5]), ...tierRows.map((r) => r.buy)];
  }
  if (id === 'pens') {
    const { rows, feed, mill, carp, close } = penRows(game);
    return [...rows.flatMap((r) => [r.buy, r.buy2]), feed, mill, carp, close];
  }
  if (id === 'report') return [reportRows(game).close];
  return [];
}

export function clickPanel(game, id, x, y) {
  const hit = panelButtons(game, id).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (!hit) return false;
  const [kind, arg] = hit.id.split(':');
  if (kind === 'close') { game.panel = null; return true; }
  if (kind === 'seed1') return buySeed(game, arg, 1).ok;
  if (kind === 'seed5') return buySeed(game, arg, 5).ok;
  if (kind === 'tier') return buyTier(game).ok;
  if (kind === 'animal') return buyAnimal(game, arg).ok;
  if (kind === 'animal2') {
    const first = buyAnimal(game, arg);
    if (!first.ok) return false;
    buyAnimal(game, arg);
    return true;
  }
  if (kind === 'feed') return buyFeed(game, 5).ok;
  if (kind === 'mill') return craftFeed(game).ok;
  if (kind === 'carp') return stockCarp(game).ok;
  return false;
}

export function panelPriceHint(game, id) {
  if (id !== 'office') return '';
  return TIERS.map((t) => `${t.name} ${tierOpen(game, t.index) ? 'open' : fmt(t.cost) + 'g'}`).join(' · ');
}

export function seedAffordable(game, cropId) {
  return game.coins >= (CROPS[cropId]?.seed ?? Infinity);
}

export function lastPriceTouched(game, id) {
  return priceOf(game, id);
}

export function xpBarHint(game) {
  return `${Math.round(xpProgress(game) * 100)}%`;
}
