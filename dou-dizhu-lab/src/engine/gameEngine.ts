import { buildDeck, shuffleCards, sortCardsByRank, summarizeDeck } from './deck';
import { analyzePatterns, validatePlay } from './analyzer';
import { diffRulesSummary } from './presets';
import {
  Card,
  DeckConfig,
  GameState,
  LogEntry,
  MatchAction,
  MatchRecord,
  PlayerState,
  RuleConfig,
  TeamStrategy,
  TurnOrderStrategy,
  TurnSnapshot,
} from './types';

let nextLogId = 1;
let nextBannerId = 1;
let nextRuleChangeId = 1;

export const DEFAULT_BASE_SCORE = 10;
export const DEFAULT_MULTIPLIER_CAP = 128;

export function getBombMultiplierFactor(patternType: string): number {
  switch (patternType) {
    case 'four_bomb':
    case 'dual_joker_bomb':
      return 2;
    case 'five_bomb':
    case 'tri_joker_bomb':
      return 3;
    case 'quad_joker_bomb':
      return 4;
    default:
      return 1;
  }
}

export function clampMultiplier(raw: number, cap: number): number {
  if (cap <= 0) return raw;
  return Math.min(cap, raw);
}

/** 判定春天/反春并计算三人零和分值变动 */
function computeSettlement(
  players: PlayerState[],
  logs: LogEntry[],
  winnerId: number,
  baseScore: number,
  currentMultiplier: number,
  multiplierCap: number
): { springType: 'spring' | 'anti-spring' | null; finalMultiplier: number; deltas: number[] } {
  const landlord = players.find((p) => p.isLandlord);
  if (!landlord) {
    return { springType: null, finalMultiplier: currentMultiplier, deltas: players.map(() => 0) };
  }
  const winnerIsLandlord = players[winnerId].isLandlord;
  const playLogs = logs.filter((l) => l.kind === 'play');
  const landlordPlays = playLogs.filter((l) => l.actorName === landlord.name).length;
  const farmerPlays = playLogs.length - landlordPlays;

  let springType: 'spring' | 'anti-spring' | null = null;
  if (winnerIsLandlord && farmerPlays === 0) springType = 'spring';
  else if (!winnerIsLandlord && landlordPlays <= 1) springType = 'anti-spring';

  const finalMultiplier = clampMultiplier(springType ? currentMultiplier * 2 : currentMultiplier, multiplierCap);
  const stake = baseScore * finalMultiplier;
  const deltas = players.map((p) => {
    if (p.isLandlord) return winnerIsLandlord ? stake * 2 : -stake * 2;
    return winnerIsLandlord ? -stake : stake;
  });
  return { springType, finalMultiplier, deltas };
}

/** 默认顺时针轮转（阶段 3 可替换为类够级点对点单挑策略） */
export const clockwiseTurnStrategy: TurnOrderStrategy = {
  getNextPlayer: (state, currentPlayerId) => (currentPlayerId + 1) % state.playerCount,
};

/** 默认斗地主 1v2 阵营策略（阶段 2 可替换为五人动态大王阵营） */
export const classicTeamStrategy: TeamStrategy = {
  areTeammates: (state, aId, bId) => {
    if (aId === bId) return true;
    if (state.landlordId === null) return false;
    return aId !== state.landlordId && bId !== state.landlordId;
  },
  checkWinner: (state) => {
    const empty = state.players.find((p) => p.hand.length === 0);
    return empty ? empty.id : null;
  },
};

function clonePlayers(players: PlayerState[]): PlayerState[] {
  return players.map((p) => ({
    ...p,
    hand: p.hand.slice(),
    lastCards: p.lastCards.slice(),
  }));
}

function takeSnapshot(state: GameState): TurnSnapshot {
  return {
    phase: state.phase,
    currentTurn: state.currentTurn,
    landlordId: state.landlordId,
    players: clonePlayers(state.players),
    bottomCards: state.bottomCards.slice(),
    lastPlay: state.lastPlay
      ? { playerId: state.lastPlay.playerId, pattern: { ...state.lastPlay.pattern, cards: state.lastPlay.pattern.cards.slice() } }
      : null,
    passCount: state.passCount,
    round: state.round,
    playCount: state.playCount,
    firstBombRound: state.firstBombRound,
    biddingTurn: state.biddingTurn,
    biddingCaller: state.biddingCaller,
    biddingStep: state.biddingStep,
    bidResponses: state.bidResponses,
    bidMultiplier: state.bidMultiplier,
    multiplier: state.multiplier,
    baseScore: state.baseScore,
    multiplierCap: state.multiplierCap,
    springType: state.springType,
    lastScoreDeltas: state.lastScoreDeltas ? state.lastScoreDeltas.slice() : null,
    winnerId: state.winnerId,
    logs: state.logs.slice(),
    recordedActions: state.recordedActions.slice(),
  };
}

function createLog(partial: Omit<LogEntry, 'id' | 'timestamp'>): LogEntry {
  return {
    ...partial,
    id: nextLogId++,
    timestamp: Date.now(),
  };
}

export function createSetupState(deckConfig: DeckConfig, ruleConfig: RuleConfig): GameState {
  const { cards, rankDefs } = buildDeck(deckConfig);
  return {
    phase: 'setup',
    playerCount: 3,
    deckConfig: {
      ...deckConfig,
      extraFaceNames: [...deckConfig.extraFaceNames],
      jokerOrder: [...deckConfig.jokerOrder],
    },
    ruleConfig: { ...ruleConfig },
    initialRuleConfig: { ...ruleConfig },
    rankDefs,
    allCards: cards,
    players: [
      { id: 0, name: '你', isHuman: true, hand: [], isLandlord: false, bombsUsed: 0, lastCards: [] },
      { id: 1, name: '右家 · 陆羽', isHuman: false, hand: [], isLandlord: false, bombsUsed: 0, lastCards: [] },
      { id: 2, name: '左家 · 沈括', isHuman: false, hand: [], isLandlord: false, bombsUsed: 0, lastCards: [] },
    ],
    bottomCards: [],
    currentTurn: 0,
    landlordId: null,
    lastPlay: null,
    passCount: 0,
    round: 1,
    playCount: 0,
    firstBombRound: null,
    biddingTurn: 0,
    biddingCaller: null,
    biddingStep: 'call',
    bidResponses: 0,
    bidMultiplier: 1,
    multiplier: 1,
    baseScore: DEFAULT_BASE_SCORE,
    multiplierCap: DEFAULT_MULTIPLIER_CAP,
    springType: null,
    lastScoreDeltas: null,
    winnerId: null,
    logs: [],
    recordedActions: [],
    history: [],
    ruleChanges: [],
    lastBanner: null,
    dealSeed: 0,
    activePresetId: null,
    activePresetName: '经典原版',
  };
}

export function dealNewGame(
  deckConfig: DeckConfig,
  ruleConfig: RuleConfig,
  seed?: number,
  skipDealingAnim = false,
  allAi = false,
  presetMeta?: { id: string | null; name: string },
  scoreConfig?: { baseScore?: number; multiplierCap?: 32 | 64 | 128 | 256 | 0 }
): GameState {
  const summary = summarizeDeck(deckConfig, 3);
  const { cards, rankDefs } = buildDeck(deckConfig);
  const actualSeed = seed ?? Math.floor(Math.random() * 1_000_000);
  const shuffled = shuffleCards(cards, actualSeed);

  const h = summary.activeDeal.handPerPlayer;
  const hands = [
    sortCardsByRank(shuffled.slice(0, h)),
    sortCardsByRank(shuffled.slice(h, h * 2)),
    sortCardsByRank(shuffled.slice(h * 2, h * 3)),
  ];
  const bottomCards = shuffled.slice(h * 3, h * 3 + summary.activeDeal.bottomCards);
  const firstBidder = actualSeed % 3;

  const players: PlayerState[] = [
    { id: 0, name: allAi ? 'AI-南 · 玩家位' : '你', isHuman: !allAi, hand: hands[0], isLandlord: false, bombsUsed: 0, lastCards: [] },
    { id: 1, name: '右家 · 陆羽', isHuman: false, hand: hands[1], isLandlord: false, bombsUsed: 0, lastCards: [] },
    { id: 2, name: '左家 · 沈括', isHuman: false, hand: hands[2], isLandlord: false, bombsUsed: 0, lastCards: [] },
  ];

  const startLog = createLog({
    round: 1,
    kind: 'system',
    text: `发牌完成：${summary.totalCards} 张牌（每人 ${h} 张 · 底牌 ${bottomCards.length} 张）`,
  });

  return {
    phase: skipDealingAnim ? 'bidding' : 'dealing',
    playerCount: 3,
    deckConfig: {
      ...deckConfig,
      extraFaceNames: [...deckConfig.extraFaceNames],
      jokerOrder: [...deckConfig.jokerOrder],
    },
    ruleConfig: { ...ruleConfig },
    initialRuleConfig: { ...ruleConfig },
    rankDefs,
    allCards: cards,
    players,
    bottomCards,
    currentTurn: firstBidder,
    landlordId: null,
    lastPlay: null,
    passCount: 0,
    round: 1,
    playCount: 0,
    firstBombRound: null,
    biddingTurn: firstBidder,
    biddingCaller: null,
    biddingStep: 'call',
    bidResponses: 0,
    bidMultiplier: 1,
    multiplier: 1,
    baseScore: scoreConfig?.baseScore ?? DEFAULT_BASE_SCORE,
    multiplierCap: scoreConfig?.multiplierCap ?? DEFAULT_MULTIPLIER_CAP,
    springType: null,
    lastScoreDeltas: null,
    winnerId: null,
    logs: [startLog],
    recordedActions: [],
    history: [],
    ruleChanges: [],
    lastBanner: null,
    dealSeed: actualSeed,
    activePresetId: presetMeta?.id ?? null,
    activePresetName: presetMeta?.name ?? '未命名搭配',
  };
}

export function finishDealingAnimation(state: GameState): GameState {
  if (state.phase !== 'dealing') return state;
  return { ...state, phase: 'bidding' };
}

export function applyBidAction(state: GameState, playerId: number, accept: boolean): GameState {
  if (state.phase !== 'bidding' || state.biddingTurn !== playerId) return state;

  const players = clonePlayers(state.players);
  const actor = players[playerId];
  const nextTurn = clockwiseTurnStrategy.getNextPlayer(state, playerId);
  let { biddingCaller, biddingStep, bidResponses, bidMultiplier } = state;
  const logs = state.logs.slice();
  const recordedActions: MatchAction[] = [...state.recordedActions, { kind: 'bid', playerId, accept }];

  if (biddingStep === 'call') {
    actor.bidChoice = accept ? 'call' : 'pass';
    actor.lastAction = accept ? '叫地主' : '不叫';
    logs.push(createLog({ round: 1, kind: 'bid', actorName: actor.name, text: `${actor.name}：${actor.lastAction}` }));

    if (accept) {
      biddingCaller = playerId;
      if (!state.ruleConfig.allowGrabLandlord) {
        return assignLandlord({ ...state, players, logs, recordedActions, biddingCaller, bidMultiplier }, playerId);
      }
      biddingStep = 'grab';
      bidResponses = 0;
      bidMultiplier = 2;
      return {
        ...state,
        players,
        logs,
        recordedActions,
        biddingCaller,
        biddingStep,
        bidResponses,
        bidMultiplier,
        multiplier: bidMultiplier,
        biddingTurn: nextTurn,
        currentTurn: nextTurn,
      };
    }

    bidResponses += 1;
    if (bidResponses >= state.playerCount) {
      // 无人叫地主：直接把地主指派给首叫位并标注重新发牌可选
      const fallback = (playerId + 1) % state.playerCount;
      logs.push(createLog({ round: 1, kind: 'system', text: `无人叫地主，默认由 ${players[fallback].name} 担任地主` }));
      return assignLandlord({ ...state, players, logs, recordedActions, bidMultiplier: 1 }, fallback);
    }

    return {
      ...state,
      players,
      logs,
      recordedActions,
      bidResponses,
      biddingTurn: nextTurn,
      currentTurn: nextTurn,
    };
  }

  // grab 阶段
  actor.bidChoice = accept ? 'grab' : 'nograb';
  actor.lastAction = accept ? '抢地主' : '不抢';
  logs.push(createLog({ round: 1, kind: 'bid', actorName: actor.name, text: `${actor.name}：${actor.lastAction}` }));

  if (accept) {
    biddingCaller = playerId;
    bidMultiplier = Math.min(8, bidMultiplier * 2);
  }
  bidResponses += 1;

  // 简化而标准的抢地主收尾：最多两轮抢完立即定地主
  if (bidResponses >= 2) {
    const landlord = biddingCaller ?? playerId;
    return assignLandlord({ ...state, players, logs, recordedActions, biddingCaller: landlord, bidMultiplier }, landlord);
  }

  return {
    ...state,
    players,
    logs,
    recordedActions,
    biddingCaller,
    bidResponses,
    bidMultiplier,
    multiplier: bidMultiplier,
    biddingTurn: nextTurn,
    currentTurn: nextTurn,
  };
}

function assignLandlord(state: GameState, landlordId: number): GameState {
  const players = clonePlayers(state.players);
  players.forEach((p) => {
    p.isLandlord = p.id === landlordId;
    p.lastAction = undefined;
    p.lastCards = [];
  });
  players[landlordId].hand = sortCardsByRank([...players[landlordId].hand, ...state.bottomCards]);

  const logs = state.logs.slice();
  logs.push(
    createLog({
      round: 1,
      kind: 'system',
      text: `${players[landlordId].name} 成为地主，获得 ${state.bottomCards.length} 张底牌`,
    })
  );

  return {
    ...state,
    phase: 'playing',
    landlordId,
    currentTurn: landlordId,
    biddingTurn: landlordId,
    players,
    multiplier: state.bidMultiplier,
    logs,
    lastBanner: {
      id: nextBannerId++,
      text: `${players[landlordId].name} · 地主`,
      tone: 'gold',
    },
  };
}

export function applyPlayAction(
  state: GameState,
  playerId: number,
  cards: Card[],
  reason?: string
): { state: GameState; error?: string } {
  if (state.phase !== 'playing' || state.currentTurn !== playerId) {
    return { state, error: '还没轮到该玩家出牌' };
  }

  const player = state.players[playerId];
  const prevPattern = state.lastPlay && state.lastPlay.playerId !== playerId ? state.lastPlay.pattern : null;

  const check = validatePlay(cards, prevPattern, state.ruleConfig, {
    playerHandSize: player.hand.length,
    playerBombsUsed: player.bombsUsed,
  });

  if (!check.valid || !check.pattern) {
    return { state, error: check.reason ?? '出牌不符合当前规则' };
  }

  const history = player.isHuman ? [...state.history.slice(-24), takeSnapshot(state)] : state.history;
  const players = clonePlayers(state.players);
  const isNewLead = !prevPattern;

  // 新一轮领出时，清掉其他两家上轮遗留的出牌与气泡；同轮跟牌时完整保留所有家的手牌供观察！
  if (isNewLead) {
    players.forEach((other) => {
      if (other.id !== playerId) {
        other.lastCards = [];
        other.lastAction = undefined;
      }
    });
  }

  const p = players[playerId];
  const playedIds = new Set(cards.map((c) => c.id));
  p.hand = p.hand.filter((c) => !playedIds.has(c.id));
  p.lastCards = check.pattern.cards.slice();
  p.lastAction = check.pattern.label;
  p.lastReason = reason;
  if (check.pattern.isBomb) {
    p.bombsUsed += 1;
  }

  const nextRound = isNewLead && state.playCount > 0 ? state.round + 1 : state.round;
  const firstBombRound =
    check.pattern.isBomb && state.firstBombRound === null ? nextRound : state.firstBombRound;
  const bombFactor = check.pattern.isBomb ? getBombMultiplierFactor(check.pattern.type) : 1;
  const nextMultiplier = bombFactor > 1
    ? clampMultiplier(state.multiplier * bombFactor, state.multiplierCap)
    : state.multiplier;

  const logs = state.logs.slice();
  logs.push(
    createLog({
      round: nextRound,
      kind: 'play',
      actorName: p.name,
      text: `${p.name} 打出 ${check.pattern.label}`,
      patternLabel: check.pattern.label,
      isBomb: check.pattern.isBomb,
      cards: check.pattern.cards.slice(),
      reason,
    })
  );
  const recordedActions: MatchAction[] = [
    ...state.recordedActions,
    { kind: 'play', playerId, cardIds: cards.map((c) => c.id), reason },
  ];

  let banner: GameState['lastBanner'] = null;
  if (check.pattern.type === 'tri_joker_bomb' || check.pattern.type === 'quad_joker_bomb') {
    banner = { id: nextBannerId++, text: check.pattern.label, tone: 'crimson' };
  } else if (check.pattern.type === 'five_bomb') {
    banner = { id: nextBannerId++, text: `五花炸 · ${check.pattern.cards[0].label}`, tone: 'gold' };
  } else if (check.pattern.type === 'dual_joker_bomb') {
    banner = { id: nextBannerId++, text: check.pattern.label, tone: 'crimson' };
  } else if (check.pattern.type === 'four_bomb') {
    banner = { id: nextBannerId++, text: check.pattern.label, tone: 'gold' };
  } else if (
    check.pattern.type === 'straight' ||
    check.pattern.type === 'pair_seq' ||
    check.pattern.type === 'airplane' ||
    check.pattern.type === 'airplane_single' ||
    check.pattern.type === 'airplane_pair'
  ) {
    banner = { id: nextBannerId++, text: check.pattern.label, tone: 'emerald' };
  }

  const interim: GameState = {
    ...state,
    players,
    lastPlay: { playerId, pattern: check.pattern },
    passCount: 0,
    round: nextRound,
    playCount: state.playCount + 1,
    firstBombRound,
    multiplier: nextMultiplier,
    logs,
    recordedActions,
    history,
    lastBanner: banner,
  };

  const winnerId = classicTeamStrategy.checkWinner(interim);
  if (winnerId !== null) {
    const winner = players[winnerId];
    const settlement = computeSettlement(
      players,
      logs,
      winnerId,
      interim.baseScore,
      interim.multiplier,
      interim.multiplierCap
    );
    const springTag =
      settlement.springType === 'spring'
        ? '（春天 ×2）'
        : settlement.springType === 'anti-spring'
        ? '（反春 ×2）'
        : '';
    const winText = winner.isLandlord
      ? `地主胜${springTag}`
      : `农民胜${springTag}`;
    return {
      state: {
        ...interim,
        phase: 'finished',
        winnerId,
        multiplier: settlement.finalMultiplier,
        springType: settlement.springType,
        lastScoreDeltas: settlement.deltas,
        logs: [...logs, createLog({ round: nextRound, kind: 'win', actorName: winner.name, text: `${winText} · 场分 ${interim.baseScore * settlement.finalMultiplier}` })],
        lastBanner: { id: nextBannerId++, text: winText, tone: winner.isLandlord ? 'gold' : 'emerald' },
      },
    };
  }

  const nextTurn = clockwiseTurnStrategy.getNextPlayer(interim, playerId);

  return {
    state: {
      ...interim,
      currentTurn: nextTurn,
    },
  };
}

export function applyPassAction(state: GameState, playerId: number, reason?: string): { state: GameState; error?: string } {
  if (state.phase !== 'playing' || state.currentTurn !== playerId) {
    return { state, error: '还没轮到该玩家操作' };
  }
  if (!state.lastPlay || state.lastPlay.playerId === playerId) {
    return { state, error: '你是本轮领出方，不能不出' };
  }

  const player = state.players[playerId];
  const history = player.isHuman ? [...state.history.slice(-24), takeSnapshot(state)] : state.history;
  const players = clonePlayers(state.players);
  players[playerId].lastCards = [];
  players[playerId].lastAction = '不出';
  players[playerId].lastReason = reason;

  const logs = state.logs.slice();
  logs.push(
    createLog({
      round: state.round,
      kind: 'pass',
      actorName: players[playerId].name,
      text: `${players[playerId].name}：不出`,
      reason,
    })
  );

  const nextPassCount = state.passCount + 1;
  const nextTurn = clockwiseTurnStrategy.getNextPlayer(state, playerId);
  const resetLead = nextPassCount >= state.playerCount - 1;
  const recordedActions: MatchAction[] = [...state.recordedActions, { kind: 'pass', playerId, reason }];

  return {
    state: {
      ...state,
      players,
      passCount: resetLead ? 0 : nextPassCount,
      lastPlay: resetLead ? null : state.lastPlay,
      currentTurn: nextTurn,
      logs,
      recordedActions,
      history,
    },
  };
}

/** 局中热切换横向规则：立即生效并留痕到日志与 ruleChanges */
export function updateRulesLive(state: GameState, nextRules: RuleConfig): GameState {
  const diffs = diffRulesSummary(state.ruleConfig, nextRules);
  if (diffs.length === 0) return state;

  const summary = diffs.join(' · ');
  const isInGame = state.phase === 'playing' || state.phase === 'bidding';
  const nextLogs = isInGame
    ? [
        ...state.logs,
        createLog({
          round: state.round,
          kind: 'rule',
          text: `规则热切换：${summary}`,
        }),
      ]
    : state.logs;

  return {
    ...state,
    ruleConfig: { ...nextRules },
    logs: nextLogs,
    recordedActions: isInGame
      ? [...state.recordedActions, { kind: 'rule', rules: { ...nextRules } }]
      : state.recordedActions,
    ruleChanges: isInGame
      ? [...state.ruleChanges, { id: nextRuleChangeId++, round: state.round, summary, timestamp: Date.now() }]
      : state.ruleChanges,
    lastBanner: isInGame
      ? { id: nextBannerId++, text: '规则已热切换，下一手生效', tone: 'slate' }
      : state.lastBanner,
  };
}

/** 从当前 GameState 打包生成轻量 MatchRecord（每局约 3~5KB） */
export function buildMatchRecord(state: GameState): MatchRecord {
  const patternCounts: Record<string, number> = {};
  state.logs.forEach((l) => {
    if (l.kind === 'play' && l.patternLabel) {
      // 归类大牌型名称（如“三带对 · 7” → “三带对”）
      const base = l.patternLabel.split(' · ')[0].split(' ')[0];
      patternCounts[base] = (patternCounts[base] ?? 0) + 1;
    }
  });

  return {
    id: `m-${Date.now()}-${state.dealSeed}`,
    playedAt: new Date().toISOString(),
    presetId: state.activePresetId,
    presetName: state.activePresetName || '未命名搭配',
    deckConfig: {
      ...state.deckConfig,
      extraFaceNames: [...state.deckConfig.extraFaceNames],
      jokerOrder: [...state.deckConfig.jokerOrder],
    },
    initialRuleConfig: { ...state.initialRuleConfig },
    dealSeed: state.dealSeed,
    actions: state.recordedActions.slice(),
    summary: {
      totalRounds: state.round,
      totalPlays: state.playCount,
      firstBombRound: state.firstBombRound,
      winnerId: state.winnerId,
      winnerIsLandlord: state.winnerId !== null ? Boolean(state.players[state.winnerId]?.isLandlord) : false,
      deckTotal: state.allCards.length,
      ruleChangeCount: state.ruleChanges.length,
      patternCounts,
      baseScore: state.baseScore,
      multiplier: state.multiplier,
      isSpring: state.springType,
      scoreDeltas: state.lastScoreDeltas ? state.lastScoreDeltas.slice() : undefined,
    },
  };
}

/** 根据 MatchRecord 精确重建第 step 步的牌桌 GameState（0 = 初始发牌后） */
export function reconstructReplayState(record: MatchRecord, step: number): GameState {
  let st = dealNewGame(
    record.deckConfig,
    record.initialRuleConfig,
    record.dealSeed,
    true,
    false,
    { id: record.presetId, name: record.presetName }
  );

  const clamped = Math.max(0, Math.min(step, record.actions.length));
  for (let i = 0; i < clamped; i++) {
    const act = record.actions[i];
    if (act.kind === 'bid') {
      st = applyBidAction(st, act.playerId, act.accept);
    } else if (act.kind === 'play') {
      const idSet = new Set(act.cardIds);
      const cards = st.players[act.playerId].hand.filter((c) => idSet.has(c.id));
      const res = applyPlayAction(st, act.playerId, cards, act.reason);
      if (!res.error) st = res.state;
    } else if (act.kind === 'pass') {
      st = applyPassAction(st, act.playerId, act.reason).state;
    } else if (act.kind === 'rule') {
      st = updateRulesLive(st, act.rules);
    }
  }
  return st;
}

export function undoLastHumanTurn(state: GameState): GameState {
  if (state.history.length === 0) return state;
  const snap = state.history[state.history.length - 1];
  return {
    ...state,
    ...snap,
    history: state.history.slice(0, -1),
    lastBanner: { id: nextBannerId++, text: '已回退到上一手', tone: 'slate' },
  };
}

/** 判断某一组手牌在无上家限制时是否合法（辅助 UI 预览标签） */
export function previewPatternLabel(selected: Card[], rules: RuleConfig, prev: GameState['lastPlay'], playerId: number, handSize: number, bombsUsed: number) {
  const prevPattern = prev && prev.playerId !== playerId ? prev.pattern : null;
  if (selected.length === 0) return null;
  const res = validatePlay(selected, prevPattern, rules, {
    playerHandSize: handSize,
    playerBombsUsed: bombsUsed,
  });
  if (res.valid && res.pattern) {
    return { valid: true, label: res.pattern.label, isBomb: res.pattern.isBomb };
  }
  const anyPat = analyzePatterns(selected, rules)[0];
  return {
    valid: false,
    label: anyPat ? `${anyPat.label} · ${res.reason}` : res.reason ?? '非法牌型',
    isBomb: false,
  };
}
