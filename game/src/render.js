// Drawing Lantern Depths: stone corridors lit by a swinging lantern, a side
// panel with the run's clock and counters, and a parchment map that fills in
// tile by tile as the keeper explores. Everything is canvas shapes — the
// game ships no images at all.

export const VIEW = { width: 960, height: 600, mazeWidth: 640, tile: 40 };

const INK = '#f3e5c3';
const GOLD = '#ffb042';
const EMBER = '#ff7a3c';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, { size = 16, color = INK, align = 'left', weight = 'normal', font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

// Deterministic per-tile variation, so stonework looks hand-laid but never
// shimmers between frames.
function tileNoise(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function drawFloorTile(ctx, px, py, size, tx, ty, depth) {
  const shade = tileNoise(tx, ty, depth);
  ctx.fillStyle = shade > 0.5 ? '#232c47' : '#202842';
  ctx.fillRect(px, py, size, size);
  ctx.strokeStyle = 'rgba(10,14,28,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
  if (shade > 0.86) {
    ctx.fillStyle = 'rgba(255,214,150,0.10)';
    ctx.beginPath();
    ctx.ellipse(px + size * 0.32, py + size * 0.68, size * 0.16, size * 0.07, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWallTile(ctx, px, py, size, tx, ty, depth) {
  const shade = tileNoise(tx, ty, depth + 7);
  const base = 44 + Math.floor(shade * 16);
  ctx.fillStyle = `rgb(${base + 14},${base + 18},${base + 44})`;
  ctx.fillRect(px, py, size, size);
  // Brick courses with a lit top edge, so corridors read at a glance.
  ctx.fillStyle = 'rgba(190,205,255,0.20)';
  ctx.fillRect(px, py, size, 5);
  ctx.fillStyle = 'rgba(5,8,18,0.45)';
  ctx.fillRect(px, py + size - 6, size, 6);
  ctx.strokeStyle = 'rgba(8,11,24,0.65)';
  ctx.lineWidth = 1;
  for (const rowY of [size * 0.36, size * 0.68]) {
    ctx.beginPath();
    ctx.moveTo(px, py + rowY);
    ctx.lineTo(px + size, py + rowY);
    ctx.stroke();
  }
  const seam = px + size * (shade > 0.5 ? 0.34 : 0.66);
  ctx.beginPath();
  ctx.moveTo(seam, py + 5);
  ctx.lineTo(seam, py + size * 0.36);
  ctx.moveTo(px + size - (seam - px), py + size * 0.36);
  ctx.lineTo(px + size - (seam - px), py + size * 0.68);
  ctx.stroke();
  if (shade > 0.9) {
    ctx.fillStyle = 'rgba(120,220,170,0.35)';
    ctx.beginPath();
    ctx.arc(px + size * 0.78, py + size * 0.22, 3.2, 0, Math.PI * 2);
    ctx.arc(px + size * 0.68, py + size * 0.3, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawExit(ctx, px, py, size, game, time) {
  const cx = px + size / 2;
  const cy = py + size / 2;
  const unlocked = game.hasKey;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 1.15);
  glow.addColorStop(0, unlocked ? `rgba(140,255,190,${0.5 + pulse * 0.25})` : 'rgba(255,176,66,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - size, py - size, size * 3, size * 3);
  // Arched gate.
  ctx.fillStyle = '#10162c';
  ctx.beginPath();
  ctx.moveTo(px + 7, py + size - 2);
  ctx.lineTo(px + 7, py + 16);
  ctx.quadraticCurveTo(cx, py - 4, px + size - 7, py + 16);
  ctx.lineTo(px + size - 7, py + size - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = unlocked ? '#7dffb0' : GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243,229,195,0.55)';
  ctx.lineWidth = 2;
  for (const off of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(cx + off, py + 10);
    ctx.lineTo(cx + off, py + size - 3);
    ctx.stroke();
  }
  if (!unlocked) {
    ctx.fillStyle = GOLD;
    roundedRect(ctx, cx - 7, cy - 2, 14, 12, 3);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#241a08';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, unlocked ? 'EXIT OPEN' : 'EXIT', cx, py - 9, { size: 11, color: unlocked ? '#7dffb0' : GOLD, align: 'center', weight: 'bold' });
}

function drawPickup(ctx, pickup, px, py, size, time) {
  const cx = px + size / 2;
  const cy = py + size / 2 + Math.sin(time * 3 + pickup.x * 1.7 + pickup.y) * 2.5;
  if (pickup.kind === 'ember') {
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 17);
    glow.addColorStop(0, 'rgba(255,170,70,0.85)');
    glow.addColorStop(1, 'rgba(255,122,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 17, cy - 17, 34, 34);
    ctx.fillStyle = EMBER;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.quadraticCurveTo(cx + 7, cy - 1, cx + 4, cy + 6);
    ctx.quadraticCurveTo(cx, cy + 11, cx - 4, cy + 6);
    ctx.quadraticCurveTo(cx - 7, cy - 1, cx, cy - 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, 2.6, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pickup.kind === 'oil') {
    ctx.fillStyle = '#274b63';
    roundedRect(ctx, cx - 7, cy - 9, 14, 19, 4);
    ctx.fill();
    ctx.strokeStyle = '#9fd8ef';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(cx - 3, cy - 14, 6, 6);
    ctx.fillStyle = 'rgba(255,176,66,0.85)';
    ctx.fillRect(cx - 5, cy + 1, 10, 7);
  } else if (pickup.kind === 'heart') {
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 9);
    ctx.bezierCurveTo(cx - 13, cy - 2, cx - 7, cy - 12, cx, cy - 4);
    ctx.bezierCurveTo(cx + 7, cy - 12, cx + 13, cy - 2, cx, cy + 9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (pickup.kind === 'key') {
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 22);
    glow.addColorStop(0, 'rgba(255,215,110,0.8)');
    glow.addColorStop(1, 'rgba(255,215,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 22, cy - 22, 44, 44);
    ctx.strokeStyle = '#ffd76e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 4, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy);
    ctx.lineTo(cx + 11, cy + 11);
    ctx.moveTo(cx + 6, cy + 6);
    ctx.lineTo(cx + 11, cy + 2);
    ctx.moveTo(cx + 10, cy + 10);
    ctx.lineTo(cx + 14, cy + 6);
    ctx.stroke();
  }
}

function drawKeeper(ctx, x, y, game, time) {
  const bob = game.player.moving ? Math.sin(time * 13) * 1.6 : Math.sin(time * 2.2) * 0.7;
  const blink = game.player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(x, y - 13 + bob);
  ctx.quadraticCurveTo(x + 12, y - 4 + bob, x + 10, y + 14);
  ctx.quadraticCurveTo(x, y + 18, x - 10, y + 14);
  ctx.quadraticCurveTo(x - 12, y - 4 + bob, x, y - 13 + bob);
  ctx.fill();
  ctx.fillStyle = '#256857';
  ctx.beginPath();
  ctx.moveTo(x, y - 13 + bob);
  ctx.quadraticCurveTo(x + 12, y - 4 + bob, x + 10, y + 14);
  ctx.quadraticCurveTo(x + 3, y + 16, x + 2, y + 2 + bob);
  ctx.quadraticCurveTo(x + 1, y - 6 + bob, x, y - 13 + bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#1d4f43';
  ctx.beginPath();
  ctx.arc(x, y - 10 + bob, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(x, y - 8.5 + bob, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26304d';
  const lookX = game.player.facing.x * 1.8;
  const lookY = game.player.facing.y * 1.2;
  ctx.beginPath();
  ctx.arc(x - 2 + lookX, y - 9 + bob + lookY, 1.1, 0, Math.PI * 2);
  ctx.arc(x + 2 + lookX, y - 9 + bob + lookY, 1.1, 0, Math.PI * 2);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = GOLD;
  ctx.fillRect(x - 6, y - 3.5 + bob, 12, 3.4);
  // Lantern on a short arm, swinging with the stride.
  const swing = Math.sin(time * (game.player.moving ? 9 : 2.4)) * 0.35;
  const handX = x + 11;
  const handY = y + 2 + bob;
  const lampX = handX + Math.sin(swing) * 7;
  const lampY = handY + 9 + Math.cos(swing) * 2;
  ctx.strokeStyle = '#d8c49a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 3 + bob);
  ctx.lineTo(handX, handY);
  ctx.lineTo(lampX, lampY - 6);
  ctx.stroke();
  const flame = 0.75 + 0.25 * Math.sin(time * 11 + Math.sin(time * 23));
  const glow = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, 26);
  glow.addColorStop(0, `rgba(255,205,110,${0.85 * flame})`);
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lampX - 26, lampY - 26, 52, 52);
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 2;
  roundedRect(ctx, lampX - 5, lampY - 7, 10, 14, 3);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(lampX, lampY + 1, 2.8, 4.6 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWraith(ctx, x, y, wraith, time) {
  const hover = Math.sin(time * 3.4 + wraith.phase) * 3;
  const stunned = wraith.stun > 0;
  ctx.save();
  ctx.globalAlpha = stunned ? 0.55 : 0.92;
  const glow = ctx.createRadialGradient(x, y + hover, 2, x, y + hover, 30);
  glow.addColorStop(0, 'rgba(150,170,255,0.35)');
  glow.addColorStop(1, 'rgba(120,140,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 30, y + hover - 30, 60, 60);
  ctx.fillStyle = '#aebfff';
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 12 + hover);
  ctx.quadraticCurveTo(x - 13, y - 12 + hover, x, y - 15 + hover);
  ctx.quadraticCurveTo(x + 13, y - 12 + hover, x + 11, y + 12 + hover);
  for (let i = 0; i < 4; i++) {
    const wx = x + 11 - i * 7.3;
    ctx.quadraticCurveTo(wx - 3.6, y + 7 + hover + Math.sin(time * 8 + i + wraith.phase) * 2.5, wx - 7.3, y + 12 + hover);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a2340';
  if (stunned) {
    ctx.strokeStyle = '#1a2340';
    ctx.lineWidth = 2;
    for (const off of [-4.5, 4.5]) {
      ctx.beginPath();
      ctx.moveTo(x + off - 2.4, y - 6 + hover);
      ctx.lineTo(x + off + 2.4, y - 1 + hover);
      ctx.moveTo(x + off + 2.4, y - 6 + hover);
      ctx.lineTo(x + off - 2.4, y - 1 + hover);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(x - 4.5, y - 4 + hover, 2.2, 3.4, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 4.5, y - 4 + hover, 2.2, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + 4 + hover, 2.6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMaze(ctx, game, time) {
  const { tile, mazeWidth, height } = VIEW;
  const cam = game.camera;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, mazeWidth, height);
  ctx.clip();
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, mazeWidth, height);
  const startX = Math.max(0, Math.floor(cam.x / tile));
  const startY = Math.max(0, Math.floor(cam.y / tile));
  const endX = Math.min(game.grid[0].length - 1, Math.ceil((cam.x + mazeWidth) / tile));
  const endY = Math.min(game.grid.length - 1, Math.ceil((cam.y + height) / tile));
  for (let ty = startY; ty <= endY; ty++) {
    for (let tx = startX; tx <= endX; tx++) {
      const px = tx * tile - cam.x;
      const py = ty * tile - cam.y;
      if (game.grid[ty][tx] === 1) drawWallTile(ctx, px, py, tile, tx, ty, game.depth);
      else drawFloorTile(ctx, px, py, tile, tx, ty, game.depth);
    }
  }
  // The click-to-walk route, drawn as a thread of chalk dots.
  if (game.route.length) {
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    for (const step of game.route) {
      ctx.beginPath();
      ctx.arc(step.x * tile + tile / 2 - cam.x, step.y * tile + tile / 2 - cam.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawExit(ctx, game.exit.x * tile - cam.x, game.exit.y * tile - cam.y, tile, game, time);
  for (const pickup of game.pickups) {
    if (!pickup.taken) drawPickup(ctx, pickup, pickup.x * tile - cam.x, pickup.y * tile - cam.y, tile, time);
  }
  for (const wraith of game.wraiths) {
    drawWraith(ctx, wraith.px - cam.x, wraith.py - cam.y, wraith, time);
  }
  drawKeeper(ctx, game.player.px - cam.x, game.player.py - cam.y, game, time);
  for (const particle of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x - cam.x, particle.y - cam.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Lantern darkness: a warm pool of light, black beyond its reach. A flare
  // briefly pushes the dark back and shows the whole neighbourhood.
  const lightRadius = game.lightRadius();
  const px = game.player.px - cam.x;
  const py = game.player.py - cam.y;
  const dark = ctx.createRadialGradient(px, py, lightRadius * 0.32, px, py, lightRadius);
  dark.addColorStop(0, 'rgba(4,6,16,0)');
  dark.addColorStop(0.72, 'rgba(4,6,16,0.34)');
  dark.addColorStop(1, 'rgba(3,5,14,0.93)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, mazeWidth, height);
  const warm = ctx.createRadialGradient(px, py, 4, px, py, lightRadius * 0.8);
  warm.addColorStop(0, 'rgba(255,190,90,0.20)');
  warm.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, mazeWidth, height);
  if (game.flare > 0) {
    ctx.fillStyle = `rgba(255,240,200,${game.flare * 0.22})`;
    ctx.fillRect(0, 0, mazeWidth, height);
  }
  drawObjectiveArrow(ctx, game, time);
  ctx.restore();
}

// A small compass arrow at the keeper's shoulder, pointing at the current
// objective (the key first, then the exit) so the way out is always worth
// hunting even when it is off-screen.
function drawObjectiveArrow(ctx, game, time) {
  if (game.state !== 'playing') return;
  const target = game.hasKey ? game.exit : game.keyTile;
  if (!target) return;
  const tile = VIEW.tile;
  const dx = target.x * tile + tile / 2 - game.player.px;
  const dy = target.y * tile + tile / 2 - game.player.py;
  const distance = Math.hypot(dx, dy);
  if (distance < tile * 1.6) return;
  const angle = Math.atan2(dy, dx);
  const cx = game.player.px - game.camera.x + Math.cos(angle) * 34;
  const cy = game.player.py - game.camera.y + Math.sin(angle) * 34 + Math.sin(time * 4) * 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = game.hasKey ? '#7dffb0' : '#ffd76e';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, game, x, y, w, h) {
  const rows = game.grid.length;
  const cols = game.grid[0].length;
  const cell = Math.min(w / cols, h / rows);
  const mapW = cell * cols;
  const mapH = cell * rows;
  const ox = x + (w - mapW) / 2;
  const oy = y + (h - mapH) / 2;
  ctx.fillStyle = '#0d1328';
  roundedRect(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fill();
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      if (!game.explored[ty][tx]) continue;
      ctx.fillStyle = game.grid[ty][tx] === 1 ? '#46538a' : '#cdbb8d';
      ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const dot = (tileX, tileY, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tileX + 0.5) * cell, oy + (tileY + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  if (game.explored[game.exit.y][game.exit.x] || game.hasKey) dot(game.exit.x, game.exit.y, '#7dffb0', 4);
  if (!game.hasKey && game.keyTile && game.explored[game.keyTile.y][game.keyTile.x]) {
    dot(game.keyTile.x, game.keyTile.y, '#ffd76e', 3.6);
  }
  for (const wraith of game.wraiths) {
    const wx = Math.floor(wraith.px / VIEW.tile);
    const wy = Math.floor(wraith.py / VIEW.tile);
    if (game.explored[wy] && game.explored[wy][wx]) dot(wx, wy, '#aebfff', 3);
  }
  const playerTile = game.playerTile();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (playerTile.x + 0.5) * cell, oy + (playerTile.y + 0.5) * cell, 5, 0, Math.PI * 2);
  ctx.stroke();
  dot(playerTile.x, playerTile.y, EMBER, 3.4);
}

function drawPanel(ctx, game, time) {
  const x = VIEW.mazeWidth;
  const w = VIEW.width - x;
  const gradient = ctx.createLinearGradient(x, 0, VIEW.width, 0);
  gradient.addColorStop(0, '#171f3d');
  gradient.addColorStop(1, '#10162e');
  ctx.fillStyle = gradient;
  ctx.fillRect(x, 0, w, VIEW.height);
  ctx.fillStyle = '#8a6a35';
  ctx.fillRect(x, 0, 3, VIEW.height);
  const left = x + 24;
  const right = VIEW.width - 24;
  text(ctx, 'LANTERN', left, 34, { size: 27, weight: 'bold', color: '#ffe9a8' });
  text(ctx, 'DEPTHS', left + 141, 34, { size: 27, weight: 'bold', color: GOLD });
  text(ctx, `Depth ${game.depth} of 3 · ${game.depthName}`, left, 60, { size: 14, color: '#b9c4e8' });
  // Hearts.
  for (let i = 0; i < game.maxHearts; i++) {
    const hx = right - i * 26;
    ctx.fillStyle = i < game.hearts ? '#ff5d73' : 'rgba(255,93,115,0.22)';
    ctx.beginPath();
    ctx.moveTo(hx, 66);
    ctx.bezierCurveTo(hx - 11, 54, hx - 5, 46, hx, 53);
    ctx.bezierCurveTo(hx + 5, 46, hx + 11, 54, hx, 66);
    ctx.fill();
  }
  // The run, timed and counted.
  const rows = [
    ['TIME', formatClock(game.elapsed)],
    ['STEPS', String(game.steps)],
    ['EMBERS', `${game.embers} / ${game.embersTotal}`],
    ['SCORE', String(game.score())],
  ];
  rows.forEach(([label, value], i) => {
    const ry = 92 + i * 30;
    text(ctx, label, left, ry, { size: 13, color: '#8fa0cc', weight: 'bold' });
    text(ctx, value, right, ry, { size: 19, color: INK, align: 'right', weight: 'bold', font: 'ui-monospace, Menlo, monospace' });
  });
  // Lantern oil.
  const oilY = 218;
  text(ctx, 'LANTERN OIL', left, oilY, { size: 13, color: '#8fa0cc', weight: 'bold' });
  text(ctx, game.hasKey ? 'KEY HELD' : 'KEY LOST', right, oilY, {
    size: 13, align: 'right', weight: 'bold', color: game.hasKey ? '#7dffb0' : '#ffd76e',
  });
  ctx.fillStyle = '#0d1328';
  roundedRect(ctx, left, oilY + 12, right - left, 14, 7);
  ctx.fill();
  const oilFraction = Math.max(0, game.oil / 100);
  const oilGradient = ctx.createLinearGradient(left, 0, right, 0);
  oilGradient.addColorStop(0, '#ff7a3c');
  oilGradient.addColorStop(1, '#ffd76e');
  ctx.fillStyle = oilFraction < 0.22 && Math.floor(time * 3) % 2 === 0 ? '#ff5d73' : oilGradient;
  if (oilFraction > 0.01) {
    roundedRect(ctx, left, oilY + 12, (right - left) * oilFraction, 14, 7);
    ctx.fill();
  }
  // Objective.
  const objective = game.state === 'won'
    ? 'You reached the dawn gate.'
    : game.hasKey
      ? 'The gate is open — follow the green arrow out.'
      : 'Find the brass key, then reach the marked exit.';
  text(ctx, objective, left, 262, { size: 14.5, color: '#ffe9a8' });
  // The map that fills as you go.
  text(ctx, 'MAP — FILLS AS YOU EXPLORE', left, 288, { size: 12, color: '#8fa0cc', weight: 'bold' });
  text(ctx, `${Math.round(game.exploredFraction() * 100)}% charted`, right, 288, { size: 12, color: '#b9c4e8', align: 'right' });
  drawMinimap(ctx, game, left + 8, 306, right - left - 16, 168);
  // Controls.
  const controls = [
    'WASD / arrows — walk      Shift — sprint',
    'Click a corridor — walk there',
    'Space — flare (stuns wraiths, charts map)',
    'P pause · R restart · M mute',
  ];
  controls.forEach((line, i) => {
    text(ctx, line, left, 502 + i * 22, { size: 13.5, color: '#aebadd' });
  });
  if (game.message && game.messageUntil > time) {
    ctx.fillStyle = 'rgba(10,14,30,0.88)';
    roundedRect(ctx, left - 6, 438, right - left + 12, 34, 9);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, game.message, (left + right) / 2, 455, { size: 15, color: '#ffe9a8', align: 'center', weight: 'bold' });
  }
}

function drawOverlay(ctx, game, time) {
  if (game.state === 'playing') return;
  ctx.fillStyle = game.state === 'title' ? 'rgba(5,8,18,0.48)' : 'rgba(5,8,18,0.62)';
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  const cx = VIEW.mazeWidth / 2;
  if (game.state === 'title') {
    text(ctx, 'LANTERN DEPTHS', cx, 150, { size: 52, align: 'center', weight: 'bold', color: '#ffe9a8' });
    text(ctx, 'Three mazes down. One lantern. No way back but through.', cx, 192, { size: 17, align: 'center', color: '#d7def5' });
    const lines = [
      'Find the brass key on each depth and open the marked exit.',
      'Your lantern burns oil — wrong turns cost light, and the',
      'wraiths hunt faster in the dark. Gather embers for score,',
      'flare to stun wraiths and chart the map around you.',
    ];
    lines.forEach((line, i) => text(ctx, line, cx, 240 + i * 26, { size: 16.5, align: 'center', color: INK }));
    const pulse = 0.72 + 0.28 * Math.sin(time * 3.4);
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, 'Press ENTER or click to descend', cx, 392, { size: 21, align: 'center', weight: 'bold', color: GOLD });
    ctx.restore();
    text(ctx, 'WASD / arrows walk · Shift sprint · Space flare · click to pathfind', cx, 432, { size: 14, align: 'center', color: '#aebadd' });
    text(ctx, `Seed ${game.seed} — the same descent for everyone who shares it`, cx, 462, { size: 13, align: 'center', color: '#8fa0cc' });
  } else if (game.state === 'paused') {
    text(ctx, 'PAUSED', cx, 270, { size: 44, align: 'center', weight: 'bold', color: '#ffe9a8' });
    text(ctx, 'The lantern waits. Press P to keep walking.', cx, 316, { size: 16, align: 'center', color: INK });
  } else if (game.state === 'descending') {
    text(ctx, `DEPTH ${game.depth}`, cx, 258, { size: 46, align: 'center', weight: 'bold', color: '#ffe9a8' });
    text(ctx, game.depthName, cx, 302, { size: 20, align: 'center', color: GOLD });
    text(ctx, game.depthHint, cx, 338, { size: 15.5, align: 'center', color: '#d7def5' });
  } else if (game.state === 'won' || game.state === 'lost') {
    const won = game.state === 'won';
    text(ctx, won ? 'DAWN, AT LAST' : 'THE DARK KEEPS YOU', cx, 168, {
      size: 44, align: 'center', weight: 'bold', color: won ? '#7dffb0' : '#ff8fa0',
    });
    text(ctx, won
      ? 'You climbed out of the third depth with the lantern still lit.'
      : game.lostReason, cx, 208, { size: 16, align: 'center', color: INK });
    const stats = [
      ['Time', formatClock(game.elapsed)],
      ['Steps counted', String(game.steps)],
      ['Embers gathered', `${game.embers} / ${game.embersTotal}`],
      ['Map charted', `${Math.round(game.exploredFraction() * 100)}%`],
      ['Final score', String(game.score())],
    ];
    stats.forEach(([label, value], i) => {
      const ry = 262 + i * 34;
      text(ctx, label, cx - 130, ry, { size: 16, color: '#b9c4e8' });
      text(ctx, value, cx + 130, ry, { size: 18, align: 'right', weight: 'bold', color: '#ffe9a8', font: 'ui-monospace, Menlo, monospace' });
    });
    const pulse = 0.72 + 0.28 * Math.sin(time * 3.4);
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, 'Press ENTER to descend again', cx, 472, { size: 20, align: 'center', weight: 'bold', color: GOLD });
    ctx.restore();
  }
}

export function drawGame(ctx, game, time) {
  drawMaze(ctx, game, time);
  drawPanel(ctx, game, time);
  drawOverlay(ctx, game, time);
}
