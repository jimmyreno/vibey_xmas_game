import type { MusicalAudioEngine } from '../../audio/sfxSynth';
import type { Camera } from '../../engine/camera';
import { clampToArena, resolveEntityAgainstPillars } from '../../engine/collision';
import { ARENA_WIDTH, COLORS, getHeadphoneBossHp } from '../constants';
import type { Enemy, WorldState } from '../types';
import { spawnComicCallout, spawnParticles, spawnShockwaveRing } from '../vfxHelpers';

export function createHeadphoneMonster(
  world: WorldState,
  waveNumber: number,
  spawnX = ARENA_WIDTH * 0.5,
  spawnY = 250,
): Enemy {
  const tier = waveNumber <= 5 ? waveNumber : 5 + Math.floor((waveNumber - 10) / 2) + 1;
  const maxHp = getHeadphoneBossHp(waveNumber);
  const title =
    waveNumber === 5
      ? 'MEGA HEADPHONE MONSTER'
      : waveNumber > 10
        ? `ENCORE HEADPHONE MONSTER (W${waveNumber})`
        : `HEADPHONE MONSTER MK.${tier}`;

  return {
    id: world.nextEntityId++,
    kind: 'boss_headphone',
    isBoss: true,
    name: title,
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    radius: waveNumber >= 5 ? 54 : 46,
    hp: maxHp,
    maxHp,
    speed: 148 + Math.min(tier, 7) * 14,
    contactDamage: 18 + Math.min(tier, 6) * 2,
    scoreValue: 500 + waveNumber * 120,
    color: '#2b2444',
    accentColor: COLORS.cyan,
    hitFlashTimer: 0,
    distortionTimer: 0,
    distortionDps: 0,
    facing: 1,
    animTime: 0,
    aiTimer: 0,
    aiPhase: 0,
    attackCooldown: 1.4,
    secondaryCooldown: 2.8,
    tertiaryCooldown: 4.2,
    state: 'chase',
    targetX: world.player.x,
    targetY: world.player.y,
    enraged: false,
    waveTier: tier,
    calloutCooldown: 2.5,
    spotlightPhase: Math.random() * Math.PI * 2,
  };
}

export function updateHeadphoneMonster(
  world: WorldState,
  boss: Enemy,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
  spawnMinionFn: (kind: 'static_gremlin', x: number, y: number) => void,
): void {
  const p = world.player;
  const dx = p.x - boss.x;
  const dy = p.y - boss.y;
  const distToPlayer = Math.hypot(dx, dy) || 1;
  boss.facing = dx >= 0 ? 1 : -1;
  boss.animTime += dt;
  boss.spotlightPhase += dt * (boss.enraged ? 1.8 : 1.0);

  // Wave 5+ Overdrive Phase at <= 50% HP
  if (!boss.enraged && boss.waveTier >= 5 && boss.hp <= boss.maxHp * 0.5) {
    boss.enraged = true;
    boss.speed *= 1.24;
    audio.playHeadphoneBossCue();
    camera.addShake(0.6, shakeScale);
    spawnShockwaveRing(world, boss.x, boss.y, 40, 420, COLORS.magenta, 0.45);
    spawnComicCallout(world, boss.id, boss.x, boss.y - boss.radius - 20, 'MAX VOLUME!!', 2.4, true);
  }

  boss.attackCooldown -= dt;
  boss.secondaryCooldown -= dt;
  boss.tertiaryCooldown -= dt;

  const tempoScale = boss.enraged ? 0.72 : 1.0;

  // Handle Cable Whip Dash states (Tier 3+)
  if (boss.state === 'telegraph') {
    boss.aiTimer -= dt;
    boss.vx *= 0.85;
    boss.vy *= 0.85;
    if (boss.aiTimer <= 0) {
      boss.state = 'charge';
      boss.aiTimer = 0.52;
      const cdx = boss.targetX - boss.x;
      const cdy = boss.targetY - boss.y;
      const clen = Math.hypot(cdx, cdy) || 1;
      const chargeSpeed = 590 + Math.min(boss.waveTier, 6) * 28;
      boss.vx = (cdx / clen) * chargeSpeed;
      boss.vy = (cdy / clen) * chargeSpeed;
      audio.playHeadphoneBossCue();
      camera.addShake(0.35, shakeScale);
    }
  } else if (boss.state === 'charge') {
    boss.aiTimer -= dt;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    if (Math.random() < 0.65) {
      spawnParticles(world, boss.x, boss.y, 2, COLORS.cyan, { speedMax: 130, shape: 'spark' });
    }
    if (boss.aiTimer <= 0) {
      boss.state = 'recover';
      boss.aiTimer = 0.45 * tempoScale;
      // End dash with a bass thump ring!
      fireBassPulse(world, boss, audio, camera, shakeScale);
    }
  } else if (boss.state === 'recover') {
    boss.aiTimer -= dt;
    boss.vx *= 0.86;
    boss.vy *= 0.86;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    if (boss.aiTimer <= 0) {
      boss.state = 'chase';
    }
  } else {
    // Chase state
    const desiredSpeed = distToPlayer > 170 ? boss.speed : boss.speed * 0.55;
    boss.vx += ((dx / distToPlayer) * desiredSpeed - boss.vx) * Math.min(1, dt * 5);
    boss.vy += ((dy / distToPlayer) * desiredSpeed - boss.vy) * Math.min(1, dt * 5);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;

    // Primary Attack (All Tiers): Radial Bass Pulse Ring + Soundwave burst
    if (boss.attackCooldown <= 0) {
      boss.attackCooldown = Math.max(1.4, (2.7 - boss.waveTier * 0.16) * tempoScale);
      fireBassPulse(world, boss, audio, camera, shakeScale);
    }

    // Secondary Attack (Tier 2+): Bouncing Soundwave Orbs from left/right earcups
    if (boss.waveTier >= 2 && boss.secondaryCooldown <= 0) {
      boss.secondaryCooldown = Math.max(1.8, (3.4 - boss.waveTier * 0.18) * tempoScale);
      fireEarcupBouncers(world, boss, Math.atan2(dy, dx));
    }

    // Tertiary Attack (Tier 3+): Cable Whip Dash OR (Tier 4+) Dual Sweep + Gremlins
    if (boss.waveTier >= 3 && boss.tertiaryCooldown <= 0) {
      boss.tertiaryCooldown = Math.max(2.9, (5.2 - boss.waveTier * 0.22) * tempoScale);
      if (boss.waveTier >= 4 && boss.aiPhase % 2 === 1) {
        // Rotating dual-beam orb ring + summon 2 Static Gremlins
        fireRotatingDualWave(world, boss);
        if (world.enemies.length < 10) {
          spawnMinionFn('static_gremlin', boss.x - 75, boss.y + 40);
          spawnMinionFn('static_gremlin', boss.x + 75, boss.y + 40);
        }
      } else {
        // Telegraph Cable Whip Dash
        boss.state = 'telegraph';
        boss.aiTimer = 0.62 * tempoScale;
        const dashDist = 380;
        boss.targetX = boss.x + (dx / distToPlayer) * dashDist;
        boss.targetY = boss.y + (dy / distToPlayer) * dashDist;
      }
      boss.aiPhase += 1;
    }
  }

  resolveEntityAgainstPillars(boss, boss.radius, world.pillars);
  clampToArena(boss, boss.radius);
}

function fireBassPulse(
  world: WorldState,
  boss: Enemy,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  audio.playHeadphoneBossCue();
  camera.addShake(0.28, shakeScale);
  spawnShockwaveRing(world, boss.x, boss.y, boss.radius, 360, COLORS.cyan, 0.36);

  // Expanding floor bass quake ring
  world.hazards.push({
    id: world.nextEntityId++,
    kind: 'quake_ring',
    x: boss.x,
    y: boss.y,
    radius: boss.radius,
    maxRadius: 215 + Math.min(boss.waveTier, 6) * 20,
    telegraphDuration: 0.45,
    activeDuration: 0.52,
    elapsed: 0,
    damage: 16 + boss.waveTier * 2,
    color: boss.enraged ? COLORS.magenta : COLORS.cyan,
  });

  // Ring of soundwave pellets
  const count = 6 + Math.min(boss.waveTier, 5) * 2;
  const speed = 260 + boss.waveTier * 18;
  const offset = boss.spotlightPhase;
  for (let i = 0; i < count; i++) {
    const ang = offset + (i * Math.PI * 2) / count;
    world.projectiles.push({
      id: world.nextEntityId++,
      owner: 'enemy',
      kind: 'soundwave_orb',
      x: boss.x + Math.cos(ang) * (boss.radius * 0.8),
      y: boss.y + Math.sin(ang) * (boss.radius * 0.8),
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      radius: 10,
      damage: 14 + Math.floor(boss.waveTier * 1.5),
      color: i % 2 === 0 ? COLORS.cyan : COLORS.magenta,
      glowColor: i % 2 === 0 ? COLORS.cyan : COLORS.magenta,
      life: 2.4,
      maxLife: 2.4,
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

function fireEarcupBouncers(world: WorldState, boss: Enemy, aimAngle: number): void {
  const spread = boss.enraged ? [-0.32, 0, 0.32] : [-0.24, 0.24];
  const speed = 330 + boss.waveTier * 16;
  for (const delta of spread) {
    const ang = aimAngle + delta;
    world.projectiles.push({
      id: world.nextEntityId++,
      owner: 'enemy',
      kind: 'soundwave_orb',
      x: boss.x + Math.cos(ang) * boss.radius,
      y: boss.y + Math.sin(ang) * boss.radius,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      radius: 12,
      damage: 15 + boss.waveTier,
      color: COLORS.lime,
      glowColor: COLORS.lime,
      life: 3.0,
      maxLife: 3.0,
      pierceLeft: 0,
      bouncesLeft: 2,
      hitEntityIds: [],
      onBeat: false,
      distortionDps: 0,
      rotation: 0,
      spinSpeed: 0,
    });
  }
}

function fireRotatingDualWave(world: WorldState, boss: Enemy): void {
  const arms = boss.enraged ? 4 : 2;
  for (let a = 0; a < arms; a++) {
    for (let k = 0; k < 3; k++) {
      const ang = boss.spotlightPhase + (a * Math.PI * 2) / arms + k * 0.14;
      const spd = 250 + k * 55;
      world.projectiles.push({
        id: world.nextEntityId++,
        owner: 'enemy',
        kind: 'soundwave_orb',
        x: boss.x + Math.cos(ang) * boss.radius,
        y: boss.y + Math.sin(ang) * boss.radius,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 11,
        damage: 16 + boss.waveTier,
        color: COLORS.magenta,
        glowColor: COLORS.magenta,
        life: 2.6,
        maxLife: 2.6,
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
}
