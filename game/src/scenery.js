// The mountain backdrop: dawn sky, layered misty ridges, the stream down the left edge,
// the stone lips of the four terraces and the farm buildings on the flat. None of it
// changes during play except when a new terrace is bought, so it is painted once into an
// offscreen canvas and blitted each frame.

import { TIERS, FARMSTEAD, YARD_SPOTS } from './terraces.js';

export const VIEW = { x: 0, y: 64, w: 980, h: 572 };

function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function ridge(ctx, points, color, baseY) {
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineTo(1280, baseY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function paintSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#2f4f68');
  sky.addColorStop(0.32, '#6d6f92');
  sky.addColorStop(0.58, '#c98a86');
  sky.addColorStop(0.82, '#f2b473');
  sky.addColorStop(1, '#ffe0ab');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 300);

  // Sun low over the far ridge, with a warm bloom around it.
  const glow = ctx.createRadialGradient(812, 104, 8, 812, 104, 190);
  glow.addColorStop(0, 'rgba(255, 240, 196, 0.95)');
  glow.addColorStop(0.28, 'rgba(255, 214, 150, 0.5)');
  glow.addColorStop(1, 'rgba(255, 190, 140, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(812, 104, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.beginPath();
  ctx.arc(812, 104, 30, 0, Math.PI * 2);
  ctx.fill();

  // Long thin dawn clouds.
  const r = rng(11);
  for (let i = 0; i < 9; i += 1) {
    const y = 42 + r() * 128;
    const w = 120 + r() * 260;
    const x = r() * 1280 - 60;
    ctx.fillStyle = `rgba(255, 226, 200, ${0.1 + r() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, 5 + r() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintRidges(ctx) {
  ridge(ctx, [[0, 168], [90, 138], [190, 158], [300, 120], [410, 150], [520, 112],
    [640, 146], [760, 118], [880, 152], [980, 126], [1100, 156], [1220, 130], [1280, 150]],
  'rgba(96, 112, 132, 0.55)', 300);
  ridge(ctx, [[0, 204], [120, 176], [250, 198], [400, 168], [540, 196], [700, 172],
    [860, 200], [1000, 174], [1160, 202], [1280, 180]],
  'rgba(74, 92, 92, 0.7)', 320);
  ['rgba(255, 235, 215, 0.20)', 'rgba(255, 235, 215, 0.14)', 'rgba(255, 235, 215, 0.1)']
    .forEach((c, i) => {
      const y = 196 + i * 26;
      const g = ctx.createLinearGradient(0, y - 12, 0, y + 14);
      g.addColorStop(0, 'rgba(255, 238, 220, 0)');
      g.addColorStop(0.5, c);
      g.addColorStop(1, 'rgba(255, 238, 220, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 12, 1280, 26);
    });
}

function paintStream(ctx) {
  const g = ctx.createLinearGradient(0, 180, 0, 660);
  g.addColorStop(0, '#bfe6e2');
  g.addColorStop(0.5, '#8fc6c6');
  g.addColorStop(1, '#5f9c9e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(2, 176);
  ctx.lineTo(30, 176);
  ctx.quadraticCurveTo(46, 380, 52, 620);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  // It steps down each terrace wall in a little fall.
  for (const tier of TIERS) {
    const y = tier.y0;
    ctx.fillStyle = 'rgba(238, 252, 250, 0.85)';
    ctx.beginPath();
    ctx.ellipse(24, y - 4, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(6, y - 4, 34, 8);
  }
  const r = rng(77);
  for (let i = 0; i < 26; i += 1) {
    const t = i / 26;
    const y = 190 + t * 430;
    const x = 8 + t * 34 + r() * 8;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + r() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + r() * 9, 1.6 + r(), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintTerraceBand(ctx, tier) {
  // Retaining wall: the stone face the plots stand on.
  const wallTop = tier.y0 - 15;
  const wall = ctx.createLinearGradient(0, wallTop, 0, tier.y0 + 2);
  wall.addColorStop(0, '#8e8577');
  wall.addColorStop(1, '#5f5a50');
  ctx.fillStyle = wall;
  ctx.fillRect(0, wallTop, 980, tier.y0 - wallTop + 2);
  ctx.fillStyle = 'rgba(255, 226, 186, 0.55)';
  ctx.fillRect(0, wallTop, 980, 2);

  const r = rng(100 + tier.index * 13);
  ctx.fillStyle = 'rgba(30, 34, 30, 0.18)';
  for (let x = 12; x < 976; x += 34) {
    const h = 4 + r() * 7;
    ctx.fillRect(x, wallTop + 5, 26, h);
  }

  // The grass shelf itself, lit along the top edge.
  const shelf = ctx.createLinearGradient(0, tier.y0, 0, tier.y1);
  shelf.addColorStop(0, tier.kind === 'paddy' ? '#6d9070' : '#77974f');
  shelf.addColorStop(0.35, tier.kind === 'paddy' ? '#5a7f63' : '#648443');
  shelf.addColorStop(1, tier.kind === 'paddy' ? '#476954' : '#4d6a37');
  ctx.fillStyle = shelf;
  ctx.fillRect(0, tier.y0, 980, tier.y1 - tier.y0);
  ctx.fillStyle = 'rgba(255, 235, 180, 0.22)';
  ctx.fillRect(0, tier.y0, 980, 3);

  // Furrows and tufts.
  ctx.strokeStyle = 'rgba(28, 40, 26, 0.10)';
  ctx.lineWidth = 1;
  for (let y = tier.y0 + 12; y < tier.y1; y += 11) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(980, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(214, 235, 160, 0.22)';
  for (let i = 0; i < 60; i += 1) {
    const x = r() * 980;
    const y = tier.y0 + 6 + r() * (tier.y1 - tier.y0 - 8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1, y - 4 - r() * 3);
    ctx.stroke();
  }

  // The bright lip at the front edge is what makes the terracing read.
  ctx.fillStyle = 'rgba(226, 240, 168, 0.55)';
  ctx.fillRect(0, tier.y1 - 2, 980, 2);
  ctx.fillStyle = 'rgba(24, 32, 22, 0.28)';
  ctx.fillRect(0, tier.y1, 980, 4);
}

function building(ctx, b, style) {
  const { x, y, w, h } = b;
  // Body
  ctx.fillStyle = style.wall;
  ctx.fillRect(x, y + h * 0.32, w, h * 0.68);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(x + w - 12, y + h * 0.32, 12, h * 0.68);

  // Roof with a generous overhang and a lit top edge.
  ctx.beginPath();
  ctx.moveTo(x - 10, y + h * 0.36);
  ctx.lineTo(x + w * 0.5, y);
  ctx.lineTo(x + w + 10, y + h * 0.36);
  ctx.closePath();
  ctx.fillStyle = style.roof;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 170, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + h * 0.36);
  ctx.lineTo(x + w * 0.5, y);
  ctx.stroke();

  // Beams and a dark door.
  ctx.strokeStyle = 'rgba(70, 46, 32, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + h * 0.34);
  ctx.lineTo(x + 6, y + h);
  ctx.moveTo(x + w - 6, y + h * 0.34);
  ctx.lineTo(x + w - 6, y + h);
  ctx.stroke();
  ctx.fillStyle = 'rgba(52, 38, 30, 0.75)';
  ctx.fillRect(x + w * 0.36, y + h * 0.5, w * 0.28, h * 0.5);
  ctx.fillStyle = 'rgba(255, 226, 172, 0.5)';
  ctx.fillRect(x + w * 0.36, y + h * 0.5, w * 0.28, 3);
}

function conifer(ctx, x, baseY, h, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i += 1) {
    const t = i / 3;
    const w = h * (0.40 - t * 0.09);
    const y = baseY - h * 0.2 + t * h * 0.26;
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.62);
    ctx.lineTo(x + w, y + h * 0.1);
    ctx.lineTo(x - w, y + h * 0.1);
    ctx.closePath();
    ctx.fill();
  }
}

// Misty treeline along the crest, painted before the terraces so only the tops peek out.
function paintCrest(ctx) {
  const r = rng(303);
  for (let i = 0; i < 66; i += 1) {
    const x = -10 + r() * 1000;
    const h = 26 + r() * 40;
    const shade = 0.32 + r() * 0.22;
    conifer(ctx, x, 190 + r() * 6, h, `rgba(46, 66, 62, ${shade})`);
  }
}

function shrub(ctx, x, y, s, r) {
  ctx.fillStyle = 'rgba(48, 74, 46, 0.85)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x + (i - 1) * s * 0.55, y - r() * 2, s * 0.72, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(186, 208, 128, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.4, s * 0.6, s * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintShrubs(ctx, tier) {
  const r = rng(500 + tier.index * 31);
  for (let i = 0; i < 20; i += 1) {
    const x = 8 + r() * 964;
    shrub(ctx, x, tier.y0 + 9 + r() * 12, 5 + r() * 4, r);
  }
}

function hen(ctx, x, y) {
  ctx.fillStyle = '#e0c79c';
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 9, 7, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 7, y - 15, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c2553f';
  ctx.beginPath();
  ctx.arc(x - 7, y - 19, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 15);
  ctx.lineTo(x - 15, y - 13.5);
  ctx.lineTo(x - 11, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 2);
  ctx.lineTo(x + 1, y + 1);
  ctx.moveTo(x + 4, y - 2);
  ctx.lineTo(x + 4, y + 1);
  ctx.stroke();
}

function buffalo(ctx, x, y) {
  ctx.fillStyle = '#4b3b30';
  ctx.beginPath();
  ctx.ellipse(x, y - 17, 23, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 22, y - 22, 9, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8c9a8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x - 26, y - 30, 5, Math.PI * 0.9, Math.PI * 1.9);
  ctx.moveTo(x - 18, y - 29);
  ctx.arc(x - 22, y - 33, 4, Math.PI * 0.2, Math.PI * 1.2);
  ctx.stroke();
  ctx.fillStyle = '#3b2e25';
  ctx.fillRect(x - 15, y - 7, 4.5, 9);
  ctx.fillRect(x + 10, y - 7, 4.5, 9);
  ctx.fillStyle = 'rgba(226, 194, 148, 0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y - 27, 20, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function goat(ctx, x, y) {
  ctx.fillStyle = '#e6dcc6';
  ctx.beginPath();
  ctx.ellipse(x, y - 11, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 12, y - 19, 5.5, 4.5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b09068';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 24);
  ctx.lineTo(x - 17, y - 29);
  ctx.moveTo(x - 10, y - 24);
  ctx.lineTo(x - 8, y - 30);
  ctx.stroke();
  ctx.fillStyle = '#cfc2a6';
  ctx.fillRect(x - 7, y - 3, 3.6, 6);
  ctx.fillRect(x + 6, y - 3, 3.6, 6);
}

function paintYard(ctx, yard) {
  const { x, y, w, h } = yard;
  // Far fence, behind the stock.
  ctx.fillStyle = 'rgba(180, 146, 104, 0.85)';
  ctx.fillRect(x, y + 3, w, 3);
  for (let px = x; px <= x + w; px += 26) {
    ctx.fillStyle = 'rgba(150, 118, 84, 0.9)';
    ctx.fillRect(px, y, 4, 16);
  }

  // Packed dirt floor
  ctx.fillStyle = '#8a7357';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h * 0.62, w * 0.46, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 176, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h * 0.55, w * 0.4, h * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  hen(ctx, YARD_SPOTS.hen.x, YARD_SPOTS.hen.y);
  buffalo(ctx, YARD_SPOTS.buffalo.x, YARD_SPOTS.buffalo.y);
  goat(ctx, YARD_SPOTS.goat.x, YARD_SPOTS.goat.y);

  // Trough
  ctx.fillStyle = '#6b563f';
  ctx.fillRect(x + 10, y + 78, 34, 11);
  ctx.fillStyle = '#3f6f74';
  ctx.fillRect(x + 12, y + 80, 30, 6);

  // Near fence: two rails and posts, lit from the dawn side.
  const rail = (ry) => {
    ctx.fillStyle = 'rgba(206, 168, 120, 0.97)';
    ctx.fillRect(x, ry, w, 4);
    ctx.fillStyle = 'rgba(255, 232, 190, 0.55)';
    ctx.fillRect(x, ry, w, 1.4);
  };
  for (let px = x; px <= x + w; px += 26) {
    ctx.fillStyle = '#8d6b4a';
    ctx.fillRect(px, y + h - 34, 5, 34);
    ctx.fillStyle = 'rgba(255, 226, 180, 0.42)';
    ctx.fillRect(px, y + h - 34, 1.6, 34);
  }
  rail(y + h - 26);
  rail(y + h - 14);
}

function paintFarmstead(ctx) {
  const barn = FARMSTEAD.find((b) => b.id === 'barn');
  const yard = FARMSTEAD.find((b) => b.id === 'yard');
  building(ctx, barn, { wall: '#b9885a', roof: '#a8503a' });

  // Hay bales stacked against the barn.
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i === 2 ? '#c9a35c' : '#d8b46a';
    ctx.beginPath();
    ctx.roundRect(barn.x + 12 + i * 2, barn.y + barn.h - 16 - i * 15, 34, 14, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 88, 44, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  paintYard(ctx, yard);
}

/** Byte-for-byte backdrop, painted once per terrace count. */
export function buildBackdrop(terracesOpen) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  paintSky(ctx);
  paintRidges(ctx);
  paintCrest(ctx);
  paintStream(ctx);
  for (const tier of TIERS) paintTerraceBand(ctx, tier);
  for (const tier of TIERS) paintShrubs(ctx, tier);
  paintFarmstead(ctx);

  // Everything above the bottom terrace sits in dawn shadow until it is bought.
  for (const tier of TIERS) {
    if (tier.index < terracesOpen) continue;
    ctx.fillStyle = 'rgba(16, 26, 34, 0.40)';
    ctx.fillRect(0, tier.y0 - 15, 980, tier.y1 - tier.y0 + 19);
  }
  return canvas;
}
