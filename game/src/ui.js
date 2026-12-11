// The readable layer: the dawn strip with day, clock, coins and energy; the calendar,
// order board and stall cards down the right rail; the barn and tool bar along the bottom;
// plus the little world labels over the pens and the "for sale" sign on the next terrace.

import { TOOLS, clockLabel, energyCeiling, nextLevelXp, SEASON_DAYS } from './state.js';
import { CROPS, GOODS, stageIndex } from './crops.js';
import { ANIMALS } from './animals.js';
import { TIERS, FARMSTEAD, YARD_SPOTS, tierGate, tierOpen } from './terraces.js';
import { EVENTS, EVENT_COLOR, eventOn, deadlineLine, weekdayOf, seasonPhase } from './calendar.js';
import { priceOf, fmt, xpProgress, bestHold, holdPrice, holdValue } from './economy.js';
import { orderProgressText, stockOf } from './orders.js';

export const RAIL = { x: 980, w: 292 };
export const CARDS = {
  calendar: { x: 980, y: 72, w: 292, h: 232 },
  orders: { x: 980, y: 310, w: 292, h: 128 },
  market: { x: 980, y: 444, w: 292, h: 188 },
};
export const BUTTONS = {
  seeds: { x: 996, y: 640, w: 130, h: 34 },
  pens: { x: 1132, y: 640, w: 132, h: 34 },
  end: { x: 996, y: 680, w: 268, h: 36 },
};
/** The two halves of the sell-or-hold box on the stall card. */
export function stallChoiceZones() {
  const r = CARDS.market;
  const y = r.y + r.h - 62;
  const w = r.w - 16;
  return {
    sell: { x: r.x + 8, y, w: 132, h: 54 },
    hold: { x: r.x + 8 + 132, y, w: w - 132, h: 54 },
  };
}

export const CHIP_ROW = { x: 66, y: 640, w: 146, h: 34, gap: 6 };
export const TOOL_ROW = { x: 66, y: 680, w: 150, h: 34, gap: 6 };

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function type(ctx, str, x, y, size, color, weight = '500', align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function card(ctx, r, title, accent = '#f0c98a') {
  ctx.fillStyle = 'rgba(16, 24, 30, 0.86)';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 201, 138, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  type(ctx, title, r.x + 12, r.y + 21, 13, accent, '700');
}

function bar(ctx, x, y, w, h, frac, fill, back = 'rgba(255,255,255,0.12)') {
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w * Math.max(0, Math.min(1, frac))), h, h / 2);
  ctx.fill();
}

function pill(ctx, r, label, active, tone = '#f0c98a') {
  ctx.fillStyle = active ? 'rgba(240, 201, 138, 0.92)' : 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  if (!active) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  type(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 4.5, 12, active ? '#1b2118' : tone, '700', 'center');
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = 'rgba(12, 20, 26, 0.92)';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = 'rgba(240, 201, 138, 0.35)';
  ctx.fillRect(0, 63, 1280, 1);

  type(ctx, 'DAWNHOLD TERRACES', 18, 26, 15, '#ffe6bd', '700');
  type(ctx, `${game.seasonName} · day ${game.day} of ${SEASON_DAYS} · ${seasonPhase(game.day)}`,
    18, 45, 13, '#a9c3bd', '500');

  type(ctx, clockLabel(game.minutes), 268, 36, 28, '#fff2cf', '600');
  type(ctx, `6:00am – 10:00pm · ${game.weather}`, 268, 52, 12, '#9fb7b2', '500');

  const ceiling = energyCeiling(game.level);
  type(ctx, `ENERGY`, 404, 24, 12, '#9fb7b2', '700');
  type(ctx, `${Math.round(game.energy)}/${ceiling}`, 404 + 92, 24, 12, '#ffe6bd', '700');
  bar(ctx, 404, 32, 180, 14, game.energy / ceiling, '#8fd6a0');

  type(ctx, `LEVEL ${game.level}`, 618, 24, 12, '#9fb7b2', '700');
  const nextXp = nextLevelXp(game.level);
  type(ctx, nextXp === null ? 'max' : `xp ${Math.round(game.xp)}/${nextXp}`, 618 + 70, 24, 12, '#ffe6bd', '700');
  bar(ctx, 618, 32, 168, 14, xpProgress(game), '#f0c98a');

  type(ctx, `${fmt(game.coins)}g`, 830, 34, 30, '#ffd98a', '700');
  type(ctx, `earned today +${fmt(game.ledger.earnedToday)}g`, 832, 52, 12, '#9fb7b2', '500');

  // The lever: the next day the stall pays half again, what waiting is worth, and how long.
  const today = eventOn(game.day);
  const marketToday = today?.kind === 'market';
  const hold = holdValue(game);
  const days = Math.max(0, hold.day - game.day);
  ctx.fillStyle = 'rgba(240, 180, 90, 0.10)';
  ctx.beginPath();
  ctx.roundRect(992, 8, 274, 48, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 180, 90, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  type(ctx, marketToday ? 'MARKET DAY ×1.5 · TODAY' : `MARKET DAY ×1.5 · in ${days} days`,
    1254, 24, 13, '#f0b45a', '700', 'right');
  if (marketToday) {
    type(ctx, 'the stall pays half again all day', 1254, 39, 11.5, '#9fe0a0', '600', 'right');
    type(ctx, 'sell the barn at the peak', 1254, 52, 10.5, '#e6f1ec', '500', 'right');
  } else if (hold.gain > 0) {
    type(ctx, `sell now ${fmt(hold.now)}g → hold ${fmt(hold.later)}g`, 1254, 39, 11.5, '#e6f1ec', '600', 'right');
    type(ctx, `waiting pays +${fmt(hold.gain)}g`, 1254, 52, 10.5, '#9fe0a0', '600', 'right');
  } else {
    type(ctx, 'barn empty — cut, then hold for the peak', 1254, 39, 11, '#8fa8a3', '500', 'right');
  }
}

function drawCalendar(ctx, game) {
  const r = CARDS.calendar;
  card(ctx, r, 'SEASON CALENDAR');
  type(ctx, `day ${game.day} / 28`, r.x + r.w - 12, r.y + 21, 11.5, '#ffe6bd', '700', 'right');

  const cellW = 34;
  const cellH = 30;
  const x0 = r.x + 12;
  const y0 = r.y + 52;
  for (let i = 0; i < 7; i += 1) {
    type(ctx, ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'][i], x0 + i * (cellW + 4) + cellW / 2, y0 - 6, 10, '#7d938f', '700', 'center');
  }
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    const i = (d - 1) % 7;
    const row = Math.floor((d - 1) / 7);
    const x = x0 + i * (cellW + 4);
    const y = y0 + row * (cellH + 4);
    const today = d === game.day;
    const past = d < game.day;
    const ev = eventOn(d);
    ctx.fillStyle = today ? '#f0c98a' : past ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, 6);
    ctx.fill();
    type(ctx, String(d), x + cellW / 2, y + 19, 14, today ? '#1b2118' : past ? '#6d817e' : '#e6f1ec', '700', 'center');
    if (ev) {
      ctx.fillStyle = EVENT_COLOR[ev.kind];
      ctx.beginPath();
      ctx.roundRect(x + 6, y + cellH - 6, cellW - 12, 3, 1.5);
      ctx.fill();
    }
  }

  const legendY = y0 + 4 * (cellH + 4) + 12;
  let lx = r.x + 12;
  for (const [kind, label] of [['market', 'market ×1.5'], ['frost', 'frost'], ['festival', 'festival ×2']]) {
    ctx.fillStyle = EVENT_COLOR[kind];
    ctx.beginPath();
    ctx.arc(lx + 3, legendY - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    type(ctx, label, lx + 11, legendY, 11, '#a9c3bd', '500');
    lx += 96;
  }

  const dl = deadlineLine(game.day);
  ctx.fillStyle = 'rgba(240, 201, 138, 0.14)';
  ctx.beginPath();
  ctx.roundRect(r.x + 8, r.y + r.h - 30, r.w - 16, 22, 6);
  ctx.fill();
  type(ctx, `NEXT · ${dl.label}`, r.x + 15, r.y + r.h - 14, 12, EVENT_COLOR[dl.kind], '700');
  type(ctx, `${dl.when} (day ${dl.day})`, r.x + r.w - 14, r.y + r.h - 14, 12, '#ffe6bd', '700', 'right');
}

function drawOrders(ctx, game) {
  const r = CARDS.orders;
  card(ctx, r, 'ORDER BOARD', '#9fe0c4');
  type(ctx, 'deliver from the barn', r.x + r.w - 14, r.y + 21, 11, '#8fa8a3', '500', 'right');
  const orders = game.orders.slice(0, 3);
  if (orders.length === 0) {
    type(ctx, 'no orders today', r.x + 14, r.y + 56, 13, '#a9c3bd', '500');
    return;
  }
  let y = r.y + 40;
  for (const order of orders) {
    const done = order.delivered;
    const late = order.dueDay - game.day;
    const tone = done ? '#7fbf94' : late <= 1 ? '#ff9d7a' : '#e6f1ec';
    type(ctx, order.title, r.x + 14, y + 12, 13, tone, '700');
    const ready = stockOf(game, order.what) >= order.qty;
    type(ctx, `${orderProgressText(game, order)} · ${fmt(order.reward)}g`,
      r.x + 14, y + 26, 11.5, done || ready ? '#9fe0c4' : '#9fb7b2', done ? '700' : '500');
    type(ctx, done ? 'DONE' : late <= 1 ? 'DUE TODAY' : `due d${order.dueDay}`, r.x + r.w - 14, y + 12, 11.5,
      done ? '#7fbf94' : late <= 1 ? '#ff9d7a' : '#8fa8a3', '700', 'right');
    y += 29;
  }
}

/** Which order the pointer is over, so a click hands the goods over instead of opening a panel. */
export function orderRowAt(x, y, game) {
  const r = CARDS.orders;
  const rows = game.orders.slice(0, 3);
  if (x < r.x + 8 || x > r.x + r.w - 8) return null;
  for (let i = 0; i < rows.length; i += 1) {
    const top = r.y + 38 + i * 29;
    if (y >= top && y <= top + 27) return rows[i];
  }
  return null;
}

function marketRows(game) {
  const held = Object.keys(game.store).sort((a, b) => priceOf(game, b) * (game.store[b] ?? 0) - priceOf(game, a) * (game.store[a] ?? 0));
  const picks = [];
  for (const id of held) if (picks.length < 2) picks.push(id);
  for (const id of ['milk', 'wool', 'sunrice', 'egg']) if (picks.length < 3 && !picks.includes(id)) picks.push(id);
  return picks.slice(0, 3);
}

function drawMarket(ctx, game) {
  const r = CARDS.market;
  card(ctx, r, `STALL PRICES · DAY ${game.day}`, '#ffd98a');
  const ev = eventOn(game.day);
  type(ctx, ev ? ev.note : 'fair prices', r.x + r.w - 14, r.y + 21, 11, ev ? EVENT_COLOR[ev.kind] : '#8fa8a3', '700', 'right');

  let y = r.y + 42;
  for (const id of marketRows(game)) {
    const crop = CROPS[id];
    const good = GOODS[id];
    const name = crop?.name ?? good?.name ?? id;
    const price = priceOf(game, id);
    const base = crop?.sell ?? good?.sell ?? price;
    const up = price > base;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(r.x + 8, y, r.w - 16, 22, 5);
    ctx.fill();
    type(ctx, name, r.x + 15, y + 15.5, 12.5, '#e6f1ec', '600');
    type(ctx, `${fmt(price)}g`, r.x + r.w - 15, y + 15.5, 14, up ? '#9fe0a0' : '#ffe6bd', '700', 'right');
    if (up) type(ctx, `▲ ×${(price / base).toFixed(2).replace(/0$/, '')}`, r.x + r.w - 62, y + 15, 11, '#9fe0a0', '700', 'right');
    y += 26;
  }

  // The choice: coin in hand now, or the same goods on Market Day.
  const zones = stallChoiceZones();
  const boxY = zones.sell.y;
  ctx.fillStyle = 'rgba(240, 201, 138, 0.12)';
  ctx.beginPath();
  ctx.roundRect(r.x + 8, boxY, r.w - 16, 54, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 201, 138, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Every held unit priced twice: today's board, and the next Market Day's ×1.5 board.
  const hold = holdValue(game);
  const worthWaiting = hold.gain > 0;

  type(ctx, 'SELL NOW ⟵  or  ⟶ HOLD', r.x + 16, boxY + 15, 10.5, '#c9b48a', '700');
  type(ctx, `now ${fmt(hold.now)}g`, r.x + 16, boxY + 36, 16, '#ffe6bd', '700');
  type(ctx, `→`, r.x + 126, boxY + 36, 14, '#8fa8a3', '700', 'center');
  type(ctx, `hold ${fmt(hold.later)}g`, r.x + 146, boxY + 36, 16, worthWaiting ? '#9fe0a0' : '#8fa8a3', '700');
  type(ctx, worthWaiting ? `market day ${hold.day} · +${fmt(hold.gain)}g` : 'nothing to gain by waiting',
    r.x + 16, boxY + 49, 10.5, worthWaiting ? '#9fe0a0' : '#8fa8a3', '500');
}

function drawBarnRow(ctx, game) {
  type(ctx, 'BARN', 16, 662, 11, '#8fa8a3', '700');
  const items = Object.entries(game.store).filter(([, q]) => q > 0);
  let x = CHIP_ROW.x;
  if (items.length === 0) {
    type(ctx, 'nothing harvested yet — cut something ripe', CHIP_ROW.x, 662, 13, '#6d817e', '500');
    return;
  }
  for (const [id, qty] of items.slice(0, 6)) {
    const crop = CROPS[id];
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(x, CHIP_ROW.y, CHIP_ROW.w, CHIP_ROW.h, 8);
    ctx.fill();
    ctx.fillStyle = crop.pod;
    ctx.beginPath();
    ctx.arc(x + 14, CHIP_ROW.y + 17, 6, 0, Math.PI * 2);
    ctx.fill();
    type(ctx, crop.name, x + 26, CHIP_ROW.y + 15, 12, '#e6f1ec', '700');
    type(ctx, `×${qty}`, x + 26, CHIP_ROW.y + 28, 11, '#a9c3bd', '600');
    type(ctx, `${fmt(priceOf(game, id) * qty)}g`, x + CHIP_ROW.w - 10, CHIP_ROW.y + 22, 12.5, '#ffe6bd', '700', 'right');
    x += CHIP_ROW.w + CHIP_ROW.gap;
  }
}

function drawAnimalsRow(ctx, game) {
  let x = CHIP_ROW.x + 3 * (CHIP_ROW.w + CHIP_ROW.gap);
  for (const id of ['egg', 'milk', 'wool']) {
    const q = game.goods[id] ?? 0;
    if (q <= 0) continue;
    const good = GOODS[id];
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(x, CHIP_ROW.y, CHIP_ROW.w, CHIP_ROW.h, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe6bd';
    ctx.beginPath();
    ctx.arc(x + 14, CHIP_ROW.y + 17, 6, 0, Math.PI * 2);
    ctx.fill();
    type(ctx, good.name, x + 26, CHIP_ROW.y + 15, 11.5, '#e6f1ec', '700');
    type(ctx, `×${q}`, x + 26, CHIP_ROW.y + 28, 11, '#a9c3bd', '600');
    type(ctx, `${fmt(priceOf(game, id) * q)}g`, x + CHIP_ROW.w - 10, CHIP_ROW.y + 22, 12.5, '#ffe6bd', '700', 'right');
    x += CHIP_ROW.w + CHIP_ROW.gap;
  }
}

function drawToolRow(ctx, game) {
  type(ctx, 'TOOLS', 16, 702, 11, '#8fa8a3', '700');
  let x = TOOL_ROW.x;
  for (const tool of TOOLS) {
    const active = game.tool === tool.id;
    pill(ctx, { x, y: TOOL_ROW.y, w: TOOL_ROW.w, h: TOOL_ROW.h }, `${tool.key}  ${tool.name}`, active);
    x += TOOL_ROW.w + TOOL_ROW.gap;
  }
  const seed = CROPS[game.seed];
  const held = game.seeds[game.seed] ?? 0;
  type(ctx, `seed pouch: ${seed?.name ?? '—'} ×${held}`, 700, 694, 13, '#ffe6bd', '700');
  type(ctx, `${game.tool === 'seed' ? 'sowing' : 'press 3 to sow'} · click a plot to stride over and swing`, 700, 710, 11.5, '#8fa8a3', '500');
}

function drawButtons(ctx, game) {
  pill(ctx, BUTTONS.seeds, 'SEEDS & LAND', false, '#ffe6bd');
  pill(ctx, BUTTONS.pens, `PENS (${Object.values(game.animals).reduce((a, b) => a + b, 0)})`, false, '#ffe6bd');
  pill(ctx, BUTTONS.end, 'END THE DAY ▸  settle the night', false, '#ffe6bd');
}

function tag(ctx, text, x, y) {
  ctx.font = `700 12px ${FONT}`;
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = 'rgba(12, 18, 22, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 17, 5);
  ctx.fill();
  type(ctx, text, x + 6, y + 12, 12, '#ffe6bd', '700');
}

function drawWorldLabels(ctx, game) {
  const crates = Object.values(game.store).reduce((a, b) => a + b, 0);
  tag(ctx, `BARN · ${crates} crates`, 26, 470);
  tag(ctx, `PENS · ${game.feed} feed`, 196, 494);
  tag(ctx, `×${game.animals.hen}`, YARD_SPOTS.hen.x - 12, YARD_SPOTS.hen.y - 46);
  tag(ctx, `×${game.animals.buffalo}`, YARD_SPOTS.buffalo.x - 14, YARD_SPOTS.buffalo.y - 58);
  tag(ctx, `×${game.animals.goat}`, YARD_SPOTS.goat.x - 12, YARD_SPOTS.goat.y - 46);

  // Sign on the next terrace up, so the ladder of land is always visible.
  const next = TIERS.find((t) => !tierOpen(game, t.index));
  if (next) {
    const gate = tierGate(game, next);
    const x = 700;
    const y = next.y0 + 30;
    ctx.fillStyle = 'rgba(58, 40, 28, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x, y, 250, 52, 6);
    ctx.fill();
    ctx.strokeStyle = gate.ok ? '#f0c98a' : 'rgba(240, 201, 138, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    type(ctx, `${next.name.toUpperCase()} · ${next.count} plots`, x + 12, y + 20, 13, '#ffe6bd', '700');
    type(ctx, `${fmt(next.cost)}g · lvl ${next.level} · ${gate.ok ? 'BUY IN THE SHOP' : gate.why}`,
      x + 12, y + 40, 11.5, gate.ok ? '#9fe0a0' : '#c9b48a', '600');
  }
}

function drawToasts(ctx, game) {
  let y = 620;
  for (let i = game.toasts.length - 1; i >= 0; i -= 1) {
    const toast_ = game.toasts[i];
    const alpha = Math.max(0, Math.min(1, 1 - (toast_.t - 2.6) / 1.2));
    if (alpha <= 0) continue;
    ctx.globalAlpha = alpha;
    const tone = toast_.kind === 'bad' ? '#ff9d7a' : toast_.kind === 'sell' ? '#9fe0a0' : '#ffe6bd';
    ctx.font = `600 13px ${FONT}`;
    const w = ctx.measureText(toast_.text).width + 20;
    ctx.fillStyle = 'rgba(12, 18, 22, 0.9)';
    ctx.beginPath();
    ctx.roundRect(16, y - 20, w, 26, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 201, 138, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    type(ctx, toast_.text, 26, y - 3, 13, tone, '600');
    ctx.globalAlpha = 1;
    y -= 30;
  }
}

export function drawHud(ctx, game, hover) {
  drawTopBar(ctx, game);
  drawCalendar(ctx, game);
  drawOrders(ctx, game);
  drawMarket(ctx, game);

  ctx.fillStyle = 'rgba(12, 20, 26, 0.94)';
  ctx.fillRect(0, 632, 1280, 88);
  ctx.fillStyle = 'rgba(240, 201, 138, 0.3)';
  ctx.fillRect(0, 632, 1280, 1);

  drawBarnRow(ctx, game);
  drawAnimalsRow(ctx, game);
  drawToolRow(ctx, game);
  drawButtons(ctx, game);
  drawWorldLabels(ctx, game);
  drawToasts(ctx, game);
  if (hover) drawHover(ctx, game, hover);
  if (game.panel === null) type(ctx, 'press B for the office · N for the pens · E to end the day',
    700, 646, 11, 'rgba(143, 168, 163, 0.75)', '600');
}

function drawHover(ctx, game, hover) {
  const { plot, x, y, text } = hover;
  const crop = plot.crop ? CROPS[plot.crop.id] : null;
  const lines = [];
  lines.push(text ?? 'plot');
  if (crop) {
    const stage = stageIndex(crop, plot.crop.growth);
    lines.push(`${crop.name} · ${['sown', 'sprouting', 'leafing', 'ripe'][stage]} ${plot.crop.growth}/${crop.days}d`);
    lines.push(plot.watered ? 'watered today' : 'needs water');
  } else if (plot.kind === 'paddy') {
    lines.push(plot.fish ? 'paddy · carp stocked' : 'flooded paddy · sow rice');
  } else {
    lines.push(plot.soil === 'tilled' ? 'tilled ground' : 'wild ground · hoe it');
  }

  ctx.font = `600 12px ${FONT}`;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
  const h = 10 + lines.length * 16;
  const bx = Math.min(x + 18, 1280 - w - 8);
  const by = Math.max(70, y - h - 10);
  ctx.fillStyle = 'rgba(12, 18, 22, 0.95)';
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 201, 138, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  lines.forEach((line, i) => {
    type(ctx, line, bx + 10, by + 20 + i * 16, 12, i === 0 ? '#ffe6bd' : '#c9dcd6', i === 0 ? '700' : '500');
  });
}

/** Hit tests for the pointer and the shot driver. */
export function buttonAt(x, y) {
  for (const [id, r] of Object.entries(BUTTONS)) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return id;
  }
  return null;
}

export function toolAt(x, y) {
  for (let i = 0; i < TOOLS.length; i += 1) {
    const rx = TOOL_ROW.x + i * (TOOL_ROW.w + TOOL_ROW.gap);
    if (x >= rx && x <= rx + TOOL_ROW.w && y >= TOOL_ROW.y && y <= TOOL_ROW.y + TOOL_ROW.h) return TOOLS[i].id;
  }
  return null;
}

export function barnChipAt(x, y, game) {
  const items = Object.keys(game.store).filter((id) => game.store[id] > 0);
  for (let i = 0; i < items.length && i < 6; i += 1) {
    const rx = CHIP_ROW.x + i * (CHIP_ROW.w + CHIP_ROW.gap);
    if (x >= rx && x <= rx + CHIP_ROW.w && y >= CHIP_ROW.y && y <= CHIP_ROW.y + CHIP_ROW.h) return items[i];
  }
  return null;
}

export function animalAt(x, y) {
  for (const b of FARMSTEAD) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y - 20 && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function animalsSummary(game) {
  return ['hen', 'buffalo', 'goat']
    .map((id) => `${game.animals[id]} ${ANIMALS[id].name}`)
    .join(' · ');
}

export function todayEventMark(day) {
  const ev = eventOn(day);
  return ev ? `${ev.label} (day ${ev.day})` : `day ${day} (${weekdayOf(day)})`;
}

export function eventList() {
  return EVENTS;
}

export function holdLine(game) {
  const hold = bestHold(game);
  return hold ? holdPrice(game, hold.id) : null;
}
