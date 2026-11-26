export type ScreenState =
  | 'menu'
  | 'playing'
  | 'levelSelect'
  | 'upgrades'
  | 'howToPlay'
  | 'settings';

export type QualityLevel = 'low' | 'medium' | 'high';

export type UpgradeId = 'flashlight' | 'speed' | 'magnet' | 'perkDuration';

export type PerkType =
  | 'FLASH_BURST'
  | 'ENERGY_BOOST'
  | 'SCANNER'
  | 'GHOST_LIGHT'
  | 'COIN_MAGNET'
  | 'SHIELD'
  | 'TIME_FREEZE';

export type HazardType =
  | 'MOVING_ORB'
  | 'ENERGY_DRAIN'
  | 'PHANTOM_WALL'
  | 'MAGNET_FIELD'
  | 'SHADOW_CREATURE'
  | 'LASER_BARRIER'
  | 'QUANTUM_SHIFT';

export interface ChapterInfo {
  id: number; // 1..10
  name: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
  accentColor: string;
  wallColor: string;
  mechanicsSummary: string;
}

export interface LevelConfig {
  level: number; // 1..100
  chapter: number; // 1..10
  seed: number;
  cols: number;
  rows: number;
  cellSize: number;
  braidRatio: number; // 0..0.45 extra loops
  coinCount: number;
  hiddenCoinCount: number;
  perkCount: number;
  allowedPerks: PerkType[];
  hazards: {
    movingOrbs: number;
    energyDrains: number;
    phantomWalls: number;
    magnetFields: number;
    shadowCreatures: number;
    laserBarriers: number;
    teleporters: number;
    quantumShifts: number;
    movingCoins: boolean;
  };
  parTimeSeconds: number;
  clearRewardCoins: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface MazeCell {
  col: number;
  row: number;
  // Wall flags: true = wall exists
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface CoinEntity {
  id: string;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  value: number;
  hidden: boolean;
  collected: boolean;
  moving: boolean;
  movePhase: number;
  moveRadius: number;
  pulseOffset: number;
}

export interface PerkEntity {
  id: string;
  type: PerkType;
  x: number;
  y: number;
  collected: boolean;
  pulseOffset: number;
}

export interface ActivePerk {
  type: PerkType;
  remaining: number; // seconds, or 1 charge for SHIELD
  duration: number;
}

export interface HazardEntity {
  id: string;
  type: HazardType;
  x: number;
  y: number;
  // For moving orbs & shadow creatures
  vx: number;
  vy: number;
  radius: number;
  waypoints?: Vec2[];
  waypointIndex?: number;
  speed?: number;
  // For timed lasers & phantom walls
  col?: number;
  row?: number;
  dir?: 'top' | 'right' | 'bottom' | 'left';
  orientation?: 'horizontal' | 'vertical';
  period?: number;
  phase?: number;
  active?: boolean;
  warning?: boolean;
  // For energy drain & magnet fields
  strength?: number;
}

export interface TeleporterPair {
  id: string;
  a: Vec2;
  b: Vec2;
  color: string;
  cooldown: number;
}

export interface MazeData {
  config: LevelConfig;
  grid: MazeCell[][];
  startCell: { col: number; row: number };
  exitCell: { col: number; row: number };
  startPos: Vec2;
  exitPos: Vec2;
  coins: CoinEntity[];
  perks: PerkEntity[];
  hazards: HazardEntity[];
  teleporters: TeleporterPair[];
  totalWalkableCells: number;
}

export interface LevelStats {
  completed: boolean;
  bestStars: number; // 0..3
  bestTimeSeconds: number | null;
  bestExploration: number; // 0..100
  coinsRewardClaimed: boolean;
  clearRewardClaimed: boolean;
}

export interface Settings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  vibration: boolean;
  quality: QualityLevel;
  controlSensitivity: number; // 0.5..1.8
  reducedMotion: boolean;
}

export interface UpgradeLevels {
  flashlight: number; // 0..4
  speed: number; // 0..4
  magnet: number; // 0..4
  perkDuration: number; // 0..4
}

export interface ActiveRunState {
  level: number;
  playerX: number;
  playerY: number;
  elapsedSeconds: number;
  collectedCoinIds: string[];
  collectedPerkIds: string[];
  exploredIndices: number[];
  hasShield: boolean;
}

export interface SaveData {
  version: number;
  hasStarted: boolean;
  highestUnlockedLevel: number;
  currentLevel: number;
  totalCoins: number;
  upgrades: UpgradeLevels;
  settings: Settings;
  levelStats: Record<number, LevelStats>;
  levelSeeds: Record<number, number>;
  activeRun: ActiveRunState | null;
}

export interface LevelCompletionResult {
  level: number;
  timeSeconds: number;
  explorationPercent: number;
  coinsCollectedInRun: number;
  newCoinsEarned: number;
  clearBonusEarned: number;
  explorationBonusEarned: number;
  totalCoinsAwarded: number;
  stars: number;
  isReplay: boolean;
  nextLevelUnlocked: number | null;
}
