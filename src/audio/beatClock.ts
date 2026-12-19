import { BASE_BEAT_WINDOW_MS } from '../game/constants';

export class BeatClock {
  private bpm = 112;
  private elapsedInBeat = 0;
  private totalBeats = 0;

  constructor(initialBpm = 112) {
    this.bpm = Math.max(60, initialBpm);
  }

  getBpm(): number {
    return this.bpm;
  }

  setBpm(newBpm: number): void {
    const clamped = Math.max(60, Math.min(200, newBpm));
    const oldInterval = this.getBeatIntervalSec();
    const phase = oldInterval > 0 ? this.elapsedInBeat / oldInterval : 0;
    this.bpm = clamped;
    this.elapsedInBeat = phase * this.getBeatIntervalSec();
  }

  reset(initialBpm = 112): void {
    this.bpm = Math.max(60, initialBpm);
    this.elapsedInBeat = 0;
    this.totalBeats = 0;
  }

  getBeatIntervalSec(): number {
    return 60 / this.bpm;
  }

  /**
   * Advances the beat clock by dt seconds.
   * Returns true if a beat boundary was crossed this step.
   */
  update(dt: number): boolean {
    const interval = this.getBeatIntervalSec();
    this.elapsedInBeat += dt;
    if (this.elapsedInBeat >= interval) {
      this.elapsedInBeat -= interval;
      this.totalBeats += 1;
      return true;
    }
    return false;
  }

  getBeatIndex(): number {
    return this.totalBeats;
  }

  /** Returns normalized phase in [0, 1) within the current beat. */
  getPhase(): number {
    return this.elapsedInBeat / this.getBeatIntervalSec();
  }

  /** Returns distance in milliseconds to the nearest beat boundary. */
  getDistanceToBeatMs(): number {
    const interval = this.getBeatIntervalSec();
    const distSec = Math.min(this.elapsedInBeat, interval - this.elapsedInBeat);
    return distSec * 1000;
  }

  /**
   * Evaluates whether the current moment falls inside the optional On-Beat bonus window.
   */
  isOnBeat(bonusWindowMs = 0): boolean {
    const allowedMs = BASE_BEAT_WINDOW_MS + bonusWindowMs;
    return this.getDistanceToBeatMs() <= allowedMs;
  }
}
