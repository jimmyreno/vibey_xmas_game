import type { BeatClock } from '../audio/beatClock';
import type { MusicalAudioEngine } from '../audio/sfxSynth';
import type { Camera } from '../engine/camera';
import { clampToArena, circlesOverlap, resolveEntityAgainstPillars } from '../engine/collision';
import type { InputSnapshot } from '../engine/input';
import { ARENA_HEIGHT, ARENA_WIDTH, BASE_PLAYER_STATS, COLORS } from './constants';
import type { Enemy, Player, WorldState } from './types';
import { spawnFloatingText, spawnParticles, spawnShockwaveRing } from './vfxHelpers';

export interface CombatCallbacks {
  damageEnemy: (enemy: Enemy, amount: number, onBeat: boolean, knockX: number, knockY: number, allowChain?: boolean) => void;
  audio: MusicalAudioEngine;
  camera: Camera;
  shakeScale: number;
}

export function createPlayer(): Player {
  return {
    x: ARENA_WIDTH * 0.5,
    y: ARENA_HEIGHT * 0.5,
    vx: 0,
    vy: 0,
    radius: 24,
    aimAngle: 0,
    facing: 1,
    hp: BASE_PLAYER_STATS.maxHp,
    maxHp: BASE_PLAYER_STATS.maxHp,
    shieldCharges: 0,
    dashTimer: 0,
    dashDuration: 0.21,
    dashCooldownTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    fireCooldown: 0,
    specialCooldownTimer: 0,
    shotCounter: 0,
    hitFlashTimer: 0,
    strumRecoil: 0,
    walkCycle: 0,
    silenceSlowTimer: 0,
    orbitAngle: 0,
    onBeatStreak: 0,
    stats: { ...BASE_PLAYER_STATS },
    upgrades: {},
  };
}

export function updatePlayer(
  world: WorldState,
  input: InputSnapshot,
  aimWorldX: number,
  aimWorldY: number,
  beatClock: BeatClock,
  dt: number,
  cb: CombatCallbacks,
): void {
  const p = world.player;

  // Cooldowns
  p.dashCooldownTimer = Math.max(0, p.dashCooldownTimer - dt);
  p.specialCooldownTimer = Math.max(0, p.specialCooldownTimer - dt);
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
  p.strumRecoil = Math.max(0, p.strumRecoil - dt * 6);
  p.silenceSlowTimer = Math.max(0, p.silenceSlowTimer - dt);

  // Aiming
  p.aimAngle = Math.atan2(aimWorldY - p.y, aimWorldX - p.x);
  if (Math.cos(p.aimAngle) < -0.05) p.facing = -1;
  else if (Math.cos(p.aimAngle) > 0.05) p.facing = 1;

  // Dash initiation (with brief i-frames + optional Kick Drum shockwave!)
  if (input.dashPressed && p.dashCooldownTimer <= 0 && p.dashTimer <= 0) {
    const onBeat = beatClock.isOnBeat(p.stats.beatWindowBonusMs);
    const hasMove = Math.abs(input.moveX) > 0.01 || Math.abs(input.moveY) > 0.01;
    p.dashDirX = hasMove ? input.moveX : Math.cos(p.aimAngle);
    p.dashDirY = hasMove ? input.moveY : Math.sin(p.aimAngle);
    const len = Math.hypot(p.dashDirX, p.dashDirY) || 1;
    p.dashDirX /= len;
    p.dashDirY /= len;

    p.dashTimer = p.dashDuration;
    p.invulnTimer = Math.max(p.invulnTimer, p.dashDuration + 0.08);
    p.dashCooldownTimer = p.stats.dashCooldown * (onBeat ? 0.85 : 1.0);

    cb.audio.playDash(p.stats.kickDrumLevel > 0, onBeat);
    spawnParticles(world, p.x, p.y, 10, onBeat ? COLORS.gold : COLORS.cyan, {
      speedMin: 60,
      speedMax: 210,
      shape: 'spark',
    });

    if (onBeat) {
      world.onBeatFlash = 1;
      spawnFloatingText(world, p.x, p.y - 38, 'GROOVE DASH!', COLORS.gold, 0.95, true);
    }

    // Kick Drum upgrade: booming bass shockwave on dash!
    if (p.stats.kickDrumLevel > 0) {
      const lvl = p.stats.kickDrumLevel;
      const blastRadius = 120 + lvl * 38 + (onBeat ? 26 : 0);
      const blastDamage = Math.round((26 + lvl * 18) * (onBeat ? p.stats.onBeatBonusMult : 1));
      spawnShockwaveRing(world, p.x, p.y, 24, blastRadius * 3.1, COLORS.magenta, 0.3);
      cb.camera.addShake(0.32, cb.shakeScale);

      for (const e of world.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= blastRadius + e.radius) {
          const nx = (e.x - p.x) / (d || 1);
          const ny = (e.y - p.y) / (d || 1);
          cb.damageEnemy(e, blastDamage, onBeat, nx * 280, ny * 280, false);
        }
      }
    }
  }

  // Movement physics
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    const dashSpeed = p.stats.moveSpeed * 2.85;
    p.vx = p.dashDirX * dashSpeed;
    p.vy = p.dashDirY * dashSpeed;
  } else {
    const targetVx = input.moveX * p.stats.moveSpeed;
    const targetVy = input.moveY * p.stats.moveSpeed;
    const accel = 1 - Math.exp(-15 * dt);
    p.vx += (targetVx - p.vx) * accel;
    p.vy += (targetVy - p.vy) * accel;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (Math.hypot(p.vx, p.vy) > 25) {
    p.walkCycle += dt;
  }

  resolveEntityAgainstPillars(p, p.radius, world.pillars);
  clampToArena(p, p.radius);

  // Guitar Primary Firing (shoots musical notes!)
  if (input.firing && p.fireCooldown <= 0) {
    const silenceMult = p.silenceSlowTimer > 0 ? 0.65 : 1.0;
    const effectiveFireRate = p.stats.fireRate * silenceMult;
    p.fireCooldown = 1 / effectiveFireRate;
    fireGuitarNotes(world, beatClock, cb);
  }

  // Power Chord Special (Right-click or Q)
  if (input.specialPressed && p.specialCooldownTimer <= 0) {
    firePowerChordSpecial(world, beatClock, cb);
  }

  // Bassline Orbs orbital damage
  if (p.stats.basslineOrbsLevel > 0) {
    const orbSpeed = 3.1 + p.stats.basslineOrbsLevel * 0.45;
    p.orbitAngle += orbSpeed * dt;
    const orbCount = 1 + p.stats.basslineOrbsLevel;
    const orbitR = 76;
    const orbDamage = 18 + p.stats.basslineOrbsLevel * 10;

    // Damage enemies on brief cadence
    if (Math.floor(world.time * 5) !== Math.floor((world.time - dt) * 5)) {
      for (let i = 0; i < orbCount; i++) {
        const ang = p.orbitAngle + (i * Math.PI * 2) / orbCount;
        const ox = p.x + Math.cos(ang) * orbitR;
        const oy = p.y + Math.sin(ang) * orbitR;
        for (const e of world.enemies) {
          if (circlesOverlap(ox, oy, 15, e.x, e.y, e.radius)) {
            const dx = e.x - p.x;
            const dy = e.y - p.y;
            const len = Math.hypot(dx, dy) || 1;
            cb.damageEnemy(e, orbDamage, false, (dx / len) * 140, (dy / len) * 140, false);
            spawnParticles(world, ox, oy, 4, COLORS.violet, { speedMax: 120 });
          }
        }
      }
    }
  }
}

function fireGuitarNotes(
  world: WorldState,
  beatClock: BeatClock,
  cb: CombatCallbacks,
): void {
  const p = world.player;
  const onBeat = beatClock.isOnBeat(p.stats.beatWindowBonusMs);
  p.shotCounter += 1;
  p.strumRecoil = 1;

  if (onBeat) {
    world.onBeatFlash = 1;
    p.onBeatStreak += 1;
    world.runStats.onBeatHits += 1;
  } else {
    p.onBeatStreak = 0;
  }

  cb.audio.playGuitarNote(onBeat);

  // Spawn notes from the guitar headstock tip in aim direction
  const muzzleDist = 34;
  const mx = p.x + Math.cos(p.aimAngle) * muzzleDist;
  const my = p.y + Math.sin(p.aimAngle) * muzzleDist + 4;

  const totalNotes = 1 + p.stats.extraNotes * 2;
  const spreadStep = 0.14;
  const baseDamage = Math.round(p.stats.damage * (onBeat ? p.stats.onBeatBonusMult : 1));
  const noteColors = onBeat
    ? [COLORS.gold, '#fff199', COLORS.cyan]
    : [COLORS.cyan, COLORS.magenta, COLORS.lime, COLORS.orange];

  for (let i = 0; i < totalNotes; i++) {
    const offsetIndex = i - (totalNotes - 1) * 0.5;
    const ang = p.aimAngle + offsetIndex * spreadStep;
    const col = noteColors[(p.shotCounter + i) % noteColors.length];

    world.projectiles.push({
      id: world.nextEntityId++,
      owner: 'player',
      kind: 'guitar_note',
      x: mx,
      y: my,
      vx: Math.cos(ang) * p.stats.projectileSpeed,
      vy: Math.sin(ang) * p.stats.projectileSpeed,
      radius: onBeat ? 14 : 11,
      damage: baseDamage,
      color: col,
      glowColor: onBeat ? COLORS.gold : col,
      life: 1.35,
      maxLife: 1.35,
      pierceLeft: p.stats.pierce,
      bouncesLeft: p.stats.bounces,
      hitEntityIds: [],
      onBeat,
      distortionDps: p.stats.distortionDps,
      noteGlyph: (p.shotCounter + i) % 2 === 0 ? 'eighth' : 'beamed',
      rotation: world.time * 4 + i,
      spinSpeed: 8,
    });
  }

  spawnParticles(world, mx, my, onBeat ? 6 : 3, onBeat ? COLORS.gold : COLORS.cyan, {
    speedMin: 40,
    speedMax: 150,
    sizeMin: 3,
    sizeMax: 6,
    lifeMin: 0.12,
    lifeMax: 0.25,
    shape: 'spark',
  });

  // Layered Brass Trumpet upgrade: every Nth shot blasts a piercing golden wave!
  if (p.stats.brassTrumpetLevel > 0) {
    const cadence = Math.max(3, 6 - p.stats.brassTrumpetLevel);
    if (p.shotCounter % cadence === 0) {
      cb.audio.playTrumpetBlast();
      cb.camera.addShake(0.18, cb.shakeScale);
      const waveDamage = Math.round(
        (p.stats.damage * (1.7 + p.stats.brassTrumpetLevel * 0.45)) *
          (onBeat ? p.stats.onBeatBonusMult : 1),
      );
      world.projectiles.push({
        id: world.nextEntityId++,
        owner: 'player',
        kind: 'trumpet_wave',
        x: mx,
        y: my,
        vx: Math.cos(p.aimAngle) * 620,
        vy: Math.sin(p.aimAngle) * 620,
        radius: 28 + p.stats.brassTrumpetLevel * 7,
        damage: waveDamage,
        color: COLORS.gold,
        glowColor: COLORS.warmAmber,
        life: 0.72,
        maxLife: 0.72,
        pierceLeft: 6,
        bouncesLeft: 0,
        hitEntityIds: [],
        onBeat,
        distortionDps: p.stats.distortionDps,
        rotation: 0,
        spinSpeed: 0,
      });
    }
  }
}

function firePowerChordSpecial(
  world: WorldState,
  beatClock: BeatClock,
  cb: CombatCallbacks,
): void {
  const p = world.player;
  const onBeat = beatClock.isOnBeat(p.stats.beatWindowBonusMs);
  p.specialCooldownTimer = p.stats.specialCooldown;
  p.strumRecoil = 1.4;

  cb.audio.playPowerChord();
  cb.camera.addShake(onBeat ? 0.55 : 0.4, cb.shakeScale);

  if (onBeat) {
    world.onBeatFlash = 1;
    spawnFloatingText(world, p.x, p.y - 46, 'PERFECT POWER CHORD!', COLORS.gold, 1.15, true);
  } else {
    spawnFloatingText(world, p.x, p.y - 42, 'POWER CHORD!', COLORS.magenta, 1.0, true);
  }

  spawnShockwaveRing(world, p.x, p.y, 20, 420, onBeat ? COLORS.gold : COLORS.magenta, 0.32);

  // Fire a 5-wave wide sonic blast cone toward aim
  const waveCount = 5;
  const dmg = Math.round((p.stats.damage * 2.4) * (onBeat ? p.stats.onBeatBonusMult : 1));
  for (let i = 0; i < waveCount; i++) {
    const ang = p.aimAngle + (i - 2) * 0.22;
    const col = i % 2 === 0 ? COLORS.magenta : COLORS.cyan;
    world.projectiles.push({
      id: world.nextEntityId++,
      owner: 'player',
      kind: 'power_chord',
      x: p.x + Math.cos(ang) * 26,
      y: p.y + Math.sin(ang) * 26,
      vx: Math.cos(ang) * 690,
      vy: Math.sin(ang) * 690,
      radius: 30,
      damage: dmg,
      color: onBeat ? COLORS.gold : col,
      glowColor: onBeat ? COLORS.gold : col,
      life: 0.62,
      maxLife: 0.62,
      pierceLeft: 8,
      bouncesLeft: 1,
      hitEntityIds: [],
      onBeat,
      distortionDps: Math.max(p.stats.distortionDps, 12),
      rotation: 0,
      spinSpeed: 0,
    });
  }

  // Crash Cymbal upgrade: launches spinning metallic cymbal boomerang(s)!
  if (p.stats.crashCymbalLevel > 0) {
    cb.audio.playCymbalCrash();
    const count = p.stats.crashCymbalLevel;
    for (let i = 0; i < count; i++) {
      const ang = p.aimAngle + (i - (count - 1) * 0.5) * 0.45;
      world.projectiles.push({
        id: world.nextEntityId++,
        owner: 'player',
        kind: 'cymbal_boomerang',
        x: p.x + Math.cos(ang) * 30,
        y: p.y + Math.sin(ang) * 30,
        vx: Math.cos(ang) * 580,
        vy: Math.sin(ang) * 580,
        radius: 20,
        damage: Math.round(p.stats.damage * 1.9),
        color: COLORS.gold,
        glowColor: COLORS.warmAmber,
        life: 1.8,
        maxLife: 1.8,
        pierceLeft: 99,
        bouncesLeft: 0,
        hitEntityIds: [],
        onBeat,
        distortionDps: 0,
        rotation: 0,
        spinSpeed: 18,
        returning: false,
      });
    }
  }
}

export function damagePlayer(
  world: WorldState,
  amount: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): boolean {
  const p = world.player;
  if (p.invulnTimer > 0 || p.hp <= 0) return false;

  // Encore Shield absorbs a free hit!
  if (p.shieldCharges > 0) {
    p.shieldCharges -= 1;
    p.invulnTimer = 0.7;
    spawnShockwaveRing(world, p.x, p.y, 30, 320, COLORS.cyan, 0.28);
    spawnFloatingText(world, p.x, p.y - 40, 'SHIELD BLOCKED!', COLORS.cyan, 1.0, true);
    audio.playUpgradeChime();
    return false;
  }

  p.hp = Math.max(0, p.hp - amount);
  p.invulnTimer = 0.72;
  p.hitFlashTimer = 0.2;
  p.onBeatStreak = 0;
  audio.playPlayerHurt();
  camera.addShake(0.5, shakeScale);
  spawnParticles(world, p.x, p.y, 12, COLORS.crimson, { speedMax: 240 });
  spawnFloatingText(world, p.x, p.y - 36, `-${amount}`, COLORS.crimson, 1.05, true);
  return true;
}
