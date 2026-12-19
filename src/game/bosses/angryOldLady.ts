import type { MusicalAudioEngine } from '../../audio/sfxSynth';
import type { Camera } from '../../engine/camera';
import { clampToArena, resolveEntityAgainstPillars } from '../../engine/collision';
import { ARENA_HEIGHT, ARENA_WIDTH, COLORS, getOldLadyBossHp } from '../constants';
import type { Enemy, WorldState } from '../types';
import { spawnComicCallout, spawnParticles, spawnShockwaveRing } from '../vfxHelpers';

const RACKET_QUIPS = [
  "WHAT'S THAT RACKET?!",
  "WHAT'S THAT RACKET?!",
  'TURN THAT NOISE DOWN!',
  "WHAT'S THAT RACKET?!",
];

export function createAngryOldLady(
  world: WorldState,
  waveNumber: number,
  spawnX = ARENA_WIDTH * 0.5,
  spawnY = ARENA_HEIGHT - 250,
): Enemy {
  const tier = waveNumber <= 10 ? Math.max(1, waveNumber - 5) : 5 + Math.floor((waveNumber - 10) / 2);
  const maxHp = getOldLadyBossHp(waveNumber);
  const title =
    waveNumber === 10
      ? 'ENRAGED ANGRY OLD LADY'
      : waveNumber > 10
        ? `FURIOUS OLD LADY (W${waveNumber})`
        : `ANGRY OLD LADY — WAVE ${waveNumber}`;

  const boss: Enemy = {
    id: world.nextEntityId++,
    kind: 'boss_old_lady',
    isBoss: true,
    name: title,
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    radius: waveNumber >= 10 ? 56 : 50,
    hp: maxHp,
    maxHp,
    speed: 142 + Math.min(tier, 7) * 13,
    contactDamage: 22 + Math.min(tier, 6) * 2,
    scoreValue: 800 + waveNumber * 160,
    color: '#5f3b78',
    accentColor: COLORS.warmAmber,
    hitFlashTimer: 0,
    distortionTimer: 0,
    distortionDps: 0,
    facing: 1,
    animTime: 0,
    aiTimer: 0,
    aiPhase: 0,
    attackCooldown: 1.5,
    secondaryCooldown: 3.1,
    tertiaryCooldown: 4.6,
    state: 'chase',
    targetX: world.player.x,
    targetY: world.player.y,
    enraged: false,
    waveTier: tier,
    calloutCooldown: 4.5,
    spotlightPhase: 0,
  };

  // Signature entrance speech bubble right as she storms onto the stage!
  spawnComicCallout(world, boss.id, boss.x, boss.y - boss.radius - 20, "WHAT'S THAT RACKET?!", 3.2, false);
  return boss;
}

export function updateAngryOldLady(
  world: WorldState,
  boss: Enemy,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
  spawnMinionFn: (kind: 'hush_phantom', x: number, y: number) => void,
): void {
  const p = world.player;
  const dx = p.x - boss.x;
  const dy = p.y - boss.y;
  const distToPlayer = Math.hypot(dx, dy) || 1;
  boss.facing = dx >= 0 ? 1 : -1;
  boss.animTime += dt;

  // Periodic signature "WHAT'S THAT RACKET?!" shout!
  boss.calloutCooldown -= dt;
  if (boss.calloutCooldown <= 0) {
    boss.calloutCooldown = boss.enraged ? 4.2 : 6.0;
    const quip = RACKET_QUIPS[boss.aiPhase % RACKET_QUIPS.length];
    spawnComicCallout(world, boss.id, boss.x, boss.y - boss.radius - 20, quip, 2.5, boss.enraged);
    audio.playOldLadyRacketCue();
  }

  // Enraged Phase at <= 50% HP on Wave 10+ (or <= 35% HP on Waves 8-9)
  const rageThreshold = boss.waveTier >= 5 ? 0.5 : boss.waveTier >= 3 ? 0.35 : 0;
  if (!boss.enraged && rageThreshold > 0 && boss.hp <= boss.maxHp * rageThreshold) {
    boss.enraged = true;
    boss.speed *= 1.28;
    boss.accentColor = COLORS.oldLadyRage;
    audio.playOldLadyRacketCue();
    camera.addShake(0.7, shakeScale);
    spawnShockwaveRing(world, boss.x, boss.y, 44, 480, COLORS.oldLadyRage, 0.45);
    spawnComicCallout(
      world,
      boss.id,
      boss.x,
      boss.y - boss.radius - 22,
      "WHAT'S THAT RACKET?!",
      3.4,
      true,
    );
  }

  boss.attackCooldown -= dt;
  boss.secondaryCooldown -= dt;
  boss.tertiaryCooldown -= dt;

  const tempoScale = boss.enraged ? 0.7 : 1.0;

  // Handle furious Cane Lunge states (Tier 3+)
  if (boss.state === 'telegraph') {
    boss.aiTimer -= dt;
    boss.vx *= 0.85;
    boss.vy *= 0.85;
    if (boss.aiTimer <= 0) {
      boss.state = 'charge';
      boss.aiTimer = 0.48;
      const cdx = boss.targetX - boss.x;
      const cdy = boss.targetY - boss.y;
      const clen = Math.hypot(cdx, cdy) || 1;
      const lungeSpeed = 570 + Math.min(boss.waveTier, 6) * 26;
      boss.vx = (cdx / clen) * lungeSpeed;
      boss.vy = (cdy / clen) * lungeSpeed;
      audio.playOldLadyRacketCue();
      camera.addShake(0.35, shakeScale);
    }
  } else if (boss.state === 'charge') {
    boss.aiTimer -= dt;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    if (Math.random() < 0.6) {
      spawnParticles(world, boss.x, boss.y, 2, COLORS.warmAmber, { speedMax: 140, shape: 'spark' });
    }
    if (boss.aiTimer <= 0) {
      boss.state = 'recover';
      boss.aiTimer = 0.42 * tempoScale;
      fireCaneSweep(world, boss, Math.atan2(dy, dx), audio);
    }
  } else if (boss.state === 'recover') {
    boss.aiTimer -= dt;
    boss.vx *= 0.85;
    boss.vy *= 0.85;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    if (boss.aiTimer <= 0) {
      boss.state = 'chase';
    }
  } else {
    // Relentless chase
    const desiredSpeed = distToPlayer > 135 ? boss.speed : boss.speed * 0.72;
    boss.vx += ((dx / distToPlayer) * desiredSpeed - boss.vx) * Math.min(1, dt * 5.5);
    boss.vy += ((dy / distToPlayer) * desiredSpeed - boss.vy) * Math.min(1, dt * 5.5);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;

    // Primary Attack (Wave 6+): Wide Cane Sweep shockwave fan
    if (boss.attackCooldown <= 0) {
      boss.attackCooldown = Math.max(1.35, (2.5 - boss.waveTier * 0.14) * tempoScale);
      fireCaneSweep(world, boss, Math.atan2(dy, dx), audio);
    }

    // Secondary Attack (Wave 7+): Cane-Slam Quake rings + (Wave 8+) "SHHH!" Silence Puddles
    if (boss.waveTier >= 2 && boss.secondaryCooldown <= 0) {
      boss.secondaryCooldown = Math.max(2.1, (3.8 - boss.waveTier * 0.18) * tempoScale);
      fireCaneSlamQuake(world, boss, audio, camera, shakeScale);

      if (boss.waveTier >= 3) {
        // Drop a telegraphed "SHHH!" silence hazard under Timmy's predicted path
        world.hazards.push({
          id: world.nextEntityId++,
          kind: 'silence_zone',
          x: p.x + p.vx * 0.3,
          y: p.y + p.vy * 0.3,
          radius: 105,
          maxRadius: 105,
          telegraphDuration: 0.85,
          activeDuration: 4.5,
          elapsed: 0,
          damage: 0,
          color: COLORS.silencePurple,
          label: 'SHHH!',
        });
      }
    }

    // Tertiary Attack (Wave 8+): Furious Cane Lunge OR (Wave 9+) Spinning Cane Boomerang + Hush Phantoms
    if (boss.waveTier >= 3 && boss.tertiaryCooldown <= 0) {
      boss.tertiaryCooldown = Math.max(2.8, (4.8 - boss.waveTier * 0.2) * tempoScale);
      if (boss.waveTier >= 4 && boss.aiPhase % 2 === 0) {
        fireCaneBoomerang(world, boss, Math.atan2(dy, dx), audio);
        if (world.enemies.length < 10) {
          spawnMinionFn('hush_phantom', boss.x - 80, boss.y);
          spawnMinionFn('hush_phantom', boss.x + 80, boss.y);
        }
      } else {
        boss.state = 'telegraph';
        boss.aiTimer = 0.58 * tempoScale;
        const lungeDist = 370;
        boss.targetX = boss.x + (dx / distToPlayer) * lungeDist;
        boss.targetY = boss.y + (dy / distToPlayer) * lungeDist;
        spawnComicCallout(
          world,
          boss.id,
          boss.x,
          boss.y - boss.radius - 20,
          "WHAT'S THAT RACKET?!",
          2.2,
          boss.enraged,
        );
      }
      boss.aiPhase += 1;
    }
  }

  resolveEntityAgainstPillars(boss, boss.radius, world.pillars);
  clampToArena(boss, boss.radius);
}

function fireCaneSweep(
  world: WorldState,
  boss: Enemy,
  aimAngle: number,
  audio: MusicalAudioEngine,
): void {
  const count = boss.enraged ? 7 : 3 + Math.min(boss.waveTier, 3);
  const spread = 0.22;
  const speed = 340 + boss.waveTier * 18;
  audio.playEnemyHit();

  for (let i = 0; i < count; i++) {
    const offset = i - (count - 1) * 0.5;
    const ang = aimAngle + offset * spread;
    world.projectiles.push({
      id: world.nextEntityId++,
      owner: 'enemy',
      kind: 'cane_shockwave',
      x: boss.x + Math.cos(ang) * boss.radius,
      y: boss.y + Math.sin(ang) * boss.radius,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      radius: 17,
      damage: 18 + boss.waveTier,
      color: boss.enraged ? COLORS.oldLadyRage : COLORS.warmAmber,
      glowColor: boss.enraged ? COLORS.oldLadyRage : COLORS.warmAmber,
      life: 1.9,
      maxLife: 1.9,
      pierceLeft: 0,
      bouncesLeft: 0,
      hitEntityIds: [],
      onBeat: false,
      distortionDps: 0,
      rotation: 0,
      spinSpeed: 0,
    });
  }
}

function fireCaneSlamQuake(
  world: WorldState,
  boss: Enemy,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  audio.playAmpExplosion();
  camera.addShake(0.45, shakeScale);
  spawnShockwaveRing(world, boss.x, boss.y, boss.radius, 420, COLORS.warmAmber, 0.4);

  const ringCount = boss.enraged ? 2 : 1;
  for (let i = 0; i < ringCount; i++) {
    world.hazards.push({
      id: world.nextEntityId++,
      kind: 'quake_ring',
      x: boss.x,
      y: boss.y,
      radius: boss.radius,
      maxRadius: 245 + i * 95 + boss.waveTier * 18,
      telegraphDuration: 0.42 + i * 0.25,
      activeDuration: 0.58,
      elapsed: 0,
      damage: 20 + boss.waveTier * 2,
      color: boss.enraged ? COLORS.oldLadyRage : COLORS.warmAmber,
    });
  }
}

function fireCaneBoomerang(
  world: WorldState,
  boss: Enemy,
  aimAngle: number,
  audio: MusicalAudioEngine,
): void {
  audio.playOldLadyRacketCue();
  const count = boss.enraged ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const ang = aimAngle + (count === 2 ? (i === 0 ? -0.26 : 0.26) : 0);
    world.projectiles.push({
      id: world.nextEntityId++,
      owner: 'enemy',
      kind: 'cane_boomerang',
      x: boss.x + Math.cos(ang) * boss.radius,
      y: boss.y + Math.sin(ang) * boss.radius,
      vx: Math.cos(ang) * 480,
      vy: Math.sin(ang) * 480,
      radius: 20,
      damage: 22 + boss.waveTier,
      color: '#d9822b',
      glowColor: COLORS.warmAmber,
      life: 2.5,
      maxLife: 2.5,
      pierceLeft: 99,
      bouncesLeft: 0,
      hitEntityIds: [],
      onBeat: false,
      distortionDps: 0,
      rotation: 0,
      spinSpeed: 15,
      returnOwnerId: boss.id,
      returning: false,
    });
  }
}
