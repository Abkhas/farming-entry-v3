// Boot and the frame loop: assemble the season, hand the canvas to the renderer, tick
// the farmer, age the toasts, and end the day when the light goes. Nothing else.

import { newGame, DAY_END, clockLabel } from './state.js';
import { buildPlots } from './terraces.js';
import { priceBoard, weatherFor } from './calendar.js';
import { refillOrders } from './orders.js';
import { updatePlayer } from './player.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { loadSave, saveGame } from './save.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const status = document.getElementById('status');

const game = newGame();
game.plots = buildPlots();
loadSave(game);
game.weather = weatherFor(game.day);
game.prices = priceBoard(game.day);
refillOrders(game);

const input = createInput(canvas, game);
let announcedDay = game.day;
let announcedLevel = game.level;

function fit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.transform = `scale(${Math.min(1, scale)})`;
}
window.addEventListener('resize', fit);
fit();

function announce(text) {
  if (status) status.textContent = text;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  updatePlayer(game, dt, input.keys);
  for (const toast of game.toasts) toast.t += dt;
  game.toasts = game.toasts.filter((t) => t.t < 3.9);

  if (!game.panel && game.minutes >= DAY_END) {
    input.finishDay();
    saveGame(game);
  }

  if (game.day !== announcedDay) {
    announcedDay = game.day;
    announce(`Day ${game.day}. ${clockLabel(game.minutes)}. ${Math.round(game.coins)} coins.`);
  }
  if (game.level !== announcedLevel) {
    announcedLevel = game.level;
    announce(`Level ${game.level}. The farm can grow into the next terrace.`);
  }

  render(ctx, game, time, input.view);
  requestAnimationFrame(frame);
}

let last = performance.now();
let time = 0;
announce(`Dawnhold Terraces. Day ${game.day} of 28. Press 1 to 4 for tools, click a plot to work it, B for the office, E to end the day.`);
requestAnimationFrame(frame);
