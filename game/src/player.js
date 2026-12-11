// The farmer: walking, facing, and the arc of a swing. The figure is drawn from a few
// rounded shapes so it stays readable when the screenshot is shrunk to a contact sheet.

export const WALK_SPEED = 340; // px per second
export const SWING_TIME = 0.34; // seconds for a full chop

export function walkTo(game, x, y) {
  game.player.tx = x;
  game.player.ty = y;
  game.player.face = x < game.player.x ? -1 : 1;
}

export function startSwing(game, tool) {
  game.player.swing = SWING_TIME;
  game.player.tool = tool;
}

export function swingProgress(game) {
  if (game.player.swing <= 0) return 0;
  return 1 - game.player.swing / SWING_TIME;
}

export function updatePlayer(game, dt, keys) {
  const p = game.player;
  let dx = 0;
  let dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx !== 0 || dy !== 0) {
    p.tx = null;
    p.ty = null;
    const len = Math.hypot(dx, dy) || 1;
    p.x += (dx / len) * WALK_SPEED * dt;
    p.y += (dy / len) * WALK_SPEED * dt * 0.7;
    if (dx !== 0) p.face = dx < 0 ? -1 : 1;
    p.walk = (p.walk ?? 0) + dt * 9;
  } else if (p.tx !== null && p.tx !== undefined) {
    const gx = p.tx - p.x;
    const gy = p.ty - p.y;
    const dist = Math.hypot(gx, gy);
    if (dist < 6) {
      p.tx = null;
      p.ty = null;
    } else {
      const step = Math.min(dist, WALK_SPEED * dt);
      p.x += (gx / dist) * step;
      p.y += (gy / dist) * step * 0.7;
      p.walk = (p.walk ?? 0) + dt * 9;
    }
  } else {
    p.walk = 0;
  }
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
  p.x = Math.max(28, Math.min(986, p.x));
  p.y = Math.max(180, Math.min(640, p.y));
}

function toolShape(ctx, tool, angle) {
  ctx.save();
  ctx.rotate(angle);
  if (tool === 'hoe') {
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -26);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.fillRect(-2, -36, 12, 8);
  } else if (tool === 'can') {
    ctx.fillStyle = '#7fa8a4';
    ctx.fillRect(-7, -20, 15, 13);
    ctx.fillRect(6, -18, 10, 5);
    ctx.strokeStyle = '#7fa8a4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -16);
    ctx.quadraticCurveTo(-16, -20, -15, -12);
    ctx.stroke();
  } else if (tool === 'sickle') {
    ctx.strokeStyle = '#d8dde4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -22, 13, Math.PI * 0.15, Math.PI * 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#cbb383';
    ctx.fillRect(-8, -14, 16, 12);
    ctx.fillStyle = '#8fbf6a';
    ctx.beginPath();
    ctx.arc(0, -15, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPlayer(ctx, game) {
  const p = game.player;
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const bob = p.walk ? Math.sin(p.walk) * 2 : 0;
  const prog = swingProgress(game);

  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(20, 30, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const stride = p.walk ? Math.sin(p.walk) * 4 : 0;
  ctx.fillStyle = '#2f4157';
  ctx.fillRect(x - 8, y - 16, 6, 16 + stride * 0.3);
  ctx.fillRect(x + 2, y - 16, 6, 16 - stride * 0.3);
  ctx.fillStyle = '#3a2b22';
  ctx.fillRect(x - 9, y - 3 + stride * 0.3, 8, 4);
  ctx.fillRect(x + 1, y - 3 - stride * 0.3, 8, 4);

  // Coat
  ctx.fillStyle = '#3f5d6b';
  ctx.beginPath();
  ctx.roundRect(x - 11, y - 36 + bob, 22, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#54788a';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 34 + bob, 7, 16, 3);
  ctx.fill();

  // Head and hat
  ctx.fillStyle = '#e8bb92';
  ctx.beginPath();
  ctx.arc(x + p.face, y - 42 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b26a';
  ctx.beginPath();
  ctx.ellipse(x + p.face, y - 47 + bob, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c99e55';
  ctx.beginPath();
  ctx.ellipse(x + p.face, y - 51 + bob, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arm + tool, swinging from over the shoulder to the ground
  const angle = -0.5 + prog * 2.1;
  ctx.save();
  ctx.translate(x + p.face * 9, y - 30 + bob);
  ctx.scale(p.face, 1);
  ctx.strokeStyle = '#3f5d6b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6 + prog * 10, -2 + prog * 12);
  ctx.stroke();
  ctx.translate(6 + prog * 10, -2 + prog * 12);
  toolShape(ctx, p.tool ?? game.tool, angle);
  ctx.restore();
  ctx.restore();
}
