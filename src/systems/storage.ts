import { getDefaultLevelSeed } from '../data/chapters';
import type {
  ActiveRunState,
  LevelCompletionResult,
  LevelStats,
  SaveData,
  Settings,
  UpgradeId,
} from '../types/game';

const STORAGE_KEY = 'darkpath_save_v1';
const INTRO_SEEN_KEY = 'darkpath_intro_seen_v1';
const SAVE_VERSION = 1;

export function hasSeenIntro(): boolean {
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, 'true');
  } catch {
    // Ignore storage errors gracefully
  }
}

export function hasExistingSave(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return false;
    return Boolean(
      parsed.hasStarted ||
        (parsed.highestUnlockedLevel && parsed.highestUnlockedLevel > 1) ||
        (parsed.totalCoins && parsed.totalCoins > 0) ||
        (parsed.levelStats && Object.keys(parsed.levelStats).length > 0),
    );
  } catch {
    return false;
  }
}

export function createDefaultSettings(): Settings {
  return {
    musicVolume: 0.45,
    sfxVolume: 0.7,
    vibration: true,
    quality: 'high',
    controlSensitivity: 1.0,
    reducedMotion: false,
  };
}

export function createDefaultSaveData(): SaveData {
  const levelSeeds: Record<number, number> = {};
  for (let i = 1; i <= 100; i++) {
    levelSeeds[i] = getDefaultLevelSeed(i);
  }
  return {
    version: SAVE_VERSION,
    hasStarted: false,
    highestUnlockedLevel: 1,
    currentLevel: 1,
    totalCoins: 0,
    upgrades: {
      flashlight: 0,
      speed: 0,
      magnet: 0,
      perkDuration: 0,
    },
    settings: createDefaultSettings(),
    levelStats: {},
    levelSeeds,
    activeRun: null,
  };
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSaveData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    return {
      ...defaults,
      ...parsed,
      version: SAVE_VERSION,
      upgrades: {
        ...defaults.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      levelStats: parsed.levelStats ?? {},
      levelSeeds: {
        ...defaults.levelSeeds,
        ...(parsed.levelSeeds ?? {}),
      },
      activeRun: parsed.activeRun ?? null,
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function resetProgressKeepSettings(current: SaveData): SaveData {
  const fresh = createDefaultSaveData();
  fresh.settings = { ...current.settings };
  fresh.hasStarted = true;
  persistSaveData(fresh);
  return fresh;
}

export function getOverallCompletionPercent(save: SaveData): number {
  let completedCount = 0;
  for (let i = 1; i <= 100; i++) {
    if (save.levelStats[i]?.completed) completedCount++;
  }
  return Math.round((completedCount / 100) * 100);
}

export function getCompletedLevelCount(save: SaveData): number {
  let count = 0;
  for (let i = 1; i <= 100; i++) {
    if (save.levelStats[i]?.completed) count++;
  }
  return count;
}

export function getLevelSeed(save: SaveData, level: number): number {
  return save.levelSeeds[level] ?? getDefaultLevelSeed(level);
}

export function saveActiveRun(save: SaveData, run: ActiveRunState | null): SaveData {
  const next: SaveData = {
    ...save,
    hasStarted: true,
    currentLevel: run ? run.level : save.currentLevel,
    activeRun: run,
  };
  persistSaveData(next);
  return next;
}

export function applyLevelCompletion(
  save: SaveData,
  params: {
    level: number;
    timeSeconds: number;
    parTimeSeconds: number;
    explorationPercent: number;
    coinsCollectedValue: number;
    clearRewardCoins: number;
  },
): { nextSave: SaveData; result: LevelCompletionResult } {
  const {
    level,
    timeSeconds,
    parTimeSeconds,
    explorationPercent,
    coinsCollectedValue,
    clearRewardCoins,
  } = params;

  const prevStats: LevelStats = save.levelStats[level] ?? {
    completed: false,
    bestStars: 0,
    bestTimeSeconds: null,
    bestExploration: 0,
    coinsRewardClaimed: false,
    clearRewardClaimed: false,
  };

  // Star rating: 1 star for clearing, +1 for exploration >= 70%, +1 for time <= parTime
  let stars = 1;
  if (explorationPercent >= 70) stars++;
  if (timeSeconds <= parTimeSeconds) stars++;

  const isReplay = prevStats.clearRewardClaimed;
  const newCoinsEarned = isReplay ? 0 : coinsCollectedValue;
  const clearBonusEarned = isReplay ? 0 : clearRewardCoins;
  const explorationBonusEarned =
    isReplay ? 0 : explorationPercent >= 85 ? Math.round(clearRewardCoins * 0.35) : 0;

  const totalCoinsAwarded = newCoinsEarned + clearBonusEarned + explorationBonusEarned;

  const updatedStats: LevelStats = {
    completed: true,
    bestStars: Math.max(prevStats.bestStars, stars),
    bestTimeSeconds:
      prevStats.bestTimeSeconds === null
        ? timeSeconds
        : Math.min(prevStats.bestTimeSeconds, timeSeconds),
    bestExploration: Math.max(prevStats.bestExploration, explorationPercent),
    coinsRewardClaimed: true,
    clearRewardClaimed: true,
  };

  const nextUnlocked =
    level >= save.highestUnlockedLevel && level < 100
      ? level + 1
      : save.highestUnlockedLevel;

  const nextLevel = level < 100 ? level + 1 : 100;

  const nextSave: SaveData = {
    ...save,
    hasStarted: true,
    highestUnlockedLevel: nextUnlocked,
    currentLevel: nextLevel,
    totalCoins: save.totalCoins + totalCoinsAwarded,
    levelStats: {
      ...save.levelStats,
      [level]: updatedStats,
    },
    activeRun: null,
  };

  persistSaveData(nextSave);

  return {
    nextSave,
    result: {
      level,
      timeSeconds,
      explorationPercent,
      coinsCollectedInRun: coinsCollectedValue,
      newCoinsEarned,
      clearBonusEarned,
      explorationBonusEarned,
      totalCoinsAwarded,
      stars,
      isReplay,
      nextLevelUnlocked: nextUnlocked > save.highestUnlockedLevel ? nextUnlocked : null,
    },
  };
}

export function purchaseUpgrade(
  save: SaveData,
  id: UpgradeId,
  cost: number,
): SaveData | null {
  if (save.totalCoins < cost) return null;
  const currentTier = save.upgrades[id];
  if (currentTier >= 4) return null;

  const nextSave: SaveData = {
    ...save,
    totalCoins: save.totalCoins - cost,
    upgrades: {
      ...save.upgrades,
      [id]: currentTier + 1,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}
