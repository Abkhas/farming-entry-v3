// The frame: cached mountain backdrop, then plots far-to-near, the farmer, the drifting
// mist, the readable layer, and any open panel on top. Nothing here decides anything.

import { buildBackdrop } from './scenery.js';
import { drawPlot } from './plotsprite.js';
import { drawPlayer } from './player.js';
import { drawHud } from './ui.js';
import { drawPanel } from './panels.js';

let backdrop = null;
let backdropKey = -1;

function drawMist(ctx, time) {
  for (let i = 0; i < 4; i += 1) {
    const y = 150 + i * 96;
    const drift = Math.sin(time * 0.16 + i) * 26;
    const g = ctx.createLinearGradient(0, y - 34, 0, y + 34);
    g.addColorStop(0, 'rgba(255, 246, 232, 0)');
    g.addColorStop(0.5, `rgba(255, 246, 232, ${0.14 - i * 0.02})`);
    g.addColorStop(1, 'rgba(255, 246, 232, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(drift - 40, y - 34, 1060, 68);
  }
  // Warm bloom from the sun, then a soft vignette so the right rail reads clean.
  const bloom = ctx.createRadialGradient(812, 104, 40, 812, 104, 620);
  bloom.addColorStop(0, 'rgba(255, 214, 148, 0.20)');
  bloom.addColorStop(1, 'rgba(255, 214, 148, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 1280, 720);
  const vig = ctx.createRadialGradient(500, 360, 380, 500, 360, 780);
  vig.addColorStop(0, 'rgba(10, 16, 14, 0)');
  vig.addColorStop(1, 'rgba(10, 16, 14, 0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

export function render(ctx, game, time, view) {
  if (backdrop === null || backdropKey !== game.terracesOpen) {
    backdrop = buildBackdrop(game.terracesOpen);
    backdropKey = game.terracesOpen;
  }
  ctx.clearRect(0, 0, 1280, 720);
  ctx.drawImage(backdrop, 0, 0);

  const hover = view?.plot ?? null;
  const ordered = [...game.plots].sort((a, b) => b.tier - a.tier || a.slot - b.slot);
  for (const plot of ordered) {
    if (plot.tier >= game.terracesOpen) continue;
    drawPlot(ctx, plot, time, hover === plot);
  }

  drawPlayer(ctx, game);
  drawMist(ctx, time);
  drawHud(ctx, game, view?.hoverCard ?? null);
  if (game.panel) drawPanel(ctx, game, game.panel);
}
