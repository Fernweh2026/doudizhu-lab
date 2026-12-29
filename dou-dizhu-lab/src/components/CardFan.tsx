import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '../engine/types';
import { playSelectTick } from '../utils/sound';
import { PlayingCard } from './PlayingCard';
import { BombGroupFrame } from './BombGroupFrame';

export function computeCardFanMetrics(viewportW: number, viewportH: number, cardCount: number) {
  const isShort = viewportH <= 540;
  // 手机横屏略收 ~12%（约 72×102px），腾出更宽敞的出牌/操作区；左缘预留给左下角玩家头像
  const cardW = isShort
    ? Math.min(72, Math.max(50, Math.floor((viewportH - 166) / 1.42)))
    : viewportW < 780
    ? 70
    : viewportW >= 1360
    ? 128
    : viewportW >= 1100
    ? 116
    : 102;
  const cardH = Math.round(cardW * 1.42);
  const maxWidth = Math.min(viewportW - (isShort ? 102 : 64), 1420);
  const step =
    cardCount > 1
      ? Math.min(isShort ? 42 : viewportW >= 1360 ? 66 : 58, Math.max(isShort ? 22 : 24, (maxWidth - cardW) / (cardCount - 1)))
      : 0;
  const totalWidth = cardCount > 0 ? cardW + (cardCount - 1) * step : 0;
  const topPad = isShort ? 10 : 18;
  const selectLift = isShort ? 13 : 20;
  const containerH = cardH + topPad + (isShort ? 4 : 8);
  return { isShort, cardW, cardH, step, totalWidth, topPad, selectLift, containerH };
}

interface CardFanProps {
  cards: Card[];
  selectedIds: Set<string>;
  onChangeSelection: (next: Set<string>) => void;
  minStraightLen?: number;
  selectedBombGlow?: boolean;
  selectedBombTier?: 'standard' | 'super' | null;
  dealBombTiers?: Map<string, 'standard' | 'super'> | null;
  disabled?: boolean;
  compact?: boolean;
}

/** 在滑动区间内提取最长的合法顺子（每点数智能取 1 张），未凑够则返 null */
function findStraightInRange(cards: Card[], lo: number, hi: number, minLen: number): Card[] | null {
  if (hi - lo + 1 < minLen) return null;
  const byOrder = new Map<number, Card>();
  for (let i = lo; i <= hi; i++) {
    const c = cards[i];
    if (!c || !c.canStraight || c.isJoker) continue;
    if (!byOrder.has(c.order)) byOrder.set(c.order, c);
  }
  const orders = Array.from(byOrder.keys()).sort((a, b) => a - b);
  if (orders.length < minLen) return null;

  let bestStart = 0;
  let bestLen = 1;
  let curStart = 0;
  let curLen = 1;
  for (let i = 1; i < orders.length; i++) {
    if (orders[i] === orders[i - 1] + 1) {
      curLen++;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
      }
    } else {
      curStart = i;
      curLen = 1;
    }
  }
  if (bestLen < minLen) return null;
  return orders.slice(bestStart, bestStart + bestLen).map((o) => byOrder.get(o)!);
}

interface DragRangeState {
  pointerId: number;
  startIdx: number;
  endIdx: number;
  cancelledByLeave: boolean;
}

const CANCEL_VERTICAL_MARGIN = 64;

/**
 * 底部手牌扇形排列组件（轻快区间选牌 + 零蓝框触控优化）：
 * - 容器级 pointer capture + X 坐标连续映射，划再快也不漏牌、支持往回缩回
 * - 移除多余 layout 测量与沉重弹簧阻尼，提起/落下轻快跟手
 * - 显式禁用 Android WebView 点击高亮蓝框与长按菜单
 */
export const CardFan: React.FC<CardFanProps> = ({
  cards,
  selectedIds,
  onChangeSelection,
  minStraightLen = 5,
  selectedBombGlow = false,
  selectedBombTier = null,
  dealBombTiers = null,
  disabled = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragRangeState | null>(null);
  const [dragState, setDragState] = useState<DragRangeState | null>(null);
  const [viewportW, setViewportW] = useState(typeof window !== 'undefined' ? window.innerWidth : 1280);
  const [viewportH, setViewportH] = useState(typeof window !== 'undefined' ? window.innerHeight : 760);

  useEffect(() => {
    const onResize = () => {
      setViewportW(window.innerWidth);
      setViewportH(window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 按 Esc 取消当前拖动
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dragRef.current) {
        dragRef.current = null;
        setDragState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const n = cards.length;
  const { isShort, cardW, cardH, step, totalWidth, topPad, selectLift, containerH } =
    computeCardFanMetrics(viewportW, viewportH, n);
  const mid = (n - 1) / 2;

  const getIndexFromClientX = (clientX: number): number => {
    const el = containerRef.current;
    if (!el || n === 0) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    if (x <= 0) return 0;
    if (n === 1) return 0;
    if (x >= (n - 1) * step) return n - 1;
    return Math.min(n - 1, Math.max(0, Math.floor(x / step)));
  };

  const isVerticallyOutside = (clientY: number): boolean => {
    const el = containerRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return clientY < rect.top - CANCEL_VERTICAL_MARGIN || clientY > rect.bottom + CANCEL_VERTICAL_MARGIN;
  };

  const abortDrag = () => {
    const cur = dragRef.current;
    if (!cur) return;
    try {
      containerRef.current?.releasePointerCapture(cur.pointerId);
    } catch {
      // ignore if already released
    }
    dragRef.current = null;
    setDragState(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || n === 0) return;
    if (e.button === 2) {
      if (dragRef.current) {
        e.preventDefault();
        abortDrag();
      }
      return;
    }
    if (e.button !== 0) return;

    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    if (relX < -8 || relX > totalWidth + 8 || relY < -6 || relY > rect.height + 6) return;

    e.preventDefault();
    const idx = getIndexFromClientX(e.clientX);
    const next: DragRangeState = {
      pointerId: e.pointerId,
      startIdx: idx,
      endIdx: idx,
      cancelledByLeave: false,
    };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    dragRef.current = next;
    setDragState(next);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = dragRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;

    const nextIdx = getIndexFromClientX(e.clientX);
    const leave = isVerticallyOutside(e.clientY);

    if (nextIdx !== cur.endIdx || leave !== cur.cancelledByLeave) {
      if (nextIdx !== cur.endIdx && !leave) {
        playSelectTick();
      }
      const next: DragRangeState = {
        ...cur,
        endIdx: nextIdx,
        cancelledByLeave: leave,
      };
      dragRef.current = next;
      setDragState(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = dragRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;

    try {
      containerRef.current?.releasePointerCapture(cur.pointerId);
    } catch {
      // ignore
    }

    const cancelled = cur.cancelledByLeave || isVerticallyOutside(e.clientY);
    dragRef.current = null;
    setDragState(null);

    if (cancelled) return;

    const lo = Math.min(cur.startIdx, cur.endIdx);
    const hi = Math.max(cur.startIdx, cur.endIdx);

    // 统计滑动区间内已选/未选状态，支持顺子一键划选 & 再划一次一键取消顺子！
    const selectedInRange: Card[] = [];
    for (let i = lo; i <= hi; i++) {
      const c = cards[i];
      if (c && selectedIds.has(c.id)) selectedInRange.push(c);
    }

    // 情况 A：区间内全未选中 → 尝试自动抽选最长顺子
    if (selectedInRange.length === 0) {
      const autoStraight = findStraightInRange(cards, lo, hi, minStraightLen);
      if (autoStraight) {
        const next = new Set(selectedIds);
        autoStraight.forEach((c) => next.add(c.id));
        playSelectTick();
        onChangeSelection(next);
        return;
      }
    } else {
      // 情况 B：区间内已选牌恰好凑出顺子（再滑一次顺子范围 → 直接整条取消，不误翻重复张）
      const selectedStraight = findStraightInRange(
        selectedInRange,
        0,
        selectedInRange.length - 1,
        minStraightLen
      );
      if (selectedStraight && selectedStraight.length === selectedInRange.length) {
        const next = new Set(selectedIds);
        selectedStraight.forEach((c) => next.delete(c.id));
        playSelectTick();
        onChangeSelection(next);
        return;
      }
    }

    const next = new Set(selectedIds);
    for (let i = lo; i <= hi; i++) {
      const id = cards[i]?.id;
      if (!id) continue;
      if (next.has(id)) next.delete(id);
      else next.add(id);
    }
    playSelectTick();
    onChangeSelection(next);
  };

  const previewLo = dragState ? Math.min(dragState.startIdx, dragState.endIdx) : -1;
  const previewHi = dragState ? Math.max(dragState.startIdx, dragState.endIdx) : -1;
  const previewSpan = dragState ? previewHi - previewLo + 1 : 0;

  let willSelect = 0;
  let willDeselect = 0;
  let previewStraight: Card[] | null = null;
  let previewCancelStraight: Card[] | null = null;
  if (dragState) {
    const selectedInPreview: Card[] = [];
    for (let i = previewLo; i <= previewHi; i++) {
      const c = cards[i];
      if (selectedIds.has(c.id)) {
        willDeselect++;
        selectedInPreview.push(c);
      } else {
        willSelect++;
      }
    }
    if (willDeselect === 0) {
      previewStraight = findStraightInRange(cards, previewLo, previewHi, minStraightLen);
    } else {
      const cand = findStraightInRange(
        selectedInPreview,
        0,
        selectedInPreview.length - 1,
        minStraightLen
      );
      if (cand && cand.length === selectedInPreview.length) {
        previewCancelStraight = cand;
      }
    }
  }
  const activeStraightSet = previewStraight
    ? new Set(previewStraight.map((c) => c.id))
    : previewCancelStraight
    ? new Set(previewCancelStraight.map((c) => c.id))
    : null;

  const badgeCenterX = dragState
    ? ((previewLo + previewHi) / 2) * step + (previewHi === n - 1 ? cardW / 2 : step / 2)
    : 0;

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="card-fan-root"
      style={{
        position: 'relative',
        width: totalWidth,
        height: containerH,
        margin: '0 auto',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTapHighlightColor: 'transparent',
        WebkitTouchCallout: 'none',
        outline: 'none',
        touchAction: 'none',
        cursor: disabled ? 'default' : dragState ? 'grabbing' : 'pointer',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={abortDrag}
      onContextMenu={(e) => {
        if (dragRef.current) {
          e.preventDefault();
          abortDrag();
        }
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* 拖动区间顶部纤细预览角标（超过 1 张或进入取消态时出现） */}
      {dragState && (previewSpan > 1 || dragState.cancelledByLeave) && (
        <div
          style={{
            position: 'absolute',
            top: -14,
            left: Math.min(Math.max(badgeCenterX, 46), Math.max(46, totalWidth - 46)),
            transform: 'translateX(-50%)',
            zIndex: 90,
            pointerEvents: 'none',
            padding: '2px 10px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 600,
            whiteSpace: 'nowrap',
            backdropFilter: 'blur(8px)',
            fontFamily: 'var(--font-mono)',
            background: dragState.cancelledByLeave
              ? 'rgba(40, 42, 46, 0.88)'
              : 'rgba(18, 26, 24, 0.88)',
            border: `1px solid ${
              dragState.cancelledByLeave
                ? 'rgba(220, 220, 225, 0.35)'
                : 'var(--accent-border)'
            }`,
            color: dragState.cancelledByLeave ? 'rgba(240,240,240,0.82)' : 'var(--accent)',
            boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
          }}
        >
          {dragState.cancelledByLeave
            ? '松手取消本次选择'
            : previewStraight
            ? `顺子 ${previewStraight.length} 连`
            : previewCancelStraight
            ? `取消顺子 ${previewCancelStraight.length} 连`
            : willSelect > 0 && willDeselect > 0
            ? `选 ${willSelect} · 消 ${willDeselect}`
            : willSelect > 0
            ? `选中 ${willSelect} 张`
            : `取消 ${willDeselect} 张`}
        </div>
      )}

      {/* 计算入手炸弹各组每张牌需要描的「外露边」（严格贴合每张牌自身倾斜与弧度，不越界压邻牌） */}
      {(() => {
        const edgeMap = new Map<
          string,
          { tier: 'standard' | 'super'; isStart: boolean; isEnd: boolean; isLastInHand: boolean }
        >();
        if (dealBombTiers && dealBombTiers.size > 0) {
          let i = 0;
          while (i < cards.length) {
            const tier = dealBombTiers.get(cards[i].id);
            if (!tier) {
              i++;
              continue;
            }
            const isJokerGroup = Boolean(cards[i].isJoker);
            const groupOrder = cards[i].order;
            let j = i;
            while (
              j + 1 < cards.length &&
              dealBombTiers.get(cards[j + 1].id) === tier &&
              Boolean(cards[j + 1].isJoker) === isJokerGroup &&
              (isJokerGroup || cards[j + 1].order === groupOrder)
            ) {
              j++;
            }
            const anySelected = cards.slice(i, j + 1).some((c) => selectedIds.has(c.id));
            if (!anySelected) {
              for (let k = i; k <= j; k++) {
                edgeMap.set(cards[k].id, {
                  tier,
                  isStart: k === i,
                  isEnd: k === j,
                  isLastInHand: k === cards.length - 1,
                });
              }
            }
            i = j + 1;
          }
        }

        const borderThickness = isShort ? 1.75 : 2.1;
        const cardRadius = 10;

        return (
          <>
            {/* ② 提起炸弹组：无边框，以后置烈焰雾晕 + 前置边缘火光熏染整组炸弹 */}
            {selectedBombGlow && selectedBombTier && (() => {
              const selIndices: number[] = [];
              for (let i = 0; i < cards.length; i++) {
                if (selectedIds.has(cards[i].id)) selIndices.push(i);
              }
              if (selIndices.length < 2) return null;
              const startIdx = selIndices[0];
              const endIdx = selIndices[selIndices.length - 1];
              const left = startIdx * step;
              const width =
                endIdx === cards.length - 1
                  ? cardW + (endIdx - startIdx) * step
                  : (endIdx + 1 - startIdx) * step;
              const top = topPad - selectLift;
              return (
                <>
                  <BombGroupFrame
                    mode="select"
                    layer="back"
                    tier={selectedBombTier}
                    compact={isShort}
                    style={{ left, top, width, height: cardH, zIndex: Math.max(0, startIdx - 0.5) }}
                  />
                  <BombGroupFrame
                    mode="select"
                    layer="front"
                    tier={selectedBombTier}
                    compact={isShort}
                    style={{ left, top, width, height: cardH, zIndex: 80 }}
                  />
                </>
              );
            })()}

            {cards.map((card, i) => {
              const isSelected = selectedIds.has(card.id);
              const edge = edgeMap.get(card.id);
              const inPreview =
                dragState !== null &&
                i >= previewLo &&
                i <= previewHi &&
                (!activeStraightSet || dragState.cancelledByLeave || activeStraightSet.has(card.id));
              const previewMode: 'none' | 'active' | 'cancel' = inPreview
                ? dragState!.cancelledByLeave
                  ? 'cancel'
                  : 'active'
                : 'none';

              const offset = i - mid;
              // 仿 JJ 斗地主：极轻微舒展弧度（几乎平齐，滑动选牌更准更轻快）
              const arcAngle = n > 1 ? offset * (isShort ? 0.14 : n > 20 ? 0.25 : 0.32) : 0;
              const arcLift = Math.pow(Math.abs(offset) / Math.max(1, mid), 2) * (isShort ? 2 : n > 16 ? 5 : 3);
              const t = edge ? (edge.tier === 'super' ? borderThickness + 0.4 : borderThickness) : 0;

              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, x: i * step, y: -36, scale: 0.9 }}
                  animate={{
                    opacity: 1,
                    x: i * step,
                    y: isSelected ? -selectLift + arcLift * 0.25 : arcLift,
                    scale: 1,
                    rotate: arcAngle,
                  }}
                  exit={{ opacity: 0, y: -60, scale: 0.86, transition: { duration: 0.1 } }}
                  whileHover={
                    disabled || dragState
                      ? undefined
                      : { y: isSelected ? -(selectLift + 5) : -8 + arcLift * 0.4 }
                  }
                  transition={{
                    type: 'spring',
                    stiffness: 820,
                    damping: 42,
                    mass: 0.36,
                  }}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: topPad,
                    zIndex: i,
                    pointerEvents: 'none',
                    transformOrigin: '50% 100%',
                    willChange: 'transform',
                  }}
                >
                  <PlayingCard
                    card={card}
                    size={cardW >= 112 ? 'xl' : isShort || viewportW < 780 ? 'md' : 'lg'}
                    selected={isSelected}
                    dragPreview={previewMode}
                    style={{ width: cardW, height: cardH }}
                  />
                  {/* ① 紧贴该张牌真实外沿的彩色流光边框段（零缝隙、零倾斜错位、不压下一张非炸弹牌） */}
                  {edge && (
                    <div
                      className={`bomb-edge-strip ${edge.tier}`}
                      style={{
                        width: edge.isEnd && !edge.isLastInHand ? step + 1 : cardW,
                        height: cardH,
                        paddingTop: t,
                        paddingBottom: t,
                        paddingLeft: edge.isStart ? t : 0,
                        paddingRight: edge.isEnd ? t : 0,
                        borderTopLeftRadius: edge.isStart ? cardRadius : 0,
                        borderBottomLeftRadius: edge.isStart ? cardRadius : 0,
                        borderTopRightRadius: edge.isEnd && edge.isLastInHand ? cardRadius : 0,
                        borderBottomRightRadius: edge.isEnd && edge.isLastInHand ? cardRadius : 0,
                      }}
                    />
                  )}
                </motion.div>
              );
            })}
          </>
        );
      })()}
    </div>
  );
};
