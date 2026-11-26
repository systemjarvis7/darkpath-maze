import type { ChapterInfo, LevelConfig, PerkType } from '../types/game';

export const CHAPTERS: ChapterInfo[] = [
  {
    id: 1,
    name: 'Awakening',
    subtitle: 'Basic maze & flashlight',
    startLevel: 1,
    endLevel: 10,
    accentColor: '#00f0ff',
    wallColor: '#0d2b4e',
    mechanicsSummary: 'Learn navigation, fog of war, coins, and core perks.',
  },
  {
    id: 2,
    name: 'Dark Chambers',
    subtitle: 'Narrow paths & dead ends',
    startLevel: 11,
    endLevel: 20,
    accentColor: '#38bdf8',
    wallColor: '#122952',
    mechanicsSummary: 'Larger winding labyrinths with hidden coin alcoves.',
  },
  {
    id: 3,
    name: 'Lost Signals',
    subtitle: 'Moving obstacles',
    startLevel: 21,
    endLevel: 30,
    accentColor: '#60a5fa',
    wallColor: '#172554',
    mechanicsSummary: 'Patrolling signal orbs sweep through corridors.',
  },
  {
    id: 4,
    name: 'Energy Zone',
    subtitle: 'Light-draining areas',
    startLevel: 31,
    endLevel: 40,
    accentColor: '#818cf8',
    wallColor: '#1e1b4b',
    mechanicsSummary: 'Darkness wells compress your flashlight radius nearby.',
  },
  {
    id: 5,
    name: 'Phantom Maze',
    subtitle: 'Disappearing walls',
    startLevel: 41,
    endLevel: 50,
    accentColor: '#a78bfa',
    wallColor: '#2e1065',
    mechanicsSummary: 'Phase walls cycle between solid barriers and open air.',
  },
  {
    id: 6,
    name: 'Magnetic World',
    subtitle: 'Magnetic fields & moving coins',
    startLevel: 51,
    endLevel: 60,
    accentColor: '#c084fc',
    wallColor: '#3b0764',
    mechanicsSummary: 'Flux fields pull your trajectory; coins drift in orbits.',
  },
  {
    id: 7,
    name: 'Shadow Realm',
    subtitle: 'Darkness creatures & hazards',
    startLevel: 61,
    endLevel: 70,
    accentColor: '#e879f9',
    wallColor: '#4a044e',
    mechanicsSummary: 'Shadow stalkers prowl the halls and react to proximity.',
  },
  {
    id: 8,
    name: 'Laser Grid',
    subtitle: 'Timed laser obstacles',
    startLevel: 71,
    endLevel: 80,
    accentColor: '#f472b6',
    wallColor: '#500724',
    mechanicsSummary: 'Synchronized plasma beams charge and fire on predictable cycles.',
  },
  {
    id: 9,
    name: 'Quantum Maze',
    subtitle: 'Teleporters & shifting corridors',
    startLevel: 81,
    endLevel: 90,
    accentColor: '#2dd4bf',
    wallColor: '#042f2e',
    mechanicsSummary: 'Linked quantum nodes warp you across distant sectors.',
  },
  {
    id: 10,
    name: 'Final Darkness',
    subtitle: 'Combined mechanics',
    startLevel: 91,
    endLevel: 100,
    accentColor: '#fb7185',
    wallColor: '#31102f',
    mechanicsSummary: 'Every hazard and anomaly converges in the deepest core.',
  },
];

export function getChapterForLevel(level: number): ChapterInfo {
  const idx = Math.max(0, Math.min(9, Math.floor((level - 1) / 10)));
  return CHAPTERS[idx];
}

/**
 * Deterministic seed for any level 1..100 so mazes remain identical on replay.
 */
export function getDefaultLevelSeed(level: number): number {
  let h = (level * 0x9e3779b1) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function getLevelConfig(level: number, customSeed?: number): LevelConfig {
  const clamped = Math.max(1, Math.min(100, Math.floor(level)));
  const chapter = Math.floor((clamped - 1) / 10) + 1;
  const sub = (clamped - 1) % 10; // 0..9 within chapter

  // Progressive maze size: starts approachable (7x7) and scales up to 21x21
  const baseSize = 7 + Math.floor((clamped - 1) / 7); // 7..21
  const cols = Math.min(22, baseSize + (sub % 3 === 2 ? 1 : 0));
  const rows = Math.min(22, baseSize + (sub % 2 === 1 ? 1 : 0));
  const cellSize = 64;

  // Braid ratio (loops): Chapter 2 has tighter dead-ends; later chapters add tactical loops
  let braidRatio = 0.12 + chapter * 0.025;
  if (chapter === 2) braidRatio = 0.04; // Narrow paths & dead ends

  const area = cols * rows;
  const coinCount = Math.max(5, Math.min(28, Math.round(area * 0.075) + 2));
  const hiddenCoinCount = Math.max(1, Math.min(6, Math.floor(chapter / 2) + (sub >= 5 ? 1 : 0)));
  const perkCount = Math.max(1, Math.min(5, 1 + Math.floor(area / 75)));

  const allowedPerks: PerkType[] = ['FLASH_BURST', 'ENERGY_BOOST', 'COIN_MAGNET'];
  if (clamped >= 4) allowedPerks.push('SCANNER');
  if (clamped >= 8) allowedPerks.push('GHOST_LIGHT');
  if (clamped >= 21) allowedPerks.push('SHIELD', 'TIME_FREEZE');

  const hazards = {
    movingOrbs:
      chapter === 3
        ? 2 + Math.floor(sub / 2)
        : chapter >= 4 && chapter !== 5
          ? Math.floor((chapter - 1) / 2) + (chapter === 10 ? 3 : 0)
          : 0,
    energyDrains:
      chapter === 4
        ? 2 + Math.floor(sub / 3)
        : chapter >= 7
          ? 1 + Math.floor((chapter - 6) / 2)
          : 0,
    phantomWalls:
      chapter === 5
        ? 4 + sub
        : chapter >= 9
          ? 3 + Math.floor(sub / 2)
          : 0,
    magnetFields:
      chapter === 6
        ? 2 + Math.floor(sub / 2)
        : chapter === 10
          ? 2 + Math.floor(sub / 4)
          : 0,
    shadowCreatures:
      chapter === 7
        ? 2 + Math.floor(sub / 3)
        : chapter >= 8
          ? 1 + (chapter === 10 ? 2 : 0)
          : 0,
    laserBarriers:
      chapter === 8
        ? 3 + Math.floor(sub / 2)
        : chapter >= 9
          ? 2 + Math.floor(sub / 3)
          : 0,
    teleporters:
      chapter === 9
        ? 1 + Math.floor(sub / 4)
        : chapter === 10
          ? 2
          : 0,
    quantumShifts:
      chapter === 9 || chapter === 10 ? 1 + Math.floor(sub / 5) : 0,
    movingCoins: chapter === 6 || chapter === 10,
  };

  const parTimeSeconds = Math.round(18 + area * 0.34 + chapter * 3);
  const clearRewardCoins = 20 + chapter * 8 + sub * 2;

  return {
    level: clamped,
    chapter,
    seed: customSeed ?? getDefaultLevelSeed(clamped),
    cols,
    rows,
    cellSize,
    braidRatio,
    coinCount,
    hiddenCoinCount,
    perkCount,
    allowedPerks,
    hazards,
    parTimeSeconds,
    clearRewardCoins,
  };
}
