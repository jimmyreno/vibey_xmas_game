import type { BestRunStats, GameSettings, PlayerStats } from './types';

export const ARENA_WIDTH = 2400;
export const ARENA_HEIGHT = 1600;
export const ARENA_WALL_MARGIN = 64;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const BASE_BEAT_WINDOW_MS = 115;

export const COLORS = {
  bgDeep: '#0c0a14',
  floorBase: '#141220',
  floorPlank: '#1b182a',
  floorLine: '#231f36',
  ink: '#07060b',
  rimLight: '#fff7e6',
  cyan: '#32f5ff',
  magenta: '#ff3ea5',
  gold: '#ffd54a',
  orange: '#ff7b29',
  lime: '#7dff4f',
  crimson: '#ff2f55',
  violet: '#a855ff',
  warmAmber: '#ffaa3b',
  oldLadyRage: '#ff3040',
  silencePurple: '#7a3cff',
};

export const BASE_PLAYER_STATS: PlayerStats = {
  maxHp: 110,
  moveSpeed: 315,
  fireRate: 4.4,
  damage: 20,
  projectileSpeed: 760,
  extraNotes: 0,
  pierce: 0,
  bounces: 0,
  distortionDps: 0,
  onBeatBonusMult: 1.35,
  beatWindowBonusMs: 0,
  dashCooldown: 1.35,
  specialCooldown: 5.0,
  kickDrumLevel: 0,
  brassTrumpetLevel: 0,
  basslineOrbsLevel: 0,
  crashCymbalLevel: 0,
  keytarArcLevel: 0,
  encoreShieldMax: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  muted: false,
  screenShake: 1.0,
  showBeatRing: true,
};

export const DEFAULT_BEST_STATS: BestRunStats = {
  highScore: 0,
  highestWave: 0,
  victories: 0,
  totalRuns: 0,
  bestEndlessWave: 0,
};

export function getBpmForWave(waveNumber: number): number {
  if (waveNumber <= 10) {
    return Math.round(112 + (waveNumber - 1) * 2.2);
  }
  return Math.min(156, Math.round(132 + (waveNumber - 10) * 2.5));
}

/**
 * Headphone Monster (Waves 1-5) HP curve.
 * Angry Old Lady (Waves 6-10) intentionally has noticeably higher HP than the Headphone Monster!
 */
export function getHeadphoneBossHp(waveNumber: number): number {
  if (waveNumber <= 5) {
    return Math.round(280 + (waveNumber - 1) * 115); // W1: 280 -> W5: 740
  }
  const endlessIdx = waveNumber - 10;
  return Math.round(920 + endlessIdx * 240);
}

export function getOldLadyBossHp(waveNumber: number): number {
  if (waveNumber <= 10) {
    const tier = Math.max(1, waveNumber - 5); // 1..5 for W6..W10
    return Math.round(980 + (tier - 1) * 255); // W6: 980 -> W10: 2000 (strictly higher than W5 Headphone Monster!)
  }
  const endlessIdx = waveNumber - 10;
  return Math.round(1650 + endlessIdx * 360);
}
