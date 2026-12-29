import { describe, expect, it } from 'vitest';
import { analyzePatterns, validatePlay } from '../analyzer';
import { CLASSIC_RULES, STAGE1_RULES } from '../presets';
import { Card } from '../types';

const c = (id: string, rankId: string, order: number, opts?: Partial<Card>): Card => ({
  id,
  suit: opts?.isJoker ? 'joker' : 'spade',
  rankId,
  label: opts?.label ?? rankId,
  order,
  canStraight: opts?.canStraight ?? (rankId !== '2' && !opts?.isJoker),
  isJoker: opts?.isJoker,
  jokerKind: opts?.jokerKind,
});

const sj = (idx = 0) => c(`SJ-${idx}`, 'SJ', 13, { label: '小王', isJoker: true, jokerKind: 'small' });
const bj = (idx = 0) => c(`BJ-${idx}`, 'BJ', 14, { label: '大王', isJoker: true, jokerKind: 'big' });
const cj = (idx = 0) => c(`CJ-${idx}`, 'CJ', 15, { label: '彩王', isJoker: true, jokerKind: 'color' });

describe('pattern analyzer & joker boundaries', () => {
  it('same-color double jokers are always normal pairs, never bombs', () => {
    const doubleSmall = analyzePatterns([sj(0), sj(1)], STAGE1_RULES);
    expect(doubleSmall[0].type).toBe('pair');
    expect(doubleSmall[0].isBomb).toBe(false);

    const doubleBig = analyzePatterns([bj(0), bj(1)], CLASSIC_RULES);
    expect(doubleBig[0].type).toBe('pair');
    expect(doubleBig[0].isBomb).toBe(false);

    const doubleColor = analyzePatterns([cj(0), cj(1)], STAGE1_RULES);
    expect(doubleColor[0].type).toBe('pair');
    expect(doubleColor[0].isBomb).toBe(false);
  });

  it('distinct joker pairs are dual joker bombs; mixed 3 jokers are rejected; 3 distinct jokers are tri joker bomb', () => {
    const classicRocket = analyzePatterns([sj(0), bj(0)], CLASSIC_RULES);
    expect(classicRocket[0].type).toBe('dual_joker_bomb');
    expect(classicRocket[0].isBomb).toBe(true);

    // 2 大 + 1 小（杂色三王）绝不算王炸
    const mixedThree = analyzePatterns([bj(0), bj(1), sj(0)], STAGE1_RULES);
    expect(mixedThree.length).toBe(0);
    const mixedRes = validatePlay([bj(0), bj(1), sj(0)], null, STAGE1_RULES);
    expect(mixedRes.valid).toBe(false);
    expect(mixedRes.reason).toContain('杂色王');

    // 小 + 大 + 彩（三张全异色）算三色王炸
    const triDistinct = analyzePatterns([sj(0), bj(0), cj(0)], STAGE1_RULES);
    expect(triDistinct[0].type).toBe('tri_joker_bomb');
    expect(triDistinct[0].isBomb).toBe(true);
  });

  it('stage 1 enforces 6-card straight, 4-pair seq, no triple-single, four not bomb, five bomb', () => {
    const s5 = [c('s3', '3', 0), c('s4', '4', 1), c('s5', '5', 2), c('s6', '6', 3), c('s7', '7', 4)];
    expect(analyzePatterns(s5, CLASSIC_RULES)[0].type).toBe('straight');
    expect(analyzePatterns(s5, STAGE1_RULES).length).toBe(0);

    const s6 = [...s5, c('s8', '8', 5)];
    expect(analyzePatterns(s6, STAGE1_RULES)[0].type).toBe('straight');

    const p3 = [c('a3', '3', 0), c('b3', '3', 0), c('a4', '4', 1), c('b4', '4', 1), c('a5', '5', 2), c('b5', '5', 2)];
    expect(analyzePatterns(p3, CLASSIC_RULES)[0].type).toBe('pair_seq');
    expect(analyzePatterns(p3, STAGE1_RULES).length).toBe(0);

    const t1 = [c('a7', '7', 4), c('b7', '7', 4), c('c7', '7', 4), c('a3', '3', 0)];
    expect(analyzePatterns(t1, CLASSIC_RULES)[0].type).toBe('triple_single');
    expect(analyzePatterns(t1, STAGE1_RULES).length).toBe(0);

    const f4 = [c('a9', '9', 6), c('b9', '9', 6), c('c9', '9', 6), c('d9', '9', 6)];
    expect(analyzePatterns(f4, CLASSIC_RULES)[0].type).toBe('four_bomb');
    expect(analyzePatterns(f4, STAGE1_RULES).length).toBe(0);

    const f5 = [...f4, c('e9', '9', 6)];
    expect(analyzePatterns(f5, STAGE1_RULES)[0].type).toBe('five_bomb');
  });

  it('bomb order switches cleanly between five > tri-joker and tri-joker > five', () => {
    const five3 = analyzePatterns(
      [c('a3', '3', 0), c('b3', '3', 0), c('c3', '3', 0), c('d3', '3', 0), c('e3', '3', 0)],
      STAGE1_RULES
    )[0];
    const dualRocket = analyzePatterns([sj(0), bj(0)], STAGE1_RULES)[0];
    const triRocket = analyzePatterns([sj(0), bj(0), cj(0)], STAGE1_RULES)[0];

    // 默认阶段 1: 五花 > 三色王 > 双色王
    expect(validatePlay(five3.cards, dualRocket, STAGE1_RULES).valid).toBe(true);
    expect(validatePlay(five3.cards, triRocket, STAGE1_RULES).valid).toBe(true);
    expect(validatePlay(triRocket.cards, five3, STAGE1_RULES).valid).toBe(false);

    // 热切换为: 三色王 > 五花 > 双色王
    const altRules = { ...STAGE1_RULES, bombOrder: 'tri-joker>five>dual-joker>four' as const };
    expect(validatePlay(triRocket.cards, five3, altRules).valid).toBe(true);
    expect(validatePlay(five3.cards, triRocket, altRules).valid).toBe(false);
  });

  it('airplane attachment rules always follow tripleMode', () => {
    const planeBare = [
      c('a5', '5', 2), c('b5', '5', 2), c('c5', '5', 2),
      c('a6', '6', 3), c('b6', '6', 3), c('c6', '6', 3),
    ];
    const planeSingle = [...planeBare, c('a3', '3', 0), c('a4', '4', 1)];
    const planePair = [...planeBare, c('a3', '3', 0), c('b3', '3', 0), c('a4', '4', 1), c('b4', '4', 1)];

    // 原版：不带 / 带单 / 带对均允许
    expect(analyzePatterns(planeBare, CLASSIC_RULES).some((p) => p.type === 'airplane')).toBe(true);
    expect(analyzePatterns(planeSingle, CLASSIC_RULES).some((p) => p.type === 'airplane_single')).toBe(true);
    expect(analyzePatterns(planePair, CLASSIC_RULES).some((p) => p.type === 'airplane_pair')).toBe(true);

    // free-or-pair：禁带单，允许不带与带对
    const fop = { ...CLASSIC_RULES, tripleMode: 'free-or-pair' as const };
    expect(analyzePatterns(planeBare, fop).some((p) => p.type === 'airplane')).toBe(true);
    expect(analyzePatterns(planeSingle, fop).some((p) => p.type === 'airplane_single')).toBe(false);
    expect(analyzePatterns(planePair, fop).some((p) => p.type === 'airplane_pair')).toBe(true);

    // pair-only：仅允许带对，禁止不带与带单
    const po = { ...CLASSIC_RULES, tripleMode: 'pair-only' as const };
    expect(analyzePatterns(planeBare, po).some((p) => p.type === 'airplane')).toBe(false);
    expect(analyzePatterns(planeSingle, po).some((p) => p.type === 'airplane_single')).toBe(false);
    expect(analyzePatterns(planePair, po).some((p) => p.type === 'airplane_pair')).toBe(true);
  });

  it('orders main cards before wings for triple, four-attach, and airplane plays', () => {
    // 3带2：QQQ 带 44（副牌点数更小，也要放在三张后面）
    const triplePair = analyzePatterns(
      [c('a4', '4', 1), c('b4', '4', 1), c('aQ', 'Q', 9), c('bQ', 'Q', 9), c('cQ', 'Q', 9)],
      CLASSIC_RULES
    ).find((p) => p.type === 'triple_pair')!;
    expect(triplePair.cards.map((x) => x.rankId)).toEqual(['Q', 'Q', 'Q', '4', '4']);

    // 3带1：JJJ 带 3
    const tripleSingle = analyzePatterns(
      [c('a3', '3', 0), c('aJ', 'J', 8), c('bJ', 'J', 8), c('cJ', 'J', 8)],
      CLASSIC_RULES
    ).find((p) => p.type === 'triple_single')!;
    expect(tripleSingle.cards.map((x) => x.rankId)).toEqual(['J', 'J', 'J', '3']);

    // 四带两对：QQQQ 带 33 55
    const fourTwoPairs = analyzePatterns(
      [
        c('a3', '3', 0), c('b3', '3', 0),
        c('a5', '5', 2), c('b5', '5', 2),
        c('aQ', 'Q', 9), c('bQ', 'Q', 9), c('cQ', 'Q', 9), c('dQ', 'Q', 9),
      ],
      CLASSIC_RULES
    ).find((p) => p.type === 'four_attach')!;
    expect(fourTwoPairs.cards.map((x) => x.rankId)).toEqual(['Q', 'Q', 'Q', 'Q', '3', '3', '5', '5']);

    // 飞机带对：JJJ QQQ 带 33 44
    const planePair = analyzePatterns(
      [
        c('a3', '3', 0), c('b3', '3', 0),
        c('a4', '4', 1), c('b4', '4', 1),
        c('aJ', 'J', 8), c('bJ', 'J', 8), c('cJ', 'J', 8),
        c('aQ', 'Q', 9), c('bQ', 'Q', 9), c('cQ', 'Q', 9),
      ],
      CLASSIC_RULES
    ).find((p) => p.type === 'airplane_pair')!;
    expect(planePair.cards.map((x) => x.rankId)).toEqual(['J', 'J', 'J', 'Q', 'Q', 'Q', '3', '3', '4', '4']);
  });
});
