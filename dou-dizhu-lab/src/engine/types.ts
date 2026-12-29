export type SuitId = 'spade' | 'heart' | 'club' | 'diamond' | 'treble' | 'joker';

export type GameZoneMode = 'free' | 'series';
export type SeriesLength = 6 | 12 | 18 | 24;
export type TurnTimerSeconds = 0 | 15 | 20 | 30 | 45;
export type MultiplierCap = 32 | 64 | 128 | 256 | 0; // 0 = 无封顶
export type AiLevel = 'advanced' | 'master';
export type WinStreakMultiplierOption = 1.5 | 2 | 3;

export interface WinStreakConfig {
  enabled: boolean;
  /** 一档达标连胜数（达成后下一局赢球生效） */
  tier1Threshold: 2 | 3 | 4;
  /** 一档连胜倍率 */
  tier1Multiplier: WinStreakMultiplierOption;
  /** 二档达标连胜数（必须大于一档） */
  tier2Threshold: 3 | 4 | 5 | 6 | 7;
  /** 二档再乘倍率（总倍率 = tier1 × tier2，之后封顶） */
  tier2Multiplier: WinStreakMultiplierOption;
}

export interface MatchSettings {
  mode: GameZoneMode;
  seriesLength: SeriesLength;
  turnTimerSeconds: TurnTimerSeconds;
  baseScore: 1 | 5 | 10 | 20 | 50;
  multiplierCap: MultiplierCap;
  aiLevel: AiLevel;
  winStreak?: WinStreakConfig;
}

export type JokerKind = 'small' | 'big' | 'color';

export type ThemeId =
  | 'emerald'
  | 'indigo'
  | 'plum'
  | 'amber'
  | 'cinnabar';

export type ExtraFacePosition = 'before-J' | 'between-K-A' | 'between-A-2' | 'above-2';

export type TripleMode =
  | 'free-or-single-or-pair' // 经典：可纯出 / 三带一 / 三带对
  | 'free-or-pair'           // 阶段1推荐：禁三带一，可纯出或带对
  | 'pair-only';             // 最严：三张必须带对子

export type FourAttachMode =
  | 'none'                          // 禁止四带牌
  | 'two-singles-or-two-pairs'      // 4+2单 或 4+2对
  | 'two-singles-or-one-pair'       // 4+2单 或 4+1对（凑6张）
  | 'two-pairs-only'                // 严格：只能 4+2对
  | 'one-or-two-singles-or-two-pairs'; // 宽松：4+1单 / 4+2单 / 4+2对

export type BombOrderPreset =
  | 'tri-joker>five>dual-joker>four'
  | 'five>tri-joker>dual-joker>four'
  | 'five>four>tri-joker>dual-joker'
  | 'dual-joker>four';

export type DualJokerRule = 'classic-only' | 'any-distinct-pair';
export type TriJokerRule = 'all-distinct-only' | 'off';
export type QuadJokerRule = 'off' | 'all-distinct' | 'any-four';

/** 纵向轴：牌库加料组块（开局前配置，开局后锁定） */
export interface DeckConfig {
  suitCount: 4 | 5;
  extraFaceCards: 0 | 1 | 2;
  extraFaceNames: [string, string]; // 缩写，如 ['R', 'S']
  extraFacePosition: ExtraFacePosition;
  smallJokerCount: number; // 0..4
  bigJokerCount: number;   // 0..4
  colorJokerCount: number; // 0..3
  jokerOrder: [JokerKind, JokerKind, JokerKind]; // 从小到大顺序，如 ['small', 'big', 'color']
  bottomCardCount: number | 'auto';
}

/** 横向轴：临时出牌规则限制（开局前可配，且支持对局中热切换） */
export interface RuleConfig {
  minStraightLen: 5 | 6 | 7 | 8;
  minPairSeqLen: 3 | 4 | 5;
  minTripleSeqLen: 2 | 3;

  tripleMode: TripleMode;

  fourAsBomb: boolean;
  fourAttachMode: FourAttachMode;
  fourAttachAllowJokers: boolean;

  fiveCardBombEnabled: boolean;
  bombOrder: BombOrderPreset;
  dualJokerRule: DualJokerRule;
  triJokerRule: TriJokerRule;
  quadJokerRule: QuadJokerRule;

  // 流程选项
  allowGrabLandlord: boolean;       // 开启抢地主（false = 叫分或直接叫地主）
}

export interface RankDef {
  id: string;
  label: string;
  subLabel?: string;
  order: number;        // 比较大小的整数序号，越大越大
  canStraight: boolean; // 能否进入顺子/连对/飞机序列
  isExtraFace?: boolean;
  isJoker?: boolean;
  jokerKind?: JokerKind;
}

export interface Card {
  id: string;
  suit: SuitId;
  rankId: string;
  label: string;
  subLabel?: string;
  order: number;
  canStraight: boolean;
  isExtraFace?: boolean;
  isJoker?: boolean;
  jokerKind?: JokerKind;
}

export type PatternType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple_single'
  | 'triple_pair'
  | 'straight'
  | 'pair_seq'
  | 'airplane'
  | 'airplane_single'
  | 'airplane_pair'
  | 'four_attach'
  | 'four_bomb'
  | 'five_bomb'
  | 'dual_joker_bomb'
  | 'tri_joker_bomb'
  | 'quad_joker_bomb';

export interface HandPattern {
  type: PatternType;
  label: string;
  cards: Card[];
  mainOrder: number;   // 主牌型比较值（炸弹为点数或王等级权重）
  seqLength?: number;  // 顺子/连对/飞机连数
  totalCards: number;
  isBomb: boolean;
  bombPower?: number;  // 根据当前规则动态计算；越大越强
  note?: string;
}

export interface PlayValidationResult {
  valid: boolean;
  pattern?: HandPattern;
  candidates: HandPattern[];
  reason?: string;
}

export type GamePhase = 'setup' | 'dealing' | 'bidding' | 'playing' | 'finished';

export interface PlayerState {
  id: number;
  name: string;
  isHuman: boolean;
  hand: Card[];
  isLandlord: boolean;
  bombsUsed: number;
  lastAction?: string;
  lastCards: Card[];
  bidChoice?: 'call' | 'pass' | 'grab' | 'nograb';
  lastReason?: string; // 调试模式下 AI 出牌理由
}

export interface LogEntry {
  id: number;
  round: number;
  kind: 'play' | 'pass' | 'bid' | 'rule' | 'system' | 'win';
  actorId?: number;
  actorName?: string;
  text: string;
  patternLabel?: string;
  isBomb?: boolean;
  cards?: Card[];
  reason?: string;
  timestamp: number;
}

export interface RuleChangeRecord {
  id: number;
  round: number;
  summary: string;
  timestamp: number;
}

export type MatchAction =
  | { kind: 'bid'; playerId: number; accept: boolean }
  | { kind: 'play'; playerId: number; cardIds: string[]; reason?: string }
  | { kind: 'pass'; playerId: number; reason?: string }
  | { kind: 'rule'; rules: RuleConfig };

export interface MatchSummaryStats {
  totalRounds: number;
  totalPlays: number;
  firstBombRound: number | null;
  winnerId: number | null;
  winnerIsLandlord: boolean;
  deckTotal: number;
  ruleChangeCount: number;
  patternCounts: Record<string, number>;
  baseScore?: number;
  multiplier?: number;
  isSpring?: 'spring' | 'anti-spring' | null;
  scoreDeltas?: number[];
  status?: 'finished' | 'paused';
}

export interface MatchRecord {
  id: string;
  playedAt: string; // ISO 时间
  presetId: string | null;
  presetName: string; // 如 '经典原版'、自定义标签名、或 '未命名搭配'
  deckConfig: DeckConfig;
  initialRuleConfig: RuleConfig;
  dealSeed: number;
  actions: MatchAction[];
  summary: MatchSummaryStats;
  /** 若由历史对局「重打」衍生而来，记录原件 ID 与原件标签 */
  rematchOfId?: string;
  rematchOfLabel?: string;
}

export interface ScoreRoundRecord {
  id: string;
  playedAt: string;
  presetName: string;
  baseScore: number;
  multiplier: number;
  springType: 'spring' | 'anti-spring' | null;
  landlordWon: boolean;
  winnerId?: number;
  bombCounts?: number[];
  deltas: number[];
  streakBonuses?: number[];
  streakMultipliers?: number[];
  roundKey?: string;
  names: string[];
  totalsAfter: number[];
}

export interface TurnSnapshot {
  phase: GamePhase;
  currentTurn: number;
  landlordId: number | null;
  players: PlayerState[];
  bottomCards: Card[];
  lastPlay: { playerId: number; pattern: HandPattern } | null;
  passCount: number;
  round: number;
  playCount: number;
  firstBombRound: number | null;
  biddingTurn: number;
  biddingCaller: number | null;
  biddingStep: 'call' | 'grab';
  bidResponses: number;
  bidMultiplier: number;
  redealCount: number;
  multiplier: number;
  baseScore: number;
  multiplierCap: MultiplierCap;
  springType: 'spring' | 'anti-spring' | null;
  lastScoreDeltas: number[] | null;
  winnerId: number | null;
  logs: LogEntry[];
  recordedActions: MatchAction[];
}

export interface GameState extends TurnSnapshot {
  playerCount: number;
  deckConfig: DeckConfig;
  ruleConfig: RuleConfig;
  initialRuleConfig: RuleConfig;
  rankDefs: RankDef[];
  allCards: Card[];
  history: TurnSnapshot[];
  ruleChanges: RuleChangeRecord[];
  lastBanner: { id: number; text: string; tone: 'gold' | 'crimson' | 'emerald' | 'slate' } | null;
  dealSeed: number;
  activePresetId: string | null;
  activePresetName: string;
}

export interface DealOption {
  handPerPlayer: number;
  bottomCards: number;
  landlordTotal: number;
  isRecommended: boolean;
}

export interface DeckSummary {
  totalCards: number;
  normalCards: number;
  jokerCards: number;
  rankCount: number;
  maxStraightLen: number;
  maxSameRankCount: number;
  hasTriJokerPotential: boolean;
  hasQuadJokerPotential: boolean;
  dealOptions: DealOption[];
  activeDeal: DealOption;
}

export interface SimStats {
  id: number;
  label: string;
  runs: number;
  deckTotal: number;
  suitCount: number;
  extraFaceCards: number;
  avgRounds: number;
  avgPlays: number;
  avgFirstBombRound: number | null;
  landlordWinRate: number;
  farmerWinRate: number;
  fourBombAvg: number;
  fiveBombAvg: number;
  dualJokerBombAvg: number;
  triJokerBombAvg: number;
  quadJokerBombAvg: number;
  passRate: number;
  maxRounds: number;
  minRounds: number;
  durationMs: number;
}

/** 为阶段 2/3 预留的扩展策略接口 */
export interface TurnOrderStrategy {
  getNextPlayer(state: GameState, currentPlayerId: number): number;
}

export interface TeamStrategy {
  areTeammates(state: GameState, aId: number, bId: number): boolean;
  checkWinner(state: GameState): number | null;
}
