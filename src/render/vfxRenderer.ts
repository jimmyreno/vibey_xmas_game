import type { Camera } from '../engine/camera';
import { COLORS } from '../game/constants';
import type { Projectile, WorldState } from '../game/types';

export function renderProjectilesAndVfx(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  camera: Camera,
): void {
  const tl = camera.getTopLeft();
  ctx.save();
  ctx.translate(-tl.x, -tl.y);

  // 1. Keytar Arc electric lightning chains
  for (const arc of world.lightningArcs) {
    const fade = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 7;
    drawJaggedLine(ctx, arc.x1, arc.y1, arc.x2, arc.y2);
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 3.5;
    drawJaggedLine(ctx, arc.x1, arc.y1, arc.x2, arc.y2);
    ctx.restore();
  }

  // 2. Particles
  for (const pt of world.particles) {
    const t = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.alpha * t;
    ctx.translate(pt.x, pt.y);
    if (pt.rotation) ctx.rotate(pt.rotation);

    if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(2, 6 * t);
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'note') {
      ctx.font = `900 ${Math.round(pt.size)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4;
      ctx.strokeText('♪', 0, 0);
      ctx.fillStyle = pt.color;
      ctx.fillText('♪', 0, 0);
    } else if (pt.shape === 'spark') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.fillRect(-pt.size, -pt.size * 0.35, pt.size * 2, pt.size * 0.7);
      ctx.strokeRect(-pt.size, -pt.size * 0.35, pt.size * 2, pt.size * 0.7);
    } else if (pt.shape === 'square') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
      ctx.strokeRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
    } else {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (0.4 + t * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Projectiles (Musical Notes, Brass Waves, Cymbals, Cane Boomerang, Boss Orbs)
  for (const p of world.projectiles) {
    drawProjectile(ctx, p);
  }

  ctx.restore();
}

export function renderPostLightingOverlays(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  camera: Camera,
  mouseScreenX: number,
  mouseScreenY: number,
): void {
  const tl = camera.getTopLeft();
  ctx.save();
  ctx.translate(-tl.x, -tl.y);

  // 1. Bold comic speech bubbles (Angry Old Lady: "WHAT'S THAT RACKET?!")
  for (const c of world.callouts) {
    const fade = Math.min(1, c.life * 2.5);
    const popScale = Math.min(1, (c.maxLife - c.life) * 8 + 0.35);
    const shakeX = c.enraged ? Math.sin(world.time * 55) * 4 : Math.sin(world.time * 28) * 1.5;
    const shakeY = c.enraged ? Math.cos(world.time * 48) * 3 : 0;

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(c.x + shakeX, c.y + shakeY);
    ctx.scale(popScale, popScale);

    ctx.font = c.enraged
      ? '900 22px "Trebuchet MS", Impact, sans-serif'
      : '900 18px "Trebuchet MS", Impact, sans-serif';
    const textW = ctx.measureText(c.text).width;
    const padX = 18;
    const bw = textW + padX * 2;
    const bh = c.enraged ? 48 : 40;

    // Comic speech bubble with tail
    ctx.fillStyle = c.enraged ? '#ffe359' : '#fffdf5';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh - 12, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    // Pointer tail
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(0, 4);
    ctx.lineTo(12, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cover seam line
    ctx.fillRect(-9, -18, 20, 6);

    // Bold comic text
    ctx.fillStyle = c.enraged ? '#d90429' : '#140f1f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.text, 0, -bh * 0.5 - 11);
    ctx.restore();
  }

  // 2. Floating damage numbers & ON-BEAT popups
  for (const ft of world.floatingTexts) {
    const fade = Math.max(0, Math.min(1, ft.life / (ft.maxLife * 0.6)));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale, ft.scale);
    ctx.font = `${ft.bold ? '900' : '700'} 18px "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = COLORS.ink;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  // 3. Crisp tactical musical crosshair at mouse cursor during play
  if (world.screen === 'playing') {
    const r = 10 + world.beatPulse * 3;
    ctx.save();
    ctx.translate(mouseScreenX, mouseScreenY);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = world.onBeatFlash > 0.15 ? COLORS.gold : COLORS.cyan;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  switch (p.kind) {
    case 'guitar_note': {
      ctx.rotate(Math.sin(p.rotation) * 0.18);
      const scale = p.onBeat ? 1.28 : 1.05;
      ctx.scale(scale, scale);

      // Bold-outlined glowing musical note
      const glyph = p.noteGlyph === 'beamed' ? '♫' : '♪';
      ctx.font = '900 26px "Segoe UI Symbol", "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = COLORS.ink;
      ctx.strokeText(glyph, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillText(glyph, 0, 1);
      break;
    }

    case 'trumpet_wave': {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, 0, p.radius, -0.75, 0.75);
      ctx.stroke();

      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(-8, 0, p.radius, -0.75, 0.75);
      ctx.stroke();
      break;
    }

    case 'power_chord': {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-10, 0, p.radius * 0.9, -0.95, 0.95);
      ctx.stroke();

      ctx.strokeStyle = p.color;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(-10, 0, p.radius * 0.9, -0.95, 0.95);
      ctx.stroke();
      break;
    }

    case 'cymbal_boomerang': {
      ctx.rotate(p.rotation);
      ctx.fillStyle = COLORS.gold;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fff4c2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.65, 0, Math.PI * 1.4);
      ctx.stroke();

      ctx.fillStyle = '#a86400';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cane_boomerang': {
      ctx.rotate(p.rotation);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(0, -18);
      ctx.arc(9, -18, 9, Math.PI, 0, false);
      ctx.stroke();

      ctx.strokeStyle = '#d9822b';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(0, -18);
      ctx.arc(9, -18, 9, Math.PI, 0, false);
      ctx.stroke();
      break;
    }

    case 'cane_shockwave': {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, p.radius, -0.8, 0.8);
      ctx.stroke();

      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(-6, 0, p.radius, -0.8, 0.8);
      ctx.stroke();
      break;
    }

    default: {
      // Enemy pellets, sniper bolts, soundwave orbs
      ctx.fillStyle = p.color;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-p.radius * 0.25, -p.radius * 0.25, p.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function drawJaggedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  const segs = 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = ((i % 2 === 0 ? 1 : -1) * 12);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.lineTo(x1 + dx * t + nx * jitter, y1 + dy * t + ny * jitter);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
