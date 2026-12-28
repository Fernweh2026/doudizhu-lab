import React, { useEffect, useMemo, useState } from 'react';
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
  Maximize2,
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
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { getSortedHints } from '../ai/aiPlayer';
import { sortCardsByRank } from '../engine/deck';
import { previewPatternLabel } from '../engine/gameEngine';
import { Card, GameState, MatchSettings, ScoreRoundRecord, ThemeId } from '../engine/types';
import { MUSIC_STYLE_LABELS, MusicStyle, playCardDeal, playSelectTick } from '../utils/sound';
import { CardFan, computeCardFanMetrics } from './CardFan';
import { DiscardMatrixView } from './DiscardMatrixView';
import { CardBack, PlayingCard } from './PlayingCard';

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
  onExit: () => void;
}

export interface GameTableProps {
  state: GameState;
  theme: ThemeId;
  musicStyle: MusicStyle;
  muted: boolean;
  revealHands: boolean;
  localSeat?: number;
  multiplayerRoomCode?: string | null;
  isMultiplayer?: boolean;
  isGuest?: boolean;
  isNativeApp?: boolean;
  matchSettings: MatchSettings;
  seriesRoundIndex: number;
  seriesComplete: boolean;
  sessionScores: number[];
  sessionWins: number[];
  sessionBombs: number[];
  scoreHistory: ScoreRoundRecord[];
  replayControl?: ReplayControlProps | null;
  onTrackerOpenRef?: React.MutableRefObject<((open: boolean) => void) | null>;
  onResetScores: () => void;
  onStartNewSeries: () => void;
  onReturnToHome: () => void;
  onCycleTheme: () => void;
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
  emerald: '墨玉绿',
  indigo: '深靛青',
  charcoal: '暖炭灰',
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
  charcoal: {
    background: 'linear-gradient(135deg, #e5c694 0%, #b58c52 100%)',
    borderColor: 'rgba(242, 216, 172, 0.76)',
    color: '#1c1409',
    boxShadow: '0 10px 28px rgba(181, 140, 82, 0.42), inset 0 1px 0 rgba(255,255,255,0.45)',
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
  charcoal: {
    background: 'linear-gradient(135deg, rgba(130, 102, 66, 0.92), rgba(84, 64, 42, 0.92))',
    borderColor: '#e6c99e',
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
  muted,
  revealHands,
  localSeat = 0,
  multiplayerRoomCode = null,
  isMultiplayer = false,
  isGuest = false,
  isNativeApp = false,
  matchSettings,
  seriesRoundIndex,
  seriesComplete,
  sessionScores,
  sessionWins,
  sessionBombs,
  scoreHistory,
  replayControl = null,
  onTrackerOpenRef,
  onResetScores,
  onStartNewSeries,
  onReturnToHome,
  onCycleTheme,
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
  const [shakeKey, setShakeKey] = useState(0);
  const [toastBanner, setToastBanner] = useState<GameState['lastBanner']>(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [scoreBoardOpen, setScoreBoardOpen] = useState(false);
  const [podiumDismissed, setPodiumDismissed] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const isSeriesMode = matchSettings.mode === 'series';

  useEffect(() => {
    if (!seriesComplete) setPodiumDismissed(false);
  }, [seriesComplete, state.dealSeed]);

  useEffect(() => {
    if (onTrackerOpenRef) {
      onTrackerOpenRef.current = (open: boolean) => {
        setTrackerOpen(open);
        if (!open) setScoreBoardOpen(false);
      };
    }
    return () => {
      if (onTrackerOpenRef) onTrackerOpenRef.current = null;
    };
  }, [onTrackerOpenRef]);

  // 联机模式下强制禁止查看所有人手牌，记牌器允许私自打开
  const effectiveReveal = isMultiplayer ? false : revealHands;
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

  // 默认始终按点数自动码牌
  const sortedHumanHand = useMemo(() => sortCardsByRank(human.hand), [human.hand]);
  const fanMetrics = useMemo(
    () => computeCardFanMetrics(viewport.w, viewport.h, sortedHumanHand.length),
    [viewport.w, viewport.h, sortedHumanHand.length]
  );

  // 计算手牌顶部距离屏幕底边的像素高度，用于精准锚定控制栏和出牌区（杜绝遮挡）
  const fanBottomOffset = isCompact ? 4 : 10;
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

  // 流动发牌阶段：自动播完弧线派牌动画
  useEffect(() => {
    if (state.phase !== 'dealing') return;
    let count = 0;
    const snd = window.setInterval(() => {
      count++;
      if (count <= 9) playCardDeal();
    }, 95);
    const timer = window.setTimeout(() => {
      onFinishDealing();
    }, 1000);
    return () => {
      window.clearInterval(snd);
      window.clearTimeout(timer);
    };
  }, [state.phase, state.dealSeed, onFinishDealing]);

  // 牌型横幅 + 炸弹轻震反馈（结算阶段由专属胜负徽章接管，避免重叠）
  useEffect(() => {
    if (!state.lastBanner) return;
    if (state.phase === 'finished') {
      setToastBanner(null);
      return;
    }
    setToastBanner(state.lastBanner);
    if (state.lastBanner.tone === 'crimson' || state.lastBanner.tone === 'gold') {
      if (state.phase === 'playing') setShakeKey((k) => k + 1);
    }
    const timer = window.setTimeout(() => setToastBanner(null), 1650);
    return () => window.clearTimeout(timer);
  }, [state.lastBanner?.id, state.phase]);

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

  const isMyBidTurn = state.phase === 'bidding' && state.biddingTurn === humanSeat;
  const isMyPlayTurn = state.phase === 'playing' && state.currentTurn === humanSeat;
  const canPass = isMyPlayTurn && state.lastPlay !== null && state.lastPlay.playerId !== humanSeat;
  const isFinished = state.phase === 'finished' && state.winnerId !== null;
  const showSeriesPodium = !replayControl && seriesComplete && !podiumDismissed;

  // 打牌 / 叫地主倒计时（地主首手出牌自动 +5 秒）
  const timerEnabled = matchSettings.turnTimerSeconds > 0 && !replayControl;
  const isLandlordOpening = isMyPlayTurn && state.playCount === 0 && human.isLandlord;
  const turnBudgetSeconds = timerEnabled
    ? matchSettings.turnTimerSeconds + (isLandlordOpening ? 5 : 0)
    : 0;

  useEffect(() => {
    if (!timerEnabled || (!isMyBidTurn && !isMyPlayTurn)) {
      setTimeLeft(null);
      return;
    }
    setTimeLeft(turnBudgetSeconds);
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    timerEnabled,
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
    if (timeLeft !== 0 || !timerEnabled) return;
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
  }, [timeLeft, timerEnabled, isMyBidTurn, isMyPlayTurn, canPass, state, humanSeat, onBid, onPass, onPlay]);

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
          gap: 4,
          padding: isCompact ? '3px 8px' : '4px 10px',
          borderRadius: 999,
          fontFamily: 'var(--font-mono)',
          fontSize: isCompact ? 11.5 : 13,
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
        <Clock size={isCompact ? 12 : 13} />
        <span>{timeLeft}s</span>
      </motion.div>
    );
  };

  const handleHint = () => {
    const hints = getSortedHints(state, humanSeat);
    if (hints.length === 0) {
      if (canPass) {
        setSelectedIds(new Set());
        onPass();
      }
      return;
    }
    const chosen = hints[hintIndex % hints.length];
    playSelectTick();
    setSelectedIds(new Set(chosen.cards.map((c) => c.id)));
    setHintIndex((i) => i + 1);
  };

  const dealTargets = [
    { x: 0, y: 200, rot: -5 },
    { x: 320, y: -30, rot: 16 },
    { x: -320, y: -30, rot: -16 },
  ];

  // 剩余牌渲染（桌面结算摊牌使用大号 sm 卡片清晰舒展，紧凑模式与明牌透视保持整齐）
  const renderMiniHandRows = (
    cards: Card[],
    align: 'left' | 'right',
    rowSize = 10,
    isSettlement = false
  ) => {
    const sorted = sortCardsByRank(cards);
    const cardSize: 'xs' | 'sm' = isSettlement && !isCompact ? 'sm' : 'xs';
    const overlap = cardSize === 'sm' ? -27 : isCompact ? -21 : -20;
    const rows: Card[][] = [];
    for (let i = 0; i < sorted.length; i += rowSize) {
      rows.push(sorted.slice(i, i + rowSize));
    }
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: cardSize === 'sm' ? 6 : isCompact ? 3 : 4,
          alignItems: align === 'right' ? 'flex-end' : 'flex-start',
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
    );
  };

  const renderScoreDelta = (delta: number | undefined, size: 'sm' | 'lg' = 'lg') => {
    if (delta === undefined) return null;
    const positive = delta >= 0;
    return (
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
    );
  };

  const renderOpponentSeat = (player: typeof rightAi, side: 'left' | 'right') => {
    const isActive =
      (state.phase === 'bidding' && state.biddingTurn === player.id) ||
      (state.phase === 'playing' && state.currentTurn === player.id);
    const totalScore = sessionScores[player.id] ?? 0;
    const delta = isFinished ? state.lastScoreDeltas?.[player.id] : undefined;
    const shortName = player.name.replace(/^.*?·\s*/, '');
    const showBubble = !isFinished && Boolean(player.lastAction);
    const showPlayed = !isFinished && player.lastCards.length > 0;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          flexDirection: side === 'right' ? 'row-reverse' : 'row',
          gap: isCompact ? 8 : 14,
          position: 'relative',
        }}
      >
        {/* 仿 JJ：垂直紧凑头像卡（头像 + 名字 + 累计积分 + 剩张角标） */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: isCompact ? 2 : 4,
            width: isCompact ? 60 : 78,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: isCompact ? 42 : 54,
              height: isCompact ? 42 : 54,
              borderRadius: isCompact ? 11 : 14,
              background: player.isLandlord
                ? 'linear-gradient(145deg, #ecc977, #a87b2d)'
                : 'linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0.06))',
              border: `2px solid ${
                isActive ? '#ffd166' : player.isLandlord ? 'rgba(255,216,120,0.85)' : 'var(--glass-border)'
              }`,
              color: player.isLandlord ? '#18140d' : 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: isCompact ? 15 : 19,
              boxShadow: isActive
                ? '0 0 20px rgba(255, 209, 102, 0.45)'
                : '0 8px 20px rgba(0,0,0,0.32)',
              transition: 'all 0.2s ease',
            }}
          >
            {player.isLandlord ? <Crown size={isCompact ? 20 : 25} /> : shortName.slice(0, 1)}

            {/* 剩余牌数小徽章（贴在头像内侧下角，直观不占地） */}
            {state.phase !== 'setup' && state.phase !== 'dealing' && !isFinished && (
              <div
                style={{
                  position: 'absolute',
                  bottom: -4,
                  [side === 'left' ? 'right' : 'left']: -6,
                  minWidth: isCompact ? 18 : 22,
                  height: isCompact ? 16 : 18,
                  padding: '0 4px',
                  borderRadius: 6,
                  background: player.hand.length <= 2 ? '#b92d35' : 'rgba(12, 22, 22, 0.94)',
                  border: `1px solid ${player.hand.length <= 2 ? '#ff9f9f' : 'var(--accent-border)'}`,
                  color: player.hand.length <= 2 ? '#fff' : 'var(--accent)',
                  fontSize: isCompact ? 10 : 11,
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
              fontSize: isCompact ? 10.5 : 12,
              fontWeight: 600,
              color: 'var(--text-main)',
              whiteSpace: 'nowrap',
              maxWidth: isCompact ? 68 : 92,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              textShadow: '0 1px 4px rgba(0,0,0,0.55)',
            }}
          >
            {isCompact ? shortName : player.name}
          </div>

          {/* 累计总积分（仅定局模式显示，仿 JJ 头像正下方金色数字） */}
          {isSeriesMode && (
            <div
              style={{
                fontSize: isCompact ? 10.5 : 12,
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
        </div>

        {/* 头像内侧：气泡 / 打出的牌 / 结算余牌与得分 / 明牌 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: side === 'right' ? 'flex-end' : 'flex-start',
            gap: isCompact ? 4 : 6,
            paddingTop: 2,
          }}
        >
          {/* 结算态：定局模式展示 +/- 分数，自由模式只舒展展示剩余牌 */}
          {isFinished ? (
            <>
              {isSeriesMode && renderScoreDelta(delta)}
              {player.hand.length > 0 && renderMiniHandRows(player.hand, side, isCompact ? 9 : 10, true)}
            </>
          ) : (
            <>
              {/* 气泡 + 打出的牌 */}
              <AnimatePresence mode="wait">
                {showBubble && (
                  <motion.div
                    key={`${player.id}-${player.lastAction}-${player.lastCards.map((c) => c.id).join(',')}`}
                    initial={{ opacity: 0, scale: 0.9, x: side === 'left' ? -8 : 8 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
                    transition={{ duration: 0.15 }}
                    style={{
                      padding: isCompact ? '3px 9px' : '4px 12px',
                      borderRadius: 999,
                      fontSize: isCompact ? 11 : 12,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      background:
                        player.lastAction === '不出' || player.lastAction === '不叫' || player.lastAction === '不抢'
                          ? 'rgba(255,255,255,0.12)'
                          : 'rgba(244, 232, 198, 0.92)',
                      color:
                        player.lastAction === '不出' || player.lastAction === '不叫' || player.lastAction === '不抢'
                          ? 'var(--text-main)'
                          : '#3a2b0d',
                      border: `1px solid ${
                        player.lastAction === '不出' || player.lastAction === '不叫' || player.lastAction === '不抢'
                          ? 'rgba(255,255,255,0.22)'
                          : 'rgba(216,183,116,0.9)'
                      }`,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
                    }}
                  >
                    {player.lastAction}
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="popLayout">
                {showPlayed && (
                  <motion.div
                    key={`played-${player.id}-${player.lastCards.map((c) => c.id).join(',')}`}
                    initial={{ opacity: 0, scale: 0.88, x: side === 'left' ? -20 : 20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    style={{ display: 'flex' }}
                  >
                    {player.lastCards.map((c, idx) => (
                      <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -20 : -40, zIndex: idx }}>
                        <PlayingCard card={c} size={isCompact ? 'xs' : 'md'} />
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {effectiveReveal && state.phase !== 'dealing' && state.phase !== 'setup' && (
                <div style={{ marginTop: 2 }}>{renderMiniHandRows(player.hand, side, 12)}</div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const humanTotalScore = sessionScores[humanSeat] ?? 0;
  const humanDelta = isFinished ? state.lastScoreDeltas?.[humanSeat] : undefined;
  const humanShortName = human.name.replace(/^.*?·\s*/, '');

  return (
    <div
      key={shakeKey}
      className={`felt-stage ${
        state.lastBanner &&
        (state.lastBanner.tone === 'crimson' || state.lastBanner.tone === 'gold') &&
        state.phase === 'playing'
          ? 'shake'
          : ''
      }`}
    >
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
            : '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isCompact ? 6 : 10,
          pointerEvents: 'none',
        }}
      >
        {/* 左侧：返回实验台 + 一键快速下一局 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 4 : 6, pointerEvents: 'auto', flexShrink: 0 }}>
          <button
            className="btn-glass"
            style={{ padding: isCompact ? '4px 8px' : '5px 11px', fontSize: isCompact ? 11 : 12, fontWeight: 600 }}
            onClick={onOpenSetup}
            title="回到开局配置大厅"
          >
            实验台
          </button>
          {!replayControl && state.phase !== 'setup' && (
            <button
              className="btn-glass"
              disabled={isGuest}
              style={{
                padding: isCompact ? '4px 8px' : '5px 11px',
                fontSize: isCompact ? 11 : 12,
                fontWeight: 600,
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
              onClick={onRedeal}
              title={isGuest ? '联机模式由房主控制开下一局' : '立即重开 / 快速下一局'}
            >
              <RotateCcw size={isCompact ? 11 : 12} />
              <span>下一局</span>
            </button>
          )}
        </div>

        {/* 右侧控制按钮 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 3.5 : 5, pointerEvents: 'auto', flexShrink: 0 }}>
          <button
            className="btn-glass"
            style={{
              padding: isCompact ? '4px 6.5px' : '5px 10px',
              fontSize: isCompact ? 11 : 12,
              borderColor: multiplayerRoomCode ? 'var(--accent-border)' : undefined,
              color: multiplayerRoomCode ? 'var(--accent)' : undefined,
            }}
            onClick={onOpenMultiplayer}
            title="4 位房间码联机"
          >
            <Wifi size={13} />
            {!isCompact && <span>{multiplayerRoomCode ? `房 ${multiplayerRoomCode}` : '联机'}</span>}
          </button>
          <button
            className="btn-glass"
            style={{
              padding: isCompact ? '4px 6.5px' : '5px 10px',
              fontSize: isCompact ? 11 : 12,
              borderColor: replayControl ? 'var(--accent-border)' : undefined,
              color: replayControl ? 'var(--accent)' : undefined,
            }}
            onClick={onOpenReplayList}
            title="历史对局与回放"
          >
            <History size={13} />
            {!isCompact && <span>回放</span>}
          </button>
          <button
            className={trackerOpen ? 'btn-primary' : 'btn-glass'}
            style={{ padding: isCompact ? '4px 6.5px' : '5px 10px', fontSize: isCompact ? 11 : 12 }}
            onClick={() => setTrackerOpen((v) => !v)}
            title="实时记牌器"
          >
            <LayoutGrid size={13} />
            {!isCompact && <span>记牌器</span>}
          </button>
          {!isMultiplayer && (
            <button
              className="btn-glass"
              style={{ padding: isCompact ? '4px 6.5px' : '5px 10px', fontSize: isCompact ? 11 : 12 }}
              onClick={onToggleReveal}
              title="明牌透视调试"
            >
              {revealHands ? <EyeOff size={13} /> : <Eye size={13} />}
              {!isCompact && <span>{revealHands ? '隐藏' : '明牌'}</span>}
            </button>
          )}
          {!isMultiplayer && (
            <button
              className="btn-glass"
              style={{ padding: isCompact ? '4px 6.5px' : '5px 10px', fontSize: isCompact ? 11 : 12 }}
              disabled={state.history.length === 0}
              onClick={onUndo}
              title="悔牌"
            >
              <Undo2 size={13} />
            </button>
          )}
          <button
            className="btn-glass"
            style={{ padding: isCompact ? '4px 6.5px' : '5px 10px', fontSize: isCompact ? 11 : 12 }}
            onClick={onCycleTheme}
            title={`桌布主题：${THEME_NAMES[theme]}`}
          >
            <Palette size={13} />
            {!isCompact && <span>{THEME_NAMES[theme]}</span>}
          </button>
          <button
            className="btn-glass"
            style={{
              padding: isCompact ? '4px 6.5px' : '5px 10px',
              fontSize: isCompact ? 11 : 12,
              borderColor: musicStyle !== 'off' ? 'var(--accent-border)' : undefined,
              color: musicStyle !== 'off' ? 'var(--accent)' : undefined,
            }}
            onClick={onCycleMusic}
            title={`背景音乐：${MUSIC_STYLE_LABELS[musicStyle]}`}
          >
            <Music size={13} />
            {!isCompact && <span>{MUSIC_STYLE_LABELS[musicStyle]}</span>}
          </button>
          <button
            className="btn-glass"
            style={{ padding: isCompact ? '4px 6.5px' : '5px 10px', fontSize: isCompact ? 11 : 12 }}
            onClick={onToggleMute}
            title="静音开关"
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          {!isNativeApp && (
            <button
              className="btn-glass"
              style={{
                padding: isCompact ? '4px 6.5px' : '5px 10px',
                fontSize: isCompact ? 11 : 12,
                borderColor: isFullscreen ? 'var(--accent-border)' : undefined,
                color: isFullscreen ? 'var(--accent)' : undefined,
              }}
              onClick={toggleFullscreen}
              title={isFullscreen ? '退出全屏' : '全屏'}
            >
              {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          )}
          <button
            className="btn-primary"
            style={{ padding: isCompact ? '4px 9px' : '5px 13px', fontSize: isCompact ? 11 : 12 }}
            onClick={onOpenDrawer}
          >
            <SlidersHorizontal size={12} /> {isCompact ? '规则' : '规则面板'}
          </button>
        </div>
      </header>

      {/* 顶部中央：仿 JJ「基数 · 倍数 · 场分」胶囊 + 地主底牌（无冗余文字） */}
      <div
        style={{
          position: 'absolute',
          top: isCompact ? 32 : 48,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 18,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isCompact ? 3 : 6,
        }}
      >
        {/* 可点击打开本场计分板（自由模式隐藏积分条，保持简洁） */}
        {isSeriesMode && (
          <button
            type="button"
            onClick={() => setScoreBoardOpen((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: isCompact ? 7 : 11,
              padding: isCompact ? '2px 10px' : '4px 14px',
              borderRadius: 999,
              border: '1px solid var(--accent-border)',
              background: 'rgba(10, 18, 18, 0.72)',
              backdropFilter: 'blur(10px)',
              cursor: 'pointer',
              fontSize: isCompact ? 10.5 : 12,
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-main)',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
            }}
            title="点击查看本场积分战绩"
          >
            <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
              {Math.min(seriesRoundIndex + (isFinished ? 0 : 1), matchSettings.seriesLength)}/{matchSettings.seriesLength}局
            </span>
            <span>
              基数:<strong style={{ color: '#ffd166', marginLeft: 3 }}>{state.baseScore}</strong>
            </span>
            <span>
              倍数:<strong style={{ color: '#ffd166', marginLeft: 3 }}>{state.multiplier}</strong>
            </span>
            <span>
              场分:<strong style={{ color: 'var(--accent)', marginLeft: 3 }}>{tableStake}</strong>
            </span>
            {!isCompact && scoreHistory.length > 0 && (
              <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Trophy size={11} color="#ffd166" />
              </span>
            )}
          </button>
        )}

        {/* 底牌 */}
        <div
          style={{
            display: 'flex',
            gap: isCompact ? 3 : 7,
            padding: isCompact ? '2px 5px' : '6px 10px',
            borderRadius: isCompact ? 9 : 14,
            background: 'rgba(0,0,0,0.24)',
            border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(8px)',
          }}
        >
          {state.bottomCards.length === 0
            ? Array.from({ length: 3 }).map((_, i) => (
                <CardBack key={i} width={isCompact ? 26 : 48} height={isCompact ? 36 : 68} />
              ))
            : state.bottomCards.map((c, idx) =>
                state.landlordId === null ? (
                  <CardBack key={c.id} width={isCompact ? 26 : 48} height={isCompact ? 36 : 68} />
                ) : (
                  <motion.div
                    key={c.id}
                    initial={{ rotateY: 90, opacity: 0.4, scale: 0.9 }}
                    animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.06, duration: 0.28 }}
                  >
                    <PlayingCard card={c} size={isCompact ? 'xs' : 'sm'} />
                  </motion.div>
                )
              )}
        </div>
      </div>

      {/* 左右对手座位（仿 JJ 高位布局，内侧展示气泡/出牌/结算分数） */}
      <div
        style={{
          position: 'absolute',
          top: isCompact ? 42 : 124,
          left: isCompact ? 'max(10px, env(safe-area-inset-left))' : 28,
          right: isCompact ? 'max(10px, env(safe-area-inset-right))' : 28,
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
            <CardBack width={60} height={84} style={{ position: 'relative', zIndex: 2 }} />
            {Array.from({ length: 16 }).map((_, i) => {
              const target = dealTargets[i % 3];
              return (
                <motion.div
                  key={i}
                  initial={{ x: 0, y: 0, rotate: 0, scale: 0.9, opacity: 0 }}
                  animate={{
                    x: target.x + ((i % 5) - 2) * 8,
                    y: target.y + ((i % 3) - 1) * 6,
                    rotate: target.rot,
                    scale: 0.68,
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    duration: 0.48,
                    delay: i * 0.036,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ position: 'absolute' }}
                >
                  <CardBack width={52} height={74} />
                </motion.div>
              );
            })}
          </div>
        )}
      </AnimatePresence>

      {/* 牌型瞬时横幅（外层纯 flex 居中，绝不遮挡底部出牌区） */}
      <AnimatePresence>
        {toastBanner && (
          <div
            style={{
              position: 'fixed',
              top: isCompact ? 98 : 172,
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
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              style={{
                padding: isCompact ? '4px 14px' : '6px 18px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
                fontSize:
                  toastBanner.tone === 'crimson' || toastBanner.tone === 'gold'
                    ? isCompact
                      ? 14
                      : 17
                    : 12,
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

      {/* 自己刚打出的牌（纯净无文字遮挡，位于牌桌中央偏下，远离右侧操作按钮） */}
      {!isFinished && (
        <div
          style={{
            position: 'absolute',
            bottom: handTopFromBottom + (isCompact ? 46 : 70),
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            minHeight: isCompact ? 52 : 74,
            zIndex: 13,
            pointerEvents: 'none',
          }}
        >
          <AnimatePresence mode="popLayout">
            {human.lastCards.length > 0 && (
              <motion.div
                key={`human-played-${human.lastCards.map((c) => c.id).join(',')}`}
                initial={{ opacity: 0, y: 20, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{ display: 'flex' }}
              >
                {human.lastCards.map((c, idx) => (
                  <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -18 : -38, zIndex: idx }}>
                    <PlayingCard card={c} size={isCompact ? 'xs' : 'md'} />
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* 自己的「不出」气泡（仅在不出且非结算态短暂出现在左下中央，绝不盖住牌） */}
      <AnimatePresence>
        {!isFinished && human.lastAction === '不出' && human.lastCards.length === 0 && (
          <motion.div
            key={`human-pass-${state.round}-${state.passCount}`}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            style={{
              position: 'absolute',
              bottom: handTopFromBottom + (isCompact ? 48 : 74),
              left: '50%',
              transform: 'translateX(-50%)',
              padding: isCompact ? '3px 12px' : '5px 15px',
              borderRadius: 999,
              fontSize: isCompact ? 11.5 : 13,
              fontWeight: 700,
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: 'var(--text-main)',
              zIndex: 13,
              pointerEvents: 'none',
            }}
          >
            不出
          </motion.div>
        )}
      </AnimatePresence>

      {/* 结算态：中央上方简洁胜负横幅（不遮盖牌桌与三家余牌） */}
      <AnimatePresence>
        {!replayControl && isFinished && state.winnerId !== null && (
          <div
            style={{
              position: 'fixed',
              top: isCompact ? 98 : 178,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              zIndex: 35,
              pointerEvents: 'none',
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.85, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: isCompact ? 10 : 14,
                padding: isCompact ? '6px 18px' : '10px 26px',
                borderRadius: 999,
                background: state.players[state.winnerId].isLandlord
                  ? 'linear-gradient(135deg, rgba(168, 118, 28, 0.92), rgba(108, 72, 16, 0.92))'
                  : FARMER_WIN_BANNER_STYLES[theme].background,
                border: `1.5px solid ${
                  state.players[state.winnerId].isLandlord
                    ? '#ffd97d'
                    : FARMER_WIN_BANNER_STYLES[theme].borderColor
                }`,
                boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
              }}
            >
              <span style={{ fontSize: isCompact ? 16 : 22, fontWeight: 800, color: '#fff', letterSpacing: '0.06em' }}>
                {state.players[state.winnerId].isLandlord ? '地主胜' : '农民胜'}
              </span>
              {state.springType && (
                <span
                  style={{
                    fontSize: isCompact ? 10.5 : 12,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.2)',
                    color: '#ffe8a3',
                  }}
                >
                  {state.springType === 'spring' ? '春天 ×2' : '反春 ×2'}
                </span>
              )}
              <span style={{ fontSize: isCompact ? 11 : 12.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.88)' }}>
                R{state.round} · {state.firstBombRound ? `首炸R${state.firstBombRound}` : '无炸'}{isSeriesMode ? ` · ${tableStake}分` : ''}
              </span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 叫地主 / 抢地主 / 回放控制条（居中位于手牌正上方） */}
      {(replayControl || isMyBidTurn || isFinished) && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: isFinished ? (isCompact ? 24 : 46) : handTopFromBottom + (isCompact ? 6 : 16),
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: isCompact ? 8 : 12,
            zIndex: 28,
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 8 : 12, pointerEvents: 'auto', flexWrap: 'wrap', justifyContent: 'center' }}>
            {replayControl ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: isCompact ? '5px 10px' : '7px 14px',
                  borderRadius: 999,
                  background: 'var(--glass-bg-strong)',
                  border: '1px solid var(--accent-border)',
                  backdropFilter: 'blur(16px)',
                  boxShadow: '0 12px 32px rgba(0,0,0,0.4)',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  maxWidth: '95vw',
                }}
              >
                <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  回放 · {replayControl.presetName}
                </span>
                <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step <= 0} onClick={() => replayControl.onSeek(0)}>
                  <SkipBack size={13} />
                </button>
                <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step <= 0} onClick={() => replayControl.onSeek(replayControl.step - 1)}>
                  <ChevronLeft size={14} />
                </button>
                <button className="btn-primary" style={{ padding: '5px 12px', fontSize: 12 }} onClick={replayControl.onTogglePlay}>
                  {replayControl.isPlaying ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
                  <span>{replayControl.isPlaying ? '暂停' : '播放'}</span>
                </button>
                <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step >= replayControl.totalSteps} onClick={() => replayControl.onSeek(replayControl.step + 1)}>
                  <ChevronRight size={14} />
                </button>
                <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step >= replayControl.totalSteps} onClick={() => replayControl.onSeek(replayControl.totalSteps)}>
                  <SkipForward size={13} />
                </button>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: isCompact ? 110 : 150 }}>
                  <input
                    type="range"
                    min={0}
                    max={replayControl.totalSteps}
                    value={replayControl.step}
                    onChange={(e) => replayControl.onSeek(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#d8b774', cursor: 'pointer' }}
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
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', minWidth: 42, textAlign: 'center' }}>
                  {replayControl.step}/{replayControl.totalSteps}
                </span>
                <button className="btn-glass" style={{ padding: '4px 8px', fontSize: 11, fontFamily: 'var(--font-mono)' }} onClick={replayControl.onCycleSpeed}>
                  {replayControl.speed}×
                </button>
                <button className="btn-danger" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={replayControl.onExit}>
                  退出回放
                </button>
              </div>
            ) : isFinished ? (
              /* 仿 JJ 结算底部大按钮：一键「再来一局」 */
              <>
                {renderTimerClock()}
                <button
                  className="btn-glass"
                  style={{ padding: isCompact ? '7px 14px' : '10px 18px', fontSize: isCompact ? 12 : 13.5 }}
                  onClick={onOpenSetup}
                >
                  调整配置
                </button>
                <button
                  className="btn-primary"
                  disabled={isGuest}
                  style={{
                    padding: isCompact ? '9px 30px' : '12px 42px',
                    fontSize: isCompact ? 15 : 18,
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    ...REMATCH_BTN_STYLES[theme],
                  }}
                  onClick={seriesComplete ? () => setPodiumDismissed(false) : onRedeal}
                  title={seriesComplete ? '打开整场总排名领奖台' : isGuest ? '等待房主开启下一局' : '立即开始下一局'}
                >
                  {seriesComplete ? <Trophy size={isCompact ? 15 : 18} /> : <RotateCcw size={isCompact ? 15 : 18} />}
                  <span>{seriesComplete ? '查看总排名' : isGuest ? '等房主开局' : '再来一局'}</span>
                </button>
                <button
                  className="btn-glass"
                  style={{ padding: isCompact ? '7px 14px' : '10px 18px', fontSize: isCompact ? 12 : 13.5 }}
                  onClick={onOpenReplayList}
                >
                  <History size={13} /> 回放
                </button>
              </>
            ) : (
              <>
                {renderTimerClock()}
                <button
                  className="btn-glass"
                  style={{
                    padding: isCompact ? '6px 20px' : '9px 28px',
                    fontSize: isCompact ? 13 : 15,
                    fontWeight: 700,
                    background: 'rgba(201, 74, 74, 0.82)',
                    borderColor: 'rgba(255, 156, 156, 0.65)',
                    color: '#fff',
                  }}
                  onClick={() => onBid(false)}
                >
                  {state.biddingStep === 'call' ? '不叫' : '不抢'}
                </button>
                <button
                  className="btn-primary"
                  style={{
                    padding: isCompact ? '6px 22px' : '9px 30px',
                    fontSize: isCompact ? 13 : 15,
                    fontWeight: 700,
                  }}
                  onClick={() => onBid(true)}
                >
                  {state.biddingStep === 'call' ? '叫地主' : '抢地主'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 右侧出牌控制条（单行靠右，绝不遮挡中央自己打出的牌！） */}
      {!replayControl && !isFinished && state.phase === 'playing' && (isMyPlayTurn || selectedIds.size > 0) && (
        <div
          style={{
            position: 'absolute',
            right: isCompact ? 'max(10px, env(safe-area-inset-right))' : 30,
            bottom: handTopFromBottom + (isCompact ? 4 : 10),
            display: 'flex',
            alignItems: 'center',
            gap: isCompact ? 5 : 8,
            zIndex: 28,
            flexWrap: 'nowrap',
          }}
        >
          {/* 仅在选中且非法或有效时，紧凑内联在按钮左侧 */}
          {renderTimerClock()}
          {preview && (
            <span
              style={{
                fontSize: isCompact ? 10 : 11.5,
                padding: isCompact ? '2px 7px' : '4px 10px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
                maxWidth: isCompact ? 130 : 210,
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
          )}

          {selectedIds.size > 0 && (
            <button
              className="btn-glass"
              style={{
                padding: isCompact ? '5px 9px' : '7px 14px',
                fontSize: isCompact ? 11.5 : 13,
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
              onClick={() => {
                playSelectTick();
                setSelectedIds(new Set());
              }}
              title="取消已选中的牌"
            >
              <RotateCw size={isCompact ? 11 : 13} style={{ transform: 'scaleX(-1)' }} />
              <span>取消</span>
            </button>
          )}

          {isMyPlayTurn && (
            <>
              <button
                className="btn-glass"
                style={{ padding: isCompact ? '5px 11px' : '8px 16px', fontSize: isCompact ? 12 : 13.5, fontWeight: 600 }}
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
                style={{ padding: isCompact ? '5px 10px' : '8px 15px', fontSize: isCompact ? 12 : 13.5, fontWeight: 600 }}
                onClick={handleHint}
              >
                <Lightbulb size={isCompact ? 12 : 14} /> 提示
              </button>
              <button
                className="btn-primary"
                style={{ padding: isCompact ? '5px 14px' : '8px 22px', fontSize: isCompact ? 12.5 : 14, fontWeight: 700 }}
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
      )}

      {/* 左下角：自己的头像（与两家同尺寸）+ 结算时得分与大号余牌直接紧贴头像右侧 */}
      {state.phase !== 'setup' && (
        <div
          style={{
            position: 'absolute',
            left: isCompact ? 'max(10px, env(safe-area-inset-left))' : 28,
            bottom: isFinished ? (isCompact ? 74 : 118) : handTopFromBottom + (isCompact ? 4 : 10),
            display: 'flex',
            alignItems: isFinished ? 'flex-start' : 'center',
            gap: isCompact ? 8 : 14,
            zIndex: 22,
            pointerEvents: 'none',
          }}
        >
          {/* 头像 + 名字 + 累计分（与左右对手完全统一尺寸与排版） */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: isCompact ? 2 : 4,
              width: isCompact ? 60 : 78,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: isCompact ? 42 : 54,
                height: isCompact ? 42 : 54,
                borderRadius: isCompact ? 11 : 14,
                background: human.isLandlord
                  ? 'linear-gradient(145deg, #ecc977, #a87b2d)'
                  : 'linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0.06))',
                border: `2px solid ${
                  isMyBidTurn || isMyPlayTurn
                    ? '#ffd166'
                    : human.isLandlord
                    ? 'rgba(255,216,120,0.85)'
                    : 'rgba(255,255,255,0.22)'
                }`,
                color: human.isLandlord ? '#18140d' : '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: isCompact ? 15 : 19,
                boxShadow:
                  isMyBidTurn || isMyPlayTurn
                    ? '0 0 20px rgba(255,209,102,0.45)'
                    : '0 8px 20px rgba(0,0,0,0.32)',
                flexShrink: 0,
              }}
            >
              {human.isLandlord ? <Crown size={isCompact ? 20 : 25} /> : humanShortName.slice(0, 1)}

              {/* 剩余牌数小徽章（统一贴在自己头像右下角，与左右两家完全一致） */}
              {state.phase !== 'dealing' && !isFinished && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: -4,
                    right: -6,
                    minWidth: isCompact ? 18 : 22,
                    height: isCompact ? 16 : 18,
                    padding: '0 4px',
                    borderRadius: 6,
                    background: human.hand.length <= 2 ? '#b92d35' : 'rgba(12, 22, 22, 0.94)',
                    border: `1px solid ${human.hand.length <= 2 ? '#ff9f9f' : 'var(--accent-border)'}`,
                    color: human.hand.length <= 2 ? '#fff' : 'var(--accent)',
                    fontSize: isCompact ? 10 : 11,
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
                fontSize: isCompact ? 10.5 : 12,
                fontWeight: 600,
                color: 'var(--text-main)',
                whiteSpace: 'nowrap',
                textShadow: '0 1px 4px rgba(0,0,0,0.6)',
              }}
            >
              {humanShortName}
            </div>
            {isSeriesMode && (
              <div
                style={{
                  fontSize: isCompact ? 10.5 : 12,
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

          {/* 结算态：得分与剩余牌紧贴头像右侧展开（与左右对手布局完全统一） */}
          {isFinished && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: isCompact ? 4 : 6,
                paddingTop: 2,
              }}
            >
              {isSeriesMode && renderScoreDelta(humanDelta, 'lg')}
              {human.hand.length > 0 && renderMiniHandRows(human.hand, 'left', isCompact ? 10 : 12, true)}
            </div>
          )}
        </div>
      )}

      {/* 底部扇形手牌（直接贴底，居中对称，无多余底栏与角落牌数） */}
      {state.phase !== 'setup' && state.phase !== 'dealing' && !isFinished && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: fanBottomOffset,
            padding: isCompact
              ? '0 max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left))'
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
            disabled={Boolean(replayControl)}
          />
        </div>
      )}

      {/* 整场定局总排名领奖台（6 / 12 / 18 / 24 局打满后弹出） */}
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
                  整场总排名领奖台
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
                        {r.deltas.map((d, idx) => (
                          <span key={idx} style={{ color: d >= 0 ? '#ffd166' : 'rgba(220,224,232,0.68)', fontWeight: 700 }}>
                            {r.names[idx]?.slice(0, 1) || idx}:{formatSignedScore(d)}
                          </span>
                        ))}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 主界面牌桌中央横版记牌器（外层纯 flex 居中） */}
      <AnimatePresence>
        {trackerOpen && state.phase !== 'setup' && (
          <div
            style={{
              position: 'fixed',
              top: isCompact ? 92 : 168,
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
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              style={{
                width: 'min(480px, 100%)',
                pointerEvents: 'auto',
                borderRadius: 15,
                background: 'rgba(10, 17, 17, 0.9)',
                border: '1px solid var(--accent-border)',
                backdropFilter: 'blur(18px)',
                boxShadow: '0 18px 46px rgba(0,0,0,0.46)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '6px 12px',
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: 'var(--accent)' }}>
                  <LayoutGrid size={12} /> 实时记牌器（点按点数格可看花色）
                </div>
                <button
                  className="btn-glass"
                  style={{ padding: '2px 6px', fontSize: 11 }}
                  onClick={() => setTrackerOpen(false)}
                  title="收起记牌器"
                >
                  <X size={12} />
                </button>
              </div>
              <div style={{ padding: '10px 11px 10px' }}>
                <DiscardMatrixView state={state} revealHands={effectiveReveal} layout="horizontal" localSeat={localSeat} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
