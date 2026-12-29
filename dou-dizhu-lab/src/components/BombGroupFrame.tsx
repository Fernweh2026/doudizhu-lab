import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { BombTier } from '../engine/gameEngine';

interface BombGroupFrameProps {
  mode: 'deal' | 'select';
  tier: BombTier;
  layer?: 'back' | 'front';
  style?: React.CSSProperties;
  compact?: boolean;
}

/**
 * 炸弹手牌特效组件：
 * - deal（起手提示）：紧凑流光变色边框
 * - select（选中特效）：多层跃动火焰轮廓（底蓝上红），纯 CSS fill-box 剧烈摇曳，WebView 满帧流畅
 */
export const BombGroupFrame: React.FC<BombGroupFrameProps> = ({
  mode,
  tier,
  layer = 'front',
  style,
  compact = false,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isSuper = tier === 'super';
  const radius = compact ? 8 : 10;

  if (mode === 'deal') {
    return (
      <div
        className={`bomb-prism-wrap ${isSuper ? 'super' : 'standard'}`}
        aria-hidden="true"
        style={{ borderRadius: radius, ...style }}
      >
        <div
          className="bomb-prism-ring"
          style={{ borderRadius: radius, padding: compact ? 1.8 : isSuper ? 2.4 : 2 }}
        >
          <div className={`bomb-prism-spinner ${isSuper ? 'super' : 'standard'}`} />
        </div>
      </div>
    );
  }

  // 后置层：多层不规则尖卷 SVG 火焰（纯 CSS fill-box 反相摇曳，动态感极强）
  if (layer === 'back') {
    const padX = compact ? 14 : 26;
    const padTop = compact ? 30 : 52;
    const padBot = compact ? 6 : 10;
    return (
      <div
        aria-hidden="true"
        style={{ position: 'absolute', pointerEvents: 'none', ...style }}
      >
        <div
          style={{
            position: 'absolute',
            left: -padX,
            right: -padX,
            top: -padTop,
            bottom: -padBot,
            pointerEvents: 'none',
          }}
        >
          <svg
            viewBox="0 0 240 200"
            preserveAspectRatio="none"
            width="100%"
            height="100%"
            style={{ overflow: 'visible', display: 'block' }}
          >
            <defs>
              <linearGradient id={`${uid}-outer`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#1e88ff" stopOpacity="0.68" />
                <stop offset="28%" stopColor="#38bdf8" stopOpacity="0.64" />
                <stop offset="48%" stopColor="#8b5cf6" stopOpacity="0.56" />
                <stop offset="68%" stopColor="#ff4d3b" stopOpacity="0.66" />
                <stop offset="88%" stopColor={isSuper ? '#ff1f40' : '#e62e3d'} stopOpacity="0.58" />
                <stop offset="100%" stopColor="#a81028" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`${uid}-inner`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#c4f4ff" stopOpacity="0.66" />
                <stop offset="30%" stopColor="#60c8ff" stopOpacity="0.58" />
                <stop offset="56%" stopColor="#ff9b5e" stopOpacity="0.52" />
                <stop offset="80%" stopColor="#ff3b4f" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#ff1744" stopOpacity="0" />
              </linearGradient>
              <filter id={`${uid}-soft`} x="-22%" y="-22%" width="144%" height="144%">
                <feGaussianBlur stdDeviation={compact ? '3.6' : '5.6'} />
              </filter>
              <filter id={`${uid}-midsoft`} x="-18%" y="-18%" width="136%" height="136%">
                <feGaussianBlur stdDeviation={compact ? '1.8' : '2.8'} />
              </filter>
            </defs>

            {/* 外层主火焰轮廓 */}
            <path
              className={`bomb-flame-svg-outer ${isSuper ? 'super' : ''}`}
              d={
                isSuper
                  ? 'M18,196 C4,162 2,126 14,92 C18,108 24,112 26,96 C18,72 28,44 48,24 C46,42 52,52 60,40 C58,20 72,8 88,2 C84,22 92,34 102,22 C108,10 120,4 128,0 C126,20 136,30 146,18 C154,10 166,14 172,26 C178,18 190,22 198,38 C202,52 208,46 212,34 C224,58 228,84 220,104 C228,96 234,90 236,80 C240,118 234,160 222,196 Z'
                  : 'M20,196 C8,166 6,132 18,102 C22,114 28,116 30,102 C24,80 34,54 52,36 C52,50 58,58 64,46 C66,28 80,16 96,10 C92,28 100,38 110,28 C116,18 126,12 134,8 C134,26 142,36 152,24 C162,16 174,22 180,38 C184,50 192,46 196,36 C210,58 218,86 214,108 C220,102 226,96 228,88 C232,124 228,164 218,196 Z'
              }
              fill={`url(#${uid}-outer)`}
              filter={`url(#${uid}-soft)`}
            />

            {/* 内层反相舞动尖火舌 */}
            <path
              className={`bomb-flame-svg-inner ${isSuper ? 'super' : ''}`}
              d={
                isSuper
                  ? 'M24,196 C14,168 12,138 22,110 C28,124 34,122 36,106 C30,84 40,56 58,40 C58,56 64,62 72,48 C74,30 88,18 102,14 C100,32 108,42 118,30 C124,18 134,14 142,10 C140,28 148,40 158,28 C166,22 178,28 184,46 C188,60 196,54 202,42 C214,66 218,92 212,114 C218,108 222,100 226,94 C228,128 224,166 214,196 Z'
                  : 'M26,196 C16,170 16,142 26,114 C30,126 36,124 38,112 C34,90 44,64 60,48 C60,62 66,68 74,56 C78,38 90,28 104,22 C102,38 110,48 118,38 C124,28 134,24 140,20 C140,36 148,46 156,36 C164,30 174,36 180,52 C184,64 192,60 196,48 C206,70 212,96 208,118 C214,112 218,106 220,100 C222,132 220,168 212,196 Z'
              }
              fill={`url(#${uid}-inner)`}
              filter={`url(#${uid}-midsoft)`}
              opacity="0.72"
            />

            {/* 左右侧翼上卷副焰 */}
            <path
              className="bomb-flame-side-left"
              d="M22,188 C2,174 -2,148 8,124 C10,138 14,142 18,130 C20,152 24,170 28,188 Z"
              fill={`url(#${uid}-outer)`}
              filter={`url(#${uid}-soft)`}
              opacity="0.68"
            />
            <path
              className="bomb-flame-side-right"
              d="M218,188 C238,174 242,148 232,124 C230,138 226,142 222,130 C220,152 216,170 212,188 Z"
              fill={`url(#${uid}-outer)`}
              filter={`url(#${uid}-soft)`}
              opacity="0.68"
            />
          </svg>
        </div>
      </div>
    );
  }

  // 前置层：底蓝上红轻柔洗染 + 跃动蓝焰舌尖 + 高速升腾火星
  const sparkCount = isSuper ? 12 : 8;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        pointerEvents: 'none',
        borderRadius: radius,
        overflow: 'visible',
        ...style,
      }}
    >
      <motion.div
        animate={{ opacity: isSuper ? [0.46, 0.68, 0.46] : [0.38, 0.58, 0.38] }}
        transition={{ duration: isSuper ? 0.65 : 0.95, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: radius,
          background: isSuper
            ? 'linear-gradient(0deg, rgba(42,162,255,0.24) 0%, rgba(56,148,255,0.08) 28%, rgba(255,80,72,0.03) 56%, rgba(255,58,64,0.16) 84%, rgba(214,26,52,0.28) 100%)'
            : 'linear-gradient(0deg, rgba(64,178,255,0.2) 0%, rgba(64,162,255,0.06) 28%, rgba(255,96,76,0.02) 56%, rgba(255,82,68,0.12) 84%, rgba(218,36,56,0.22) 100%)',
        }}
      />

      <svg
        viewBox="0 0 180 60"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          left: -4,
          right: -4,
          bottom: -2,
          width: 'calc(100% + 8px)',
          height: compact ? 24 : 36,
          pointerEvents: 'none',
          opacity: 0.54,
          filter: `blur(${compact ? 1.8 : 2.6}px)`,
        }}
      >
        <defs>
          <linearGradient id={`${uid}-base`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#d0f6ff" stopOpacity="0.9" />
            <stop offset="48%" stopColor="#38bdf8" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          className="bomb-flame-base-lick"
          d="M0,60 L0,40 Q10,20 18,36 Q28,6 38,34 Q52,18 62,38 Q76,8 88,36 Q102,16 112,38 Q126,6 138,34 Q152,18 164,36 Q172,22 180,38 L180,60 Z"
          fill={`url(#${uid}-base)`}
        />
      </svg>

      {Array.from({ length: sparkCount }).map((_, i) => {
        const leftPct = 4 + (i * 92) / Math.max(1, sparkCount - 1);
        const startBottom = `${6 + (i % 4) * 18}%`;
        const isLower = i % 2 === 0;
        const dx = (i % 2 === 0 ? 1 : -1) * (6 + (i % 3) * 6) * (compact ? 0.68 : 1);
        const dy = -(34 + (i % 4) * 16) * (compact ? 0.68 : 1);
        const size = ((isSuper ? 3.4 : 2.8) + (i % 2) * 1) * (compact ? 0.72 : 1);
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
            animate={{
              x: [0, dx * 0.55, dx],
              y: [0, dy * 0.5, dy],
              opacity: [0, 0.96, 0],
              scale: [0.4, 1.15, 0.2],
              backgroundColor: isLower
                ? ['#c4f2ff', '#38bdf8', '#ff5266']
                : ['#66ccff', '#ff7b54', '#ff3b52'],
            }}
            transition={{
              duration: (isSuper ? 0.62 : 0.82) + (i % 3) * 0.16,
              delay: (i * 0.11) % 0.75,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            style={{
              position: 'absolute',
              left: `${leftPct}%`,
              bottom: startBottom,
              width: size,
              height: size,
              borderRadius: '50%',
              background: isLower ? '#7ce0ff' : '#ff6b5c',
              boxShadow: isLower ? '0 0 6px #29a3ff' : '0 0 6px #ff3b52',
            }}
          />
        );
      })}
    </div>
  );
};
