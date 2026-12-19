import { describe, expect, it } from 'vitest';
import {
  clampToArena,
  reflectVelocity,
  resolveCircleAabb,
} from '../engine/collision';
import { ARENA_HEIGHT, ARENA_WALL_MARGIN } from '../game/constants';

describe('collision math', () => {
  it('resolves circle overlapping an AABB pillar cleanly', () => {
    const res = resolveCircleAabb(100, 50, 20, 150, 50, 80, 80);
    // Pillar minX = 110; circle right edge = 120 -> 10px overlap to the left
    expect(res.hit).toBe(true);
    expect(res.pushX).toBeCloseTo(-10, 4);
    expect(res.pushY).toBeCloseTo(0, 4);
    expect(res.normalX).toBeCloseTo(-1, 4);
  });

  it('returns no hit when circle is outside pillar', () => {
    const res = resolveCircleAabb(50, 50, 15, 150, 50, 60, 60);
    expect(res.hit).toBe(false);
  });

  it('clamps entities inside arena walls with margin', () => {
    const pos = { x: 10, y: ARENA_HEIGHT + 50 };
    const hit = clampToArena(pos, 24);
    expect(hit.hitX).toBe(true);
    expect(hit.hitY).toBe(true);
    expect(pos.x).toBe(ARENA_WALL_MARGIN + 24);
    expect(pos.y).toBe(ARENA_HEIGHT - ARENA_WALL_MARGIN - 24);
  });

  it('reflects projectile velocity across pillar normal', () => {
    const refl = reflectVelocity(300, 100, -1, 0);
    expect(refl.x).toBeCloseTo(-300, 5);
    expect(refl.y).toBeCloseTo(100, 5);
  });
});
