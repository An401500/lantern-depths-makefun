// Maze carving and pathfinding for Lantern Depths.
//
// A depth is a grid of wall (1) and floor (0) tiles, odd-sized so corridors
// sit on odd coordinates. We carve with a recursive backtracker, then knock
// out a few extra walls: loops are what make a wrong turn survivable and a
// wraith dodgeable, instead of every mistake ending in a dead end.

export const WALL = 1;
export const FLOOR = 0;

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function carveMaze(width, height, rng, loopChance = 0.09) {
  const grid = Array.from({ length: height }, () => new Array(width).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, wx: cell.x + d.x, wy: cell.y + d.y }))
      .filter((n) => n.x > 0 && n.y > 0 && n.x < width - 1 && n.y < height - 1 && grid[n.y][n.x] === WALL);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const next = rng.pick(options);
    grid[next.wy][next.wx] = FLOOR;
    grid[next.y][next.x] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // Braid in loops: open some walls that join two corridors.
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (grid[y][x] !== WALL) continue;
      const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
      const vertical = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
      if ((horizontal || vertical) && rng.chance(loopChance)) grid[y][x] = FLOOR;
    }
  }
  return grid;
}

export function isFloor(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === FLOOR;
}

export function floorTiles(grid) {
  const tiles = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      if (grid[y][x] === FLOOR) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Breadth-first distances from one tile; -1 where a wall blocks the way.
// Used to place the key and exit far apart, and to steer wraiths.
export function distanceField(grid, start) {
  const height = grid.length;
  const width = grid[0].length;
  const dist = Array.from({ length: height }, () => new Array(width).fill(-1));
  const queue = [start];
  dist[start.y][start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (isFloor(grid, nx, ny) && dist[ny][nx] === -1) {
        dist[ny][nx] = dist[cell.y][cell.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

// Shortest tile path from start to goal (both inclusive), or null.
export function findPath(grid, start, goal) {
  if (!isFloor(grid, goal.x, goal.y)) return null;
  const height = grid.length;
  const width = grid[0].length;
  const cameFrom = Array.from({ length: height }, () => new Array(width).fill(null));
  const queue = [start];
  cameFrom[start.y][start.x] = start;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === goal.x && cell.y === goal.y) break;
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (isFloor(grid, nx, ny) && !cameFrom[ny][nx]) {
        cameFrom[ny][nx] = cell;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  if (!cameFrom[goal.y][goal.x]) return null;
  const path = [];
  let cell = goal;
  while (!(cell.x === start.x && cell.y === start.y)) {
    path.push(cell);
    cell = cameFrom[cell.y][cell.x];
  }
  path.push(start);
  return path.reverse();
}

// The reachable tile farthest (by corridor distance) from `from`, with a
// little randomness among the far band so exits are not always in one corner.
export function farthestTile(grid, from, rng, band = 0.82) {
  const dist = distanceField(grid, from);
  let best = 0;
  for (const row of dist) for (const d of row) if (d > best) best = d;
  const candidates = floorTiles(grid).filter((t) => dist[t.y][t.x] >= best * band);
  return { tile: rng.pick(candidates), distance: best, dist };
}

// Dead ends make natural treasure nooks: floor with exactly one floor neighbour.
export function deadEnds(grid) {
  return floorTiles(grid).filter((t) => {
    let neighbours = 0;
    for (const d of DIRS) if (isFloor(grid, t.x + d.x, t.y + d.y)) neighbours++;
    return neighbours === 1;
  });
}
