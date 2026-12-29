import { describe, expect, it } from 'vitest';
import { Card } from '../types';
import { detectHandBombTiers, getBombTier } from '../gameEngine';
import { CLASSIC_RULES } from '../presets';

function makeCard(id: string, label: string, order: number, opts?: Partial<Card>): Card {
  return {
    id,
    suit: opts?.isJoker ? 'joker' : 'spade',
    rankId: label,
    label,
    order,
    canStraight: !opts?.isJoker && order < 15,
    ...opts,
  };
}

describe('detectHandBombTiers', () => {
  it('distinguishes four_bomb/dual_joker (standard) from five_bomb/tri_joker (super)', () => {
    expect(getBombTier('four_bomb')).toBe('standard');
    expect(getBombTier('dual_joker_bomb')).toBe('standard');
    expect(getBombTier('five_bomb')).toBe('super');
    expect(getBombTier('tri_joker_bomb')).toBe('super');
    expect(getBombTier('quad_joker_bomb')).toBe('super');
    expect(getBombTier('triple')).toBeNull();

    const rules = { ...CLASSIC_RULES, fiveCardBombEnabled: true, triJokerRule: 'all-distinct-only' as const };
    const hand: Card[] = [
      makeCard('a1', 'A', 14),
      makeCard('a2', 'A', 14),
      makeCard('a3', 'A', 14),
      makeCard('a4', 'A', 14),
      makeCard('k1', 'K', 13),
      makeCard('k2', 'K', 13),
      makeCard('k3', 'K', 13),
      makeCard('k4', 'K', 13),
      makeCard('k5', 'K', 13),
      makeCard('q1', 'Q', 12),
      makeCard('q2', 'Q', 12),
      makeCard('q3', 'Q', 12),
      makeCard('js', '小王', 16, { isJoker: true, jokerKind: 'small' }),
      makeCard('jb', '大王', 17, { isJoker: true, jokerKind: 'big' }),
      makeCard('jc', '教皇', 18, { isJoker: true, jokerKind: 'color' }),
    ];

    const map = detectHandBombTiers(hand, rules);
    expect(map.get('a1')).toBe('standard');
    expect(map.get('a4')).toBe('standard');
    expect(map.get('k1')).toBe('super');
    expect(map.get('k5')).toBe('super');
    expect(map.get('q1')).toBeUndefined(); // 三张不算炸弹，绝不勾勒
    expect(map.get('js')).toBe('super');
    expect(map.get('jb')).toBe('super');
    expect(map.get('jc')).toBe('super');
  });

  it('respects dual/tri joker rule switches and never outlines incomplete sets', () => {
    const hand: Card[] = [
      makeCard('js', '小王', 16, { isJoker: true, jokerKind: 'small' }),
      makeCard('jb', '大王', 17, { isJoker: true, jokerKind: 'big' }),
      makeCard('jc', '教皇', 18, { isJoker: true, jokerKind: 'color' }),
    ];
    // classic dual only + tri off -> 只勾勒大小王为 standard，不勾勒教皇
    const m1 = detectHandBombTiers(hand, {
      ...CLASSIC_RULES,
      dualJokerRule: 'classic-only',
      triJokerRule: 'off',
      quadJokerRule: 'off',
    });
    expect(m1.get('js')).toBe('standard');
    expect(m1.get('jb')).toBe('standard');
    expect(m1.get('jc')).toBeUndefined();

    // 只有两张相同点数绝不勾勒
    const m2 = detectHandBombTiers(
      [makeCard('9a', '9', 9), makeCard('9b', '9', 9), makeCard('9c', '9', 9)],
      CLASSIC_RULES
    );
    expect(m2.size).toBe(0);
  });
});
