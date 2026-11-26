import type { PerkType } from '../types/game';

export interface PerkMetadata {
  type: PerkType;
  name: string;
  shortName: string;
  description: string;
  color: string;
  glowColor: string;
  baseDuration: number; // seconds (0 = instant/charge)
  rarityWeight: number;
}

export const PERKS: Record<PerkType, PerkMetadata> = {
  FLASH_BURST: {
    type: 'FLASH_BURST',
    name: 'Flash Burst',
    shortName: 'BURST',
    description: 'Massive short-term visibility surge across surrounding corridors.',
    color: '#ffffff',
    glowColor: '#38bdf8',
    baseDuration: 6,
    rarityWeight: 20,
  },
  ENERGY_BOOST: {
    type: 'ENERGY_BOOST',
    name: 'Energy Boost',
    shortName: 'BOOST',
    description: 'Increases flashlight radius by 65% for 15 seconds.',
    color: '#00f0ff',
    glowColor: '#0284c7',
    baseDuration: 15,
    rarityWeight: 22,
  },
  SCANNER: {
    type: 'SCANNER',
    name: 'Pulse Scanner',
    shortName: 'SCAN',
    description: 'Emits sonar waves revealing nearby corridors through walls.',
    color: '#22d3ee',
    glowColor: '#06b6d4',
    baseDuration: 8,
    rarityWeight: 18,
  },
  GHOST_LIGHT: {
    type: 'GHOST_LIGHT',
    name: 'Ghost Light',
    shortName: 'GHOST',
    description: 'Illuminates a wide sector of the maze for 5 seconds.',
    color: '#c084fc',
    glowColor: '#9333ea',
    baseDuration: 5,
    rarityWeight: 14,
  },
  COIN_MAGNET: {
    type: 'COIN_MAGNET',
    name: 'Coin Magnet',
    shortName: 'MAGNET',
    description: 'Strongly pulls nearby gold coins toward you.',
    color: '#fbbf24',
    glowColor: '#f59e0b',
    baseDuration: 12,
    rarityWeight: 22,
  },
  SHIELD: {
    type: 'SHIELD',
    name: 'Aegis Shield',
    shortName: 'SHIELD',
    description: 'Absorbs one hazard impact and grants brief invulnerability.',
    color: '#34d399',
    glowColor: '#10b981',
    baseDuration: 0, // charge-based
    rarityWeight: 14,
  },
  TIME_FREEZE: {
    type: 'TIME_FREEZE',
    name: 'Time Freeze',
    shortName: 'FREEZE',
    description: 'Halts all moving hazards, lasers, and shadow creatures.',
    color: '#f472b6',
    glowColor: '#db2777',
    baseDuration: 7,
    rarityWeight: 12,
  },
};

export const ALL_PERK_TYPES: PerkType[] = Object.keys(PERKS) as PerkType[];
