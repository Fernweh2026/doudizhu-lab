import { DeckConfig, RuleConfig } from './types';

export interface LabPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  deck: DeckConfig;
  rules: RuleConfig;
}

export const CLASSIC_DECK: DeckConfig = {
  suitCount: 4,
  extraFaceCards: 0,
  extraFaceNames: ['R', 'S'],
  extraFacePosition: 'between-K-A',
  smallJokerCount: 1,
  bigJokerCount: 1,
  colorJokerCount: 0,
  jokerOrder: ['small', 'big', 'color'],
  bottomCardCount: 'auto',
};

export const CLASSIC_RULES: RuleConfig = {
  minStraightLen: 5,
  minPairSeqLen: 3,
  minTripleSeqLen: 2,
  tripleMode: 'free-or-single-or-pair',
  airplaneMode: 'original',
  fourAsBomb: true,
  fourAttachMode: 'two-singles-or-two-pairs',
  fourAttachAllowJokers: true,
  fiveCardBombEnabled: false,
  bombOrder: 'dual-joker>four',
  dualJokerRule: 'classic-only',
  triJokerRule: 'off',
  quadJokerRule: 'off',
  allowGrabLandlord: true,
};

export const STAGE1_FIVE_SUIT_DECK: DeckConfig = {
  suitCount: 5,
  extraFaceCards: 0,
  extraFaceNames: ['R', 'S'],
  extraFacePosition: 'between-K-A',
  smallJokerCount: 1,
  bigJokerCount: 1,
  colorJokerCount: 0,
  jokerOrder: ['small', 'big', 'color'],
  bottomCardCount: 'auto',
};

export const STAGE1_RULES: RuleConfig = {
  minStraightLen: 6,
  minPairSeqLen: 4,
  minTripleSeqLen: 2,
  tripleMode: 'free-or-pair',
  airplaneMode: 'follow-triple',
  fourAsBomb: false,
  fourAttachMode: 'two-singles-or-two-pairs',
  fourAttachAllowJokers: true,
  fiveCardBombEnabled: true,
  bombOrder: 'five>tri-joker>dual-joker>four',
  dualJokerRule: 'any-distinct-pair',
  triJokerRule: 'all-distinct-only',
  quadJokerRule: 'off',
  allowGrabLandlord: true,
};

export const LAB_PRESETS: LabPreset[] = [
  {
    id: 'classic',
    name: '经典原版',
    badge: '54 张',
    description: '4 花色标准斗地主，作为手感与数据对照基线',
    deck: CLASSIC_DECK,
    rules: CLASSIC_RULES,
  },
];

export const RULE_LABELS: Partial<Record<keyof RuleConfig, string>> = {
  minStraightLen: '顺子起算',
  minPairSeqLen: '连对起算',
  minTripleSeqLen: '飞机起连',
  tripleMode: '三张带牌',
  airplaneMode: '飞机带牌',
  fourAsBomb: '四张算炸',
  fourAttachMode: '四张带法',
  fourAttachAllowJokers: '四带允许王',
  fiveCardBombEnabled: '五花炸弹',
  bombOrder: '炸弹阶梯',
  dualJokerRule: '双色王炸范围',
  triJokerRule: '三色王炸',
  quadJokerRule: '四王炸',
  allowGrabLandlord: '抢地主流程',
};

export function diffRulesSummary(prev: RuleConfig, next: RuleConfig): string[] {
  const changes: string[] = [];
  (Object.keys(RULE_LABELS) as (keyof RuleConfig)[]).forEach((key) => {
    if (prev[key] !== next[key]) {
      const label = RULE_LABELS[key] ?? key;
      changes.push(`${label}: ${formatRuleValue(key, prev[key])} → ${formatRuleValue(key, next[key])}`);
    }
  });
  return changes;
}

function formatRuleValue(key: keyof RuleConfig, value: unknown): string {
  if (value === null) return '不限';
  if (typeof value === 'boolean') return value ? '开' : '关';
  if (key === 'tripleMode') {
    if (value === 'free-or-single-or-pair') return '不带/带单/带对';
    if (value === 'free-or-pair') return '可不带/可带对(禁带单)';
    return '必须带对子';
  }
  if (key === 'airplaneMode') return value === 'follow-triple' ? '跟随三张' : '原版';
  if (key === 'fourAttachMode') {
    const map: Record<string, string> = {
      none: '禁四带',
      'two-singles-or-two-pairs': '2单或2对',
      'two-singles-or-one-pair': '2单或1对',
      'two-pairs-only': '仅2对',
      'one-or-two-singles-or-two-pairs': '1~2单或2对',
    };
    return map[String(value)] ?? String(value);
  }
  if (key === 'bombOrder') {
    const map: Record<string, string> = {
      'tri-joker>five>dual-joker>four': '三色王>五花>双王>四炸',
      'five>tri-joker>dual-joker>four': '五花>三色王>双王>四炸',
      'five>four>tri-joker>dual-joker': '五花>四炸>三色王>双王',
      'dual-joker>four': '经典王炸>四炸',
    };
    return map[String(value)] ?? String(value);
  }
  if (key === 'dualJokerRule') return value === 'classic-only' ? '仅小+大' : '任意异色双王';
  if (key === 'triJokerRule') return value === 'all-distinct-only' ? '全异色3王算炸' : '关闭';
  if (key === 'quadJokerRule') {
    if (value === 'off') return '关闭';
    if (value === 'all-distinct') return '全异色4王';
    return '任意4王';
  }
  return String(value);
}
