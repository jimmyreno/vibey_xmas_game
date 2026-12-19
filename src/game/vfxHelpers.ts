import { COLORS } from './constants';
import type { WorldState } from './types';

export function spawnParticles(
  world: WorldState,
  x: number,
  y: number,
  count: number,
  color: string,
  opts?: {
    speedMin?: number;
    speedMax?: number;
    sizeMin?: number;
    sizeMax?: number;
    lifeMin?: number;
    lifeMax?: number;
    shape?: 'circle' | 'spark' | 'note' | 'square';
  },
): void {
  const speedMin = opts?.speedMin ?? 70;
  const speedMax = opts?.speedMax ?? 260;
  const sizeMin = opts?.sizeMin ?? 4;
  const sizeMax = opts?.sizeMax ?? 9;
  const lifeMin = opts?.lifeMin ?? 0.2;
  const lifeMax = opts?.lifeMax ?? 0.52;
  const shape = opts?.shape ?? 'circle';

  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
    world.particles.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      alpha: 1,
      life: maxLife,
      maxLife,
      shape,
      rotation: ang,
      spin: (Math.random() - 0.5) * 8,
    });
  }
}

export function spawnShockwaveRing(
  world: WorldState,
  x: number,
  y: number,
  initialRadius: number,
  expandRate: number,
  color: string,
  duration = 0.34,
): void {
  world.particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    size: initialRadius,
    color,
    alpha: 0.95,
    life: duration,
    maxLife: duration,
    shape: 'ring',
    ringExpandRate: expandRate,
  });
}

export function spawnFloatingText(
  world: WorldState,
  x: number,
  y: number,
  text: string,
  color = '#ffffff',
  scale = 1,
  bold = false,
): void {
  world.floatingTexts.push({
    x: x + (Math.random() - 0.5) * 16,
    y,
    vy: -56,
    text,
    color,
    scale,
    life: 0.72,
    maxLife: 0.72,
    bold,
  });
}

export function spawnComicCallout(
  world: WorldState,
  entityId: number,
  x: number,
  y: number,
  text: string,
  duration = 2.6,
  enraged = false,
): void {
  // Replace any active callout from the same entity so bubbles don't stack
  world.callouts = world.callouts.filter((c) => c.entityId !== entityId);
  world.callouts.push({
    entityId,
    x,
    y,
    text,
    life: duration,
    maxLife: duration,
    enraged,
  });
}

export function spawnLightningArc(
  world: WorldState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = COLORS.cyan,
): void {
  world.lightningArcs.push({
    x1,
    y1,
    x2,
    y2,
    color,
    life: 0.16,
    maxLife: 0.16,
  });
}

export function updateVfx(world: WorldState, dt: number): void {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    if (p.shape === 'ring' && p.ringExpandRate) {
      p.size += p.ringExpandRate * dt;
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      if (p.rotation !== undefined && p.spin !== undefined) {
        p.rotation += p.spin * dt;
      }
    }
  }

  for (let i = world.lightningArcs.length - 1; i >= 0; i--) {
    world.lightningArcs[i].life -= dt;
    if (world.lightningArcs[i].life <= 0) {
      world.lightningArcs.splice(i, 1);
    }
  }

  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    const ft = world.floatingTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    ft.vy *= 0.94;
    if (ft.life <= 0) {
      world.floatingTexts.splice(i, 1);
    }
  }

  for (let i = world.callouts.length - 1; i >= 0; i--) {
    const c = world.callouts[i];
    c.life -= dt;
    // Follow the speaking boss smoothly
    const speaker = world.enemies.find((e) => e.id === c.entityId);
    if (speaker) {
      c.x = speaker.x;
      c.y = speaker.y - speaker.radius - 18;
    }
    if (c.life <= 0 || !speaker) {
      world.callouts.splice(i, 1);
    }
  }
}
