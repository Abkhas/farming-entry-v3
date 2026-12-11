// One plot of soil and whatever is growing in it. Four stages per crop, drawn as a
// handful of strokes: the shape has to survive being shrunk into a contact sheet, so the
// silhouette and the fruit colour do the work, not the detail.

import { CROPS, stageIndex } from './crops.js';

function soilRect(ctx, plot) {
  ctx.beginPath();
  ctx.roundRect(plot.x, plot.y, plot.w, plot.h, 5);
}

function drawWild(ctx, plot) {
  soilRect(ctx, plot);
  ctx.fillStyle = '#6b6c46';
  ctx.fill();
  ctx.save();
  soilRect(ctx, plot);
  ctx.clip();
  ctx.fillStyle = 'rgba(96, 118, 62, 0.55)';
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h * 0.45);
  ctx.restore();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(232, 226, 168, 0.34)';
  ctx.lineWidth = 1.4;
  soilRect(ctx, plot);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(206, 226, 150, 0.34)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i += 1) {
    const x = plot.x + 7 + i * (plot.w - 14) / 4;
    const y = plot.y + plot.h - 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2, y - 8);
    ctx.stroke();
  }
}

function drawTilled(ctx, plot) {
  soilRect(ctx, plot);
  ctx.fillStyle = '#7b5a3c';
  ctx.fill();
  ctx.save();
  soilRect(ctx, plot);
  ctx.clip();
  for (let y = plot.y + 5; y < plot.y + plot.h; y += 7) {
    ctx.fillStyle = 'rgba(52, 36, 24, 0.34)';
    ctx.fillRect(plot.x, y, plot.w, 2);
    ctx.fillStyle = 'rgba(212, 178, 132, 0.22)';
    ctx.fillRect(plot.x, y - 2, plot.w, 1);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(242, 214, 160, 0.35)';
  ctx.lineWidth = 1;
  soilRect(ctx, plot);
  ctx.stroke();
}

function drawPaddy(ctx, plot, t) {
  soilRect(ctx, plot);
  ctx.fillStyle = plot.crop ? '#7fae8a' : '#82b6b6';
  ctx.fill();
  ctx.save();
  soilRect(ctx, plot);
  ctx.clip();
  // Muddy rim, then the sky in the water.
  ctx.fillStyle = 'rgba(96, 74, 48, 0.55)';
  ctx.beginPath();
  ctx.roundRect(plot.x, plot.y + plot.h - 7, plot.w, 9, 5);
  ctx.fill();
  const shine = ctx.createLinearGradient(plot.x, plot.y, plot.x + plot.w, plot.y + plot.h);
  shine.addColorStop(0, 'rgba(255, 236, 200, 0.30)');
  shine.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
  shine.addColorStop(1, 'rgba(180, 240, 235, 0.22)');
  ctx.fillStyle = shine;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);
  // Ripples from the carp.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  for (let i = 0; i < 2; i += 1) {
    const p = ((t * 0.6 + i * 0.5) % 1);
    ctx.globalAlpha = 1 - p;
    ctx.beginPath();
    ctx.ellipse(plot.x + plot.w * (0.3 + i * 0.4), plot.y + plot.h * 0.62, 4 + p * 12, 1.5 + p * 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (plot.fish) {
    ctx.fillStyle = 'rgba(58, 72, 78, 0.55)';
    for (let i = 0; i < 2; i += 1) {
      const x = plot.x + plot.w * (0.28 + i * 0.4) + Math.sin(t * 1.4 + i) * 3;
      const y = plot.y + plot.h * (0.55 + i * 0.12);
      ctx.beginPath();
      ctx.ellipse(x, y, 5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(226, 246, 226, 0.4)';
  ctx.lineWidth = 1;
  soilRect(ctx, plot);
  ctx.stroke();
}

function drawPea(ctx, crop, cx, cy, stage, scale) {
  const h = (4 + stage * 5) * scale;
  ctx.strokeStyle = crop.stem;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - h);
  ctx.stroke();
  for (let i = 0; i < Math.min(stage + 1, 4); i += 1) {
    const ly = cy - h * (0.35 + i * 0.18);
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(cx - 4 * scale, ly, 4.5 * scale, 2.6 * scale, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 4 * scale, ly, 4.5 * scale, 2.6 * scale, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 3) {
    ctx.fillStyle = crop.pod;
    ctx.beginPath();
    ctx.ellipse(cx, cy - h - 2 * scale, 4.5 * scale, 2.4 * scale, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrain(ctx, crop, cx, cy, stage, scale) {
  const h = (5 + stage * 6) * scale;
  for (let i = -2; i <= 2; i += 1) {
    const bend = i * 2.2 * scale;
    ctx.strokeStyle = i === 0 ? crop.leaf : crop.stem;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + i * 2 * scale, cy);
    ctx.quadraticCurveTo(cx + bend, cy - h * 0.6, cx + bend * 1.6, cy - h);
    ctx.stroke();
  }
  if (stage >= 2) {
    ctx.fillStyle = crop.pod;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 3.4 * scale, cy - h + 1, 1.9 * scale, 4.4 * scale, i * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRice(ctx, crop, cx, cy, stage, scale) {
  const h = (5 + stage * 5) * scale;
  for (let i = -3; i <= 3; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? crop.leaf : crop.stem;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx + i * 2.4 * scale, cy + 3);
    ctx.quadraticCurveTo(cx + i * 3.4 * scale, cy - h * 0.7, cx + i * 5 * scale, cy - h);
    ctx.stroke();
  }
  if (stage === 3) {
    ctx.strokeStyle = crop.pod;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 5 * scale, cy - h);
      ctx.lineTo(cx + i * 5.6 * scale, cy - h - 5 * scale);
      ctx.stroke();
    }
  }
}

function drawPepper(ctx, crop, cx, cy, stage, scale) {
  const h = (4 + stage * 5) * scale;
  ctx.fillStyle = crop.leaf;
  ctx.beginPath();
  ctx.ellipse(cx, cy - h * 0.7, (5 + stage * 2.4) * scale, (4 + stage * 2) * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  if (stage >= 2) {
    ctx.fillStyle = crop.pod;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 5 * scale, cy - h * 0.55, 2.4 * scale, 4.2 * scale, i * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTea(ctx, crop, cx, cy, stage, scale) {
  const r = (5 + stage * 2.6) * scale;
  ctx.fillStyle = crop.leaf;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.9, r, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(cx - r, cy - r * 0.9, r * 2, r * 0.9);
  ctx.fillStyle = crop.pod;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(cx + i * r * 0.6, cy - r * 1.25, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = crop.stem;
  ctx.fillRect(cx - 1.5, cy - r * 0.4, 3, r * 0.5);
}

function drawMelon(ctx, crop, cx, cy, stage, scale) {
  const r = (3 + stage * 2.2) * scale;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 9 * scale, cy);
  ctx.quadraticCurveTo(cx, cy - 4, cx + 9 * scale, cy);
  ctx.stroke();
  ctx.fillStyle = crop.leaf;
  ctx.beginPath();
  ctx.ellipse(cx - 8 * scale, cy - 2, 4 * scale, 2.6 * scale, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + 8 * scale, cy - 2, 4 * scale, 2.6 * scale, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = crop.pod;
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.8, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 120, 120, 0.5)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.8, r * (0.4 + i * 0.3), r * 0.86, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

const PAINTERS = {
  pea: drawPea,
  grain: drawGrain,
  rice: drawRice,
  pepper: drawPepper,
  tea: drawTea,
  melon: drawMelon,
};

function drawCrop(ctx, plot, time) {
  const crop = CROPS[plot.crop.id];
  const stage = stageIndex(crop, plot.crop.growth);
  const scale = plot.h / 46;
  const paint = PAINTERS[crop.art] ?? drawPea;
  const spots = crop.art === 'melon' ? 1 : 3;
  const ripe = stage === 3;

  if (ripe) {
    const pulse = 0.5 + Math.sin(time * 2.4) * 0.5;
    const glow = ctx.createRadialGradient(plot.cx, plot.cy, 2, plot.cx, plot.cy, plot.w * 0.55);
    glow.addColorStop(0, `rgba(255, 232, 160, ${0.26 + pulse * 0.16})`);
    glow.addColorStop(1, 'rgba(255, 232, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(plot.x - 6, plot.y - 6, plot.w + 12, plot.h + 12);
  }

  const baseY = plot.kind === 'paddy' ? plot.y + plot.h * 0.72 : plot.y + plot.h * 0.78;
  for (let i = 0; i < spots; i += 1) {
    const cx = plot.x + plot.w * ((i + 0.5) / spots) + (spots === 3 ? (i - 1) * 2 : 0);
    const cy = baseY - (i % 2 === 1 ? 2 : 0) * scale;
    ctx.fillStyle = 'rgba(30, 40, 26, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 6 * scale, 2 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    paint(ctx, crop, cx, cy, stage, scale);
  }

  if (plot.crop.growth >= plot.crop.days) {
    ctx.strokeStyle = 'rgba(255, 244, 190, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(plot.x + 5, plot.y + 4);
    ctx.lineTo(plot.x + 5, plot.y + plot.h - 5);
    ctx.stroke();
  }
}

export function drawPlot(ctx, plot, time, hover) {
  ctx.beginPath();
  ctx.roundRect(plot.x - 1, plot.y + 3, plot.w + 2, plot.h + 2, 6);
  ctx.fillStyle = 'rgba(18, 26, 18, 0.26)';
  ctx.fill();

  if (plot.kind === 'paddy') drawPaddy(ctx, plot, time);
  else if (plot.soil === 'tilled') drawTilled(ctx, plot);
  else drawWild(ctx, plot);

  // Dry ground is desaturated until it is watered today.
  if (!plot.watered && plot.crop && plot.kind === 'field') {
    ctx.fillStyle = 'rgba(120, 96, 60, 0.16)';
    soilRect(ctx, plot);
    ctx.fill();
  }

  if (plot.crop) drawCrop(ctx, plot, time);

  if (hover) {
    soilRect(ctx, plot);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}
