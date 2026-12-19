import { FIXED_DT, MAX_FRAME_DT } from '../game/constants';

export class FixedTimestepLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;

  constructor(
    private readonly onStep: (dt: number) => void,
    private readonly onRender: (alpha: number) => void,
  ) {}

  start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.accumulator = 0;
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastTime) / 1000);
      this.lastTime = now;
      const clampedDt = Math.min(rawDt, MAX_FRAME_DT);
      this.accumulator += clampedDt;

      while (this.accumulator >= FIXED_DT) {
        this.onStep(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      this.onRender(this.accumulator / FIXED_DT);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
