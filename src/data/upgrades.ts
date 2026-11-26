import type { UpgradeId, UpgradeLevels } from '../types/game';

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  unit: string;
  values: number[]; // index 0 = base, 1..4 = upgrade tiers
  costs: number[]; // cost to upgrade FROM index i to i+1 (length 4)
  accentColor: string;
}

export const UPGRADES: Record<UpgradeId, UpgradeDefinition> = {
  flashlight: {
    id: 'flashlight',
    name: 'Flashlight Core',
    description: 'Expands your circular illumination radius in the dark.',
    unit: 'u',
    values: [100, 130, 165, 205, 250],
    costs: [90, 220, 440, 780],
    accentColor: '#00f0ff',
  },
  speed: {
    id: 'speed',
    name: 'Thruster Drive',
    description: 'Increases movement speed through maze corridors.',
    unit: 'u/s',
    values: [165, 185, 208, 232, 260],
    costs: [80, 190, 380, 680],
    accentColor: '#38bdf8',
  },
  magnet: {
    id: 'magnet',
    name: 'Coin Collector',
    description: 'Increases passive coin pickup and attraction radius.',
    unit: 'u',
    values: [24, 36, 52, 70, 92],
    costs: [75, 175, 350, 620],
    accentColor: '#fbbf24',
  },
  perkDuration: {
    id: 'perkDuration',
    name: 'Capacitor Cell',
    description: 'Extends the active duration of all temporary perks.',
    unit: 'x',
    values: [1.0, 1.2, 1.4, 1.65, 2.0],
    costs: [100, 240, 460, 820],
    accentColor: '#c084fc',
  },
};

export const UPGRADE_ORDER: UpgradeId[] = [
  'flashlight',
  'speed',
  'magnet',
  'perkDuration',
];

export function getUpgradeValue(id: UpgradeId, upgrades: UpgradeLevels): number {
  const def = UPGRADES[id];
  const tier = Math.max(0, Math.min(def.values.length - 1, upgrades[id] ?? 0));
  return def.values[tier];
}

export function getUpgradeNextCost(id: UpgradeId, upgrades: UpgradeLevels): number | null {
  const def = UPGRADES[id];
  const tier = upgrades[id] ?? 0;
  if (tier >= def.costs.length) return null;
  return def.costs[tier];
}
