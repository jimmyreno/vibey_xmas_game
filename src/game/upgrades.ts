import { COLORS } from './constants';
import type { Player, UpgradeDef, UpgradeId } from './types';

export const UPGRADE_POOL: UpgradeDef[] = [
  // Guitar Evolutions
  {
    id: 'power_triad',
    name: 'Power Triad',
    category: 'guitar',
    rarity: 'rare',
    maxLevel: 3,
    icon: '🎸',
    accentColor: COLORS.cyan,
    shortTag: 'GUITAR',
    description: (lvl) =>
      lvl === 1
        ? 'Guitar fires +2 extra angled musical notes per strum (3-note chord).'
        : `Add +2 more spread notes (${1 + lvl * 2}-note chord fan).`,
  },
  {
    id: 'overdrive_amp',
    name: 'Overdrive Amp',
    category: 'guitar',
    rarity: 'common',
    maxLevel: 3,
    icon: '🔥',
    accentColor: COLORS.orange,
    shortTag: 'GUITAR',
    description: (lvl) =>
      `Notes scorch enemies with sizzling Distortion (${lvl * 12} DPS for 3s).`,
  },
  {
    id: 'reverb_chamber',
    name: 'Reverb Chamber',
    category: 'guitar',
    rarity: 'common',
    maxLevel: 3,
    icon: '〰️',
    accentColor: COLORS.violet,
    shortTag: 'GUITAR',
    description: (lvl) =>
      `Musical notes ricochet off walls & amp pillars up to ${lvl} time${lvl > 1 ? 's' : ''}.`,
  },
  {
    id: 'double_time_shred',
    name: 'Double-Time Shred',
    category: 'guitar',
    rarity: 'common',
    maxLevel: 4,
    icon: '⚡',
    accentColor: COLORS.lime,
    shortTag: 'GUITAR',
    description: () => '+22% guitar fire rate and +12% faster musical notes.',
  },
  {
    id: 'piercing_solo',
    name: 'Piercing Solo',
    category: 'guitar',
    rarity: 'rare',
    maxLevel: 3,
    icon: '🎵',
    accentColor: COLORS.cyan,
    shortTag: 'GUITAR',
    description: (lvl) => `Guitar notes pierce through +${lvl} additional enemies.`,
  },
  {
    id: 'golden_pick',
    name: 'Golden Pick',
    category: 'guitar',
    rarity: 'rare',
    maxLevel: 4,
    icon: '✨',
    accentColor: COLORS.gold,
    shortTag: 'GUITAR',
    description: () => '+24% base note damage and stronger On-Beat crits (+20%).',
  },

  // Layered Instrument Additions
  {
    id: 'kick_drum',
    name: 'Kick Drum',
    category: 'instrument',
    rarity: 'epic',
    maxLevel: 3,
    icon: '🥁',
    accentColor: COLORS.magenta,
    shortTag: 'INSTRUMENT',
    description: (lvl) =>
      lvl === 1
        ? 'Dashing unleashes a booming bass shockwave that damages & knocks back foes.'
        : `Bigger, harder-hitting Kick Drum shockwave (Rank ${lvl}).`,
  },
  {
    id: 'brass_trumpet',
    name: 'Brass Trumpet',
    category: 'instrument',
    rarity: 'epic',
    maxLevel: 3,
    icon: '🎺',
    accentColor: COLORS.gold,
    shortTag: 'INSTRUMENT',
    description: (lvl) =>
      lvl === 1
        ? 'Every 5th guitar shot blasts a wide, piercing golden trumpet wave!'
        : `Fires a wider, stronger Brass Trumpet wave every ${Math.max(3, 6 - lvl)} shots.`,
  },
  {
    id: 'bassline_orbs',
    name: 'Bassline Orbs',
    category: 'instrument',
    rarity: 'epic',
    maxLevel: 3,
    icon: '🎻',
    accentColor: COLORS.violet,
    shortTag: 'INSTRUMENT',
    description: (lvl) =>
      `Summons ${1 + lvl} orbiting low-end bass notes around Timmy that slice nearby foes.`,
  },
  {
    id: 'crash_cymbal',
    name: 'Crash Cymbal',
    category: 'instrument',
    rarity: 'epic',
    maxLevel: 3,
    icon: '💿',
    accentColor: COLORS.warmAmber,
    shortTag: 'INSTRUMENT',
    description: (lvl) =>
      lvl === 1
        ? 'Power Chord also launches a spinning metallic boomerang cymbal through crowds.'
        : `Launches ${lvl} piercing Crash Cymbal boomerangs on every Power Chord.`,
  },
  {
    id: 'keytar_arc',
    name: 'Keytar Arc',
    category: 'instrument',
    rarity: 'epic',
    maxLevel: 3,
    icon: '🎹',
    accentColor: COLORS.cyan,
    shortTag: 'INSTRUMENT',
    description: (lvl) =>
      `Guitar hits chain electric cyan synth lightning to ${1 + lvl} nearby foes.`,
  },

  // Stagecraft & Survival
  {
    id: 'soundcheck',
    name: 'Soundcheck',
    category: 'stagecraft',
    rarity: 'common',
    maxLevel: 5,
    icon: '💚',
    accentColor: COLORS.lime,
    shortTag: 'STAGECRAFT',
    description: () => '+25 Max HP and immediately heal 40% of Timmy’s health.',
  },
  {
    id: 'stage_dive',
    name: 'Stage Dive',
    category: 'stagecraft',
    rarity: 'common',
    maxLevel: 3,
    icon: '👟',
    accentColor: COLORS.cyan,
    shortTag: 'STAGECRAFT',
    description: () => '-22% Dash cooldown and +12% movement speed.',
  },
  {
    id: 'encore_shield',
    name: 'Encore Shield',
    category: 'stagecraft',
    rarity: 'rare',
    maxLevel: 3,
    icon: '🛡️',
    accentColor: COLORS.cyan,
    shortTag: 'STAGECRAFT',
    description: (lvl) =>
      `Start every wave with ${lvl} glowing harmonic shield charge${lvl > 1 ? 's' : ''} blocking free hits.`,
  },
  {
    id: 'pocket_groove',
    name: 'Pocket Groove',
    category: 'stagecraft',
    rarity: 'rare',
    maxLevel: 3,
    icon: '🎧',
    accentColor: COLORS.gold,
    shortTag: 'STAGECRAFT',
    description: () =>
      '+45ms wider On-Beat timing window and -15% Power Chord cooldown.',
  },
];

export function getUpgradeDef(id: UpgradeId): UpgradeDef | undefined {
  return UPGRADE_POOL.find((u) => u.id === id);
}

export function getUpgradeLevel(player: Player, id: UpgradeId): number {
  return player.upgrades[id] ?? 0;
}

/**
 * Drafts up to `count` distinct eligible upgrades (respecting maxLevel).
 * Guarantees at least one Instrument or Guitar evolution when available so builds stay exciting.
 */
export function draftUpgrades(
  player: Player,
  count = 3,
  rng: () => number = Math.random,
): UpgradeDef[] {
  const eligible = UPGRADE_POOL.filter((u) => getUpgradeLevel(player, u.id) < u.maxLevel);
  if (eligible.length <= count) {
    return [...eligible];
  }

  const picked: UpgradeDef[] = [];
  const pool = [...eligible];

  // Slightly weight instruments on early waves so players quickly enjoy layering new instruments!
  while (picked.length < count && pool.length > 0) {
    const weights = pool.map((u) => {
      const owned = getUpgradeLevel(player, u.id);
      if (u.category === 'instrument' && owned === 0) return 2.2;
      if (u.rarity === 'epic') return 1.5;
      if (u.rarity === 'rare') return 1.3;
      return 1.0;
    });

    const total = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * total;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }

    picked.push(pool[chosenIdx]);
    pool.splice(chosenIdx, 1);
  }

  return picked;
}

export function applyUpgrade(player: Player, id: UpgradeId): void {
  const def = getUpgradeDef(id);
  if (!def) return;
  const current = getUpgradeLevel(player, id);
  if (current >= def.maxLevel) return;

  const next = current + 1;
  player.upgrades[id] = next;

  switch (id) {
    case 'power_triad':
      player.stats.extraNotes += 1; // each rank adds 1 left+right pair (+2 notes)
      break;
    case 'overdrive_amp':
      player.stats.distortionDps = next * 12;
      break;
    case 'reverb_chamber':
      player.stats.bounces = next;
      break;
    case 'double_time_shred':
      player.stats.fireRate *= 1.22;
      player.stats.projectileSpeed *= 1.12;
      break;
    case 'piercing_solo':
      player.stats.pierce = next;
      break;
    case 'golden_pick':
      player.stats.damage = Math.round(player.stats.damage * 1.24);
      player.stats.onBeatBonusMult += 0.2;
      break;
    case 'kick_drum':
      player.stats.kickDrumLevel = next;
      break;
    case 'brass_trumpet':
      player.stats.brassTrumpetLevel = next;
      break;
    case 'bassline_orbs':
      player.stats.basslineOrbsLevel = next;
      break;
    case 'crash_cymbal':
      player.stats.crashCymbalLevel = next;
      break;
    case 'keytar_arc':
      player.stats.keytarArcLevel = next;
      break;
    case 'soundcheck':
      player.stats.maxHp += 25;
      player.maxHp = player.stats.maxHp;
      player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.4));
      break;
    case 'stage_dive':
      player.stats.dashCooldown *= 0.78;
      player.stats.moveSpeed = Math.round(player.stats.moveSpeed * 1.12);
      break;
    case 'encore_shield':
      player.stats.encoreShieldMax = next;
      player.shieldCharges = Math.max(player.shieldCharges, next);
      break;
    case 'pocket_groove':
      player.stats.beatWindowBonusMs += 45;
      player.stats.specialCooldown *= 0.85;
      break;
    default:
      break;
  }
}
