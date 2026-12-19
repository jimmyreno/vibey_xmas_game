import type { Camera } from '../engine/camera';
import { ARENA_HEIGHT, ARENA_WALL_MARGIN, ARENA_WIDTH, COLORS } from '../game/constants';
import type { WorldState } from '../game/types';

interface PointLight {
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
}

export class LightingRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    const ctx = this.lightCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D lighting context');
    }
    this.lightCtx = ctx;
  }

  render(
    mainCtx: CanvasRenderingContext2D,
    world: WorldState,
    camera: Camera,
  ): void {
    const vw = camera.viewportWidth;
    const vh = camera.viewportHeight;

    // Render lightmap at half resolution for crisp soft glow and 60fps performance
    const scale = 0.5;
    const lw = Math.max(2, Math.ceil(vw * scale));
    const lh = Math.max(2, Math.ceil(vh * scale));
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
    }

    const tl = camera.getTopLeft();
    const lctx = this.lightCtx;
    lctx.save();
    lctx.setTransform(scale, 0, 0, scale, 0, 0);

    // 1. Dark stage ambient tint (dark arena feel without obscuring bold outlines)
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vw, vh);
    const ambientAlpha = 0.56 - world.beatPulse * 0.05;
    lctx.fillStyle = `rgba(7, 5, 16, ${ambientAlpha.toFixed(3)})`;
    lctx.fillRect(0, 0, vw, vh);

    // Collect dynamic point lights
    const lights: PointLight[] = [];

    // Timmy's personal stage light + guitar glow
    const playerLightRadius = 250 + world.beatPulse * 28 + world.onBeatFlash * 75;
    lights.push({
      x: world.player.x - tl.x,
      y: world.player.y - tl.y,
      radius: playerLightRadius,
      color: world.onBeatFlash > 0.2 ? COLORS.gold : '#6ce5ff',
      intensity: 0.92,
    });

    // Stage corner/wall sconces & pillar colored lamps
    const beatBoost = 1 + world.beatPulse * 0.16;
    for (const pillar of world.pillars) {
      if (pillar.destructible && pillar.hp <= 0) continue;
      const sx = pillar.x - tl.x;
      const sy = pillar.y - tl.y;
      if (sx < -320 || sx > vw + 320 || sy < -320 || sy > vh + 320) continue;
      lights.push({
        x: sx,
        y: sy,
        radius: (pillar.destructible ? 145 : 220) * beatBoost,
        color: pillar.accentColor,
        intensity: pillar.destructible ? 0.55 : 0.72,
      });
    }

    // Perimeter concert wash lights along the arena walls
    const washColors = [COLORS.cyan, COLORS.magenta, COLORS.gold, COLORS.violet];
    for (let i = 0; i < 6; i++) {
      const wx = ARENA_WALL_MARGIN + ((ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * (i + 0.5)) / 6;
      const col = washColors[i % washColors.length];
      lights.push({
        x: wx - tl.x,
        y: ARENA_WALL_MARGIN - tl.y,
        radius: 260 * beatBoost,
        color: col,
        intensity: 0.45,
      });
      lights.push({
        x: wx - tl.x,
        y: ARENA_HEIGHT - ARENA_WALL_MARGIN - tl.y,
        radius: 260 * beatBoost,
        color: washColors[(i + 2) % washColors.length],
        intensity: 0.45,
      });
    }

    // Glowing projectiles (musical notes, brass waves, boss orbs)
    for (const p of world.projectiles) {
      const sx = p.x - tl.x;
      const sy = p.y - tl.y;
      if (sx < -160 || sx > vw + 160 || sy < -160 || sy > vh + 160) continue;
      const rad =
        p.kind === 'power_chord'
          ? 160
          : p.kind === 'trumpet_wave'
            ? 125
            : p.onBeat
              ? 105
              : 74;
      lights.push({
        x: sx,
        y: sy,
        radius: rad,
        color: p.glowColor,
        intensity: p.onBeat ? 0.88 : 0.65,
      });
    }

    // Hazards & boss glows
    for (const h of world.hazards) {
      const sx = h.x - tl.x;
      const sy = h.y - tl.y;
      if (sx < -260 || sx > vw + 260 || sy < -260 || sy > vh + 260) continue;
      lights.push({
        x: sx,
        y: sy,
        radius: Math.max(120, h.radius * 1.45),
        color: h.color,
        intensity: 0.72,
      });
    }

    // Boss ambient lights
    const headphoneBosses = [];
    for (const e of world.enemies) {
      const sx = e.x - tl.x;
      const sy = e.y - tl.y;
      if (e.kind === 'boss_headphone') {
        headphoneBosses.push(e);
        lights.push({
          x: sx,
          y: sy,
          radius: 320,
          color: COLORS.cyan,
          intensity: 0.98,
        });
      } else if (e.kind === 'boss_old_lady') {
        lights.push({
          x: sx,
          y: sy,
          radius: e.enraged ? 320 : 250,
          color: e.enraged ? COLORS.oldLadyRage : COLORS.warmAmber,
          intensity: e.enraged ? 0.95 : 0.82,
        });
      }
    }

    // 2. Punch illumination holes through darkness using destination-out
    lctx.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const grad = lctx.createRadialGradient(
        light.x,
        light.y,
        0,
        light.x,
        light.y,
        light.radius,
      );
      grad.addColorStop(0, `rgba(0,0,0,${Math.min(1, light.intensity).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${(light.intensity * 0.42).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(light.x, light.y, light.radius, 0, Math.PI * 2);
      lctx.fill();
    }

    lctx.restore();

    // Composite darkness mask onto main canvas
    mainCtx.save();
    mainCtx.globalCompositeOperation = 'source-over';
    mainCtx.drawImage(this.lightCanvas, 0, 0, vw, vh);

    // 3. Additive colored lighting halos (subtle neon/stage wash)
    mainCtx.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const grad = mainCtx.createRadialGradient(
        light.x,
        light.y,
        0,
        light.x,
        light.y,
        light.radius * 0.85,
      );
      grad.addColorStop(0, this.hexWithAlpha(light.color, 0.22 * light.intensity));
      grad.addColorStop(0.5, this.hexWithAlpha(light.color, 0.08 * light.intensity));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      mainCtx.fillStyle = grad;
      mainCtx.beginPath();
      mainCtx.arc(light.x, light.y, light.radius * 0.85, 0, Math.PI * 2);
      mainCtx.fill();
    }

    // 4. HEADPHONE MONSTER TRACKING SPOTLIGHTS!
    // Dramatic colored stage spotlight beams from the rafters continuously shining on him wherever he goes
    for (const boss of headphoneBosses) {
      const bx = boss.x - tl.x;
      const by = boss.y - tl.y;
      const beamCount = boss.waveTier >= 5 || boss.enraged ? 3 : 2;
      const beamSpecs = [
        { originX: vw * 0.12, originY: -80, color: COLORS.cyan, sway: 32 },
        { originX: vw * 0.88, originY: -80, color: COLORS.magenta, sway: -32 },
        { originX: vw * 0.5, originY: -90, color: COLORS.lime, sway: 22 },
      ];

      for (let i = 0; i < beamCount; i++) {
        const spec = beamSpecs[i];
        const wobbleX = Math.sin(world.time * 2.1 + i * 2.2 + boss.spotlightPhase) * spec.sway;
        const wobbleY = Math.cos(world.time * 1.7 + i * 1.4) * 14;
        const tx = bx + wobbleX * 0.35;
        const ty = by + wobbleY * 0.35;

        const dx = tx - spec.originX;
        const dy = ty - spec.originY;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const topHalf = 18;
        const botHalf = 108 + world.beatPulse * 14;

        // Volumetric cone gradient
        const coneGrad = mainCtx.createLinearGradient(spec.originX, spec.originY, tx, ty);
        coneGrad.addColorStop(0, this.hexWithAlpha(spec.color, 0.32));
        coneGrad.addColorStop(0.65, this.hexWithAlpha(spec.color, 0.14));
        coneGrad.addColorStop(1, this.hexWithAlpha(spec.color, 0.24));

        mainCtx.fillStyle = coneGrad;
        mainCtx.beginPath();
        mainCtx.moveTo(spec.originX - nx * topHalf, spec.originY - ny * topHalf);
        mainCtx.lineTo(spec.originX + nx * topHalf, spec.originY + ny * topHalf);
        mainCtx.lineTo(tx + nx * botHalf, ty + ny * botHalf);
        mainCtx.lineTo(tx - nx * botHalf, ty - ny * botHalf);
        mainCtx.closePath();
        mainCtx.fill();

        // Bright spotlight floor pool shining directly under the Headphone Monster
        const poolGrad = mainCtx.createRadialGradient(tx, ty, 10, tx, ty, botHalf * 1.15);
        poolGrad.addColorStop(0, this.hexWithAlpha(spec.color, 0.34));
        poolGrad.addColorStop(0.65, this.hexWithAlpha(spec.color, 0.14));
        poolGrad.addColorStop(1, 'rgba(0,0,0,0)');
        mainCtx.fillStyle = poolGrad;
        mainCtx.beginPath();
        mainCtx.ellipse(tx, ty + 14, botHalf * 1.12, botHalf * 0.8, 0, 0, Math.PI * 2);
        mainCtx.fill();
      }

      // Crisp bright spotlight rim ring right on the floor around the Headphone Monster
      mainCtx.strokeStyle = this.hexWithAlpha('#ffffff', 0.42 + world.beatPulse * 0.2);
      mainCtx.lineWidth = 3;
      mainCtx.beginPath();
      mainCtx.ellipse(bx, by + 16, 98 + world.beatPulse * 8, 72 + world.beatPulse * 6, 0, 0, Math.PI * 2);
      mainCtx.stroke();
    }

    mainCtx.restore();
  }

  private hexWithAlpha(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(255,255,255,${alpha.toFixed(3)})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
  }
}
