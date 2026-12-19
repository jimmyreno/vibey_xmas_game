import type { MusicalAudioEngine } from '../audio/sfxSynth';
import type { Camera } from '../engine/camera';
import {
  circlesOverlap,
  clampToArena,
  dist,
  resolveEntityAgainstPillars,
} from '../engine/collision';
import { COLORS } from './constants';
import { updateAngryOldLady } from './bosses/angryOldLady';
import { updateHeadphoneMonster } from './bosses/headphoneMonster';
import { damagePlayer } from './player';
import type { Enemy, EnemyKind, WorldState } from './types';
import {
  spawnFloatingText,
  spawnLightningArc,
  spawnParticles,
  spawnShockwaveRing,
} from './vfxHelpers';

export function spawnMinion(
  world: WorldState,
  kind: Exclude<EnemyKind, 'boss_headphone' | 'boss_old_lady'>,
  x: number,
  y: number,
  waveNumber: number,
): Enemy {
  const waveMult = 1 + (waveNumber - 1) * 0.14;
  let hp = 36;
  let speed = 155;
  let radius = 19;
  let damage = 10;
  let score = 35;
  let color = COLORS.magenta;
  let accent = COLORS.cyan;
  let name = 'Static Gremlin';

  switch (kind) {
    case 'static_gremlin':
      hp = Math.round(34 * waveMult);
      speed = 192 + waveNumber * 4;
      radius = 18;
      damage = 10;
      score = 35;
      color = '#ff4d8d';
      accent = COLORS.cyan;
      name = 'Static Gremlin';
      break;
    case 'earplug_drone':
      hp = Math.round(48 * waveMult);
      speed = 115;
      radius = 20;
      damage = 12;
      score = 50;
      color = '#3b2e5a';
      accent = COLORS.crimson;
      name = 'Earplug Drone';
      break;
    case 'metronome_sniper':
      hp = Math.round(44 * waveMult);
      speed = 100;
      radius = 21;
      damage = 15;
      score = 65;
      color = '#4a3560';
      accent = COLORS.gold;
      name = 'Metronome Sniper';
      break;
    case 'feedback_charger':
      hp = Math.round(66 * waveMult);
      speed = 138;
      radius = 23;
      damage = 16;
      score = 75;
      color = '#702b46';
      accent = COLORS.orange;
      name = 'Feedback Charger';
      break;
    case 'hush_phantom':
      hp = Math.round(52 * waveMult);
      speed = 152;
      radius = 21;
      damage = 13;
      score = 65;
      color = '#6338a8';
      accent = COLORS.silencePurple;
      name = 'Hush Phantom';
      break;
    case 'broken_record':
      hp = Math.round(58 * waveMult);
      speed = 235;
      radius = 21;
      damage = 14;
      score = 70;
      color = COLORS.crimson;
      accent = COLORS.gold;
      name = 'Broken Record';
      break;
    case 'complaint_drone':
      hp = Math.round(68 * waveMult);
      speed = 118;
      radius = 22;
      damage = 14;
      score = 80;
      color = '#4c2c52';
      accent = COLORS.warmAmber;
      name = 'Complaint Drone';
      break;
    case 'sub_bruiser':
      hp = Math.round(115 * waveMult);
      speed = 104;
      radius = 29;
      damage = 20;
      score = 110;
      color = '#332b4f';
      accent = COLORS.orange;
      name = 'Heavy Sub-Bruiser';
      break;
  }

  const angle = Math.random() * Math.PI * 2;
  const enemy: Enemy = {
    id: world.nextEntityId++,
    kind,
    isBoss: false,
    name,
    x,
    y,
    vx: kind === 'broken_record' ? Math.cos(angle) * speed : 0,
    vy: kind === 'broken_record' ? Math.sin(angle) * speed : 0,
    radius,
    hp,
    maxHp: hp,
    speed,
    contactDamage: damage,
    scoreValue: score,
    color,
    accentColor: accent,
    hitFlashTimer: 0,
    distortionTimer: 0,
    distortionDps: 0,
    facing: 1,
    animTime: Math.random() * 6,
    aiTimer: 0,
    aiPhase: 0,
    attackCooldown: 1.0 + Math.random() * 1.1,
    secondaryCooldown: 2.5,
    tertiaryCooldown: 4.0,
    state: 'chase',
    targetX: world.player.x,
    targetY: world.player.y,
    enraged: false,
    waveTier: waveNumber,
    calloutCooldown: 0,
    spotlightPhase: 0,
  };

  world.enemies.push(enemy);
  spawnParticles(world, x, y, 7, accent, { speedMax: 140 });
  return enemy;
}

export function updateEnemies(
  world: WorldState,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  const p = world.player;

  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    e.animTime += dt;

    // Distortion Amp DoT tick
    if (e.distortionTimer > 0) {
      e.distortionTimer -= dt;
      e.hp -= e.distortionDps * dt;
      if (e.hp <= 0) {
        killEnemy(world, e, audio, camera, shakeScale);
        continue;
      }
    }

    if (e.kind === 'boss_headphone') {
      updateHeadphoneMonster(world, e, dt, audio, camera, shakeScale, (kind, sx, sy) => {
        spawnMinion(world, kind, sx, sy, world.wave.waveNumber);
      });
    } else if (e.kind === 'boss_old_lady') {
      updateAngryOldLady(world, e, dt, audio, camera, shakeScale, (kind, sx, sy) => {
        spawnMinion(world, kind, sx, sy, world.wave.waveNumber);
      });
    } else {
      updateMinionAi(world, e, dt, audio);
    }

    // Contact damage against Timmy
    if (circlesOverlap(e.x, e.y, e.radius * 0.88, p.x, p.y, p.radius)) {
      damagePlayer(world, e.contactDamage, audio, camera, shakeScale);
    }
  }

  // Soft enemy-enemy separation so swarms stay readable
  for (let i = 0; i < world.enemies.length; i++) {
    const a = world.enemies[i];
    for (let j = i + 1; j < world.enemies.length; j++) {
      const b = world.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.radius + b.radius;
      if (d > 0.01 && d < minD) {
        const push = (minD - d) * 0.35;
        const nx = dx / d;
        const ny = dy / d;
        if (!a.isBoss) {
          a.x -= nx * push;
          a.y -= ny * push;
        }
        if (!b.isBoss) {
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
}

function updateMinionAi(
  world: WorldState,
  e: Enemy,
  dt: number,
  audio: MusicalAudioEngine,
): void {
  const p = world.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.facing = dx >= 0 ? 1 : -1;
  e.attackCooldown -= dt;

  switch (e.kind) {
    case 'static_gremlin':
    case 'hush_phantom': {
      e.vx += ((dx / d) * e.speed - e.vx) * Math.min(1, dt * 6);
      e.vy += ((dy / d) * e.speed - e.vy) * Math.min(1, dt * 6);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      break;
    }

    case 'broken_record': {
      // High-speed bouncing vinyl disc that subtly curves toward Timmy
      const curSpeed = Math.hypot(e.vx, e.vy) || e.speed;
      const desiredX = (dx / d) * e.speed;
      const desiredY = (dy / d) * e.speed;
      e.vx += (desiredX - e.vx) * dt * 0.8;
      e.vy += (desiredY - e.vy) * dt * 0.8;
      const nLen = Math.hypot(e.vx, e.vy) || 1;
      e.vx = (e.vx / nLen) * curSpeed;
      e.vy = (e.vy / nLen) * curSpeed;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const hitWall = clampToArena(e, e.radius);
      if (hitWall.hitX) e.vx = -e.vx;
      if (hitWall.hitY) e.vy = -e.vy;
      if (resolveEntityAgainstPillars(e, e.radius, world.pillars)) {
        e.vx = -e.vx;
        e.vy = -e.vy;
      }
      return;
    }

    case 'earplug_drone':
    case 'complaint_drone': {
      // Strafe at mid-range and fire noise pellets
      const preferredDist = 310;
      const radial = d > preferredDist + 40 ? 1 : d < preferredDist - 40 ? -0.7 : 0;
      const strafeX = -dy / d;
      const strafeY = dx / d;
      const tx = (dx / d) * radial * e.speed + strafeX * e.speed * 0.55;
      const ty = (dy / d) * radial * e.speed + strafeY * e.speed * 0.55;
      e.vx += (tx - e.vx) * Math.min(1, dt * 4.5);
      e.vy += (ty - e.vy) * Math.min(1, dt * 4.5);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.attackCooldown <= 0 && d < 640) {
        e.attackCooldown = e.kind === 'complaint_drone' ? 1.85 : 2.15;
        const baseAng = Math.atan2(dy, dx);
        const offsets = e.kind === 'complaint_drone' ? [-0.22, 0, 0.22] : [0];
        for (const off of offsets) {
          const ang = baseAng + off;
          world.projectiles.push({
            id: world.nextEntityId++,
            owner: 'enemy',
            kind: 'enemy_pellet',
            x: e.x + Math.cos(ang) * e.radius,
            y: e.y + Math.sin(ang) * e.radius,
            vx: Math.cos(ang) * 310,
            vy: Math.sin(ang) * 310,
            radius: 8,
            damage: 12,
            color: e.accentColor,
            glowColor: e.accentColor,
            life: 2.3,
            maxLife: 2.3,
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
      break;
    }

    case 'metronome_sniper': {
      if (e.state === 'telegraph') {
        e.aiTimer -= dt;
        e.targetX = p.x;
        e.targetY = p.y;
        e.vx *= 0.82;
        e.vy *= 0.82;
        if (e.aiTimer <= 0) {
          e.state = 'chase';
          e.attackCooldown = 2.6;
          const ang = Math.atan2(e.targetY - e.y, e.targetX - e.x);
          world.projectiles.push({
            id: world.nextEntityId++,
            owner: 'enemy',
            kind: 'sniper_bolt',
            x: e.x + Math.cos(ang) * e.radius,
            y: e.y + Math.sin(ang) * e.radius,
            vx: Math.cos(ang) * 620,
            vy: Math.sin(ang) * 620,
            radius: 7,
            damage: 16,
            color: COLORS.crimson,
            glowColor: COLORS.crimson,
            life: 1.8,
            maxLife: 1.8,
            pierceLeft: 0,
            bouncesLeft: 0,
            hitEntityIds: [],
            onBeat: false,
            distortionDps: 0,
            rotation: 0,
            spinSpeed: 0,
          });
          audio.playEnemyHit();
        }
      } else {
        const moveSign = d > 440 ? 1 : d < 270 ? -0.8 : 0;
        e.vx += ((dx / d) * e.speed * moveSign - e.vx) * Math.min(1, dt * 4);
        e.vy += ((dy / d) * e.speed * moveSign - e.vy) * Math.min(1, dt * 4);
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        if (e.attackCooldown <= 0 && d < 720) {
          e.state = 'telegraph';
          e.aiTimer = 0.78;
          e.targetX = p.x;
          e.targetY = p.y;
        }
      }
      break;
    }

    case 'feedback_charger': {
      if (e.state === 'telegraph') {
        e.aiTimer -= dt;
        e.vx *= 0.8;
        e.vy *= 0.8;
        if (e.aiTimer <= 0) {
          e.state = 'charge';
          e.aiTimer = 0.45;
          const cdx = e.targetX - e.x;
          const cdy = e.targetY - e.y;
          const clen = Math.hypot(cdx, cdy) || 1;
          e.vx = (cdx / clen) * 540;
          e.vy = (cdy / clen) * 540;
        }
      } else if (e.state === 'charge') {
        e.aiTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.aiTimer <= 0) {
          e.state = 'chase';
          e.attackCooldown = 2.4;
        }
      } else {
        e.vx += ((dx / d) * e.speed - e.vx) * Math.min(1, dt * 5);
        e.vy += ((dy / d) * e.speed - e.vy) * Math.min(1, dt * 5);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.attackCooldown <= 0 && d < 420) {
          e.state = 'telegraph';
          e.aiTimer = 0.55;
          e.targetX = e.x + (dx / d) * 320;
          e.targetY = e.y + (dy / d) * 320;
        }
      }
      break;
    }

    case 'sub_bruiser': {
      e.vx += ((dx / d) * e.speed - e.vx) * Math.min(1, dt * 4);
      e.vy += ((dy / d) * e.speed - e.vy) * Math.min(1, dt * 4);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.attackCooldown <= 0 && d < 250) {
        e.attackCooldown = 3.2;
        world.hazards.push({
          id: world.nextEntityId++,
          kind: 'quake_ring',
          x: e.x,
          y: e.y,
          radius: e.radius,
          maxRadius: 145,
          telegraphDuration: 0.55,
          activeDuration: 0.4,
          elapsed: 0,
          damage: 16,
          color: COLORS.orange,
        });
      }
      break;
    }
  }

  resolveEntityAgainstPillars(e, e.radius, world.pillars);
  clampToArena(e, e.radius);
}

export function damageEnemy(
  world: WorldState,
  enemy: Enemy,
  amount: number,
  onBeat: boolean,
  knockX: number,
  knockY: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
  allowChain = true,
): void {
  if (enemy.hp <= 0) return;

  const finalDmg = Math.max(1, Math.round(amount));
  enemy.hp -= finalDmg;
  enemy.hitFlashTimer = 0.11;
  world.runStats.damageDealt += finalDmg;

  const kbScale = enemy.isBoss ? 0.14 : 1.0;
  enemy.vx += knockX * kbScale;
  enemy.vy += knockY * kbScale;

  audio.playEnemyHit();
  spawnParticles(world, enemy.x, enemy.y, onBeat ? 7 : 4, onBeat ? COLORS.gold : enemy.accentColor, {
    speedMax: 180,
    shape: onBeat ? 'note' : 'spark',
  });
  spawnFloatingText(
    world,
    enemy.x,
    enemy.y - enemy.radius - 6,
    onBeat ? `${finalDmg}!` : `${finalDmg}`,
    onBeat ? COLORS.gold : '#ffffff',
    onBeat ? 1.18 : 0.95,
    onBeat,
  );

  if (onBeat) {
    world.hitStopTimer = Math.max(world.hitStopTimer, 0.025);
  }

  // Keytar Arc upgrade: chain synth lightning to nearby foes!
  if (allowChain && world.player.stats.keytarArcLevel > 0) {
    const lvl = world.player.stats.keytarArcLevel;
    const maxTargets = 1 + lvl;
    const chainDamage = Math.round(finalDmg * (0.45 + lvl * 0.12));
    const candidates = world.enemies
      .filter((other) => other.id !== enemy.id && other.hp > 0 && dist(enemy.x, enemy.y, other.x, other.y) <= 240)
      .sort((a, b) => dist(enemy.x, enemy.y, a.x, a.y) - dist(enemy.x, enemy.y, b.x, b.y))
      .slice(0, maxTargets);

    if (candidates.length > 0) {
      audio.playKeytarArc();
      for (const target of candidates) {
        spawnLightningArc(world, enemy.x, enemy.y, target.x, target.y, COLORS.cyan);
        damageEnemy(world, target, chainDamage, false, 0, 0, audio, camera, shakeScale, false);
      }
    }
  }

  if (enemy.hp <= 0) {
    killEnemy(world, enemy, audio, camera, shakeScale);
  }
}

export function killEnemy(
  world: WorldState,
  enemy: Enemy,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  const idx = world.enemies.indexOf(enemy);
  if (idx === -1) return;
  world.enemies.splice(idx, 1);

  world.comboCount += 1;
  world.comboTimer = 3.2;
  const comboMult = 1 + Math.min(2.0, world.comboCount * 0.05);
  world.runStats.score += Math.round(enemy.scoreValue * comboMult);
  world.runStats.enemiesDefeated += 1;

  if (enemy.isBoss) {
    world.runStats.bossesDefeated += 1;
    world.hitStopTimer = 0.085;
    camera.addShake(0.8, shakeScale);
    audio.playAmpExplosion();
    spawnShockwaveRing(world, enemy.x, enemy.y, 35, 520, COLORS.gold, 0.5);
    spawnParticles(world, enemy.x, enemy.y, 28, enemy.accentColor, {
      speedMin: 110,
      speedMax: 380,
      sizeMin: 7,
      sizeMax: 15,
      shape: 'note',
    });
    spawnFloatingText(world, enemy.x, enemy.y - 20, `${enemy.name} DEFEATED!`, COLORS.gold, 1.3, true);
  } else {
    world.hitStopTimer = Math.max(world.hitStopTimer, 0.02);
    camera.addShake(0.14, shakeScale);
    spawnParticles(world, enemy.x, enemy.y, 11, enemy.accentColor, { speedMax: 230 });

    // Hush Phantom drops a brief "SHHH" silence zone upon death
    if (enemy.kind === 'hush_phantom') {
      world.hazards.push({
        id: world.nextEntityId++,
        kind: 'silence_zone',
        x: enemy.x,
        y: enemy.y,
        radius: 82,
        maxRadius: 82,
        telegraphDuration: 0.45,
        activeDuration: 3.0,
        elapsed: 0,
        damage: 0,
        color: COLORS.silencePurple,
        label: 'SHHH',
      });
    }
  }
}
