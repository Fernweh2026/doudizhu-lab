import { Card, DealOption, DeckConfig, DeckSummary, RankDef, SuitId } from './types';

export const SUIT_ORDER: SuitId[] = ['spade', 'heart', 'club', 'diamond', 'treble'];

export const SUIT_META: Record<SuitId, { name: string; colorClass: 'black' | 'red' | 'treble' | 'joker' }> = {
  spade: { name: '黑桃', colorClass: 'black' },
  heart: { name: '红桃', colorClass: 'red' },
  club: { name: '梅花', colorClass: 'black' },
  diamond: { name: '方块', colorClass: 'red' },
  treble: { name: '蓝星', colorClass: 'treble' },
  joker: { name: '王牌', colorClass: 'joker' },
};

const BASE_RANKS: Array<{ id: string; label: string; canStraight: boolean }> = [
  { id: '3', label: '3', canStraight: true },
  { id: '4', label: '4', canStraight: true },
  { id: '5', label: '5', canStraight: true },
  { id: '6', label: '6', canStraight: true },
  { id: '7', label: '7', canStraight: true },
  { id: '8', label: '8', canStraight: true },
  { id: '9', label: '9', canStraight: true },
  { id: '10', label: '10', canStraight: true },
  { id: 'J', label: 'J', canStraight: true },
  { id: 'Q', label: 'Q', canStraight: true },
  { id: 'K', label: 'K', canStraight: true },
  { id: 'A', label: 'A', canStraight: true },
  { id: '2', label: '2', canStraight: false },
];

export function buildRankDefs(config: DeckConfig): RankDef[] {
  const extras: Array<{ id: string; label: string; canStraight: boolean; isExtraFace: boolean }> = [];
  for (let i = 0; i < config.extraFaceCards; i++) {
    const rawName = (config.extraFaceNames[i] || (i === 0 ? 'R' : 'S')).trim() || (i === 0 ? 'R' : 'S');
    extras.push({
      id: `F${i + 1}`,
      label: rawName.slice(0, 2).toUpperCase(),
      canStraight: config.extraFacePosition !== 'above-2',
      isExtraFace: true,
    });
  }

  const normalSeq: Array<{ id: string; label: string; subLabel?: string; canStraight: boolean; isExtraFace?: boolean }> = [];
  for (const r of BASE_RANKS) {
    if (config.extraFacePosition === 'before-J' && r.id === 'J') {
      normalSeq.push(...extras);
    }
    normalSeq.push(r);
    if (config.extraFacePosition === 'between-K-A' && r.id === 'K') {
      normalSeq.push(...extras);
    }
    if (config.extraFacePosition === 'between-A-2' && r.id === 'A') {
      normalSeq.push(...extras);
    }
  }
  if (config.extraFacePosition === 'above-2') {
    normalSeq.push(...extras);
  }

  const defs: RankDef[] = normalSeq.map((r, idx) => ({
    id: r.id,
    label: r.label,
    subLabel: r.subLabel,
    order: idx,
    canStraight: r.canStraight,
    isExtraFace: r.isExtraFace,
  }));

  const jokerBase = defs.length;
  const jokerOrder = config.jokerOrder ?? ['small', 'big', 'color'];
  const jokerMeta: Record<'small' | 'big' | 'color', { id: string; label: string; subLabel: string; count: number }> = {
    small: { id: 'SJ', label: '小王', subLabel: 'S', count: config.smallJokerCount },
    big: { id: 'BJ', label: '大王', subLabel: 'B', count: config.bigJokerCount },
    color: { id: 'CJ', label: '教皇', subLabel: 'C', count: config.colorJokerCount },
  };
  jokerOrder.forEach((kind, idx) => {
    const meta = jokerMeta[kind];
    if (meta.count > 0) {
      defs.push({
        id: meta.id,
        label: meta.label,
        subLabel: meta.subLabel,
        order: jokerBase + idx,
        canStraight: false,
        isJoker: true,
        jokerKind: kind,
      });
    }
  });

  return defs;
}

export function buildDeck(config: DeckConfig): { cards: Card[]; rankDefs: RankDef[] } {
  const rankDefs = buildRankDefs(config);
  const activeSuits = SUIT_ORDER.slice(0, config.suitCount);
  const cards: Card[] = [];

  for (const r of rankDefs) {
    if (r.isJoker) {
      const count =
        r.jokerKind === 'small'
          ? config.smallJokerCount
          : r.jokerKind === 'big'
          ? config.bigJokerCount
          : config.colorJokerCount;
      for (let i = 0; i < count; i++) {
        cards.push({
          id: `${r.id}-${i}`,
          suit: 'joker',
          rankId: r.id,
          label: r.label,
          subLabel: r.subLabel,
          order: r.order,
          canStraight: false,
          isJoker: true,
          jokerKind: r.jokerKind,
        });
      }
      continue;
    }

    for (const suit of activeSuits) {
      cards.push({
        id: `${suit}-${r.id}`,
        suit,
        rankId: r.id,
        label: r.label,
        subLabel: r.subLabel,
        order: r.order,
        canStraight: r.canStraight,
        isExtraFace: r.isExtraFace,
      });
    }
  }

  return { cards, rankDefs };
}

export function computeDealOptions(totalCards: number, playerCount = 3): DealOption[] {
  const options: DealOption[] = [];
  // 合理底牌范围：1..12，优先接近 3~6 张
  const minHand = Math.max(1, Math.floor((totalCards - 12) / playerCount));
  const maxHand = Math.floor(totalCards / playerCount);

  for (let h = maxHand; h >= minHand; h--) {
    const bottom = totalCards - h * playerCount;
    if (bottom >= 0 && bottom <= 12) {
      options.push({
        handPerPlayer: h,
        bottomCards: bottom,
        landlordTotal: h + bottom,
        isRecommended: false,
      });
    }
  }

  if (options.length === 0) {
    const h = Math.floor(totalCards / playerCount);
    options.push({
      handPerPlayer: h,
      bottomCards: totalCards - h * playerCount,
      landlordTotal: totalCards - h * (playerCount - 1),
      isRecommended: true,
    });
    return options;
  }

  // 推荐策略：优先 3~6 张底牌，距离 3.5 最近者优先
  let bestIdx = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  options.forEach((opt, idx) => {
    const penalty = opt.bottomCards < 2 ? 20 : opt.bottomCards > 7 ? 10 : 0;
    const score = penalty + Math.abs(opt.bottomCards - 3.5);
    if (score < bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  options[bestIdx].isRecommended = true;
  return options;
}

export function summarizeDeck(config: DeckConfig, playerCount = 3): DeckSummary {
  const rankDefs = buildRankDefs(config);
  const normalRanks = rankDefs.filter((r) => !r.isJoker);
  const normalCards = normalRanks.length * config.suitCount;
  const jokerCards = config.smallJokerCount + config.bigJokerCount + config.colorJokerCount;
  const totalCards = normalCards + jokerCards;
  const dealOptions = computeDealOptions(totalCards, playerCount);

  const activeDeal =
    config.bottomCardCount === 'auto'
      ? dealOptions.find((d) => d.isRecommended) ?? dealOptions[0]
      : dealOptions.find((d) => d.bottomCards === config.bottomCardCount) ??
        ({
          handPerPlayer: Math.floor((totalCards - Number(config.bottomCardCount)) / playerCount),
          bottomCards: totalCards - Math.floor((totalCards - Number(config.bottomCardCount)) / playerCount) * playerCount,
          landlordTotal: 0,
          isRecommended: false,
        });
  if (activeDeal.landlordTotal === 0) {
    activeDeal.landlordTotal = activeDeal.handPerPlayer + activeDeal.bottomCards;
  }

  const distinctJokerKinds =
    (config.smallJokerCount > 0 ? 1 : 0) +
    (config.bigJokerCount > 0 ? 1 : 0) +
    (config.colorJokerCount > 0 ? 1 : 0);

  return {
    totalCards,
    normalCards,
    jokerCards,
    rankCount: normalRanks.length,
    maxStraightLen: normalRanks.filter((r) => r.canStraight).length,
    maxSameRankCount: config.suitCount,
    hasTriJokerPotential: distinctJokerKinds >= 3,
    hasQuadJokerPotential: jokerCards >= 4,
    dealOptions,
    activeDeal,
  };
}

export function shuffleCards(cards: Card[], seed?: number): Card[] {
  const copy = cards.slice();
  let s = seed ?? (Date.now() ^ Math.floor(Math.random() * 0xffffffff));
  const nextRand = () => {
    // Mulberry32 PRNG
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SUIT_RANK: Record<SuitId, number> = {
  spade: 0,
  heart: 1,
  club: 2,
  diamond: 3,
  treble: 4,
  joker: 5,
};

export function sortCardsByRank(cards: Card[]): Card[] {
  return cards.slice().sort((a, b) => {
    if (b.order !== a.order) return b.order - a.order;
    return SUIT_RANK[a.suit] - SUIT_RANK[b.suit];
  });
}

export function sortCardsBySuit(cards: Card[]): Card[] {
  return cards.slice().sort((a, b) => {
    if (SUIT_RANK[a.suit] !== SUIT_RANK[b.suit]) return SUIT_RANK[b.suit] - SUIT_RANK[a.suit];
    return b.order - a.order;
  });
}
