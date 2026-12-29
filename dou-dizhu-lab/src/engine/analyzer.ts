import { Card, HandPattern, PatternType, PlayValidationResult, RuleConfig } from './types';

function groupByOrder(cards: Card[]): Map<number, Card[]> {
  const map = new Map<number, Card[]>();
  for (const c of cards) {
    const arr = map.get(c.order);
    if (arr) arr.push(c);
    else map.set(c.order, [c]);
  }
  return map;
}

function isConsecutive(orders: number[]): boolean {
  if (orders.length < 2) return true;
  const sorted = orders.slice().sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[i - 1] + 1) return false;
  }
  return true;
}

function isAllStraightEligible(cards: Card[]): boolean {
  return cards.every((c) => c.canStraight && !c.isJoker);
}

/** 根据规则配置计算炸弹相对层级（值越大压制力越强） */
export function getBombTier(type: PatternType, rules: RuleConfig): number {
  const isQuad = type === 'quad_joker_bomb';
  if (isQuad) return 100; // 四王炸开启时默认压顶（待后续斟酌可再细分）

  switch (rules.bombOrder) {
    case 'tri-joker>five>dual-joker>four':
      if (type === 'tri_joker_bomb') return 40;
      if (type === 'five_bomb') return 30;
      if (type === 'dual_joker_bomb') return 20;
      if (type === 'four_bomb') return 10;
      return 0;
    case 'five>tri-joker>dual-joker>four':
      if (type === 'five_bomb') return 40;
      if (type === 'tri_joker_bomb') return 30;
      if (type === 'dual_joker_bomb') return 20;
      if (type === 'four_bomb') return 10;
      return 0;
    case 'five>four>tri-joker>dual-joker':
      if (type === 'five_bomb') return 40;
      if (type === 'four_bomb') return 30;
      if (type === 'tri_joker_bomb') return 20;
      if (type === 'dual_joker_bomb') return 10;
      return 0;
    case 'dual-joker>four':
    default:
      if (type === 'dual_joker_bomb') return 40;
      if (type === 'tri_joker_bomb') return 35;
      if (type === 'five_bomb') return 25;
      if (type === 'four_bomb') return 10;
      return 0;
  }
}

function withBombPower(pattern: HandPattern, rules: RuleConfig): HandPattern {
  if (!pattern.isBomb) return pattern;
  return {
    ...pattern,
    bombPower: getBombTier(pattern.type, rules),
  };
}

function checkWingAsPairs(wingCards: Card[], expectedPairCount: number): boolean {
  if (wingCards.length !== expectedPairCount * 2) return false;
  const g = groupByOrder(wingCards);
  // 允许同一点数出现 2 或 4 张（拆成 2 对同点）
  for (const [, arr] of g) {
    if (arr.length % 2 !== 0) return false;
  }
  return true;
}

function getRankLabelByOrder(cards: Card[], order: number): string {
  return cards.find((c) => c.order === order)?.label ?? String(order);
}

/** 将主牌（三张 / 四张 / 飞机主体）排在最前面，副牌/带牌排在后面（各组内部维持原点数升序） */
function putMainFirst(cards: Card[], mainOrders: number[], countPerMain: number): Card[] {
  const needed = new Map<number, number>();
  for (const o of mainOrders) needed.set(o, countPerMain);
  const mainCards: Card[] = [];
  const wings: Card[] = [];
  for (const c of cards) {
    const left = needed.get(c.order) ?? 0;
    if (left > 0) {
      mainCards.push(c);
      needed.set(c.order, left - 1);
    } else {
      wings.push(c);
    }
  }
  return [...mainCards, ...wings];
}

/**
 * 识别给定手牌集合在当前 RuleConfig 下的所有合法牌型解释。
 * 不在此处检查炸弹限额或“禁小单收尾”，那些属于出牌上下文校验。
 */
export function analyzePatterns(rawCards: Card[], rules: RuleConfig): HandPattern[] {
  const n = rawCards.length;
  if (n === 0) return [];

  const cards = rawCards.slice().sort((a, b) => a.order - b.order);
  const groups = groupByOrder(cards);
  const orders = Array.from(groups.keys()).sort((a, b) => a - b);
  const counts = orders.map((o) => groups.get(o)!.length);
  const allJokers = cards.every((c) => c.isJoker);
  const distinctJokerKinds = new Set(cards.filter((c) => c.isJoker).map((c) => c.jokerKind));

  const results: HandPattern[] = [];
  const push = (p: HandPattern) => results.push(withBombPower(p, rules));

  // ---------- 1. 单张 ----------
  if (n === 1) {
    push({
      type: 'single',
      label: `单张 ${cards[0].label}`,
      cards,
      mainOrder: cards[0].order,
      totalCards: 1,
      isBomb: false,
    });
    return results;
  }

  // ---------- 2. 王炸 & 对子 ----------
  if (n === 2) {
    if (allJokers) {
      if (distinctJokerKinds.size === 1) {
        // 同色双王（双小/双大/双彩）永远只是普通对子
        push({
          type: 'pair',
          label: `对${cards[0].label}`,
          cards,
          mainOrder: cards[0].order,
          totalCards: 2,
          isBomb: false,
          note: '同色双王 · 普通对子',
        });
      } else {
        // 异色双王
        const isClassicPair = distinctJokerKinds.has('small') && distinctJokerKinds.has('big');
        const allowDual = rules.dualJokerRule === 'any-distinct-pair' || isClassicPair;
        if (allowDual) {
          push({
            type: 'dual_joker_bomb',
            label: isClassicPair ? '王炸' : `双色王炸 (${cards[0].label}+${cards[1].label})`,
            cards,
            mainOrder: cards[0].order + cards[1].order,
            totalCards: 2,
            isBomb: true,
          });
        }
      }
      return results;
    }

    if (groups.size === 1) {
      push({
        type: 'pair',
        label: `对${cards[0].label}`,
        cards,
        mainOrder: cards[0].order,
        totalCards: 2,
        isBomb: false,
      });
    }
    return results;
  }

  // ---------- 3. 三张 / 三色王炸 ----------
  if (n === 3) {
    if (allJokers) {
      // 只有 3 张全异色王才算炸弹；3 张杂色王（含重复色）绝对不算王炸！
      if (distinctJokerKinds.size === 3 && rules.triJokerRule === 'all-distinct-only') {
        push({
          type: 'tri_joker_bomb',
          label: '三色王炸',
          cards,
          mainOrder: cards.reduce((s, c) => s + c.order, 0),
          totalCards: 3,
          isBomb: true,
        });
      } else if (distinctJokerKinds.size === 1 && rules.tripleMode !== 'pair-only') {
        // 极罕见的 3 张完全同色王，允许按普通三张出
        push({
          type: 'triple',
          label: `三张 ${cards[0].label}`,
          cards,
          mainOrder: cards[0].order,
          totalCards: 3,
          isBomb: false,
        });
      }
      return results;
    }

    if (groups.size === 1 && rules.tripleMode !== 'pair-only') {
      push({
        type: 'triple',
        label: `三张 ${cards[0].label}`,
        cards,
        mainOrder: cards[0].order,
        totalCards: 3,
        isBomb: false,
      });
    }
    return results;
  }

  // ---------- 4. 四张（四炸 / 四王炸 / 三带一） ----------
  if (n === 4) {
    if (allJokers) {
      if (rules.quadJokerRule === 'all-distinct' && distinctJokerKinds.size === 4) {
        push({
          type: 'quad_joker_bomb',
          label: '四色王炸',
          cards,
          mainOrder: cards.reduce((s, c) => s + c.order, 0),
          totalCards: 4,
          isBomb: true,
        });
      } else if (rules.quadJokerRule === 'any-four') {
        push({
          type: 'quad_joker_bomb',
          label: '四王炸',
          cards,
          mainOrder: cards.reduce((s, c) => s + c.order, 0),
          totalCards: 4,
          isBomb: true,
        });
      }
      return results;
    }

    if (groups.size === 1 && rules.fourAsBomb) {
      push({
        type: 'four_bomb',
        label: `炸弹 · ${cards[0].label}`,
        cards,
        mainOrder: cards[0].order,
        totalCards: 4,
        isBomb: true,
      });
    }

    if (rules.tripleMode === 'free-or-single-or-pair') {
      for (const o of orders) {
        if (groups.get(o)!.length === 3) {
          push({
            type: 'triple_single',
            label: `三带一 · ${getRankLabelByOrder(cards, o)}`,
            cards: putMainFirst(cards, [o], 3),
            mainOrder: o,
            totalCards: 4,
            isBomb: false,
          });
        }
      }
    }
    return results;
  }

  // ---------- 5. 五花炸 / 三带二 / 四带一 ----------
  if (n === 5) {
    if (groups.size === 1 && !allJokers && rules.fiveCardBombEnabled) {
      push({
        type: 'five_bomb',
        label: `五花炸 · ${cards[0].label}`,
        cards,
        mainOrder: cards[0].order,
        totalCards: 5,
        isBomb: true,
      });
    }

    if (groups.size === 2) {
      const tripleOrder = orders.find((o) => groups.get(o)!.length === 3);
      const pairOrder = orders.find((o) => groups.get(o)!.length === 2);
      if (tripleOrder !== undefined && pairOrder !== undefined) {
        push({
          type: 'triple_pair',
          label: `三带对 · ${getRankLabelByOrder(cards, tripleOrder)}`,
          cards: putMainFirst(cards, [tripleOrder], 3),
          mainOrder: tripleOrder,
          totalCards: 5,
          isBomb: false,
        });
      }
    }

    // 宽松模式：允许 4 + 1 单
    if (rules.fourAttachMode === 'one-or-two-singles-or-two-pairs') {
      for (const o of orders) {
        if (groups.get(o)!.length >= 4 && !cards.find((c) => c.order === o)?.isJoker) {
          const wings = cards.filter((c) => c.order !== o || false);
          // 从该点数中取出恰好 4 张，其余作为带牌
          const mainGroup = groups.get(o)!;
          const remaining = mainGroup.length === 4 ? cards.filter((c) => c.order !== o) : [mainGroup[4], ...cards.filter((c) => c.order !== o)];
          if (remaining.length === 1 && (rules.fourAttachAllowJokers || !remaining.some((c) => c.isJoker))) {
            void wings;
            push({
              type: 'four_attach',
              label: `四带一 · ${getRankLabelByOrder(cards, o)}`,
              cards: putMainFirst(cards, [o], 4),
              mainOrder: o,
              totalCards: 5,
              isBomb: false,
            });
          }
        }
      }
    }
  }

  // ---------- 6. 顺子 ----------
  if (
    n >= rules.minStraightLen &&
    counts.every((c) => c === 1) &&
    isAllStraightEligible(cards) &&
    isConsecutive(orders)
  ) {
    push({
      type: 'straight',
      label: `顺子 ${cards[0].label}~${cards[n - 1].label} (${n}张)`,
      cards,
      mainOrder: orders[orders.length - 1],
      seqLength: n,
      totalCards: n,
      isBomb: false,
    });
  }

  // ---------- 7. 连对 ----------
  if (
    n % 2 === 0 &&
    n / 2 >= rules.minPairSeqLen &&
    counts.every((c) => c === 2) &&
    isAllStraightEligible(cards) &&
    isConsecutive(orders)
  ) {
    const seqLen = n / 2;
    push({
      type: 'pair_seq',
      label: `连对 ${cards[0].label}~${cards[n - 1].label} (${seqLen}对)`,
      cards,
      mainOrder: orders[orders.length - 1],
      seqLength: seqLen,
      totalCards: n,
      isBomb: false,
    });
  }

  // ---------- 8. 四带二（4+2单 / 4+1对 / 4+2对） ----------
  if (rules.fourAttachMode !== 'none' && (n === 6 || n === 8)) {
    for (const o of orders) {
      const grp = groups.get(o)!;
      if (grp.length < 4 || grp[0].isJoker) continue;
      // 如果五张同点刚好当 4 张带另一张自身，避免干扰
      const rest = grp.length === 4 ? cards.filter((c) => c.order !== o) : [...grp.slice(4), ...cards.filter((c) => c.order !== o)];
      if (!rules.fourAttachAllowJokers && rest.some((c) => c.isJoker)) continue;

      if (n === 6 && rest.length === 2) {
        const isPairWing = rest[0].order === rest[1].order;
        const allowTwoSingles =
          rules.fourAttachMode === 'two-singles-or-two-pairs' ||
          rules.fourAttachMode === 'two-singles-or-one-pair' ||
          rules.fourAttachMode === 'one-or-two-singles-or-two-pairs';
        const allowOnePair = rules.fourAttachMode === 'two-singles-or-one-pair';

        if ((isPairWing && allowOnePair) || allowTwoSingles) {
          push({
            type: 'four_attach',
            label: isPairWing && allowOnePair ? `四带一对 · ${grp[0].label}` : `四带二单 · ${grp[0].label}`,
            cards: putMainFirst(cards, [o], 4),
            mainOrder: o,
            totalCards: 6,
            isBomb: false,
          });
        }
      }

      if (n === 8 && rest.length === 4) {
        const allowTwoPairs =
          rules.fourAttachMode === 'two-singles-or-two-pairs' ||
          rules.fourAttachMode === 'two-pairs-only' ||
          rules.fourAttachMode === 'one-or-two-singles-or-two-pairs';
        if (allowTwoPairs && checkWingAsPairs(rest, 2)) {
          push({
            type: 'four_attach',
            label: `四带两对 · ${grp[0].label}`,
            cards: putMainFirst(cards, [o], 4),
            mainOrder: o,
            totalCards: 8,
            isBomb: false,
          });
        }
      }
    }
  }

  // ---------- 9. 飞机（不带 / 带单 / 带对，永远跟随三张带牌规则） ----------
  const airplaneAllowsBare = rules.tripleMode !== 'pair-only';
  const airplaneAllowsSingle = rules.tripleMode === 'free-or-single-or-pair';
  const airplaneAllowsPair = true;

  const eligibleTripleOrders = orders.filter((o) => {
    const g = groups.get(o)!;
    return g.length >= 3 && g[0].canStraight && !g[0].isJoker;
  });

  // 枚举所有连续三张子区间
  for (let i = 0; i < eligibleTripleOrders.length; i++) {
    for (let j = i + rules.minTripleSeqLen - 1; j < eligibleTripleOrders.length; j++) {
      const slice = eligibleTripleOrders.slice(i, j + 1);
      if (!isConsecutive(slice)) break;
      const k = slice.length;
      const mainCount = k * 3;
      const restCount = n - mainCount;
      if (restCount < 0) continue;

      const lowLabel = getRankLabelByOrder(cards, slice[0]);
      const highLabel = getRankLabelByOrder(cards, slice[k - 1]);
      const topOrder = slice[k - 1];

      if (restCount === 0 && airplaneAllowsBare) {
        push({
          type: 'airplane',
          label: `飞机 ${lowLabel}~${highLabel}`,
          cards,
          mainOrder: topOrder,
          seqLength: k,
          totalCards: n,
          isBomb: false,
        });
      } else if (restCount === k && airplaneAllowsSingle) {
        push({
          type: 'airplane_single',
          label: `飞机带单 ${lowLabel}~${highLabel}`,
          cards: putMainFirst(cards, slice, 3),
          mainOrder: topOrder,
          seqLength: k,
          totalCards: n,
          isBomb: false,
        });
      } else if (restCount === k * 2 && airplaneAllowsPair) {
        // 抽取剩余牌，验证全部能配成对子
        const sliceSet = new Set(slice);
        const wingCards: Card[] = [];
        for (const o of orders) {
          const grp = groups.get(o)!;
          if (sliceSet.has(o)) {
            if (grp.length > 3) wingCards.push(...grp.slice(3));
          } else {
            wingCards.push(...grp);
          }
        }
        if (checkWingAsPairs(wingCards, k)) {
          push({
            type: 'airplane_pair',
            label: `飞机带对 ${lowLabel}~${highLabel}`,
            cards: putMainFirst(cards, slice, 3),
            mainOrder: topOrder,
            seqLength: k,
            totalCards: n,
            isBomb: false,
          });
        }
      }
    }
  }

  return results;
}

/** 结合当前局面与规则限制，判断选中手牌是否是一次合法出牌 */
export function validatePlay(
  selectedCards: Card[],
  prevPattern: HandPattern | null,
  rules: RuleConfig,
  context?: {
    playerHandSize?: number;
    playerBombsUsed?: number;
    isSmallSingleRestricted?: boolean;
  }
): PlayValidationResult {
  if (selectedCards.length === 0) {
    return { valid: false, candidates: [], reason: '请选择要出的牌' };
  }

  const candidates = analyzePatterns(selectedCards, rules);
  if (candidates.length === 0) {
    return { valid: false, candidates: [], reason: diagnoseInvalidReason(selectedCards, rules) };
  }

  // 匹配能压过上家的候选
  const viable = prevPattern
    ? candidates.filter((cand) => canBeatPattern(cand, prevPattern, rules))
    : candidates;

  if (viable.length === 0) {
    if (prevPattern) {
      return {
        valid: false,
        candidates,
        reason: getCannotBeatReason(candidates[0], prevPattern, rules),
      };
    }
    return { valid: false, candidates, reason: '当前牌型不符合规则' };
  }

  // 优先选择炸弹或主点数最高的解释
  viable.sort((a, b) => {
    if (a.isBomb !== b.isBomb) return a.isBomb ? 1 : -1;
    return b.mainOrder - a.mainOrder;
  });
  const chosen = viable[0];
  void context;

  return { valid: true, pattern: chosen, candidates: viable };
}

export function canBeatPattern(candidate: HandPattern, prev: HandPattern, rules: RuleConfig): boolean {
  if (candidate.isBomb) {
    if (!prev.isBomb) return true;
    const candTier = getBombTier(candidate.type, rules);
    const prevTier = getBombTier(prev.type, rules);
    if (candTier !== prevTier) return candTier > prevTier;
    return candidate.mainOrder > prev.mainOrder;
  }

  if (prev.isBomb) return false;
  if (candidate.type !== prev.type) return false;
  if (candidate.totalCards !== prev.totalCards) return false;
  if (candidate.seqLength !== prev.seqLength) return false;

  return candidate.mainOrder > prev.mainOrder;
}

function getCannotBeatReason(cand: HandPattern, prev: HandPattern, rules: RuleConfig): string {
  if (prev.isBomb && cand.isBomb) {
    const ct = getBombTier(cand.type, rules);
    const pt = getBombTier(prev.type, rules);
    if (ct < pt) return `炸弹阶梯不足：${cand.label} 压不住 ${prev.label}`;
    return `${cand.label} 点数不够大`;
  }
  if (prev.isBomb && !cand.isBomb) {
    return `上家出了${prev.label}，需要更大炸弹才能压制`;
  }
  if (cand.type !== prev.type || cand.totalCards !== prev.totalCards) {
    return `牌型不匹配（需出${prev.label}或炸弹）`;
  }
  return '点数没有大于上家';
}

function diagnoseInvalidReason(cards: Card[], rules: RuleConfig): string {
  const n = cards.length;
  const groups = groupByOrder(cards);
  const allJokers = cards.every((c) => c.isJoker);
  const distinctJokerKinds = new Set(cards.filter((c) => c.isJoker).map((c) => c.jokerKind));

  if (n === 3 && allJokers && distinctJokerKinds.size === 2) {
    return '三张杂色王（含重复色）不算王炸';
  }
  if (n === 3 && groups.size === 1 && rules.tripleMode === 'pair-only') {
    return '当前限制：三张必须带对子';
  }
  if (n === 4 && groups.size === 1 && !rules.fourAsBomb) {
    return '当前限制：四张必须带牌，不算炸弹';
  }
  if (n === 4 && Array.from(groups.values()).some((g) => g.length === 3) && rules.tripleMode !== 'free-or-single-or-pair') {
    return '当前限制：禁止三带一（只能带对子）';
  }
  if (n === 5 && groups.size === 1 && !rules.fiveCardBombEnabled) {
    return '五花炸弹开关未开启';
  }
  if (n >= 5 && Array.from(groups.values()).every((g) => g.length === 1) && isAllStraightEligible(cards) && isConsecutive(Array.from(groups.keys()))) {
    if (n < rules.minStraightLen) return `当前限制：顺子至少 ${rules.minStraightLen} 张起`;
  }
  if (n >= 6 && n % 2 === 0 && Array.from(groups.values()).every((g) => g.length === 2) && isAllStraightEligible(cards) && isConsecutive(Array.from(groups.keys()))) {
    if (n / 2 < rules.minPairSeqLen) return `当前限制：连对至少 ${rules.minPairSeqLen} 对起`;
  }
  return '不是合法的牌型组合';
}
