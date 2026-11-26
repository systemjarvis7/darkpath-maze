import { PERKS } from '../data/perks';
import type {
  CoinEntity,
  HazardEntity,
  LevelConfig,
  MazeCell,
  MazeData,
  PerkEntity,
  PerkType,
  TeleporterPair,
  Vec2,
} from '../types/game';

/**
 * Mulberry32 deterministic PRNG.
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cellCenter(col: number, row: number, cellSize: number): Vec2 {
  return {
    x: col * cellSize + cellSize / 2,
    y: row * cellSize + cellSize / 2,
  };
}

function keyOf(col: number, row: number): string {
  return `${col},${row}`;
}

export function generateMaze(config: LevelConfig): MazeData {
  const { cols, rows, cellSize, seed, braidRatio } = config;
  const rng = createRng(seed);

  // Initialize grid with all walls closed
  const grid: MazeCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowCells: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      rowCells.push({
        col: c,
        row: r,
        top: true,
        right: true,
        bottom: true,
        left: true,
      });
    }
    grid.push(rowCells);
  }

  // Iterative randomized DFS from (0, 0)
  const visited = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const stack: Array<{ col: number; row: number }> = [{ col: 0, row: 0 }];
  visited[0][0] = true;

  const dirs = [
    { dc: 0, dr: -1, wall: 'top' as const, opp: 'bottom' as const },
    { dc: 1, dr: 0, wall: 'right' as const, opp: 'left' as const },
    { dc: 0, dr: 1, wall: 'bottom' as const, opp: 'top' as const },
    { dc: -1, dr: 0, wall: 'left' as const, opp: 'right' as const },
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const unvisitedNeighbors: Array<{
      nc: number;
      nr: number;
      wall: 'top' | 'right' | 'bottom' | 'left';
      opp: 'top' | 'right' | 'bottom' | 'left';
    }> = [];

    for (const d of dirs) {
      const nc = curr.col + d.dc;
      const nr = curr.row + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !visited[nr][nc]) {
        unvisitedNeighbors.push({ nc, nr, wall: d.wall, opp: d.opp });
      }
    }

    if (unvisitedNeighbors.length === 0) {
      stack.pop();
    } else {
      const pick = unvisitedNeighbors[Math.floor(rng() * unvisitedNeighbors.length)];
      grid[curr.row][curr.col][pick.wall] = false;
      grid[pick.nr][pick.nc][pick.opp] = false;
      visited[pick.nr][pick.nc] = true;
      stack.push({ col: pick.nc, row: pick.nr });
    }
  }

  // Add loops (braiding) to create alternate routes as difficulty scales
  if (braidRatio > 0) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        const wallCount =
          (cell.top ? 1 : 0) +
          (cell.right ? 1 : 0) +
          (cell.bottom ? 1 : 0) +
          (cell.left ? 1 : 0);

        // Prefer opening some dead ends (wallCount === 3)
        if (wallCount === 3 && rng() < braidRatio) {
          const candidates = dirs.filter((d) => {
            const nc = c + d.dc;
            const nr = r + d.dr;
            return nc >= 0 && nc < cols && nr >= 0 && nr < rows && cell[d.wall];
          });
          if (candidates.length > 0) {
            const chosen = candidates[Math.floor(rng() * candidates.length)];
            cell[chosen.wall] = false;
            grid[r + chosen.dr][c + chosen.dc][chosen.opp] = false;
          }
        }
      }
    }
  }

  // Pick deterministic start cell (corner or near-corner)
  const startCorners = [
    { col: 0, row: 0 },
    { col: cols - 1, row: 0 },
    { col: 0, row: rows - 1 },
    { col: cols - 1, row: rows - 1 },
  ];
  const startCell = startCorners[config.level % 4];

  // BFS from startCell to compute distances & guarantee reachability
  const dist = Array.from({ length: rows }, () => Array<number>(cols).fill(-1));
  const queue: Array<{ col: number; row: number }> = [startCell];
  dist[startCell.row][startCell.col] = 0;
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const curCell = grid[cur.row][cur.col];
    const curDist = dist[cur.row][cur.col];

    for (const d of dirs) {
      if (curCell[d.wall]) continue;
      const nc = cur.col + d.dc;
      const nr = cur.row + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && dist[nr][nc] === -1) {
        dist[nr][nc] = curDist + 1;
        queue.push({ col: nc, row: nr });
      }
    }
  }

  // Find farthest cells for exit placement
  let maxDist = 0;
  const allReachable: Array<{ col: number; row: number; d: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (dist[r][c] >= 0) {
        allReachable.push({ col: c, row: r, d: dist[r][c] });
        if (dist[r][c] > maxDist) maxDist = dist[r][c];
      }
    }
  }

  const farCandidates = allReachable.filter((item) => item.d >= Math.floor(maxDist * 0.85));
  const exitPick =
    farCandidates[Math.floor(rng() * farCandidates.length)] ??
    allReachable[allReachable.length - 1];
  const exitCell = { col: exitPick.col, row: exitPick.row };

  const startPos = cellCenter(startCell.col, startCell.row, cellSize);
  const exitPos = cellCenter(exitCell.col, exitCell.row, cellSize);

  // Helper to check safe distance from start/exit
  const manhattan = (a: { col: number; row: number }, b: { col: number; row: number }) =>
    Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

  const occupied = new Set<string>([
    keyOf(startCell.col, startCell.row),
    keyOf(exitCell.col, exitCell.row),
  ]);

  // Identify dead-end cells for hidden coins
  const deadEnds: Array<{ col: number; row: number }> = [];
  const openCells: Array<{ col: number; row: number }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (dist[r][c] < 0) continue;
      const k = keyOf(c, r);
      if (occupied.has(k)) continue;
      const cell = grid[r][c];
      const wallCount =
        (cell.top ? 1 : 0) +
        (cell.right ? 1 : 0) +
        (cell.bottom ? 1 : 0) +
        (cell.left ? 1 : 0);
      if (wallCount === 3) {
        deadEnds.push({ col: c, row: r });
      }
      openCells.push({ col: c, row: r });
    }
  }

  // Shuffle helper
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const shuffledDeadEnds = shuffle(deadEnds);
  const shuffledOpen = shuffle(openCells);

  // Place Coins (hidden in dead ends first, then regular across maze)
  const coins: CoinEntity[] = [];
  let hiddenPlaced = 0;
  for (const de of shuffledDeadEnds) {
    if (hiddenPlaced >= config.hiddenCoinCount) break;
    const k = keyOf(de.col, de.row);
    if (occupied.has(k)) continue;
    occupied.add(k);
    const pos = cellCenter(de.col, de.row, cellSize);
    coins.push({
      id: `coin-h-${de.col}-${de.row}`,
      x: pos.x,
      y: pos.y,
      baseX: pos.x,
      baseY: pos.y,
      value: 3,
      hidden: true,
      collected: false,
      moving: config.hazards.movingCoins && rng() < 0.5,
      movePhase: rng() * Math.PI * 2,
      moveRadius: 10,
      pulseOffset: rng() * Math.PI * 2,
    });
    hiddenPlaced++;
  }

  let regularPlaced = 0;
  for (const cellPos of shuffledOpen) {
    if (regularPlaced >= config.coinCount) break;
    const k = keyOf(cellPos.col, cellPos.row);
    if (occupied.has(k)) continue;
    occupied.add(k);
    const pos = cellCenter(cellPos.col, cellPos.row, cellSize);
    coins.push({
      id: `coin-${cellPos.col}-${cellPos.row}`,
      x: pos.x,
      y: pos.y,
      baseX: pos.x,
      baseY: pos.y,
      value: 1,
      hidden: false,
      collected: false,
      moving: config.hazards.movingCoins && rng() < 0.65,
      movePhase: rng() * Math.PI * 2,
      moveRadius: 11,
      pulseOffset: rng() * Math.PI * 2,
    });
    regularPlaced++;
  }

  // Place Perks using weighted rarity
  const pickWeightedPerk = (): PerkType => {
    const pool = config.allowedPerks;
    const totalWeight = pool.reduce((sum, p) => sum + PERKS[p].rarityWeight, 0);
    let r = rng() * totalWeight;
    for (const p of pool) {
      r -= PERKS[p].rarityWeight;
      if (r <= 0) return p;
    }
    return pool[0];
  };

  const perks: PerkEntity[] = [];
  for (const cellPos of shuffledOpen) {
    if (perks.length >= config.perkCount) break;
    const k = keyOf(cellPos.col, cellPos.row);
    if (occupied.has(k)) continue;
    if (manhattan(cellPos, startCell) < 2) continue;
    occupied.add(k);
    const pos = cellCenter(cellPos.col, cellPos.row, cellSize);
    perks.push({
      id: `perk-${cellPos.col}-${cellPos.row}`,
      type: pickWeightedPerk(),
      x: pos.x,
      y: pos.y,
      collected: false,
      pulseOffset: rng() * Math.PI * 2,
    });
  }

  // Helper to get walkable neighbor cells for patrol paths
  const getOpenNeighbors = (c: number, r: number) => {
    const res: Array<{ col: number; row: number }> = [];
    const cell = grid[r][c];
    if (!cell.top && r > 0) res.push({ col: c, row: r - 1 });
    if (!cell.right && c < cols - 1) res.push({ col: c + 1, row: r });
    if (!cell.bottom && r < rows - 1) res.push({ col: c, row: r + 1 });
    if (!cell.left && c > 0) res.push({ col: c - 1, row: r });
    return res;
  };

  const hazardSafe = (c: { col: number; row: number }) =>
    manhattan(c, startCell) >= 3 && manhattan(c, exitCell) >= 2;

  const hazards: HazardEntity[] = [];
  const hazardCells = shuffledOpen.filter(hazardSafe);
  let hIdx = 0;

  // 1. Moving Orbs
  for (let i = 0; i < config.hazards.movingOrbs && hIdx < hazardCells.length; i++, hIdx++) {
    const c0 = hazardCells[hIdx];
    const neighbors = getOpenNeighbors(c0.col, c0.row);
    if (neighbors.length === 0) continue;
    const c1 = neighbors[Math.floor(rng() * neighbors.length)];
    const neighbors2 = getOpenNeighbors(c1.col, c1.row).filter(
      (n) => n.col !== c0.col || n.row !== c0.row,
    );
    const waypoints: Vec2[] = [
      cellCenter(c0.col, c0.row, cellSize),
      cellCenter(c1.col, c1.row, cellSize),
    ];
    if (neighbors2.length > 0) {
      const c2 = neighbors2[0];
      waypoints.push(cellCenter(c2.col, c2.row, cellSize));
    }
    hazards.push({
      id: `orb-${i}`,
      type: 'MOVING_ORB',
      x: waypoints[0].x,
      y: waypoints[0].y,
      vx: 0,
      vy: 0,
      radius: 10,
      waypoints,
      waypointIndex: 1,
      speed: 62 + config.chapter * 5,
    });
  }

  // 2. Shadow Creatures
  for (let i = 0; i < config.hazards.shadowCreatures && hIdx < hazardCells.length; i++, hIdx++) {
    const c0 = hazardCells[hIdx];
    const neighbors = getOpenNeighbors(c0.col, c0.row);
    const c1 = neighbors[0] ?? c0;
    const p0 = cellCenter(c0.col, c0.row, cellSize);
    const p1 = cellCenter(c1.col, c1.row, cellSize);
    hazards.push({
      id: `shadow-${i}`,
      type: 'SHADOW_CREATURE',
      x: p0.x,
      y: p0.y,
      vx: 0,
      vy: 0,
      radius: 12,
      waypoints: [p0, p1],
      waypointIndex: 1,
      speed: 55 + config.chapter * 4,
    });
  }

  // 3. Energy Drains
  for (let i = 0; i < config.hazards.energyDrains && hIdx < hazardCells.length; i++, hIdx++) {
    const c0 = hazardCells[hIdx];
    const pos = cellCenter(c0.col, c0.row, cellSize);
    hazards.push({
      id: `drain-${i}`,
      type: 'ENERGY_DRAIN',
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: 75,
      strength: 0.48,
      phase: rng() * Math.PI * 2,
    });
  }

  // 4. Magnet Fields
  for (let i = 0; i < config.hazards.magnetFields && hIdx < hazardCells.length; i++, hIdx++) {
    const c0 = hazardCells[hIdx];
    const pos = cellCenter(c0.col, c0.row, cellSize);
    hazards.push({
      id: `magnet-${i}`,
      type: 'MAGNET_FIELD',
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: 85,
      strength: 85,
      phase: rng() * Math.PI * 2,
    });
  }

  // 5. Timed Laser Barriers
  for (let i = 0; i < config.hazards.laserBarriers && hIdx < hazardCells.length; i++, hIdx++) {
    const c0 = hazardCells[hIdx];
    const pos = cellCenter(c0.col, c0.row, cellSize);
    const cell = grid[c0.row][c0.col];
    const orientation: 'horizontal' | 'vertical' =
      cell.left && cell.right ? 'horizontal' : 'vertical';
    hazards.push({
      id: `laser-${i}`,
      type: 'LASER_BARRIER',
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: cellSize * 0.42,
      col: c0.col,
      row: c0.row,
      orientation,
      period: 4.0,
      phase: (i * 1.1) % 4.0,
      active: false,
      warning: false,
    });
  }

  // 6. Phantom Walls (cycling walls on internal passages)
  if (config.hazards.phantomWalls > 0) {
    let placedPhantom = 0;
    for (const c0 of hazardCells) {
      if (placedPhantom >= config.hazards.phantomWalls) break;
      const cell = grid[c0.row][c0.col];
      if (!cell.right && c0.col < cols - 1) {
        const pos = cellCenter(c0.col, c0.row, cellSize);
        hazards.push({
          id: `phantom-${placedPhantom}`,
          type: 'PHANTOM_WALL',
          x: pos.x + cellSize / 2,
          y: pos.y,
          vx: 0,
          vy: 0,
          radius: cellSize / 2,
          col: c0.col,
          row: c0.row,
          dir: 'right',
          period: 4.6,
          phase: (placedPhantom * 1.3) % 4.6,
          active: false,
          warning: false,
        });
        placedPhantom++;
      }
    }
  }

  // 7. Quantum Teleporters
  const teleporters: TeleporterPair[] = [];
  const tpColors = ['#2dd4bf', '#e879f9', '#38bdf8'];
  for (let i = 0; i < config.hazards.teleporters && hIdx + 1 < hazardCells.length; i++) {
    const cA = hazardCells[hIdx++];
    // Pick a distant cell for B
    let cB = hazardCells[hazardCells.length - 1 - i] ?? hazardCells[hIdx++];
    if (cA.col === cB.col && cA.row === cB.row && hIdx < hazardCells.length) {
      cB = hazardCells[hIdx++];
    }
    teleporters.push({
      id: `tp-${i}`,
      a: cellCenter(cA.col, cA.row, cellSize),
      b: cellCenter(cB.col, cB.row, cellSize),
      color: tpColors[i % tpColors.length],
      cooldown: 0,
    });
  }

  return {
    config,
    grid,
    startCell,
    exitCell,
    startPos,
    exitPos,
    coins,
    perks,
    hazards,
    teleporters,
    totalWalkableCells: allReachable.length,
  };
}
