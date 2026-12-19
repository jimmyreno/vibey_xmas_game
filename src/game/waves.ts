import type { BeatClock } from '../audio/beatClock';
import type { MusicalAudioEngine } from '../audio/sfxSynth';
import type { Camera } from '../engine/camera';
import { resetDestructiblePillars } from './arena';
import { createAngryOldLady } from './bosses/angryOldLady';
import { createHeadphoneMonster } from './bosses/headphoneMonster';
import {
  ARENA_HEIGHT,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  COLORS,
  getBpmForWave,
} from './constants';
import { spawnMinion } from './enemies';
import type { EnemyKind, WorldState } from './types';
import { draftUpgrades } from './upgrades';
import { spawnShockwaveRing } from './vfxHelpers';

export type WaveBossPlan = 'headphone' | 'old_lady' | 'double_boss';

/**
 * Pure wave -> boss mapping:
 * - Waves 1-5: Headphone Monster (with tracking spotlights)
 * - Waves 6-10: Angry Old Lady with a Cane (higher HP, "WHAT'S THAT RACKET?!")
 * - Endless Mode (Wave 11+):
 *   - Every 5 endless waves (15, 20, 25...): Double-Boss Encore!
 *   - Odd endless waves (11, 13...): Headphone Monster
 *   - Even endless waves (12, 14...): Angry Old Lady
 */
export function getWaveBossPlan(waveNumber: number): WaveBossPlan {
  if (waveNumber <= 5) return 'headphone';
  if (waveNumber <= 10) return 'old_lady';
  if ((waveNumber - 10) % 5 === 0) return 'double_boss';
  return (waveNumber - 10) % 2 === 1 ? 'headphone' : 'old_lady';
}

export function getMinionPoolForWave(
  waveNumber: number,
): Exclude<EnemyKind, 'boss_headphone' | 'boss_old_lady'>[] {
  if (waveNumber === 1) return ['static_gremlin', 'earplug_drone'];
  if (waveNumber === 2) return ['static_gremlin', 'earplug_drone', 'static_gremlin'];
  if (waveNumber === 3) return ['static_gremlin', 'earplug_drone', 'metronome_sniper'];
  if (waveNumber <= 5) {
    return ['static_gremlin', 'earplug_drone', 'metronome_sniper', 'feedback_charger'];
  }
  if (waveNumber === 6) return ['hush_phantom', 'broken_record', 'complaint_drone'];
  if (waveNumber === 7) return ['hush_phantom', 'broken_record', 'complaint_drone', 'metronome_sniper'];
  if (waveNumber <= 10) {
    return ['hush_phantom', 'broken_record', 'complaint_drone', 'sub_bruiser', 'feedback_charger'];
  }
  return [
    'static_gremlin',
    'metronome_sniper',
    'feedback_charger',
    'hush_phantom',
    'broken_record',
    'complaint_drone',
    'sub_bruiser',
  ];
}

export function startWave(
  world: WorldState,
  waveNumber: number,
  beatClock: BeatClock,
): void {
  const bpm = getBpmForWave(waveNumber);
  beatClock.setBpm(bpm);

  // Refresh destructible amps and Encore Shield between waves
  resetDestructiblePillars(world.pillars);
  world.hazards = [];
  world.projectiles = [];
  world.callouts = [];
  world.player.shieldCharges = world.player.stats.encoreShieldMax;
  // Small breather heal between waves (12% max HP)
  if (waveNumber > 1) {
    world.player.hp = Math.min(
      world.player.maxHp,
      world.player.hp + Math.round(world.player.maxHp * 0.12),
    );
  }

  const minionTotal = Math.min(28, 6 + waveNumber * 2);
  world.wave = {
    waveNumber,
    endless: waveNumber > 10,
    phase: 'skirmish',
    minionsRemainingToSpawn: minionTotal,
    spawnTimer: 0.5,
    phaseTimer: 0,
    bossAnnouncement: '',
    bossSubtitle: '',
    bpm,
  };
}

export function updateWaveDirector(
  world: WorldState,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): 'none' | 'upgrade' | 'victory' {
  const wave = world.wave;

  if (wave.phase === 'skirmish') {
    wave.spawnTimer -= dt;
    const maxConcurrent = Math.min(12, 4 + Math.floor(wave.waveNumber * 0.9));

    if (wave.minionsRemainingToSpawn > 0 && wave.spawnTimer <= 0 && world.enemies.length < maxConcurrent) {
      const batch = Math.min(wave.minionsRemainingToSpawn, wave.waveNumber >= 6 ? 3 : 2);
      const pool = getMinionPoolForWave(wave.waveNumber);
      for (let i = 0; i < batch; i++) {
        const kind = pool[Math.floor(Math.random() * pool.length)];
        const pos = pickSafeSpawnPoint(world.player.x, world.player.y);
        spawnMinion(world, kind, pos.x, pos.y, wave.waveNumber);
        wave.minionsRemainingToSpawn -= 1;
      }
      wave.spawnTimer = Math.max(0.85, 1.9 - wave.waveNumber * 0.08);
    }

    // All skirmish minions defeated -> trigger End-of-Wave Boss!
    if (wave.minionsRemainingToSpawn <= 0 && world.enemies.length === 0) {
      const plan = getWaveBossPlan(wave.waveNumber);
      wave.phase = 'boss_intro';
      wave.phaseTimer = 1.45;
      if (plan === 'headphone') {
        wave.bossAnnouncement =
          wave.waveNumber === 5 ? 'MEGA HEADPHONE MONSTER' : 'THE HEADPHONE MONSTER';
        wave.bossSubtitle = 'SPOTLIGHTS LOCKED — DROP THE BASS!';
        audio.playHeadphoneBossCue();
      } else if (plan === 'old_lady') {
        wave.bossAnnouncement =
          wave.waveNumber === 10 ? 'ENRAGED ANGRY OLD LADY' : 'ANGRY OLD LADY';
        wave.bossSubtitle = `"WHAT'S THAT RACKET?!"`;
        audio.playOldLadyRacketCue();
      } else {
        wave.bossAnnouncement = 'DOUBLE-BOSS ENCORE!!';
        wave.bossSubtitle = `HEADPHONE MONSTER & ANGRY OLD LADY!`;
        audio.playHeadphoneBossCue();
        audio.playOldLadyRacketCue();
      }
      camera.addShake(0.35, shakeScale);
    }
    return 'none';
  }

  if (wave.phase === 'boss_intro') {
    wave.phaseTimer -= dt;
    if (wave.phaseTimer <= 0) {
      spawnWaveBosses(world, audio, camera, shakeScale);
      wave.phase = 'boss_fight';
    }
    return 'none';
  }

  if (wave.phase === 'boss_fight') {
    const anyBossAlive = world.enemies.some((e) => e.isBoss);
    if (!anyBossAlive) {
      // Clean up leftover boss minions
      world.enemies = [];
      world.projectiles = [];
      world.hazards = [];
      wave.phase = 'cleared';
      wave.phaseTimer = 0.7;
      audio.playUpgradeChime();
    }
    return 'none';
  }

  if (wave.phase === 'cleared') {
    wave.phaseTimer -= dt;
    if (wave.phaseTimer <= 0) {
      if (wave.waveNumber === 10 && !wave.endless) {
        return 'victory';
      }
      world.pendingUpgrades = draftUpgrades(world.player, 3);
      if (world.pendingUpgrades.length > 0) {
        return 'upgrade';
      }
      // Fallback if all upgrades maxed in deep endless
      return 'upgrade';
    }
  }

  return 'none';
}

export function spawnWaveBosses(
  world: WorldState,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  const plan = getWaveBossPlan(world.wave.waveNumber);
  const p = world.player;

  if (plan === 'headphone' || plan === 'double_boss') {
    const pos = pickBossSpawnPoint(p.x, p.y, -1);
    const boss = createHeadphoneMonster(world, world.wave.waveNumber, pos.x, pos.y);
    world.enemies.push(boss);
    spawnShockwaveRing(world, boss.x, boss.y, 35, 380, COLORS.cyan, 0.42);
    audio.playHeadphoneBossCue();
  }

  if (plan === 'old_lady' || plan === 'double_boss') {
    const pos = pickBossSpawnPoint(p.x, p.y, 1);
    const boss = createAngryOldLady(world, world.wave.waveNumber, pos.x, pos.y);
    world.enemies.push(boss);
    spawnShockwaveRing(world, boss.x, boss.y, 35, 380, COLORS.warmAmber, 0.42);
    audio.playOldLadyRacketCue();
  }

  camera.addShake(0.45, shakeScale);
}

function pickSafeSpawnPoint(playerX: number, playerY: number): { x: number; y: number } {
  const pad = ARENA_WALL_MARGIN + 70;
  for (let attempt = 0; attempt < 15; attempt++) {
    const x = pad + Math.random() * (ARENA_WIDTH - pad * 2);
    const y = pad + Math.random() * (ARENA_HEIGHT - pad * 2);
    if (Math.hypot(x - playerX, y - playerY) > 420) {
      return { x, y };
    }
  }
  return {
    x: playerX < ARENA_WIDTH * 0.5 ? ARENA_WIDTH - 220 : 220,
    y: playerY < ARENA_HEIGHT * 0.5 ? ARENA_HEIGHT - 220 : 220,
  };
}

function pickBossSpawnPoint(
  playerX: number,
  playerY: number,
  sideBias: -1 | 1,
): { x: number; y: number } {
  const targetX =
    sideBias < 0
      ? Math.max(260, Math.min(ARENA_WIDTH - 260, ARENA_WIDTH * 0.5 - 240))
      : Math.max(260, Math.min(ARENA_WIDTH - 260, ARENA_WIDTH * 0.5 + 240));
  const targetY = playerY > ARENA_HEIGHT * 0.5 ? 280 : ARENA_HEIGHT - 280;
  if (Math.hypot(targetX - playerX, targetY - playerY) > 320) {
    return { x: targetX, y: targetY };
  }
  return {
    x: playerX < ARENA_WIDTH * 0.5 ? ARENA_WIDTH - 300 : 300,
    y: targetY,
  };
}
