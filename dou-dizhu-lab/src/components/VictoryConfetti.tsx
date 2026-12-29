import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

interface VictoryConfettiProps {
  /** 每次胜利唯一的 key，确保每局只播一次 */
  burstKey: string;
  compact?: boolean;
}

const PALETTE = ['#ffd166', '#f6c37d', '#ff7b7b', '#7de2c0', '#fff4d6', '#9cc8ff'];

/** 确定性伪随机，避免重渲染时粒子跳动 */
function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 轻量纯 CSS / Framer Motion 胜利礼花（零 canvas / 零第三方库依赖）。
 * 含左右两束上扬彩带 + 左上/右上两朵小礼花绽放，总时长约 2.4s，不阻挡点击。
 */
export const VictoryConfetti: React.FC<VictoryConfettiProps> = ({ burstKey, compact = false }) => {
  const { ribbons, sparks } = useMemo(() => {
    const scale = compact ? 0.65 : 1;

    const r = Array.from({ length: 28 }, (_, i) => {
      const fromLeft = i < 14;
      const idx = i % 14;
      const spreadX = (fromLeft ? 1 : -1) * (55 + seeded(idx, 1) * 230) * scale;
      const peakY = -(130 + seeded(idx, 2) * 180) * scale;
      const dropY = (80 + seeded(idx, 3) * 140) * scale;
      const rotEnd = (fromLeft ? 1 : -1) * (240 + seeded(idx, 4) * 320);
      const isStrip = seeded(idx, 5) > 0.35;
      return {
        id: `r-${i}`,
        originLeft: fromLeft ? '18%' : '82%',
        originTop: compact ? '66%' : '62%',
        w: isStrip ? (compact ? 6 : 8) : compact ? 5 : 7,
        h: isStrip ? (compact ? 11 : 15) : compact ? 5 : 7,
        round: !isStrip,
        color: PALETTE[Math.floor(seeded(i, 6) * PALETTE.length)],
        dx1: spreadX * 0.55,
        dx2: spreadX,
        dy1: peakY,
        dy2: dropY,
        rotEnd,
        delay: seeded(idx, 7) * 0.16,
        duration: 1.55 + seeded(idx, 8) * 0.65,
      };
    });

    const centers = [
      { cx: '29%', cy: compact ? '25%' : '26%', baseDelay: 0.08, seed: 10 },
      { cx: '71%', cy: compact ? '23%' : '24%', baseDelay: 0.3, seed: 20 },
    ];
    const s = centers.flatMap((c, ci) =>
      Array.from({ length: 12 }, (_, k) => {
        const angle = (Math.PI * 2 * k) / 12 + (seeded(k, c.seed) - 0.5) * 0.24;
        const dist = (52 + seeded(k, c.seed + 1) * 58) * scale;
        return {
          id: `s-${ci}-${k}`,
          cx: c.cx,
          cy: c.cy,
          tx: Math.cos(angle) * dist,
          ty: Math.sin(angle) * dist + 14 * scale,
          deg: (angle * 180) / Math.PI,
          color: PALETTE[(k + ci * 2) % PALETTE.length],
          len: compact ? 10 : 14,
          delay: c.baseDelay + seeded(k, c.seed + 2) * 0.06,
        };
      })
    );

    return { ribbons: r, sparks: s };
  }, [compact]);

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 26,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* 上空两朵小礼花绽放 */}
      {sparks.map((sp) => (
        <motion.span
          key={sp.id}
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
          animate={{
            x: [0, sp.tx * 0.72, sp.tx],
            y: [0, sp.ty * 0.65, sp.ty],
            scale: [0.3, 1.15, 0.2],
            opacity: [0, 1, 0],
          }}
          transition={{
            duration: 0.92,
            delay: sp.delay,
            times: [0, 0.42, 1],
            ease: 'easeOut',
          }}
          style={{
            position: 'absolute',
            left: sp.cx,
            top: sp.cy,
            width: sp.len,
            height: compact ? 2.5 : 3,
            borderRadius: 999,
            background: sp.color,
            boxShadow: `0 0 8px ${sp.color}`,
            transformOrigin: 'center center',
            rotate: sp.deg,
          }}
        />
      ))}

      {/* 左右两束轻盈礼花彩带 */}
      {ribbons.map((rb) => (
        <motion.span
          key={rb.id}
          initial={{ x: 0, y: 0, scale: 0.4, rotate: 0, opacity: 0 }}
          animate={{
            x: [0, rb.dx1 * 0.55, rb.dx1, rb.dx2],
            y: [0, rb.dy1 * 0.85, rb.dy1, rb.dy2],
            scale: [0.4, 1, 1, 0.82],
            rotate: [0, rb.rotEnd * 0.25, rb.rotEnd * 0.58, rb.rotEnd],
            opacity: [0, 1, 1, 0],
          }}
          transition={{
            duration: rb.duration,
            delay: rb.delay,
            times: [0, 0.18, 0.68, 1],
            ease: [0.22, 0.78, 0.38, 1],
          }}
          style={{
            position: 'absolute',
            left: rb.originLeft,
            top: rb.originTop,
            width: rb.w,
            height: rb.h,
            borderRadius: rb.round ? '50%' : 2,
            background: rb.color,
            boxShadow: `0 0 5px rgba(0,0,0,0.22)`,
          }}
        />
      ))}
    </div>
  );
};
