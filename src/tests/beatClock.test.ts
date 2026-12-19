import { describe, expect, it } from 'vitest';
import { BeatClock } from '../audio/beatClock';

describe('BeatClock', () => {
  it('triggers beat ticks accurately at 120 BPM (0.5s per beat)', () => {
    const clock = new BeatClock(120);
    expect(clock.getBeatIntervalSec()).toBeCloseTo(0.5, 5);

    expect(clock.update(0.25)).toBe(false);
    expect(clock.getBeatIndex()).toBe(0);

    expect(clock.update(0.25)).toBe(true);
    expect(clock.getBeatIndex()).toBe(1);
  });

  it('detects on-beat hits near boundaries and off-beat at mid-beat', () => {
    const clock = new BeatClock(120); // 500ms interval
    // Right after beat boundary (40ms): on-beat
    clock.update(0.04);
    expect(clock.isOnBeat(0)).toBe(true);

    // Mid-beat (250ms from both boundaries): off-beat
    clock.update(0.21);
    expect(clock.isOnBeat(0)).toBe(false);

    // With large Pocket Groove bonus window (+150ms -> 265ms total): now on-beat
    expect(clock.isOnBeat(150)).toBe(true);
  });

  it('preserves beat phase when ramping BPM across waves', () => {
    const clock = new BeatClock(120);
    clock.update(0.25); // phase 0.5
    clock.setBpm(150);
    expect(clock.getPhase()).toBeCloseTo(0.5, 4);
  });
});
