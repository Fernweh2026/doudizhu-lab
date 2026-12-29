import { CLASSIC_DECK, CLASSIC_RULES } from '../engine/presets';
import { BombOrderPreset, DeckConfig, FourAttachMode, JokerKind, RuleConfig } from '../engine/types';

export interface DiffBadge {
  kind: 'deck' | 'accent' | 'neutral';
  text: string;
}

/**
 * 统一计算当前配置与经典 54 张原版的差异气泡（三级语义色）：
 * - deck    (蓝): 主体牌库改动（5花色、花牌R/S、教皇、王数量）
 * - accent  (强调金): 规则奇异改动（顺子/连对/飞机起算、三带/四带限制、禁抢地主、特殊王炸等）
 * - neutral (无底色): 通用配套说明（王序、四张必带、炸弹阶梯、五炸/三王炸）
 */
export function computeClassicDiffs(deckConfig: DeckConfig, ruleConfig: RuleConfig): DiffBadge[] {
  const diffs: DiffBadge[] = [];
  const hasFifthSuit = deckConfig.suitCount >= 5;
  const distinctJokerKinds =
    (deckConfig.smallJokerCount > 0 ? 1 : 0) +
    (deckConfig.bigJokerCount > 0 ? 1 : 0) +
    (deckConfig.colorJokerCount > 0 ? 1 : 0);
  const hasThreeDistinctJokers = distinctJokerKinds >= 3;
  const totalJokers =
    deckConfig.smallJokerCount + deckConfig.bigJokerCount + deckConfig.colorJokerCount;

  if (deckConfig.suitCount !== CLASSIC_DECK.suitCount) {
    diffs.push({ kind: 'deck', text: `${deckConfig.suitCount}花色` });
  }
  if (deckConfig.extraFaceCards > 0) {
    deckConfig.extraFaceNames.slice(0, deckConfig.extraFaceCards).forEach((raw) => {
      const name = raw.trim() || '?';
      diffs.push({ kind: 'deck', text: `花牌${name}` });
    });
  }
  if (deckConfig.smallJokerCount !== CLASSIC_DECK.smallJokerCount) {
    diffs.push({ kind: 'deck', text: `小王×${deckConfig.smallJokerCount}` });
  }
  if (deckConfig.bigJokerCount !== CLASSIC_DECK.bigJokerCount) {
    diffs.push({ kind: 'deck', text: `大王×${deckConfig.bigJokerCount}` });
  }
  if (deckConfig.colorJokerCount > 0) {
    diffs.push({
      kind: 'deck',
      text: deckConfig.colorJokerCount === 1 ? '教皇' : `教皇×${deckConfig.colorJokerCount}`,
    });
  }
  if (
    deckConfig.colorJokerCount > 0 &&
    deckConfig.jokerOrder.join(',') !== CLASSIC_DECK.jokerOrder.join(',')
  ) {
    const jMap: Record<JokerKind, string> = { small: '小王', big: '大王', color: '教皇' };
    diffs.push({
      kind: 'neutral',
      text: deckConfig.jokerOrder.map((k) => jMap[k]).join('<'),
    });
  }
  if (ruleConfig.minStraightLen !== CLASSIC_RULES.minStraightLen) {
    diffs.push({ kind: 'accent', text: `顺子${ruleConfig.minStraightLen}张起` });
  }
  if (ruleConfig.minPairSeqLen !== CLASSIC_RULES.minPairSeqLen) {
    diffs.push({ kind: 'accent', text: `连对${ruleConfig.minPairSeqLen}对起` });
  }
  if (ruleConfig.minTripleSeqLen !== CLASSIC_RULES.minTripleSeqLen) {
    diffs.push({ kind: 'accent', text: `飞机${ruleConfig.minTripleSeqLen}连起` });
  }
  if (ruleConfig.tripleMode !== CLASSIC_RULES.tripleMode) {
    diffs.push({
      kind: 'accent',
      text: ruleConfig.tripleMode === 'free-or-pair' ? '三带禁单' : '三带必带对',
    });
  }
  if (ruleConfig.fourAsBomb !== CLASSIC_RULES.fourAsBomb) {
    diffs.push({
      kind: 'neutral',
      text: ruleConfig.fourAsBomb ? '四张算炸' : '四张必带',
    });
  }
  if (ruleConfig.fourAttachMode !== CLASSIC_RULES.fourAttachMode) {
    const fMap: Record<FourAttachMode, string> = {
      none: '禁四带',
      'two-singles-or-two-pairs': '四带2单/2对',
      'two-singles-or-one-pair': '四带2单/1对',
      'two-pairs-only': '四带仅2对',
      'one-or-two-singles-or-two-pairs': '四带1-2单/2对',
    };
    diffs.push({ kind: 'accent', text: fMap[ruleConfig.fourAttachMode] });
  }
  if (ruleConfig.fourAttachAllowJokers !== CLASSIC_RULES.fourAttachAllowJokers) {
    diffs.push({
      kind: 'accent',
      text: ruleConfig.fourAttachAllowJokers ? '四带允许王' : '四带禁王',
    });
  }
  if (ruleConfig.dualJokerRule !== CLASSIC_RULES.dualJokerRule) {
    diffs.push({ kind: 'accent', text: '异色双王炸' });
  }
  if (totalJokers >= 4 && ruleConfig.quadJokerRule !== 'off') {
    diffs.push({
      kind: 'accent',
      text: ruleConfig.quadJokerRule === 'all-distinct' ? '全异色四王炸' : '任意四王炸',
    });
  }
  const hasBombOrderDiff =
    ((hasFifthSuit && ruleConfig.fiveCardBombEnabled) ||
      (hasThreeDistinctJokers && ruleConfig.triJokerRule === 'all-distinct-only')) &&
    ruleConfig.bombOrder !== CLASSIC_RULES.bombOrder;
  if (hasBombOrderDiff) {
    const bMap: Record<BombOrderPreset, string> = {
      'tri-joker>five>dual-joker>four':
        hasFifthSuit && hasThreeDistinctJokers
          ? '三王炸>五炸>大小王炸>四炸'
          : hasThreeDistinctJokers
          ? '三王炸>大小王炸>四炸'
          : '五炸>王炸>四炸',
      'five>tri-joker>dual-joker>four':
        hasFifthSuit && hasThreeDistinctJokers
          ? '五炸>三王炸>大小王炸>四炸'
          : '五炸>王炸>四炸',
      'five>four>tri-joker>dual-joker':
        hasFifthSuit && hasThreeDistinctJokers
          ? '五炸>四炸>三王炸>大小王炸'
          : '五炸>四炸>王炸',
      'dual-joker>four': '大小王炸>四炸',
    };
    diffs.push({ kind: 'neutral', text: bMap[ruleConfig.bombOrder] });
  } else {
    if (hasFifthSuit && ruleConfig.fiveCardBombEnabled) {
      diffs.push({ kind: 'neutral', text: '五炸' });
    }
    if (hasThreeDistinctJokers && ruleConfig.triJokerRule === 'all-distinct-only') {
      diffs.push({ kind: 'neutral', text: '三王炸' });
    }
  }
  if (!ruleConfig.allowGrabLandlord) {
    diffs.push({ kind: 'accent', text: '禁抢地主' });
  }

  return diffs;
}
