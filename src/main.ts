import './ui/styles.css';

import { BeatClock } from './audio/beatClock';
import { MusicalAudioEngine } from './audio/sfxSynth';
import { Camera } from './engine/camera';
import { FixedTimestepLoop } from './engine/gameLoop';
import { InputManager } from './engine/input';
import {
  loadBestStats,
  loadSettings,
  recordRunResult,
  saveSettings,
} from './engine/storage';
import { createArenaPillars } from './game/arena';
import { damageEnemy, updateEnemies } from './game/enemies';
import { createPlayer, updatePlayer } from './game/player';
import { updateProjectilesAndHazards } from './game/projectiles';
import type { BestRunStats, GameSettings, UpgradeId, WorldState } from './game/types';
import { applyUpgrade, draftUpgrades } from './game/upgrades';
import { updateVfx } from './game/vfxHelpers';
import { spawnWaveBosses, startWave, updateWaveDirector } from './game/waves';
import {
  renderEntitiesYSorted,
  renderHazards,
  renderStageFloor,
} from './render/entityRenderer';
import { renderHud } from './render/hudRenderer';
import { LightingRenderer } from './render/lightingRenderer';
import { loadSprites } from './render/spriteLoader';
import {
  renderPostLightingOverlays,
  renderProjectilesAndVfx,
} from './render/vfxRenderer';
import { ScreenManager } from './ui/screens';

function createFreshWorld(): WorldState {
  return {
    time: 0,
    screen: 'title',
    nextEntityId: 100,
    player: createPlayer(),
    enemies: [],
    projectiles: [],
    pillars: createArenaPillars(),
    hazards: [],
    particles: [],
    lightningArcs: [],
    floatingTexts: [],
    callouts: [],
    wave: {
      waveNumber: 1,
      endless: false,
      phase: 'skirmish',
      minionsRemainingToSpawn: 0,
      spawnTimer: 0,
      phaseTimer: 0,
      bossAnnouncement: '',
      bossSubtitle: '',
      bpm: 112,
    },
    runStats: {
      score: 0,
      enemiesDefeated: 0,
      bossesDefeated: 0,
      onBeatHits: 0,
      damageDealt: 0,
      elapsedSeconds: 0,
    },
    pendingUpgrades: [],
    beatPulse: 0,
    onBeatFlash: 0,
    hitStopTimer: 0,
    comboCount: 0,
    comboTimer: 0,
  };
}

function boot(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const overlay = document.getElementById('ui-overlay') as HTMLElement | null;
  if (!canvas || !overlay) {
    throw new Error('Missing #game-canvas or #ui-overlay mount elements');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  let settings: GameSettings = loadSettings();
  let bestStats: BestRunStats = loadBestStats();
  let world: WorldState = createFreshWorld();

  const camera = new Camera();
  const input = new InputManager(canvas);
  const beatClock = new BeatClock(112);
  const audio = new MusicalAudioEngine(settings);
  const lighting = new LightingRenderer();
  const sprites = loadSprites();

  let lastMouseScreenX = window.innerWidth * 0.5;
  let lastMouseScreenY = window.innerHeight * 0.5;
  let runRecorded = false;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    camera.resize(w, h);
  };
  resize();
  window.addEventListener('resize', resize);

  const startNewRun = () => {
    audio.unlock();
    world = createFreshWorld();
    world.screen = 'playing';
    runRecorded = false;
    beatClock.reset(112);
    startWave(world, 1, beatClock);
    camera.snapTo(world.player.x, world.player.y);
    input.clearTransient();
    screens.forceRefresh();
  };

  const screens = new ScreenManager(overlay, canvas, {
    onStartGame: startNewRun,
    onResume: () => {
      audio.unlock();
      world.screen = 'playing';
      input.clearTransient();
    },
    onRestart: startNewRun,
    onReturnTitle: () => {
      world = createFreshWorld();
      world.screen = 'title';
      camera.snapTo(world.player.x, world.player.y);
      input.clearTransient();
      screens.forceRefresh();
    },
    onPickUpgrade: (id: UpgradeId) => {
      audio.unlock();
      applyUpgrade(world.player, id);
      audio.playUpgradeChime();
      world.pendingUpgrades = [];
      startWave(world, world.wave.waveNumber + 1, beatClock);
      world.screen = 'playing';
      input.clearTransient();
    },
    onContinueEndless: () => {
      audio.unlock();
      // Give the player their Wave 10 upgrade draft before Wave 11 Endless!
      world.wave.endless = true;
      world.pendingUpgrades = draftUpgrades(world.player, 3);
      world.screen = 'upgrade';
      screens.forceRefresh();
    },
    onUpdateSettings: (next: GameSettings) => {
      settings = next;
      saveSettings(settings);
      audio.applySettings(settings);
    },
  });

  // Expose lightweight runtime inspection / test helper on window for live verification
  (window as unknown as Record<string, unknown>).__TIMMY_GAME__ = {
    getWorld: () => world,
    jumpToWaveBoss: (waveNum: number) => {
      audio.unlock();
      if (world.screen === 'title') {
        startNewRun();
      }
      startWave(world, waveNum, beatClock);
      world.enemies = [];
      world.wave.minionsRemainingToSpawn = 0;
      world.wave.phase = 'boss_fight';
      spawnWaveBosses(world, audio, camera, settings.screenShake);
      world.screen = 'playing';
      camera.snapTo(world.player.x, world.player.y);
    },
    openUpgradeDraft: () => {
      world.pendingUpgrades = draftUpgrades(world.player, 3);
      world.screen = 'upgrade';
      screens.forceRefresh();
    },
  };

  camera.snapTo(world.player.x, world.player.y);

  // Optional URL preview helper (?preview=boss1 | boss6 | upgrade) for direct visual verification
  const previewParam = new URLSearchParams(window.location.search).get('preview');
  if (previewParam === 'boss1') {
    startNewRun();
    startWave(world, 1, beatClock);
    world.enemies = [];
    world.wave.minionsRemainingToSpawn = 0;
    world.wave.phase = 'boss_fight';
    spawnWaveBosses(world, audio, camera, settings.screenShake);
    if (world.enemies[0]) {
      world.enemies[0].x = world.player.x + 220;
      world.enemies[0].y = world.player.y - 60;
    }
    camera.snapTo(world.player.x + 110, world.player.y - 30);
  } else if (previewParam === 'boss6') {
    startNewRun();
    startWave(world, 6, beatClock);
    world.enemies = [];
    world.wave.minionsRemainingToSpawn = 0;
    world.wave.phase = 'boss_fight';
    spawnWaveBosses(world, audio, camera, settings.screenShake);
    if (world.enemies[0]) {
      world.enemies[0].x = world.player.x + 210;
      world.enemies[0].y = world.player.y - 40;
    }
    camera.snapTo(world.player.x + 100, world.player.y - 20);
  } else if (previewParam === 'upgrade') {
    startNewRun();
    world.pendingUpgrades = draftUpgrades(world.player, 3);
    world.screen = 'upgrade';
    screens.forceRefresh();
  }

  const loop = new FixedTimestepLoop(
    (dt) => {
      const snap = input.consumeSnapshot();
      lastMouseScreenX = snap.mouseScreenX;
      lastMouseScreenY = snap.mouseScreenY;

      if (snap.pausePressed) {
        if (world.screen === 'playing') {
          world.screen = 'paused';
        } else if (world.screen === 'paused') {
          world.screen = 'playing';
        }
      }

      screens.sync(world, settings, bestStats);

      if (world.screen !== 'playing') {
        // Gentle idle stage pulse behind title screen
        if (world.screen === 'title') {
          world.time += dt;
          world.beatPulse = Math.max(0, world.beatPulse - dt * 2.5);
          if (beatClock.update(dt)) {
            world.beatPulse = 1;
          }
        }
        return;
      }

      // Hit-stop freeze frames for juicy crits & boss defeats
      if (world.hitStopTimer > 0) {
        world.hitStopTimer = Math.max(0, world.hitStopTimer - dt);
        camera.update(
          world.player.x,
          world.player.y,
          lastMouseScreenX,
          lastMouseScreenY,
          dt,
          settings.screenShake,
        );
        return;
      }

      world.time += dt;
      world.runStats.elapsedSeconds += dt;
      world.beatPulse = Math.max(0, world.beatPulse - dt * 3.4);
      world.onBeatFlash = Math.max(0, world.onBeatFlash - dt * 3.6);

      if (world.comboTimer > 0) {
        world.comboTimer -= dt;
        if (world.comboTimer <= 0) {
          world.comboCount = 0;
        }
      }

      // Advance BPM groove clock
      if (beatClock.update(dt)) {
        world.beatPulse = 1;
        audio.playGrooveBeat(beatClock.getBeatIndex(), world.wave.phase === 'boss_fight');
      }

      const aimWorld = camera.screenToWorld(snap.mouseScreenX, snap.mouseScreenY);

      updatePlayer(world, snap, aimWorld.x, aimWorld.y, beatClock, dt, {
        damageEnemy: (enemy, amount, onBeat, kx, ky, allowChain = true) =>
          damageEnemy(
            world,
            enemy,
            amount,
            onBeat,
            kx,
            ky,
            audio,
            camera,
            settings.screenShake,
            allowChain,
          ),
        audio,
        camera,
        shakeScale: settings.screenShake,
      });

      updateEnemies(world, dt, audio, camera, settings.screenShake);
      updateProjectilesAndHazards(world, dt, audio, camera, settings.screenShake);
      updateVfx(world, dt);

      camera.update(
        world.player.x,
        world.player.y,
        lastMouseScreenX,
        lastMouseScreenY,
        dt,
        settings.screenShake,
      );

      // Check player defeat
      if (world.player.hp <= 0) {
        world.screen = 'gameover';
        if (!runRecorded) {
          bestStats = recordRunResult(world.runStats.score, world.wave.waveNumber, false);
          runRecorded = true;
        }
        screens.forceRefresh();
        return;
      }

      // Advance wave & boss director
      const waveEvent = updateWaveDirector(world, dt, audio, camera, settings.screenShake);
      if (waveEvent === 'victory') {
        world.screen = 'victory';
        if (!runRecorded) {
          bestStats = recordRunResult(world.runStats.score, world.wave.waveNumber, true);
          runRecorded = true;
        }
        screens.forceRefresh();
      } else if (waveEvent === 'upgrade') {
        world.screen = 'upgrade';
        screens.forceRefresh();
      }
    },
    () => {
      renderStageFloor(ctx, world, camera);
      renderHazards(ctx, world.hazards, camera);
      renderEntitiesYSorted(ctx, world, camera, sprites, settings.showBeatRing);
      renderProjectilesAndVfx(ctx, world, camera);
      lighting.render(ctx, world, camera);
      renderPostLightingOverlays(ctx, world, camera, lastMouseScreenX, lastMouseScreenY);
      renderHud(ctx, world, camera.viewportWidth, camera.viewportHeight);
    },
  );

  loop.start();
}

boot();
