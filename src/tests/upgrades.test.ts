import { describe, expect, it } from 'vitest';
import { createPlayer } from '../game/player';
import {
  UPGRADE_POOL,
  applyUpgrade,
  draftUpgrades,
  getUpgradeLevel,
} from '../game/upgrades';

describe('Roguelite upgrades', () => {
  it('drafts 3 unique eligible cards and excludes maxed upgrades', () => {
    const player = createPlayer();
    const cards = draftUpgrades(player, 3, () => 0.42);
    expect(cards).toHaveLength(3);
    const ids = new Set(cards.map((c) => c.id));
    expect(ids.size).toBe(3);

    // Max out kick_drum (maxLevel 3) and ensure it never drafts again
    applyUpgrade(player, 'kick_drum');
    applyUpgrade(player, 'kick_drum');
    applyUpgrade(player, 'kick_drum');
    expect(getUpgradeLevel(player, 'kick_drum')).toBe(3);

    for (let i = 0; i < 15; i++) {
      const sample = draftUpgrades(player, 3);
      expect(sample.some((u) => u.id === 'kick_drum')).toBe(false);
    }
  });

  it('applies guitar evolutions, layered instruments, and stagecraft stats cleanly', () => {
    const player = createPlayer();
    const initialMaxHp = player.maxHp;

    applyUpgrade(player, 'power_triad');
    applyUpgrade(player, 'brass_trumpet');
    applyUpgrade(player, 'bassline_orbs');
    applyUpgrade(player, 'crash_cymbal');
    applyUpgrade(player, 'keytar_arc');
    applyUpgrade(player, 'encore_shield');
    applyUpgrade(player, 'soundcheck');
    applyUpgrade(player, 'pocket_groove');

    expect(player.stats.extraNotes).toBe(1);
    expect(player.stats.brassTrumpetLevel).toBe(1);
    expect(player.stats.basslineOrbsLevel).toBe(1);
    expect(player.stats.crashCymbalLevel).toBe(1);
    expect(player.stats.keytarArcLevel).toBe(1);
    expect(player.shieldCharges).toBe(1);
    expect(player.maxHp).toBe(initialMaxHp + 25);
    expect(player.stats.beatWindowBonusMs).toBe(45);
  });

  it('contains all 15 distinct planned upgrades', () => {
    expect(UPGRADE_POOL.length).toBe(15);
  });
});
