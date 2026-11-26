import type { HazardEntity, MazeData, Vec2 } from '../types/game';

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function resolveCircleSegment(
  cx: number,
  cy: number,
  radius: number,
  seg: Segment,
): Vec2 {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0.0001) {
    t = ((cx - seg.x1) * dx + (cy - seg.y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const closestX = seg.x1 + t * dx;
  const closestY = seg.y1 + t * dy;
  const distX = cx - closestX;
  const distY = cy - closestY;
  const distSq = distX * distX + distY * distY;

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const push = radius - dist;
      return {
        x: cx + (distX / dist) * push,
        y: cy + (distY / dist) * push,
      };
    } else {
      // Center is exactly on segment; nudge slightly
      return { x: cx + radius * 0.1, y: cy + radius * 0.1 };
    }
  }
  return { x: cx, y: cy };
}

/**
 * Resolves smooth circle-vs-maze-wall collisions (including active phantom walls)
 * so the player slides cleanly along walls and corners without snagging.
 */
export function resolveMazeCollision(
  x: number,
  y: number,
  playerRadius: number,
  maze: MazeData,
  hazards: HazardEntity[],
): Vec2 {
  const { cols, rows, cellSize } = maze.config;
  const wallHalf = 3.5;
  const effectiveRadius = playerRadius + wallHalf;

  const col = Math.max(0, Math.min(cols - 1, Math.floor(x / cellSize)));
  const row = Math.max(0, Math.min(rows - 1, Math.floor(y / cellSize)));

  const segments: Segment[] = [];

  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
      const cell = maze.grid[r][c];
      const x0 = c * cellSize;
      const y0 = r * cellSize;
      const x1 = x0 + cellSize;
      const y1 = y0 + cellSize;

      if (cell.top) segments.push({ x1: x0, y1: y0, x2: x1, y2: y0 });
      if (cell.bottom) segments.push({ x1: x0, y1: y1, x2: x1, y2: y1 });
      if (cell.left) segments.push({ x1: x0, y1: y0, x2: x0, y2: y1 });
      if (cell.right) segments.push({ x1: x1, y1: y0, x2: x1, y2: y1 });
    }
  }

  // Add active phantom walls
  for (const h of hazards) {
    if (h.type === 'PHANTOM_WALL' && h.active && h.col !== undefined && h.row !== undefined) {
      const x0 = h.col * cellSize;
      const y0 = h.row * cellSize;
      const x1 = x0 + cellSize;
      const y1 = y0 + cellSize;
      segments.push({ x1: x1, y1: y0, x2: x1, y2: y1 });
    }
  }

  let px = x;
  let py = y;
  // Two solver iterations prevent corner jitter
  for (let iter = 0; iter < 2; iter++) {
    for (const seg of segments) {
      const next = resolveCircleSegment(px, py, effectiveRadius, seg);
      px = next.x;
      py = next.y;
    }
  }

  // Clamp strictly inside maze outer bounds
  const minBound = effectiveRadius;
  const maxX = cols * cellSize - effectiveRadius;
  const maxY = rows * cellSize - effectiveRadius;
  px = Math.max(minBound, Math.min(maxX, px));
  py = Math.max(minBound, Math.min(maxY, py));

  return { x: px, y: py };
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
