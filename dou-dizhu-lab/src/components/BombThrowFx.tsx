import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { BombTier } from '../engine/gameEngine';

interface BombThrowFxProps {
  /** 每次落桌唯一的 key，确保动画完整播放一次 */
  fxKey: string;
  /** 投掷方向：左家/右家/自己 */
  origin: 'left' | 'right' | 'bottom' | 'center';
  /** 普通炸弹（四炸/双王炸）vs 超级炸弹（五炸/三王炸/四王炸） */
  tier?: BombTier;
  compact?: boolean;
}

function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 19.31 + salt * 73.17) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 轻量「真炸弹丢出去 + 爆燃火花」短促动画（约 0.9s，纯 SVG + Framer Motion，零 canvas）。
 * - standard（四炸 / 双王炸）：暖金琥珀焰爆 + 12 颗火星
 * - super（五炸 / 三王炸 / 四王炸）：绯红赤金双环爆裂 + 18 颗烈焰火星
 */
export const BombThrowFx: React.FC<BombThrowFxProps> = ({
  fxKey,
  origin,
  tier = 'standard',
  compact = false,
}) => {
  const isSuper = tier === 'super';
  const scale = compact ? 0.68 : 1;

  const startOffset =
    origin === 'left'
      ? { x: -110 * scale, y: -36 * scale }
      : origin === 'right'
      ? { x: 110 * scale, y: -36 * scale }
      : origin === 'center'
      ? { x: -56 * scale, y: -42 * scale }
      : { x: 0, y: 92 * scale };

  const sparks = useMemo(() => {
    const count = isSuper ? 18 : 12;
    const palette = isSuper
      ? ['#fff0b3', '#ff9b42', '#ff4757', '#ffd166', '#ff6b81']
      : ['#fff4cc', '#ffd166', '#ff943d', '#ff6b35'];
    return Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + (seeded(i, 1) - 0.5) * 0.28;
      const dist = ((isSuper ? 68 : 50) + seeded(i, 2) * (isSuper ? 62 : 44)) * scale;
      return {
        id: i,
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist - 6 * scale,
        size: ((isSuper ? 6 : 4.5) + seeded(i, 3) * 4) * scale,
        deg: (angle * 180) / Math.PI,
        color: palette[i % palette.length],
        len: (10 + seeded(i, 4) * 10) * scale,
      };
    });
  }, [isSuper, scale]);

  const bombSize = (isSuper ? 44 : 36) * scale;

  return (
    <div
      key={fxKey}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 8,
      }}
    >
      {/* 1. 铁炸弹抛物线飞入落点 */}
      <motion.div
        initial={{ x: startOffset.x, y: startOffset.y, scale: 0.65, rotate: origin === 'right' ? 40 : -40, opacity: 1 }}
        animate={{
          x: [startOffset.x, startOffset.x * 0.42, 0, 0],
          y: [startOffset.y, Math.min(startOffset.y, -48 * scale) - 24 * scale, 0, 0],
          scale: [0.65, 1.05, 1.25, 0.2],
          rotate: origin === 'right' ? [40, -120, -280, -300] : [-40, 120, 280, 300],
          opacity: [1, 1, 1, 0],
        }}
        transition={{ duration: 0.34, times: [0, 0.45, 0.86, 1], ease: [0.22, 0.82, 0.38, 1] }}
        style={{ position: 'absolute', width: bombSize, height: bombSize, zIndex: 3 }}
      >
        <svg viewBox="0 0 48 48" width={bombSize} height={bombSize}>
          <defs>
            <radialGradient id={`bm-${fxKey}`} cx="36%" cy="32%" r="65%">
              <stop offset="0%" stopColor={isSuper ? '#6c4d5b' : '#585e68'} />
              <stop offset="55%" stopColor={isSuper ? '#2b131c' : '#1e2228'} />
              <stop offset="100%" stopColor="#090a0d" />
            </radialGradient>
          </defs>
          {/* 炸弹铁球 + 高光 */}
          <circle cx="23" cy="28" r="15" fill={`url(#bm-${fxKey})`} stroke={isSuper ? '#ff9f68' : '#d8b774'} strokeWidth="1.4" />
          <ellipse cx="17" cy="22" rx="4.2" ry="2.6" transform="rotate(-32 17 22)" fill="rgba(255,255,255,0.34)" />
          {/* 灯芯颈部 */}
          <rect x="20" y="10" width="6" height="5" rx="1.5" fill={isSuper ? '#d9534f' : '#a8894c'} />
          {/* 燃烧引线 */}
          <path d="M23 10 Q28 4 35 7" fill="none" stroke="#c9a56e" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="36" cy="7" r="4.2" fill="#ffd166" />
          <circle cx="36" cy="7" r="2.2" fill="#fff8e1" />
        </svg>
      </motion.div>

      {/* 2. 瞬间火球爆燃核心 */}
      <motion.div
        initial={{ scale: 0.15, opacity: 0 }}
        animate={{ scale: [0.15, isSuper ? 2.15 : 1.65, isSuper ? 2.6 : 2], opacity: [0, 0.96, 0] }}
        transition={{ delay: 0.25, duration: isSuper ? 0.56 : 0.48, times: [0, 0.36, 1], ease: 'easeOut' }}
        style={{
          position: 'absolute',
          width: (isSuper ? 84 : 68) * scale,
          height: (isSuper ? 84 : 68) * scale,
          borderRadius: '50%',
          background: isSuper
            ? 'radial-gradient(circle, rgba(255,248,214,0.96) 0%, rgba(255,142,60,0.88) 38%, rgba(220,44,68,0.52) 70%, rgba(220,44,68,0) 100%)'
            : 'radial-gradient(circle, rgba(255,250,224,0.94) 0%, rgba(255,184,72,0.84) 40%, rgba(242,96,38,0.44) 72%, rgba(242,96,38,0) 100%)',
          zIndex: 2,
        }}
      />

      {/* 3. 爆裂冲击环（超级炸弹双环） */}
      <motion.div
        initial={{ scale: 0.35, opacity: 0 }}
        animate={{ scale: [0.35, isSuper ? 2.8 : 2.1], opacity: [0, 0.92, 0] }}
        transition={{ delay: 0.26, duration: isSuper ? 0.62 : 0.52, times: [0, 0.22, 1], ease: 'easeOut' }}
        style={{
          position: 'absolute',
          width: (isSuper ? 82 : 70) * scale,
          height: (isSuper ? 82 : 70) * scale,
          borderRadius: '50%',
          border: isSuper ? '3.5px solid #ff7b89' : '2.8px solid #ffd166',
          boxShadow: isSuper ? '0 0 28px rgba(255, 82, 102, 0.7)' : '0 0 20px rgba(255, 198, 64, 0.55)',
          zIndex: 1,
        }}
      />

      {isSuper && (
        <motion.div
          initial={{ scale: 0.25, opacity: 0 }}
          animate={{ scale: [0.25, 2.25], opacity: [0, 0.85, 0] }}
          transition={{ delay: 0.32, duration: 0.52, times: [0, 0.24, 1], ease: 'easeOut' }}
          style={{
            position: 'absolute',
            width: 82 * scale,
            height: 82 * scale,
            borderRadius: '50%',
            border: '2px solid #ffe08a',
            boxShadow: '0 0 18px rgba(255, 214, 102, 0.55)',
            zIndex: 1,
          }}
        />
      )}

      {/* 4. 放射状灼热火星 */}
      {sparks.map((sp) => (
        <motion.span
          key={sp.id}
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
          animate={{
            x: [0, sp.tx * 0.7, sp.tx],
            y: [0, sp.ty * 0.7, sp.ty + 10 * scale],
            scale: [0.3, 1.1, 0.15],
            opacity: [0, 1, 0],
          }}
          transition={{ delay: 0.26, duration: isSuper ? 0.58 : 0.48, times: [0, 0.35, 1], ease: 'easeOut' }}
          style={{
            position: 'absolute',
            width: sp.len,
            height: sp.size * 0.6,
            borderRadius: 999,
            background: sp.color,
            boxShadow: `0 0 8px ${sp.color}`,
            rotate: sp.deg,
            zIndex: 4,
          }}
        />
      ))}
    </div>
  );
};
