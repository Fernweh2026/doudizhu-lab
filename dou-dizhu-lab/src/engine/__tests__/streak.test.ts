import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WIN_STREAK_CONFIG,
  applyWinStreakToDeltas,
  getWinStreakMultiplier,
  normalizeWinStreakConfig,
} from '../gameEngine';

describe('win streak multiplier', () => {
  it('activates only on wins AFTER reaching thresholds and caps at tier2', () => {
    expect(getWinStreakMultiplier(0)).toBe(1);
    expect(getWinStreakMultiplier(1)).toBe(1);
    expect(getWinStreakMultiplier(2)).toBe(1); // 第3局本身不加倍
    expect(getWinStreakMultiplier(3)).toBe(2); // 第4局起 ×2
    expect(getWinStreakMultiplier(4)).toBe(2); // 第5局仍 ×2
    expect(getWinStreakMultiplier(5)).toBe(4); // 第6局起 ×4
    expect(getWinStreakMultiplier(9)).toBe(4); // 5连胜封顶 ×4
  });

  it('gives winners independent bonuses while keeping losers strictly at base stake', () => {
    // 农民 0(赛前3连胜 -> ×2), 农民 1(赛前1连胜 -> ×1), 地主 2(输家，赛前5连胜 -> 清零)
    const res = applyWinStreakToDeltas([400, 400, -800], 10, 40, 128, [3, 1, 5], DEFAULT_WIN_STREAK_CONFIG);
    expect(res.deltas).toEqual([800, 400, -800]);
    expect(res.streakBonuses).toEqual([400, 0, 0]);
    expect(res.streakMultipliers).toEqual([2, 1, 1]);
    expect(res.nextStreaks).toEqual([4, 2, 0]);
  });

  it('truncates streak gain strictly by multiplierCap', () => {
    // 场倍 100，封顶 128，地主赛前 5 连胜(×4) -> 实际封顶在 128 倍
    const res = applyWinStreakToDeltas([2000, -1000, -1000], 10, 100, 128, [5, 0, 0], DEFAULT_WIN_STREAK_CONFIG);
    expect(res.deltas).toEqual([2560, -1000, -1000]);
    expect(res.streakBonuses).toEqual([560, 0, 0]);
    expect(res.nextStreaks).toEqual([6, 0, 0]);

    // 已经打满封顶 128 时，连胜不再突破上限
    const capped = applyWinStreakToDeltas([1280, 1280, -2560], 10, 128, 128, [5, 3, 0], DEFAULT_WIN_STREAK_CONFIG);
    expect(capped.deltas).toEqual([1280, 1280, -2560]);
    expect(capped.streakBonuses).toEqual([0, 0, 0]);
  });

  it('allows full streak multiplier when multiplierCap is 0 (uncapped)', () => {
    const res = applyWinStreakToDeltas([2560, -1280, -1280], 10, 128, 0, [5, 0, 0], DEFAULT_WIN_STREAK_CONFIG);
    expect(res.deltas).toEqual([10240, -1280, -1280]);
    expect(res.streakBonuses).toEqual([7680, 0, 0]);
  });

  it('supports custom thresholds/multipliers, disabled toggle, and safe normalization', () => {
    const cfg = normalizeWinStreakConfig({
      enabled: true,
      tier1Threshold: 4,
      tier1Multiplier: 1.5,
      tier2Threshold: 3, // 非法 <= tier1，应自动抬升到 5
      tier2Multiplier: 2,
    });
    expect(cfg.tier2Threshold).toBe(5);
    expect(getWinStreakMultiplier(3, cfg)).toBe(1);
    expect(getWinStreakMultiplier(4, cfg)).toBe(1.5);
    expect(getWinStreakMultiplier(5, cfg)).toBe(3);

    expect(getWinStreakMultiplier(5, { ...cfg, enabled: false })).toBe(1);
  });
});
