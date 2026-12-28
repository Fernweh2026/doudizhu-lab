import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  History,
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
  Undo2,
  Volume2,
  VolumeX,
  Wifi,
  ArrowUpDown,
  X,
} from 'lucide-react';
import { getSortedHints } from '../ai/aiPlayer';
import { sortCardsByRank, sortCardsBySuit } from '../engine/deck';
import { previewPatternLabel } from '../engine/gameEngine';
import { Card, GameState, ThemeId } from '../engine/types';
import { MUSIC_STYLE_LABELS, MusicStyle, playCardDeal, playSelectTick } from '../utils/sound';
import { CardFan } from './CardFan';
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
  sortMode: 'rank' | 'suit';
  localSeat?: number;
  multiplayerRoomCode?: string | null;
  isMultiplayer?: boolean;
  isNativeApp?: boolean;
  replayControl?: ReplayControlProps | null;
  onTrackerOpenRef?: React.MutableRefObject<((open: boolean) => void) | null>;
  onCycleTheme: () => void;
  onCycleMusic: () => void;
  onToggleMute: () => void;
  onToggleReveal: () => void;
  onToggleSort: () => void;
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

export const GameTable: React.FC<GameTableProps> = ({
  state,
  theme,
  musicStyle,
  muted,
  revealHands,
  sortMode,
  localSeat = 0,
  multiplayerRoomCode = null,
  isMultiplayer = false,
  isNativeApp = false,
  replayControl = null,
  onTrackerOpenRef,
  onCycleTheme,
  onCycleMusic,
  onToggleMute,
  onToggleReveal,
  onToggleSort,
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

  useEffect(() => {
    if (onTrackerOpenRef) {
      onTrackerOpenRef.current = (open: boolean) => setTrackerOpen(open);
    }
    return () => {
      if (onTrackerOpenRef) onTrackerOpenRef.current = null;
    };
  }, [onTrackerOpenRef]);

  // 联机模式下强制禁止查看所有人手牌，但记牌器仍允许私自打开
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

  const sortedHumanHand = useMemo(
    () => (sortMode === 'rank' ? sortCardsByRank(human.hand) : sortCardsBySuit(human.hand)),
    [human.hand, sortMode]
  );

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
    }, 1150);
    return () => {
      window.clearInterval(snd);
      window.clearTimeout(timer);
    };
  }, [state.phase, state.dealSeed, onFinishDealing]);

  // 牌型横幅 + 炸弹轻震反馈
  useEffect(() => {
    if (!state.lastBanner) return;
    setToastBanner(state.lastBanner);
    if (state.lastBanner.tone === 'crimson' || state.lastBanner.tone === 'gold') {
      if (state.phase === 'playing') setShakeKey((k) => k + 1);
    }
    const timer = window.setTimeout(() => setToastBanner(null), 1850);
    return () => window.clearTimeout(timer);
  }, [state.lastBanner?.id]);

  const selectedCards = useMemo(
    () => sortedHumanHand.filter((c) => selectedIds.has(c.id)),
    [sortedHumanHand, selectedIds]
  );

  const preview = useMemo(() => {
    if (state.phase !== 'playing' || state.currentTurn !== humanSeat) return null;
    return previewPatternLabel(selectedCards, state.ruleConfig, state.lastPlay, humanSeat, human.hand.length, human.bombsUsed);
  }, [selectedCards, state, humanSeat, human.hand.length, human.bombsUsed]);

  const isMyBidTurn = state.phase === 'bidding' && state.biddingTurn === humanSeat;
  const isMyPlayTurn = state.phase === 'playing' && state.currentTurn === humanSeat;
  const canPass = isMyPlayTurn && state.lastPlay !== null && state.lastPlay.playerId !== humanSeat;

  const handleHint = () => {
    const hints = getSortedHints(state, humanSeat);
    if (hints.length === 0) {
      if (canPass) onPass();
      return;
    }
    const chosen = hints[hintIndex % hints.length];
    playSelectTick();
    setSelectedIds(new Set(chosen.cards.map((c) => c.id)));
    setHintIndex((i) => i + 1);
  };

  // 规则紧凑摘要胶囊
  const ruleSummary = `${state.deckConfig.suitCount}色${state.deckConfig.extraFaceCards > 0 ? `+${state.deckConfig.extraFaceCards}花` : ''}·${state.allCards.length}张·顺${state.ruleConfig.minStraightLen}+·对${state.ruleConfig.minPairSeqLen}+·${state.ruleConfig.fourAsBomb ? '四炸' : '四带'}`;

  const dealTargets = [
    { x: 0, y: 210, rot: -6 },   // 自己（下）
    { x: 340, y: -40, rot: 18 }, // 右家
    { x: -340, y: -40, rot: -18 }, // 左家
  ];

  const renderOpponentSeat = (player: typeof rightAi, side: 'left' | 'right') => {
    const isActive =
      (state.phase === 'bidding' && state.biddingTurn === player.id) ||
      (state.phase === 'playing' && state.currentTurn === player.id);

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: side === 'left' ? 'flex-start' : 'flex-end',
          gap: isCompact ? 5 : 10,
          width: isCompact ? 156 : 240,
          position: 'relative',
        }}
      >
        {/* 玩家信息徽章 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isCompact ? 6 : 10,
            flexDirection: side === 'right' ? 'row-reverse' : 'row',
            padding: isCompact ? '5px 8px' : '8px 12px',
            borderRadius: isCompact ? 11 : 14,
            background: isActive ? 'rgba(216,183,116,0.14)' : 'var(--glass-bg)',
            border: `1px solid ${isActive ? 'var(--accent-border)' : 'var(--glass-border)'}`,
            backdropFilter: 'blur(12px)',
            boxShadow: isActive ? '0 0 24px rgba(216,183,116,0.18)' : '0 8px 24px rgba(0,0,0,0.22)',
            transition: 'all 0.25s ease',
          }}
        >
          <div
            style={{
              width: isCompact ? 28 : 38,
              height: isCompact ? 28 : 38,
              borderRadius: isCompact ? 8 : 12,
              background: player.isLandlord
                ? 'linear-gradient(145deg, #e2c583, #a87f35)'
                : 'linear-gradient(145deg, rgba(255,255,255,0.14), rgba(255,255,255,0.05))',
              color: player.isLandlord ? '#18140d' : 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: isCompact ? 12 : 14,
              flexShrink: 0,
            }}
          >
            {player.isLandlord ? <Crown size={isCompact ? 14 : 18} /> : player.name.slice(-2, -1)}
          </div>

          <div style={{ textAlign: side === 'right' ? 'right' : 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 4 : 6, flexDirection: side === 'right' ? 'row-reverse' : 'row' }}>
              <span style={{ fontSize: isCompact ? 11.5 : 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                {isCompact ? player.name.replace(/^.*?·\s*/, '') : player.name}
              </span>
              {player.isLandlord && (
                <span style={{ fontSize: 9, padding: '1px 4px', borderRadius: 4, background: 'var(--accent)', color: '#17130b', fontWeight: 700 }}>
                  地主
                </span>
              )}
            </div>
            <div style={{ fontSize: isCompact ? 10 : 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 1 }}>
              剩 {player.hand.length} 张
            </div>
          </div>
        </div>

        {/* 手牌背叠 / 明牌（紧凑双排叠放，28张也不往下挤压） */}
        {effectiveReveal && state.phase !== 'dealing' && state.phase !== 'setup' ? (
          (() => {
            const revealed = sortCardsByRank(player.hand);
            const rowSize = 14;
            const rows: Card[][] = [];
            for (let i = 0; i < revealed.length; i += rowSize) {
              rows.push(revealed.slice(i, i + rowSize));
            }
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: isCompact ? 2 : 4, alignItems: side === 'right' ? 'flex-end' : 'flex-start' }}>
                {rows.map((row, rIdx) => (
                  <div key={rIdx} style={{ display: 'flex', alignItems: 'center' }}>
                    {row.map((c, cIdx) => (
                      <div key={c.id} style={{ marginLeft: cIdx === 0 ? 0 : isCompact ? -24 : -18, zIndex: cIdx }}>
                        <PlayingCard card={c} size="xs" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            );
          })()
        ) : !isCompact ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexDirection: side === 'right' ? 'row-reverse' : 'row', padding: '0 4px' }}>
            <div style={{ position: 'relative', width: 52, height: 64 }}>
              {Array.from({ length: Math.min(4, player.hand.length) }).map((_, i) => (
                <CardBack
                  key={i}
                  width={42}
                  height={58}
                  style={{ position: 'absolute', left: i * 3, top: i * 1.5 }}
                />
              ))}
            </div>
            {player.hand.length > 0 && player.hand.length <= 2 && (
              <span
                style={{
                  fontSize: 10,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: 'var(--crimson-soft)',
                  border: '1px solid rgba(201,74,74,0.45)',
                  color: '#f7c1c1',
                  fontWeight: 600,
                }}
              >
                警报 · {player.hand.length}张
              </span>
            )}
          </div>
        ) : null}

        {/* AI 动作气泡 & 理由（调试时很有用） */}
        <AnimatePresence mode="wait">
          {player.lastAction && (
            <motion.div
              key={`${player.id}-${player.lastAction}-${player.lastCards.map((c) => c.id).join(',')}`}
              initial={{ opacity: 0, y: 4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 600,
                background: player.lastAction === '不出' ? 'rgba(255,255,255,0.08)' : 'rgba(216,183,116,0.16)',
                border: `1px solid ${player.lastAction === '不出' ? 'rgba(255,255,255,0.14)' : 'var(--accent-border)'}`,
                color: player.lastAction === '不出' ? 'var(--text-muted)' : 'var(--accent)',
              }}
            >
              {player.lastAction}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 对手当前出的牌（置于头像侧方空白槽位，紧凑叠排不遮挡明牌也不在中间撞车） */}
        <div
          style={{
            position: 'absolute',
            top: isCompact ? 50 : -10,
            [side === 'left' ? 'left' : 'right']: isCompact ? 8 : 224,
            display: 'flex',
            alignItems: 'center',
            pointerEvents: 'none',
            minHeight: isCompact ? 52 : 74,
            zIndex: 14,
          }}
        >
          <AnimatePresence mode="popLayout">
            {player.lastCards.length > 0 && (
              <motion.div
                key={`played-${player.id}-${player.lastCards.map((c) => c.id).join(',')}`}
                initial={{ opacity: 0, scale: 0.86, x: side === 'left' ? -28 : 28 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.14 } }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                style={{ display: 'flex' }}
              >
                {player.lastCards.map((c, idx) => (
                  <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -20 : -33, zIndex: idx }}>
                    <PlayingCard card={c} size={isCompact ? 'xs' : 'sm'} />
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {effectiveReveal && player.lastReason && (
          <div
            style={{
              fontSize: 10,
              color: 'var(--text-dim)',
              maxWidth: 220,
              paddingLeft: side === 'left' ? 4 : 0,
              paddingRight: side === 'right' ? 4 : 0,
              textAlign: side === 'right' ? 'right' : 'left',
              lineHeight: 1.35,
            }}
          >
            ↳ {player.lastReason}
          </div>
        )}
      </div>
    );
  };

  return (
    <div key={shakeKey} className={`felt-stage ${state.lastBanner && (state.lastBanner.tone === 'crimson' || state.lastBanner.tone === 'gold') && state.phase === 'playing' ? 'shake' : ''}`}>
      {/* 顶部极简工具条 */}
      <header
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          padding: isCompact
            ? '6px max(10px, env(safe-area-inset-right)) 6px max(10px, env(safe-area-inset-left))'
            : '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isCompact ? 6 : 12,
          pointerEvents: 'none',
        }}
      >
        {/* 左侧信息胶囊 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 4 : 6, pointerEvents: 'auto', flexWrap: 'nowrap', minWidth: 0, flex: '1 1 auto', overflow: 'hidden' }}>
          <button
            className="btn-glass"
            style={{ padding: isCompact ? '4px 8px' : '5px 10px', fontSize: isCompact ? 11 : 12, fontWeight: 600 }}
            onClick={onOpenSetup}
            title="回到开局配置大厅"
          >
            实验台
          </button>
          {!isCompact && (
            <div
              style={{
                padding: '5px 9px',
                borderRadius: 999,
                fontSize: 10.5,
                color: 'var(--text-muted)',
                background: 'var(--glass-bg)',
                border: '1px solid var(--glass-border)',
                backdropFilter: 'blur(12px)',
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
              }}
              title={ruleSummary}
            >
              {ruleSummary}
            </div>
          )}
          {state.phase !== 'setup' && (
            <div
              style={{
                padding: isCompact ? '4px 7px' : '5px 8px',
                borderRadius: 999,
                fontSize: 10.5,
                color: 'var(--accent)',
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              R{state.round}·{state.multiplier}×
            </div>
          )}
        </div>

        {/* 右侧控制按钮 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 4 : 5, pointerEvents: 'auto', flexShrink: 0, marginLeft: isCompact ? 4 : 8 }}>
          <button
            className="btn-glass"
            style={{
              padding: isCompact ? '4px 7px' : '6px 10px',
              fontSize: isCompact ? 11 : 12,
              borderColor: multiplayerRoomCode ? 'var(--accent-border)' : undefined,
              color: multiplayerRoomCode ? 'var(--accent)' : undefined,
            }}
            onClick={onOpenMultiplayer}
            title="4 位房间码联机（含 AI 补位）"
          >
            <Wifi size={13} />
            {!isCompact && <span>{multiplayerRoomCode ? `房 ${multiplayerRoomCode}` : '联机'}</span>}
          </button>
          <button
            className="btn-glass"
            style={{
              padding: isCompact ? '4px 7px' : '6px 10px',
              fontSize: isCompact ? 11 : 12,
              borderColor: replayControl ? 'var(--accent-border)' : undefined,
              color: replayControl ? 'var(--accent)' : undefined,
            }}
            onClick={onOpenReplayList}
            title="打开历史对局与回放中心"
          >
            <History size={13} />
            {!isCompact && <span>回放</span>}
          </button>
          <button
            className={trackerOpen ? 'btn-primary' : 'btn-glass'}
            style={{ padding: isCompact ? '4px 7px' : '6px 11px', fontSize: isCompact ? 11 : 12 }}
            onClick={() => setTrackerOpen((v) => !v)}
            title="一键打开/收起悬浮记牌器"
          >
            <LayoutGrid size={13} />
            {!isCompact && <span>记牌器</span>}
          </button>
          {!isMultiplayer && (
            <button className="btn-glass" style={{ padding: isCompact ? '4px 7px' : '6px 10px', fontSize: isCompact ? 11 : 12 }} onClick={onToggleReveal} title="明牌透视调试">
              {revealHands ? <EyeOff size={13} /> : <Eye size={13} />}
              {!isCompact && <span>{revealHands ? '隐藏' : '明牌'}</span>}
            </button>
          )}
          <button className="btn-glass" style={{ padding: isCompact ? '4px 7px' : '6px 10px', fontSize: isCompact ? 11 : 12 }} disabled={state.history.length === 0 || isMultiplayer} onClick={onUndo} title="悔牌/回退上一手">
            <Undo2 size={13} />
          </button>
          <button className="btn-glass" style={{ padding: isCompact ? '4px 7px' : '6px 10px', fontSize: isCompact ? 11 : 12 }} onClick={onCycleTheme} title={`切换桌布主题（当前：${THEME_NAMES[theme]}）`}>
            <Palette size={13} />
            {!isCompact && <span>{THEME_NAMES[theme]}</span>}
          </button>
          <button
            className="btn-glass"
            style={{
              padding: isCompact ? '4px 7px' : '6px 10px',
              fontSize: isCompact ? 11 : 12,
              borderColor: musicStyle !== 'off' ? 'var(--accent-border)' : undefined,
              color: musicStyle !== 'off' ? 'var(--accent)' : undefined,
            }}
            onClick={onCycleMusic}
            title={`点击切换背景音乐风格（当前：${MUSIC_STYLE_LABELS[musicStyle]}）`}
          >
            <Music size={13} />
            {!isCompact && <span>{MUSIC_STYLE_LABELS[musicStyle]}</span>}
          </button>
          <button className="btn-glass" style={{ padding: isCompact ? '4px 7px' : '6px 10px', fontSize: isCompact ? 11 : 12 }} onClick={onToggleMute} title="音效静音开关">
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          {!isNativeApp && (
            <button
              className="btn-glass"
              style={{
                padding: isCompact ? '4px 7px' : '6px 10px',
                fontSize: isCompact ? 11 : 12,
                borderColor: isFullscreen ? 'var(--accent-border)' : undefined,
                color: isFullscreen ? 'var(--accent)' : undefined,
              }}
              onClick={toggleFullscreen}
              title={isFullscreen ? '退出全屏' : '全屏游玩（隐藏手机浏览器地址栏）'}
            >
              {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {isCompact && <span>{isFullscreen ? '退出' : '全屏'}</span>}
            </button>
          )}
          <button className="btn-primary" style={{ padding: isCompact ? '4px 10px' : '6px 14px', fontSize: isCompact ? 11 : 12 }} onClick={onOpenDrawer}>
            <SlidersHorizontal size={12} /> {isCompact ? '规则' : '规则面板'}
          </button>
        </div>
      </header>

      {/* 顶部中央底牌槽 */}
      <div
        style={{
          position: 'absolute',
          top: isCompact ? 34 : 54,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 15,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isCompact ? 2 : 6,
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: isCompact ? 4 : 8,
            padding: isCompact ? '3px 6px' : '8px 12px',
            borderRadius: isCompact ? 10 : 16,
            background: 'rgba(0,0,0,0.22)',
            border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(8px)',
          }}
        >
          {state.bottomCards.length === 0
            ? Array.from({ length: 3 }).map((_, i) => <CardBack key={i} width={isCompact ? 28 : 52} height={isCompact ? 40 : 74} />)
            : state.bottomCards.map((c, idx) =>
                state.landlordId === null ? (
                  <CardBack key={c.id} width={isCompact ? 28 : 52} height={isCompact ? 40 : 74} />
                ) : (
                  <motion.div
                    key={c.id}
                    initial={{ rotateY: 90, opacity: 0.4, scale: 0.9 }}
                    animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.08, duration: 0.35 }}
                  >
                    <PlayingCard card={c} size={isCompact ? 'xs' : 'sm'} />
                  </motion.div>
                )
              )}
        </div>
        {!isCompact && (
          <span style={{ fontSize: 11, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
            {state.landlordId === null ? '底牌（定地主后翻开）' : `地主底牌 · ${state.bottomCards.length} 张`}
          </span>
        )}
      </div>

      {/* 左右 AI 座位 */}
      <div
        style={{
          position: 'absolute',
          top: isCompact ? 42 : '23%',
          left: isCompact ? 'max(10px, env(safe-area-inset-left))' : 26,
          right: isCompact ? 'max(10px, env(safe-area-inset-right))' : 26,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          pointerEvents: 'none',
          zIndex: 10,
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
            <CardBack width={64} height={90} style={{ position: 'relative', zIndex: 2 }} />
            {Array.from({ length: 18 }).map((_, i) => {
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
                    duration: 0.56,
                    delay: i * 0.042,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ position: 'absolute' }}
                >
                  <CardBack width={56} height={80} />
                </motion.div>
              );
            })}
            <div
              style={{
                position: 'absolute',
                top: '62%',
                fontSize: 12,
                letterSpacing: '0.16em',
                color: 'var(--accent)',
                opacity: 0.9,
              }}
            >
              正在派发 {state.allCards.length} 张牌…
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* 牌型/事件扫光横幅（外层纯 flex 居中，杜绝 Framer Motion transform 偏移） */}
      <AnimatePresence>
        {toastBanner && (
          <div
            style={{
              position: 'fixed',
              top: 64,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              zIndex: 80,
              pointerEvents: 'none',
            }}
          >
            <motion.div
              key={toastBanner.id}
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.95 }}
              transition={{ duration: 0.24 }}
              style={{
                padding: '7px 20px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
                fontSize: toastBanner.tone === 'crimson' || toastBanner.tone === 'gold' ? 18 : 13,
                fontWeight: 700,
                letterSpacing: '0.08em',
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
                    ? 'rgba(130, 24, 30, 0.78)'
                    : toastBanner.tone === 'gold'
                    ? 'rgba(110, 78, 22, 0.78)'
                    : 'rgba(12, 22, 22, 0.84)',
                border: `1px solid ${
                  toastBanner.tone === 'crimson'
                    ? 'rgba(255,140,140,0.45)'
                    : toastBanner.tone === 'gold'
                    ? 'rgba(235,195,110,0.52)'
                    : 'rgba(255,255,255,0.16)'
                }`,
                boxShadow: '0 16px 40px rgba(0,0,0,0.36)',
              }}
            >
              {toastBanner.text}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 自己刚打出的牌（底部上方中央） */}
      <div
        style={{
          position: 'absolute',
          bottom: isCompact ? 156 : 242,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          minHeight: isCompact ? 52 : 74,
          zIndex: 12,
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence mode="popLayout">
          {human.lastCards.length > 0 && (
            <motion.div
              key={`human-played-${human.lastCards.map((c) => c.id).join(',')}`}
              initial={{ opacity: 0, y: 26, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.14 } }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              style={{ display: 'flex' }}
            >
              {human.lastCards.map((c, idx) => (
                <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : isCompact ? -18 : -28, zIndex: idx }}>
                  <PlayingCard card={c} size={isCompact ? 'xs' : 'sm'} />
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 底部操作区与手牌扇面 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: isCompact ? 4 : 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isCompact ? 3 : 8,
          zIndex: 20,
        }}
      >
        {/* 叫/抢地主 或 出牌操作条 或 回放控制条 */}
        <div style={{ minHeight: isCompact ? 30 : 42, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isCompact ? 6 : 10, flexWrap: 'wrap' }}>
          {replayControl ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 14px',
                borderRadius: 999,
                background: 'var(--glass-bg-strong)',
                border: '1px solid var(--accent-border)',
                backdropFilter: 'blur(16px)',
                boxShadow: '0 12px 32px rgba(0,0,0,0.4)',
                flexWrap: 'wrap',
                justifyContent: 'center',
                maxWidth: '94vw',
              }}
            >
              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                回放 · {replayControl.presetName}
              </span>
              <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step <= 0} onClick={() => replayControl.onSeek(0)} title="回到起点">
                <SkipBack size={13} />
              </button>
              <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step <= 0} onClick={() => replayControl.onSeek(replayControl.step - 1)} title="上一步">
                <ChevronLeft size={14} />
              </button>
              <button className="btn-primary" style={{ padding: '5px 12px', fontSize: 12 }} onClick={replayControl.onTogglePlay}>
                {replayControl.isPlaying ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
                <span>{replayControl.isPlaying ? '暂停' : '播放'}</span>
              </button>
              <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step >= replayControl.totalSteps} onClick={() => replayControl.onSeek(replayControl.step + 1)} title="下一步">
                <ChevronRight size={14} />
              </button>
              <button className="btn-glass" style={{ padding: '4px 7px' }} disabled={replayControl.step >= replayControl.totalSteps} onClick={() => replayControl.onSeek(replayControl.totalSteps)} title="跳到终局">
                <SkipForward size={13} />
              </button>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: 150 }}>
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
                    title={`跳到第 ${rs} 步（当时发生规则热切换）`}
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
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', minWidth: 46, textAlign: 'center' }}>
                {replayControl.step}/{replayControl.totalSteps}
              </span>
              <button className="btn-glass" style={{ padding: '4px 8px', fontSize: 11, fontFamily: 'var(--font-mono)' }} onClick={replayControl.onCycleSpeed} title="切换回放倍速">
                {replayControl.speed}×
              </button>
              <button className="btn-danger" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={replayControl.onExit}>
                退出回放
              </button>
            </div>
          ) : (
            <>
              {isMyBidTurn && (
            <>
              <button
                className="btn-glass"
                style={isCompact ? { padding: '5px 14px', fontSize: 12.5 } : undefined}
                onClick={() => onBid(false)}
              >
                {state.biddingStep === 'call' ? '不叫' : '不抢'}
              </button>
              <button
                className="btn-primary"
                style={isCompact ? { padding: '5px 16px', fontSize: 12.5 } : undefined}
                onClick={() => onBid(true)}
              >
                {state.biddingStep === 'call' ? '叫地主' : '抢地主'}
              </button>
            </>
          )}

          {isMyPlayTurn && (
            <>
              <button
                className="btn-glass"
                style={isCompact ? { padding: '5px 12px', fontSize: 12.5 } : undefined}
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
                style={isCompact ? { padding: '5px 12px', fontSize: 12.5 } : undefined}
                onClick={handleHint}
              >
                <Lightbulb size={isCompact ? 13 : 14} /> 提示
              </button>
              <button
                className="btn-primary"
                style={isCompact ? { padding: '5px 15px', fontSize: 12.5 } : undefined}
                disabled={!preview?.valid}
                onClick={() => {
                  if (preview?.valid) {
                    onPlay(selectedCards);
                    setSelectedIds(new Set());
                  }
                }}
              >
                出牌{selectedCards.length > 0 ? ` (${selectedCards.length})` : ''}
              </button>
            </>
          )}

          {state.phase === 'playing' && !isMyPlayTurn && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
              等待 {state.players[state.currentTurn].name} 思考…
            </div>
          )}

          {state.phase === 'bidding' && !isMyBidTurn && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
              等待 {state.players[state.biddingTurn].name} {state.biddingStep === 'call' ? '叫地主' : '抢地主'}…
            </div>
          )}

              {state.phase === 'finished' && (
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn-glass" onClick={onOpenSetup}>
                    调整配置
                  </button>
                  <button className="btn-primary" onClick={onRedeal}>
                    <RotateCcw size={14} /> 再来一局
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* 手牌正上方：牌型预览徽标 + 独立放大的「取消选择」按钮（回放时显示引导） */}
        {replayControl ? (
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            回放模式已默认开启明牌 · 点右上角「规则面板」可查看本局完整配置并实时热切对比
          </div>
        ) : state.phase !== 'setup' && state.phase !== 'dealing' && (
          <div
            style={{
              minHeight: isCompact ? 26 : 36,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isCompact ? 8 : 12,
              flexWrap: 'wrap',
            }}
          >
            {preview && (
              <div
                style={{
                  fontSize: isCompact ? 11 : 12,
                  padding: isCompact ? '3px 9px' : '5px 12px',
                  borderRadius: 999,
                  background: preview.valid ? 'rgba(91,194,151,0.16)' : 'rgba(201,74,74,0.16)',
                  border: `1px solid ${preview.valid ? 'rgba(91,194,151,0.38)' : 'rgba(201,74,74,0.35)'}`,
                  color: preview.valid ? '#9be8c6' : '#f7baba',
                }}
              >
                {preview.label}
              </div>
            )}
            <button
              className="btn-glass"
              disabled={selectedIds.size === 0}
              onClick={() => {
                playSelectTick();
                setSelectedIds(new Set());
              }}
              style={{
                padding: isCompact ? '4px 14px' : '7px 22px',
                fontSize: isCompact ? 11.5 : 13.5,
                fontWeight: 600,
                borderColor: selectedIds.size > 0 ? 'var(--accent-border)' : undefined,
                background: selectedIds.size > 0 ? 'var(--accent-soft)' : undefined,
                color: selectedIds.size > 0 ? 'var(--accent)' : undefined,
              }}
            >
              <RotateCw size={isCompact ? 12 : 14} style={{ transform: 'scaleX(-1)' }} /> 取消选择{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
            </button>
          </div>
        )}

        {/* 扇形手牌 */}
        {state.phase !== 'setup' && state.phase !== 'dealing' && (
          <div style={{ width: '100%', padding: isCompact ? '0 max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left))' : '0 16px' }} onDoubleClick={() => setSelectedIds(new Set())}>
            <CardFan
              cards={sortedHumanHand}
              selectedIds={selectedIds}
              onChangeSelection={setSelectedIds}
              disabled={state.phase === 'finished' || Boolean(replayControl)}
            />
          </div>
        )}

        {/* 底部本人信息与理牌小条 */}
        {state.phase !== 'setup' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, color: 'var(--text-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {human.isLandlord && <Crown size={13} color="var(--accent)" />}
              <strong style={{ color: 'var(--text-main)' }}>{human.name}</strong>
              {human.isLandlord && <span style={{ color: 'var(--accent)' }}>地主</span>}
              <span>· 剩 {human.hand.length} 张</span>
            </span>
            <button
              className="btn-glass"
              style={{ padding: '3px 9px', fontSize: 11 }}
              onClick={onToggleSort}
            >
              <ArrowUpDown size={11} /> {sortMode === 'rank' ? '按点数' : '按花色'}
            </button>
          </div>
        )}
      </div>

      {/* 主界面牌桌中央横版记牌器（外层纯 flex 居中，杜绝 Framer Motion transform 偏移） */}
      <AnimatePresence>
        {trackerOpen && state.phase !== 'setup' && (
          <div
            style={{
              position: 'fixed',
              top: isCompact ? 96 : 178,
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
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              style={{
                width: 'min(480px, 100%)',
                pointerEvents: 'auto',
                borderRadius: 15,
                background: 'rgba(10, 17, 17, 0.88)',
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
                  <LayoutGrid size={12} /> 实时记牌器（悬停圆点可看具体花色）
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

      {/* 结算浮层（回放模式不遮挡牌桌） */}
      <AnimatePresence>
        {!replayControl && state.phase === 'finished' && state.winnerId !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'absolute',
              top: '22%',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 35,
              padding: '20px 28px',
              borderRadius: 20,
              background: 'var(--glass-bg-strong)',
              border: '1px solid var(--accent-border)',
              backdropFilter: 'blur(18px)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.48)',
              textAlign: 'center',
              minWidth: 320,
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--accent)', letterSpacing: '0.16em' }}>本局结束</div>
            <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              {state.players[state.winnerId].isLandlord ? '地主阵营胜' : '农民阵营胜'}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid rgba(255,255,255,0.08)',
                fontSize: 11,
              }}
            >
              <div>
                <div style={{ color: 'var(--text-dim)' }}>总轮次</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>{state.round}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-dim)' }}>首炸轮次</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700 }}>{state.firstBombRound ?? '无'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-dim)' }}>总出牌手数</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700 }}>{state.playCount}</div>
              </div>
            </div>
            {state.ruleChanges.length > 0 && (
              <div style={{ marginTop: 10, fontSize: 10, color: 'var(--text-muted)' }}>
                本局共进行 {state.ruleChanges.length} 次规则热切换
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
