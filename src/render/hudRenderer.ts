import { ARENA_HEIGHT, ARENA_WIDTH, COLORS } from '../game/constants';
import type { UpgradeId, WorldState } from '../game/types';
import { getUpgradeDef } from '../game/upgrades';

export function renderHud(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  vw: number,
  vh: number,
): void {
  if (world.screen === 'title') return;

  const p = world.player;
  ctx.save();

  // --- 1. TOP-LEFT: Timmy HP, Shield, Wave & Score ---
  const hpW = 248;
  const hpH = 24;
  const pad = 20;

  // Panel backdrop
  drawComicBox(ctx, pad, pad, hpW + 20, 96, '#131020', '#2d2547', 12);

  // Label & HP numbers
  ctx.font = '900 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#d9d3ee';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TIMMY', pad + 12, pad + 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.ceil(p.hp)} / ${p.maxHp}`, pad + hpW + 8, pad + 10);

  // HP Bar
  const barX = pad + 10;
  const barY = pad + 29;
  const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(barX - 2, barY - 2, hpW + 4, hpH + 4);
  ctx.fillStyle = '#261e38';
  ctx.fillRect(barX, barY, hpW, hpH);
  ctx.fillStyle = hpRatio > 0.35 ? COLORS.lime : COLORS.crimson;
  ctx.fillRect(barX, barY, hpW * hpRatio, hpH);

  // Subtle bar shine
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(barX, barY, hpW * hpRatio, 7);

  // Shield pip indicators
  if (p.shieldCharges > 0) {
    for (let s = 0; s < p.shieldCharges; s++) {
      ctx.fillStyle = COLORS.cyan;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(barX + 12 + s * 22, barY + hpH + 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Wave & Score row
  const waveText = world.wave.endless
    ? `ENDLESS WAVE ${world.wave.waveNumber}`
    : `WAVE ${world.wave.waveNumber} / 10`;
  ctx.textAlign = 'left';
  ctx.font = '900 14px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = world.wave.endless ? COLORS.magenta : COLORS.cyan;
  ctx.fillText(waveText, barX, barY + hpH + (p.shieldCharges > 0 ? 25 : 14));

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(`SCORE ${world.runStats.score.toLocaleString()}`, barX + hpW, barY + hpH + (p.shieldCharges > 0 ? 25 : 14));

  // Combo badge below panel
  if (world.comboCount >= 3 && world.comboTimer > 0) {
    ctx.textAlign = 'left';
    ctx.font = '900 16px "Trebuchet MS", system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = COLORS.ink;
    const comboLabel = `${world.comboCount}x JAM COMBO!`;
    ctx.strokeText(comboLabel, pad + 6, pad + 108);
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(comboLabel, pad + 6, pad + 108);
  }

  // --- 2. TOP-CENTER: Boss Health Bar(s) & Boss Intro Banner ---
  const bosses = world.enemies.filter((e) => e.isBoss);
  if (bosses.length > 0) {
    const bw = Math.min(540, vw - 440);
    const bx = (vw - bw) * 0.5;
    bosses.forEach((boss, idx) => {
      const by = 18 + idx * 54;
      const ratio = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      const barColor =
        boss.kind === 'boss_headphone'
          ? boss.enraged
            ? COLORS.magenta
            : COLORS.cyan
          : boss.enraged
            ? COLORS.oldLadyRage
            : COLORS.warmAmber;

      drawComicBox(ctx, bx - 10, by, bw + 20, 46, '#141022', barColor, 10);

      ctx.font = '900 13px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(boss.name, bx, by + 6);

      ctx.textAlign = 'right';
      ctx.fillStyle = barColor;
      ctx.fillText(`${Math.ceil(boss.hp)} / ${boss.maxHp}`, bx + bw, by + 6);

      ctx.fillStyle = COLORS.ink;
      ctx.fillRect(bx - 1, by + 23, bw + 2, 16);
      ctx.fillStyle = '#251e35';
      ctx.fillRect(bx, by + 24, bw, 14);
      ctx.fillStyle = barColor;
      ctx.fillRect(bx, by + 24, bw * ratio, 14);
    });
  } else if (world.wave.phase === 'skirmish') {
    const remaining = world.wave.minionsRemainingToSpawn + world.enemies.length;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = COLORS.ink;
    const msg =
      world.wave.waveNumber <= 5
        ? `FOES LEFT: ${remaining}  •  BOSS NEXT: HEADPHONE MONSTER`
        : `FOES LEFT: ${remaining}  •  BOSS NEXT: ANGRY OLD LADY`;
    ctx.strokeText(msg, vw * 0.5, 22);
    ctx.fillStyle = '#d6d0ec';
    ctx.fillText(msg, vw * 0.5, 22);
  }

  // Boss Intro Stinger Banner
  if (world.wave.phase === 'boss_intro' && world.wave.bossAnnouncement) {
    const cy = vh * 0.28;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(10, 7, 20, 0.82)';
    ctx.fillRect(0, cy - 52, vw, 104);
    ctx.fillStyle = world.wave.waveNumber >= 6 ? COLORS.warmAmber : COLORS.cyan;
    ctx.fillRect(0, cy - 52, vw, 4);
    ctx.fillRect(0, cy + 48, vw, 4);

    ctx.font = '900 38px "Trebuchet MS", Impact, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = COLORS.ink;
    ctx.strokeText(world.wave.bossAnnouncement, vw * 0.5, cy - 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(world.wave.bossAnnouncement, vw * 0.5, cy - 10);

    ctx.font = '900 18px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillStyle = world.wave.waveNumber >= 6 ? COLORS.gold : COLORS.cyan;
    ctx.fillText(world.wave.bossSubtitle, vw * 0.5, cy + 25);
    ctx.restore();
  }

  // --- 3. TOP-RIGHT: Stage Mini-Radar + Pause hint ---
  const mapW = 136;
  const mapH = 92;
  const mapX = vw - mapW - pad;
  const mapY = pad;
  drawComicBox(ctx, mapX, mapY, mapW, mapH, 'rgba(15, 12, 26, 0.86)', '#382f57', 10);

  const sx = mapW / ARENA_WIDTH;
  const sy = mapH / ARENA_HEIGHT;

  // Pillars on radar
  ctx.fillStyle = '#3b3358';
  for (const pil of world.pillars) {
    if (pil.destructible && pil.hp <= 0) continue;
    ctx.fillRect(
      mapX + (pil.x - pil.w * 0.5) * sx,
      mapY + (pil.y - pil.h * 0.5) * sy,
      Math.max(3, pil.w * sx),
      Math.max(3, pil.h * sy),
    );
  }

  // Enemies & bosses on radar
  for (const e of world.enemies) {
    ctx.fillStyle = e.isBoss ? (e.kind === 'boss_headphone' ? COLORS.cyan : COLORS.warmAmber) : COLORS.crimson;
    ctx.beginPath();
    ctx.arc(mapX + e.x * sx, mapY + e.y * sy, e.isBoss ? 4.5 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timmy on radar
  ctx.fillStyle = COLORS.lime;
  ctx.beginPath();
  ctx.arc(mapX + p.x * sx, mapY + p.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = '800 11px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#9a90bf';
  ctx.fillText('[ESC / P] PAUSE', vw - pad, mapY + mapH + 8);

  // --- 4. BOTTOM-CENTER: Cooldown Dock & Beat Groove Pulse ---
  const dockW = 356;
  const dockH = 62;
  const dockX = (vw - dockW) * 0.5;
  const dockY = vh - dockH - 16;
  drawComicBox(ctx, dockX, dockY, dockW, dockH, 'rgba(15, 12, 26, 0.9)', '#342b52', 14);

  // Dash slot
  const dashReady = p.dashCooldownTimer <= 0;
  const dashFrac = 1 - Math.min(1, p.dashCooldownTimer / Math.max(0.01, p.stats.dashCooldown));
  drawAbilitySlot(
    ctx,
    dockX + 12,
    dockY + 9,
    94,
    44,
    'SPACE',
    p.stats.kickDrumLevel > 0 ? 'KICK DASH' : 'DASH',
    dashFrac,
    dashReady ? COLORS.cyan : '#554d73',
  );

  // Power Chord Special slot
  const specReady = p.specialCooldownTimer <= 0;
  const specFrac = 1 - Math.min(1, p.specialCooldownTimer / Math.max(0.01, p.stats.specialCooldown));
  drawAbilitySlot(
    ctx,
    dockX + 116,
    dockY + 9,
    124,
    44,
    'RMB / Q',
    'POWER CHORD',
    specFrac,
    specReady ? COLORS.magenta : '#554d73',
  );

  // Beat / Groove indicator
  const beatX = dockX + 252;
  const beatY = dockY + 9;
  drawComicBox(
    ctx,
    beatX,
    beatY,
    92,
    44,
    '#1b162e',
    world.onBeatFlash > 0.15 ? COLORS.gold : COLORS.violet,
    8,
  );
  const pulseR = 6 + world.beatPulse * 5;
  ctx.fillStyle = world.onBeatFlash > 0.15 ? COLORS.gold : COLORS.cyan;
  ctx.beginPath();
  ctx.arc(beatX + 18, beatY + 22, pulseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '900 11px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.wave.bpm} BPM`, beatX + 33, beatY + 8);
  ctx.font = '800 10px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = p.onBeatStreak >= 2 ? COLORS.gold : '#a89fd0';
  ctx.fillText(p.onBeatStreak >= 2 ? `${p.onBeatStreak}x BEAT` : 'ON-BEAT +', beatX + 33, beatY + 24);

  // --- 5. BOTTOM-LEFT: Active Instruments & Upgrades Strip ---
  const owned = Object.entries(p.upgrades) as [UpgradeId, number][];
  if (owned.length > 0) {
    let ox = pad;
    const oy = vh - 56;
    for (const [id, lvl] of owned.slice(0, 8)) {
      const def = getUpgradeDef(id);
      if (!def || lvl <= 0) continue;
      drawComicBox(ctx, ox, oy, 40, 40, '#161224', def.accentColor, 8);
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, ox + 20, oy + 18);
      ctx.font = '900 10px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`L${lvl}`, ox + 29, oy + 32);
      ox += 46;
    }
  }

  ctx.restore();
}

function drawAbilitySlot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  keyHint: string,
  label: string,
  fillFrac: number,
  color: string,
): void {
  drawComicBox(ctx, x, y, w, h, '#1b162e', color, 8);

  // Bottom cooldown progress fill
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 4, y + h - 8, (w - 8) * Math.max(0, Math.min(1, fillFrac)), 4);
  if (fillFrac >= 0.999) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 4, y + h - 8, w - 8, 4);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = '900 10px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#b4abd4';
  ctx.fillText(keyHint, x + w * 0.5, y + 5);

  ctx.font = '900 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = fillFrac >= 0.999 ? '#ffffff' : '#857ca8';
  ctx.fillText(label, x + w * 0.5, y + 19);
}

function drawComicBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  border: string,
  radius: number,
): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, Math.max(2, radius - 1));
  ctx.stroke();
  ctx.restore();
}
