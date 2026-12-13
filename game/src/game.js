// Lantern Depths — a maze escape in three descents.
//
// You are the keeper of a lantern that burns oil whether you walk or dither.
// Each depth hides a brass key and a locked, marked exit. Embers reward the
// detours, wraiths punish them, and the map on the panel charts itself tile
// by tile as your light touches new corridors. The run is timed and every
// step is counted; the score pays for embers, charted map and a fast escape.

import { carveMaze, deadEnds, distanceField, farthestTile, findPath, floorTiles, isFloor } from './maze.js';
import { dailySeed, makeRandom } from './random.js';
import { drawGame, VIEW } from './render.js';
import { LanternSound } from './sound.js';

const TILE = VIEW.tile;
const DEPTHS = [
  { name: 'The Sunken Vestibule', hint: 'Learn the dark. The key is never far from trouble.', width: 21, height: 15, wraiths: 1, embers: 10, oil: 3, loops: 0.12 },
  { name: 'The Drowned Galleries', hint: 'Longer halls, hungrier wraiths. Sprint with care.', width: 27, height: 19, wraiths: 2, embers: 14, oil: 3, loops: 0.09 },
  { name: 'The Keeper\u2019s Tomb', hint: 'The last gate. Keep the flame alive, whatever it takes.', width: 33, height: 23, wraiths: 3, embers: 18, oil: 4, loops: 0.07 },
];

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed')) || dailySeed();

class LanternDepths {
  constructor() {
    this.seed = seed;
    this.sound = new LanternSound();
    this.keys = new Set();
    this.state = 'title';
    this.resetRun();
    this.loadDepth(1);
    if (shotMode) this.stageShot(shotMode);
  }

  resetRun() {
    this.depth = 1;
    this.elapsed = 0;
    this.steps = 0;
    this.embers = 0;
    this.embersTotal = DEPTHS.reduce((sum, d) => sum + d.embers, 0);
    this.hearts = 3;
    this.maxHearts = 3;
    this.oil = 100;
    this.chartedTotal = 0;
    this.tilesTotal = 0;
    this.lostReason = '';
    this.message = '';
    this.messageUntil = 0;
  }

  loadDepth(depth) {
    const spec = DEPTHS[depth - 1];
    this.depth = depth;
    this.depthName = spec.name;
    this.depthHint = spec.hint;
    const rng = makeRandom(this.seed * 1000 + depth * 77);
    this.rng = rng;
    this.grid = carveMaze(spec.width, spec.height, rng, spec.loops);
    this.explored = this.grid.map((row) => row.map(() => false));
    const start = { x: 1, y: 1 };
    // Exit far from the start; key far from both, so the route always crosses
    // the maze instead of hugging one corner.
    const exitPick = farthestTile(this.grid, start, rng);
    this.exit = exitPick.tile;
    const fromStart = exitPick.dist;
    const fromExit = distanceField(this.grid, this.exit);
    const keyCandidates = floorTiles(this.grid)
      .filter((t) => fromStart[t.y][t.x] > exitPick.distance * 0.45)
      .sort((a, b) => (fromStart[b.y][b.x] + fromExit[b.y][b.x]) - (fromStart[a.y][a.x] + fromExit[a.y][a.x]))
      .slice(0, 24);
    this.keyTile = rng.pick(keyCandidates.length ? keyCandidates : [start]);
    this.hasKey = false;
    this.player = {
      px: start.x * TILE + TILE / 2,
      py: start.y * TILE + TILE / 2,
      facing: { x: 1, y: 0 },
      moving: false,
      invulnerable: 0,
      lastTile: { ...start },
      stepSoundAt: 0,
    };
    this.route = [];
    this.particles = [];
    this.flare = 0;
    this.flareCooldown = 0;
    this.placePickups(spec, rng, start);
    this.placeWraiths(spec, rng, start, fromStart);
    this.camera = { x: 0, y: 0 };
    this.updateCamera(1);
    this.chartAround(3.2);
    this.tilesTotal += spec.width * spec.height;
  }

  placePickups(spec, rng, start) {
    const taken = new Set([`${start.x},${start.y}`, `${this.exit.x},${this.exit.y}`, `${this.keyTile.x},${this.keyTile.y}`]);
    const claim = (tile) => {
      const id = `${tile.x},${tile.y}`;
      if (taken.has(id)) return false;
      taken.add(id);
      return true;
    };
    this.pickups = [{ kind: 'key', x: this.keyTile.x, y: this.keyTile.y, taken: false }];
    // Embers favour dead ends: the reward for checking a wrong turn.
    const nooks = rng.shuffle(deadEnds(this.grid).filter((t) => claim(t)));
    const open = rng.shuffle(floorTiles(this.grid).filter((t) => claim(t)));
    const emberSpots = [...nooks, ...open].slice(0, spec.embers);
    for (const spot of emberSpots) this.pickups.push({ kind: 'ember', x: spot.x, y: spot.y, taken: false });
    for (const spot of open.slice(spec.embers, spec.embers + spec.oil)) {
      this.pickups.push({ kind: 'oil', x: spot.x, y: spot.y, taken: false });
    }
    const heartSpot = open[spec.embers + spec.oil + 4];
    if (heartSpot && this.depth > 1) this.pickups.push({ kind: 'heart', x: heartSpot.x, y: heartSpot.y, taken: false });
  }

  placeWraiths(spec, rng, start, fromStart) {
    const far = rng.shuffle(floorTiles(this.grid).filter((t) => fromStart[t.y][t.x] > 12));
    this.wraiths = [];
    for (let i = 0; i < spec.wraiths; i++) {
      const tile = far[i * 7] || { x: spec.width - 2, y: spec.height - 2 };
      this.wraiths.push({
        px: tile.x * TILE + TILE / 2,
        py: tile.y * TILE + TILE / 2,
        path: [],
        repathAt: 0,
        stun: 0,
        phase: rng.range(0, Math.PI * 2),
        warnedAt: 0,
      });
    }
  }

  playerTile() {
    return { x: Math.floor(this.player.px / TILE), y: Math.floor(this.player.py / TILE) };
  }

  lightRadius() {
    const base = 120 + (this.oil / 100) * 190;
    return base + this.flare * 340;
  }

  exploredFraction() {
    // Share of the current depth's map that the lantern has charted.
    let charted = 0;
    for (const row of this.explored) for (const seen of row) if (seen) charted++;
    const total = Math.max(1, this.grid.length * this.grid[0].length);
    return Math.min(1, charted / total);
  }

  score() {
    if (this.state === 'title') return 0;
    const emberPoints = this.embers * 120;
    const chartPoints = Math.round(this.exploredFraction() * 600);
    const depthPoints = (this.depth - 1) * 500 + (this.state === 'won' ? 1500 : 0);
    const timePenalty = Math.floor(this.elapsed) * 2;
    const heartBonus = this.state === 'won' ? this.hearts * 250 : 0;
    return Math.max(0, emberPoints + chartPoints + depthPoints + heartBonus - timePenalty);
  }

  say(message, seconds = 2.6) {
    this.message = message;
    this.messageUntil = performance.now() / 1000 + seconds;
  }

  chartAround(radiusTiles) {
    const tile = this.playerTile();
    const r = Math.ceil(radiusTiles);
    for (let y = tile.y - r; y <= tile.y + r; y++) {
      for (let x = tile.x - r; x <= tile.x + r; x++) {
        if (y < 0 || x < 0 || y >= this.grid.length || x >= this.grid[0].length) continue;
        if (Math.hypot(x - tile.x, y - tile.y) <= radiusTiles) this.explored[y][x] = true;
      }
    }
  }

  startRun() {
    this.resetRun();
    this.loadDepth(1);
    this.state = 'descending';
    this.stateUntil = performance.now() / 1000 + 1.6;
    this.sound.wake();
    this.sound.descend();
  }

  finishDepth() {
    if (this.depth >= 3) {
      this.state = 'won';
      this.sound.fanfare();
      this.burst(this.player.px, this.player.py, '#7dffb0', 42);
      return;
    }
    this.oil = Math.min(100, this.oil + 35);
    this.loadDepth(this.depth + 1);
    this.state = 'descending';
    this.stateUntil = performance.now() / 1000 + 1.8;
    this.sound.descend();
    this.say(`Depth ${this.depth} — oil topped up`, 3);
  }

  lose(reason) {
    this.state = 'lost';
    this.lostReason = reason;
    this.sound.gameOver();
  }

  burst(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 110;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.55 + Math.random() * 0.5,
        maxLife: 1,
        size: 1.6 + Math.random() * 2.6,
        color,
      });
    }
  }

  collides(px, py) {
    const radius = 11;
    const corners = [
      [px - radius, py - radius], [px + radius, py - radius],
      [px - radius, py + radius], [px + radius, py + radius],
    ];
    return corners.some(([cx, cy]) => !isFloor(this.grid, Math.floor(cx / TILE), Math.floor(cy / TILE)));
  }

  movePlayer(dt) {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) dx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) dy -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) dy += 1;
    if (dx || dy) this.route = [];
    if (!dx && !dy && this.route.length) {
      const target = this.route[0];
      const tx = target.x * TILE + TILE / 2;
      const ty = target.y * TILE + TILE / 2;
      const ox = tx - this.player.px;
      const oy = ty - this.player.py;
      if (Math.hypot(ox, oy) < 4) this.route.shift();
      else {
        dx = Math.abs(ox) > 3 ? Math.sign(ox) : 0;
        dy = Math.abs(oy) > 3 ? Math.sign(oy) : 0;
        if (dx && dy) {
          if (Math.abs(ox) > Math.abs(oy)) dy = 0;
          else dx = 0;
        }
      }
    }
    const sprinting = this.keys.has('shift');
    const speed = sprinting ? 218 : 148;
    this.player.moving = Boolean(dx || dy);
    if (!this.player.moving) return;
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    this.player.facing = { x: dx, y: dy };
    const stepX = dx * speed * dt;
    const stepY = dy * speed * dt;
    const beforeX = this.player.px;
    const beforeY = this.player.py;
    if (!this.collides(this.player.px + stepX, this.player.py)) this.player.px += stepX;
    if (!this.collides(this.player.px, this.player.py + stepY)) this.player.py += stepY;
    if (this.player.px === beforeX && this.player.py === beforeY && !this.route.length) {
      const now = performance.now() / 1000;
      if (now - (this.lastBumpAt || 0) > 0.35) {
        this.lastBumpAt = now;
        this.sound.bump();
      }
    }
    const tile = this.playerTile();
    if (tile.x !== this.player.lastTile.x || tile.y !== this.player.lastTile.y) {
      this.steps++;
      this.player.lastTile = tile;
      this.chartAround(3.2);
    }
    const now = performance.now() / 1000;
    if (now >= this.player.stepSoundAt) {
      this.player.stepSoundAt = now + (sprinting ? 0.21 : 0.3);
      this.sound.step(sprinting);
    }
  }

  updateWraiths(dt, now) {
    const tile = this.playerTile();
    for (const wraith of this.wraiths) {
      if (wraith.stun > 0) {
        wraith.stun -= dt;
        continue;
      }
      const wraithTile = { x: Math.floor(wraith.px / TILE), y: Math.floor(wraith.py / TILE) };
      const corridorDistance = Math.abs(wraithTile.x - tile.x) + Math.abs(wraithTile.y - tile.y);
      // Wraiths smell a bright lantern: they hunt when close, and hunt from
      // farther away while your oil (and light) runs high.
      const huntRange = 7 + Math.round((this.oil / 100) * 5);
      if (now >= wraith.repathAt) {
        wraith.repathAt = now + 0.45;
        if (corridorDistance <= huntRange) {
          const path = findPath(this.grid, wraithTile, tile);
          wraith.path = path ? path.slice(1) : [];
          if (corridorDistance <= 6 && now - wraith.warnedAt > 4) {
            wraith.warnedAt = now;
            this.sound.wraithNear();
          }
        } else if (!wraith.path.length) {
          const options = floorTiles(this.grid).filter(
            (t) => Math.abs(t.x - wraithTile.x) + Math.abs(t.y - wraithTile.y) === 6,
          );
          const goal = options.length ? this.rng.pick(options) : wraithTile;
          const path = findPath(this.grid, wraithTile, goal);
          wraith.path = path ? path.slice(1) : [];
        }
      }
      const speed = 62 + this.depth * 14 + (this.oil < 25 ? 16 : 0);
      let budget = speed * dt;
      while (budget > 0 && wraith.path.length) {
        const target = wraith.path[0];
        const tx = target.x * TILE + TILE / 2;
        const ty = target.y * TILE + TILE / 2;
        const ox = tx - wraith.px;
        const oy = ty - wraith.py;
        const distance = Math.hypot(ox, oy);
        if (distance <= budget) {
          wraith.px = tx;
          wraith.py = ty;
          wraith.path.shift();
          budget -= distance;
        } else {
          wraith.px += (ox / distance) * budget;
          wraith.py += (oy / distance) * budget;
          budget = 0;
        }
      }
      const touch = Math.hypot(wraith.px - this.player.px, wraith.py - this.player.py);
      if (touch < 24 && this.player.invulnerable <= 0) this.hurtByWraith(wraith);
    }
  }

  hurtByWraith(wraith) {
    this.hearts--;
    this.player.invulnerable = 1.6;
    this.route = [];
    this.sound.hurt();
    this.burst(this.player.px, this.player.py, '#ff8fa0', 22);
    // Knocked back along the corridor, away from the wraith.
    const angle = Math.atan2(this.player.py - wraith.py, this.player.px - wraith.px);
    for (let push = 34; push > 0; push -= 6) {
      const nx = this.player.px + Math.cos(angle) * push;
      const ny = this.player.py + Math.sin(angle) * push;
      if (!this.collides(nx, ny)) {
        this.player.px = nx;
        this.player.py = ny;
        break;
      }
    }
    wraith.stun = 1.1;
    if (this.hearts <= 0) this.lose('The wraiths took the last of your warmth.');
    else this.say(`A wraith claws you — ${this.hearts} ${this.hearts === 1 ? 'heart' : 'hearts'} left`);
  }

  collectPickups() {
    const tile = this.playerTile();
    for (const pickup of this.pickups) {
      if (pickup.taken || pickup.x !== tile.x || pickup.y !== tile.y) continue;
      pickup.taken = true;
      const cx = pickup.x * TILE + TILE / 2;
      const cy = pickup.y * TILE + TILE / 2;
      if (pickup.kind === 'ember') {
        this.embers++;
        this.oil = Math.min(100, this.oil + 3);
        this.sound.ember();
        this.burst(cx, cy, '#ffb042', 14);
      } else if (pickup.kind === 'oil') {
        this.oil = Math.min(100, this.oil + 38);
        this.sound.oil();
        this.burst(cx, cy, '#9fd8ef', 14);
        this.say('Oil flask — the lantern brightens');
      } else if (pickup.kind === 'heart') {
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        this.sound.key();
        this.burst(cx, cy, '#ff5d73', 16);
        this.say('Warmth restored');
      } else if (pickup.kind === 'key') {
        this.hasKey = true;
        this.sound.key();
        this.burst(cx, cy, '#ffd76e', 26);
        this.say('Brass key held — the exit gate can open', 3.4);
      }
    }
    if (tile.x === this.exit.x && tile.y === this.exit.y) {
      if (this.hasKey) {
        this.sound.unlock();
        this.finishDepth();
      } else if (performance.now() / 1000 - (this.lastLockedAt || 0) > 2) {
        this.lastLockedAt = performance.now() / 1000;
        this.sound.bump();
        this.say('Locked. The brass key is still out there.');
      }
    }
  }

  flareNow() {
    if (this.state !== 'playing' || this.flareCooldown > 0) return;
    if (this.oil < 12) {
      this.say('Not enough oil to flare');
      return;
    }
    this.oil -= 12;
    this.flare = 1;
    this.flareCooldown = 1.2;
    this.chartAround(7.5);
    for (const wraith of this.wraiths) {
      const distance = Math.hypot(wraith.px - this.player.px, wraith.py - this.player.py);
      if (distance < TILE * 7) wraith.stun = Math.max(wraith.stun, 2.6);
    }
    this.sound.flare();
    this.burst(this.player.px, this.player.py, '#ffe9a8', 30);
    this.say('Flare — wraiths recoil, map charted');
  }

  updateCamera(snap = 0) {
    const mazePixelW = this.grid[0].length * TILE;
    const mazePixelH = this.grid.length * TILE;
    const targetX = Math.max(0, Math.min(mazePixelW - VIEW.mazeWidth, this.player.px - VIEW.mazeWidth / 2));
    const targetY = Math.max(0, Math.min(mazePixelH - VIEW.height, this.player.py - VIEW.height / 2));
    if (snap) {
      this.camera.x = targetX;
      this.camera.y = targetY;
    } else {
      this.camera.x += (targetX - this.camera.x) * 0.16;
      this.camera.y += (targetY - this.camera.y) * 0.16;
    }
  }

  update(dt, now) {
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 130 * dt;
      particle.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.flare > 0) this.flare = Math.max(0, this.flare - dt * 1.4);
    if (this.state === 'descending' && now >= this.stateUntil) this.state = 'playing';
    if (this.state !== 'playing') return;
    this.elapsed += dt;
    // Oil burns with time, faster while sprinting: dithering and detours
    // both cost light, which is the maze's real clock.
    const burn = this.keys.has('shift') && this.player.moving ? 1.05 : 0.62;
    this.oil -= burn * dt;
    if (this.oil <= 0) {
      this.oil = 0;
      this.lose('The lantern guttered out, and the dark closed in.');
      return;
    }
    if (this.player.invulnerable > 0) this.player.invulnerable -= dt;
    if (this.flareCooldown > 0) this.flareCooldown -= dt;
    this.movePlayer(dt);
    this.updateWraiths(dt, now);
    if (this.state === 'playing') this.collectPickups();
    this.updateCamera();
  }

  clickMaze(clientX, clientY, rect) {
    const scaleX = VIEW.width / rect.width;
    const scaleY = VIEW.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    if (this.state === 'title' || this.state === 'won' || this.state === 'lost') {
      this.startRun();
      return;
    }
    if (this.state !== 'playing' || x > VIEW.mazeWidth) return;
    const goal = {
      x: Math.floor((x + this.camera.x) / TILE),
      y: Math.floor((y + this.camera.y) / TILE),
    };
    if (!isFloor(this.grid, goal.x, goal.y)) return;
    const path = findPath(this.grid, this.playerTile(), goal);
    if (path) this.route = path.slice(1);
  }

  // Deterministic scenes for the entry screenshots: real game states, staged
  // through the same code paths a player reaches.
  stageShot(name) {
    if (name === 'start') {
      this.state = 'title';
      // Stand mid-maze so the title floats over real corridors, lantern lit.
      const path = findPath(this.grid, this.playerTile(), this.exit) || [];
      const stop = path[Math.floor(path.length * 0.45)] || this.playerTile();
      for (const step of path.slice(0, Math.floor(path.length * 0.45))) {
        this.player.px = step.x * TILE + TILE / 2;
        this.player.py = step.y * TILE + TILE / 2;
        this.chartAround(2.6);
      }
      this.player.px = stop.x * TILE + TILE / 2;
      this.player.py = stop.y * TILE + TILE / 2;
      this.chartAround(3.8);
      this.updateCamera(1);
      return;
    }
    if (name === 'play') {
      this.state = 'playing';
      this.elapsed = 96;
      this.steps = 148;
      this.embers = 6;
      this.oil = 68;
      // Walk the keeper partway toward the key so the map shows real progress.
      const path = findPath(this.grid, this.playerTile(), this.keyTile) || [];
      const stop = path[Math.floor(path.length * 0.55)] || this.playerTile();
      this.player.px = stop.x * TILE + TILE / 2;
      this.player.py = stop.y * TILE + TILE / 2;
      this.player.lastTile = { ...stop };
      for (const step of path.slice(0, Math.floor(path.length * 0.55))) {
        const keep = { ...this.playerTile() };
        this.player.px = step.x * TILE + TILE / 2;
        this.player.py = step.y * TILE + TILE / 2;
        this.chartAround(3.2);
        this.player.px = keep.x * TILE + TILE / 2;
        this.player.py = keep.y * TILE + TILE / 2;
      }
      this.player.px = stop.x * TILE + TILE / 2;
      this.player.py = stop.y * TILE + TILE / 2;
      this.chartAround(4.2);
      // A wraith in frame, mid-hunt, and the route thread toward the key.
      const ahead = path[Math.min(path.length - 1, Math.floor(path.length * 0.55) + 5)];
      if (ahead && this.wraiths[0]) {
        this.wraiths[0].px = ahead.x * TILE + TILE / 2;
        this.wraiths[0].py = ahead.y * TILE + TILE / 2;
      }
      this.route = path.slice(Math.floor(path.length * 0.55) + 1, Math.floor(path.length * 0.55) + 7);
      this.say('Key ahead — wraith in the corridor', 9999);
      this.updateCamera(1);
      return;
    }
    if (name === 'end') {
      this.depth = 3;
      this.loadDepth(3);
      this.state = 'won';
      this.elapsed = 412;
      this.steps = 386;
      this.embers = 31;
      this.hearts = 2;
      this.oil = 44;
      this.hasKey = true;
      // Stand at the open gate with most of the tomb charted.
      this.player.px = this.exit.x * TILE + TILE / 2;
      this.player.py = this.exit.y * TILE + TILE / 2;
      for (let y = 0; y < this.grid.length; y++) {
        for (let x = 0; x < this.grid[0].length; x++) {
          if (Math.hypot(x - this.exit.x, y - this.exit.y) < 13) this.explored[y][x] = true;
        }
      }
      this.burst(this.player.px, this.player.py, '#7dffb0', 36);
      this.updateCamera(1);
    }
  }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = new LanternDepths();
if (shotMode) document.body.classList.add('shot');
window.__lanternDepths = game;

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  game.sound.wake();
  if (key === 'enter' && ['title', 'won', 'lost'].includes(game.state)) game.startRun();
  else if (key === 'p' && game.state === 'playing') game.state = 'paused';
  else if (key === 'p' && game.state === 'paused') game.state = 'playing';
  else if (key === 'r' && game.state !== 'title') game.startRun();
  else if (key === 'm') game.say(game.sound.toggleMute() ? 'Sound off' : 'Sound on');
  else if (key === ' ') game.flareNow();
  game.keys.add(key);
});
window.addEventListener('keyup', (event) => game.keys.delete(event.key.toLowerCase()));
canvas.addEventListener('pointerdown', (event) => {
  game.sound.wake();
  game.clickMaze(event.clientX, event.clientY, canvas.getBoundingClientRect());
});

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shotMode) game.update(dt, nowMs / 1000);
  else {
    // Screenshot scenes hold still except for particles and the lantern.
    for (const particle of game.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 130 * dt;
      particle.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
  }
  drawGame(ctx, game, nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
