import { describe, expect, it } from 'vitest';
import { runSimulation } from '../../ai/simulator';
import { CLASSIC_DECK, CLASSIC_RULES, STAGE1_FIVE_SUIT_DECK, STAGE1_RULES } from '../presets';

describe('AI simulator stability', () => {
  it('completes 30 games cleanly in both classic and stage 1 presets', () => {
    const classic = runSimulation(CLASSIC_DECK, CLASSIC_RULES, 30, '经典测试');
    expect(classic.runs).toBe(30);
    expect(classic.landlordWinRate + classic.farmerWinRate).toBeCloseTo(100, 0);
    expect(classic.avgRounds).toBeGreaterThan(2);

    const stage1 = runSimulation(
      { ...STAGE1_FIVE_SUIT_DECK, extraFaceCards: 1, colorJokerCount: 1 },
      STAGE1_RULES,
      30,
      '阶段1满配测试'
    );
    expect(stage1.runs).toBe(30);
    expect(stage1.landlordWinRate + stage1.farmerWinRate).toBeCloseTo(100, 0);
    expect(stage1.avgPlays).toBeGreaterThan(classic.avgPlays - 2);
  });
});
