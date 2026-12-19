import { DEFAULT_BEST_STATS, DEFAULT_SETTINGS } from '../game/constants';
import type { BestRunStats, GameSettings } from '../game/types';

const SETTINGS_KEY = 'timmys_jam_arena_settings_v1';
const BEST_KEY = 'timmys_jam_arena_best_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBestStats(): BestRunStats {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return { ...DEFAULT_BEST_STATS };
    const parsed = JSON.parse(raw) as Partial<BestRunStats>;
    return { ...DEFAULT_BEST_STATS, ...parsed };
  } catch {
    return { ...DEFAULT_BEST_STATS };
  }
}

export function recordRunResult(
  score: number,
  waveReached: number,
  wonCampaign: boolean,
): BestRunStats {
  const best = loadBestStats();
  best.totalRuns += 1;
  best.highScore = Math.max(best.highScore, Math.floor(score));
  best.highestWave = Math.max(best.highestWave, waveReached);
  if (wonCampaign) {
    best.victories += 1;
  }
  if (waveReached > 10) {
    best.bestEndlessWave = Math.max(best.bestEndlessWave, waveReached);
  }
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Ignore storage errors
  }
  return best;
}
