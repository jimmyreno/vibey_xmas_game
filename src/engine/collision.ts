import { ARENA_HEIGHT, ARENA_WALL_MARGIN, ARENA_WIDTH } from '../game/constants';
import type { Pillar, Vec2 } from '../game/types';

export interface CircleAabbHit {
  hit: boolean;
  pushX: number;
  pushY: number;
  normalX: number;
  normalY: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): boolean {
  const r = ar + br;
  return distSq(ax, ay, bx, by) <= r * r;
}

export function resolveCircleAabb(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): CircleAabbHit {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const minX = rx - halfW;
  const maxX = rx + halfW;
  const minY = ry - halfH;
  const maxY = ry + halfH;

  const closestX = clamp(cx, minX, maxX);
  const closestY = clamp(cy, minY, maxY);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const dSq = dx * dx + dy * dy;

  if (dSq >= radius * radius) {
    return { hit: false, pushX: 0, pushY: 0, normalX: 0, normalY: 0 };
  }

  if (dSq > 1e-6) {
    const d = Math.sqrt(dSq);
    const nx = dx / d;
    const ny = dy / d;
    const overlap = radius - d;
    return {
      hit: true,
      pushX: nx * overlap,
      pushY: ny * overlap,
      normalX: nx,
      normalY: ny,
    };
  }

  // Center is inside AABB — push along shallowest axis
  const penLeft = cx - minX;
  const penRight = maxX - cx;
  const penTop = cy - minY;
  const penBottom = maxY - cy;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) {
    return { hit: true, pushX: -(penLeft + radius), pushY: 0, normalX: -1, normalY: 0 };
  }
  if (minPen === penRight) {
    return { hit: true, pushX: penRight + radius, pushY: 0, normalX: 1, normalY: 0 };
  }
  if (minPen === penTop) {
    return { hit: true, pushX: 0, pushY: -(penTop + radius), normalX: 0, normalY: -1 };
  }
  return { hit: true, pushX: 0, pushY: penBottom + radius, normalX: 0, normalY: 1 };
}

export function resolveEntityAgainstPillars(
  pos: Vec2,
  radius: number,
  pillars: Pillar[],
): boolean {
  let collided = false;
  for (const pillar of pillars) {
    if (pillar.destructible && pillar.hp <= 0) continue;
    const res = resolveCircleAabb(
      pos.x,
      pos.y,
      radius,
      pillar.x,
      pillar.y,
      pillar.w,
      pillar.h,
    );
    if (res.hit) {
      pos.x += res.pushX;
      pos.y += res.pushY;
      collided = true;
    }
  }
  return collided;
}

export function clampToArena(pos: Vec2, radius: number): { hitX: boolean; hitY: boolean } {
  const minX = ARENA_WALL_MARGIN + radius;
  const maxX = ARENA_WIDTH - ARENA_WALL_MARGIN - radius;
  const minY = ARENA_WALL_MARGIN + radius;
  const maxY = ARENA_HEIGHT - ARENA_WALL_MARGIN - radius;

  let hitX = false;
  let hitY = false;

  if (pos.x < minX) {
    pos.x = minX;
    hitX = true;
  } else if (pos.x > maxX) {
    pos.x = maxX;
    hitX = true;
  }

  if (pos.y < minY) {
    pos.y = minY;
    hitY = true;
  } else if (pos.y > maxY) {
    pos.y = maxY;
    hitY = true;
  }

  return { hitX, hitY };
}

export function reflectVelocity(
  vx: number,
  vy: number,
  nx: number,
  ny: number,
): Vec2 {
  const dot = vx * nx + vy * ny;
  return {
    x: vx - 2 * dot * nx,
    y: vy - 2 * dot * ny,
  };
}
