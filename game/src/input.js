// Mouse and keys: pick a tool, click a plot to stride over and swing, click a crate to
// sell it, click the stall box to choose coin now or coin on Market Day. Every click is
// resolved against the same rectangles the HUD draws.

import { plotUnder, useTool, previewAct } from './farm.js';
import { walkTo, startSwing } from './player.js';
import { buttonAt, toolAt, barnChipAt, animalAt, stallChoiceZones, orderRowAt, CARDS } from './ui.js';
import { deliver } from './orders.js';
import { PANELS, clickPanel } from './panels.js';
import { sell, sellAll, toast, fmt, priceOf, holdPrice, readyValue } from './economy.js';
import { CROPS, GOODS } from './crops.js';
import { endDay, SEASON_GOAL } from './daycycle.js';
import { saveGame } from './save.js';

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function notice(game, text, kind = 'note') {
  const last = game.toasts[game.toasts.length - 1];
  if (last && last.text === text) return;
  toast(game, text, kind);
}

export function createInput(canvas, game) {
  const keys = new Set();
  const view = { plot: null, hoverCard: null, mx: 0, my: 0 };

  function finishDay() {
    const before = game.ledger.earnedToday;
    const result = endDay(game);
    toast(game, `Day ${game.day} · banked ${fmt(game.ledger.earnedSeason)}g of ${fmt(SEASON_GOAL)}g`, 'level');
    if (result.seasonOver) game.panel = 'report';
    saveGame(game);
    return { before, ...result };
  }

  function actOnPlot(plot) {
    walkTo(game, plot.cx, plot.y + plot.h + 18);
    startSwing(game, game.tool);
    const result = useTool(game, plot);
    if (!result.ok) {
      notice(game, result.why, 'bad');
      return;
    }
    if (result.effect === 'harvest') {
      notice(game, `Cut ${result.crop.name}${result.extra === 'carp' ? ' + a carp' : ''}`, 'sell');
    } else if (result.effect === 'sow') {
      notice(game, `Sown ${CROPS[plot.crop.id]?.name ?? 'seed'}`, 'note');
    }
  }

  function sellStack(id) {
    const r = sell(game, id, null);
    if (!r.ok) { notice(game, r.why, 'bad'); return; }
    toast(game, `Sold ${r.qty} ${CROPS[id]?.name ?? GOODS[id]?.name} for ${fmt(r.coins)}g`, 'sell');
  }

  function sellEverything() {
    const r = sellAll(game);
    if (!r.ok) { notice(game, r.why, 'bad'); return; }
    saveGame(game);
  }

  function holdEverything() {
    const value = readyValue(game);
    let best = null;
    for (const id of [...Object.keys(game.store), ...Object.keys(game.goods)]) {
      const h = holdPrice(game, id);
      const gain = h.gain * ((game.store[id] ?? 0) + (game.goods[id] ?? 0));
      if (!best || gain > best.gain) best = { id, gain, day: h.day };
    }
    if (!best || best.gain <= 0) {
      notice(game, 'Nothing here gains by waiting today', 'note');
      return;
    }
    toast(game, `Holding ${fmt(value)}g for market day ${best.day}: +${fmt(best.gain)}g`, 'sell');
  }

  function dispatchClick(x, y) {
    if (game.panel) {
      if (clickPanel(game, game.panel, x, y)) { saveGame(game); return; }
      const p = PANELS[game.panel];
      if (!p || !inRect(x, y, p)) game.panel = null;
      return;
    }

    const btn = buttonAt(x, y);
    if (btn === 'seeds') { game.panel = 'office'; return; }
    if (btn === 'pens') { game.panel = 'pens'; return; }
    if (btn === 'end') { finishDay(); return; }

    const tool = toolAt(x, y);
    if (tool) { game.tool = tool; return; }

    const chip = barnChipAt(x, y, game);
    if (chip) { sellStack(chip); return; }

    const building = animalAt(x, y);
    if (building) { game.panel = 'pens'; return; }

    const zones = stallChoiceZones();
    if (inRect(x, y, zones.sell)) { sellEverything(); return; }
    if (inRect(x, y, zones.hold)) { holdEverything(); return; }

    const plot = plotUnder(game, x, y);
    if (plot) { actOnPlot(plot); return; }

    const order = orderRowAt(x, y, game);
    if (order) {
      const result = deliver(game, order.id);
      if (!result.ok) notice(game, result.why, 'bad');
      return;
    }

    if (inRect(x, y, CARDS.orders) && game.orders[0]) {
      game.panel = 'office';
    }
  }

  function onMove(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * 1280;
    const y = ((ev.clientY - rect.top) / rect.height) * 720;
    view.mx = x;
    view.my = y;
    const plot = game.panel ? null : plotUnder(game, x, y);
    view.plot = plot;
    view.hoverCard = plot
      ? { plot, x, y, text: previewAct(game, plot) ?? 'plot' }
      : null;
  }

  function onClick(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * 1280;
    const y = ((ev.clientY - rect.top) / rect.height) * 720;
    dispatchClick(x, y);
  }

  function onKey(ev, down) {
    const k = ev.key.toLowerCase();
    if (down) {
      if (k === 'escape') { game.panel = null; return; }
      if (k === 'b') { game.panel = game.panel === 'office' ? null : 'office'; return; }
      if (k === 'n') { game.panel = game.panel === 'pens' ? null : 'pens'; return; }
      if (k === 'r') { game.panel = game.panel === 'report' ? null : 'report'; return; }
      if (k === 'e') { finishDay(); return; }
      if (k === '1' || k === '2' || k === '3' || k === '4') {
        game.tool = ['hoe', 'can', 'seed', 'sickle'][Number(k) - 1];
        return;
      }
      if (k === 'x' && game.seed) {
        const crops = Object.keys(CROPS);
        const i = crops.indexOf(game.seed);
        game.seed = crops[(i + 1) % crops.length];
        return;
      }
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      ev.preventDefault();
      if (down) keys.add(k);
      else keys.delete(k);
    }
  }

  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('click', onClick);
  window.addEventListener('keydown', (ev) => onKey(ev, true));
  window.addEventListener('keyup', (ev) => onKey(ev, false));

  return { keys, view, finishDay, dispatchClick, priceAt: (id) => priceOf(game, id) };
}
