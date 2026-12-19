import type { MusicalAudioEngine } from '../audio/sfxSynth';
import type { Camera } from '../engine/camera';
import {
  circlesOverlap,
  clampToArena,
  dist,
  reflectVelocity,
  resolveCircleAabb,
} from '../engine/collision';
import { COLORS } from './constants';
import { damageEnemy } from './enemies';
import { damagePlayer } from './player';
import type { Pillar, WorldState } from './types';
import { spawnFloatingText, spawnParticles, spawnShockwaveRing } from './vfxHelpers';

export function updateProjectilesAndHazards(
  world: WorldState,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  updateProjectiles(world, dt, audio, camera, shakeScale);
  updateHazards(world, dt, audio, camera, shakeScale);

  for (const pillar of world.pillars) {
    pillar.hitFlashTimer = Math.max(0, pillar.hitFlashTimer - dt);
  }
}

function updateProjectiles(
  world: WorldState,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  const player = world.player;

  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const proj = world.projectiles[i];
    proj.life -= dt;
    if (proj.life <= 0) {
      world.projectiles.splice(i, 1);
      continue;
    }

    // Boomerang steering (Timmy's Crash Cymbal & Angry Old Lady's Spinning Cane!)
    if (proj.kind === 'cymbal_boomerang' || proj.kind === 'cane_boomerang') {
      const elapsed = proj.maxLife - proj.life;
      if (elapsed > 0.45) {
        proj.returning = true;
      }
      if (proj.returning) {
        let tx = player.x;
        let ty = player.y;
        if (proj.owner === 'enemy' && proj.returnOwnerId !== undefined) {
          const boss = world.enemies.find((e) => e.id === proj.returnOwnerId);
          if (boss) {
            tx = boss.x;
            ty = boss.y;
          }
        }
        const dx = tx - proj.x;
        const dy = ty - proj.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 36) {
          world.projectiles.splice(i, 1);
          continue;
        }
        const desiredSpeed = proj.kind === 'cymbal_boomerang' ? 680 : 540;
        proj.vx += ((dx / d) * desiredSpeed - proj.vx) * Math.min(1, dt * 6.5);
        proj.vy += ((dy / d) * desiredSpeed - proj.vy) * Math.min(1, dt * 6.5);
      }
    }

    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    proj.rotation += proj.spinSpeed * dt;

    // Arena boundary collision / Reverb Chamber bounce
    const wallHit = clampToArena(proj, proj.radius);
    if (wallHit.hitX || wallHit.hitY) {
      if (proj.bouncesLeft > 0) {
        proj.bouncesLeft -= 1;
        if (wallHit.hitX) proj.vx = -proj.vx;
        if (wallHit.hitY) proj.vy = -proj.vy;
        spawnParticles(world, proj.x, proj.y, 4, proj.color, { speedMax: 120 });
      } else if (proj.kind !== 'cymbal_boomerang' && proj.kind !== 'cane_boomerang') {
        spawnParticles(world, proj.x, proj.y, 4, proj.color, { speedMax: 110 });
        world.projectiles.splice(i, 1);
        continue;
      }
    }

    // Pillar / Destructible Amp collision
    let destroyedByPillar = false;
    for (const pillar of world.pillars) {
      if (pillar.destructible && pillar.hp <= 0) continue;
      const hit = resolveCircleAabb(
        proj.x,
        proj.y,
        proj.radius,
        pillar.x,
        pillar.y,
        pillar.w,
        pillar.h,
      );
      if (hit.hit) {
        if (pillar.destructible && proj.owner === 'player') {
          damageDestructibleAmp(world, pillar, proj.damage, audio, camera, shakeScale);
        }

        if (proj.kind === 'cymbal_boomerang' || proj.kind === 'cane_boomerang') {
          // Boomerangs fly right over props
          continue;
        }

        if (proj.bouncesLeft > 0) {
          proj.bouncesLeft -= 1;
          proj.x += hit.pushX;
          proj.y += hit.pushY;
          const refl = reflectVelocity(proj.vx, proj.vy, hit.normalX, hit.normalY);
          proj.vx = refl.x;
          proj.vy = refl.y;
          spawnParticles(world, proj.x, proj.y, 4, proj.color, { speedMax: 130 });
        } else {
          spawnParticles(world, proj.x, proj.y, 5, proj.color, { speedMax: 140 });
          destroyedByPillar = true;
        }
        break;
      }
    }

    if (destroyedByPillar) {
      world.projectiles.splice(i, 1);
      continue;
    }

    // Entity hits
    if (proj.owner === 'player') {
      let consumed = false;
      for (let j = world.enemies.length - 1; j >= 0; j--) {
        const enemy = world.enemies[j];
        if (proj.hitEntityIds.includes(enemy.id)) continue;
        if (circlesOverlap(proj.x, proj.y, proj.radius, enemy.x, enemy.y, enemy.radius)) {
          proj.hitEntityIds.push(enemy.id);
          const speed = Math.hypot(proj.vx, proj.vy) || 1;
          const knockMag = proj.kind === 'power_chord' ? 240 : proj.kind === 'trumpet_wave' ? 190 : 110;
          if (proj.distortionDps > 0) {
            enemy.distortionTimer = 3.0;
            enemy.distortionDps = Math.max(enemy.distortionDps, proj.distortionDps);
          }

          damageEnemy(
            world,
            enemy,
            proj.damage,
            proj.onBeat,
            (proj.vx / speed) * knockMag,
            (proj.vy / speed) * knockMag,
            audio,
            camera,
            shakeScale,
            proj.kind === 'guitar_note',
          );

          // Pocket Groove bonus: on-beat guitar shots create a tiny colored-light splash
          if (proj.onBeat && player.stats.beatWindowBonusMs > 0 && proj.kind === 'guitar_note') {
            spawnShockwaveRing(world, proj.x, proj.y, 12, 180, COLORS.gold, 0.2);
          }

          if (proj.pierceLeft > 0) {
            proj.pierceLeft -= 1;
          } else {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        world.projectiles.splice(i, 1);
      }
    } else {
      // Enemy projectile hitting Timmy
      if (circlesOverlap(proj.x, proj.y, proj.radius, player.x, player.y, player.radius)) {
        damagePlayer(world, proj.damage, audio, camera, shakeScale);
        if (proj.kind !== 'cane_boomerang') {
          world.projectiles.splice(i, 1);
        }
      }
    }
  }
}

function damageDestructibleAmp(
  world: WorldState,
  pillar: Pillar,
  amount: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  pillar.hp -= amount;
  pillar.hitFlashTimer = 0.1;
  spawnParticles(world, pillar.x, pillar.y, 4, pillar.accentColor, { speedMax: 160, shape: 'spark' });

  if (pillar.hp <= 0) {
    // Combo Amp explodes in a booming colored shockwave that damages nearby enemies!
    audio.playAmpExplosion();
    camera.addShake(0.45, shakeScale);
    spawnShockwaveRing(world, pillar.x, pillar.y, 24, 520, pillar.accentColor, 0.36);
    spawnParticles(world, pillar.x, pillar.y, 18, pillar.accentColor, {
      speedMin: 90,
      speedMax: 320,
      shape: 'spark',
    });
    spawnFloatingText(world, pillar.x, pillar.y - 24, 'AMP BLAST!', pillar.accentColor, 1.1, true);

    const blastR = 190;
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const enemy = world.enemies[j];
      const d = dist(pillar.x, pillar.y, enemy.x, enemy.y);
      if (d <= blastR + enemy.radius) {
        const nx = (enemy.x - pillar.x) / (d || 1);
        const ny = (enemy.y - pillar.y) / (d || 1);
        damageEnemy(world, enemy, 55, true, nx * 290, ny * 290, audio, camera, shakeScale, false);
      }
    }
  }
}

function updateHazards(
  world: WorldState,
  dt: number,
  audio: MusicalAudioEngine,
  camera: Camera,
  shakeScale: number,
): void {
  const player = world.player;

  for (let i = world.hazards.length - 1; i >= 0; i--) {
    const h = world.hazards[i];
    h.elapsed += dt;
    const totalLife = h.telegraphDuration + h.activeDuration;
    if (h.elapsed >= totalLife) {
      world.hazards.splice(i, 1);
      continue;
    }

    if (h.elapsed < h.telegraphDuration) {
      continue;
    }

    const activeProgress = (h.elapsed - h.telegraphDuration) / Math.max(0.01, h.activeDuration);

    if (h.kind === 'quake_ring') {
      // Expanding ring shockwave — Timmy can dash through with i-frames!
      const prevR = h.radius;
      h.radius = 45 + (h.maxRadius - 45) * activeProgress;
      const d = dist(h.x, h.y, player.x, player.y);
      const bandMin = Math.min(prevR, h.radius) - 18;
      const bandMax = Math.max(prevR, h.radius) + 18;
      if (!h.hasTriggeredHit && d >= bandMin && d <= bandMax) {
        if (damagePlayer(world, h.damage, audio, camera, shakeScale)) {
          h.hasTriggeredHit = true;
        }
      }
    } else if (h.kind === 'silence_zone') {
      // Old Lady's "SHHH!" silence puddle dampens fire rate while stood in
      if (dist(h.x, h.y, player.x, player.y) <= h.radius + player.radius * 0.5) {
        player.silenceSlowTimer = 0.25;
      }
    } else {
      // Static/burn damage puddle
      if (dist(h.x, h.y, player.x, player.y) <= h.radius) {
        damagePlayer(world, h.damage, audio, camera, shakeScale);
      }
    }
  }
}
