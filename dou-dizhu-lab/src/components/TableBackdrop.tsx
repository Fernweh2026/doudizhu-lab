import React, { useId } from 'react';
import { TableStyleId } from '../types/appearance';

interface TableBackdropProps {
  styleId: TableStyleId;
  /** 是否启用轻微环境动效（星闪/竹影/灯晕） */
  motion?: boolean;
  /** 整体透明度（牌桌内可适度降低以减少对头像与手牌的穿插干扰） */
  opacity?: number;
  /** 缩略图紧凑模式（保证小卡片里木框与摆件按比例缩放） */
  compact?: boolean;
  /** 牌桌顶栏避让（避免边框与角饰压进顶部工具栏） */
  topInset?: boolean;
  /** 手机横屏紧凑顶栏避让（收紧至 38px，与素绒桌面及底牌区对齐） */
  compactTopInset?: boolean;
  /** 卡背微缩模式（隐藏重复外木边/双层内框，避免与卡背自身边框叠加） */
  forCardBack?: boolean;
  /** 覆盖容器类名（如预览缩略图） */
  className?: string;
}

/**
 * 纯 SVG 轻量意境牌桌背景层（零大体积位图，Web / 单文件 HTML / APK 通用）。
 * 通过 React useId() 生成唯一渐变 ID，支持主桌面与设置页缩略图同时挂载不冲突。
 */
export const TableBackdrop: React.FC<TableBackdropProps> = ({
  styleId,
  motion = true,
  opacity = 1,
  compact = false,
  topInset = false,
  compactTopInset = false,
  forCardBack = false,
  className,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  if (styleId === 'felt') return null;

  const wrapperClass = `${motion ? '' : 'ddz-backdrop-static'} ${className ?? ''}`.trim();

  return (
    <div
      className={wrapperClass}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        opacity,
        transition: 'opacity 0.25s ease',
      }}
      aria-hidden="true"
    >
      {styleId === 'ink' && (
        <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
          <defs>
            <radialGradient id={`${uid}-bg`} cx="52%" cy="38%" r="72%">
              <stop offset="0%" stopColor="#354043" />
              <stop offset="56%" stopColor="#20282b" />
              <stop offset="100%" stopColor="#111618" />
            </radialGradient>
            <radialGradient id={`${uid}-moon`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f2ead4" stopOpacity="0.28" />
              <stop offset="45%" stopColor="#d8cfb8" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#d8cfb8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-m1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#141a1d" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#0b0f11" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id={`${uid}-m2`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0d1214" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#090c0e" stopOpacity="0.96" />
            </linearGradient>
          </defs>
          <rect width="800" height="450" fill={`url(#${uid}-bg)`} />
          <circle cx="590" cy="128" r="142" fill={`url(#${uid}-moon)`} />
          <circle cx="590" cy="128" r="44" fill="#f0e6cc" opacity="0.17" />
          <path d="M-20,340 Q110,232 238,292 T490,276 T730,242 L830,312 L830,470 L-20,470 Z" fill={`url(#${uid}-m1)`} />
          <path d="M-20,390 Q158,308 318,360 T644,332 T830,368 L830,470 L-20,470 Z" fill={`url(#${uid}-m2)`} />
          <path d="M0,312 Q220,294 420,320 T800,298" fill="none" stroke="#e8e2d0" strokeOpacity="0.08" strokeWidth="26" />
          <g className="ddz-bamboo-sway" stroke="#0d1214" strokeOpacity="0.72" fill="#0d1214" fillOpacity="0.56">
            <path d="M44,-12 Q56,92 96,216" strokeWidth="4" fill="none" />
            <path d="M92,-12 Q88,66 136,158" strokeWidth="2.6" fill="none" />
            <ellipse cx="84" cy="82" rx="36" ry="6.2" transform="rotate(24 84 82)" />
            <ellipse cx="116" cy="110" rx="30" ry="5.5" transform="rotate(-14 116 110)" />
            <ellipse cx="52" cy="142" rx="32" ry="6" transform="rotate(42 52 142)" />
            <ellipse cx="104" cy="174" rx="34" ry="5.4" transform="rotate(16 104 174)" />
            <ellipse cx="156" cy="130" rx="26" ry="4.8" transform="rotate(-26 156 130)" />
          </g>
          <g opacity="0.22" stroke="#f0e6cc" strokeWidth="1.4" fill="none">
            <path d="M32,32 h52 M32,32 v44" />
            <path d="M768,32 h-52 M768,32 v44" />
            <path d="M32,418 h52 M32,418 v-44" />
            <path d="M768,418 h-52 M768,418 v-44" />
          </g>
          <rect x="708" y="346" width="28" height="28" rx="3" fill="#a8322d" opacity="0.62" />
          <text x="722" y="366" fontSize="15" textAnchor="middle" fill="#f7e9dc" opacity="0.88" fontFamily="serif">牌</text>
        </svg>
      )}

      {styleId === 'porcelain' && (
        /* 精修版「霁色青莲」：深蓝釉盘底构图（莲瓣盘壁 + 宝相花盘心 + 缠枝叶蔓 + 没骨半开清莲，避开顶栏与头像） */
        <>
          <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <radialGradient id={`${uid}-outer`} cx="50%" cy="48%" r="72%">
                <stop offset="0%" stopColor="#234678" />
                <stop offset="56%" stopColor="#162e52" />
                <stop offset="100%" stopColor="#0b182d" />
              </radialGradient>
              {/* 柔和瓷釉反光（左上方自然光晕） */}
              <radialGradient id={`${uid}-glaze`} cx="38%" cy="28%" r="58%">
                <stop offset="0%" stopColor="#5a88c4" stopOpacity="0.28" />
                <stop offset="48%" stopColor="#2a528a" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#0e1f3a" stopOpacity="0" />
              </radialGradient>
              {/* 青花底色细格釉纹 */}
              <radialGradient id={`${uid}-wellGlow`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#d8e9ff" stopOpacity="0.06" />
                <stop offset="70%" stopColor="#9ec2ee" stopOpacity="0.025" />
                <stop offset="100%" stopColor="#9ec2ee" stopOpacity="0" />
              </radialGradient>
              {/* 没骨半开清莲晕染渐变 */}
              <linearGradient id={`${uid}-lotusPt1`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e3f0ff" stopOpacity="0.44" />
                <stop offset="68%" stopColor="#9ec4ee" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#6c9ed6" stopOpacity="0.04" />
              </linearGradient>
              <linearGradient id={`${uid}-lotusPt2`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d0e6fc" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#7caee6" stopOpacity="0.05" />
              </linearGradient>
              <linearGradient id={`${uid}-lotusLeaf`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a8cdf5" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#6c9ed6" stopOpacity="0.05" />
              </linearGradient>
            </defs>

            <rect width="800" height="450" fill={`url(#${uid}-outer)`} />
            <rect width="800" height="450" fill={`url(#${uid}-glaze)`} />

            {/* 中央微亮盘底釉池 */}
            <ellipse cx="400" cy="232" rx="260" ry="150" fill={`url(#${uid}-wellGlow)`} />

            {/* 外环双线盘沿（椭圆盘壁） */}
            <g fill="none" stroke="#b9d6f8">
              <ellipse cx="400" cy="232" rx="318" ry="172" strokeOpacity="0.22" strokeWidth="1.4" />
              <ellipse cx="400" cy="232" rx="306" ry="163" strokeOpacity="0.14" strokeWidth="0.9" strokeDasharray="6 6" />
              {/* 细腻莲瓣环：24 枚放射状仰莲弧线 */}
              <g strokeOpacity="0.18" strokeWidth="1">
                {Array.from({ length: 24 }).map((_, i) => {
                  const a = (i * 15 * Math.PI) / 180;
                  const aNext = ((i + 1) * 15 * Math.PI) / 180;
                  const aMid = ((i + 0.5) * 15 * Math.PI) / 180;
                  const x1 = 400 + Math.cos(a) * 282;
                  const y1 = 232 + Math.sin(a) * 149;
                  const x2 = 400 + Math.cos(aNext) * 282;
                  const y2 = 232 + Math.sin(aNext) * 149;
                  const cx = 400 + Math.cos(aMid) * 304;
                  const cy = 232 + Math.sin(aMid) * 162;
                  return <path key={i} d={`M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`} />;
                })}
              </g>
              {/* 内环弦纹（界定盘心） */}
              <ellipse cx="400" cy="232" rx="280" ry="147" strokeOpacity="0.18" strokeWidth="1" />
            </g>

            {/* 盘心大幅没骨青莲花（柔和晕染层瓣 + 微金点蕊，干净无多余圆环） */}
            <g transform="translate(400, 238)">
              {/* 右下轻衬卷边荷叶 */}
              <path d="M22,22 C54,2 96,8 108,32 C84,48 44,50 18,32 Z" fill={`url(#${uid}-lotusLeaf)`} opacity="0.65" />
              <path d="M-24,24 C-56,10 -86,20 -92,38 C-68,48 -36,44 -16,30 Z" fill={`url(#${uid}-lotusLeaf)`} opacity="0.46" />
              {/* 外层平展大莲瓣（错落舒展，非死板等角扇面） */}
              <g opacity="0.62">
                <path d="M-12,18 C-48,14 -88,0 -106,-18 C-74,-18 -38,-4 -12,18 Z" fill={`url(#${uid}-lotusPt2)`} />
                <path d="M12,18 C48,14 88,0 106,-18 C74,-18 38,-4 12,18 Z" fill={`url(#${uid}-lotusPt2)`} />
                <path d="M-8,18 C-42,0 -74,-28 -76,-58 C-46,-36 -20,-8 -8,18 Z" fill={`url(#${uid}-lotusPt2)`} />
                <path d="M8,18 C42,0 74,-28 76,-58 C46,-36 20,-8 8,18 Z" fill={`url(#${uid}-lotusPt2)`} />
                <path d="M0,16 C-26,-14 -30,-56 -12,-84 C6,-54 12,-14 0,16 Z" fill={`url(#${uid}-lotusPt2)`} />
                <path d="M0,16 C-8,-16 8,-58 26,-82 C34,-50 22,-12 0,16 Z" fill={`url(#${uid}-lotusPt2)`} opacity="0.72" />
              </g>
              {/* 中层半拢青莲主瓣（没骨分水晕染，尖淡根幽） */}
              <g opacity="0.76">
                <path d="M-6,18 C-34,10 -62,-12 -64,-38 C-38,-22 -16,-2 -6,18 Z" fill={`url(#${uid}-lotusPt1)`} />
                <path d="M6,18 C34,10 62,-12 64,-38 C38,-22 16,-2 6,18 Z" fill={`url(#${uid}-lotusPt1)`} />
                <path d="M0,18 C-24,-6 -34,-42 -20,-70 C-2,-42 4,-8 0,18 Z" fill={`url(#${uid}-lotusPt1)`} />
                <path d="M0,18 C24,-6 34,-42 20,-70 C2,-42 -4,-8 0,18 Z" fill={`url(#${uid}-lotusPt1)`} />
                {/* 前排轻抱花瓣 */}
                <path d="M0,20 C-28,18 -46,6 -50,-10 C-28,-4 -12,6 0,20 Z" fill={`url(#${uid}-lotusPt1)`} opacity="0.82" />
                <path d="M0,20 C28,18 46,6 50,-10 C28,-4 12,6 0,20 Z" fill={`url(#${uid}-lotusPt1)`} opacity="0.82" />
              </g>
              {/* 中心主心瓣（纯没骨蓝白晕染，去掉突兀灰黄椭圆与点蕊，保持通体风格统一） */}
              <path d="M0,18 C-16,-4 -16,-36 0,-56 C16,-36 16,-4 0,18 Z" fill={`url(#${uid}-lotusPt1)`} opacity="0.72" />
              <path d="M0,18 C-11,4 -11,-12 0,-22 C11,-12 11,4 0,18 Z" fill={`url(#${uid}-lotusPt1)`} opacity="0.46" />
            </g>

            {/* 左右缠枝莲茎优雅 S 弧（柔美青花卷草，不再画怪眼睛） */}
            {[
              { sx: 1, tx: 0 },
              { sx: -1, tx: 800 },
            ].map(({ sx, tx }, idx) => (
              <g key={idx} transform={`translate(${tx}, 0) scale(${sx}, 1)`} fill="none" stroke="#b8d6f6" strokeLinecap="round">
                <path d="M62,152 C94,132 132,144 134,178 C136,208 104,226 116,262 C126,294 156,304 176,296" strokeOpacity="0.16" strokeWidth="1.5" />
                {/* 柔美卷叶 */}
                <path d="M98,140 C106,124 122,126 124,138 C114,142 104,144 98,140 Z" fill="#b8d6f6" fillOpacity="0.08" strokeOpacity="0.15" strokeWidth="1" />
                <path d="M128,200 C144,196 154,210 146,222 C136,218 128,210 128,200 Z" fill="#b8d6f6" fillOpacity="0.08" strokeOpacity="0.15" strokeWidth="1" />
                <path d="M126,274 C112,286 116,304 130,304 C132,292 132,282 126,274 Z" fill="#b8d6f6" fillOpacity="0.08" strokeOpacity="0.15" strokeWidth="1" />
                {/* 小巧花苞圆点 */}
                <circle cx="176" cy="296" r="4" fill="#c8e0fb" fillOpacity="0.18" stroke="none" />
                <circle cx="62" cy="152" r="3.2" fill="#e5c87e" fillOpacity="0.28" stroke="none" />
              </g>
            ))}

            {/* 盘底上下对称点珠（极细青花珍珠边） */}
            <g fill="#d0e4fc" opacity="0.28">
              <circle cx="400" cy="60" r="2.2" />
              <circle cx="386" cy="62" r="1.4" />
              <circle cx="414" cy="62" r="1.4" />
              <circle cx="400" cy="404" r="2.2" />
              <circle cx="386" cy="402" r="1.4" />
              <circle cx="414" cy="402" r="1.4" />
            </g>

            {/* 左下与右上没骨半开清莲（无生硬勾线，呼应卡面分水晕染风格） */}
            <g transform="translate(122 384) scale(1.18)">
              <path d="M-38,7 Q-8,2 20,5 T44,2" fill="none" stroke="#a6cbf2" strokeOpacity="0.18" strokeWidth="0.9" strokeLinecap="round" />
              <path d="M8,-2 C22,-9 38,-6 44,3 C35,10 18,11 6,4 Z" fill={`url(#${uid}-lotusLeaf)`} />
              <path d="M10,1 Q26,0 38,2.5" fill="none" stroke="#c8e2fc" strokeOpacity="0.14" strokeWidth="0.65" />
              <path d="M-12,15 Q-8,3 -4,-6" fill="none" stroke="#bcd9f9" strokeOpacity="0.28" strokeWidth="1.25" strokeLinecap="round" />
              <path d="M-4,-6 C-12,-14 -10,-27 -2,-32 C4,-24 4,-14 -4,-6 Z" fill={`url(#${uid}-lotusPt2)`} />
              <path d="M-4,-6 C4,-14 14,-21 21,-20 C16,-11 6,-6 -4,-6 Z" fill={`url(#${uid}-lotusPt2)`} />
              <path d="M-4,-6 C-18,-9 -27,-19 -23,-28 C-14,-23 -8,-14 -4,-6 Z" fill={`url(#${uid}-lotusPt1)`} />
              <path d="M-4,-6 C-9,-18 -2,-31 8,-33 C11,-23 6,-12 -4,-6 Z" fill={`url(#${uid}-lotusPt1)`} />
              <path d="M-4,-6 C6,-13 18,-15 24,-10 C15,-4 5,-3 -4,-6 Z" fill={`url(#${uid}-lotusPt1)`} />
              <circle cx="8" cy="-32" r="1.4" fill="#e6f2ff" fillOpacity="0.42" />
              <circle cx="-22.5" cy="-27" r="1.1" fill="#e6f2ff" fillOpacity="0.34" />
            </g>
            <g transform="translate(682 118) scale(-0.92 0.92)" opacity="0.78">
              <path d="M6,-2 C20,-9 34,-6 40,2 C32,9 16,10 4,4 Z" fill={`url(#${uid}-lotusLeaf)`} />
              <path d="M-10,14 Q-7,3 -4,-6" fill="none" stroke="#bcd9f9" strokeOpacity="0.22" strokeWidth="1.15" strokeLinecap="round" />
              <path d="M-4,-6 C-12,-14 -10,-27 -2,-32 C4,-24 4,-14 -4,-6 Z" fill={`url(#${uid}-lotusPt2)`} />
              <path d="M-4,-6 C4,-14 14,-21 21,-20 C16,-11 6,-6 -4,-6 Z" fill={`url(#${uid}-lotusPt2)`} />
              <path d="M-4,-6 C-18,-9 -27,-19 -23,-28 C-14,-23 -8,-14 -4,-6 Z" fill={`url(#${uid}-lotusPt1)`} />
              <path d="M-4,-6 C-9,-18 -2,-31 8,-33 C11,-23 6,-12 -4,-6 Z" fill={`url(#${uid}-lotusPt1)`} />
              <path d="M-4,-6 C6,-13 18,-15 24,-10 C15,-4 5,-3 -4,-6 Z" fill={`url(#${uid}-lotusPt1)`} />
              <circle cx="8" cy="-32" r="1.2" fill="#e6f2ff" fillOpacity="0.36" />
            </g>
          </svg>

          {/* 独立双线青花釉沿边框与四角如意云纹（避开顶栏，适应所有屏幕比例） */}
          <div
            style={{
              position: 'absolute',
              top: compact ? 5 : topInset ? (compactTopInset ? 38 : 'clamp(56px, 7.6vh, 66px)') : 'clamp(12px, 2vh, 22px)',
              right: compact ? 5 : 'clamp(10px, 1.2vw, 18px)',
              bottom: compact ? 5 : 'clamp(10px, 1.4vh, 16px)',
              left: compact ? 5 : 'clamp(10px, 1.2vw, 18px)',
              borderRadius: compact ? 8 : 'clamp(22px, 3vw, 42px)',
              border: '1px solid rgba(182, 212, 248, 0.3)',
              boxShadow: compact
                ? 'none'
                : 'inset 0 0 0 5px rgba(10, 24, 48, 0.16), inset 0 0 0 6px rgba(227, 196, 122, 0.18)',
              pointerEvents: 'none',
            }}
          >
            {!compact &&
              [
                { k: 'tl', s: { top: 10, left: 10, transform: 'rotate(0deg)' } },
                { k: 'tr', s: { top: 10, right: 10, transform: 'rotate(90deg)' } },
                { k: 'br', s: { bottom: 10, right: 10, transform: 'rotate(180deg)' } },
                { k: 'bl', s: { bottom: 10, left: 10, transform: 'rotate(270deg)' } },
              ].map(({ k, s }) => (
                <svg key={k} viewBox="0 0 42 42" style={{ position: 'absolute', width: 32, height: 32, opacity: 0.42, ...s }}>
                  <path d="M4,34 C4,14 14,4 34,4" fill="none" stroke="#c8e0fb" strokeWidth="1.4" />
                  <path d="M10,26 C10,16 16,10 26,10" fill="none" stroke="#e3c47a" strokeWidth="1" />
                  <circle cx="14" cy="14" r="2.2" fill="#c8e0fb" />
                  <circle cx="4" cy="36" r="1.4" fill="#c8e0fb" />
                  <circle cx="36" cy="4" r="1.4" fill="#c8e0fb" />
                </svg>
              ))}
          </div>
        </>
      )}

      {styleId === 'lacquer' && (
        <>
          <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <radialGradient id={`${uid}-bg`} cx="46%" cy="42%" r="70%">
                <stop offset="0%" stopColor="#282124" />
                <stop offset="60%" stopColor="#151114" />
                <stop offset="100%" stopColor="#0b090b" />
              </radialGradient>
              <linearGradient id={`${uid}-wave`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#c89a3c" stopOpacity="0.02" />
                <stop offset="45%" stopColor="#f2d27a" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#b8862b" stopOpacity="0.03" />
              </linearGradient>
            </defs>
            <rect width="800" height="450" fill={`url(#${uid}-bg)`} />
            <path d="M-40,428 C160,245 380,305 520,168 C620,68 730,48 840,20 L840,120 C696,180 616,240 484,332 C324,442 130,432 -40,480 Z" fill={`url(#${uid}-wave)`} />
            <path d="M-20,382 C190,256 356,276 500,130 C600,28 716,24 820,-8" fill="none" stroke="#f0cd70" strokeOpacity="0.32" strokeWidth="1.6" />
            <g>
              <circle cx="184" cy="304" r="4.2" fill="#f3d47e" opacity="0.5" />
              <circle cx="244" cy="272" r="2.6" fill="#89e3d9" opacity="0.44" />
              <circle cx="328" cy="260" r="5" fill="#e5be62" opacity="0.36" />
              <circle cx="430" cy="218" r="3" fill="#c79cf2" opacity="0.42" />
              <circle cx="512" cy="158" r="5.4" fill="#f6db88" opacity="0.46" />
              <circle cx="588" cy="120" r="3.2" fill="#8ee3cf" opacity="0.38" />
              <circle cx="672" cy="80" r="4" fill="#f2cf70" opacity="0.46" />
              <polygon points="632,106 644,98 640,114" fill="#d9a5ff" opacity="0.36" />
              <polygon points="284,284 296,274 294,292" fill="#7be8db" opacity="0.34" />
              <polygon points="468,188 476,180 480,192" fill="#f5d57e" opacity="0.36" />
            </g>
          </svg>

          {/* 独立 CSS 剔红描金漆盘外缘 + 螺钿角饰（卡背模式下省略内层重复矩形框） */}
          {!forCardBack && (
          <div
            style={{
              position: 'absolute',
              top: compact ? 5 : topInset ? (compactTopInset ? 38 : 'clamp(56px, 7.6vh, 66px)') : 14,
              bottom: compact ? 5 : 14,
              left: compact ? 5 : 16,
              right: compact ? 5 : 16,
              borderRadius: compact ? 8 : 18,
              border: compact
                ? '1.5px solid rgba(176, 56, 46, 0.72)'
                : '3px solid rgba(154, 42, 34, 0.78)',
              boxShadow: compact
                ? 'inset 0 0 0 1px rgba(237, 208, 123, 0.48)'
                : '0 0 0 1px rgba(237, 208, 123, 0.34), inset 0 0 0 1px rgba(237, 208, 123, 0.62), inset 0 0 0 6px rgba(18, 12, 14, 0.72), inset 0 0 0 7px rgba(237, 208, 123, 0.32)',
              pointerEvents: 'none',
            }}
          >
            {/* 四角剔红描金工字回纹 + 螺钿虹彩菱片 */}
            {[
              { style: { top: -1, left: -1 }, rot: 0 },
              { style: { top: -1, right: -1 }, rot: 90 },
              { style: { bottom: -1, right: -1 }, rot: 180 },
              { style: { bottom: -1, left: -1 }, rot: 270 },
            ].map((c, idx) => (
              <svg
                key={idx}
                viewBox="0 0 46 46"
                width={compact ? 14 : 38}
                height={compact ? 14 : 38}
                style={{
                  position: 'absolute',
                  ...c.style,
                  transform: `rotate(${c.rot}deg)`,
                  opacity: 0.9,
                }}
              >
                {/* 外金折角框 + 内回纹 */}
                <path
                  d="M2 40 V12 Q2 2 12 2 H40 M9 32 V13 Q9 9 13 9 H32 M16 24 V16 H24"
                  fill="none"
                  stroke="#edd07b"
                  strokeWidth={compact ? '2.6' : '1.65'}
                  strokeLinecap="square"
                />
                {/* 螺钿虹彩小菱片（青碧 + 藕紫交替反光） */}
                <polygon
                  points="13,13 18,9.5 21.5,13 18,16.5"
                  fill={idx % 2 === 0 ? '#8ee3cf' : '#d6a8ff'}
                  opacity="0.72"
                />
                <circle cx="10.5" cy="10.5" r="1.4" fill="#f7e2a0" />
              </svg>
            ))}

            {/* 中线两侧描金菱花扣（强化漆盘边框节奏感） */}
            {!compact && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: -5,
                    top: '50%',
                    width: 8,
                    height: 8,
                    transform: 'translateY(-50%) rotate(45deg)',
                    background: '#1a1114',
                    border: '1.5px solid #edd07b',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    right: -5,
                    top: '50%',
                    width: 8,
                    height: 8,
                    transform: 'translateY(-50%) rotate(45deg)',
                    background: '#1a1114',
                    border: '1.5px solid #edd07b',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: -5,
                    left: '50%',
                    width: 8,
                    height: 8,
                    transform: 'translateX(-50%) rotate(45deg)',
                    background: '#1a1114',
                    border: '1.5px solid #edd07b',
                  }}
                />
              </>
            )}
          </div>
          )}
        </>
      )}

      {styleId === 'bamboo' && (
        <>
          {/* 基底：柔和斜阳苔绿席面 + 摇曳竹影（保持原色与光影氛围） */}
          <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <radialGradient id={`${uid}-felt`} cx="35%" cy="28%" r="78%">
                <stop offset="0%" stopColor="#485334" />
                <stop offset="56%" stopColor="#2c3521" />
                <stop offset="100%" stopColor="#171d12" />
              </radialGradient>
              <linearGradient id={`${uid}-shaft`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffe8b0" stopOpacity="0.22" />
                <stop offset="50%" stopColor="#ffe2a0" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#ffe2a0" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="800" height="450" fill={`url(#${uid}-felt)`} />
            <polygon points="0,0 330,0 640,450 220,450" fill={`url(#${uid}-shaft)`} />
            <polygon points="420,0 570,0 800,305 800,420" fill={`url(#${uid}-shaft)`} opacity="0.58" />
            <g className="ddz-bamboo-sway" fill="#0d140a" fillOpacity="0.34">
              <path d="M110,-16 L136,466" stroke="#0d140a" strokeOpacity="0.22" strokeWidth="9" />
              <ellipse cx="196" cy="96" rx="88" ry="13" transform="rotate(28 196 96)" />
              <ellipse cx="244" cy="146" rx="68" ry="10.5" transform="rotate(10 244 146)" />
              <ellipse cx="84" cy="192" rx="76" ry="11.5" transform="rotate(42 84 192)" />
              <ellipse cx="204" cy="248" rx="64" ry="9.5" transform="rotate(-12 204 248)" />
              <ellipse cx="304" cy="282" rx="56" ry="8.5" transform="rotate(22 304 282)" />
              <ellipse cx="652" cy="110" rx="84" ry="12" transform="rotate(-24 652 110)" />
              <ellipse cx="696" cy="170" rx="60" ry="9.5" transform="rotate(-8 696 170)" />
            </g>
          </svg>

          {/* 细密竹篾横纹 + 经纬包线（一眼突出“竹席”编织肌理，任何宽高比均清晰） */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(226, 206, 152, 0.042) 0px, rgba(226, 206, 152, 0.042) 1px, transparent 1px, transparent 7px), repeating-linear-gradient(0deg, rgba(10, 14, 8, 0.08) 0px, rgba(10, 14, 8, 0.08) 1px, transparent 1px, transparent 21px)',
              pointerEvents: 'none',
            }}
          />
          {/* 两条纵向竹席编绳暗线 */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '16%',
              width: 3,
              borderLeft: '1px solid rgba(223, 191, 127, 0.12)',
              borderRight: '1px solid rgba(10, 14, 8, 0.2)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              right: '16%',
              width: 3,
              borderLeft: '1px solid rgba(10, 14, 8, 0.2)',
              borderRight: '1px solid rgba(223, 191, 127, 0.12)',
              pointerEvents: 'none',
            }}
          />

          {/* 仅上下留宽木边（卡背模式下省略上下木条，避免与卡背木框双重叠加） */}
          {!forCardBack && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderTopStyle: 'solid',
              borderBottomStyle: 'solid',
              borderTopWidth: compact ? 7 : 'clamp(16px, 2.4vh, 24px)',
              borderBottomWidth: compact ? 7 : 'clamp(16px, 2.4vh, 24px)',
              borderLeftWidth: 0,
              borderRightWidth: 0,
              borderColor: '#4c3221',
              boxShadow: compact
                ? 'inset 0 1px 0 rgba(223, 191, 127, 0.34), inset 0 -1px 0 rgba(223, 191, 127, 0.34)'
                : 'inset 0 1px 0 rgba(223, 191, 127, 0.38), inset 0 -1px 0 rgba(223, 191, 127, 0.38), inset 0 8px 18px rgba(0, 0, 0, 0.34), inset 0 -8px 18px rgba(0, 0, 0, 0.34)',
              pointerEvents: 'none',
            }}
          />
          )}

          {/* 右下留白角：俯视青瓷茶盏 + 乌木茶托（强化“竹席茶桌”意境，不干扰手牌与头像） */}
          <svg
            viewBox="0 0 110 110"
            style={{
              position: 'absolute',
              right: compact ? 7 : 'clamp(18px, 2.4vw, 34px)',
              bottom: compact ? 10 : 'clamp(24px, 3.2vh, 38px)',
              width: compact ? 22 : 'clamp(56px, 6.2vw, 88px)',
              height: compact ? 22 : 'clamp(56px, 6.2vw, 88px)',
              opacity: compact ? 0.56 : 0.42,
              pointerEvents: 'none',
            }}
          >
            {/* 茶托柔影 */}
            <circle cx="58" cy="58" r="40" fill="rgba(0,0,0,0.38)" />
            {/* 乌木茶托 */}
            <circle cx="54" cy="54" r="39" fill="#3a2518" stroke="#dfbf7f" strokeOpacity="0.34" strokeWidth="1.2" />
            <circle cx="54" cy="54" r="32" fill="#2c1c12" stroke="#dfbf7f" strokeOpacity="0.16" strokeWidth="0.9" />
            {/* 青瓷茶盏 */}
            <circle cx="54" cy="54" r="24" fill="#6f8776" stroke="#d8e4d8" strokeOpacity="0.5" strokeWidth="1.4" />
            <circle cx="54" cy="54" r="19.5" fill="#4f6448" />
            {/* 盏内清茶微光 */}
            <path d="M40,48 A16,16 0 0 1 62,40" fill="none" stroke="#f0e8c8" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
            {/* 一片漂浮茶叶 */}
            <ellipse cx="58" cy="59" rx="4.2" ry="1.4" transform="rotate(-28 58 59)" fill="#2a351e" opacity="0.7" />
          </svg>
        </>
      )}

      {styleId === 'astrolabe' && (
        <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
          <defs>
            <radialGradient id={`${uid}-neb`} cx="50%" cy="46%" r="72%">
              <stop offset="0%" stopColor="#2c2454" />
              <stop offset="52%" stopColor="#191636" />
              <stop offset="100%" stopColor="#0a0918" />
            </radialGradient>
          </defs>
          <rect width="800" height="450" fill={`url(#${uid}-neb)`} />
          <g fill="none" stroke="#e6c97a" strokeOpacity="0.24">
            <circle cx="400" cy="225" r="180" strokeWidth="2" />
            <circle cx="400" cy="225" r="160" strokeWidth="1.2" strokeDasharray="5 9" />
            <circle cx="400" cy="225" r="114" strokeWidth="1.2" />
            <line x1="186" y1="225" x2="614" y2="225" strokeOpacity="0.16" />
            <line x1="400" y1="26" x2="400" y2="424" strokeOpacity="0.16" />
            <ellipse cx="400" cy="225" rx="284" ry="104" transform="rotate(-14 400 225)" strokeOpacity="0.18" />
          </g>
          <g stroke="#9dc4ff" strokeOpacity="0.22" strokeWidth="1.2" fill="none">
            <polyline points="62,108 128,84 168,132 224,112" />
            <polyline points="584,82 656,118 720,74 752,146" />
            <polyline points="602,358 672,330 736,374" />
            <polyline points="48,342 108,368 158,336" />
          </g>
          <g fill="#f7e6b2">
            <circle className="ddz-twinkle" cx="62" cy="108" r="3.4" />
            <circle className="ddz-twinkle-2" cx="128" cy="84" r="2.6" />
            <circle className="ddz-twinkle" cx="168" cy="132" r="3" />
            <circle className="ddz-twinkle-2" cx="224" cy="112" r="2.1" />
            <circle className="ddz-twinkle" cx="584" cy="82" r="3" />
            <circle className="ddz-twinkle-2" cx="656" cy="118" r="3.6" />
            <circle className="ddz-twinkle" cx="720" cy="74" r="2.6" />
            <circle className="ddz-twinkle-2" cx="752" cy="146" r="3.2" />
            <circle className="ddz-twinkle" cx="602" cy="358" r="2.8" />
            <circle className="ddz-twinkle-2" cx="672" cy="330" r="3.4" />
            <circle className="ddz-twinkle" cx="736" cy="374" r="2.4" />
            <circle className="ddz-twinkle-2" cx="108" cy="368" r="2.8" />
          </g>
        </svg>
      )}

      {styleId === 'leather' && (
        <>
          <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <radialGradient id={`${uid}-bg`} cx="50%" cy="46%" r="70%">
                <stop offset="0%" stopColor="#5a3326" />
                <stop offset="58%" stopColor="#3a1e17" />
                <stop offset="100%" stopColor="#1c0e0b" />
              </radialGradient>
              <radialGradient id={`${uid}-lamp`} cx="50%" cy="42%" r="48%">
                <stop offset="0%" stopColor="#ffd99a" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ffd99a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="800" height="450" fill={`url(#${uid}-bg)`} />
            <rect width="800" height="450" fill={`url(#${uid}-lamp)`} />
            <g opacity="0.06" fill="#ffd99a" textAnchor="middle" fontSize="56">
              <text x="278" y="246">♠</text><text x="358" y="246">♥</text>
              <text x="442" y="246">♣</text><text x="522" y="246">♦</text>
            </g>
          </svg>

          {/* 独立皮革车缝虚线框 + 内压痕（卡背模式下省略重复外框） */}
          {!forCardBack && (
          <div
            style={{
              position: 'absolute',
              top: compact ? 6 : topInset ? (compactTopInset ? 38 : 'clamp(56px, 7.6vh, 66px)') : 'clamp(12px, 2vh, 22px)',
              right: compact ? 6 : 'clamp(10px, 1.2vw, 18px)',
              bottom: compact ? 6 : 'clamp(10px, 1.4vh, 16px)',
              left: compact ? 6 : 'clamp(10px, 1.2vw, 18px)',
              borderRadius: compact ? 8 : 'clamp(16px, 2.2vw, 26px)',
              border: `${compact ? 1 : 1.5}px dashed rgba(217, 174, 110, 0.42)`,
              boxShadow: compact
                ? 'none'
                : 'inset 0 0 0 10px rgba(24, 11, 8, 0.34), inset 0 0 0 11px rgba(217, 174, 110, 0.12)',
              pointerEvents: 'none',
            }}
          >
            {/* 四角黄铜包角与铆钉（随框自动避让顶栏） */}
            {[
              { corner: 'tl', style: { top: -2, left: -2, transform: 'rotate(0deg)' } },
              { corner: 'tr', style: { top: -2, right: -2, transform: 'rotate(90deg)' } },
              { corner: 'br', style: { bottom: -2, right: -2, transform: 'rotate(180deg)' } },
              { corner: 'bl', style: { bottom: -2, left: -2, transform: 'rotate(270deg)' } },
            ].map(({ corner, style }) => (
              <svg
                key={corner}
                viewBox="0 0 40 40"
                style={{
                  position: 'absolute',
                  width: compact ? 14 : 34,
                  height: compact ? 14 : 34,
                  opacity: 0.78,
                  pointerEvents: 'none',
                  ...style,
                }}
              >
                <path d="M0,30 L0,0 L30,0 L22,8 L14,14 L8,22 Z" fill="#c99a52" />
                <circle cx="11" cy="11" r="2.6" fill="#5e3d16" />
              </svg>
            ))}
          </div>
          )}
        </>
      )}

      {styleId === 'lantern' && (
        /* 精修版「红灯贺岁」：织锦暗纹绯红底 + 立体描金宫灯与盘长结 + 垂丝流光烟花 + 莲瓣福字窗花 + 工笔水墨红梅枝 */
        <>
          <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              {/* 暖绯红丝绒径向基底 */}
              <radialGradient id={`${uid}-bg`} cx="50%" cy="46%" r="76%">
                <stop offset="0%" stopColor="#6f1c24" />
                <stop offset="52%" stopColor="#460f16" />
                <stop offset="100%" stopColor="#1e0508" />
              </radialGradient>
              {/* 丝绸织锦暗纹 */}
              <pattern id={`${uid}-brocade`} width="56" height="56" patternUnits="userSpaceOnUse">
                <g fill="none" stroke="#f3cf80" strokeOpacity="0.065" strokeWidth="0.9">
                  <path d="M28,4 Q38,18 52,28 Q38,38 28,52 Q18,38 4,28 Q18,18 28,4 Z" />
                  <circle cx="28" cy="28" r="7" />
                  <circle cx="28" cy="28" r="2.2" fill="#f3cf80" fillOpacity="0.045" stroke="none" />
                  <path d="M0,0 Q8,8 0,16 M56,0 Q48,8 56,16 M0,56 Q8,48 0,40 M56,56 Q48,48 56,40" />
                </g>
              </pattern>
              {/* 宫灯暖光光晕 */}
              <radialGradient id={`${uid}-halo`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.48" />
                <stop offset="38%" stopColor="#eb7d2e" stopOpacity="0.18" />
                <stop offset="72%" stopColor="#a8281e" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#a8281e" stopOpacity="0" />
              </radialGradient>
              {/* 立体灯笼绸面渐变（内透烛光） */}
              <radialGradient id={`${uid}-silk`} cx="46%" cy="44%" r="58%">
                <stop offset="0%" stopColor="#fff0b8" stopOpacity="0.98" />
                <stop offset="30%" stopColor="#f5923e" stopOpacity="0.94" />
                <stop offset="68%" stopColor="#be2423" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#690e14" stopOpacity="0.98" />
              </radialGradient>
              {/* 描金帽饰金属渐变 */}
              <linearGradient id={`${uid}-goldCap`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8d6220" />
                <stop offset="32%" stopColor="#f2d282" />
                <stop offset="56%" stopColor="#fff0be" />
                <stop offset="82%" stopColor="#c9953c" />
                <stop offset="100%" stopColor="#724b14" />
              </linearGradient>
              {/* 烟花柔和辉光 */}
              <radialGradient id={`${uid}-fwGlow`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffe49e" stopOpacity="0.28" />
                <stop offset="55%" stopColor="#f09a42" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#f09a42" stopOpacity="0" />
              </radialGradient>
              {/* 梅瓣柔润渐变 */}
              <radialGradient id={`${uid}-petalA`} cx="45%" cy="62%" r="60%">
                <stop offset="0%" stopColor="#c94b58" stopOpacity="0.88" />
                <stop offset="55%" stopColor="#f4c7c4" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#fff2ee" stopOpacity="0.94" />
              </radialGradient>
              <radialGradient id={`${uid}-petalB`} cx="45%" cy="60%" r="62%">
                <stop offset="0%" stopColor="#a83040" stopOpacity="0.88" />
                <stop offset="60%" stopColor="#e89da2" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#fce2df" stopOpacity="0.92" />
              </radialGradient>
              {/* 梅枝墨褐渐变 */}
              <linearGradient id={`${uid}-bark`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3c1a1c" />
                <stop offset="55%" stopColor="#260d10" />
                <stop offset="100%" stopColor="#140608" />
              </linearGradient>
              {/* 流苏垂丝渐变 */}
              <linearGradient id={`${uid}-tassel`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8df96" />
                <stop offset="45%" stopColor="#d9422e" />
                <stop offset="100%" stopColor="#9c1b1d" />
              </linearGradient>
              {/* 周边暗角遮罩 */}
              <radialGradient id={`${uid}-vig`} cx="50%" cy="48%" r="72%">
                <stop offset="40%" stopColor="#000000" stopOpacity="0" />
                <stop offset="100%" stopColor="#120204" stopOpacity="0.46" />
              </radialGradient>
            </defs>

            {/* 1. 织锦底 */}
            <rect width="800" height="450" fill={`url(#${uid}-bg)`} />
            <rect width="800" height="450" fill={`url(#${uid}-brocade)`} />

            {/* 2. 左上留白空区：垂丝流光金色烟花（弧形拖尾，告别硬直线） */}
            <g transform="translate(216, 128)" className="ddz-twinkle">
              <circle cx="0" cy="0" r="64" fill={`url(#${uid}-fwGlow)`} />
              {[0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180, 202.5, 225, 247.5, 270, 292.5, 315, 337.5].map((deg, idx) => {
                const len = idx % 2 === 0 ? 44 : 30;
                const droop = idx % 2 === 0 ? 8 : 4;
                return (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <path
                      d={`M10,0 Q${len * 0.62},${droop * -0.35} ${len},${droop}`}
                      fill="none"
                      stroke="#f8db8b"
                      strokeOpacity={idx % 2 === 0 ? 0.56 : 0.34}
                      strokeWidth={idx % 2 === 0 ? 1.3 : 0.9}
                      strokeLinecap="round"
                    />
                    <circle cx={len} cy={droop} r={idx % 2 === 0 ? 1.6 : 1.05} fill="#fff0be" opacity={idx % 2 === 0 ? 0.85 : 0.55} />
                  </g>
                );
              })}
              {/* 内环细碎金点 */}
              {[11, 56, 101, 146, 191, 236, 281, 326].map((deg) => (
                <circle key={`in-${deg}`} transform={`rotate(${deg})`} cx="19" cy="0" r="1.1" fill="#ffe7a6" opacity="0.65" />
              ))}
            </g>
            {/* 小朵副烟花 */}
            <g transform="translate(154, 174) scale(0.56)" className="ddz-twinkle-2">
              <circle cx="0" cy="0" r="46" fill={`url(#${uid}-fwGlow)`} />
              {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
                <g key={deg} transform={`rotate(${deg})`}>
                  <path d="M8,0 Q24,-3 34,5" fill="none" stroke="#f6d57e" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
                  <circle cx="34" cy="5" r="1.5" fill="#fff0be" opacity="0.72" />
                </g>
              ))}
            </g>

            {/* 3. 右上留白空区：莲瓣雕花「福」字窗花（精修镂空感） */}
            <g transform="translate(588, 130)">
              {/* 外层柔和光晕 */}
              <circle cx="0" cy="0" r="56" fill={`url(#${uid}-fwGlow)`} opacity="0.55" />
              {/* 八角莲瓣外框 */}
              <g transform="rotate(45)">
                <rect x="-39" y="-39" width="78" height="78" rx="6" fill="#7d151b" fillOpacity="0.58" stroke={`url(#${uid}-goldCap)`} strokeWidth="1.8" />
                <rect x="-33" y="-33" width="66" height="66" rx="3" fill="none" stroke="#f6d887" strokeOpacity="0.42" strokeWidth="0.9" />
                {/* 镂空回纹四角 */}
                <g fill="none" stroke="#f5d580" strokeOpacity="0.48" strokeWidth="1.1">
                  <path d="M-33,-21 h12 v-12 M33,-21 h-12 v-12 M-33,21 h12 v12 M33,21 h-12 v12" />
                </g>
                {/* 四枚如意圆珠 */}
                <circle cx="-39" cy="0" r="3" fill="#f2cf7c" opacity="0.72" />
                <circle cx="39" cy="0" r="3" fill="#f2cf7c" opacity="0.72" />
                <circle cx="0" cy="-39" r="3" fill="#f2cf7c" opacity="0.72" />
                <circle cx="0" cy="39" r="3" fill="#f2cf7c" opacity="0.72" />
              </g>
              {/* 立体压印「福」字 */}
              <text x="1" y="16" textAnchor="middle" fontSize="42" fontWeight="700" fill="#2d0609" opacity="0.52" fontFamily="'STKaiti','KaiTi','Songti SC',serif">福</text>
              <text x="0" y="15" textAnchor="middle" fontSize="42" fontWeight="700" fill="#fae096" opacity="0.82" fontFamily="'STKaiti','KaiTi','Songti SC',serif">福</text>
            </g>

            {/* 4. 左上主宫灯：立体饱满绸面 + 描金莲花帽 + 曲弧灯骨 + 盘长中国结 + 多丝流苏 */}
            <g className="ddz-lantern-pulse">
              <circle cx="88" cy="108" r="96" fill={`url(#${uid}-halo)`} />
            </g>
            <g transform="translate(50, 26)">
              {/* 挂绳 */}
              <line x1="38" y1="-30" x2="38" y2="16" stroke="#f0cd76" strokeWidth="1.6" />
              <circle cx="38" cy="16" r="3.2" fill={`url(#${uid}-goldCap)`} />
              {/* 顶盖莲瓣描金帽 */}
              <path d="M16,23 Q38,13 60,23 L65,29 L11,29 Z" fill={`url(#${uid}-goldCap)`} />
              <path d="M18,23 Q38,17 58,23" fill="none" stroke="#6d4714" strokeOpacity="0.55" strokeWidth="0.9" />
              {/* 宫灯立体灯身 */}
              <path d="M14,29 C-1,48 -1,76 16,94 L60,94 C77,76 77,48 62,29 Z" fill={`url(#${uid}-silk)`} />
              {/* 立体曲面灯骨 */}
              <path d="M26,29 C16,48 16,76 27,94 M50,29 C60,48 60,76 49,94" fill="none" stroke="#7d1418" strokeOpacity="0.52" strokeWidth="1.3" />
              <line x1="38" y1="29" x2="38" y2="94" stroke="#ffe5a3" strokeOpacity="0.34" strokeWidth="0.9" />
              {/* 灯腹金线纹带 */}
              <path d="M4,61 Q38,67 72,61" fill="none" stroke="#fae098" strokeOpacity="0.28" strokeWidth="0.9" strokeDasharray="3 2" />
              {/* 丝绸左侧高光弧 */}
              <path d="M19,37 C11,52 11,72 20,86" fill="none" stroke="#fff3c9" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
              {/* 底部金托 */}
              <path d="M16,94 L60,94 L54,102 L22,102 Z" fill={`url(#${uid}-goldCap)`} />
              {/* 盘长中国结（交织圆环） */}
              <g transform="translate(38, 114)" fill="none" stroke="#c9292b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="0" y1="-12" x2="0" y2="-8" stroke="#f2cf7c" strokeWidth="1.4" />
                <path d="M-7,-7 L7,7 M7,-7 L-7,7" />
                <rect x="-6.5" y="-6.5" width="13" height="13" rx="2.5" transform="rotate(45)" />
                <circle cx="0" cy="0" r="2.2" fill="#f5d57e" stroke="none" />
                <circle cx="-9" cy="0" r="2.2" strokeWidth="1.5" />
                <circle cx="9" cy="0" r="2.2" strokeWidth="1.5" />
              </g>
              {/* 渐变多丝长流苏 */}
              <g transform="translate(38, 126)">
                <path d="M-3,0 L3,0 L4,6 L-4,6 Z" fill={`url(#${uid}-goldCap)`} />
                <path d="M-3.5,6 Q-6,22 -7,36 M-1.5,6 Q-2.5,24 -2.8,42 M0,6 L0,45 M1.5,6 Q2.5,24 2.8,42 M3.5,6 Q6,22 7,36" fill="none" stroke={`url(#${uid}-tassel)`} strokeWidth="1.25" strokeLinecap="round" />
              </g>
            </g>

            {/* 5. 右上远景副灯（缩小升高形成纵深） */}
            <g className="ddz-lantern-pulse" style={{ animationDelay: '1.8s' }}>
              <circle cx="718" cy="84" r="68" fill={`url(#${uid}-halo)`} opacity="0.82" />
            </g>
            <g transform="translate(694, 24) scale(0.8)" opacity="0.92">
              <line x1="30" y1="-34" x2="30" y2="12" stroke="#f0cd76" strokeWidth="1.4" />
              <path d="M12,18 Q30,10 48,18 L52,23 L8,23 Z" fill={`url(#${uid}-goldCap)`} />
              <path d="M10,23 C-2,40 -2,64 12,80 L48,80 C62,64 62,40 50,23 Z" fill={`url(#${uid}-silk)`} />
              <path d="M22,23 C14,40 14,64 22,80 M38,23 C46,40 46,64 38,80" fill="none" stroke="#7d1418" strokeOpacity="0.48" strokeWidth="1.2" />
              <path d="M16,31 C9,44 9,60 17,72" fill="none" stroke="#fff3c9" strokeOpacity="0.4" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M12,80 L48,80 L43,87 L17,87 Z" fill={`url(#${uid}-goldCap)`} />
              <path d="M28,87 L32,87 L34,116 L26,116 Z" fill={`url(#${uid}-tassel)`} opacity="0.85" />
            </g>

            {/* 6. 右下工笔红梅枝（粗细自然过渡墨干 + 重叠泪滴五瓣渐变梅花 + 嫩红花苞 + 飘落花瓣） */}
            <g transform="translate(566, 250)">
              {/* 主干（填充多边形模拟毛笔顿挫粗细） */}
              <path
                d="M242,196 C202,162 162,140 124,116 C92,96 72,78 44,50 C52,66 76,94 114,122 C152,150 192,174 234,208 Z"
                fill={`url(#${uid}-bark)`}
              />
              {/* 上斜细枝 */}
              <path d="M148,132 C164,96 184,68 208,42 C188,72 172,102 156,138 Z" fill={`url(#${uid}-bark)`} />
              {/* 左伸细枝 */}
              <path d="M114,116 C86,118 62,126 38,144 C64,132 88,125 118,123 Z" fill={`url(#${uid}-bark)`} />
              {/* 下垂小枝 */}
              <path d="M180,158 C154,162 132,174 114,194 C136,178 158,168 184,166 Z" fill={`url(#${uid}-bark)`} />

              {/* 精致泪滴形五瓣梅花 */}
              {[
                { x: 52, y: 58, s: 1.05, r: 12, p: 'A' },
                { x: 96, y: 96, s: 0.88, r: -18, p: 'B' },
                { x: 162, y: 92, s: 1.15, r: 24, p: 'A' },
                { x: 196, y: 52, s: 0.82, r: -8, p: 'B' },
                { x: 50, y: 138, s: 0.78, r: 30, p: 'A' },
                { x: 126, y: 176, s: 0.92, r: -26, p: 'B' },
                { x: 184, y: 150, s: 0.74, r: 16, p: 'A' },
              ].map((b, idx) => (
                <g key={idx} transform={`translate(${b.x}, ${b.y}) rotate(${b.r}) scale(${b.s})`}>
                  {[0, 72, 144, 216, 288].map((a) => (
                    <path
                      key={a}
                      transform={`rotate(${a})`}
                      d="M0,-1 C-4.8,-4 -5.8,-10.2 0,-12.2 C5.8,-10.2 4.8,-4 0,-1 Z"
                      fill={`url(#${uid}-petal${b.p})`}
                    />
                  ))}
                  {/* 深红花心与纤细金蕊 */}
                  <circle cx="0" cy="0" r="3" fill="#7c1622" opacity="0.72" />
                  {[0, 50, 100, 150, 200, 250, 300].map((a) => (
                    <g key={`st-${a}`} transform={`rotate(${a})`}>
                      <line x1="0" y1="0" x2="0" y2="-5.4" stroke="#f5d57e" strokeWidth="0.65" opacity="0.9" />
                      <circle cx="0" cy="-5.8" r="0.85" fill="#ffeaa8" />
                    </g>
                  ))}
                </g>
              ))}

              {/* 未开的绛红花苞 */}
              {[
                { x: 74, y: 74, r: -40 },
                { x: 142, y: 112, r: 25 },
                { x: 78, y: 122, r: -65 },
                { x: 208, y: 40, r: 35 },
              ].map((bud, idx) => (
                <g key={`bud-${idx}`} transform={`translate(${bud.x}, ${bud.y}) rotate(${bud.r})`}>
                  <ellipse cx="0" cy="0" rx="3.4" ry="5.2" fill="#d94452" opacity="0.9" />
                  <path d="M-3,3 Q0,6 3,3" fill="#3a1416" />
                </g>
              ))}

              {/* 飘落的 3 片柔和花瓣 */}
              <path d="M18,96 C14,90 22,86 24,93 C25,98 20,101 18,96 Z" fill="#f7c9c6" opacity="0.62" />
              <path d="M84,158 C80,152 88,149 90,155 C91,160 86,163 84,158 Z" fill="#f2b2b0" opacity="0.52" />
              <path d="M150,188 C147,183 153,180 156,186 C157,190 152,192 150,188 Z" fill="#f9dad6" opacity="0.48" />
            </g>

            {/* 7. 桌心吉祥双环暗印 */}
            <g fill="none" stroke="#f2cf7c" strokeOpacity="0.14" strokeWidth="1.2">
              <circle cx="400" cy="225" r="118" />
              <circle cx="400" cy="225" r="108" strokeDasharray="8 6" />
            </g>

            {/* 8. 金箔微尘 */}
            <g fill="#fae09a">
              <circle className="ddz-twinkle" cx="122" cy="242" r="2.2" />
              <circle className="ddz-twinkle-2" cx="312" cy="76" r="1.7" />
              <circle className="ddz-twinkle" cx="486" cy="74" r="1.9" />
              <circle className="ddz-twinkle-2" cx="654" cy="202" r="2" />
              <circle className="ddz-twinkle" cx="176" cy="306" r="2.1" />
              <circle className="ddz-twinkle-2" cx="598" cy="336" r="1.6" />
            </g>

            {/* 9. 边缘暗角聚光 */}
            <rect width="800" height="450" fill={`url(#${uid}-vig)`} />
          </svg>

          {/* 独立烫金细边框与四角回纹（卡背模式下省略重复细框） */}
          {!forCardBack && (
          <div
            style={{
              position: 'absolute',
              top: compact ? 5 : topInset ? (compactTopInset ? 38 : 'clamp(56px, 7.6vh, 66px)') : 'clamp(12px, 2vh, 22px)',
              right: compact ? 5 : 'clamp(10px, 1.2vw, 18px)',
              bottom: compact ? 5 : 'clamp(10px, 1.4vh, 16px)',
              left: compact ? 5 : 'clamp(10px, 1.2vw, 18px)',
              borderRadius: compact ? 8 : 'clamp(18px, 2.6vw, 34px)',
              border: '1px solid rgba(242, 207, 124, 0.28)',
              pointerEvents: 'none',
            }}
          >
            {!compact &&
              [
                { k: 'tl', s: { top: 8, left: 8, transform: 'rotate(0deg)' } },
                { k: 'tr', s: { top: 8, right: 8, transform: 'rotate(90deg)' } },
                { k: 'br', s: { bottom: 8, right: 8, transform: 'rotate(180deg)' } },
                { k: 'bl', s: { bottom: 8, left: 8, transform: 'rotate(270deg)' } },
              ].map(({ k, s }) => (
                <svg key={k} viewBox="0 0 36 36" style={{ position: 'absolute', width: 26, height: 26, opacity: 0.44, ...s }}>
                  <path d="M2,34 L2,2 L34,2 M9,27 L9,9 L27,9 M9,18 L18,18 L18,9" fill="none" stroke="#f2cf7c" strokeWidth="1.6" />
                </svg>
              ))}
          </div>
          )}
        </>
      )}

      {styleId === 'cyber' && (
        <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
          <defs>
            <radialGradient id={`${uid}-cyC`} cx="12%" cy="22%" r="55%">
              <stop offset="0%" stopColor="#19d3d9" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#19d3d9" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-cyM`} cx="88%" cy="78%" r="55%">
              <stop offset="0%" stopColor="#d946ef" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#d946ef" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="450" fill="#0c111b" />
          <rect width="800" height="450" fill={`url(#${uid}-cyC)`} />
          <rect width="800" height="450" fill={`url(#${uid}-cyM)`} />
          <g stroke="#4de8e8" strokeOpacity="0.16" strokeWidth="1.2">
            <line x1="0" y1="306" x2="800" y2="306" />
            <line x1="0" y1="342" x2="800" y2="342" />
            <line x1="0" y1="388" x2="800" y2="388" />
            <line x1="400" y1="236" x2="32" y2="450" />
            <line x1="400" y1="236" x2="206" y2="450" />
            <line x1="400" y1="236" x2="400" y2="450" />
            <line x1="400" y1="236" x2="594" y2="450" />
            <line x1="400" y1="236" x2="768" y2="450" />
          </g>
          <polygon points="400,96 516,162 516,282 400,348 284,282 284,162" fill="none" stroke="#5be7e1" strokeOpacity="0.32" strokeWidth="1.8" />
          <polygon points="400,116 496,172 496,272 400,328 304,272 304,172" fill="none" stroke="#e066ff" strokeOpacity="0.2" strokeWidth="1.2" strokeDasharray="10 7" />
          <g stroke="#5be7e1" strokeOpacity="0.52" strokeWidth="2.4" fill="none">
            <path d="M26,58 L26,26 L70,26" />
            <path d="M774,58 L774,26 L730,26" />
            <path d="M26,392 L26,424 L70,424" stroke="#e066ff" />
            <path d="M774,392 L774,424 L730,424" stroke="#e066ff" />
          </g>
        </svg>
      )}
    </div>
  );
};
