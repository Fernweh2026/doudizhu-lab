import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Eye,
  EyeOff,
  History,
  Home,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Music,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Tag,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { getSortedHints } from '../ai/aiPlayer';
import { analyzePatterns } from '../engine/analyzer';
import { sortCardsByRank } from '../engine/deck';
import {
  BombTier,
  detectHandBombTiers,
  getBombTier,
  getWinStreakMultiplier,
  normalizeWinStreakConfig,
  previewPatternLabel,
} from '../engine/gameEngine';
import { Card, GameState, MatchSettings, ScoreRoundRecord, ThemeId } from '../engine/types';
import { AvatarFrameId, AvatarPresetId, BombImpactFxId, BubbleSkinId, StreakBadgePos, StreakBadgeStyle, TableStyleId } from '../types/appearance';
import { MUSIC_STYLE_LABELS, MusicStyle, playCardDeal, playOutcomeSfx, playSelectTick } from '../utils/sound';
import { computeClassicDiffs } from '../utils/ruleDiffs';
import { CardFan, computeCardFanMetrics } from './CardFan';
import { DiscardMatrixView } from './DiscardMatrixView';
import { CardBack, PlayingCard } from './PlayingCard';
import { TableBackdrop } from './TableBackdrop';
import { BombThrowFx } from './BombThrowFx';
import { VictoryConfetti } from './VictoryConfetti';
import { AvatarFrameOverlay } from './AvatarFrame';
import { ActionBubble } from './ActionBubble';

export interface ReplayControlProps {
  presetName: string;
  step: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: 0.5 | 1 | 2;
  ruleChangeSteps: number[];
  onSeek: (step: number) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onRematch?: () => void;
  onExit: () => void;
}

export interface GameTableProps {
  state: GameState;
  theme: ThemeId;
  musicStyle: MusicStyle;
  activeTrackLabel?: string;
  muted: boolean;
  revealHands: boolean;
  bgImageUrl?: string | null;
  bgDim?: number;
  bgBlur?: number;
  tableStyle?: TableStyleId;
  tableMotion?: boolean;
  profileNickname?: string;
  avatarPresetId?: AvatarPresetId;
  avatarImageUrl?: string | null;
  avatarFrameId?: AvatarFrameId;
  bubbleSkinId?: BubbleSkinId;
  streakBadgeStyle?: StreakBadgeStyle;
  streakBadgeScale?: number;
  streakBadgePos?: StreakBadgePos;
  streakGlowOpacity?: number;
  bombDealHintEnabled?: boolean;
  bombSelectFireEnabled?: boolean;
  bombImpactFxId?: BombImpactFxId;
  victorySfxUrl?: string | null;
  defeatSfxUrl?: string | null;
  /** 是否允许透视明牌（仅回放与重打模式允许，平时单机与联机均禁止） */
  canReveal?: boolean;
  /** 是否允许悔牌（仅自由模式与重打模式允许） */
  canUndo?: boolean;
  /** 是否处于历史对局「重打」模式 */
  isRematch?: boolean;
  rematchLabel?: string;
  localSeat?: number;
  multiplayerRoomCode?: string | null;
  isMultiplayer?: boolean;
  isGuest?: boolean;
  isNativeApp?: boolean;
  paused?: boolean;
  onTogglePause?: () => void;
  matchSettings: MatchSettings;
  seriesRoundIndex: number;
  seriesComplete: boolean;
  sessionScores: number[];
  sessionWins: number[];
  sessionBombs: number[];
  sessionStreaks?: number[];
  scoreHistory: ScoreRoundRecord[];
  replayControl?: ReplayControlProps | null;
  onTrackerOpenRef?: React.MutableRefObject<((open: boolean) => boolean) | null>;
  onResetScores: () => void;
  onStartNewSeries: () => void;
  onReturnToHome: () => void;
  onAbortGame: () => void;
  onCycleTheme: () => void;
  onOpenAppearance: () => void;
  onCycleMusic: () => void;
  onToggleMute: () => void;
  onToggleReveal: () => void;
  onOpenDrawer: () => void;
  onOpenReplayList: () => void;
  onOpenMultiplayer: () => void;
  onOpenSetup: () => void;
  onRedeal: () => void;
  onUndo: () => void;
  onFinishDealing: () => void;
  onBid: (accept: boolean) => void;
  onPlay: (cards: Card[]) => void;
  onPass: () => void;
}

const THEME_NAMES: Record<ThemeId, string> = {
  emerald: '墨绿',
  indigo: '深青',
  plum: '紫影',
  amber: '清橙',
  cinnabar: '绛朱砂',
};

const REMATCH_BTN_STYLES: Record<ThemeId, React.CSSProperties> = {
  emerald: {
    background: 'linear-gradient(135deg, #52d1a0 0%, #2b9b73 100%)',
    borderColor: 'rgba(142, 240, 199, 0.72)',
    color: '#072219',
    boxShadow: '0 10px 28px rgba(43, 155, 115, 0.42), inset 0 1px 0 rgba(255,255,255,0.45)',
  },
  indigo: {
    background: 'linear-gradient(135deg, #7db4f8 0%, #3d74c8 100%)',
    borderColor: 'rgba(176, 210, 255, 0.76)',
    color: '#09182f',
    boxShadow: '0 10px 28px rgba(61, 116, 200, 0.44), inset 0 1px 0 rgba(255,255,255,0.45)',
  },
  amber: {
    background: 'linear-gradient(135deg, #ffe4a3 0%, #e5a13b 100%)',
    borderColor: 'rgba(255, 236, 184, 0.85)',
    color: '#2a1302',
    boxShadow: '0 10px 28px rgba(229, 161, 59, 0.44), inset 0 1px 0 rgba(255,255,255,0.45)',
  },
  plum: {
    background: 'linear-gradient(135deg, #ebd0dc 0%, #b9829d 100%)',
    borderColor: 'rgba(244, 216, 228, 0.78)',
    color: '#21101d',
    boxShadow: '0 10px 28px rgba(185, 130, 157, 0.4), inset 0 1px 0 rgba(255,255,255,0.45)',
  },
  cinnabar: {
    background: 'linear-gradient(135deg, #f0cf90 0%, #c48d43 100%)',
    borderColor: 'rgba(248, 220, 164, 0.78)',
    color: '#240b0e',
    boxShadow: '0 10px 28px rgba(196, 141, 67, 0.42), inset 0 1px 0 rgba(255,255,255,0.45)',
  },
};

const FARMER_WIN_BANNER_STYLES: Record<ThemeId, { background: string; borderColor: string }> = {
  emerald: {
    background: 'linear-gradient(135deg, rgba(28, 116, 86, 0.92), rgba(18, 76, 58, 0.92))',
    borderColor: '#8ef0c7',
  },
  indigo: {
    background: 'linear-gradient(135deg, rgba(42, 86, 156, 0.92), rgba(26, 54, 108, 0.92))',
    borderColor: '#a6c8ff',
  },
  amber: {
    background: 'linear-gradient(135deg, rgba(196, 108, 36, 0.92), rgba(134, 67, 20, 0.92))',
    borderColor: '#ffd98e',
  },
  plum: {
    background: 'linear-gradient(135deg, rgba(108, 62, 114, 0.92), rgba(70, 38, 76, 0.92))',
    borderColor: '#e4c2d4',
  },
  cinnabar: {
    background: 'linear-gradient(135deg, rgba(138, 46, 54, 0.92), rgba(88, 26, 32, 0.92))',
    borderColor: '#f0c988',
  },
};

function formatSignedScore(v: number): string {
  if (v > 0) return `+${v}`;
  return String(v);
}

export const GameTable: React.FC<GameTableProps> = ({
  state,
  theme,
  musicStyle,
  activeTrackLabel,
  muted,
  revealHands,
  bgImageUrl = null,
  bgDim = 0.35,
  bgBlur = 2,
  tableStyle = 'felt',
  tableMotion = true,
  profileNickname,
  avatarPresetId: _avatarPresetId = 'initial',
  avatarImageUrl = null,
  avatarFrameId = 'default',
  bubbleSkinId = 'classic',
  streakBadgeStyle = 'badge-and-glow',
  streakBadgeScale = 1,
  streakBadgePos: _streakBadgePos = 'bottom-outer',
  streakGlowOpacity = 0.55,
  bombDealHintEnabled = true,
  bombSelectFireEnabled = true,
  bombImpactFxId = 'firebomb',
  victorySfxUrl = null,
  defeatSfxUrl = null,
  canReveal = false,
  canUndo = false,
  isRematch = false,
  rematchLabel,
  localSeat = 0,
  multiplayerRoomCode = null,
  isMultiplayer = false,
  isGuest = false,
  isNativeApp = false,
  paused = false,
  onTogglePause,
  matchSettings,
  seriesRoundIndex,
  seriesComplete,
  sessionScores,
  sessionWins,
  sessionBombs,
  sessionStreaks = [0, 0, 0],
  scoreHistory,
  replayControl = null,
  onTrackerOpenRef,
  onResetScores,
  onStartNewSeries,
  onReturnToHome,
  onAbortGame,
  onOpenAppearance,
  onCycleMusic,
  onToggleMute,
  onToggleReveal,
  onOpenDrawer,
  onOpenReplayList,
  onOpenMultiplayer,
  onOpenSetup,
  onRedeal,
  onUndo,
  onFinishDealing,
  onBid,
  onPlay,
  onPass,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hintIndex, setHintIndex] = useState(0);
  const [bombFlash, setBombFlash] = useState<{ id: number; tone: 'gold' | 'crimson' } | null>(null);
  const [dealBombTiers, setDealBombTiers] = useState<Map<string, BombTier> | null>(null);
  const dealHintDealKeyRef = useRef<string | null>(null);
  const dealHintSeenRef = useRef<Set<string>>(new Set());
  const dealHintTimersRef = useRef<number[]>([]);
  // 定地主后的「底牌翻开 → 飞入地主手牌」两拍过渡动画状态
  const [bottomRevealPhase, setBottomRevealPhase] = useState<'idle' | 'flipping' | 'inserting' | 'done'>('idle');
  const bottomRevealKeyRef = useRef<string | null>(null);
  const [confettiKey, setConfettiKey] = useState<string | null>(null);
  const celebratedKeyRef = useRef<string | null>(null);
  const [toastBanner, setToastBanner] = useState<GameState['lastBanner']>(null);
  const [musicToast, setMusicToast] = useState<string | null>(null);
  const pendingMusicToastRef = useRef(false);
  const musicToastTimerRef = useRef<number | null>(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [scoreBoardOpen, setScoreBoardOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [podiumDismissed, setPodiumDismissed] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  // 结算三段节奏：0 = 展示最后一手 → 1 = 显示胜负横幅 → 2 = 展开比分变化与剩余牌面
  const [settleStage, setSettleStage] = useState<0 | 1 | 2>(0);
  const isSeriesMode = matchSettings.mode === 'series';

  useEffect(() => {
    if (!seriesComplete) setPodiumDismissed(false);
  }, [seriesComplete, state.dealSeed]);

  useEffect(() => {
    if (paused || replayControl || state.phase !== 'finished' || state.winnerId === null) {
      if (!paused) setSettleStage(state.phase === 'finished' ? 2 : 0);
      return;
    }
    setSettleStage(0);
    const t1 = window.setTimeout(() => setSettleStage(1), 1200);
    const t2 = window.setTimeout(() => setSettleStage(2), 2700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [paused, replayControl, state.phase, state.winnerId, state.dealSeed]);

  // 右侧「本场词条板」：收录蓝色（主体改动）与强调金（规则奇异改动）两种带色气泡
  const tableTermBadges = useMemo(
    () =>
      computeClassicDiffs(state.deckConfig, state.ruleConfig).filter(
        (d) => d.kind === 'deck' || d.kind === 'accent'
      ),
    [state.deckConfig, state.ruleConfig]
  );

  const trackerOpenRef = useRef(trackerOpen);
  trackerOpenRef.current = trackerOpen;
  const scoreBoardOpenRef = useRef(scoreBoardOpen);
  scoreBoardOpenRef.current = scoreBoardOpen;
  const menuOpenRef = useRef(menuOpen);
  menuOpenRef.current = menuOpen;
  const termsOpenRef = useRef(termsOpen);
  termsOpenRef.current = termsOpen;

  useEffect(() => {
    if (onTrackerOpenRef) {
      onTrackerOpenRef.current = (open: boolean) => {
        if (!open) {
          const wasOpen =
            trackerOpenRef.current ||
            scoreBoardOpenRef.current ||
            menuOpenRef.current ||
            termsOpenRef.current;
          setTrackerOpen(false);
          setScoreBoardOpen(false);
          setMenuOpen(false);
          setTermsOpen(false);
          return wasOpen;
        }
        setTrackerOpen(true);
        return true;
      };
    }
    return () => {
      if (onTrackerOpenRef) onTrackerOpenRef.current = null;
    };
  }, [onTrackerOpenRef]);

  // 平时单机与联机模式强制禁止查看他人手牌，仅回放与重打模式允许透视
  const effectiveReveal = canReveal ? revealHands : false;
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 760,
  }));
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const isCompact = viewport.h <= 540 || viewport.w <= 960;
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const humanSeat = localSeat;
  const rightSeat = (localSeat + 1) % 3;
  const leftSeat = (localSeat + 2) % 3;
  const human = state.players[humanSeat];
  const rightAi = state.players[rightSeat];
  const leftAi = state.players[leftSeat];

  // 定地主后底牌两拍动画：先逐张翻开展示，再沿弧线飞入地主手牌（杜绝一闪而过）
  useEffect(() => {
    if (replayControl || state.phase === 'setup' || state.phase === 'dealing' || state.phase === 'bidding') {
      bottomRevealKeyRef.current = null;
      setBottomRevealPhase(replayControl ? 'done' : 'idle');
      return;
    }
    if (state.landlordId === null || state.playCount > 0 || state.phase === 'finished') {
      setBottomRevealPhase('done');
      return;
    }
    const key = `${state.dealSeed}-${state.redealCount}-${state.landlordId}`;
    if (bottomRevealKeyRef.current === key) return;
    bottomRevealKeyRef.current = key;

    setBottomRevealPhase('flipping');
    const flipTimer = window.setTimeout(() => setBottomRevealPhase('inserting'), 1350);
    const doneTimer = window.setTimeout(() => setBottomRevealPhase('done'), 2150);
    return () => {
      window.clearTimeout(flipTimer);
      window.clearTimeout(doneTimer);
    };
  }, [replayControl, state.phase, state.landlordId, state.playCount, state.dealSeed, state.redealCount]);

  const isBottomAnimating = bottomRevealPhase === 'flipping' || bottomRevealPhase === 'inserting';

  // 默认始终按点数自动码牌；底牌尚未飞入自己手牌前暂缓显示，落位时自然弹入排序槽
  const sortedHumanHand = useMemo(() => {
    const base =
      isBottomAnimating && state.landlordId === humanSeat && state.bottomCards.length > 0
        ? human.hand.filter((c) => !state.bottomCards.some((bc) => bc.id === c.id))
        : human.hand;
    return sortCardsByRank(base);
  }, [human.hand, isBottomAnimating, state.landlordId, humanSeat, state.bottomCards]);
  const fanMetrics = useMemo(
    () => computeCardFanMetrics(viewport.w, viewport.h, sortedHumanHand.length),
    [viewport.w, viewport.h, sortedHumanHand.length]
  );

  // 计算手牌顶部距离屏幕底边的像素高度，手牌整体略微上抬更舒展
  const fanBottomOffset = isCompact ? 10 : 28;
  const handTopFromBottom = fanBottomOffset + fanMetrics.containerH;
  const tableStake = state.baseScore * state.multiplier;

  // 手牌变化或轮次重置时清理已打出的选中项
  useEffect(() => {
    const validIds = new Set(human.hand.map((c) => c.id));
    setSelectedIds((prev) => {
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
    setHintIndex(0);
  }, [human.hand, state.currentTurn]);

  // 流动发牌阶段：自动播完弧线派牌动画（含无人叫地主重洗发牌）
  useEffect(() => {
    if (state.phase !== 'dealing') return;
    let count = 0;
    const snd = window.setInterval(() => {
      count++;
      if (count <= 12) playCardDeal();
    }, 95);
    const timer = window.setTimeout(() => {
      onFinishDealing();
    }, 1580);
    return () => {
      window.clearInterval(snd);
      window.clearTimeout(timer);
    };
  }, [state.phase, state.dealSeed, state.redealCount, onFinishDealing]);

  // 牌型横幅 + 炸弹出手柔和光效反馈（不再重挂载牌桌，绝不触发底牌重翻）
  useEffect(() => {
    if (!state.lastBanner) return;
    if (state.phase === 'finished') {
      setToastBanner(null);
      return;
    }
    setToastBanner(state.lastBanner);
    let flashTimer: number | undefined;
    if (
      state.phase === 'playing' &&
      (state.lastBanner.tone === 'crimson' || state.lastBanner.tone === 'gold')
    ) {
      setBombFlash({ id: state.lastBanner.id, tone: state.lastBanner.tone });
      flashTimer = window.setTimeout(() => setBombFlash(null), 920);
    }
    return () => {
      if (flashTimer) window.clearTimeout(flashTimer);
    };
  }, [state.lastBanner?.id, state.phase]);

  // 自动清除常规牌型横幅；手动触发的「没有大过上家的牌，请点击『不出』」一直保留，直到点完不出/切换轮次后自动淡出
  useEffect(() => {
    if (!toastBanner) return;
    const isManualToast = toastBanner.id !== state.lastBanner?.id;
    if (isManualToast) return;
    const timer = window.setTimeout(() => setToastBanner(null), 1650);
    return () => window.clearTimeout(timer);
  }, [toastBanner?.id, state.lastBanner?.id]);

  // 手机横屏切换背景音乐时短暂弹出当前曲名提示
  useEffect(() => {
    if (!pendingMusicToastRef.current) return;
    pendingMusicToastRef.current = false;
    const label = activeTrackLabel ?? MUSIC_STYLE_LABELS[musicStyle];
    setMusicToast(label);
    if (musicToastTimerRef.current) window.clearTimeout(musicToastTimerRef.current);
    musicToastTimerRef.current = window.setTimeout(() => {
      setMusicToast(null);
      musicToastTimerRef.current = null;
    }, 1600);
  }, [activeTrackLabel, musicStyle]);

  useEffect(() => {
    return () => {
      if (musicToastTimerRef.current) window.clearTimeout(musicToastTimerRef.current);
    };
  }, []);

  // 轮次切换（点完「不出」或出牌后）或结算时淡出手动操作提示
  useEffect(() => {
    setToastBanner((prev) => (prev && prev.id !== state.lastBanner?.id ? null : prev));
  }, [state.currentTurn, state.lastPlay?.playerId, state.phase, state.lastBanner?.id]);

  const selectedCards = useMemo(
    () => sortedHumanHand.filter((c) => selectedIds.has(c.id)),
    [sortedHumanHand, selectedIds]
  );

  const preview = useMemo(() => {
    if (state.phase !== 'playing' || state.currentTurn !== humanSeat) return null;
    return previewPatternLabel(
      selectedCards,
      state.ruleConfig,
      state.lastPlay,
      humanSeat,
      human.hand.length,
      human.bombsUsed
    );
  }, [selectedCards, state, humanSeat, human.hand.length, human.bombsUsed]);

  // ① 入手自动勾勒：每组炸弹仅在首次成型时浮现 5 秒彩色流光描边，到期自动移除且不被后续重渲染取消定时器
  const clearAllDealHintTimers = () => {
    for (const id of dealHintTimersRef.current) window.clearTimeout(id);
    dealHintTimersRef.current = [];
  };

  useEffect(() => () => clearAllDealHintTimers(), []);

  useEffect(() => {
    const dealKey = `${state.dealSeed}-${state.redealCount}`;
    const isInactive =
      !bombDealHintEnabled ||
      replayControl ||
      state.phase === 'setup' ||
      state.phase === 'dealing' ||
      state.phase === 'finished';

    if (dealHintDealKeyRef.current !== dealKey || state.phase === 'setup' || state.phase === 'dealing') {
      dealHintDealKeyRef.current = dealKey;
      dealHintSeenRef.current.clear();
      clearAllDealHintTimers();
      setDealBombTiers(null);
    }

    if (isInactive) {
      clearAllDealHintTimers();
      setDealBombTiers(null);
      return;
    }

    // 地主底牌翻开/飞入动画期间先等待落手，落手完成后再开始 5 秒提示
    if (state.phase === 'playing' && state.landlordId === humanSeat && isBottomAnimating) {
      return;
    }

    const detected = detectHandBombTiers(human.hand, state.ruleConfig);
    if (detected.size === 0) return;

    const newEntries: Array<[string, BombTier]> = [];
    detected.forEach((tier, cardId) => {
      const sig = `${cardId}:${tier}`;
      if (!dealHintSeenRef.current.has(sig)) {
        dealHintSeenRef.current.add(sig);
        newEntries.push([cardId, tier]);
      }
    });
    if (newEntries.length === 0) return;

    setDealBombTiers((prev) => {
      const next = new Map(prev ?? []);
      for (const [cardId, tier] of newEntries) next.set(cardId, tier);
      return next;
    });

    const timerId = window.setTimeout(() => {
      dealHintTimersRef.current = dealHintTimersRef.current.filter((t) => t !== timerId);
      setDealBombTiers((prev) => {
        if (!prev || prev.size === 0) return null;
        let changed = false;
        const next = new Map(prev);
        for (const [cardId, tier] of newEntries) {
          if (next.get(cardId) === tier) {
            next.delete(cardId);
            changed = true;
          }
        }
        if (!changed) return prev;
        return next.size === 0 ? null : next;
      });
    }, 5000);
    dealHintTimersRef.current.push(timerId);
  }, [
    bombDealHintEnabled,
    replayControl,
    state.phase,
    state.dealSeed,
    state.redealCount,
    state.landlordId,
    isBottomAnimating,
    humanSeat,
    human.hand,
    state.ruleConfig,
  ]);

  // ② 提起来的手牌只要凑成真正的炸弹（并区分四炸/双王与五炸/三色王），随时描边带火
  const selectedBombTier: BombTier | null = useMemo(() => {
    if (!bombSelectFireEnabled || selectedCards.length < 2) return null;
    const pat = analyzePatterns(selectedCards, state.ruleConfig).find((p) => p.isBomb);
    if (pat) return getBombTier(pat.type);
    return null;
  }, [bombSelectFireEnabled, selectedCards, state.ruleConfig]);
  const selectedIsBomb = selectedBombTier !== null;

  const isMyBidTurn = state.phase === 'bidding' && state.biddingTurn === humanSeat;
  const isMyPlayTurn = state.phase === 'playing' && state.currentTurn === humanSeat;
  const canPass = isMyPlayTurn && state.lastPlay !== null && state.lastPlay.playerId !== humanSeat;
  const isFinished = state.phase === 'finished' && state.winnerId !== null;
  const showSettlementDetails = isFinished && settleStage >= 2;
  const showSeriesPodium = !replayControl && seriesComplete && settleStage >= 2 && !podiumDismissed;

  // 打牌 / 叫地主倒计时（地主首手出牌自动 +5 秒）
  const timerEnabled = matchSettings.turnTimerSeconds > 0 && !replayControl;
  const isLandlordOpening = isMyPlayTurn && state.playCount === 0 && human.isLandlord;
  const turnBudgetSeconds = timerEnabled
    ? matchSettings.turnTimerSeconds + (isLandlordOpening ? 5 : 0)
    : 0;

  useEffect(() => {
    if (paused || isBottomAnimating || !timerEnabled || (!isMyBidTurn && !isMyPlayTurn)) {
      if (!paused && !isBottomAnimating) setTimeLeft(null);
      return;
    }
    setTimeLeft((cur) => (cur !== null ? cur : turnBudgetSeconds));
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    paused,
    timerEnabled,
    isBottomAnimating,
    isMyBidTurn,
    isMyPlayTurn,
    turnBudgetSeconds,
    state.dealSeed,
    state.playCount,
    state.passCount,
    state.bidResponses,
  ]);

  // 切换回合时重置倒计时秒数（暂停恢复时保留剩余秒数）
  useEffect(() => {
    if (!timerEnabled || (!isMyBidTurn && !isMyPlayTurn)) {
      setTimeLeft(null);
      return;
    }
    setTimeLeft(turnBudgetSeconds);
  }, [
    timerEnabled,
    isBottomAnimating,
    isMyBidTurn,
    isMyPlayTurn,
    turnBudgetSeconds,
    state.dealSeed,
    state.playCount,
    state.passCount,
    state.bidResponses,
  ]);

  // 超时自动处理：叫地主→不叫/不抢；跟牌→不出；领出→自动出提示里最小一手合法牌
  useEffect(() => {
    if (paused || timeLeft !== 0 || !timerEnabled) return;
    if (isMyBidTurn) {
      onBid(false);
      return;
    }
    if (isMyPlayTurn) {
      if (canPass) {
        setSelectedIds(new Set());
        onPass();
      } else {
        const hints = getSortedHints(state, humanSeat);
        if (hints.length > 0) {
          setSelectedIds(new Set());
          onPlay(hints[0].cards);
        }
      }
    }
  }, [paused, timeLeft, timerEnabled, isMyBidTurn, isMyPlayTurn, canPass, state, humanSeat, onBid, onPass, onPlay]);

  const renderTimerClock = () => {
    if (!timerEnabled || timeLeft === null || (!isMyBidTurn && !isMyPlayTurn)) return null;
    const urgent = timeLeft <= 5;
    const warn = timeLeft <= 8 && !urgent;
    return (
      <motion.div
        animate={urgent ? { scale: [1, 1.1, 1] } : { scale: 1 }}
        transition={urgent ? { repeat: Infinity, duration: 0.7 } : undefined}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: isCompact ? '3px 8px' : '9px 16px',
          borderRadius: 999,
          fontFamily: 'var(--font-mono)',
          fontSize: isCompact ? 11.5 : 16.5,
          fontWeight: 800,
          background: urgent
            ? 'rgba(185, 45, 53, 0.92)'
            : warn
            ? 'rgba(196, 128, 32, 0.92)'
            : 'rgba(24, 38, 36, 0.88)',
          border: `1.5px solid ${urgent ? '#ffb3b3' : warn ? '#ffe09c' : 'var(--accent-border)'}`,
          color: '#fff',
          boxShadow: urgent ? '0 0 16px rgba(201,74,74,0.65)' : '0 4px 12px rgba(0,0,0,0.35)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
        title={isLandlordOpening ? `地主首手 +5s（共 ${turnBudgetSeconds}s）` : `剩余思考时间`}
      >
        <Clock size={isCompact ? 12 : 16} />
        <span>{timeLeft}s</span>
      </motion.div>
    );
  };

  // 当前轮到自己跟牌时，预先判断是否存在大过上家的牌
  const canBeatLastPlay = useMemo(() => {
    if (!isMyPlayTurn || !canPass) return true;
    return getSortedHints(state, humanSeat).length > 0;
  }, [isMyPlayTurn, canPass, state, humanSeat]);

  const handleHint = () => {
    const hints = getSortedHints(state, humanSeat);
    if (hints.length === 0) {
      // 没有大过对方的牌时：绝不自动触发不出，仅清空选中并温和提示用户亲手点「不出」
      setSelectedIds(new Set());
      setToastBanner({
        id: Date.now(),
        text: '没有大过上家的牌，请点击「不出」',
        tone: 'slate',
      });
      return;
    }
    const chosen = hints[hintIndex % hints.length];
    playSelectTick();
    setSelectedIds(new Set(chosen.cards.map((c) => c.id)));
    setHintIndex((i) => i + 1);
  };

  const dealTargets = [
    { x: 0, y: Math.round(viewport.h * (isCompact ? 0.39 : 0.35)), rot: -4 },
    { x: Math.round(viewport.w * (isCompact ? 0.42 : 0.4)), y: Math.round(-viewport.h * (isCompact ? 0.16 : 0.18)), rot: 24 },
    { x: Math.round(-viewport.w * (isCompact ? 0.42 : 0.4)), y: Math.round(-viewport.h * (isCompact ? 0.16 : 0.18)), rot: -24 },
  ];

  // 剩余牌渲染（结算态略微降暗降饱和 + 小字「剩 X 张」，与中央高亮的「收官手」鲜明区分！）
  const renderMiniHandRows = (
    cards: Card[],
    align: 'left' | 'right',
    rowSize = 10,
    isSettlement = false
  ) => {
    const sorted = sortCardsByRank(cards);
    const cardSize: 'xs' | 'sm' = isSettlement && !isCompact ? 'sm' : 'xs';
    // 手机横屏结算态强制单行并自适应叠距，绝不折成两行撞到下方自己头像或分数
    const singleRowMobile = isCompact && isSettlement;
    const effectiveRowSize = singleRowMobile ? Math.max(1, sorted.length) : rowSize;
    const maxRowW = Math.max(180, Math.min(265, Math.floor(viewport.w * 0.31)));
    const overlap =
      singleRowMobile && sorted.length > 1
        ? -Math.min(27, Math.max(20, Math.ceil(36 - (maxRowW - 36) / (sorted.length - 1))))
        : cardSize === 'sm'
        ? -33
        : isCompact
        ? -21
        : -20;
    const rows: Card[][] = [];
    for (let i = 0; i < sorted.length; i += effectiveRowSize) {
      rows.push(sorted.slice(i, i + effectiveRowSize));
    }
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: cardSize === 'sm' ? 5 : isCompact ? 3 : 4,
          alignItems: align === 'right' ? 'flex-end' : 'flex-start',
        }}
      >
        {isSettlement && (
          <span
            style={{
              fontSize: isCompact ? 9.5 : 10.5,
              fontWeight: 600,
              color: 'rgba(220, 224, 232, 0.72)',
              padding: '1px 7px',
              borderRadius: 999,
              background: 'rgba(0, 0, 0, 0.34)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            余牌 {cards.length}张
          </span>
        )}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: cardSize === 'sm' ? 6 : isCompact ? 3 : 4,
            alignItems: align === 'right' ? 'flex-end' : 'flex-start',
            filter: isSettlement ? 'brightness(0.84) saturate(0.82)' : undefined,
          }}
        >
          {rows.map((row, rIdx) => (
            <div key={rIdx} style={{ display: 'flex', alignItems: 'center' }}>
              {row.map((c, cIdx) => (
                <div key={c.id} style={{ marginLeft: cIdx === 0 ? 0 : overlap, zIndex: cIdx }}>
                  <PlayingCard card={c} size={cardSize} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const streakCfg = useMemo(() => normalizeWinStreakConfig(matchSettings.winStreak), [matchSettings.winStreak]);
  const latestScoreRecord = scoreHistory[0];
  const currentRoundKey =
    isFinished && state.winnerId !== null ? `${state.dealSeed}-${state.playCount}-${state.winnerId}` : null;
  const useLatestScoredRecord = Boolean(
    isSeriesMode && !replayControl && currentRoundKey && latestScoreRecord?.roundKey === currentRoundKey
  );

  const getStreakGlowShadow = (seatId: number): string | null => {
    if (!isSeriesMode || !streakCfg.enabled || replayControl) return null;
    if (streakBadgeStyle !== 'badge-and-glow' || streakGlowOpacity <= 0) return null;
    const streak = sessionStreaks[seatId] ?? 0;
    const mult = getWinStreakMultiplier(streak, streakCfg);
    if (mult <= 1) return null;
    const spread = Math.round(14 + streakGlowOpacity * 18);
    return `0 0 ${spread}px rgba(255, 196, 61, ${streakGlowOpacity})`;
  };

  const hasVisibleStreakBadge = (seatId: number): boolean =>
    Boolean(isSeriesMode && streakCfg.enabled && !replayControl && streakBadgeStyle !== 'hidden' && (sessionStreaks[seatId] ?? 0) >= 2);

  const renderStreakBadge = (seatId: number, side: 'left' | 'right', hasCardCountBadge = false) => {
    if (!hasVisibleStreakBadge(seatId)) return null;
    const streak = sessionStreaks[seatId] ?? 0;
    const mult = getWinStreakMultiplier(streak, streakCfg);
    const active = mult > 1;
    const outerSide = side === 'right' ? 'right' : 'left';
    const innerSide = side === 'right' ? 'left' : 'right';
    const countOrigin = side === 'right' ? 'bottom right' : 'bottom left';
    const multOrigin = side === 'right' ? 'bottom left' : 'bottom right';
    return (
      <>
        {/* 底外角：固定显示连胜数量 */}
        <div
          title={
            active
              ? `${streak} 连胜 · 下局赢球 ×${mult}`
              : `${streak} 连胜（再赢 ${Math.max(1, streakCfg.tier1Threshold - streak)} 局激活 ×${streakCfg.tier1Multiplier}）`
          }
          style={{
            position: 'absolute',
            bottom: isCompact ? -7 : -9,
            [outerSide]: isCompact ? -10 : -14,
            transform: `scale(${streakBadgeScale})`,
            transformOrigin: countOrigin,
            zIndex: 6,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: isCompact ? '1px 5px' : '2px 7px',
            borderRadius: 999,
            fontSize: isCompact ? 9.5 : 11,
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            background: active
              ? 'linear-gradient(135deg, #ffd166, #d98d26)'
              : 'rgba(30, 24, 18, 0.92)',
            border: active ? '1px solid rgba(255, 245, 200, 0.85)' : '1px solid rgba(255, 178, 92, 0.5)',
            color: active ? '#1d1204' : '#ffbd7a',
            boxShadow: active
              ? `0 0 ${Math.round(8 + streakGlowOpacity * 8)}px rgba(255, 198, 64, ${streakBadgeStyle === 'badge-and-glow' ? streakGlowOpacity * 0.85 : 0.2}), 0 2px 6px rgba(0,0,0,0.45)`
              : '0 2px 6px rgba(0,0,0,0.4)',
          }}
        >
          <span>🔥{streak}</span>
        </div>

        {/* 内侧：固定显示乘法倍数（对局显示剩余牌数时自动叠在其正上方，绝不遮挡） */}
        {active && (
          <div
            title={`连胜悬赏倍数 ×${mult}`}
            style={{
              position: 'absolute',
              bottom: hasCardCountBadge ? (isCompact ? 19 : 23) : isCompact ? -7 : -9,
              [innerSide]: isCompact ? -10 : -14,
              transform: `scale(${streakBadgeScale})`,
              transformOrigin: multOrigin,
              zIndex: 6,
              display: 'inline-flex',
              alignItems: 'center',
              padding: isCompact ? '1px 4.5px' : '2px 6px',
              borderRadius: 999,
              fontSize: isCompact ? 9.5 : 11,
              fontWeight: 800,
              fontFamily: 'var(--font-mono)',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              background: 'linear-gradient(135deg, #fff0b8, #e6a834)',
              border: '1px solid rgba(255, 250, 224, 0.92)',
              color: '#2a1602',
              boxShadow: `0 0 ${Math.round(8 + streakGlowOpacity * 8)}px rgba(255, 206, 84, ${streakBadgeStyle === 'badge-and-glow' ? streakGlowOpacity * 0.85 : 0.2}), 0 2px 6px rgba(0,0,0,0.45)`,
            }}
          >
            <span>×{mult}</span>
          </div>
        )}
      </>
    );
  };

  const renderScoreDelta = (delta: number | undefined, size: 'sm' | 'lg' = 'lg', streakBonus = 0) => {
    if (delta === undefined) return null;
    const positive = delta >= 0;
    return (
      <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
        <motion.span
          initial={{ scale: 0.7, opacity: 0, y: 6 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 800,
            fontSize: size === 'lg' ? (isCompact ? 20 : 28) : isCompact ? 15 : 20,
            lineHeight: 1,
            letterSpacing: '-0.02em',
            color: positive ? '#ffd166' : 'rgba(220, 224, 232, 0.78)',
            textShadow: positive
              ? '0 2px 14px rgba(255, 198, 64, 0.45), 0 1px 0 rgba(0,0,0,0.55)'
              : '0 2px 10px rgba(0,0,0,0.5)',
          }}
        >
          {formatSignedScore(delta)}
        </motion.span>
        {streakBonus > 0 && (
          <span
            style={{
              fontSize: isCompact ? 9.5 : 11,
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              padding: '1px 6px',
              borderRadius: 999,
              background: 'rgba(255, 196, 61, 0.2)',
              border: '1px solid rgba(255, 209, 102, 0.5)',
              color: '#ffe08a',
              whiteSpace: 'nowrap',
            }}
          >
            🔥 含连胜 +{streakBonus}
          </span>
        )}
      </div>
    );
  };

  const renderOpponentSeat = (player: typeof rightAi, side: 'left' | 'right') => {
    const isActive =
      (state.phase === 'bidding' && state.biddingTurn === player.id) ||
      (state.phase === 'playing' && state.currentTurn === player.id);
    const totalScore = sessionScores[player.id] ?? 0;
    const delta = isFinished
      ? useLatestScoredRecord
        ? latestScoreRecord.deltas[player.id]
        : state.lastScoreDeltas?.[player.id]
      : undefined;
    const streakBonus = isFinished && useLatestScoredRecord ? latestScoreRecord.streakBonuses?.[player.id] ?? 0 : 0;
    const displayName = player.name.replace('右家', '下家').replace('左家', '上家');
    const shortName = displayName.replace(/^.*?·\s*/, '');
    const showBubble = !showSettlementDetails && Boolean(player.lastAction);
    const showPlayed = !showSettlementDetails && player.lastCards.length > 0;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          flexDirection: side === 'right' ? 'row-reverse' : 'row',
          gap: isCompact ? 8 : 16,
          position: 'relative',
        }}
      >
        {/* 垂直头像卡（头像 + 上家/下家名字 + 累计积分 + 剩张角标 + 气泡） */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: isCompact ? 3 : 5,
            width: isCompact ? 72 : 98,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: isCompact ? 52 : 74,
              height: isCompact ? 52 : 74,
              borderRadius: isCompact ? 14 : 18,
              background: player.isLandlord
                ? 'linear-gradient(145deg, #ecc977, #a87b2d)'
                : 'linear-gradient(145deg, rgba(28, 34, 42, 0.9), rgba(14, 18, 24, 0.94))',
              backdropFilter: player.isLandlord ? undefined : 'blur(12px)',
              border: `2.5px solid ${
                isActive ? '#ffd166' : player.isLandlord ? 'rgba(255,216,120,0.85)' : 'var(--glass-border)'
              }`,
              color: player.isLandlord ? '#18140d' : 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: isCompact ? 19 : 27,
              boxShadow: isActive
                ? '0 0 22px rgba(255, 209, 102, 0.45)'
                : getStreakGlowShadow(player.id) ?? '0 8px 22px rgba(0,0,0,0.34)',
              transition: 'all 0.2s ease',
            }}
          >
            {player.isLandlord ? <Crown size={isCompact ? 25 : 35} /> : shortName.slice(0, 1)}
            {renderStreakBadge(player.id, side, state.phase !== 'setup' && state.phase !== 'dealing' && !isFinished)}

            {/* 剩余牌数小徽章（贴在头像内侧下角，直观不占地） */}
            {state.phase !== 'setup' && state.phase !== 'dealing' && !isFinished && (
              <div
                style={{
                  position: 'absolute',
                  bottom: -5,
                  [side === 'left' ? 'right' : 'left']: -7,
                  zIndex: 7,
                  minWidth: isCompact ? 21 : 27,
                  height: isCompact ? 19 : 23,
                  padding: '0 5px',
                  borderRadius: 7,
                  background: player.hand.length <= 2 ? '#b92d35' : 'rgba(12, 22, 22, 0.94)',
                  border: `1.5px solid ${player.hand.length <= 2 ? '#ff9f9f' : 'var(--accent-border)'}`,
                  color: player.hand.length <= 2 ? '#fff' : 'var(--accent)',
                  fontSize: isCompact ? 11.5 : 13.5,
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                }}
                title={`剩余 ${player.hand.length} 张`}
              >
                {player.hand.length}
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: hasVisibleStreakBadge(player.id) ? (isCompact ? 7 : 9) : 0,
              fontSize: isCompact ? 11.5 : 14.5,
              fontWeight: 600,
              color: 'var(--text-main)',
              whiteSpace: 'nowrap',
              maxWidth: isCompact ? 80 : 112,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              textShadow: '0 1px 4px rgba(0,0,0,0.55)',
            }}
          >
            {isCompact ? shortName : displayName}
          </div>

          {/* 累计总积分（仅定局模式显示，仿 JJ 头像正下方金色数字） */}
          {isSeriesMode && (
            <div
              style={{
                fontSize: isCompact ? 11.5 : 14.5,
                fontFamily: 'var(--font-mono)',
                fontWeight: 700,
                color: totalScore < 0 ? '#e59f9f' : '#ffd166',
                lineHeight: 1.1,
                textShadow: '0 1px 4px rgba(0,0,0,0.55)',
              }}
              title="本场累计积分"
            >
              {totalScore}
            </div>
          )}

          {/* 动作气泡：桌面端位于头像下方；手机横屏改至头像内侧（绝不垂下撞到左下自己头像） */}
          {!isCompact && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              [side === 'left' ? 'left' : 'right']: -14,
              marginTop: 14,
              zIndex: 14,
              pointerEvents: 'none',
            }}
          >
            <AnimatePresence mode="wait">
              {showBubble && (() => {
                const isBidBubble =
                  player.lastAction === '叫地主' ||
                  player.lastAction === '抢地主' ||
                  player.lastAction === '不叫' ||
                  player.lastAction === '不抢';
                const isNegative =
                  player.lastAction === '不出' ||
                  player.lastAction === '不叫' ||
                  player.lastAction === '不抢';
                return (
                  <motion.div
                    key={`${player.id}-${player.lastAction}-${player.lastCards.map((c) => c.id).join(',')}`}
                    initial={{ opacity: 0, scale: 0.86, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
                    transition={{ duration: 0.18 }}
                  >
                    <ActionBubble
                      skinId={bubbleSkinId}
                      text={player.lastAction ?? ''}
                      isLandlord={player.isLandlord}
                      isNegative={isNegative}
                      isBidBubble={isBidBubble}
                      compact={false}
                      side={side}
                    />
                  </motion.div>
                );
              })()}
            </AnimatePresence>
          </div>
          )}
        </div>

        {/* 头像内侧：气泡（手机横屏内收至此） / 打出的牌 / 结算余牌与得分 / 明牌 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: side === 'right' ? 'flex-end' : 'flex-start',
            gap: isCompact ? 4 : 6,
            paddingTop: 2,
          }}
        >
          {isCompact && showBubble && !showSettlementDetails && (() => {
            const isBidBubble =
              player.lastAction === '叫地主' ||
              player.lastAction === '抢地主' ||
              player.lastAction === '不叫' ||
              player.lastAction === '不抢';
            const isNegative =
              player.lastAction === '不出' ||
              player.lastAction === '不叫' ||
              player.lastAction === '不抢';
            return (
              <div style={{ pointerEvents: 'none', zIndex: 14, marginTop: 2 }}>
                <ActionBubble
                  skinId={bubbleSkinId}
                  text={player.lastAction ?? ''}
                  isLandlord={player.isLandlord}
                  isNegative={isNegative}
                  isBidBubble={isBidBubble}
                  compact
                  preview
                  side={side}
                />
              </div>
            );
          })()}
          {/* 结算前两拍保留最后一手与气泡；第 3 拍才展开 +/- 分数与剩余牌 */}
          {showSettlementDetails ? (
            <>
              {isSeriesMode && renderScoreDelta(delta, 'lg', streakBonus)}
              {player.hand.length > 0 && renderMiniHandRows(player.hand, side, isCompact ? 9 : 10, true)}
            </>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: side === 'right' ? 'flex-end' : 'flex-start',
                gap: isCompact ? 4 : 8,
                // 明牌紧贴头像内侧，不额外往里顶
                marginLeft: side === 'left' ? (isCompact ? 2 : 4) : 0,
                marginRight: side === 'right' ? (isCompact ? 2 : 4) : 0,
                marginTop: isCompact ? 0 : 4,
              }}
            >
              {/* 明牌放在出牌上方（锁定高度槽，牌数增减时下方出牌绝不跳动） */}
              {effectiveReveal && state.phase !== 'dealing' && state.phase !== 'setup' && (
                <div
                  style={{
                    minHeight: isCompact ? 46 : 94,
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: side === 'right' ? 'flex-end' : 'flex-start',
                    flexShrink: 0,
                  }}
                >
                  {renderMiniHandRows(player.hand, side, 12)}
                </div>
              )}

              {/* 打出的牌（单独向牌桌中央错开，远离头像下方气泡避免遮挡；上方明牌仍紧贴头像） */}
              <div
                style={{
                  position: 'relative',
                  minHeight: isCompact ? 52 : 119,
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: side === 'right' ? 'flex-end' : 'flex-start',
                  marginLeft: side === 'left' ? (isCompact ? 18 : 68) : 0,
                  marginRight: side === 'right' ? (isCompact ? 18 : 68) : 0,
                  overflow: 'visible',
                }}
              >
                {/* 不用 AnimatePresence popLayout：避免 row-reverse / flex-end 下旧牌被绝对定位弹出、残影拖沓 */}
                {showPlayed && (() => {
                  const isBombPlay =
                    state.lastPlay?.playerId === player.id && Boolean(state.lastPlay.pattern.isBomb);
                  const bombTier: BombTier =
                    isBombPlay && state.lastPlay
                      ? getBombTier(state.lastPlay.pattern.type) ?? 'standard'
                      : 'standard';
                  const fx = isBombPlay ? bombImpactFxId : 'none';
                  const bombKey = `played-${state.dealSeed}-${player.id}-${player.lastCards.map((c) => c.id).join(',')}`;
                  return (
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {fx === 'firebomb' && (
                        <BombThrowFx fxKey={`fb-${bombKey}`} origin={side} tier={bombTier} compact={isCompact} />
                      )}
                      {fx === 'shockwave' && (
                        <motion.div
                          key={`ring-${bombKey}`}
                          initial={{ scale: 0.45, opacity: 0.85 }}
                          animate={{ scale: fx === 'shockwave' ? 2.4 : 1.9, opacity: 0 }}
                          transition={{ duration: fx === 'shockwave' ? 0.58 : 0.68, ease: 'easeOut' }}
                          style={{
                            position: 'absolute',
                            width: isCompact ? 68 : 112,
                            height: isCompact ? 68 : 112,
                            borderRadius: '50%',
                            border:
                              fx === 'shockwave' || bombTier === 'super'
                                ? '3px solid rgba(255, 112, 112, 0.92)'
                                : '2.5px solid rgba(255, 214, 112, 0.88)',
                            boxShadow:
                              fx === 'shockwave' || bombTier === 'super'
                                ? '0 0 28px rgba(255, 92, 96, 0.62)'
                                : '0 0 22px rgba(255, 209, 102, 0.48)',
                            pointerEvents: 'none',
                            zIndex: 0,
                          }}
                        />
                      )}
                      <motion.div
                        key={bombKey}
                        initial={
                          fx === 'slam'
                            ? { opacity: 0, scale: 1.5, y: -38 }
                            : fx === 'firebomb'
                            ? { opacity: 0.15, scale: 1.18, x: side === 'left' ? -26 : 26 }
                            : fx === 'shockwave'
                            ? { opacity: 0.25, scale: 1.24, rotate: side === 'left' ? -4 : 4 }
                            : { opacity: 0, scale: 0.86, x: side === 'left' ? -28 : 28 }
                        }
                        animate={{
                          opacity: 1,
                          scale: 1,
                          y: 0,
                          x: fx === 'shockwave' || fx === 'firebomb' ? [0, -6, 5, -2, 0] : 0,
                          rotate: 0,
                        }}
                        transition={
                          fx === 'slam'
                            ? { type: 'spring', stiffness: 460, damping: 18 }
                            : fx === 'firebomb'
                            ? { delay: 0.22, duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                            : fx === 'shockwave'
                            ? { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
                            : { duration: 0.28, ease: [0.18, 0.9, 0.3, 1] }
                        }
                        style={{ display: 'flex', position: 'relative', zIndex: 1 }}
                      >
                        {player.lastCards.map((c, idx) => (
                          <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -20 : -46, zIndex: idx }}>
                            <PlayingCard
                              card={c}
                              size={isCompact ? 'xs' : 'lg'}
                              style={isCompact ? undefined : { width: 84, height: 119 }}
                            />
                          </div>
                        ))}
                      </motion.div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // 结算进入第 2 拍（胜负横幅出现）时尝试触发预留的胜利/失败音效插槽
  useEffect(() => {
    if (paused || replayControl || !isFinished || settleStage !== 1 || state.winnerId === null) return;
    const isLandlordWin = Boolean(state.players[state.winnerId]?.isLandlord);
    const youWon = human.isLandlord ? isLandlordWin : !isLandlordWin;
    playOutcomeSfx(youWon ? victorySfxUrl : defeatSfxUrl);
  }, [paused, replayControl, isFinished, settleStage, state.winnerId, state.players, human.isLandlord, victorySfxUrl, defeatSfxUrl]);

  // 本地玩家获胜时播放轻量礼花小动画（每局只触发一次，不挡操作）
  useEffect(() => {
    if (!isFinished || replayControl || state.winnerId === null) {
      setConfettiKey(null);
      celebratedKeyRef.current = null;
      return;
    }
    if (paused || settleStage < 1) return;
    const isLandlordWin = Boolean(state.players[state.winnerId]?.isLandlord);
    const youWon = human.isLandlord ? isLandlordWin : !isLandlordWin;
    if (!youWon) return;
    const key = `${state.dealSeed}-${state.playCount}-${state.winnerId}`;
    if (celebratedKeyRef.current === key) return;
    celebratedKeyRef.current = key;
    setConfettiKey(key);
    const timer = window.setTimeout(() => setConfettiKey(null), 2600);
    return () => window.clearTimeout(timer);
  }, [paused, replayControl, isFinished, settleStage, state.dealSeed, state.playCount, state.winnerId, state.players, human.isLandlord]);

  const humanTotalScore = sessionScores[humanSeat] ?? 0;
  const humanDelta = isFinished
    ? useLatestScoredRecord
      ? latestScoreRecord.deltas[humanSeat]
      : state.lastScoreDeltas?.[humanSeat]
    : undefined;
  const humanStreakBonus = isFinished && useLatestScoredRecord ? latestScoreRecord.streakBonuses?.[humanSeat] ?? 0 : 0;
  const baseHumanShort = human.name.replace(/^.*?·\s*/, '');
  const humanShortName = !isMultiplayer && profileNickname?.trim() ? profileNickname.trim() : baseHumanShort;
  const humanAvatarGlyph = humanShortName.slice(0, 1);

  return (
    <div
      onClick={() => {
        if (isFinished && settleStage < 2) setSettleStage(2);
      }}
      className="felt-stage"
    >
      {/* 意境主题牌桌 SVG 背景层（仅在非经典绒面时渲染，零位图负担） */}
      {!bgImageUrl && <TableBackdrop styleId={tableStyle} motion={tableMotion} opacity={0.78} topInset compactTopInset={isCompact} />}
      {/* 自定义背景图片层（仅在外观与设置中导入后渲染） */}
      {bgImageUrl && (
        <div
          style={{
            position: 'absolute',
            inset: -24,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <img
            src={bgImageUrl}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: `blur(${bgBlur}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `rgba(6, 12, 12, ${bgDim})`,
            }}
          />
        </div>
      )}
      {/* 炸弹出手全屏柔和光效（替代震动，绝不重挂载组件） */}
      {bombFlash && <div key={bombFlash.id} className={`bomb-flash-overlay ${bombFlash.tone}`} />}
      {/* 本地玩家胜利礼花小动画 */}
      {confettiKey && <VictoryConfetti burstKey={confettiKey} compact={isCompact} />}
      {/* 顶部极简工具条 */}
      <header
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          padding: isCompact
            ? '5px max(10px, env(safe-area-inset-right)) 4px max(10px, env(safe-area-inset-left))'
            : '14px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isCompact ? 6 : 12,
          pointerEvents: 'none',
        }}
      >
        {/* 左侧：手机横屏精简为「返回/实验台 + 局数比分小条」；桌面维持完整按钮 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 5 : 8, pointerEvents: 'auto', flexShrink: 0 }}>
          {!isGuest && (
            <button
              className="btn-glass"
              style={{
                padding: isCompact ? '4px 10px' : '9px 22px',
                fontSize: isCompact ? 12 : 16.5,
                fontWeight: 700,
              }}
              onClick={onOpenSetup}
              title="回到开局配置大厅"
            >
              {isCompact ? '实验台' : '实验台'}
            </button>
          )}
          {isCompact && isSeriesMode && (
            <button
              type="button"
              onClick={() => setScoreBoardOpen((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 9px',
                borderRadius: 999,
                border: '1px solid var(--accent-border)',
                background: 'rgba(10, 18, 18, 0.78)',
                color: 'var(--text-main)',
                fontSize: 10.5,
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
              title="点击查看本场积分战绩"
            >
              <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                {Math.min(seriesRoundIndex + (isFinished ? 0 : 1), matchSettings.seriesLength)}/{matchSettings.seriesLength}局
              </span>
              <span>基<strong style={{ color: '#ffd166' }}>{state.baseScore}</strong></span>
              <span>×<strong style={{ color: '#ffd166' }}>{state.multiplier}</strong></span>
              <span>分<strong style={{ color: 'var(--accent)' }}>{tableStake}</strong></span>
            </button>
          )}
          {!isCompact && (
            <>
              <button
                className="btn-glass"
                style={{
                  padding: '7px 14px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  borderColor: multiplayerRoomCode ? 'var(--accent-border)' : undefined,
                  color: multiplayerRoomCode ? 'var(--accent)' : undefined,
                }}
                onClick={onOpenMultiplayer}
                title="4 位房间码联机"
              >
                <Wifi size={15} />
                <span>{multiplayerRoomCode ? `房 ${multiplayerRoomCode}` : '联机'}</span>
              </button>
              {!isMultiplayer && (
                <button
                  className="btn-glass"
                  style={{
                    padding: '7px 14px',
                    fontSize: 13.5,
                    fontWeight: 600,
                    borderColor: replayControl ? 'var(--accent-border)' : undefined,
                    color: replayControl ? 'var(--accent)' : undefined,
                  }}
                  onClick={onOpenReplayList}
                  title="历史对局与回放"
                >
                  <History size={15} />
                  <span>回放</span>
                </button>
              )}
              {isRematch && !replayControl && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '7px 14px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 700,
                    background: 'rgba(216,183,116,0.2)',
                    border: '1px solid var(--accent-border)',
                    color: '#f5d487',
                    whiteSpace: 'nowrap',
                  }}
                  title={`重打自「${rematchLabel || '历史对局'}」· 允许悔牌与透视明牌，不计定局总分`}
                >
                  重打中
                </span>
              )}
              {!replayControl && !isGuest && state.phase !== 'setup' && (
                <button
                  className="btn-glass"
                  style={{
                    padding: '7px 15px',
                    fontSize: 13.5,
                    fontWeight: 600,
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent)',
                  }}
                  onClick={onRedeal}
                  title="立即重开 / 快速下一局"
                >
                  <RotateCcw size={14} />
                  <span>下一局</span>
                </button>
              )}
              {!replayControl && !isMultiplayer && (state.phase === 'bidding' || state.phase === 'playing') && onTogglePause && (
                <button
                  className={paused ? 'btn-primary' : 'btn-glass'}
                  style={{
                    padding: '7px 16px',
                    fontSize: 13.5,
                    fontWeight: 700,
                    borderColor: paused ? undefined : 'var(--accent-border)',
                    color: paused ? undefined : 'var(--accent)',
                  }}
                  onClick={onTogglePause}
                  title={paused ? '继续当前牌局' : '暂停当前牌局（冻结 AI 与倒计时）'}
                >
                  {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} />}
                  <span>{paused ? '继续' : '暂停'}</span>
                </button>
              )}
              {!replayControl && !isMultiplayer && (state.phase === 'bidding' || state.phase === 'playing') && (
                <button
                  className="btn-glass"
                  style={{
                    padding: '7px 15px',
                    fontSize: 13.5,
                    fontWeight: 600,
                    borderColor: 'rgba(201, 74, 74, 0.48)',
                    color: '#f7baba',
                    background: 'rgba(201, 74, 74, 0.14)',
                  }}
                  onClick={onAbortGame}
                  title="直接作废本局（不计积分），牌谱记录为暂停"
                >
                  <LogOut size={14} />
                  <span>退出本局</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* 右侧控制按钮：手机横屏精简为「记牌器 + 外观 + 菜单」，其余全部收进弹出菜单 */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: isCompact ? 5 : 7, pointerEvents: 'auto', flexShrink: 0 }}>
          <button
            className={trackerOpen ? 'btn-primary' : 'btn-glass'}
            style={{ padding: isCompact ? '4px 9px' : '7px 13px', fontSize: isCompact ? 11.5 : 13.5 }}
            onClick={() => {
              setMenuOpen(false);
              setTrackerOpen((v) => !v);
            }}
            title="实时记牌器"
          >
            <LayoutGrid size={isCompact ? 13 : 15} />
            {!isCompact && <span>记牌器</span>}
          </button>
          <button
            className="btn-glass"
            style={{ padding: isCompact ? '4px 9px' : '7px 13px', fontSize: isCompact ? 11.5 : 13.5 }}
            onClick={() => {
              setMenuOpen(false);
              onOpenAppearance();
            }}
            title={`外观与设置（当前：${THEME_NAMES[theme]}）`}
          >
            <Palette size={isCompact ? 13 : 15} />
            {!isCompact && <span>外观</span>}
          </button>
          {isCompact ? (
            <>
              <button
                className={menuOpen ? 'btn-primary' : 'btn-glass'}
                style={{ padding: '4px 10px', fontSize: 11.5, fontWeight: 700 }}
                onClick={() => setMenuOpen((v) => !v)}
                title="更多功能"
              >
                <Menu size={14} />
                <span>菜单</span>
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      right: 0,
                      width: 176,
                      padding: 8,
                      borderRadius: 14,
                      background: 'rgba(11, 18, 20, 0.96)',
                      border: '1px solid rgba(255,255,255,0.16)',
                      boxShadow: '0 16px 40px rgba(0,0,0,0.55)',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 6,
                      zIndex: 60,
                    }}
                  >
                    <button
                      className="btn-glass"
                      style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center' }}
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenMultiplayer();
                      }}
                    >
                      <Wifi size={12} /> {multiplayerRoomCode ? `房${multiplayerRoomCode}` : '联机'}
                    </button>
                    {!isMultiplayer && (
                      <button
                        className="btn-glass"
                        style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center' }}
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenReplayList();
                        }}
                      >
                        <History size={12} /> 回放
                      </button>
                    )}
                    {!replayControl && !isGuest && state.phase !== 'setup' && (
                      <button
                        className="btn-glass"
                        style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center', color: 'var(--accent)', borderColor: 'var(--accent-border)' }}
                        onClick={() => {
                          setMenuOpen(false);
                          onRedeal();
                        }}
                      >
                        <RotateCcw size={12} /> 下一局
                      </button>
                    )}
                    {!replayControl && !isMultiplayer && (state.phase === 'bidding' || state.phase === 'playing') && onTogglePause && (
                      <button
                        className={paused ? 'btn-primary' : 'btn-glass'}
                        style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center' }}
                        onClick={() => {
                          setMenuOpen(false);
                          onTogglePause();
                        }}
                      >
                        {paused ? <Play size={12} fill="currentColor" /> : <Pause size={12} />} {paused ? '继续' : '暂停'}
                      </button>
                    )}
                    <button
                      className="btn-glass"
                      style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center', gap: 4, minWidth: 0 }}
                      onClick={() => {
                        pendingMusicToastRef.current = true;
                        onCycleMusic();
                      }}
                      title={`当前配乐：${activeTrackLabel ?? MUSIC_STYLE_LABELS[musicStyle]}`}
                    >
                      <Music size={12} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {activeTrackLabel ?? MUSIC_STYLE_LABELS[musicStyle]}
                      </span>
                    </button>
                    <button
                      className="btn-glass"
                      style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center' }}
                      onClick={() => {
                        onToggleMute();
                      }}
                    >
                      {muted ? <VolumeX size={12} /> : <Volume2 size={12} />} {muted ? '已静音' : '声音'}
                    </button>
                    {canReveal && (
                      <button
                        className="btn-glass"
                        style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center' }}
                        onClick={() => {
                          onToggleReveal();
                        }}
                      >
                        {revealHands ? <EyeOff size={12} /> : <Eye size={12} />} {revealHands ? '隐藏' : '明牌'}
                      </button>
                    )}
                    {canUndo && (
                      <button
                        className="btn-glass"
                        disabled={state.history.length === 0}
                        style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center' }}
                        onClick={() => {
                          setMenuOpen(false);
                          onUndo();
                        }}
                      >
                        <Undo2 size={12} /> 悔牌
                      </button>
                    )}
                    <button
                      className="btn-primary"
                      style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center', gridColumn: '1 / -1' }}
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenDrawer();
                      }}
                    >
                      <SlidersHorizontal size={12} /> 规则面板
                    </button>
                    {!replayControl && !isMultiplayer && (state.phase === 'bidding' || state.phase === 'playing') && (
                      <button
                        className="btn-danger"
                        style={{ padding: '6px 8px', fontSize: 11.5, justifyContent: 'center', gridColumn: '1 / -1' }}
                        onClick={() => {
                          setMenuOpen(false);
                          onAbortGame();
                        }}
                      >
                        <LogOut size={12} /> 退出本局
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          ) : (
            <>
              {canReveal && (
                <button
                  className="btn-glass"
                  style={{ padding: '7px 13px', fontSize: 13.5 }}
                  onClick={onToggleReveal}
                  title={replayControl ? '回放透视明牌' : '重打透视明牌'}
                >
                  {revealHands ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{revealHands ? '隐藏' : '明牌'}</span>
                </button>
              )}
              {canUndo && (
                <button
                  className="btn-glass"
                  style={{ padding: '7px 12px', fontSize: 13.5 }}
                  disabled={state.history.length === 0}
                  onClick={onUndo}
                  title={isRematch ? '悔牌（重打模式允许）' : '悔牌（仅自由模式可用）'}
                >
                  <Undo2 size={15} />
                </button>
              )}
              <button
                className="btn-glass"
                style={{
                  padding: '7px 13px',
                  fontSize: 13.5,
                  borderColor: (activeTrackLabel && activeTrackLabel !== '无配乐') || musicStyle !== 'off' ? 'var(--accent-border)' : undefined,
                  color: (activeTrackLabel && activeTrackLabel !== '无配乐') || musicStyle !== 'off' ? 'var(--accent)' : undefined,
                }}
                onClick={onCycleMusic}
                title={`背景音乐：${activeTrackLabel ?? MUSIC_STYLE_LABELS[musicStyle]}`}
              >
                <Music size={15} />
                <span>{activeTrackLabel ?? MUSIC_STYLE_LABELS[musicStyle]}</span>
              </button>
              <button
                className="btn-glass"
                style={{ padding: '7px 12px', fontSize: 13.5 }}
                onClick={onToggleMute}
                title="静音开关"
              >
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              {!isNativeApp && (
                <button
                  className="btn-glass"
                  style={{
                    padding: '7px 12px',
                    fontSize: 13.5,
                    borderColor: isFullscreen ? 'var(--accent-border)' : undefined,
                    color: isFullscreen ? 'var(--accent)' : undefined,
                  }}
                  onClick={toggleFullscreen}
                  title={isFullscreen ? '退出全屏' : '全屏'}
                >
                  {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
              )}
              <button
                className="btn-primary"
                style={{ padding: '7px 16px', fontSize: 13.5 }}
                onClick={onOpenDrawer}
              >
                <SlidersHorizontal size={14} /> 规则面板
              </button>
            </>
          )}
        </div>
      </header>

      {/* 顶部中央：地主底牌居中上提 + 桌面左侧多行圆角矩形计分窗（手机端已整合进顶栏，释放空间） */}
      <div
        style={{
          position: 'absolute',
          top: isCompact ? 38 : 68,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* 左侧多行圆角矩形比分窗（仅桌面定局模式显示；手机端已移入顶栏避免遮挡上家出牌） */}
        {isSeriesMode && !isCompact && (
          <button
            type="button"
            onClick={() => setScoreBoardOpen((v) => !v)}
            style={{
              position: 'absolute',
              right: '100%',
              marginRight: isCompact ? 8 : 16,
              display: 'grid',
              gridTemplateColumns: 'auto auto',
              columnGap: isCompact ? 8 : 14,
              rowGap: isCompact ? 2 : 5,
              alignItems: 'center',
              padding: isCompact ? '4px 9px' : '9px 15px',
              borderRadius: isCompact ? 10 : 14,
              border: '1px solid var(--accent-border)',
              background: 'rgba(10, 18, 18, 0.82)',
              backdropFilter: 'blur(12px)',
              cursor: 'pointer',
              fontSize: isCompact ? 10.5 : 13,
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-main)',
              whiteSpace: 'nowrap',
              textAlign: 'left',
              boxShadow: '0 6px 18px rgba(0,0,0,0.34)',
            }}
            title="点击查看本场积分战绩"
          >
            <span style={{ color: 'var(--accent)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {Math.min(seriesRoundIndex + (isFinished ? 0 : 1), matchSettings.seriesLength)}/{matchSettings.seriesLength}局
              {!isCompact && scoreHistory.length > 0 && <Trophy size={12} color="#ffd166" />}
            </span>
            <span>
              基数 <strong style={{ color: '#ffd166' }}>{state.baseScore}</strong>
            </span>
            <span>
              倍数 <strong style={{ color: '#ffd166' }}>{state.multiplier}</strong>
            </span>
            <span>
              场分 <strong style={{ color: 'var(--accent)' }}>{tableStake}</strong>
            </span>
          </button>
        )}

        {/* 底牌（翻开时柔和金晕突出，随后再沿弧线飞入地主手牌） */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            gap: isCompact ? 3 : 9,
            padding: isCompact ? '2px 5px' : '6px 12px',
            borderRadius: isCompact ? 9 : 15,
            background: isBottomAnimating ? 'rgba(54, 38, 12, 0.56)' : 'rgba(0,0,0,0.24)',
            border: `1px solid ${isBottomAnimating ? 'rgba(255, 214, 112, 0.72)' : 'rgba(255,255,255,0.09)'}`,
            boxShadow: isBottomAnimating ? '0 0 24px rgba(255, 204, 84, 0.34)' : undefined,
            backdropFilter: 'blur(8px)',
            transition: 'all 0.3s ease',
          }}
        >
          {state.bottomCards.length === 0
            ? Array.from({ length: 3 }).map((_, i) => (
                <CardBack key={i} width={isCompact ? 26 : 56} height={isCompact ? 36 : 78} />
              ))
            : state.bottomCards.map((c, idx) =>
                state.landlordId === null ? (
                  <CardBack key={c.id} width={isCompact ? 26 : 56} height={isCompact ? 36 : 78} />
                ) : (
                  <motion.div
                    key={c.id}
                    initial={replayControl ? false : { rotateY: 180, opacity: 0.2, y: -10, scale: 0.9 }}
                    animate={{ rotateY: 0, opacity: 1, y: 0, scale: bottomRevealPhase === 'flipping' ? 1.05 : 1 }}
                    transition={{ delay: idx * 0.22, duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformStyle: 'preserve-3d', perspective: 700 }}
                  >
                    <PlayingCard card={c} size={isCompact ? 'xs' : 'sm'} style={isCompact ? undefined : { width: 56, height: 78 }} />
                  </motion.div>
                )
              )}

          {/* 翻牌归属提示小胶囊 */}
          <AnimatePresence>
            {isBottomAnimating && state.landlordId !== null && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24 }}
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  marginTop: isCompact ? 5 : 9,
                  padding: isCompact ? '2px 9px' : '4px 14px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                  fontSize: isCompact ? 10.5 : 12.5,
                  fontWeight: 700,
                  color: '#ffe49c',
                  background: 'rgba(34, 24, 10, 0.88)',
                  border: '1px solid rgba(255, 214, 112, 0.62)',
                  boxShadow: '0 6px 16px rgba(0,0,0,0.42)',
                  pointerEvents: 'none',
                }}
              >
                {bottomRevealPhase === 'flipping'
                  ? `地主 · ${state.players[state.landlordId]?.name.replace(/^.*?·\s*/, '')} 获底牌`
                  : '底牌飞入手牌…'}
              </motion.div>
            )}
          </AnimatePresence>

          {/* 第 2 拍：底牌实体从顶槽沿弧线飞入地主手牌 */}
          {bottomRevealPhase === 'inserting' && state.landlordId !== null && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                zIndex: 45,
              }}
            >
              {state.bottomCards.map((c, idx) => {
                const count = state.bottomCards.length;
                const spread = (idx - (count - 1) / 2);
                const toHuman = state.landlordId === humanSeat;
                const toLeft = state.landlordId === leftSeat;
                const destX = toHuman
                  ? spread * (isCompact ? 42 : 76)
                  : (toLeft ? -1 : 1) * Math.round(viewport.w * (isCompact ? 0.4 : 0.39));
                const destY = toHuman
                  ? Math.round(viewport.h * (isCompact ? 0.6 : 0.59))
                  : Math.round(viewport.h * (isCompact ? 0.14 : 0.16)) + spread * (isCompact ? 8 : 14);
                return (
                  <motion.div
                    key={`fly-bc-${c.id}`}
                    initial={{ x: spread * (isCompact ? 30 : 62), y: 0, scale: 1.06, rotate: 0, opacity: 1 }}
                    animate={{
                      x: [spread * (isCompact ? 30 : 62), destX * 0.55, destX],
                      y: [0, destY * 0.35 - (toHuman ? 14 : 26), destY],
                      scale: [1.06, toHuman ? 1.18 : 0.92, toHuman ? 1.02 : 0.52],
                      rotate: [0, toHuman ? spread * 4 : (toLeft ? -14 : 14), toHuman ? spread * 2 : (toLeft ? -22 : 22)],
                      opacity: [1, 1, 0],
                    }}
                    transition={{
                      duration: 0.66,
                      delay: idx * 0.11,
                      times: [0, 0.5, 1],
                      ease: [0.22, 0.85, 0.32, 1],
                    }}
                    style={{ position: 'absolute' }}
                  >
                    <PlayingCard
                      card={c}
                      size={isCompact ? 'xs' : 'sm'}
                      style={
                        isCompact
                          ? { borderColor: 'rgba(255,214,112,0.85)' }
                          : { width: 56, height: 78, borderColor: 'rgba(255,214,112,0.85)' }
                      }
                    />
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 牌桌中央精致暗纹徽章（霁色青莲已有盘心大青莲，不叠圆环与文字） */}
      {state.phase !== 'setup' && tableStyle !== 'porcelain' && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -56%)',
            pointerEvents: 'none',
            zIndex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: isCompact ? 3 : 6,
            width: isCompact ? 180 : 320,
            height: isCompact ? 110 : 185,
            borderRadius: '50%',
            border: '1px solid var(--table-ring)',
            background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.035) 0%, transparent 72%)',
            opacity: isFinished
              ? 'calc(0.28 * var(--table-ring-opacity, 1))'
              : 'calc(0.72 * var(--table-ring-opacity, 1))',
          }}
        >
          <span
            style={{
              fontSize: isCompact ? 15 : 26,
              fontWeight: 800,
              letterSpacing: '0.22em',
              color: 'var(--accent)',
              opacity: 0.16,
              userSelect: 'none',
            }}
          >
            创新斗地主
          </span>
          <span
            style={{
              fontSize: isCompact ? 9 : 11.5,
              fontFamily: 'var(--font-mono)',
              letterSpacing: '0.12em',
              color: 'var(--text-main)',
              opacity: 0.18,
              userSelect: 'none',
            }}
          >
            {state.activePresetName} · {state.allCards.length}张
          </span>
        </div>
      )}

      {/* 左右对手座位（桌面适当内收居中，避免宽屏两侧过于空旷） */}
      <div
        style={{
          position: 'absolute',
          top: isCompact ? 42 : '23.5%',
          left: isCompact ? 'max(14px, env(safe-area-inset-left))' : 'clamp(40px, 4vw, 72px)',
          right: isCompact ? 'max(14px, env(safe-area-inset-right))' : 'clamp(40px, 4vw, 72px)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          pointerEvents: 'none',
          zIndex: 11,
        }}
      >
        <div style={{ pointerEvents: 'auto' }}>{renderOpponentSeat(leftAi, 'left')}</div>
        <div style={{ pointerEvents: 'auto' }}>{renderOpponentSeat(rightAi, 'right')}</div>
      </div>

      {/* 流动发牌中心动画 */}
      <AnimatePresence>
        {state.phase === 'dealing' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 25,
              pointerEvents: 'none',
            }}
          >
            <motion.div
              animate={{ scale: [1, 1.04, 0.96, 1] }}
              transition={{ duration: 1.4, ease: 'easeInOut' }}
              style={{ position: 'relative', zIndex: 2 }}
            >
              <CardBack width={isCompact ? 56 : 74} height={isCompact ? 78 : 104} />
            </motion.div>
            {Array.from({ length: 21 }).map((_, i) => {
              const target = dealTargets[i % 3];
              const scatterX = ((i % 5) - 2) * (isCompact ? 10 : 18);
              const scatterY = ((i % 3) - 1) * (isCompact ? 7 : 12);
              const midX = target.x * 0.52;
              const midY = target.y * 0.45 - (i % 3 === 0 ? 10 : isCompact ? 18 : 34);
              return (
                <motion.div
                  key={`${state.redealCount}-${i}`}
                  initial={{ x: 0, y: 0, rotate: 0, scale: 0.95, opacity: 0 }}
                  animate={{
                    x: [0, midX * 0.4, midX * 1.15, target.x + scatterX],
                    y: [0, midY * 0.55, midY * 0.95, target.y + scatterY],
                    rotate: [0, target.rot * 0.4, target.rot * 0.85, target.rot + ((i % 3) - 1) * 5],
                    scale: [0.95, 1.08, 0.98, 0.78],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    duration: 0.62,
                    delay: i * 0.048,
                    times: [0, 0.24, 0.74, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ position: 'absolute' }}
                >
                  <CardBack width={isCompact ? 50 : 64} height={isCompact ? 70 : 90} />
                </motion.div>
              );
            })}
          </div>
        )}
      </AnimatePresence>

      {/* 手机横屏切歌轻提示（菜单开着时也能清晰看到当前曲名） */}
      <AnimatePresence>
        {isCompact && musicToast && (
          <div
            style={{
              position: 'fixed',
              top: 44,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              zIndex: 55,
              pointerEvents: 'none',
            }}
          >
            <motion.div
              key={musicToast}
              initial={{ opacity: 0, y: -6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 12px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 600,
                background: 'rgba(10, 18, 20, 0.9)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent)',
                boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
                whiteSpace: 'nowrap',
              }}
            >
              <Music size={11} /> {musicToast}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 牌型瞬时横幅（手机横屏仅保留炸弹/春天/胜负等高价值横幅，普通出牌不再额外叠层挤空间） */}
      <AnimatePresence>
        {toastBanner && (!isCompact || toastBanner.tone === 'gold' || toastBanner.tone === 'crimson' || toastBanner.tone === 'emerald') && (
          <div
            style={{
              position: 'fixed',
              top: isCompact ? 112 : 228,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              zIndex: 42,
              pointerEvents: 'none',
            }}
          >
            <motion.div
              key={toastBanner.id}
              initial={{ opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.26 }}
              style={{
                padding: isCompact ? '5px 15px' : '7px 22px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
                fontSize:
                  toastBanner.tone === 'crimson' || toastBanner.tone === 'gold'
                    ? isCompact
                      ? 16
                      : 20
                    : isCompact
                    ? 13
                    : 15,
                fontWeight: 700,
                letterSpacing: '0.06em',
                backdropFilter: 'blur(12px)',
                color:
                  toastBanner.tone === 'gold'
                    ? '#f5d487'
                    : toastBanner.tone === 'crimson'
                    ? '#ffb6b6'
                    : toastBanner.tone === 'emerald'
                    ? '#9ce8c7'
                    : 'var(--text-main)',
                background:
                  toastBanner.tone === 'crimson'
                    ? 'rgba(130, 24, 30, 0.82)'
                    : toastBanner.tone === 'gold'
                    ? 'rgba(110, 78, 22, 0.82)'
                    : 'rgba(12, 22, 22, 0.85)',
                border: `1px solid ${
                  toastBanner.tone === 'crimson'
                    ? 'rgba(255,140,140,0.45)'
                    : toastBanner.tone === 'gold'
                    ? 'rgba(235,195,110,0.52)'
                    : 'rgba(255,255,255,0.16)'
                }`,
                boxShadow: '0 12px 30px rgba(0,0,0,0.36)',
              }}
            >
              {toastBanner.text}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 自己刚打出的牌（放大并略推向中央，结算前两拍正常保留展示） */}
      {!showSettlementDetails && (
        <div
          style={{
            position: 'absolute',
            bottom: handTopFromBottom + (isCompact ? 50 : 96),
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            minHeight: isCompact ? 52 : 119,
            zIndex: 13,
            pointerEvents: 'none',
          }}
        >
          {/* 直接替换卸载旧牌，避免 popLayout 在居中 transform 容器下出现残影与跳动 */}
          {human.lastCards.length > 0 && (() => {
            const isBombPlay =
              state.lastPlay?.playerId === humanSeat && Boolean(state.lastPlay.pattern.isBomb);
            const bombTier: BombTier =
              isBombPlay && state.lastPlay
                ? getBombTier(state.lastPlay.pattern.type) ?? 'standard'
                : 'standard';
            const fx = isBombPlay ? bombImpactFxId : 'none';
            const bombKey = `human-played-${state.dealSeed}-${human.lastCards.map((c) => c.id).join(',')}`;
            return (
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {fx === 'firebomb' && (
                  <BombThrowFx fxKey={`fb-${bombKey}`} origin="bottom" tier={bombTier} compact={isCompact} />
                )}
                {fx === 'shockwave' && (
                  <motion.div
                    key={`ring-${bombKey}`}
                    initial={{ scale: 0.45, opacity: 0.85 }}
                    animate={{ scale: fx === 'shockwave' ? 2.4 : 1.9, opacity: 0 }}
                    transition={{ duration: fx === 'shockwave' ? 0.58 : 0.68, ease: 'easeOut' }}
                    style={{
                      position: 'absolute',
                      width: isCompact ? 68 : 112,
                      height: isCompact ? 68 : 112,
                      borderRadius: '50%',
                      border:
                        fx === 'shockwave' || bombTier === 'super'
                          ? '3px solid rgba(255, 112, 112, 0.92)'
                          : '2.5px solid rgba(255, 214, 112, 0.88)',
                      boxShadow:
                        fx === 'shockwave' || bombTier === 'super'
                          ? '0 0 28px rgba(255, 92, 96, 0.62)'
                          : '0 0 22px rgba(255, 209, 102, 0.48)',
                      pointerEvents: 'none',
                      zIndex: 0,
                    }}
                  />
                )}
                <motion.div
                  key={bombKey}
                  initial={
                    fx === 'slam'
                      ? { opacity: 0, y: -38, scale: 1.5 }
                      : fx === 'firebomb'
                      ? { opacity: 0.15, y: 24, scale: 1.18 }
                      : fx === 'shockwave'
                      ? { opacity: 0.25, y: 18, scale: 1.24, rotate: -3 }
                      : { opacity: 0, y: 26, scale: 0.86 }
                  }
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    x: fx === 'shockwave' || fx === 'firebomb' ? [0, -6, 5, -2, 0] : 0,
                    rotate: 0,
                  }}
                  transition={
                    fx === 'slam'
                      ? { type: 'spring', stiffness: 460, damping: 18 }
                      : fx === 'firebomb'
                      ? { delay: 0.22, duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                      : fx === 'shockwave'
                      ? { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
                      : { duration: 0.28, ease: [0.18, 0.9, 0.3, 1] }
                  }
                  style={{ display: 'flex', position: 'relative', zIndex: 1 }}
                >
                  {human.lastCards.map((c, idx) => (
                    <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -18 : -44, zIndex: idx }}>
                      <PlayingCard
                        card={c}
                        size={isCompact ? 'xs' : 'lg'}
                        style={isCompact ? undefined : { width: 84, height: 119 }}
                      />
                    </div>
                  ))}
                </motion.div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 自己的「不出」与叫/抢地主气泡已移至左下角头像右侧，与上家布局统一且永不偏移 */}

      {/* 结算第 2 拍：胜负横幅独立大号居中展示（第 3 拍将与收官手合并进同一垂直 flex 堆叠，彻底杜绝遮挡） */}
      <AnimatePresence>
        {!replayControl && isFinished && settleStage === 1 && state.winnerId !== null && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isCompact ? 8 : 14,
              zIndex: 35,
              pointerEvents: 'none',
              paddingBottom: isCompact ? 62 : 128,
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.85, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: isCompact ? 12 : 18,
                padding: isCompact ? '10px 28px' : '16px 44px',
                borderRadius: 999,
                background: state.players[state.winnerId].isLandlord
                  ? 'linear-gradient(135deg, rgba(168, 118, 28, 0.94), rgba(108, 72, 16, 0.94))'
                  : FARMER_WIN_BANNER_STYLES[theme].background,
                border: `2px solid ${
                  state.players[state.winnerId].isLandlord
                    ? '#ffd97d'
                    : FARMER_WIN_BANNER_STYLES[theme].borderColor
                }`,
                boxShadow: '0 16px 42px rgba(0,0,0,0.48)',
              }}
            >
              <span style={{ fontSize: isCompact ? 22 : 33, fontWeight: 800, color: '#fff', letterSpacing: '0.07em' }}>
                {state.players[state.winnerId].isLandlord ? '地主胜' : '农民胜'}
              </span>
              {state.springType && (
                <span
                  style={{
                    fontSize: isCompact ? 12 : 15,
                    fontWeight: 700,
                    padding: isCompact ? '2px 9px' : '4px 12px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.2)',
                    color: '#ffe8a3',
                  }}
                >
                  {state.springType === 'spring' ? '春天 ×2' : '反春 ×2'}
                </span>
              )}
              <span style={{ fontSize: isCompact ? 13 : 16.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.9)' }}>
                R{state.round} · {state.firstBombRound ? `首炸R${state.firstBombRound}` : '无炸'}{isSeriesMode ? ` · ${tableStake}分` : ''}
              </span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 右下角轻暗示：点击牌桌可跳过结算等待（不遮挡中央动画） */}
      <AnimatePresence>
        {!replayControl && showSettlementDetails && state.winnerId !== null && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, delay: 0.2 }}
            style={{
              position: 'fixed',
              right: isCompact ? 'max(14px, env(safe-area-inset-right))' : 28,
              bottom: isCompact ? 14 : 24,
              zIndex: 28,
              pointerEvents: 'none',
              padding: isCompact ? '4px 10px' : '6px 14px',
              borderRadius: 999,
              background: 'rgba(10, 14, 16, 0.56)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              backdropFilter: 'blur(8px)',
              fontSize: isCompact ? 11 : 12.5,
              color: 'rgba(243, 241, 235, 0.68)',
              letterSpacing: '0.04em',
            }}
          >
            点击牌桌可跳过等待
          </motion.div>
        )}
      </AnimatePresence>

      {/* 暂停遮罩（单机定局与自由模式专属，冻结 AI 出牌与倒计时） */}
      <AnimatePresence>
        {paused && !replayControl && !isMultiplayer && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 55,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(6, 12, 12, 0.56)',
              backdropFilter: 'blur(6px)',
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.16 }}
              style={{
                minWidth: 280,
                padding: '24px 28px',
                borderRadius: 20,
                background: 'var(--glass-bg-strong)',
                border: '1.5px solid var(--accent-border)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.52)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
                <Pause size={22} /> 牌局已暂停
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                AI 与倒计时均已冻结
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  className="btn-primary"
                  style={{ padding: '10px 26px', fontSize: 14.5, fontWeight: 700 }}
                  onClick={onTogglePause}
                >
                  <Play size={15} fill="currentColor" /> 继续牌局
                </button>
                <button
                  className="btn-glass"
                  style={{ padding: '10px 16px', fontSize: 13 }}
                  onClick={() => {
                    onTogglePause?.();
                    onAbortGame();
                  }}
                >
                  <LogOut size={13} /> 退出本局
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 结算第 3 拍：同一垂直 flex 堆叠展示「收官手」+ 其正下方大号「胜利横幅」（任何屏幕分辨率都零遮挡） */}
      <AnimatePresence>
        {!replayControl && showSettlementDetails && state.winnerId !== null && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              zIndex: 26,
              pointerEvents: 'none',
              paddingTop: isCompact ? 'clamp(92px, 21vh, 118px)' : 'clamp(176px, 21.5vh, 212px)',
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: isCompact ? 10 : 16,
              }}
            >
              {state.lastPlay && state.lastPlay.pattern.cards.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isCompact ? 5 : 9 }}>
                  <span
                    style={{
                      fontSize: isCompact ? 11 : 13.5,
                      fontWeight: 700,
                      padding: isCompact ? '2px 10px' : '3px 13px',
                      borderRadius: 999,
                      background: 'rgba(18, 28, 24, 0.72)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--accent)',
                      letterSpacing: '0.04em',
                    }}
                  >
                    收官手 · {state.players[state.lastPlay.playerId]?.name.replace(/^.*?·\s*/, '')}
                  </span>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      filter: 'drop-shadow(0 12px 28px rgba(0,0,0,0.48)) drop-shadow(0 0 12px rgba(216,183,116,0.28))',
                    }}
                  >
                    {state.lastPlay.pattern.cards.map((c, idx) => (
                      <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -18 : -38, zIndex: idx }}>
                        <PlayingCard
                          card={c}
                          size={isCompact ? 'xs' : 'md'}
                          style={{ borderColor: 'rgba(235, 200, 122, 0.72)' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 大号胜负横幅稳稳落在收官手正下方 */}
              <motion.div
                initial={{ opacity: 0, scale: 0.88, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isCompact ? 12 : 18,
                  padding: isCompact ? '9px 26px' : '15px 42px',
                  borderRadius: 999,
                  background: state.players[state.winnerId].isLandlord
                    ? 'linear-gradient(135deg, rgba(168, 118, 28, 0.94), rgba(108, 72, 16, 0.94))'
                    : FARMER_WIN_BANNER_STYLES[theme].background,
                  border: `2px solid ${
                    state.players[state.winnerId].isLandlord
                      ? '#ffd97d'
                      : FARMER_WIN_BANNER_STYLES[theme].borderColor
                  }`,
                  boxShadow: '0 16px 42px rgba(0,0,0,0.48)',
                }}
              >
                <span style={{ fontSize: isCompact ? 22 : 33, fontWeight: 800, color: '#fff', letterSpacing: '0.07em' }}>
                  {state.players[state.winnerId].isLandlord ? '地主胜' : '农民胜'}
                </span>
                {state.springType && (
                  <span
                    style={{
                      fontSize: isCompact ? 12 : 15,
                      fontWeight: 700,
                      padding: isCompact ? '2px 9px' : '4px 12px',
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.2)',
                      color: '#ffe8a3',
                    }}
                  >
                    {state.springType === 'spring' ? '春天 ×2' : '反春 ×2'}
                  </span>
                )}
                <span style={{ fontSize: isCompact ? 13 : 16.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.9)' }}>
                  R{state.round} · {state.firstBombRound ? `首炸R${state.firstBombRound}` : '无炸'}{isSeriesMode ? ` · ${tableStake}分` : ''}
                </span>
              </motion.div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 叫地主 / 抢地主 / 回放控制条（结算第 3 拍才显示「再来一局」） */}
      {(replayControl || isMyBidTurn || showSettlementDetails) && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: replayControl
              ? handTopFromBottom + (isCompact ? 4 : 18)
              : isFinished
              ? isCompact ? 46 : 142
              : handTopFromBottom + (isCompact ? 6 : 62),
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: isCompact ? 10 : 18,
            zIndex: 28,
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18, pointerEvents: 'auto', flexWrap: 'wrap', justifyContent: 'center' }}>
            {replayControl ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isCompact ? 4 : 6,
                  padding: isCompact ? '4px 9px' : '6px 12px',
                  borderRadius: 999,
                  background: 'var(--glass-bg-strong)',
                  border: '1px solid var(--accent-border)',
                  backdropFilter: 'blur(16px)',
                  boxShadow: '0 10px 28px rgba(0,0,0,0.44)',
                  flexWrap: isCompact ? 'wrap' : 'nowrap',
                  justifyContent: 'center',
                  maxWidth: isCompact ? '94vw' : 'calc(100vw - 260px)',
                }}
              >
                <span
                  style={{
                    fontSize: isCompact ? 11 : 12.5,
                    color: 'var(--accent)',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    maxWidth: isCompact ? 80 : 124,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={replayControl.presetName}
                >
                  {replayControl.presetName}
                </span>
                <button className="btn-glass" style={{ padding: isCompact ? '3px 6px' : '5px 7px' }} disabled={replayControl.step <= 0} onClick={() => replayControl.onSeek(0)}>
                  <SkipBack size={isCompact ? 12 : 14} />
                </button>
                <button className="btn-glass" style={{ padding: isCompact ? '3px 6px' : '5px 7px' }} disabled={replayControl.step <= 0} onClick={() => replayControl.onSeek(replayControl.step - 1)}>
                  <ChevronLeft size={isCompact ? 13 : 15} />
                </button>
                <button className="btn-primary" style={{ padding: isCompact ? '4px 10px' : '5px 12px', fontSize: isCompact ? 11.5 : 12.5 }} onClick={replayControl.onTogglePlay}>
                  {replayControl.isPlaying ? <Pause size={isCompact ? 12 : 14} /> : <Play size={isCompact ? 12 : 14} fill="currentColor" />}
                  <span>{replayControl.isPlaying ? '暂停' : '播放'}</span>
                </button>
                <button className="btn-glass" style={{ padding: isCompact ? '3px 6px' : '5px 7px' }} disabled={replayControl.step >= replayControl.totalSteps} onClick={() => replayControl.onSeek(replayControl.step + 1)}>
                  <ChevronRight size={isCompact ? 13 : 15} />
                </button>
                <button className="btn-glass" style={{ padding: isCompact ? '3px 6px' : '5px 7px' }} disabled={replayControl.step >= replayControl.totalSteps} onClick={() => replayControl.onSeek(replayControl.totalSteps)}>
                  <SkipForward size={isCompact ? 12 : 14} />
                </button>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: isCompact ? 86 : 136 }}>
                  <input
                    type="range"
                    min={0}
                    max={replayControl.totalSteps}
                    value={replayControl.step}
                    onChange={(e) => replayControl.onSeek(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer', height: 5 }}
                  />
                  {replayControl.ruleChangeSteps.map((rs) => (
                    <button
                      key={rs}
                      title={`第 ${rs} 步发生规则热切换`}
                      onClick={() => replayControl.onSeek(rs)}
                      style={{
                        position: 'absolute',
                        left: `${replayControl.totalSteps > 0 ? (rs / replayControl.totalSteps) * 100 : 0}%`,
                        top: -4,
                        width: 6,
                        height: 6,
                        transform: 'translateX(-50%)',
                        borderRadius: '50%',
                        border: 'none',
                        padding: 0,
                        background: '#f6c37d',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: isCompact ? 11 : 12, color: 'var(--text-muted)', minWidth: isCompact ? 38 : 44, textAlign: 'center' }}>
                  {replayControl.step}/{replayControl.totalSteps}
                </span>
                <button className="btn-glass" style={{ padding: isCompact ? '3px 7px' : '5px 9px', fontSize: isCompact ? 11 : 12, fontFamily: 'var(--font-mono)' }} onClick={replayControl.onCycleSpeed}>
                  {replayControl.speed}×
                </button>
                {replayControl.onRematch && (
                  <button
                    className="btn-glass"
                    style={{
                      padding: isCompact ? '3px 8px' : '5px 10px',
                      fontSize: isCompact ? 11 : 12,
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent)',
                    }}
                    onClick={replayControl.onRematch}
                    title="用同一副牌亲自重打一遍（重打允许悔牌与明牌透视）"
                  >
                    <RotateCcw size={isCompact ? 11 : 12} /> 重打
                  </button>
                )}
                <button className="btn-danger" style={{ padding: isCompact ? '3px 8px' : '5px 10px', fontSize: isCompact ? 11 : 12 }} onClick={replayControl.onExit}>
                  退出
                </button>
              </div>
            ) : isFinished ? (
              /* 结算底部大按钮：三键全面放大并上抬，舒展大气 */
              <>
                {renderTimerClock()}
                {!isMultiplayer && (
                  <button
                    className="btn-glass"
                    style={{ padding: isCompact ? '10px 20px' : '15px 30px', fontSize: isCompact ? 14 : 18, fontWeight: 600 }}
                    onClick={onOpenSetup}
                  >
                    调整配置
                  </button>
                )}
                <button
                  className="btn-primary"
                  disabled={isGuest}
                  style={{
                    padding: isCompact ? '12px 38px' : '18px 60px',
                    fontSize: isCompact ? 18 : 24,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    ...REMATCH_BTN_STYLES[theme],
                  }}
                  onClick={seriesComplete ? () => setPodiumDismissed(false) : onRedeal}
                  title={seriesComplete ? '打开整场总排名' : isGuest ? '等待房主开启下一局' : '立即开始下一局'}
                >
                  {seriesComplete ? <Trophy size={isCompact ? 18 : 24} /> : <RotateCcw size={isCompact ? 18 : 24} />}
                  <span>{seriesComplete ? '查看总排名' : isGuest ? '等房主开局' : '再来一局'}</span>
                </button>
                {!isMultiplayer && (
                  <button
                    className="btn-glass"
                    style={{ padding: isCompact ? '10px 20px' : '15px 30px', fontSize: isCompact ? 14 : 18, fontWeight: 600 }}
                    onClick={onOpenReplayList}
                  >
                    <History size={isCompact ? 15 : 19} /> 回放
                  </button>
                )}
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isCompact ? 6 : 10 }}>
                {state.redealCount >= 2 && (
                  <div
                    style={{
                      fontSize: isCompact ? 11.5 : 14.5,
                      fontWeight: 700,
                      padding: isCompact ? '4px 12px' : '6px 18px',
                      borderRadius: 999,
                      background: 'rgba(130, 24, 30, 0.84)',
                      border: '1px solid rgba(255, 148, 148, 0.62)',
                      color: '#ffcccc',
                      boxShadow: '0 8px 20px rgba(0,0,0,0.34)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    本轮若仍无地主则随机指定地主
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18 }}>
                  {renderTimerClock()}
                  <button
                    className="btn-glass"
                    style={{
                      padding: isCompact ? '9px 26px' : '14px 40px',
                      fontSize: isCompact ? 16 : 21,
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                      background: 'rgba(201, 74, 74, 0.86)',
                      borderColor: 'rgba(255, 156, 156, 0.72)',
                      color: '#fff',
                      boxShadow: '0 8px 22px rgba(0,0,0,0.34)',
                    }}
                    onClick={() => onBid(false)}
                  >
                    {state.biddingStep === 'call' ? '不叫' : '不抢'}
                  </button>
                  <button
                    className="btn-primary"
                    style={{
                      padding: isCompact ? '9px 28px' : '14px 44px',
                      fontSize: isCompact ? 16 : 21,
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                    }}
                    onClick={() => onBid(true)}
                  >
                    {state.biddingStep === 'call' ? '叫地主' : '抢地主'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 居中出牌控制条（避开右侧「本场词条」，与叫牌/回放条和记牌条中轴对齐） */}
      {!replayControl && !isFinished && state.phase === 'playing' && (isMyPlayTurn || selectedIds.size > 0) && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: handTopFromBottom + (isCompact ? 6 : 28),
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: isCompact ? 4 : 8,
            zIndex: 28,
          }}
        >
          {/* 手机横屏合并为单行短提示，避免与选牌预览上下叠两层 */}
          {!isCompact && isMyPlayTurn && canPass && !canBeatLastPlay && (
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                padding: '4px 13px',
                borderRadius: 999,
                background: 'rgba(18, 28, 28, 0.72)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
              }}
            >
              当前没有大过此的牌
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: isCompact ? 6 : 12,
              flexWrap: 'nowrap',
            }}
          >
            {/* 仅在选中且非法或有效时，紧凑内联在按钮左侧 */}
            {renderTimerClock()}
            {preview ? (
              <span
                style={{
                  fontSize: isCompact ? 10 : 13.5,
                  padding: isCompact ? '2px 7px' : '6px 14px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                  maxWidth: isCompact ? 130 : 250,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  background: preview.valid ? 'rgba(91,194,151,0.18)' : 'rgba(201,74,74,0.2)',
                  border: `1px solid ${preview.valid ? 'rgba(91,194,151,0.45)' : 'rgba(201,74,74,0.45)'}`,
                  color: preview.valid ? '#9be8c6' : '#f7baba',
                }}
                title={preview.label}
              >
                {preview.label}
              </span>
            ) : (
              isCompact &&
              isMyPlayTurn &&
              canPass &&
              !canBeatLastPlay && (
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(18, 28, 28, 0.72)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  无更大牌
                </span>
              )
            )}

            {selectedIds.size > 0 && (
              <button
                className="btn-glass"
                style={{
                  padding: isCompact ? '5px 9px' : '12px 22px',
                  fontSize: isCompact ? 11.5 : 16,
                  fontWeight: 600,
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)',
                }}
                onClick={() => {
                  playSelectTick();
                  setSelectedIds(new Set());
                }}
                title="取消已选中的牌"
              >
                <RotateCw size={isCompact ? 11 : 16} style={{ transform: 'scaleX(-1)' }} />
                <span>取消</span>
              </button>
            )}

            {isMyPlayTurn && (
              <>
                <button
                  className={canPass && !canBeatLastPlay ? 'btn-primary' : 'btn-glass'}
                  style={{
                    padding: isCompact ? '5px 12px' : '13px 26px',
                    fontSize: isCompact ? 12 : 17,
                    fontWeight: 700,
                  }}
                  disabled={!canPass}
                  onClick={() => {
                    setSelectedIds(new Set());
                    onPass();
                  }}
                >
                  不出
                </button>
                <button
                  className="btn-glass"
                  style={{
                    padding: isCompact ? '5px 11px' : '13px 24px',
                    fontSize: isCompact ? 12 : 17,
                    fontWeight: 700,
                  }}
                  onClick={handleHint}
                >
                  <Lightbulb size={isCompact ? 12 : 18} /> 提示
                </button>
                <button
                  className="btn-primary"
                  style={{
                    padding: isCompact ? '5px 15px' : '13px 32px',
                    fontSize: isCompact ? 12.5 : 17.5,
                    fontWeight: 800,
                  }}
                  disabled={!preview?.valid}
                  onClick={() => {
                    if (preview?.valid) {
                      onPlay(selectedCards);
                      setSelectedIds(new Set());
                    }
                  }}
                >
                  出牌{selectedCards.length > 0 ? `(${selectedCards.length})` : ''}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 左下角：手机横屏紧贴底边齐平手牌（仿 JJ 斗地主）；桌面保持手牌上方 */}
      {state.phase !== 'setup' && (
        <div
          style={{
            position: 'absolute',
            left: isCompact ? 'max(10px, env(safe-area-inset-left))' : 'clamp(40px, 4vw, 72px)',
            bottom: isFinished
              ? isCompact ? 96 : 228
              : isCompact ? 20 : handTopFromBottom + 10,
            display: 'flex',
            alignItems: isFinished ? 'flex-start' : 'center',
            gap: isCompact ? 8 : 16,
            zIndex: 22,
            pointerEvents: 'none',
          }}
        >
          {/* 头像 + 名字 + 累计分（手机横屏略收，绝不侵占上方上家空间） */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: isCompact ? 2 : 5,
              width: isCompact ? 60 : 98,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: isCompact ? 46 : 74,
                height: isCompact ? 46 : 74,
                borderRadius: isCompact ? 12 : 18,
                overflow: 'visible',
                boxShadow:
                  isMyBidTurn || isMyPlayTurn
                    ? '0 0 22px rgba(255,209,102,0.52), 0 8px 22px rgba(0,0,0,0.38)'
                    : getStreakGlowShadow(humanSeat) ??
                      (avatarFrameId === 'none'
                        ? '0 6px 16px rgba(0,0,0,0.34)'
                        : avatarFrameId === 'gold-rim'
                        ? '0 8px 20px rgba(0,0,0,0.38), 0 0 12px rgba(185,204,162,0.18)'
                        : avatarFrameId === 'jade-rim'
                        ? '0 8px 20px rgba(0,0,0,0.38), 0 0 14px rgba(134,194,252,0.28)'
                        : '0 8px 20px rgba(0,0,0,0.38), 0 0 12px rgba(190,214,252,0.18)'),
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: isCompact ? 14 : 18,
                  overflow: 'hidden',
                  background: human.isLandlord
                    ? 'linear-gradient(145deg, #ecc977, #a87b2d)'
                    : 'linear-gradient(145deg, #28313e, #12171e)',
                  backdropFilter: human.isLandlord ? undefined : 'blur(12px)',
                  color: human.isLandlord ? '#18140d' : '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: isCompact ? 19 : 27,
                  border:
                    avatarFrameId === 'none'
                      ? human.isLandlord
                        ? '1.5px solid rgba(255,216,120,0.72)'
                        : '1px solid rgba(255,255,255,0.2)'
                      : undefined,
                }}
              >
                {avatarImageUrl && !human.isLandlord ? (
                  <img
                    src={avatarImageUrl}
                    alt={humanShortName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : human.isLandlord ? (
                  <Crown size={isCompact ? 25 : 35} />
                ) : (
                  humanAvatarGlyph
                )}
              </div>
              <AvatarFrameOverlay frameId={avatarFrameId} highlighted={isMyBidTurn || isMyPlayTurn} />
              {renderStreakBadge(humanSeat, 'left', state.phase !== 'dealing' && !isFinished)}

              {/* 剩余牌数小徽章（统一贴在自己头像右下角，与上家/下家完全一致） */}
              {state.phase !== 'dealing' && !isFinished && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: -5,
                    right: -7,
                    zIndex: 7,
                    minWidth: isCompact ? 21 : 27,
                    height: isCompact ? 19 : 23,
                    padding: '0 5px',
                    borderRadius: 7,
                    background: human.hand.length <= 2 ? '#b92d35' : 'rgba(12, 22, 22, 0.94)',
                    border: `1.5px solid ${human.hand.length <= 2 ? '#ff9f9f' : 'var(--accent-border)'}`,
                    color: human.hand.length <= 2 ? '#fff' : 'var(--accent)',
                    fontSize: isCompact ? 11.5 : 13.5,
                    fontWeight: 700,
                    fontFamily: 'var(--font-mono)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                  }}
                  title={`剩余 ${human.hand.length} 张`}
                >
                  {human.hand.length}
                </div>
              )}
            </div>
            <div
              style={{
                marginTop: hasVisibleStreakBadge(humanSeat) ? (isCompact ? 7 : 9) : 0,
                fontSize: isCompact ? 10.5 : 14.5,
                fontWeight: 600,
                color: 'var(--text-main)',
                whiteSpace: 'nowrap',
                maxWidth: isCompact ? 62 : 112,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                textShadow: '0 1px 4px rgba(0,0,0,0.6)',
              }}
            >
              {humanShortName}
            </div>
            {isSeriesMode && (
              <div
                style={{
                  fontSize: isCompact ? 11.5 : 14.5,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: humanTotalScore < 0 ? '#e59f9f' : '#ffd166',
                  lineHeight: 1.1,
                  textShadow: '0 1px 4px rgba(0,0,0,0.6)',
                }}
              >
                {humanTotalScore}
              </div>
            )}
          </div>

          {/* 自己的气泡放在头像右侧（与上家布局一致，尺寸与三家完全统一，绝不偏歪） */}
          {!showSettlementDetails && (
            <AnimatePresence mode="wait">
              {!isFinished &&
                human.lastCards.length === 0 &&
                ((human.lastAction === '不出') ||
                  (state.phase === 'bidding' &&
                    (human.lastAction === '叫地主' ||
                      human.lastAction === '抢地主' ||
                      human.lastAction === '不叫' ||
                      human.lastAction === '不抢'))) && (() => {
                  const isBidBubble = human.lastAction !== '不出';
                  const isNegative =
                    human.lastAction === '不出' ||
                    human.lastAction === '不叫' ||
                    human.lastAction === '不抢';
                  return (
                    <motion.div
                      key={`human-bubble-${state.dealSeed}-${state.phase}-${human.lastAction}-${
                        state.recordedActions.filter(
                          (a) =>
                            (a.kind === 'bid' || a.kind === 'play' || a.kind === 'pass') &&
                            a.playerId === human.id
                        ).length
                      }`}
                      initial={{ opacity: 0, scale: 0.85, x: -12 }}
                      animate={{ opacity: 1, scale: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
                      transition={{ duration: 0.18 }}
                      style={
                        isCompact
                          ? { position: 'absolute', left: 0, bottom: 'calc(100% + 18px)', zIndex: 25 }
                          : { marginLeft: 14 }
                      }
                    >
                      <ActionBubble
                        skinId={bubbleSkinId}
                        text={human.lastAction ?? ''}
                        isLandlord={human.isLandlord}
                        isNegative={isNegative}
                        isBidBubble={isBidBubble}
                        compact={isCompact}
                        preview={isCompact}
                        side="left"
                      />
                    </motion.div>
                  );
                })()}
            </AnimatePresence>
          )}

          {/* 结算第 3 拍才把得分与剩余牌紧贴头像右侧展开 */}
          {showSettlementDetails && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: isCompact ? 4 : 6,
                paddingTop: 2,
              }}
            >
              {isSeriesMode && renderScoreDelta(humanDelta, 'lg', humanStreakBonus)}
              {human.hand.length > 0 && renderMiniHandRows(human.hand, 'left', isCompact ? 7 : 8, true)}
            </div>
          )}
        </div>
      )}

      {/* 右侧「本场词条」：手机横屏改为右侧独立轻量按钮 + 浮层面板（不塞菜单、不被手牌截断）；桌面保持原样 */}
      {!showSettlementDetails &&
        (state.phase === 'bidding' || state.phase === 'playing') &&
        tableTermBadges.length > 0 && (() => {
          const deckTerms = tableTermBadges
            .filter((b) => b.kind === 'deck')
            .sort((a, b) => b.text.length - a.text.length);
          const accentTerms = tableTermBadges
            .filter((b) => b.kind === 'accent')
            .sort((a, b) => b.text.length - a.text.length);
          const pillStyle = (kind: 'deck' | 'accent'): React.CSSProperties => ({
            fontSize: isCompact ? 11 : 12,
            fontWeight: 600,
            padding: isCompact ? '3px 9px' : '3px 10px',
            borderRadius: 999,
            background: kind === 'deck' ? 'rgba(24, 48, 82, 0.88)' : 'rgba(68, 44, 16, 0.88)',
            border: `1px solid ${
              kind === 'deck' ? 'rgba(130, 186, 255, 0.64)' : 'rgba(246, 195, 125, 0.66)'
            }`,
            color: kind === 'deck' ? '#dcecff' : '#ffe6b0',
            boxShadow: '0 3px 10px rgba(0,0,0,0.32)',
            whiteSpace: 'nowrap',
            lineHeight: 1.25,
          });
          if (isCompact) {
            return (
              <div
                style={{
                  position: 'absolute',
                  right: 'max(10px, env(safe-area-inset-right))',
                  top: '44%',
                  transform: 'translateY(-50%)',
                  zIndex: 28,
                }}
              >
                <button
                  type="button"
                  className={termsOpen ? 'btn-primary' : 'btn-glass'}
                  style={{
                    padding: '5px 10px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    borderColor: termsOpen ? undefined : 'var(--accent-border)',
                    color: termsOpen ? undefined : 'var(--accent)',
                    gap: 4,
                  }}
                  onClick={() => setTermsOpen((v) => !v)}
                  title="查看本场词条"
                >
                  <Tag size={12} />
                  <span>词条</span>
                  <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.88 }}>{tableTermBadges.length}</span>
                </button>
                <AnimatePresence>
                  {termsOpen && (
                    <motion.div
                      initial={{ opacity: 0, x: 8, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 8, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      style={{
                        position: 'absolute',
                        right: 'calc(100% + 8px)',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        padding: '10px 12px',
                        borderRadius: 13,
                        background: 'rgba(11, 18, 20, 0.96)',
                        border: '1px solid var(--accent-border)',
                        boxShadow: '0 14px 34px rgba(0,0,0,0.52)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        minWidth: 150,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>
                        <span>本场词条</span>
                        <button
                          type="button"
                          onClick={() => setTermsOpen(false)}
                          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {accentTerms.map((b, idx) => (
                          <span key={`ma-${idx}`} style={pillStyle('accent')}>
                            {b.text}
                          </span>
                        ))}
                        {deckTerms.map((b, idx) => (
                          <span key={`md-${idx}`} style={pillStyle('deck')}>
                            {b.text}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          }
          return (
            <div
              style={{
                position: 'absolute',
                right: 'clamp(40px, 4vw, 72px)',
                top: '54.5%',
                zIndex: 12,
                pointerEvents: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 5,
              }}
            >
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  color: 'rgba(248, 244, 236, 0.88)',
                  textShadow: '0 1px 4px rgba(0,0,0,0.62)',
                  paddingRight: 2,
                }}
              >
                本场词条
              </span>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5 }}>
                {accentTerms.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    {accentTerms.map((b, idx) => (
                      <span key={`a-${idx}`} style={pillStyle('accent')}>
                        {b.text}
                      </span>
                    ))}
                  </div>
                )}
                {deckTerms.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    {deckTerms.map((b, idx) => (
                      <span key={`d-${idx}`} style={pillStyle('deck')}>
                        {b.text}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

      {/* 底部扇形手牌（手机横屏左缘预留左下角头像槽位，绝不互相压叠） */}
      {state.phase !== 'setup' && state.phase !== 'dealing' && !showSettlementDetails && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: fanBottomOffset,
            padding: isCompact
              ? '0 max(12px, env(safe-area-inset-right)) 0 max(78px, calc(env(safe-area-inset-left) + 70px))'
              : '0 24px',
            zIndex: 20,
            WebkitTapHighlightColor: 'transparent',
          }}
          onDoubleClick={() => setSelectedIds(new Set())}
        >
          <CardFan
            cards={sortedHumanHand}
            selectedIds={selectedIds}
            onChangeSelection={setSelectedIds}
            minStraightLen={state.ruleConfig.minStraightLen}
            selectedBombGlow={selectedIsBomb}
            selectedBombTier={selectedBombTier}
            dealBombTiers={dealBombTiers}
            disabled={Boolean(replayControl) || isFinished || isBottomAnimating}
          />
        </div>
      )}

      {/* 整场定局总排名（6 / 12 / 18 / 24 局打满后弹出） */}
      <AnimatePresence>
        {showSeriesPodium && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 75,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              background: 'rgba(5, 10, 10, 0.58)',
              backdropFilter: 'blur(8px)',
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              style={{
                width: 'min(540px, 95vw)',
                borderRadius: 22,
                padding: isCompact ? '16px 18px' : '24px 26px',
                background: 'var(--glass-bg-strong)',
                border: '1.5px solid var(--accent-border)',
                boxShadow: '0 28px 70px rgba(0,0,0,0.58)',
                display: 'flex',
                flexDirection: 'column',
                gap: isCompact ? 12 : 16,
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.12em' }}>
                  <Trophy size={14} color="#ffd166" /> {matchSettings.seriesLength} 局定局结算
                </div>
                <div style={{ fontSize: isCompact ? 20 : 24, fontWeight: 800, marginTop: 4 }}>
                  整场总排名
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {state.players
                  .map((p, idx) => {
                    const maxGain = scoreHistory.reduce(
                      (best, r) => Math.max(best, r.deltas[idx] ?? 0),
                      0
                    );
                    return {
                      id: p.id,
                      name: p.name.replace(/^.*?·\s*/, ''),
                      score: sessionScores[idx] ?? 0,
                      wins: sessionWins[idx] ?? 0,
                      bombs: sessionBombs[idx] ?? 0,
                      maxGain,
                    };
                  })
                  .sort((a, b) => b.score - a.score)
                  .map((row, rank) => {
                    const medal = rank === 0 ? '冠军' : rank === 1 ? '亚军' : '季军';
                    const rankColor = rank === 0 ? '#ffd166' : rank === 1 ? '#d4dae4' : '#d5a06e';
                    return (
                      <div
                        key={row.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: isCompact ? '8px 12px' : '11px 16px',
                          borderRadius: 14,
                          background: rank === 0 ? 'rgba(255, 209, 102, 0.12)' : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${rank === 0 ? 'rgba(255, 209, 102, 0.45)' : 'rgba(255,255,255,0.09)'}`,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: 999,
                              background: rank === 0 ? 'rgba(255,209,102,0.22)' : 'rgba(255,255,255,0.08)',
                              color: rankColor,
                              minWidth: 42,
                              textAlign: 'center',
                            }}
                          >
                            {medal}
                          </span>
                          <div>
                            <div style={{ fontSize: isCompact ? 13 : 15, fontWeight: 700 }}>{row.name}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                              {row.wins}胜 · {row.bombs}炸 · 最高 +{row.maxGain}
                            </div>
                          </div>
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: isCompact ? 18 : 22,
                            fontWeight: 800,
                            color: row.score < 0 ? '#e59f9f' : rankColor,
                          }}
                        >
                          {formatSignedScore(row.score)}
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  className="btn-glass"
                  style={{ padding: isCompact ? '7px 14px' : '9px 18px', fontSize: isCompact ? 12 : 13 }}
                  onClick={() => setPodiumDismissed(true)}
                >
                  查看末局余牌
                </button>
                <button
                  className="btn-glass"
                  style={{ padding: isCompact ? '7px 14px' : '9px 18px', fontSize: isCompact ? 12 : 13 }}
                  onClick={onReturnToHome}
                >
                  <Home size={13} /> 返回选区
                </button>
                <button
                  className="btn-primary"
                  disabled={isGuest}
                  style={{
                    padding: isCompact ? '8px 24px' : '10px 30px',
                    fontSize: isCompact ? 13.5 : 15,
                    fontWeight: 800,
                    ...REMATCH_BTN_STYLES[theme],
                  }}
                  onClick={onStartNewSeries}
                >
                  <RotateCcw size={14} /> {isGuest ? '等房主开场' : '再来一场'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 多局累计积分战绩弹窗 */}
      <AnimatePresence>
        {scoreBoardOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 60,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              paddingTop: isCompact ? 56 : 86,
              background: 'rgba(0,0,0,0.32)',
            }}
            onClick={() => setScoreBoardOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 'min(440px, 92vw)',
                maxHeight: '76vh',
                display: 'flex',
                flexDirection: 'column',
                borderRadius: 16,
                background: 'rgba(11, 19, 19, 0.94)',
                border: '1px solid var(--accent-border)',
                backdropFilter: 'blur(18px)',
                boxShadow: '0 22px 54px rgba(0,0,0,0.52)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '10px 14px',
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Trophy size={14} color="#ffd166" /> 多局积分战绩（共 {scoreHistory.length} 局）
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {!isGuest && (scoreHistory.length > 0 || sessionScores.some((s) => s !== 0)) && (
                    <button
                      className="btn-danger"
                      style={{ padding: '3px 8px', fontSize: 11 }}
                      onClick={onResetScores}
                    >
                      <Trash2 size={11} /> 清零
                    </button>
                  )}
                  <button className="btn-glass" style={{ padding: '3px 6px' }} onClick={() => setScoreBoardOpen(false)}>
                    <X size={13} />
                  </button>
                </div>
              </div>

              <div style={{ padding: '10px 14px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {state.players.map((p, idx) => {
                  const sc = sessionScores[idx] ?? 0;
                  const streak = sessionStreaks[idx] ?? 0;
                  const streakMult = getWinStreakMultiplier(streak, streakCfg);
                  return (
                    <div
                      key={p.id}
                      style={{
                        padding: '7px 8px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.07)',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.name.replace(/^.*?·\s*/, '')}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 800, color: sc < 0 ? '#e59f9f' : '#ffd166', marginTop: 2 }}>
                        {formatSignedScore(sc)}
                      </div>
                      {streakCfg.enabled && streak >= 2 && (
                        <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 700, color: streakMult > 1 ? '#ffd166' : '#ffb870', marginTop: 2 }}>
                          🔥{streak}{streakMult > 1 ? ` ×${streakMult}` : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div style={{ padding: '8px 14px 12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {scoreHistory.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-dim)', textAlign: 'center', padding: '18px 0' }}>
                    打完一局后这里会自动记录得分变动
                  </div>
                ) : (
                  scoreHistory.slice(0, 30).map((r, i) => (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '5px 8px',
                        borderRadius: 8,
                        background: 'rgba(255,255,255,0.03)',
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        #{scoreHistory.length - i} {r.landlordWon ? '地主胜' : '农民胜'}
                        {r.springType === 'spring' ? '·春' : r.springType === 'anti-spring' ? '·反' : ''} · {r.baseScore * r.multiplier}
                      </span>
                      <span style={{ display: 'flex', gap: 6, whiteSpace: 'nowrap' }}>
                        {r.deltas.map((d, idx) => {
                          const bonus = r.streakBonuses?.[idx] ?? 0;
                          const mult = r.streakMultipliers?.[idx] ?? 1;
                          return (
                            <span
                              key={idx}
                              title={bonus > 0 ? `含连胜×${mult}奖励 +${bonus}` : undefined}
                              style={{ color: d >= 0 ? '#ffd166' : 'rgba(220,224,232,0.68)', fontWeight: 700 }}
                            >
                              {r.names[idx]?.slice(0, 1) || idx}:{formatSignedScore(d)}
                              {bonus > 0 ? '🔥' : ''}
                            </span>
                          );
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 嵌入桌面的单行精简记牌条（位于两家出牌区下方、操作按钮上方的居中留白带，互不遮挡） */}
      <AnimatePresence>
        {trackerOpen && state.phase !== 'setup' && (
          <div
            style={{
              position: 'fixed',
              bottom: handTopFromBottom + (isCompact ? 48 : 92),
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              zIndex: 45,
              pointerEvents: 'none',
              padding: '0 16px',
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              style={{
                position: 'relative',
                width: isCompact ? 'min(620px, 92vw)' : 'min(740px, calc(100vw - 280px))',
                pointerEvents: 'auto',
                borderRadius: 12,
                background: 'rgba(10, 16, 18, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                backdropFilter: 'blur(12px)',
                boxShadow: '0 10px 28px rgba(0,0,0,0.38)',
                padding: '7px 26px 6px 10px',
              }}
            >
              <button
                type="button"
                onClick={() => setTrackerOpen(false)}
                title="收起记牌器"
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: 'rgba(0,0,0,0.28)',
                  color: 'rgba(243,241,235,0.72)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <X size={10} />
              </button>
              <DiscardMatrixView state={state} revealHands={effectiveReveal} layout="horizontal" localSeat={localSeat} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
