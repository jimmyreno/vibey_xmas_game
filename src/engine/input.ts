export interface InputSnapshot {
  moveX: number;
  moveY: number;
  firing: boolean;
  dashPressed: boolean;
  specialPressed: boolean;
  pausePressed: boolean;
  mouseScreenX: number;
  mouseScreenY: number;
}

export class InputManager {
  private keys = new Set<string>();
  private mouseDown = false;
  private dashQueued = false;
  private specialQueued = false;
  private pauseQueued = false;
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private target: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.target = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dashQueued = true;
      }
      if (code === 'KeyQ' || code === 'KeyE') {
        this.specialQueued = true;
      }
      if (code === 'Escape' || code === 'KeyP') {
        this.pauseQueued = true;
      }
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.target.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
  };

  private onMouseDown = (e: MouseEvent): void => {
    const rect = this.target.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;

    if (e.button === 0) {
      this.mouseDown = true;
    } else if (e.button === 2) {
      this.specialQueued = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  consumeSnapshot(): InputSnapshot {
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const snap: InputSnapshot = {
      moveX,
      moveY,
      firing: this.mouseDown,
      dashPressed: this.dashQueued,
      specialPressed: this.specialQueued,
      pausePressed: this.pauseQueued,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
    };

    this.dashQueued = false;
    this.specialQueued = false;
    this.pauseQueued = false;
    return snap;
  }

  clearTransient(): void {
    this.dashQueued = false;
    this.specialQueued = false;
    this.pauseQueued = false;
    this.mouseDown = false;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.target.removeEventListener('mousemove', this.onMouseMove);
    this.target.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.target.removeEventListener('contextmenu', this.onContextMenu);
  }
}
