import { applyPassAction, applyPlayAction, classicTeamStrategy } from '../engine/gameEngine';
import { Card, GameState, HandPattern } from '../engine/types';
import { decideAiPlay, getSortedHints } from './aiPlayer';

export interface AiDecision {
  action: 'play';
  cards: Card[];
  reason: string;
}
export interface AiPassDecision {
  action: 'pass';
  reason: string;
}
export type FullAiDecision = AiDecision | AiPassDecision;

/** 洗牌（局部快速 Fisher-Yates） */
function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** 构造一个基于当前公开信息的「合理平行世界」（Determinization） */
function buildDeterminizedState(state: GameState, viewerId: number): GameState {
  const viewer = state.players[viewerId];
  const seenIds = new Set<string>();
  for (const c of viewer.hand) seenIds.add(c.id);
  for (const log of state.logs) {
    if (log.kind === 'play' && log.cards) {
      for (const c of log.cards) seenIds.add(c.id);
    }
  }

  // 所有「外面看不见的牌」打乱后按两位对手各自真实剩余张数重新分配
  const unknownPool = state.allCards.filter((c) => !seenIds.has(c.id));
  shuffleInPlace(unknownPool);

  let cursor = 0;
  const players = state.players.map((p) => {
    if (p.id === viewerId) {
      return { ...p, hand: p.hand.slice(), lastCards: p.lastCards.slice() };
    }
    const need = p.hand.length;
    const assigned = unknownPool.slice(cursor, cursor + need).sort((a, b) => b.order - a.order);
    cursor += need;
    return { ...p, hand: assigned, lastCards: p.lastCards.slice() };
  });

  return {
    ...state,
    players,
    history: [],
    logs: state.logs.slice(),
    recordedActions: [],
    ruleChanges: [],
  };
}

/** 从一个平行世界和初始动作开始，使用快速启发式 AI 推演到终局，返回该视角的收益分 */
function rolloutWorld(
  world: GameState,
  playerId: number,
  candidate: { kind: 'pass' } | { kind: 'play'; pattern: HandPattern },
  scoreMode: boolean
): number {
  let sim: GameState;
  if (candidate.kind === 'pass') {
    const res = applyPassAction(world, playerId);
    if (res.error) return -999;
    sim = res.state;
  } else {
    const idSet = new Set(candidate.pattern.cards.map((c) => c.id));
    const cards = world.players[playerId].hand.filter((c) => idSet.has(c.id));
    const res = applyPlayAction(world, playerId, cards);
    if (res.error) return -999;
    sim = res.state;
  }

  let guard = 0;
  while (sim.phase === 'playing' && guard < 120) {
    guard++;
    const turn = sim.currentTurn;
    const decision = decideAiPlay(sim, turn);
    if (decision.action === 'play') {
      const res = applyPlayAction(sim, turn, decision.cards);
      if (res.error) break;
      sim = res.state;
    } else {
      sim = applyPassAction(sim, turn).state;
    }
  }

  if (sim.winnerId === null) return 0;
  const won = classicTeamStrategy.areTeammates(sim, playerId, sim.winnerId);
  if (scoreMode && sim.lastScoreDeltas) {
    return sim.lastScoreDeltas[playerId] ?? (won ? 20 : -20);
  }
  return won ? 1 : 0;
}

/**
 * 同步版 ISMCTS（供单元测试或 Node 批跑直接调用）
 */
export function decideMasterAiPlaySync(
  state: GameState,
  playerId: number,
  opts?: { samples?: number; maxCandidates?: number; scoreMode?: boolean }
): FullAiDecision {
  const prev = state.lastPlay && state.lastPlay.playerId !== playerId ? state.lastPlay.pattern : null;
  const hints = getSortedHints(state, playerId);

  if (hints.length === 0) {
    return { action: 'pass', reason: '无合法可压牌型' };
  }
  // 只有唯一一手且不能过牌，直接出，省算力
  if (hints.length === 1 && !prev) {
    return { action: 'play', cards: hints[0].cards, reason: `唯一可行：${hints[0].label}` };
  }
  // 一手直接赢完
  if (hints[0].cards.length === state.players[playerId].hand.length) {
    return { action: 'play', cards: hints[0].cards, reason: `推演必胜：一手收官` };
  }

  const maxCandidates = opts?.maxCandidates ?? 6;
  const avgHand = state.players.reduce((s, p) => s + p.hand.length, 0) / state.players.length;
  const samples = opts?.samples ?? (avgHand <= 10 ? 40 : 24);
  const scoreMode = opts?.scoreMode ?? false;

  const candidates: Array<{ kind: 'pass' } | { kind: 'play'; pattern: HandPattern }> = hints
    .slice(0, maxCandidates)
    .map((pattern) => ({ kind: 'play', pattern }));
  if (prev) candidates.push({ kind: 'pass' });

  const totals = candidates.map(() => 0);

  for (let s = 0; s < samples; s++) {
    const world = buildDeterminizedState(state, playerId);
    for (let c = 0; c < candidates.length; c++) {
      totals[c] += rolloutWorld(world, playerId, candidates[c], scoreMode);
    }
  }

  let bestIdx = 0;
  let bestVal = -Infinity;
  for (let i = 0; i < candidates.length; i++) {
    if (totals[i] > bestVal) {
      bestVal = totals[i];
      bestIdx = i;
    }
  }

  const chosen = candidates[bestIdx];
  const avg = totals[bestIdx] / samples;
  const metricText = scoreMode
    ? `期望 ${avg >= 0 ? '+' : ''}${avg.toFixed(0)}分`
    : `胜率 ${(avg * 100).toFixed(0)}%`;

  if (chosen.kind === 'pass') {
    return { action: 'pass', reason: `推演 ${samples} 局后选择过牌（${metricText}）` };
  }
  return {
    action: 'play',
    cards: chosen.pattern.cards,
    reason: `推演 ${samples} 局优选 ${chosen.pattern.label}（${metricText}）`,
  };
}

/**
 * 异步分帧版大师 AI（不阻塞浏览器 UI 线程，支持随时取消，100% 兼容单文件 HTML 与离线 APK）
 */
export function decideMasterAiPlayAsync(
  state: GameState,
  playerId: number,
  isCancelled: () => boolean,
  opts?: { samples?: number; maxCandidates?: number; scoreMode?: boolean }
): Promise<FullAiDecision | null> {
  const prev = state.lastPlay && state.lastPlay.playerId !== playerId ? state.lastPlay.pattern : null;
  const hints = getSortedHints(state, playerId);

  if (hints.length === 0) {
    return Promise.resolve({ action: 'pass', reason: '无合法可压牌型' });
  }
  if (hints.length === 1 && !prev) {
    return Promise.resolve({
      action: 'play',
      cards: hints[0].cards,
      reason: `唯一可行：${hints[0].label}`,
    });
  }
  if (hints[0].cards.length === state.players[playerId].hand.length) {
    return Promise.resolve({
      action: 'play',
      cards: hints[0].cards,
      reason: `推演必胜：一手收官`,
    });
  }

  const maxCandidates = opts?.maxCandidates ?? 6;
  const avgHand = state.players.reduce((s, p) => s + p.hand.length, 0) / state.players.length;
  const samples = opts?.samples ?? (avgHand <= 10 ? 40 : 24);
  const scoreMode = opts?.scoreMode ?? false;

  const candidates: Array<{ kind: 'pass' } | { kind: 'play'; pattern: HandPattern }> = hints
    .slice(0, maxCandidates)
    .map((pattern) => ({ kind: 'play', pattern }));
  if (prev) candidates.push({ kind: 'pass' });

  const totals = candidates.map(() => 0);
  const chunkSize = 4;
  let completed = 0;

  return new Promise((resolve) => {
    const step = () => {
      if (isCancelled()) {
        resolve(null);
        return;
      }
      const end = Math.min(samples, completed + chunkSize);
      for (let s = completed; s < end; s++) {
        const world = buildDeterminizedState(state, playerId);
        for (let c = 0; c < candidates.length; c++) {
          totals[c] += rolloutWorld(world, playerId, candidates[c], scoreMode);
        }
      }
      completed = end;

      if (completed < samples) {
        window.setTimeout(step, 0);
        return;
      }

      let bestIdx = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < candidates.length; i++) {
        if (totals[i] > bestVal) {
          bestVal = totals[i];
          bestIdx = i;
        }
      }

      const chosen = candidates[bestIdx];
      const avg = totals[bestIdx] / samples;
      const metricText = scoreMode
        ? `期望 ${avg >= 0 ? '+' : ''}${avg.toFixed(0)}分`
        : `胜率 ${(avg * 100).toFixed(0)}%`;

      if (chosen.kind === 'pass') {
        resolve({ action: 'pass', reason: `推演 ${samples} 局后过牌（${metricText}）` });
      } else {
        resolve({
          action: 'play',
          cards: chosen.pattern.cards,
          reason: `推演 ${samples} 局优选 ${chosen.pattern.label}（${metricText}）`,
        });
      }
    };

    window.setTimeout(step, 0);
  });
}
