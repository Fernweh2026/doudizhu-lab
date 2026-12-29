import { classicTeamStrategy } from '../engine/gameEngine';
import { Card, GameState, HandPattern } from '../engine/types';
import { findLegalMoves } from './hintFinder';

function countByOrder(cards: Card[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const c of cards) {
    m.set(c.order, (m.get(c.order) ?? 0) + 1);
  }
  return m;
}

/** 计算当前记牌器视角下「外面（其余两家 + 未翻底牌）」还剩的各点数张数 */
function countOutsideByOrder(state: GameState, playerId: number): Map<number, number> {
  const total = new Map<number, number>();
  for (const c of state.allCards) {
    total.set(c.order, (total.get(c.order) ?? 0) + 1);
  }
  const seenIds = new Set<string>();
  for (const c of state.players[playerId].hand) seenIds.add(c.id);
  for (const log of state.logs) {
    if (log.kind === 'play' && log.cards) {
      for (const c of log.cards) seenIds.add(c.id);
    }
  }
  const outside = new Map<number, number>();
  for (const c of state.allCards) {
    if (!seenIds.has(c.id)) {
      outside.set(c.order, (outside.get(c.order) ?? 0) + 1);
    }
  }
  return outside;
}

/** 判断某个单牌/对子在当前记牌器下是否已是全场最大顶牌 */
function isTopSingle(order: number, outside: Map<number, number>): boolean {
  for (const [o, cnt] of outside) {
    if (cnt > 0 && o > order) return false;
  }
  return true;
}

function isTopPair(order: number, outside: Map<number, number>): boolean {
  for (const [o, cnt] of outside) {
    if (cnt >= 2 && o > order) return false;
  }
  return true;
}

/** 计算剩余手牌的健康度（孤立单牌越少越好，控牌大牌与成型炸弹越多越好） */
function evaluateResidualHand(remaining: Card[], rules: GameState['ruleConfig'], outside: Map<number, number>): number {
  if (remaining.length === 0) return 500;
  const counts = countByOrder(remaining);
  let score = 0;
  let singles = 0;
  for (const [o, cnt] of counts) {
    if (cnt === 1) {
      singles++;
      if (isTopSingle(o, outside)) score += 14; // 绝大单张是稳收牌权的控牌
      else if (o >= 11) score += 4;
      else score -= 6; // 中小孤单牌拖累手牌
    } else if (cnt === 2) {
      score += 4;
      if (isTopPair(o, outside)) score += 12;
    } else if (cnt === 3) {
      score += 8;
    } else if (cnt === 4 && rules.fourAsBomb) {
      score += 24;
    } else if (cnt >= 5 && rules.fiveCardBombEnabled) {
      score += 36;
    }
  }
  score -= singles * 2.2;
  return score;
}

/** 判断某一手非炸弹牌是否拆开了手牌里的四炸或五花炸 */
function breaksBomb(move: HandPattern, counts: Map<number, number>, rules: GameState['ruleConfig']): boolean {
  if (move.isBomb) return false;
  const usedCounts = countByOrder(move.cards);
  for (const [o] of usedCounts) {
    const have = counts.get(o) ?? 0;
    if (have >= 5 && rules.fiveCardBombEnabled) return true;
    if (have === 4 && rules.fourAsBomb) return true;
  }
  return false;
}

/** 计算 AI 叫/抢地主意愿 */
export function decideAiBid(state: GameState, playerId: number): boolean {
  const p = state.players[playerId];
  const counts = countByOrder(p.hand);
  let score = 0;

  // 王牌权重（严格按当前配置的 jokerOrder 从小到大动态赋分）
  const jokerOrder = state.deckConfig.jokerOrder ?? ['small', 'big', 'color'];
  const weightOf = (kind: 'small' | 'big' | 'color') => 2.5 + jokerOrder.indexOf(kind) * 1.0;
  const smalls = p.hand.filter((c) => c.jokerKind === 'small').length;
  const bigs = p.hand.filter((c) => c.jokerKind === 'big').length;
  const colors = p.hand.filter((c) => c.jokerKind === 'color').length;
  score += smalls * weightOf('small') + bigs * weightOf('big') + colors * weightOf('color');
  if (smalls > 0 && bigs > 0) score += 2.2;
  if (smalls > 0 && bigs > 0 && colors > 0) score += 4.5;

  // 大牌与炸弹潜力 + 孤张扣分
  let lowSingles = 0;
  for (const c of p.hand) {
    if (c.rankId === '2') score += 1.65;
    if (c.rankId === 'A') score += 0.65;
    if (c.isExtraFace) score += 0.4;
  }
  for (const [o, n] of counts) {
    if (n >= 5 && state.ruleConfig.fiveCardBombEnabled) score += 5.2;
    else if (n === 4 && state.ruleConfig.fourAsBomb) score += 3.2;
    else if (n === 3) score += 0.85;
    else if (n === 1 && o <= 6) lowSingles += 1;
  }
  score -= lowSingles * 0.25;

  const threshold = state.biddingStep === 'call' ? 6.4 : 8.8;
  return score >= threshold;
}

/**
 * 增强版记牌器感知 + 农民配合启发式评分：
 * - 真实模拟出完后的剩余手牌结构与孤张变化
 * - 利用记牌器识别全场最大顶牌（绝大单张/对子）避免浪费
 * - 1v2 角色配合：队友报单/报双时主动送牌；队友压住时让权；敌人快赢时果断顶牌或动炸弹
 * - 坚决避免拆四炸/五花炸凑三带一等非炸弹牌型
 */
function scoreMove(state: GameState, playerId: number, move: HandPattern, prev: HandPattern | null): number {
  const p = state.players[playerId];
  const counts = countByOrder(p.hand);
  const outside = countOutsideByOrder(state, playerId);
  const playedIds = new Set(move.cards.map((c) => c.id));
  const remainingCards = p.hand.filter((c) => !playedIds.has(c.id));
  const remaining = remainingCards.length;

  // 一手清完直接拉满
  if (remaining === 0) return 10_000;

  let score = 0;
  const isTeammateLast =
    prev && state.lastPlay
      ? classicTeamStrategy.areTeammates(state, playerId, state.lastPlay.playerId)
      : false;

  // 查找己方队友（仅农民有队友）与敌方最小手牌数
  const teammate = state.players.find(
    (other) => other.id !== playerId && classicTeamStrategy.areTeammates(state, playerId, other.id)
  );
  const minEnemyHand = Math.min(
    ...state.players
      .filter((other) => other.id !== playerId && !classicTeamStrategy.areTeammates(state, playerId, other.id))
      .map((e) => e.hand.length)
  );
  const enemyDanger = minEnemyHand <= 3;

  // 真实手牌结构收益（出完后的健康度）
  score += evaluateResidualHand(remainingCards, state.ruleConfig, outside) * 0.55;

  // 拆牌惩罚：坚决避免拆五花炸/四炸去凑三带一等非炸弹牌型
  const usedCounts = countByOrder(move.cards);
  for (const [o, used] of usedCounts) {
    const have = counts.get(o) ?? 0;
    if (!move.isBomb) {
      if (have >= 5 && state.ruleConfig.fiveCardBombEnabled) score -= 160;
      else if (have === 4 && state.ruleConfig.fourAsBomb) score -= 120;
      else if (have === 3 && used < 3) score -= 22;
      else if (have === 2 && used === 1) score -= 9;
    }
  }

  // 若自己本手是「绝对顶牌收权且残局只剩 ≤ 2 手潜力」，加分鼓励锁胜
  const isGuaranteedWin =
    !move.isBomb &&
    ((move.type === 'single' && isTopSingle(move.mainOrder, outside)) ||
      (move.type === 'pair' && isTopPair(move.mainOrder, outside)));

  const nextPlayer = state.players[(playerId + 1) % state.playerCount];
  const nextIsEnemy = !classicTeamStrategy.areTeammates(state, playerId, nextPlayer.id);
  const nextIsTeammate = !nextIsEnemy && nextPlayer.id !== playerId;

  if (!prev) {
    // -------- 领出策略 --------
    if (move.isBomb) score -= 95;

    // 队友报单 / 报双时，优先主动喂最小单 / 最小对送队友出门！
    if (teammate && teammate.hand.length === 1 && move.type === 'single') {
      score += (nextIsTeammate ? 140 : 95) - move.mainOrder * 3;
    } else if (teammate && teammate.hand.length === 2 && move.type === 'pair') {
      score += (nextIsTeammate ? 130 : 85) - move.mainOrder * 2.8;
    }

    // 敌方只剩 1 张（报单）且并非要送队友走时：严防送小单给敌人偷跑！
    if (minEnemyHand === 1 && !(teammate && teammate.hand.length === 1)) {
      const nextEnemyDanger = nextIsEnemy && nextPlayer.hand.length === 1;
      if (move.type === 'single') {
        if (isTopSingle(move.mainOrder, outside)) {
          score += nextEnemyDanger ? 55 : 28;
        } else {
          // 下家敌方报单绝不随手出小单，尽量压最大单或改打多张成牌
          score += nextEnemyDanger ? -190 + move.mainOrder * 5 : -110 + move.mainOrder * 3;
        }
      } else if (move.cards.length >= 2 && !move.isBomb) {
        score += nextEnemyDanger ? 42 : 24;
      }
    }

    // 领出基础分：适度偏好多张成牌，但不再给三带对无脑 +18 导致牌局三带泛滥
    score += move.cards.length * 3.6;
    score -= move.mainOrder * 1.3;
    if (move.type === 'straight' || move.type === 'pair_seq' || move.type === 'airplane' || move.type === 'airplane_pair') {
      score += 12;
    }
    if (move.type === 'triple_pair' || move.type === 'triple_single' || move.type === 'triple') {
      score += 4;
    }
    if (move.type === 'four_attach') score += 9;
    // 领出时少乱甩孤立顶牌（除非敌人危险或自己快走完）
    if (isGuaranteedWin && !enemyDanger && remaining > 4) score -= 10;
  } else {
    // -------- 跟牌策略 --------
    if (isTeammateLast) {
      // 队友掌权：原则上不乱压；只有自己 1~2 手稳走时才接牌
      if (move.isBomb) score -= 150;
      else score -= 58 + move.mainOrder * 2.0;
      if (remaining <= 2 && isGuaranteedWin) score += 62;
    } else {
      // 敌方掌权：计算最小代价压制；敌方快赢时果断顶牌/动炸弹
      if (move.isBomb) {
        score += enemyDanger ? (minEnemyHand <= 2 ? 48 : 28) : -52;
        score -= (move.bombPower ?? 0) * 0.35;
        // 炸完之后手里还有顶牌控权或余牌很少，非常值得炸
        if (remaining <= 4) score += 26;
      } else {
        score += 24 - move.mainOrder * 1.6;
        if (move.cards.length >= 4) score += 6;
        if (isGuaranteedWin && enemyDanger) score += 26;
        if (isGuaranteedWin && remaining <= 3) score += 22;
        // 农民面对地主只剩 1~2 张时大力顶牌拦路
        if (enemyDanger && !state.players[playerId].isLandlord) {
          score += 18 + move.mainOrder * 0.7;
        }
      }
    }
  }

  return score;
}

export function decideAiPlay(
  state: GameState,
  playerId: number
): { action: 'play'; cards: Card[]; reason: string } | { action: 'pass'; reason: string } {
  const p = state.players[playerId];
  const prev = state.lastPlay && state.lastPlay.playerId !== playerId ? state.lastPlay.pattern : null;
  const moves = findLegalMoves(p.hand, prev, state.ruleConfig, p.bombsUsed);

  if (moves.length === 0) {
    return { action: 'pass', reason: '无合法可压牌型' };
  }

  const scored = moves
    .map((m) => ({ move: m, score: scoreMove(state, playerId, m, prev) }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];

  if (prev) {
    const isTeammateLast = state.lastPlay
      ? classicTeamStrategy.areTeammates(state, playerId, state.lastPlay.playerId)
      : false;
    const minEnemyHand = Math.min(
      ...state.players
        .filter((other) => other.id !== playerId && !classicTeamStrategy.areTeammates(state, playerId, other.id))
        .map((e) => e.hand.length)
    );

    if (isTeammateLast && best.score < 5) {
      return { action: 'pass', reason: '队友掌权，让牌配合' };
    }
    if (best.move.isBomb && best.score < -10 && minEnemyHand > 2) {
      return { action: 'pass', reason: '保留炸弹控场，暂不露底' };
    }
  }

  const reason = !prev
    ? best.move.cards.length >= 5
      ? `领出成牌压缩手牌`
      : `以 ${best.move.label} 控节奏`
    : best.move.isBomb
    ? `果断动用 ${best.move.label} 抢回牌权`
    : `最小代价压制，兼顾残局结构`;

  return { action: 'play', cards: best.move.cards, reason };
}

/** 给人类玩家的“提示”功能：先推荐不拆炸弹的常规牌，其次炸弹，最后才考虑拆炸弹 */
export function getSortedHints(state: GameState, playerId: number): HandPattern[] {
  const p = state.players[playerId];
  const counts = countByOrder(p.hand);
  const prev = state.lastPlay && state.lastPlay.playerId !== playerId ? state.lastPlay.pattern : null;
  const moves = findLegalMoves(p.hand, prev, state.ruleConfig, p.bombsUsed);

  const tierOf = (m: HandPattern) => {
    if (p.hand.length - m.cards.length === 0) return 0; // 一手清完永远最优先
    if (m.isBomb) return 2;
    if (breaksBomb(m, counts, state.ruleConfig)) return 3; // 拆炸弹放最后垫底
    return 1;
  };

  return moves
    .map((m) => ({ move: m, tier: tierOf(m), score: scoreMove(state, playerId, m, prev) }))
    .sort((a, b) => a.tier - b.tier || b.score - a.score)
    .map((x) => x.move);
}
