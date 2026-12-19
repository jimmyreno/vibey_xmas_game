import type { Camera } from '../engine/camera';
import { ARENA_HEIGHT, ARENA_WALL_MARGIN, ARENA_WIDTH, COLORS } from '../game/constants';
import type { Enemy, FloorHazard, Pillar, Player, WorldState } from '../game/types';
import type { SpriteAssets } from './spriteLoader';

export function renderStageFloor(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  camera: Camera,
): void {
  const tl = camera.getTopLeft();
  const vw = camera.viewportWidth;
  const vh = camera.viewportHeight;

  // Deep off-stage background
  ctx.fillStyle = COLORS.bgDeep;
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  ctx.translate(-tl.x, -tl.y);

  // Main stage surface
  const stageX = ARENA_WALL_MARGIN;
  const stageY = ARENA_WALL_MARGIN;
  const stageW = ARENA_WIDTH - ARENA_WALL_MARGIN * 2;
  const stageH = ARENA_HEIGHT - ARENA_WALL_MARGIN * 2;

  ctx.fillStyle = COLORS.floorBase;
  ctx.fillRect(stageX, stageY, stageW, stageH);

  // Subtle dark concert-stage floorboards / tiles
  ctx.strokeStyle = COLORS.floorLine;
  ctx.lineWidth = 2;
  const tileSize = 120;
  const startX = Math.max(stageX, Math.floor(tl.x / tileSize) * tileSize);
  const endX = Math.min(stageX + stageW, tl.x + vw + tileSize);
  const startY = Math.max(stageY, Math.floor(tl.y / tileSize) * tileSize);
  const endY = Math.min(stageY + stageH, tl.y + vh + tileSize);

  ctx.beginPath();
  for (let x = startX; x <= endX; x += tileSize) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
  }
  for (let y = startY; y <= endY; y += tileSize) {
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
  }
  ctx.stroke();

  // Center vinyl stage emblem (pulses gently with beat)
  const cx = ARENA_WIDTH * 0.5;
  const cy = ARENA_HEIGHT * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = `rgba(168, 85, 255, ${(0.14 + world.beatPulse * 0.12).toFixed(3)})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 210 + world.beatPulse * 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(50, 245, 255, ${(0.12 + world.beatPulse * 0.1).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 140, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle audio cables coiled on the stage floor
  ctx.strokeStyle = '#1e1b2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 500, cy - 300);
  ctx.quadraticCurveTo(cx - 320, cy - 220, cx - 230, cy - 150);
  ctx.moveTo(cx + 500, cy + 300);
  ctx.quadraticCurveTo(cx + 320, cy + 220, cx + 230, cy + 150);
  ctx.stroke();

  // Bold stage barrier frame with colored stage lights along edge
  ctx.lineWidth = 8;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeRect(stageX, stageY, stageW, stageH);

  ctx.lineWidth = 3;
  ctx.strokeStyle = world.beatPulse > 0.45 ? COLORS.cyan : '#3a2d66';
  ctx.strokeRect(stageX + 4, stageY + 4, stageW - 8, stageH - 8);

  // Stage footlight bulbs along top and bottom walls
  const bulbColors = [COLORS.cyan, COLORS.magenta, COLORS.gold, COLORS.violet];
  for (let i = 0; i < 12; i++) {
    const bx = stageX + (stageW * (i + 0.5)) / 12;
    const col = bulbColors[i % bulbColors.length];
    const r = 7 + world.beatPulse * 2.5;
    for (const by of [stageY - 4, stageY + stageH + 4]) {
      ctx.fillStyle = col;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderHazards(
  ctx: CanvasRenderingContext2D,
  hazards: FloorHazard[],
  camera: Camera,
): void {
  const tl = camera.getTopLeft();
  ctx.save();
  ctx.translate(-tl.x, -tl.y);

  for (const h of hazards) {
    const isTelegraph = h.elapsed < h.telegraphDuration;
    if (isTelegraph) {
      const progress = Math.min(1, h.elapsed / Math.max(0.01, h.telegraphDuration));
      ctx.fillStyle = hexAlpha(h.color, 0.14);
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.maxRadius, 0, Math.PI * 2);
      ctx.fill();

      // Inner expanding fill showing exact activation timing
      ctx.fillStyle = hexAlpha(h.color, 0.25);
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.maxRadius * progress, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = h.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.maxRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const activeTime = h.elapsed - h.telegraphDuration;
      const fade = Math.max(0, 1 - activeTime / Math.max(0.01, h.activeDuration));

      if (h.kind === 'quake_ring') {
        ctx.strokeStyle = hexAlpha(h.color, 0.9 * fade);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = hexAlpha(h.color, 0.28 * Math.min(1, fade * 2.5));
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = hexAlpha(h.color, 0.85 * Math.min(1, fade * 2.5));
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.stroke();

        if (h.label) {
          ctx.font = '900 20px "Trebuchet MS", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 5;
          ctx.strokeStyle = COLORS.ink;
          ctx.strokeText(h.label, h.x, h.y);
          ctx.fillStyle = '#f5e8ff';
          ctx.fillText(h.label, h.x, h.y);
        }
      }
    }
  }

  ctx.restore();
}

export function renderEntitiesYSorted(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  camera: Camera,
  sprites: SpriteAssets,
  showBeatRing: boolean,
): void {
  const tl = camera.getTopLeft();
  ctx.save();
  ctx.translate(-tl.x, -tl.y);

  // Draw sniper laser & charger lane telegraphs behind entities
  for (const e of world.enemies) {
    if (e.state === 'telegraph') {
      if (e.kind === 'metronome_sniper') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 47, 85, 0.75)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'feedback_charger' || e.kind === 'boss_headphone' || e.kind === 'boss_old_lady') {
        const dx = e.targetX - e.x;
        const dy = e.targetY - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 30) {
          ctx.save();
          ctx.strokeStyle = hexAlpha(e.accentColor, 0.45);
          ctx.lineWidth = e.isBoss ? 36 : 22;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.targetX, e.targetY);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  // Build Y-sorted draw queue (pillars, enemies, Timmy)
  type DrawItem = { y: number; draw: () => void };
  const queue: DrawItem[] = [];

  for (const pillar of world.pillars) {
    if (pillar.destructible && pillar.hp <= 0) continue;
    queue.push({
      y: pillar.y + pillar.h * 0.5,
      draw: () => drawPillar(ctx, pillar, world.beatPulse),
    });
  }

  for (const enemy of world.enemies) {
    queue.push({
      y: enemy.y + enemy.radius * 0.6,
      draw: () => drawEnemy(ctx, enemy, world.time, world.beatPulse),
    });
  }

  queue.push({
    y: world.player.y + world.player.radius * 0.6,
    draw: () => drawTimmy(ctx, world.player, world, sprites, showBeatRing),
  });

  queue.sort((a, b) => a.y - b.y);
  for (const item of queue) {
    item.draw();
  }

  ctx.restore();
}

function drawPillar(ctx: CanvasRenderingContext2D, p: Pillar, beatPulse: number): void {
  const x = p.x - p.w * 0.5;
  const y = p.y - p.h * 0.5;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(p.x, y + p.h + 6, p.w * 0.52, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = p.hitFlashTimer > 0;

  // Main speaker / amp cabinet body with bold ink outline
  ctx.fillStyle = flash ? '#ffffff' : p.destructible ? '#2c253b' : '#211c30';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 4;
  roundRect(ctx, x, y, p.w, p.h, 8);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Top control strip with knobs (homage to the amp sketch!)
    ctx.fillStyle = '#332b47';
    roundRect(ctx, x + 6, y + 6, p.w - 12, 16, 4);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing amp knobs
    const knobCount = p.destructible ? 4 : 5;
    for (let i = 0; i < knobCount; i++) {
      const kx = x + 16 + (i * (p.w - 32)) / Math.max(1, knobCount - 1);
      ctx.fillStyle = i === 0 ? p.accentColor : '#d6d2e8';
      ctx.beginPath();
      ctx.arc(kx, y + 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Speaker grille + thumping cone
    const grilleY = y + 26;
    const grilleH = p.h - 33;
    ctx.fillStyle = '#151220';
    roundRect(ctx, x + 8, grilleY, p.w - 16, grilleH, 4);
    ctx.fill();
    ctx.strokeStyle = p.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    const coneR = Math.min(p.w - 28, grilleH - 8) * 0.42 + beatPulse * 2.2;
    if (coneR > 5) {
      ctx.fillStyle = '#252036';
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, grilleY + grilleH * 0.5, coneR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.accentColor;
      ctx.beginPath();
      ctx.arc(p.x, grilleY + grilleH * 0.5, coneR * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cracks if destructible amp is damaged
    if (p.destructible && p.hp < p.maxHp) {
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 22);
      ctx.lineTo(p.x - 4, p.y + 4);
      ctx.lineTo(x + p.w - 16, y + p.h - 14);
      ctx.stroke();
    }
  }
}

function drawTimmy(
  ctx: CanvasRenderingContext2D,
  player: Player,
  world: WorldState,
  sprites: SpriteAssets,
  showBeatRing: boolean,
): void {
  const { x, y } = player;

  // Optional subtle On-Beat timing ring around Timmy's feet
  if (showBeatRing) {
    const ringR = 40 + (1 - world.beatPulse) * 14;
    ctx.save();
    ctx.strokeStyle =
      world.onBeatFlash > 0.15
        ? COLORS.gold
        : hexAlpha(COLORS.cyan, 0.25 + world.beatPulse * 0.45);
    ctx.lineWidth = world.onBeatFlash > 0.15 ? 4 : 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 24, ringR, ringR * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y + 28, 28, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Silence slow debuff indicator
  if (player.silenceSlowTimer > 0) {
    ctx.strokeStyle = COLORS.silencePurple;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Orbiting Bassline Orbs (if upgrade unlocked)
  if (player.stats.basslineOrbsLevel > 0) {
    const orbCount = 1 + player.stats.basslineOrbsLevel; // 2..4 orbs
    const orbitR = 76;
    for (let i = 0; i < orbCount; i++) {
      const ang = player.orbitAngle + (i * Math.PI * 2) / orbCount;
      const ox = x + Math.cos(ang) * orbitR;
      const oy = y + Math.sin(ang) * orbitR;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillStyle = COLORS.violet;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + world.beatPulse * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', 0, 1);
      ctx.restore();
    }
  }

  // Dash invulnerability ghost trail
  if (player.dashTimer > 0) {
    for (let i = 1; i <= 2; i++) {
      ctx.save();
      ctx.globalAlpha = 0.28 / i;
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.arc(
        x - player.dashDirX * i * 18,
        y - player.dashDirY * i * 18,
        24,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
  }

  // Squash & stretch animation for walk, strum recoil, and dash
  const moving = Math.hypot(player.vx, player.vy) > 20;
  const bob = moving ? Math.abs(Math.sin(player.walkCycle * 11)) * 6 : Math.sin(world.time * 4) * 2;
  const tilt = moving ? Math.sin(player.walkCycle * 11) * 0.06 : 0;
  const recoilScale = 1 + player.strumRecoil * 0.12;
  const dashStretch = player.dashTimer > 0 ? 1.18 : 1;

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.rotate(tilt);

  // Brief i-frame blink
  if (player.invulnTimer > 0 && player.dashTimer <= 0 && Math.floor(world.time * 24) % 2 === 0) {
    ctx.globalAlpha = 0.6;
  }

  // Flip Timmy horizontally to face mouse aim direction
  ctx.scale(player.facing * dashStretch * recoilScale, (2 - recoilScale) * (player.dashTimer > 0 ? 0.88 : 1));

  if (sprites.timmyReady && sprites.timmy) {
    const drawH = 82;
    const aspect = sprites.timmy.width / Math.max(1, sprites.timmy.height);
    const drawW = drawH * aspect;

    // Subtle colored rim glow behind Timmy so he stands out on the dark stage
    ctx.shadowColor = world.onBeatFlash > 0.15 ? COLORS.gold : COLORS.cyan;
    ctx.shadowBlur = world.onBeatFlash > 0.15 ? 20 : 10;
    ctx.drawImage(sprites.timmy, -drawW * 0.44, -drawH * 0.56, drawW, drawH);
    ctx.shadowBlur = 0;

    // Hit flash tint overlay
    if (player.hitFlashTimer > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 60, 90, 0.55)';
      ctx.fillRect(-drawW * 0.5, -drawH * 0.6, drawW, drawH);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    // Fallback procedural Timmy if sprite hasn't finished loading yet
    ctx.fillStyle = player.hitFlashTimer > 0 ? COLORS.crimson : '#fff6e5';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -10, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fierce eyebrows
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.lineTo(-2, -13);
    ctx.moveTo(11, -18);
    ctx.lineTo(2, -13);
    ctx.stroke();

    // Red guitar
    ctx.fillStyle = '#e03636';
    roundRect(ctx, -18, 4, 48, 12, 5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Encore Shield glowing harmonic bubble
  if (player.shieldCharges > 0) {
    ctx.save();
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(50, 245, 255, 0.10)';
    ctx.beginPath();
    ctx.arc(x, y, 42 + Math.sin(world.time * 6) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Subtle directional aim chevron near Timmy
  const ax = x + Math.cos(player.aimAngle) * 48;
  const ay = y + Math.sin(player.aimAngle) * 48;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(player.aimAngle);
  ctx.fillStyle = world.onBeatFlash > 0.15 ? COLORS.gold : COLORS.cyan;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  beatPulse: number,
): void {
  const flash = e.hitFlashTimer > 0;
  const bob = Math.sin(e.animTime * 7) * (e.isBoss ? 5 : 3);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 0.9, e.radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(e.x, e.y + bob);

  if (e.kind === 'boss_headphone') {
    drawHeadphoneMonster(ctx, e, time, beatPulse, flash);
  } else if (e.kind === 'boss_old_lady') {
    drawAngryOldLady(ctx, e, time, flash);
  } else {
    drawMinion(ctx, e, time, flash);
  }

  ctx.restore();

  // Distortion DoT sizzling sparks around afflicted foes
  if (e.distortionTimer > 0) {
    ctx.strokeStyle = COLORS.orange;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 5 + Math.sin(time * 25) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mini HP bar for non-boss damaged enemies
  if (!e.isBoss && e.hp < e.maxHp) {
    const bw = Math.max(30, e.radius * 1.8);
    const bh = 6;
    const bx = e.x - bw * 0.5;
    const by = e.y - e.radius - 16;
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#2d243b';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = COLORS.crimson;
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
  }
}

function drawHeadphoneMonster(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  beatPulse: number,
  flash: boolean,
): void {
  const r = e.radius;
  const pulse = 1 + beatPulse * 0.07;
  ctx.scale(pulse, 2 - pulse);

  // Whipping audio cables behind body
  ctx.strokeStyle = flash ? '#ffffff' : COLORS.cyan;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (r * 0.72), 14);
    ctx.bezierCurveTo(
      side * (r * 1.3),
      26 + Math.sin(time * 8 + side) * 18,
      side * (r * 1.45),
      -10 + Math.cos(time * 7 + side) * 20,
      side * (r * 1.15),
      -26 + Math.sin(time * 9) * 12,
    );
    ctx.stroke();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.cyan;
    ctx.lineWidth = 7;
  }

  // Giant over-ear headphone headband arch
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(0, -6, r * 0.88, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();

  ctx.strokeStyle = flash ? '#ffffff' : e.enraged ? COLORS.magenta : '#2b2444';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, -6, r * 0.88, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();

  // Glowing neon headband strip
  ctx.strokeStyle = e.enraged ? COLORS.lime : COLORS.cyan;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -6, r * 0.88, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  // Core shadowed monster body between earcups
  ctx.fillStyle = flash ? '#ffffff' : '#1b162c';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 6, r * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Giant left & right studio earcups with glowing speaker cones
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * r * 0.78, 6);
    ctx.fillStyle = flash ? '#ffffff' : '#2f274a';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 5;
    roundRect(ctx, -18, -32, 36, 64, 14);
    ctx.fill();
    ctx.stroke();

    // Glowing speaker grille ring
    ctx.fillStyle = e.enraged ? COLORS.magenta : COLORS.cyan;
    roundRect(ctx, -10, -22, 20, 44, 8);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  if (!flash) {
    // Fierce glowing monster eyes
    for (const side of [-1, 1]) {
      ctx.fillStyle = e.enraged ? COLORS.lime : COLORS.magenta;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(side * 6, -8);
      ctx.lineTo(side * 24, -18);
      ctx.lineTo(side * 22, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Equalizer jagged fanged grin
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(-14, 28);
    ctx.lineTo(-6, 18);
    ctx.lineTo(0, 30);
    ctx.lineTo(6, 18);
    ctx.lineTo(14, 28);
    ctx.lineTo(22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawAngryOldLady(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  flash: boolean,
): void {
  const r = e.radius;
  const shakeX = e.enraged ? Math.sin(time * 42) * 3.5 : 0;
  ctx.translate(shakeX, 0);

  // Rage aura when enraged (Wave 10 phase 2 or low HP)
  if (e.enraged) {
    ctx.strokeStyle = COLORS.oldLadyRage;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12 + Math.sin(time * 16) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Floral-purple cardigan / coat body with bold outline
  ctx.fillStyle = flash ? '#ffffff' : e.enraged ? '#8b1e3f' : '#5f3b78';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 18, r * 0.78, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White lace collar
  ctx.fillStyle = flash ? '#ffffff' : '#f7eefc';
  ctx.beginPath();
  ctx.arc(0, 2, r * 0.34, 0, Math.PI);
  ctx.fill();
  ctx.stroke();

  // Silver hair bun on top!
  ctx.fillStyle = flash ? '#ffffff' : '#d8dde8';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -r * 0.84, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair puff
  ctx.beginPath();
  ctx.arc(-20, -r * 0.56, 16, 0, Math.PI * 2);
  ctx.arc(20, -r * 0.56, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb4';
  ctx.beginPath();
  ctx.arc(0, -r * 0.32, r * 0.54, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing angry spectacles!
    for (const side of [-1, 1]) {
      ctx.fillStyle = e.enraged ? COLORS.oldLadyRage : COLORS.warmAmber;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(side * 13, -r * 0.34, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Angry pupils
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(side * 12, -r * 0.33, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glasses bridge
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-3, -r * 0.34);
    ctx.lineTo(3, -r * 0.34);
    ctx.stroke();

    // Furrowed angry eyebrows
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-24, -r * 0.52);
    ctx.lineTo(-4, -r * 0.41);
    ctx.moveTo(24, -r * 0.52);
    ctx.lineTo(4, -r * 0.41);
    ctx.stroke();

    // Open shouting mouth ("WHAT'S THAT RACKET?!")
    ctx.fillStyle = '#3b0b18';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.08, 12, 8 + Math.abs(Math.sin(time * 12)) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Brandished heavy wooden cane! Swings aggressively
  ctx.save();
  const caneSide = e.facing;
  const swing =
    e.state === 'charge' || e.state === 'sweep'
      ? Math.sin(time * 24) * 0.9
      : Math.sin(time * 6) * 0.25 - 0.35;
  ctx.translate(caneSide * (r * 0.72), 4);
  ctx.rotate(caneSide * swing);

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(0, -48);
  ctx.arc(caneSide * 12, -48, 12, Math.PI, 0, caneSide < 0);
  ctx.stroke();

  ctx.strokeStyle = flash ? '#ffffff' : '#c77a32';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(0, -48);
  ctx.arc(caneSide * 12, -48, 12, Math.PI, 0, caneSide < 0);
  ctx.stroke();
  ctx.restore();
}

function drawMinion(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  flash: boolean,
): void {
  const r = e.radius;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 4;

  switch (e.kind) {
    case 'static_gremlin': {
      // Spiky buzzing static gremlin
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      ctx.beginPath();
      const spikes = 8;
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i * Math.PI) / spikes + time * 3;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.76;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawAngryEyes(ctx, -6, -3, 6, -3, COLORS.ink);
      break;
    }

    case 'earplug_drone':
    case 'complaint_drone': {
      // Floating glowing speaker/earplug drone
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : e.accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'metronome_sniper': {
      // Tall sharp pyramid metronome
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.25);
      ctx.lineTo(r * 0.95, r * 0.95);
      ctx.lineTo(-r * 0.95, r * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Swinging pendulum needle
      const needleAng = Math.sin(time * 7) * 0.55;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.lineTo(Math.sin(needleAng) * r * 1.1, -Math.cos(needleAng) * r * 0.9);
      ctx.stroke();
      break;
    }

    case 'feedback_charger': {
      // Horned bull-like amplifier charger
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      roundRect(ctx, -r, -r * 0.85, r * 2, r * 1.7, 10);
      ctx.fill();
      ctx.stroke();
      drawAngryEyes(ctx, -8, -4, 8, -4, COLORS.gold);
      break;
    }

    case 'hush_phantom': {
      // Spectral purple "SHHH" ghost
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.arc(0, -4, r * 0.88, Math.PI, 0);
      ctx.lineTo(r * 0.88, r * 0.9);
      ctx.lineTo(r * 0.3, r * 0.55);
      ctx.lineTo(0, r * 0.95);
      ctx.lineTo(-r * 0.3, r * 0.55);
      ctx.lineTo(-r * 0.88, r * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawAngryEyes(ctx, -7, -6, 7, -6, '#ffffff');
      break;
    }

    case 'broken_record': {
      // Spinning cracked vinyl disc
      ctx.rotate(time * 8);
      ctx.fillStyle = flash ? '#ffffff' : '#1b1926';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = e.accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0.3, Math.PI * 1.5);
      ctx.stroke();

      ctx.fillStyle = e.color;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sub_bruiser': {
      // Bulky heavy woofer golem
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      roundRect(ctx, -r, -r, r * 2, r * 2, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#151220';
      ctx.beginPath();
      ctx.arc(0, 4, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.accentColor;
      ctx.beginPath();
      ctx.arc(0, 4, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default: {
      ctx.fillStyle = flash ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawAngryEyes(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
  ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(255,255,255,${alpha.toFixed(3)})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}
