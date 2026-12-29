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
  WinStreakConfig,
  WinStreakMultiplierOption,
} from './types';

let nextLogId = 1;
let nextBannerId = 1;
let nextRuleChangeId = 1;

export const DEFAULT_BASE_SCORE = 10;
export const DEFAULT_MULTIPLIER_CAP = 128;

export const DEFAULT_WIN_STREAK_CONFIG: WinStreakConfig = {
  enabled: true,
  tier1Threshold: 3,
  tier1Multiplier: 2,
  tier2Threshold: 5,
  tier2Multiplier: 2,
};

const VALID_STREAK_MULTS = new Set<WinStreakMultiplierOption>([1.5, 2, 3]);

export function normalizeWinStreakConfig(raw?: Partial<WinStreakConfig>): WinStreakConfig {
  const t1Raw = Number(raw?.tier1Threshold);
  const tier1Threshold: WinStreakConfig['tier1Threshold'] =
    t1Raw === 2 || t1Raw === 3 || t1Raw === 4 ? t1Raw : DEFAULT_WIN_STREAK_CONFIG.tier1Threshold;
  const t1MultRaw = Number(raw?.tier1Multiplier) as WinStreakMultiplierOption;
  const tier1Multiplier: WinStreakMultiplierOption = VALID_STREAK_MULTS.has(t1MultRaw)
    ? t1MultRaw
    : DEFAULT_WIN_STREAK_CONFIG.tier1Multiplier;

  const t2Raw = Math.round(Number(raw?.tier2Threshold));
  const minT2 = tier1Threshold + 1;
  const clampedT2 = Number.isFinite(t2Raw)
    ? Math.max(minT2, Math.min(7, t2Raw))
    : Math.max(minT2, DEFAULT_WIN_STREAK_CONFIG.tier2Threshold);
  const tier2Threshold = clampedT2 as WinStreakConfig['tier2Threshold'];

  const t2MultRaw = Number(raw?.tier2Multiplier) as WinStreakMultiplierOption;
  const tier2Multiplier: WinStreakMultiplierOption = VALID_STREAK_MULTS.has(t2MultRaw)
    ? t2MultRaw
    : DEFAULT_WIN_STREAK_CONFIG.tier2Multiplier;

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : DEFAULT_WIN_STREAK_CONFIG.enabled,
    tier1Threshold,
    tier1Multiplier,
    tier2Threshold,
    tier2Multiplier,
  };
}

/** 计算开局前已累计连胜数对应的生效倍率（先达成，后一局赢球生效；二档封顶） */
export function getWinStreakMultiplier(streakBeforeRound: number, raw?: Partial<WinStreakConfig>): number {
  const cfg = normalizeWinStreakConfig(raw);
  if (!cfg.enabled) return 1;
  if (streakBeforeRound >= cfg.tier2Threshold) {
    return Number((cfg.tier1Multiplier * cfg.tier2Multiplier).toFixed(2));
  }
  if (streakBeforeRound >= cfg.tier1Threshold) {
    return cfg.tier1Multiplier;
  }
  return 1;
}

/**
 * 个人独立奖池连胜结算：
 * - 输家只扣本局原场分（零负担）
 * - 赢家按开局前已达成的连胜倍率各自独立加分，并纳入本局 multiplierCap 截断
 * - 赢球后连胜 +1，输球立即清零
 */
export function applyWinStreakToDeltas(
  baseDeltas: number[],
  baseScore: number,
  roundMultiplier: number,
  multiplierCap: number,
  streaksBefore: [number, number, number],
  rawCfg?: Partial<WinStreakConfig>
): {
  deltas: [number, number, number];
  streakBonuses: [number, number, number];
  streakMultipliers: [number, number, number];
  nextStreaks: [number, number, number];
} {
  const cfg = normalizeWinStreakConfig(rawCfg);
  const unitStake = baseScore * roundMultiplier;
  const deltas: [number, number, number] = [0, 0, 0];
  const streakBonuses: [number, number, number] = [0, 0, 0];
  const streakMultipliers: [number, number, number] = [1, 1, 1];
  const nextStreaks: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < 3; i++) {
    const baseDelta = baseDeltas[i] ?? 0;
    const prevStreak = streaksBefore[i] ?? 0;
    if (baseDelta <= 0) {
      deltas[i] = baseDelta;
      nextStreaks[i] = 0;
      continue;
    }

    const mult = getWinStreakMultiplier(prevStreak, cfg);
    streakMultipliers[i] = mult;
    if (mult > 1 && unitStake > 0) {
      const seatFactor = Math.abs(baseDelta) / unitStake;
      const effectiveMult = clampMultiplier(roundMultiplier * mult, multiplierCap);
      const totalGain = Math.round(baseScore * effectiveMult * seatFactor);
      const bonus = Math.max(0, totalGain - baseDelta);
      streakBonuses[i] = bonus;
      deltas[i] = baseDelta + bonus;
    } else {
      deltas[i] = baseDelta;
    }
    nextStreaks[i] = prevStreak + 1;
  }

  return { deltas, streakBonuses, streakMultipliers, nextStreaks };
}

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
  const landlordPlays = playLogs.filter((l) =>
    l.actorId !== undefined ? l.actorId === landlord.id : l.actorName === landlord.name
  ).length;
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
    redealCount: state.redealCount,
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
      { id: 1, name: '下家 · 陆羽', isHuman: false, hand: [], isLandlord: false, bombsUsed: 0, lastCards: [] },
      { id: 2, name: '上家 · 沈括', isHuman: false, hand: [], isLandlord: false, bombsUsed: 0, lastCards: [] },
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
    redealCount: 0,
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
    { id: 1, name: '下家 · 陆羽', isHuman: false, hand: hands[1], isLandlord: false, bombsUsed: 0, lastCards: [] },
    { id: 2, name: '上家 · 沈括', isHuman: false, hand: hands[2], isLandlord: false, bombsUsed: 0, lastCards: [] },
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
    redealCount: 0,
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

export function applyBidAction(
  state: GameState,
  playerId: number,
  accept: boolean,
  opts?: { withDealingAnim?: boolean }
): GameState {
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
    logs.push(createLog({ round: 1, kind: 'bid', actorId: playerId, actorName: actor.name, text: `${actor.name}：${actor.lastAction}` }));

    if (accept) {
      biddingCaller = playerId;
      if (!state.ruleConfig.allowGrabLandlord) {
        return assignLandlord({ ...state, players, logs, recordedActions, biddingCaller, bidMultiplier }, playerId);
      }
      // 只有尚未「不叫」的玩家可以参与抢地主；若其余两家均已不叫，叫地主者直接当选
      const firstGrabberIdx = (() => {
        for (let step = 1; step < state.playerCount; step++) {
          const idx = (playerId + step) % state.playerCount;
          if (players[idx].bidChoice !== 'pass') return idx;
        }
        return null;
      })();
      if (firstGrabberIdx === null) {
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
        biddingTurn: firstGrabberIdx,
        currentTurn: firstGrabberIdx,
      };
    }

    bidResponses += 1;
    if (bidResponses >= state.playerCount) {
      // 连续无人叫地主：第 1、2 次重新洗牌；第 2 次重洗时明确提示；第 3 轮仍无人叫则随机指定地主
      const currentRedeals = state.redealCount ?? 0;
      if (currentRedeals < 2) {
        const nextRedealCount = currentRedeals + 1;
        const redealSeed = (state.dealSeed + 10007 * nextRedealCount) % 1_000_000;
        const summary = summarizeDeck(state.deckConfig, state.playerCount);
        const shuffled = shuffleCards(state.allCards, redealSeed);
        const h = summary.activeDeal.handPerPlayer;
        const nextPlayers = players.map((p, idx) => ({
          ...p,
          hand: sortCardsByRank(shuffled.slice(idx * h, (idx + 1) * h)),
          isLandlord: false,
          lastAction: undefined,
          lastCards: [],
          bidChoice: undefined,
          lastReason: undefined,
        }));
        const nextBottom = shuffled.slice(
          h * state.playerCount,
          h * state.playerCount + summary.activeDeal.bottomCards
        );
        const firstBidder = redealSeed % state.playerCount;
        const isFinalRedeal = nextRedealCount >= 2;
        const bannerText = isFinalRedeal
          ? '无人叫地主，已重洗牌 · 本轮若仍无地主则随机指定地主'
          : '无人叫地主，已重新洗牌（第 2 轮）';
        logs.push(createLog({ round: 1, kind: 'system', text: bannerText }));
        return {
          ...state,
          phase: opts?.withDealingAnim ? 'dealing' : 'bidding',
          players: nextPlayers,
          bottomCards: nextBottom,
          landlordId: null,
          lastPlay: null,
          passCount: 0,
          biddingTurn: firstBidder,
          currentTurn: firstBidder,
          biddingCaller: null,
          biddingStep: 'call',
          bidResponses: 0,
          bidMultiplier: 1,
          redealCount: nextRedealCount,
          multiplier: 1,
          logs,
          recordedActions,
          lastBanner: {
            id: nextBannerId++,
            text: bannerText,
            tone: isFinalRedeal ? 'crimson' : 'gold',
          },
        };
      }

      // 连续三轮均无人叫地主：基于初始种子确定性随机指定地主（回放与联机可完全复现）
      const randomLandlord = (state.dealSeed + 37) % state.playerCount;
      const shortName = players[randomLandlord].name.replace(/^.*?·\s*/, '');
      const text = `本轮仍无地主，已随机指定 ${shortName} 为地主`;
      logs.push(createLog({ round: 1, kind: 'system', text }));
      return assignLandlord(
        {
          ...state,
          players,
          logs,
          recordedActions,
          bidMultiplier: 1,
          lastBanner: { id: nextBannerId++, text, tone: 'gold' },
        },
        randomLandlord
      );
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

  // grab 阶段（标准斗地主：不叫者不可抢；有人抢后，原叫地主者拥有最终反抢机会）
  const originalCaller = players.find((p) => p.bidChoice === 'call')?.id ?? null;
  const isFinalCounterGrab = originalCaller !== null && playerId === originalCaller;

  actor.bidChoice = accept ? 'grab' : 'nograb';
  actor.lastAction = accept ? '抢地主' : '不抢';
  logs.push(createLog({ round: 1, kind: 'bid', actorId: playerId, actorName: actor.name, text: `${actor.name}：${actor.lastAction}` }));

  if (accept) {
    biddingCaller = playerId;
    bidMultiplier = Math.min(8, bidMultiplier * 2);
  }
  bidResponses += 1;

  // 若是原叫地主者的最终反抢回合，当场拍板定地主
  if (isFinalCounterGrab) {
    const landlord = biddingCaller ?? playerId;
    return assignLandlord({ ...state, players, logs, recordedActions, biddingCaller: landlord, bidMultiplier }, landlord);
  }

  // 继续寻找下一位尚未表态（既未不叫、也未叫/抢/不抢）的顺时针玩家
  let nextEligible: number | null = null;
  for (let step = 1; step < state.playerCount; step++) {
    const idx = (playerId + step) % state.playerCount;
    if (players[idx].bidChoice === undefined) {
      nextEligible = idx;
      break;
    }
  }
  if (nextEligible !== null) {
    return {
      ...state,
      players,
      logs,
      recordedActions,
      biddingCaller,
      bidResponses,
      bidMultiplier,
      multiplier: bidMultiplier,
      biddingTurn: nextEligible,
      currentTurn: nextEligible,
    };
  }

  // 所有有资格的其他玩家已表态：若无人抢过地主，原叫地主者直接当选；否则轮回原叫地主者最终反抢
  if (originalCaller !== null && biddingCaller !== originalCaller) {
    return {
      ...state,
      players,
      logs,
      recordedActions,
      biddingCaller,
      bidResponses,
      bidMultiplier,
      multiplier: bidMultiplier,
      biddingTurn: originalCaller,
      currentTurn: originalCaller,
    };
  }

  const landlord = biddingCaller ?? originalCaller ?? playerId;
  return assignLandlord({ ...state, players, logs, recordedActions, biddingCaller: landlord, bidMultiplier }, landlord);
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
      actorId: playerId,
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
        logs: [...logs, createLog({ round: nextRound, kind: 'win', actorId: playerId, actorName: winner.name, text: `${winText} · 场分 ${interim.baseScore * settlement.finalMultiplier}` })],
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
      actorId: playerId,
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
export function buildMatchRecord(
  state: GameState,
  options?: { paused?: boolean; rematchOfId?: string; rematchOfLabel?: string }
): MatchRecord {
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
      status: options?.paused ? 'paused' : state.phase === 'finished' ? 'finished' : 'paused',
    },
    ...(options?.rematchOfId ? { rematchOfId: options.rematchOfId } : {}),
    ...(options?.rematchOfLabel ? { rematchOfLabel: options.rematchOfLabel } : {}),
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

export type BombTier = 'standard' | 'super';

/** 区分普通炸弹（四炸/双王炸）与超级炸弹（五炸/三王炸/四王炸） */
export function getBombTier(patternType: string): BombTier | null {
  switch (patternType) {
    case 'four_bomb':
    case 'dual_joker_bomb':
      return 'standard';
    case 'five_bomb':
    case 'tri_joker_bomb':
    case 'quad_joker_bomb':
      return 'super';
    default:
      return null;
  }
}

/**
 * 扫描手牌中「真正成型」的完整炸弹（严格遵循当前规则开关），
 * 返回 cardId -> 最高炸弹等级（'standard' | 'super'）。
 */
export function detectHandBombTiers(hand: Card[], rules: RuleConfig): Map<string, BombTier> {
  const result = new Map<string, BombTier>();
  const upgrade = (cardId: string, tier: BombTier) => {
    const prev = result.get(cardId);
    if (tier === 'super' || !prev) result.set(cardId, tier);
  };

  // 1. 普通点数炸弹（四炸 / 五炸）
  const byOrder = new Map<number, Card[]>();
  const jokers: Card[] = [];
  for (const c of hand) {
    if (c.isJoker) {
      jokers.push(c);
    } else {
      const list = byOrder.get(c.order);
      if (list) list.push(c);
      else byOrder.set(c.order, [c]);
    }
  }
  byOrder.forEach((group) => {
    if (group.length >= 5 && rules.fiveCardBombEnabled) {
      group.forEach((c) => upgrade(c.id, 'super'));
    } else if (group.length === 4 && rules.fourAsBomb) {
      group.forEach((c) => upgrade(c.id, 'standard'));
    }
  });

  // 2. 王炸（严格按四王 / 三王 / 双王规则判定）
  const distinctKinds = new Set(jokers.map((c) => c.jokerKind).filter(Boolean));
  const hasQuad =
    (rules.quadJokerRule === 'any-four' && jokers.length >= 4) ||
    (rules.quadJokerRule === 'all-distinct' && distinctKinds.size >= 4);
  if (hasQuad) {
    jokers.forEach((c) => upgrade(c.id, 'super'));
    return result;
  }

  if (rules.triJokerRule === 'all-distinct-only' && distinctKinds.size >= 3) {
    jokers.forEach((c) => upgrade(c.id, 'super'));
    return result;
  }

  if (rules.dualJokerRule === 'classic-only') {
    const smalls = jokers.filter((c) => c.jokerKind === 'small');
    const bigs = jokers.filter((c) => c.jokerKind === 'big');
    if (smalls.length > 0 && bigs.length > 0) {
      smalls.forEach((c) => upgrade(c.id, 'standard'));
      bigs.forEach((c) => upgrade(c.id, 'standard'));
    }
  } else if (rules.dualJokerRule === 'any-distinct-pair' && distinctKinds.size >= 2) {
    jokers.forEach((c) => upgrade(c.id, 'standard'));
  }

  return result;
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
    return {
      valid: true,
      label: res.pattern.label,
      isBomb: res.pattern.isBomb,
      bombTier: res.pattern.isBomb ? getBombTier(res.pattern.type) : null,
    };
  }
  const anyPat = analyzePatterns(selected, rules)[0];
  return {
    valid: false,
    label: anyPat ? `${anyPat.label} · ${res.reason}` : res.reason ?? '非法牌型',
    isBomb: Boolean(anyPat?.isBomb),
    bombTier: anyPat?.isBomb ? getBombTier(anyPat.type) : null,
  };
}
