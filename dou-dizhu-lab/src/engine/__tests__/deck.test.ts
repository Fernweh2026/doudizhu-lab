import { describe, expect, it } from 'vitest';
import { buildDeck, summarizeDeck } from '../deck';
import { CLASSIC_DECK, STAGE1_FIVE_SUIT_DECK } from '../presets';

describe('deck builder & math', () => {
  it('classic 4-suit deck has 54 cards (17/3 deal)', () => {
    const { cards } = buildDeck(CLASSIC_DECK);
    const sum = summarizeDeck(CLASSIC_DECK, 3);
    expect(cards.length).toBe(54);
    expect(sum.totalCards).toBe(54);
    expect(sum.activeDeal.handPerPlayer).toBe(17);
    expect(sum.activeDeal.bottomCards).toBe(3);
  });

  it('5-suit deck has 67 cards (21/4 deal recommended)', () => {
    const sum = summarizeDeck(STAGE1_FIVE_SUIT_DECK, 3);
    expect(sum.totalCards).toBe(67);
    expect(sum.maxSameRankCount).toBe(5);
    expect(sum.activeDeal.handPerPlayer * 3 + sum.activeDeal.bottomCards).toBe(67);
    expect(sum.activeDeal.bottomCards).toBe(4);
  });

  it('extra face cards scale with suit count', () => {
    const sum4f1 = summarizeDeck({ ...CLASSIC_DECK, extraFaceCards: 1 }, 3);
    expect(sum4f1.totalCards).toBe(4 * 14 + 2); // 58

    const sum4f2 = summarizeDeck({ ...CLASSIC_DECK, extraFaceCards: 2 }, 3);
    expect(sum4f2.totalCards).toBe(4 * 15 + 2); // 62

    const sum5f1 = summarizeDeck({ ...STAGE1_FIVE_SUIT_DECK, extraFaceCards: 1 }, 3);
    expect(sum5f1.totalCards).toBe(5 * 14 + 2); // 72
    expect(sum5f1.activeDeal.handPerPlayer).toBe(23);
    expect(sum5f1.activeDeal.bottomCards).toBe(3);

    const sum5f2 = summarizeDeck({ ...STAGE1_FIVE_SUIT_DECK, extraFaceCards: 2 }, 3);
    expect(sum5f2.totalCards).toBe(5 * 15 + 2); // 77
  });

  it('extra jokers add exact card count and respect position ordering', () => {
    const cfg = {
      ...STAGE1_FIVE_SUIT_DECK,
      extraFaceCards: 2 as const,
      extraFacePosition: 'between-K-A' as const,
      smallJokerCount: 2,
      bigJokerCount: 2,
      colorJokerCount: 1,
    };
    const { cards, rankDefs } = buildDeck(cfg);
    expect(cards.length).toBe(5 * 15 + 5); // 80
    const kOrder = rankDefs.find((r) => r.id === 'K')!.order;
    const f1Order = rankDefs.find((r) => r.id === 'F1')!.order;
    const f2Order = rankDefs.find((r) => r.id === 'F2')!.order;
    const aOrder = rankDefs.find((r) => r.id === 'A')!.order;
    expect(kOrder).toBeLessThan(f1Order);
    expect(f1Order).toBeLessThan(f2Order);
    expect(f2Order).toBeLessThan(aOrder);
    expect(rankDefs.find((r) => r.id === 'CJ')!.order).toBeGreaterThan(rankDefs.find((r) => r.id === 'BJ')!.order);
  });

  it('respects custom jokerOrder cleanly', () => {
    const { rankDefs } = buildDeck({
      ...STAGE1_FIVE_SUIT_DECK,
      colorJokerCount: 1,
      jokerOrder: ['color', 'small', 'big'],
    });
    const cj = rankDefs.find((r) => r.id === 'CJ')!.order;
    const sj = rankDefs.find((r) => r.id === 'SJ')!.order;
    const bj = rankDefs.find((r) => r.id === 'BJ')!.order;
    expect(cj).toBeLessThan(sj);
    expect(sj).toBeLessThan(bj);
  });
});
