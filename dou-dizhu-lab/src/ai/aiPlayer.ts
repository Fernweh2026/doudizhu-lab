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
  if (smalls > 0 && bigs > 0) score += 2;
  if (smalls > 0 && bigs > 0 && colors > 0) score += 4;

  // 大牌与炸弹潜力
  for (const c of p.hand) {
    if (c.rankId === '2') score += 1.6;
    if (c.rankId === 'A') score += 0.6;
    if (c.isExtraFace) score += 0.4;
  }
  for (const [, n] of counts) {
    if (n >= 5 && state.ruleConfig.fiveCardBombEnabled) score += 5;
    else if (n === 4 && state.ruleConfig.fourAsBomb) score += 3;
    else if (n === 3) score += 0.8;
  }

  const threshold = state.biddingStep === 'call' ? 6.2 : 8.5;
  return score >= threshold;
}

/**
 * 评估出完某一手后剩余手牌的健康度与战略价值，返回分数（越高越推荐）。
 * 自动适配任意热切换后的横向规则，因为全部候选来自 findLegalMoves。
 */
function scoreMove(state: GameState, playerId: number, move: HandPattern, prev: HandPattern | null): number {
  const p = state.players[playerId];
  const counts = countByOrder(p.hand);
  const remaining = p.hand.length - move.cards.length;

  // 一手清完直接拉满
  if (remaining === 0) return 10_000;

  let score = 0;
  const isTeammateLast = prev && state.lastPlay ? classicTeamStrategy.areTeammates(state, playerId, state.lastPlay.playerId) : false;

  // 拆牌惩罚：尽量别拆五花炸/四炸/三张
  const usedCounts = countByOrder(move.cards);
  for (const [o, used] of usedCounts) {
    const have = counts.get(o) ?? 0;
    if (!move.isBomb) {
      if (have === 5 && state.ruleConfig.fiveCardBombEnabled) score -= 55;
      else if (have === 4 && state.ruleConfig.fourAsBomb) score -= 35;
      else if (have === 3 && used < 3) score -= 18;
      else if (have === 2 && used === 1) score -= 8;
    }
  }

  if (!prev) {
    // 领出：优先甩多张顺/连对/飞机/三带对，其次中小对子、小单张，保留炸弹与大牌
    if (move.isBomb) score -= 80;
    score += move.cards.length * 4.2;
    score -= move.mainOrder * 1.4;
    if (move.type === 'triple_pair' || move.type === 'airplane_pair' || move.type === 'straight' || move.type === 'pair_seq') {
      score += 18;
    }
    if (move.type === 'four_attach') score += 12;
  } else {
    // 跟牌
    if (isTeammateLast) {
      // 队友出的牌：默认不乱压，除非自己能快走完
      if (move.isBomb) score -= 120;
      else score -= 45 + move.mainOrder * 1.8;
      if (remaining <= 2) score += 35;
    } else {
      // 敌人出的牌：优先用最小合理牌管住；对手快赢时加大炸弹意愿
      const lastPlayer = state.lastPlay ? state.players[state.lastPlay.playerId] : null;
      const danger = lastPlayer && lastPlayer.hand.length <= 3;

      if (move.isBomb) {
        score += danger ? 25 : -45;
        score -= (move.bombPower ?? 0) * 0.4;
      } else {
        score += 22 - move.mainOrder * 1.5;
        if (move.cards.length >= 4) score += 6;
      }
      if (danger && move.mainOrder >= 10) score += 14;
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
    const enemy = state.lastPlay ? state.players[state.lastPlay.playerId] : null;

    if (isTeammateLast && best.score < 5) {
      return { action: 'pass', reason: '队友掌控牌权，选择过牌配合' };
    }
    if (best.move.isBomb && best.score < -15 && !(enemy && enemy.hand.length <= 3)) {
      return { action: 'pass', reason: '暂保炸弹威慑，本轮不出' };
    }
  }

  const reason = !prev
    ? best.move.cards.length >= 5
      ? `领出长牌型，压缩手牌结构`
      : `以 ${best.move.label} 控节奏试探`
    : best.move.isBomb
    ? `果断动用 ${best.move.label} 夺回牌权`
    : `最小代价压制，保留高牌`;

  return { action: 'play', cards: best.move.cards, reason };
}

/** 给人类玩家的“提示”功能：返回排序后的推荐牌型列表 */
export function getSortedHints(state: GameState, playerId: number): HandPattern[] {
  const p = state.players[playerId];
  const prev = state.lastPlay && state.lastPlay.playerId !== playerId ? state.lastPlay.pattern : null;
  const moves = findLegalMoves(p.hand, prev, state.ruleConfig, p.bombsUsed);
  return moves
    .map((m) => ({ move: m, score: scoreMove(state, playerId, m, prev) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.move);
}
