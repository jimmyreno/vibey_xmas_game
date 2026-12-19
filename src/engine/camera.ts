import { ARENA_HEIGHT, ARENA_WIDTH } from '../game/constants';
import { clamp } from './collision';

export class Camera {
  x = ARENA_WIDTH * 0.5;
  y = ARENA_HEIGHT * 0.5;
  viewportWidth = 1280;
  viewportHeight = 720;
  shakeTrauma = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;
  private shakeSeed = 0;

  resize(width: number, height: number): void {
    this.viewportWidth = Math.max(320, width);
    this.viewportHeight = Math.max(240, height);
  }

  snapTo(targetX: number, targetY: number): void {
    this.x = targetX;
    this.y = targetY;
    this.clampToBounds();
  }

  addShake(amount: number, shakeScale = 1): void {
    if (shakeScale <= 0) return;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount * shakeScale);
  }

  update(
    targetX: number,
    targetY: number,
    mouseScreenX: number,
    mouseScreenY: number,
    dt: number,
    shakeScale = 1,
  ): void {
    // Subtle mouse look-ahead proportional to pointer offset from viewport center
    const offsetX = (mouseScreenX - this.viewportWidth * 0.5) * 0.16;
    const offsetY = (mouseScreenY - this.viewportHeight * 0.5) * 0.16;
    const lookX = clamp(offsetX, -130, 130);
    const lookY = clamp(offsetY, -90, 90);

    const desiredX = targetX + lookX;
    const desiredY = targetY + lookY;
    const followRate = 1 - Math.exp(-8.5 * dt);

    this.x += (desiredX - this.x) * followRate;
    this.y += (desiredY - this.y) * followRate;
    this.clampToBounds();

    // Update trauma screen shake
    if (this.shakeTrauma > 0) {
      this.shakeSeed += dt * 48;
      const intensity = this.shakeTrauma * this.shakeTrauma * 18 * shakeScale;
      this.shakeOffsetX = Math.sin(this.shakeSeed * 1.7) * intensity;
      this.shakeOffsetY = Math.cos(this.shakeSeed * 2.3) * intensity;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  private clampToBounds(): void {
    const halfW = this.viewportWidth * 0.5;
    const halfH = this.viewportHeight * 0.5;

    if (this.viewportWidth >= ARENA_WIDTH) {
      this.x = ARENA_WIDTH * 0.5;
    } else {
      this.x = clamp(this.x, halfW, ARENA_WIDTH - halfW);
    }

    if (this.viewportHeight >= ARENA_HEIGHT) {
      this.y = ARENA_HEIGHT * 0.5;
    } else {
      this.y = clamp(this.y, halfH, ARENA_HEIGHT - halfH);
    }
  }

  getTopLeft(): { x: number; y: number } {
    return {
      x: this.x - this.viewportWidth * 0.5 + this.shakeOffsetX,
      y: this.y - this.viewportHeight * 0.5 + this.shakeOffsetY,
    };
  }

  screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    const tl = this.getTopLeft();
    return {
      x: screenX + tl.x,
      y: screenY + tl.y,
    };
  }
}
