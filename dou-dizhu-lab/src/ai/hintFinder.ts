import { analyzePatterns, validatePlay } from '../engine/analyzer';
import { Card, HandPattern, RuleConfig } from '../engine/types';

function groupByOrder(cards: Card[]): Map<number, Card[]> {
  const m = new Map<number, Card[]>();
  for (const c of cards) {
    const arr = m.get(c.order);
    if (arr) arr.push(c);
    else m.set(c.order, [c]);
  }
  return m;
}

/** 从手牌中选择 k 张最小的单牌作为带牌（尽量不拆炸弹/对子） */
function pickSmallestSingles(
  groups: Map<number, Card[]>,
  orders: number[],
  excludeOrders: Set<number>,
  count: number,
  allowJokers: boolean
): Card[] | null {
  const chosen: Card[] = [];
  // 先拿孤张
  for (const o of orders) {
    if (excludeOrders.has(o)) continue;
    const grp = groups.get(o)!;
    if (!allowJokers && grp[0].isJoker) continue;
    if (grp.length === 1) {
      chosen.push(grp[0]);
      if (chosen.length === count) return chosen;
    }
  }
  // 再拿对子里的牌
  for (const o of orders) {
    if (excludeOrders.has(o)) continue;
    const grp = groups.get(o)!;
    if (!allowJokers && grp[0].isJoker) continue;
    if (grp.length === 2) {
      for (const c of grp) {
        chosen.push(c);
        if (chosen.length === count) return chosen;
      }
    }
  }
  // 最后才拆三张/四张（尽量不拆五花炸）
  for (const o of orders) {
    if (excludeOrders.has(o)) continue;
    const grp = groups.get(o)!;
    if (!allowJokers && grp[0].isJoker) continue;
    if (grp.length >= 3 && grp.length <= 4) {
      for (const c of grp) {
        chosen.push(c);
        if (chosen.length === count) return chosen;
      }
    }
  }
  return null;
}

/** 从手牌中选择 k 对最小的对子作为带牌（尽量不拆炸弹） */
function pickSmallestPairs(
  groups: Map<number, Card[]>,
  orders: number[],
  excludeOrders: Set<number>,
  pairCount: number,
  allowJokers: boolean
): Card[] | null {
  const chosen: Card[] = [];
  let pairsFound = 0;

  for (const pass of [2, 3, 4]) {
    for (const o of orders) {
      if (excludeOrders.has(o)) continue;
      const grp = groups.get(o)!;
      if (!allowJokers && grp[0].isJoker) continue;
      if (grp.length === pass) {
        chosen.push(grp[0], grp[1]);
        pairsFound += 1;
        if (pairsFound === pairCount) return chosen;
      }
    }
  }
  return null;
}

function addCandidate(
  out: HandPattern[],
  seenKeys: Set<string>,
  cards: Card[],
  prevPattern: HandPattern | null,
  rules: RuleConfig,
  handSize: number,
  bombsUsed: number
) {
  const key = cards
    .map((c) => c.id)
    .sort()
    .join(',');
  if (seenKeys.has(key)) return;
  const res = validatePlay(cards, prevPattern, rules, {
    playerHandSize: handSize,
    playerBombsUsed: bombsUsed,
  });
  if (res.valid && res.pattern) {
    seenKeys.add(key);
    out.push(res.pattern);
  }
}

/** 枚举所有可用的王炸（双色/三色/四王） */
function collectJokerBombs(hand: Card[], out: HandPattern[], seen: Set<string>, prev: HandPattern | null, rules: RuleConfig, bombsUsed: number) {
  const smalls = hand.filter((c) => c.jokerKind === 'small');
  const bigs = hand.filter((c) => c.jokerKind === 'big');
  const colors = hand.filter((c) => c.jokerKind === 'color');
  const handSize = hand.length;

  // 异色双王
  if (smalls.length > 0 && bigs.length > 0) {
    addCandidate(out, seen, [smalls[0], bigs[0]], prev, rules, handSize, bombsUsed);
  }
  if (smalls.length > 0 && colors.length > 0) {
    addCandidate(out, seen, [smalls[0], colors[0]], prev, rules, handSize, bombsUsed);
  }
  if (bigs.length > 0 && colors.length > 0) {
    addCandidate(out, seen, [bigs[0], colors[0]], prev, rules, handSize, bombsUsed);
  }
  // 三色全异色王炸
  if (smalls.length > 0 && bigs.length > 0 && colors.length > 0) {
    addCandidate(out, seen, [smalls[0], bigs[0], colors[0]], prev, rules, handSize, bombsUsed);
  }
  // 四王（如果开启）
  const jokers = hand.filter((c) => c.isJoker);
  if (rules.quadJokerRule !== 'off' && jokers.length >= 4) {
    addCandidate(out, seen, jokers.slice(0, 4), prev, rules, handSize, bombsUsed);
  }
}

/** 生成指定长度的顺子 / 连对 / 飞机候选 */
function collectSequences(
  groups: Map<number, Card[]>,
  orders: number[],
  minCountPerRank: number,
  targetSeqLen: number | null,
  minSeqLen: number,
  out: HandPattern[],
  seen: Set<string>,
  prev: HandPattern | null,
  rules: RuleConfig,
  handSize: number,
  bombsUsed: number,
  wingMode: 'none' | 'single' | 'pair'
) {
  const eligible = orders.filter((o) => {
    const g = groups.get(o)!;
    return g.length >= minCountPerRank && g[0].canStraight && !g[0].isJoker;
  });

  for (let i = 0; i < eligible.length; i++) {
    const run: number[] = [eligible[i]];
    for (let j = i + 1; j < eligible.length; j++) {
      if (eligible[j] !== eligible[j - 1] + 1) break;
      run.push(eligible[j]);
      const k = run.length;
      if (k < minSeqLen) continue;
      if (targetSeqLen !== null && k !== targetSeqLen) continue;

      const mainCards: Card[] = [];
      for (const o of run) {
        mainCards.push(...groups.get(o)!.slice(0, minCountPerRank));
      }
      const exclude = new Set(run);

      if (wingMode === 'none') {
        addCandidate(out, seen, mainCards, prev, rules, handSize, bombsUsed);
      } else if (wingMode === 'single') {
        const wing = pickSmallestSingles(groups, orders, exclude, k, true);
        if (wing) addCandidate(out, seen, [...mainCards, ...wing], prev, rules, handSize, bombsUsed);
      } else {
        const wing = pickSmallestPairs(groups, orders, exclude, k, true);
        if (wing) addCandidate(out, seen, [...mainCards, ...wing], prev, rules, handSize, bombsUsed);
      }
    }
  }
}

/**
 * 找出手牌在当前 RuleConfig 下能合法打出的所有推荐候选牌型。
 * 用于玩家“提示”按钮与 AI 决策。
 */
export function findLegalMoves(
  hand: Card[],
  prevPattern: HandPattern | null,
  rules: RuleConfig,
  bombsUsed = 0
): HandPattern[] {
  const out: HandPattern[] = [];
  const seen = new Set<string>();
  const groups = groupByOrder(hand);
  const orders = Array.from(groups.keys()).sort((a, b) => a - b);
  const handSize = hand.length;

  // 若手牌本身就是一整手合法牌，优先加入
  if (hand.length <= 20) {
    const whole = analyzePatterns(hand, rules);
    if (whole.length > 0) {
      addCandidate(out, seen, hand, prevPattern, rules, handSize, bombsUsed);
    }
  }

  const canUseBomb = true;

  if (!prevPattern) {
    // 领出：枚举所有常见牌型
    for (const o of orders) {
      const grp = groups.get(o)!;
      addCandidate(out, seen, [grp[0]], null, rules, handSize, bombsUsed);
      if (grp.length >= 2) addCandidate(out, seen, grp.slice(0, 2), null, rules, handSize, bombsUsed);
      if (grp.length >= 3) {
        const tri = grp.slice(0, 3);
        addCandidate(out, seen, tri, null, rules, handSize, bombsUsed);
        if (rules.tripleMode === 'free-or-single-or-pair') {
          const w1 = pickSmallestSingles(groups, orders, new Set([o]), 1, true);
          if (w1) addCandidate(out, seen, [...tri, ...w1], null, rules, handSize, bombsUsed);
        }
        const wp = pickSmallestPairs(groups, orders, new Set([o]), 1, true);
        if (wp) addCandidate(out, seen, [...tri, ...wp], null, rules, handSize, bombsUsed);
      }
      if (grp.length >= 4 && !grp[0].isJoker) {
        const quad = grp.slice(0, 4);
        if (rules.fourAsBomb && canUseBomb) {
          addCandidate(out, seen, quad, null, rules, handSize, bombsUsed);
        }
        if (rules.fourAttachMode !== 'none') {
          if (rules.fourAttachMode === 'one-or-two-singles-or-two-pairs') {
            const w1 = pickSmallestSingles(groups, orders, new Set([o]), 1, rules.fourAttachAllowJokers);
            if (w1) addCandidate(out, seen, [...quad, ...w1], null, rules, handSize, bombsUsed);
          }
          if (rules.fourAttachMode !== 'two-pairs-only') {
            const w2 = pickSmallestSingles(groups, orders, new Set([o]), 2, rules.fourAttachAllowJokers);
            if (w2) addCandidate(out, seen, [...quad, ...w2], null, rules, handSize, bombsUsed);
          }
          if (rules.fourAttachMode === 'two-singles-or-one-pair') {
            const wp1 = pickSmallestPairs(groups, orders, new Set([o]), 1, rules.fourAttachAllowJokers);
            if (wp1) addCandidate(out, seen, [...quad, ...wp1], null, rules, handSize, bombsUsed);
          }
          if (rules.fourAttachMode !== 'two-singles-or-one-pair') {
            const wp2 = pickSmallestPairs(groups, orders, new Set([o]), 2, rules.fourAttachAllowJokers);
            if (wp2) addCandidate(out, seen, [...quad, ...wp2], null, rules, handSize, bombsUsed);
          }
        }
      }
      if (grp.length >= 5 && rules.fiveCardBombEnabled && !grp[0].isJoker && canUseBomb) {
        addCandidate(out, seen, grp.slice(0, 5), null, rules, handSize, bombsUsed);
      }
    }

    collectSequences(groups, orders, 1, null, rules.minStraightLen, out, seen, null, rules, handSize, bombsUsed, 'none');
    collectSequences(groups, orders, 2, null, rules.minPairSeqLen, out, seen, null, rules, handSize, bombsUsed, 'none');
    collectSequences(groups, orders, 3, null, rules.minTripleSeqLen, out, seen, null, rules, handSize, bombsUsed, 'none');
    collectSequences(groups, orders, 3, null, rules.minTripleSeqLen, out, seen, null, rules, handSize, bombsUsed, 'single');
    collectSequences(groups, orders, 3, null, rules.minTripleSeqLen, out, seen, null, rules, handSize, bombsUsed, 'pair');
    if (canUseBomb) {
      collectJokerBombs(hand, out, seen, null, rules, bombsUsed);
    }
    return out;
  }

  // 跟牌：先枚举同牌型
  switch (prevPattern.type) {
    case 'single':
      for (const o of orders) {
        if (o > prevPattern.mainOrder) addCandidate(out, seen, [groups.get(o)![0]], prevPattern, rules, handSize, bombsUsed);
      }
      break;
    case 'pair':
      for (const o of orders) {
        const grp = groups.get(o)!;
        if (grp.length >= 2 && o > prevPattern.mainOrder) addCandidate(out, seen, grp.slice(0, 2), prevPattern, rules, handSize, bombsUsed);
      }
      break;
    case 'triple':
      for (const o of orders) {
        const grp = groups.get(o)!;
        if (grp.length >= 3 && o > prevPattern.mainOrder) addCandidate(out, seen, grp.slice(0, 3), prevPattern, rules, handSize, bombsUsed);
      }
      break;
    case 'triple_single':
      for (const o of orders) {
        const grp = groups.get(o)!;
        if (grp.length >= 3 && o > prevPattern.mainOrder) {
          const w1 = pickSmallestSingles(groups, orders, new Set([o]), 1, true);
          if (w1) addCandidate(out, seen, [...grp.slice(0, 3), ...w1], prevPattern, rules, handSize, bombsUsed);
        }
      }
      break;
    case 'triple_pair':
      for (const o of orders) {
        const grp = groups.get(o)!;
        if (grp.length >= 3 && o > prevPattern.mainOrder) {
          const wp = pickSmallestPairs(groups, orders, new Set([o]), 1, true);
          if (wp) addCandidate(out, seen, [...grp.slice(0, 3), ...wp], prevPattern, rules, handSize, bombsUsed);
        }
      }
      break;
    case 'four_attach':
      for (const o of orders) {
        const grp = groups.get(o)!;
        if (grp.length >= 4 && !grp[0].isJoker && o > prevPattern.mainOrder) {
          const quad = grp.slice(0, 4);
          if (prevPattern.totalCards === 5) {
            const w1 = pickSmallestSingles(groups, orders, new Set([o]), 1, rules.fourAttachAllowJokers);
            if (w1) addCandidate(out, seen, [...quad, ...w1], prevPattern, rules, handSize, bombsUsed);
          } else if (prevPattern.totalCards === 6) {
            const w2 = pickSmallestSingles(groups, orders, new Set([o]), 2, rules.fourAttachAllowJokers);
            if (w2) addCandidate(out, seen, [...quad, ...w2], prevPattern, rules, handSize, bombsUsed);
            const wp1 = pickSmallestPairs(groups, orders, new Set([o]), 1, rules.fourAttachAllowJokers);
            if (wp1) addCandidate(out, seen, [...quad, ...wp1], prevPattern, rules, handSize, bombsUsed);
          } else if (prevPattern.totalCards === 8) {
            const wp2 = pickSmallestPairs(groups, orders, new Set([o]), 2, rules.fourAttachAllowJokers);
            if (wp2) addCandidate(out, seen, [...quad, ...wp2], prevPattern, rules, handSize, bombsUsed);
          }
        }
      }
      break;
    case 'straight':
      collectSequences(groups, orders, 1, prevPattern.seqLength ?? prevPattern.totalCards, rules.minStraightLen, out, seen, prevPattern, rules, handSize, bombsUsed, 'none');
      break;
    case 'pair_seq':
      collectSequences(groups, orders, 2, prevPattern.seqLength ?? prevPattern.totalCards / 2, rules.minPairSeqLen, out, seen, prevPattern, rules, handSize, bombsUsed, 'none');
      break;
    case 'airplane':
      collectSequences(groups, orders, 3, prevPattern.seqLength ?? 2, rules.minTripleSeqLen, out, seen, prevPattern, rules, handSize, bombsUsed, 'none');
      break;
    case 'airplane_single':
      collectSequences(groups, orders, 3, prevPattern.seqLength ?? 2, rules.minTripleSeqLen, out, seen, prevPattern, rules, handSize, bombsUsed, 'single');
      break;
    case 'airplane_pair':
      collectSequences(groups, orders, 3, prevPattern.seqLength ?? 2, rules.minTripleSeqLen, out, seen, prevPattern, rules, handSize, bombsUsed, 'pair');
      break;
    default:
      break;
  }

  // 枚举所有压制炸弹
  if (canUseBomb) {
    for (const o of orders) {
      const grp = groups.get(o)!;
      if (grp[0].isJoker) continue;
      if (grp.length >= 4 && rules.fourAsBomb) {
        addCandidate(out, seen, grp.slice(0, 4), prevPattern, rules, handSize, bombsUsed);
      }
      if (grp.length >= 5 && rules.fiveCardBombEnabled) {
        addCandidate(out, seen, grp.slice(0, 5), prevPattern, rules, handSize, bombsUsed);
      }
    }
    collectJokerBombs(hand, out, seen, prevPattern, rules, bombsUsed);
  }

  return out;
}
