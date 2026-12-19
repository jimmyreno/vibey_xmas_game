import { describe, expect, it } from 'vitest';
import {
  getBpmForWave,
  getHeadphoneBossHp,
  getOldLadyBossHp,
} from '../game/constants';
import { getWaveBossPlan } from '../game/waves';

describe('Wave & Boss progression', () => {
  it('schedules Headphone Monster for Waves 1-5 and Angry Old Lady for Waves 6-10', () => {
    for (let w = 1; w <= 5; w++) {
      expect(getWaveBossPlan(w)).toBe('headphone');
    }
    for (let w = 6; w <= 10; w++) {
      expect(getWaveBossPlan(w)).toBe('old_lady');
    }
  });

  it('alternates bosses in Endless Mode and spawns Double-Boss every 5 endless waves', () => {
    expect(getWaveBossPlan(11)).toBe('headphone');
    expect(getWaveBossPlan(12)).toBe('old_lady');
    expect(getWaveBossPlan(13)).toBe('headphone');
    expect(getWaveBossPlan(14)).toBe('old_lady');
    expect(getWaveBossPlan(15)).toBe('double_boss');
    expect(getWaveBossPlan(20)).toBe('double_boss');
  });

  it('gives the Waves 6-10 Angry Old Lady strictly higher HP than Waves 1-5 Headphone Monster', () => {
    const maxHeadphoneCampaignHp = getHeadphoneBossHp(5);
    const minOldLadyCampaignHp = getOldLadyBossHp(6);
    expect(minOldLadyCampaignHp).toBeGreaterThan(maxHeadphoneCampaignHp);

    // Monotonic escalation within each arc
    expect(getHeadphoneBossHp(5)).toBeGreaterThan(getHeadphoneBossHp(1));
    expect(getOldLadyBossHp(10)).toBeGreaterThan(getOldLadyBossHp(6));
  });

  it('ramps musical BPM across waves and caps sensibly in endless mode', () => {
    expect(getBpmForWave(10)).toBeGreaterThan(getBpmForWave(1));
    expect(getBpmForWave(25)).toBeLessThanOrEqual(156);
  });
});
