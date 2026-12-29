import React, { createContext, useContext, useId } from 'react';
import { Card, ThemeId } from '../engine/types';
import { DeckSkinId, TableStyleId } from '../types/appearance';
import { SuitGlyph } from './SuitGlyph';
import { TableBackdrop } from './TableBackdrop';
import aiDeepSeekBackUrl from '../assets/ai-chans/deepseek-back.webp';
import aiGptSmallUrl from '../assets/ai-chans/gpt-small.webp';
import aiClaudeBigUrl from '../assets/ai-chans/claude-big.webp';
import aiGeminiPopeUrl from '../assets/ai-chans/gemini-pope.webp';
import qinghuaBackUrl from '../assets/qinghua-back.webp';

export interface CardBackThemeValue {
  theme: ThemeId;
  tableStyle: TableStyleId;
  deckSkinId: DeckSkinId;
}

const CardBackThemeContext = createContext<CardBackThemeValue>({
  theme: 'emerald',
  tableStyle: 'felt',
  deckSkinId: 'classic',
});

export const CardBackThemeProvider: React.FC<{
  value: CardBackThemeValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <CardBackThemeContext.Provider value={value}>{children}</CardBackThemeContext.Provider>
);

interface PlayingCardProps {
  card: Card;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  selected?: boolean;
  bombGlow?: boolean;
  bombTier?: 'standard' | 'super' | null;
  dealBombTier?: 'standard' | 'super' | null;
  dimmed?: boolean;
  /** 拖动区间预览叠加状态 */
  dragPreview?: 'none' | 'active' | 'cancel';
  deckSkinOverride?: DeckSkinId;
  className?: string;
  style?: React.CSSProperties;
}

const SIZE_MAP = {
  xs: { w: 36, h: 52, rankFs: 12, glyphSm: 10, glyphLg: 18 },
  sm: { w: 52, h: 74, rankFs: 15, glyphSm: 12, glyphLg: 24 },
  md: { w: 72, h: 102, rankFs: 19, glyphSm: 14, glyphLg: 34 },
  lg: { w: 90, h: 128, rankFs: 23, glyphSm: 17, glyphLg: 42 },
  xl: { w: 124, h: 176, rankFs: 30, glyphSm: 22, glyphLg: 54 },
};

const INK_SIZE_SEAL = {
  xs: { box: 11, fs: 9, jokerFs: 6.5, padX: 1, padY: 1.5, r: 2, top: 3.5, left: 3.5 },
  sm: { box: 13.5, fs: 10.5, jokerFs: 7.5, padX: 1.2, padY: 1.8, r: 2.2, top: 4.5, left: 4.5 },
  md: { box: 17, fs: 13.5, jokerFs: 9, padX: 1.5, padY: 2.2, r: 2.5, top: 5.5, left: 5.5 },
  lg: { box: 20, fs: 16, jokerFs: 10.5, padX: 1.8, padY: 2.6, r: 3, top: 6.5, left: 6.5 },
  xl: { box: 25, fs: 20.5, jokerFs: 13, padX: 2.2, padY: 3.2, r: 3.5, top: 8, left: 8 },
};

function renderInkFaceBackdrop(compact: boolean) {
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none',
        borderRadius: 'inherit',
      }}
    >
      {/* 素宣细框 */}
      <rect
        x="3.8"
        y="3.8"
        width="92.4"
        height="132.4"
        rx="6"
        fill="none"
        stroke="#2d3436"
        strokeWidth="0.9"
        strokeOpacity="0.22"
      />
      {/* 底部极淡远山雾痕 */}
      <path d="M2 112 Q28 94 54 106 T98 96 L98 138 L2 138 Z" fill="#3a4345" fillOpacity="0.065" />
      <path d="M2 123 Q36 112 68 122 T98 115 L98 138 L2 138 Z" fill="#2c3335" fillOpacity="0.09" />
      {/* 右下斜生疏竹（极克制低透明度，衬托中央花色不打架） */}
      <g
        stroke="#222a2c"
        fill="#222a2c"
        strokeLinecap="round"
        opacity={compact ? 0.16 : 0.24}
      >
        <path d="M84 138 Q80 112 74 90 Q70 72 64 52" fill="none" strokeWidth="2.1" />
        <line x1="76.2" y1="108" x2="81.6" y2="106.8" strokeWidth="1.2" />
        <line x1="70.8" y1="86" x2="75.8" y2="84.8" strokeWidth="1.1" />
        <path d="M74 86 Q63 82 54 80" fill="none" strokeWidth="0.9" />
        <path d="M64 52 Q56 57 48 66 Q57 60 64 52 Z" stroke="none" fillOpacity="0.82" />
        <path d="M64 52 Q61 45 57 40 Q62 46 64 52 Z" stroke="none" fillOpacity="0.62" />
        <path d="M67 66 Q77 61 86 58 Q77 65 67 66 Z" stroke="none" fillOpacity="0.72" />
        <path d="M58 82 Q48 86 40 93 Q50 88 58 82 Z" stroke="none" fillOpacity="0.7" />
        <path d="M75 104 Q85 98 93 95 Q85 102 75 104 Z" stroke="none" fillOpacity="0.52" />
      </g>
    </svg>
  );
}

function renderHuangshanFaceBackdrop() {
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none',
        borderRadius: 'inherit',
      }}
    >
      <rect
        x="3.8"
        y="3.8"
        width="92.4"
        height="132.4"
        rx="6"
        fill="none"
        stroke="#2d3436"
        strokeOpacity="0.2"
        strokeWidth="0.9"
      />
      {/* 极淡黄山峰影与留白云海（绝不抢主花色视线） */}
      <path d="M2,126 L18,104 L30,116 L46,96 L62,114 L78,100 L98,120 L98,138 L2,138 Z" fill="#3a4345" fillOpacity="0.065" />
      <path d="M2,124 Q26,115 52,123 Q76,114 98,121 L98,138 L2,138 Z" fill="#f7f3ea" fillOpacity="0.48" />
      <path d="M2,129 Q28,123 54,130 Q78,122 98,128 L98,138 L2,138 Z" fill="#2c3335" fillOpacity="0.075" />
      {/* 右侧一笔极淡松梢点睛 */}
      <path d="M96,108 Q84,104 76,105" fill="none" stroke="#232a2c" strokeOpacity="0.16" strokeWidth="1.3" strokeLinecap="round" />
      <ellipse cx="77" cy="104.2" rx="7" ry="1.8" fill="#232a2c" fillOpacity="0.13" />
    </svg>
  );
}

function renderQinghuaFaceBackdrop(uid: string) {
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none',
        borderRadius: 'inherit',
      }}
    >
      <defs>
        <radialGradient id={`${uid}-qh-p1`} cx="85%" cy="18%" r="48%">
          <stop offset="0%" stopColor="#3a72ba" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#3a72ba" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-qh-p2`} cx="18%" cy="88%" r="46%">
          <stop offset="0%" stopColor="#285ca3" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#285ca3" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill={`url(#${uid}-qh-p1)`} />
      <rect width="100" height="140" fill={`url(#${uid}-qh-p2)`} />
      {/* 经典官窑青花回纹细框 */}
      <rect x="4" y="4" width="92" height="132" rx="5.5" fill="none" stroke="#1b4a8f" strokeOpacity="0.34" strokeWidth="1" />
      <rect x="6.5" y="6.5" width="87" height="127" rx="3.8" fill="none" stroke="#2c60a8" strokeOpacity="0.18" strokeWidth="0.55" />
      <g fill="none" stroke="#1b4a8f" strokeOpacity="0.42" strokeWidth="0.8">
        <path d="M96,13 H87 V4 M93.5,10.5 H89.5 V6.5" />
        <path d="M4,127 H13 V136 M6.5,129.5 H10.5 V133.5" />
        <path d="M96,127 H87 V136 M93.5,129.5 H89.5 V133.5" />
      </g>
      {/* 经典青花仰莲瓣底边（清雅工整，非乱画线条） */}
      <g fill="none" stroke="#1c4c91" strokeOpacity="0.22" strokeWidth="0.8">
        <path d="M16,133.5 Q24.5,122 33,133.5 Q41.5,122 50,133.5 Q58.5,122 67,133.5 Q75.5,122 84,133.5" />
        <path d="M21,133.5 Q24.5,126.5 28,133.5 M38,133.5 Q41.5,126.5 45,133.5 M55,133.5 Q58.5,126.5 62,133.5 M72,133.5 Q75.5,126.5 79,133.5" strokeOpacity="0.18" />
      </g>
      {/* 右上角经典青花小缠枝叶弧 */}
      <g fill="none" stroke="#1c4c91" strokeOpacity="0.24" strokeWidth="0.8" strokeLinecap="round">
        <path d="M68,6.5 C74,11 82,11 88,18 C90,21 92,24 93.5,28" />
        <path d="M77,9.5 C80,6.5 85,7 86,10.5 C82,11.5 79,11 77,9.5 Z" fill="#2c60a8" fillOpacity="0.12" />
        <path d="M88,19 C84,21 83,25 86.5,27 C89,24.5 90,21.5 88,19 Z" fill="#2c60a8" fillOpacity="0.12" />
      </g>
      {/* 右下精致官窑「瓷」字方印 */}
      <g transform="translate(79 116)">
        <rect x="0" y="0" width="11.5" height="11.5" rx="1.6" fill="none" stroke="#1b4a8f" strokeOpacity="0.48" strokeWidth="0.85" />
        <text x="5.75" y="8.8" textAnchor="middle" fontSize="7.6" fontFamily="serif" fill="#1b4a8f" fillOpacity="0.62" fontWeight="700">瓷</text>
      </g>
    </svg>
  );
}

function renderScenicFaceOverlay(tableStyle: TableStyleId, compact: boolean, uid: string) {
  if (tableStyle === 'astrolabe') {
    return (
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
      >
        <defs>
          <radialGradient id={`${uid}-as-glow`} cx="94%" cy="94%" r="44%">
            <stop offset="0%" stopColor="#5e57ad" stopOpacity="0.22" />
            <stop offset="65%" stopColor="#867ad0" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#867ad0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="100" height="140" fill={`url(#${uid}-as-glow)`} />
        <rect x="3.5" y="3.5" width="93" height="133" rx="6" fill="none" stroke="#574e9e" strokeOpacity="0.46" strokeWidth="1.05" />
        <rect x="6" y="6" width="88" height="128" rx="4.2" fill="none" stroke="#b5943c" strokeOpacity="0.22" strokeWidth="0.65" strokeDasharray="3 4" />
        {/* 缩小半径的右下角星盘刻度弧（干净无杂星） */}
        <path d="M56,136.5 A40,40 0 0 1 96.5,96" fill="none" stroke="#4e4696" strokeOpacity="0.44" strokeWidth="1.2" />
        <path d="M65,136.5 A31,31 0 0 1 96.5,105" fill="none" stroke="#b5923e" strokeOpacity="0.54" strokeWidth="1" strokeDasharray="3 2.5" />
        <path d="M74,136.5 A22,22 0 0 1 96.5,114" fill="none" stroke="#5c6fb8" strokeOpacity="0.4" strokeWidth="0.85" />
        {!compact && (
          <g stroke="#b5923e" strokeOpacity="0.48" strokeWidth="0.8">
            <line x1="69" y1="109" x2="72" y2="112" />
            <line x1="78" y1="102" x2="80.2" y2="105.6" />
            <line x1="88" y1="97" x2="89.4" y2="101" />
            <line x1="62" y1="119" x2="65.6" y2="121.2" />
            <line x1="58" y1="129" x2="62" y2="130.2" />
          </g>
        )}
      </svg>
    );
  }
  if (tableStyle === 'cyber') {
    return (
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
      >
        <defs>
          <linearGradient id={`${uid}-cy-edge`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#14b4c2" stopOpacity="0.62" />
            <stop offset="52%" stopColor="#5a8ee6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#b044d6" stopOpacity="0.58" />
          </linearGradient>
          <linearGradient id={`${uid}-cy-cone1`} x1="1" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#0cb8c7" stopOpacity="0.32" />
            <stop offset="45%" stopColor="#26a9d6" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#14b4c2" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${uid}-cy-cone2`} x1="1" y1="1" x2="0.65" y2="0">
            <stop offset="0%" stopColor="#b042d4" stopOpacity="0.3" />
            <stop offset="48%" stopColor="#8a5ce6" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#b042d4" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${uid}-cy-apex`} cx="96%" cy="97%" r="36%">
            <stop offset="0%" stopColor="#22d4e0" stopOpacity="0.28" />
            <stop offset="50%" stopColor="#b24ad9" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#b24ad9" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* 右下角反渗出的两道宽锥形光影（主束宽阔笼罩左侧，副束上掠右侧） */}
        <polygon points="100,140 0,104 0,0 56,0" fill={`url(#${uid}-cy-cone1)`} />
        <polygon points="100,140 60,0 100,0 100,62" fill={`url(#${uid}-cy-cone2)`} />
        <rect x="0" y="0" width="100" height="140" fill={`url(#${uid}-cy-apex)`} />
        {/* 切角青品霓虹细框 */}
        <path
          d="M9,3.5 H91 L96.5,9 V131 L91,136.5 H9 L3.5,131 V9 Z"
          fill="none"
          stroke={`url(#${uid}-cy-edge)`}
          strokeWidth="1.2"
        />
      </svg>
    );
  }
  if (tableStyle === 'bamboo') {
    return (
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
      >
        <defs>
          <filter id={`${uid}-bm-sh`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.35" />
          </filter>
        </defs>
        {/* 细竹席竖帘纹 */}
        <g stroke="#8e7b52" strokeOpacity="0.11" strokeWidth="0.9">
          <line x1="14" y1="0" x2="14" y2="140" />
          <line x1="28" y1="0" x2="28" y2="140" />
          <line x1="42" y1="0" x2="42" y2="140" />
          <line x1="56" y1="0" x2="56" y2="140" />
          <line x1="70" y1="0" x2="70" y2="140" />
          <line x1="84" y1="0" x2="84" y2="140" />
        </g>
        {/* 帘窗透影：柔和竹叶影上移至右上边缘，远离中央花色 */}
        <g filter={`url(#${uid}-bm-sh)`} fill="#44572d" fillOpacity={compact ? 0.16 : 0.22}>
          <path d="M98,10 C86,16 74,28 68,40 C79,31 90,22 98,16 Z" />
          <path d="M98,22 C88,33 82,46 79,60 C87,48 93,36 98,28 Z" />
          <path d="M96,6 C87,5 78,8 71,14 C80,12 89,10 96,10 Z" fillOpacity={compact ? 0.12 : 0.16} />
          <path d="M97,46 C89,54 84,64 81,76 C88,65 93,56 97,50 Z" fillOpacity={compact ? 0.11 : 0.15} />
        </g>
        {/* 极细日系障子格底横 */}
        <rect x="3.5" y="3.5" width="93" height="133" rx="5.5" fill="none" stroke="#856e43" strokeOpacity="0.44" strokeWidth="1" />
        <line x1="3.5" y1="124" x2="96.5" y2="124" stroke="#856e43" strokeOpacity="0.3" strokeWidth="0.8" />
        <line x1="34" y1="124" x2="34" y2="136.5" stroke="#856e43" strokeOpacity="0.22" strokeWidth="0.7" />
        <line x1="66" y1="124" x2="66" y2="136.5" stroke="#856e43" strokeOpacity="0.22" strokeWidth="0.7" />
      </svg>
    );
  }
  if (tableStyle === 'lacquer') {
    return (
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
      >
        <defs>
          <linearGradient id={`${uid}-lq-sand`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e2bc58" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#b8841e" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        {/* 朱金双框 */}
        <rect x="3" y="3" width="94" height="134" rx="6" fill="none" stroke="#8f2924" strokeOpacity="0.52" strokeWidth="1" />
        <rect x="5.5" y="5.5" width="89" height="129" rx="4.2" fill="none" stroke="#c29534" strokeOpacity="0.56" strokeWidth="0.9" />
        {/* 右下角极简倒扣双三角沙漏（放大微调 +18°，下囊金沙左壁贴合饱满） */}
        <g transform="translate(79 113) scale(1.16) rotate(18)">
          {/* 上下两个纯倒扣三角（无托盖、无立柱） */}
          <polygon points="-8,-14.5 8,-14.5 0,0" fill="#d9b252" fillOpacity="0.14" stroke="#b58322" strokeOpacity="0.74" strokeWidth="0.95" strokeLinejoin="round" />
          <polygon points="-8,14.5 8,14.5 0,0" fill="#d9b252" fillOpacity="0.14" stroke="#b58322" strokeOpacity="0.74" strokeWidth="0.95" strokeLinejoin="round" />
          {/* 填充金沙色块（下囊饱满，左右贴紧斜壁） */}
          <polygon points="-5.6,-10.2 5.2,-8.6 0,-0.8" fill={`url(#${uid}-lq-sand)`} />
          <polygon points="-7.7,14.2 7.7,14.2 4.65,8.4 -3.42,6.2" fill={`url(#${uid}-lq-sand)`} />
          {/* 多彩螺钿小沙粒 */}
          <circle cx="-2.4" cy="-6.8" r="0.62" fill="#fff0be" fillOpacity="0.92" />
          <circle cx="1.6" cy="-5.8" r="0.54" fill="#3da69a" fillOpacity="0.84" />
          <circle cx="-0.4" cy="-4.2" r="0.48" fill="#9a6fd1" fillOpacity="0.8" />
          <circle cx="0.2" cy="3.2" r="0.48" fill="#c99524" fillOpacity="0.84" />
          <circle cx="-0.3" cy="5.4" r="0.52" fill="#3da69a" fillOpacity="0.78" />
          <circle cx="-2.8" cy="9.2" r="0.58" fill="#fff0be" fillOpacity="0.92" />
          <circle cx="-1.6" cy="11.6" r="0.58" fill="#d478a2" fillOpacity="0.82" />
          <circle cx="1.2" cy="10.2" r="0.62" fill="#fff0be" fillOpacity="0.9" />
          <circle cx="3.6" cy="12" r="0.55" fill="#3da69a" fillOpacity="0.84" />
          <circle cx="-0.2" cy="12.8" r="0.54" fill="#9a6fd1" fillOpacity="0.8" />
          <circle cx="2.6" cy="9.2" r="0.46" fill="#c99524" fillOpacity="0.9" />
          <circle cx="-4.6" cy="12.4" r="0.52" fill="#f0c95e" fillOpacity="0.92" />
          <circle cx="-1.8" cy="8.2" r="0.45" fill="#3da69a" fillOpacity="0.8" />
        </g>
      </svg>
    );
  }
  if (tableStyle === 'lantern') {
    return (
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
      >
        <rect x="3.8" y="3.8" width="92.4" height="132.4" rx="6" fill="none" stroke="#c49438" strokeOpacity="0.28" strokeWidth="0.85" />
        {/* 底边极淡祥云暗纹 + 四角微回纹 */}
        <path d="M2,130 Q18,118 36,126 Q54,134 72,122 Q86,114 98,124 V138 H2 Z" fill="#d99a32" fillOpacity="0.11" />
        <path d="M2,132 Q24,122 50,129 Q76,136 98,126" fill="none" stroke="#b82c2c" strokeOpacity="0.18" strokeWidth="0.8" />
        <g fill="none" stroke="#c49438" strokeOpacity="0.24" strokeWidth="0.8">
          <path d="M96,12 H88 V4 M96,128 H88 V136 M4,128 H12 V136" />
        </g>
      </svg>
    );
  }
  return null;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  size = 'md',
  selected = false,
  bombGlow = false,
  bombTier = 'standard',
  dealBombTier = null,
  dimmed = false,
  dragPreview = 'none',
  deckSkinOverride,
  className = '',
  style,
}) => {
  const cardUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ctx = useContext(CardBackThemeContext);
  const activeDeck = deckSkinOverride ?? ctx.deckSkinId;
  const isCatsSkin = activeDeck === 'cats';
  const isHuangshanSkin = activeDeck === 'huangshan';
  const isQinghuaSkin = activeDeck === 'qinghua';
  const isAiStorySkin = activeDeck === 'ai-story';
  const isCustomDeckSkin = isCatsSkin || isHuangshanSkin || isQinghuaSkin || isAiStorySkin;
  const isInkSkin = !isCustomDeckSkin && ctx.tableStyle === 'ink';
  const isPorcelainSkin = !isCustomDeckSkin && ctx.tableStyle === 'porcelain';
  const isVintageSkin = !isCustomDeckSkin && ctx.tableStyle === 'leather';
  const isOtherScenicSkin =
    !isCustomDeckSkin &&
    (ctx.tableStyle === 'astrolabe' ||
      ctx.tableStyle === 'cyber' ||
      ctx.tableStyle === 'bamboo' ||
      ctx.tableStyle === 'lacquer' ||
      ctx.tableStyle === 'lantern');
  const s = SIZE_MAP[size];
  const inkSeal = INK_SIZE_SEAL[size];

  const color = isCatsSkin
    ? card.suit === 'heart'
      ? '#d45a70'
      : card.suit === 'diamond'
      ? '#d9664c'
      : card.suit === 'club'
      ? '#547348'
      : card.suit === 'treble'
      ? '#3474b8'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#c96228'
        : card.jokerKind === 'color'
        ? '#7c3aed'
        : '#5a6878'
      : '#3c4d63'
    : isHuangshanSkin
    ? card.suit === 'heart'
      ? '#a8342e'
      : card.suit === 'diamond'
      ? '#b53f34'
      : card.suit === 'club'
      ? '#364446'
      : card.suit === 'treble'
      ? '#24577a'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#a8342e'
        : card.jokerKind === 'color'
        ? '#5c3d82'
        : '#47555e'
      : '#262d2f'
    : isQinghuaSkin
    ? card.suit === 'heart'
      ? '#a82f2f'
      : card.suit === 'diamond'
      ? '#be3e3b'
      : card.suit === 'club'
      ? '#24559c'
      : card.suit === 'treble'
      ? '#1b7380'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#9e2a26'
        : card.jokerKind === 'color'
        ? '#653b8f'
        : '#466966'
      : '#163e7c'
    : isAiStorySkin
    ? card.suit === 'heart'
      ? '#e05a7e'
      : card.suit === 'diamond'
      ? '#e08242'
      : card.suit === 'club'
      ? '#298f9e'
      : card.suit === 'treble'
      ? '#4d6bfe'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#b8532a'
        : card.jokerKind === 'color'
        ? '#6d45c2'
        : '#7356ad'
      : '#2f54eb'
    : isPorcelainSkin
    ? card.suit === 'heart' || card.suit === 'diamond'
      ? '#a83c3c'
      : card.suit === 'club'
      ? '#235a9c'
      : card.suit === 'treble'
      ? '#257d8a'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#a82c2e'
        : card.jokerKind === 'color'
        ? '#6d30b8'
        : '#4a5f78'
      : '#17407a'
    : isVintageSkin
    ? card.suit === 'heart' || card.suit === 'diamond'
      ? '#8b322b'
      : card.suit === 'club'
      ? '#4a382c'
      : card.suit === 'treble'
      ? '#355c63'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#8b2d26'
        : card.jokerKind === 'color'
        ? '#693496'
        : '#55585e'
      : '#382a20'
    : card.suit === 'heart' || card.suit === 'diamond'
    ? isInkSkin
      ? '#b0352f'
      : '#b92d35'
    : card.suit === 'treble'
    ? isInkSkin
      ? '#24508f'
      : '#16181c'
    : card.isJoker
    ? card.jokerKind === 'big'
      ? isInkSkin
        ? '#b0352f'
        : '#b92d35'
      : card.jokerKind === 'color'
      ? isInkSkin
        ? '#5c3d82'
        : '#7342cc'
      : isInkSkin
      ? '#2c3538'
      : '#3c4a5d'
    : isInkSkin
    ? '#2c3538'
    : '#1b1e23';

  const inkPaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'radial-gradient(ellipse at 44% 36%, #f5ece6 0%, #eadbd0 66%, #d9c5b8 100%)'
      : card.jokerKind === 'color'
      ? 'radial-gradient(ellipse at 44% 36%, #f1edf6 0%, #e0d8eb 66%, #ccc2db 100%)'
      : 'radial-gradient(ellipse at 44% 36%, #edf0ee 0%, #dbe0dd 66%, #c5ccc8 100%)'
    : card.isExtraFace
    ? 'radial-gradient(ellipse at 44% 36%, #f4efe0 0%, #e6dcc4 66%, #d1c4a6 100%)'
    : 'radial-gradient(ellipse at 44% 36%, #f1ece0 0%, #e1dac9 66%, #cbc2ae 100%)';

  const porcelainPaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'linear-gradient(165deg, #fffaf4 0%, #f2dfdd 100%)'
      : card.jokerKind === 'color'
      ? 'linear-gradient(145deg, #faf6ff 0%, #ebe0fa 52%, #ddf4ee 100%)'
      : 'linear-gradient(165deg, #f7faff 0%, #e0eaf4 100%)'
    : 'linear-gradient(165deg, #f9fcff 0%, #e7f0f9 100%)';

  const vintagePaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'radial-gradient(ellipse at 50% 45%, #f5e2c6 0%, #dfc09c 100%)'
      : card.jokerKind === 'color'
      ? 'radial-gradient(ellipse at 50% 45%, #f2e6dc 0%, #dacad8 100%)'
      : 'radial-gradient(ellipse at 50% 45%, #f2ead8 0%, #dfd0b0 100%)'
    : 'radial-gradient(ellipse at 50% 45%, #f7f0df 0%, #eee0c2 72%, #e0cda4 100%)';

  const catsPaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'linear-gradient(165deg, #fff7eb 0%, #f6dec2 100%)'
      : card.jokerKind === 'color'
      ? 'linear-gradient(145deg, #fdf8ff 0%, #eee0fa 52%, #e2f4ee 100%)'
      : 'linear-gradient(165deg, #f5f8fc 0%, #e2e9f2 100%)'
    : 'linear-gradient(165deg, #fffcf5 0%, #f5ecdc 100%)';

  const huangshanPaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'radial-gradient(ellipse at 44% 34%, #f7efe6 0%, #e7d6c6 100%)'
      : card.jokerKind === 'color'
      ? 'radial-gradient(ellipse at 44% 34%, #f3eff8 0%, #e2d9ec 100%)'
      : 'radial-gradient(ellipse at 44% 34%, #f2f4f3 0%, #dde2e0 100%)'
    : 'radial-gradient(ellipse at 44% 34%, #f7f3ea 0%, #eae3d3 68%, #d7cebc 100%)';

  const otherScenicPaperBg: Partial<Record<TableStyleId, string>> = {
    astrolabe: 'linear-gradient(165deg, #f3f2fc 0%, #deddf3 100%)',
    cyber: 'linear-gradient(165deg, #f0f7fb 0%, #dce9f3 100%)',
    bamboo: 'linear-gradient(165deg, #f7f1e3 0%, #e5d9bf 100%)',
    lacquer: 'linear-gradient(165deg, #faf4e6 0%, #eadbc0 100%)',
    lantern: 'linear-gradient(165deg, #fffaf0 0%, #f6ebd7 100%)',
  };
  const otherScenicBorder: Partial<Record<TableStyleId, string>> = {
    astrolabe: 'rgba(84, 72, 150, 0.48)',
    cyber: 'rgba(20, 172, 188, 0.5)',
    bamboo: 'rgba(120, 98, 60, 0.44)',
    lacquer: 'rgba(158, 116, 38, 0.52)',
    lantern: 'rgba(180, 62, 54, 0.3)',
  };

  const qinghuaPaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'linear-gradient(165deg, #fffaf5 0%, #f0dcd8 100%)'
      : card.jokerKind === 'color'
      ? 'linear-gradient(155deg, #faf7fc 0%, #e5ddef 62%, #dae8f0 100%)'
      : 'linear-gradient(165deg, #f8fbfb 0%, #e0eae9 100%)'
    : 'radial-gradient(ellipse at 44% 34%, #ffffff 0%, #f0f6fc 62%, #d7e5f4 100%)';

  const aiStoryPaperBg = card.isJoker
    ? card.jokerKind === 'big'
      ? 'linear-gradient(165deg, #fffaf4 0%, #f5dfce 100%)'
      : card.jokerKind === 'color'
      ? 'linear-gradient(145deg, #faf8ff 0%, #e7e1fa 60%, #e6f2ff 100%)'
      : 'linear-gradient(165deg, #faf8ff 0%, #e9e2f5 100%)'
    : 'linear-gradient(165deg, #f8fbff 0%, #e2effd 100%)';

  const aiStoryJokerImg =
    isAiStorySkin && card.isJoker
      ? card.jokerKind === 'small'
        ? aiGptSmallUrl
        : card.jokerKind === 'big'
        ? aiClaudeBigUrl
        : aiGeminiPopeUrl
      : null;

  const faceFont = isCatsSkin || isAiStorySkin
    ? '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    : isHuangshanSkin || isQinghuaSkin || isPorcelainSkin
    ? 'STKaiti, KaiTi, "Songti SC", serif'
    : 'Georgia, "Times New Roman", serif';
  const suitColorOverride =
    isCatsSkin || isAiStorySkin || isHuangshanSkin || isQinghuaSkin || isPorcelainSkin || isVintageSkin
      ? color
      : undefined;
  const jokerStyle = isCatsSkin
    ? ('cats' as const)
    : isHuangshanSkin
    ? ('huangshan' as const)
    : isQinghuaSkin
    ? ('qinghua' as const)
    : isPorcelainSkin
    ? ('porcelain-jester' as const)
    : isVintageSkin
    ? ('vintage-jester' as const)
    : ('classic' as const);
  const suitStyle = isCatsSkin
    ? ('cats' as const)
    : isAiStorySkin
    ? ('ai-story' as const)
    : ('classic' as const);

  const variantClass = card.isJoker
    ? card.jokerKind === 'small'
      ? 'joker-small'
      : card.jokerKind === 'big'
      ? 'joker-big'
      : 'joker-color'
    : card.isExtraFace
    ? 'extra-face'
    : '';

  const glowClass =
    selected && bombGlow
      ? bombTier === 'super'
        ? 'bomb-glow-super'
        : 'bomb-glow-standard'
      : '';
  const dealHintClass =
    !selected && dealBombTier
      ? dealBombTier === 'super'
        ? 'bomb-deal-super'
        : 'bomb-deal-standard'
      : '';

  return (
    <div
      className={`pcard ${variantClass} ${selected ? 'selected' : ''} ${glowClass} ${dealHintClass} ${className}`}
      style={{
        width: s.w,
        height: s.h,
        ...(isCatsSkin
          ? {
              background: catsPaperBg,
              borderColor: selected ? undefined : 'rgba(138, 108, 76, 0.28)',
            }
          : isHuangshanSkin
          ? {
              background: huangshanPaperBg,
              borderColor: selected ? undefined : 'rgba(44, 50, 50, 0.34)',
            }
          : isQinghuaSkin
          ? {
              background: qinghuaPaperBg,
              borderColor: selected ? undefined : 'rgba(22, 62, 124, 0.38)',
            }
          : isAiStorySkin
          ? {
              background: aiStoryPaperBg,
              borderColor: selected
                ? undefined
                : card.isJoker
                ? card.jokerKind === 'big'
                  ? 'rgba(184, 83, 42, 0.38)'
                  : card.jokerKind === 'color'
                  ? 'rgba(109, 69, 194, 0.4)'
                  : 'rgba(115, 86, 173, 0.38)'
                : 'rgba(54, 98, 235, 0.32)',
            }
          : isInkSkin
          ? {
              background: inkPaperBg,
              borderColor: selected ? undefined : 'rgba(45, 52, 54, 0.36)',
            }
          : isPorcelainSkin
          ? {
              background: porcelainPaperBg,
              borderColor: selected ? undefined : 'rgba(26, 68, 128, 0.34)',
            }
          : isVintageSkin
          ? {
              background: vintagePaperBg,
              borderColor: selected ? undefined : 'rgba(112, 78, 42, 0.4)',
            }
          : isOtherScenicSkin && !card.isJoker
          ? {
              background: otherScenicPaperBg[ctx.tableStyle],
              borderColor: selected ? undefined : otherScenicBorder[ctx.tableStyle],
            }
          : null),
        filter: dimmed ? 'brightness(0.72) saturate(0.7)' : undefined,
        ...style,
      }}
    >
      {/* 萌猫茶会：淡棕茶点内框 */}
      {isCatsSkin && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: size === 'xs' ? 2.5 : 3.5,
            borderRadius: size === 'xs' ? 5 : 6,
            border: '1px solid rgba(138, 108, 76, 0.16)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 水墨烟雨：素宣墨竹底衬 */}
      {isInkSkin && renderInkFaceBackdrop(size === 'xs' || size === 'sm')}

      {/* 水墨黄山：宣纸远峰云海与松梢微影 */}
      {isHuangshanSkin && renderHuangshanFaceBackdrop()}

      {/* 白地青花瓷：白釉晕染 + 冰裂微痕 + 瓷窑印 */}
      {isQinghuaSkin && renderQinghuaFaceBackdrop(cardUid)}

      {/* AI物语：普通牌海浪星泡底纹 / 三王 Q 版角色立绘 */}
      {isAiStorySkin && aiStoryJokerImg ? (
        <>
          <img
            src={aiStoryJokerImg}
            alt={card.label}
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: '50% 24%',
              pointerEvents: 'none',
              borderRadius: 'inherit',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: size === 'xs' ? 2 : 3,
              borderRadius: size === 'xs' ? 4 : 6,
              border: '1px solid rgba(255,255,255,0.52)',
              pointerEvents: 'none',
            }}
          />
        </>
      ) : isAiStorySkin ? (
        <svg
          viewBox="0 0 100 140"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
        >
          <rect x="4" y="4" width="92" height="132" rx="6" fill="none" stroke="#4d6bfe" strokeOpacity="0.2" strokeWidth="0.9" />
          <path d="M4,124 Q30,114 56,123 T96,118 V136 H4 Z" fill="#6aa8ff" fillOpacity="0.14" />
          <circle cx="84" cy="18" r="3" fill="#6aa8ff" fillOpacity="0.22" />
          <circle cx="77" cy="26" r="1.8" fill="#6aa8ff" fillOpacity="0.26" />
        </svg>
      ) : null}

      {/* 霁色青莲：素白釉面细蓝内框 + 底部没骨半开水墨莲花 */}
      {isPorcelainSkin && (
        <svg
          viewBox="0 0 100 140"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 'inherit' }}
        >
          <defs>
            <linearGradient id={`${cardUid}-l1-pt1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4e84c4" stopOpacity="0.46" />
              <stop offset="68%" stopColor="#9bc2eb" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#f7fbff" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id={`${cardUid}-l1-pt2`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#699ad4" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#e8f2fc" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id={`${cardUid}-l1-leaf`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5d8fbf" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#8bb3db" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <rect x="3.8" y="3.8" width="92.4" height="132.4" rx="6" fill="none" stroke="#1a4480" strokeOpacity="0.18" strokeWidth="0.9" />
          {/* 没骨半开写意莲花 + 卷边荷叶（缩放下沉，与中央花色留足呼吸间距） */}
          <g transform="translate(51 130) scale(0.76)">
            <path d="M-36,5 Q-8,1 18,4 T40,2" fill="none" stroke="#5c8ec7" strokeOpacity="0.16" strokeWidth="0.8" />
            <path d="M6,-2 C18,-8 32,-6 37,2 C30,8 14,9 4,3 Z" fill={`url(#${cardUid}-l1-leaf)`} />
            <path d="M8,1 Q22,0 32,2" fill="none" stroke="#4f83bd" strokeOpacity="0.16" strokeWidth="0.6" />
            <path d="M-12,12 Q-8,2 -4,-6" fill="none" stroke="#4f7fa8" strokeOpacity="0.28" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M-4,-6 C-12,-14 -10,-27 -2,-32 C4,-24 4,-14 -4,-6 Z" fill={`url(#${cardUid}-l1-pt2)`} />
            <path d="M-4,-6 C4,-14 14,-21 21,-20 C16,-11 6,-6 -4,-6 Z" fill={`url(#${cardUid}-l1-pt2)`} />
            <path d="M-4,-6 C-18,-9 -27,-19 -23,-28 C-14,-23 -8,-14 -4,-6 Z" fill={`url(#${cardUid}-l1-pt1)`} />
            <path d="M-4,-6 C-9,-18 -2,-31 8,-33 C11,-23 6,-12 -4,-6 Z" fill={`url(#${cardUid}-l1-pt1)`} />
            <path d="M-4,-6 C6,-13 18,-15 24,-10 C15,-4 5,-3 -4,-6 Z" fill={`url(#${cardUid}-l1-pt1)`} />
            <circle cx="8" cy="-32" r="1.4" fill="#3a71b5" fillOpacity="0.34" />
            <circle cx="-22.5" cy="-27" r="1.1" fill="#3a71b5" fillOpacity="0.28" />
          </g>
        </svg>
      )}

      {/* 其余五款意境桌布：专属卡面装饰 */}
      {isOtherScenicSkin && renderScenicFaceOverlay(ctx.tableStyle, size === 'xs' || size === 'sm', cardUid)}

      {/* 复古典藏（黄铜皮垫）：亚麻纸纹与墨褐内框 */}
      {isVintageSkin && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 'inherit',
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(120,86,44,0.04) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(120,86,44,0.03) 0 1px, transparent 1px 4px)',
              pointerEvents: 'none',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: size === 'xs' ? 2.5 : 3.5,
              borderRadius: size === 'xs' ? 5 : 6,
              border: '1px solid rgba(122, 86, 48, 0.28)',
              pointerEvents: 'none',
            }}
          />
        </>
      )}

      {/* ② 提起炸弹时的顶部火苗描边饰 */}
      {selected && bombGlow && size !== 'xs' && (
        <div className="bomb-flame-crest" aria-hidden="true">
          {(bombTier === 'super' ? [0, 1, 2, 3] : [0, 1, 2]).map((idx) => (
            <span
              key={idx}
              className={`bomb-flame-tongue ${bombTier === 'super' ? 'super' : 'standard'}`}
              style={{ animationDelay: `${idx * 0.11}s` }}
            />
          ))}
        </div>
      )}
      {/* 左上角标 */}
      <div
        style={{
          position: 'absolute',
          top: isInkSkin ? inkSeal.top : size === 'xs' ? 4 : size === 'xl' ? 8 : 6,
          left: isInkSkin ? inkSeal.left : size === 'xs' ? 4 : size === 'xl' ? 8 : 6,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          color,
        }}
      >
        {isInkSkin ? (
          card.isJoker ? (
            <div
              style={{
                padding: `${inkSeal.padY}px ${inkSeal.padX}px`,
                borderRadius: inkSeal.r,
                background: color,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                style={{
                  fontSize: inkSeal.jokerFs,
                  fontWeight: 700,
                  fontFamily: 'serif',
                  color: '#faefe4',
                  letterSpacing: '0.03em',
                  writingMode: 'vertical-rl',
                  textOrientation: 'upright',
                  lineHeight: 1.04,
                }}
              >
                {card.label}
              </span>
            </div>
          ) : (
            <>
              <div
                style={{
                  width: inkSeal.box,
                  height: inkSeal.box,
                  borderRadius: inkSeal.r,
                  background: color,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    fontSize: card.label.length > 1 ? inkSeal.fs * 0.8 : inkSeal.fs,
                    fontWeight: 700,
                    fontFamily: 'Georgia, "Times New Roman", serif',
                    fontVariantNumeric: 'lining-nums tabular-nums',
                    letterSpacing: card.label.length > 1 ? '-0.06em' : '0',
                    lineHeight: 1,
                    color: '#faefe4',
                  }}
                >
                  {card.label}
                </span>
              </div>
              <div style={{ marginTop: size === 'xs' ? 2 : 3 }}>
                <SuitGlyph suit={card.suit} size={s.glyphSm} />
              </div>
            </>
          )
        ) : card.isJoker ? (
          <span
            style={{
              fontSize: size === 'xs' ? 8 : size === 'sm' ? 9 : size === 'xl' ? 14 : 11,
              fontWeight: 800,
              fontFamily: isPorcelainSkin || isHuangshanSkin || isQinghuaSkin ? faceFont : undefined,
              letterSpacing: '0.02em',
              writingMode: 'vertical-rl',
              textOrientation: 'upright',
              lineHeight: 1.05,
            }}
          >
            {card.label}
          </span>
        ) : (
          <>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: s.rankFs,
                lineHeight: 1,
                fontSize: s.rankFs,
                fontWeight: 700,
                fontFamily: faceFont,
                fontVariantNumeric: 'lining-nums tabular-nums',
                letterSpacing: card.label.length > 1 ? '-0.07em' : '0',
                transform:
                  isCatsSkin
                    ? card.label.length > 1
                      ? 'rotate(-4deg) scaleX(0.84)'
                      : 'rotate(-4deg)'
                    : isAiStorySkin
                    ? card.label.length > 1
                      ? 'rotate(-3deg) scaleX(0.84)'
                      : 'rotate(-3deg)'
                    : card.label.length > 1
                    ? 'scaleX(0.82)'
                    : undefined,
                transformOrigin: 'center center',
                color:
                  card.suit === 'treble' &&
                  !isCatsSkin &&
                  !isAiStorySkin &&
                  !isHuangshanSkin &&
                  !isQinghuaSkin &&
                  !isPorcelainSkin &&
                  !isVintageSkin
                    ? '#1d5bbf'
                    : color,
              }}
            >
              {card.label}
            </span>
            <div style={{ marginTop: size === 'xs' ? 1 : 2 }}>
              <SuitGlyph suit={card.suit} size={s.glyphSm} colorOverride={suitColorOverride} suitStyle={suitStyle} />
            </div>
          </>
        )}
      </div>

      {/* 中央主符号（AI物语三王已渲染全版立绘，不叠矢量图标） */}
      {!(isAiStorySkin && card.isJoker) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            paddingTop: size === 'xs' ? 8 : 10,
            paddingLeft: size === 'xs' ? 6 : 8,
            pointerEvents: 'none',
          }}
        >
          <SuitGlyph
            suit={card.suit}
            jokerKind={card.jokerKind}
            size={s.glyphLg}
            colorOverride={suitColorOverride}
            jokerStyle={jokerStyle}
            suitStyle={suitStyle}
          />
        </div>
      )}

      {/* 白地青花瓷三王右侧偏下五字书法名款 */}
      {isQinghuaSkin && card.isJoker && size !== 'xs' && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: size === 'sm' ? 3 : size === 'xl' ? 7 : 4.5,
            bottom: size === 'sm' ? 5 : size === 'xl' ? 12 : 8,
            writingMode: 'vertical-rl',
            textOrientation: 'upright',
            fontFamily: 'STKaiti, KaiTi, "Songti SC", serif',
            fontSize: size === 'sm' ? 6.5 : size === 'md' ? 8 : size === 'lg' ? 9.5 : 12.5,
            fontWeight: 700,
            letterSpacing: '0.06em',
            lineHeight: 1,
            color,
            opacity: 0.72,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          {card.jokerKind === 'small'
            ? '汝窑天青瓶'
            : card.jokerKind === 'big'
            ? '郎窑霁红尊'
            : '钧窑紫霞尊'}
        </span>
      )}

      {/* 蓝星花色底部纤细点缀 */}
      {card.suit === 'treble' && size !== 'xs' && (
        <div
          style={{
            position: 'absolute',
            bottom: 5,
            right: 6,
            width: size === 'xl' ? 18 : size === 'lg' ? 14 : 10,
            height: 2,
            borderRadius: 99,
            background: isHuangshanSkin ? '#24577a' : isQinghuaSkin ? '#1b7380' : '#1d5bbf',
            opacity: 0.45,
          }}
        />
      )}

      {/* 拖动区间预览半透明暖金/取消蒙层 */}
      {dragPreview !== 'none' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            pointerEvents: 'none',
            background:
              dragPreview === 'cancel'
                ? 'rgba(180, 180, 185, 0.22)'
                : selected
                ? 'rgba(201, 90, 90, 0.22)'
                : 'rgba(216, 183, 116, 0.30)',
            boxShadow:
              dragPreview === 'cancel'
                ? 'inset 0 0 0 1.5px rgba(220, 220, 225, 0.45)'
                : selected
                ? 'inset 0 0 0 1.5px rgba(232, 122, 122, 0.72)'
                : 'inset 0 0 0 1.5px rgba(235, 200, 122, 0.82)',
            transition: 'background 0.04s ease, box-shadow 0.04s ease',
          }}
        />
      )}
    </div>
  );
};

const SCENIC_CARD_BACK_FRAMES: Record<
  Exclude<TableStyleId, 'felt'>,
  { frameBg: string; outerBorder: string; innerTrim: string; shadow?: string }
> = {
  ink: {
    frameBg: 'linear-gradient(155deg, #c2b9aa 0%, #868073 52%, #504d46 100%)',
    outerBorder: '1px solid rgba(226, 218, 200, 0.48)',
    innerTrim: 'rgba(24, 28, 30, 0.58)',
  },
  porcelain: {
    frameBg: 'linear-gradient(155deg, #d7e2ec 0%, #8aa9cc 48%, #3c5f94 100%)',
    outerBorder: '1px solid rgba(214, 232, 250, 0.72)',
    innerTrim: 'rgba(26, 56, 108, 0.72)',
  },
  astrolabe: {
    frameBg: 'linear-gradient(155deg, #625d9a 0%, #2a2452 52%, #13112b 100%)',
    outerBorder: '1px solid rgba(178, 200, 255, 0.68)',
    innerTrim: 'rgba(230, 201, 122, 0.46)',
  },
  cyber: {
    frameBg: 'linear-gradient(145deg, #2d3e52 0%, #17202c 50%, #3a1f4a 100%)',
    outerBorder: '1px solid rgba(91, 231, 225, 0.78)',
    innerTrim: 'rgba(255, 118, 212, 0.48)',
    shadow: '0 8px 18px rgba(0, 0, 0, 0.45), 0 0 8px rgba(91, 231, 225, 0.2)',
  },
  bamboo: {
    frameBg: 'linear-gradient(155deg, #916a46 0%, #5c3e26 52%, #362214 100%)',
    outerBorder: '1px solid rgba(223, 191, 127, 0.62)',
    innerTrim: 'rgba(223, 191, 127, 0.42)',
  },
  lacquer: {
    frameBg: 'linear-gradient(155deg, #b83d32 0%, #7d221c 50%, #3f100e 100%)',
    outerBorder: '1px solid rgba(237, 208, 123, 0.78)',
    innerTrim: 'rgba(237, 208, 123, 0.52)',
  },
  leather: {
    frameBg: 'linear-gradient(155deg, #d4a65e 0%, #8f642c 52%, #4a3116 100%)',
    outerBorder: '1px solid rgba(236, 202, 134, 0.72)',
    innerTrim: 'rgba(54, 32, 16, 0.75)',
  },
  lantern: {
    frameBg: 'linear-gradient(155deg, #f2cf7c 0%, #be8430 48%, #70201f 100%)',
    outerBorder: '1px solid rgba(255, 224, 148, 0.82)',
    innerTrim: 'rgba(138, 24, 28, 0.72)',
  },
};

const FELT_CARD_BACK_PALETTES: Record<
  ThemeId,
  { bg: string; border: string; line: string; accent: string }
> = {
  emerald: {
    bg: 'radial-gradient(ellipse at 50% 44%, #216052 0%, #0e2e27 66%, #071714 100%)',
    border: '1px solid rgba(226, 196, 130, 0.62)',
    line: '#dfc07c',
    accent: '#f5dfa6',
  },
  indigo: {
    bg: 'radial-gradient(ellipse at 50% 44%, #2a497d 0%, #13223d 66%, #080f1d 100%)',
    border: '1px solid rgba(169, 201, 248, 0.62)',
    line: '#a6c6f5',
    accent: '#dcebff',
  },
  plum: {
    bg: 'radial-gradient(ellipse at 50% 42%, #633c70 0%, #341d3c 64%, #190e20 100%)',
    border: '1px solid rgba(238, 200, 218, 0.68)',
    line: '#e8c0d4',
    accent: '#f9e4ee',
  },
  amber: {
    bg: 'radial-gradient(ellipse at 50% 42%, #e2862e 0%, #b05616 62%, #682e0b 100%)',
    border: '1px solid rgba(255, 228, 162, 0.76)',
    line: '#ffd888',
    accent: '#fff4d4',
  },
  cinnabar: {
    bg: 'radial-gradient(ellipse at 50% 42%, #b03a40 0%, #732026 62%, #3d1015 100%)',
    border: '1px solid rgba(246, 216, 146, 0.76)',
    line: '#f0cf84',
    accent: '#fdf0c8',
  },
};

function renderFeltBackMotif(theme: ThemeId, line: string, accent: string, uid: string) {
  if (theme === 'indigo') {
    return (
      <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
        <rect x="5" y="5" width="90" height="130" rx="7" fill="none" stroke={line} strokeWidth="1.6" strokeOpacity="0.62" />
        <rect x="9.5" y="9.5" width="81" height="121" rx="4.5" fill="none" stroke={accent} strokeWidth="0.9" strokeOpacity="0.34" />
        {/* 细十字星芒四角 */}
        {[[18, 20], [82, 20], [18, 120], [82, 120]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 5} L${x + 1.4} ${y - 1.4} L${x + 5} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 5} L${x - 1.4} ${y + 1.4} L${x - 5} ${y} L${x - 1.4} ${y - 1.4} Z`} fill={accent} opacity="0.58" />
        ))}
        {/* 星轨双圆环 */}
        <circle cx="50" cy="70" r="30" fill="none" stroke={line} strokeWidth="1.4" strokeOpacity="0.5" />
        <circle cx="50" cy="70" r="22" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.45" />
        <circle cx="50" cy="70" r="10" fill="none" stroke={accent} strokeWidth="1.3" strokeOpacity="0.72" />
        <path d="M50 56 L53 67 L64 70 L53 73 L50 84 L47 73 L36 70 L47 67 Z" fill={accent} opacity="0.42" />
      </svg>
    );
  }
  if (theme === 'plum') {
    // 紫影：柔雅对称花拱双弧 + 极简四瓣梅影徽章
    return (
      <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
        <rect x="5" y="5" width="90" height="130" rx="8" fill="none" stroke={line} strokeWidth="1.5" strokeOpacity="0.62" />
        {/* 上下对称柔拱装饰 */}
        <path d="M16 42 Q50 12 84 42" fill="none" stroke={accent} strokeWidth="1.1" strokeOpacity="0.48" />
        <path d="M22 48 Q50 24 78 48" fill="none" stroke={line} strokeWidth="0.9" strokeOpacity="0.34" />
        <path d="M16 98 Q50 128 84 98" fill="none" stroke={accent} strokeWidth="1.1" strokeOpacity="0.48" />
        <path d="M22 92 Q50 116 78 92" fill="none" stroke={line} strokeWidth="0.9" strokeOpacity="0.34" />
        {/* 中心轻盈四瓣暗花（无粗重方框） */}
        <g transform="translate(50 70)">
          <circle cx="0" cy="0" r="21" fill="none" stroke={line} strokeWidth="1.2" strokeOpacity="0.52" />
          <path d="M0 -17 C6 -9, 6 -4, 0 0 C-6 -4, -6 -9, 0 -17 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1" strokeOpacity="0.64" />
          <path d="M0 17 C6 9, 6 4, 0 0 C-6 4, -6 9, 0 17 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1" strokeOpacity="0.64" />
          <path d="M-17 0 C-9 6, -4 6, 0 0 C-4 -6, -9 -6, -17 0 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1" strokeOpacity="0.64" />
          <path d="M17 0 C9 6, 4 6, 0 0 C4 -6, 9 -6, 17 0 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1" strokeOpacity="0.64" />
          <circle cx="0" cy="0" r="3" fill="none" stroke={accent} strokeWidth="1.2" strokeOpacity="0.78" />
        </g>
        <circle cx="50" cy="18" r="2" fill={accent} fillOpacity="0.62" />
        <circle cx="50" cy="122" r="2" fill={accent} fillOpacity="0.62" />
      </svg>
    );
  }
  if (theme === 'amber') {
    // 清橙：经典斜向锦格底纹 + 四角弧饰 + 中央正立切角金印
    const clipId = `${uid}-amber-grid`;
    const gridLines: string[] = [];
    for (let k = -130; k <= 90; k += 20) {
      gridLines.push(`M${k} 0 L${k + 140} 140`);
      gridLines.push(`M${k} 140 L${k + 140} 0`);
    }
    return (
      <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
        <defs>
          <clipPath id={clipId}>
            <rect x="12" y="12" width="76" height="116" rx="3" />
          </clipPath>
        </defs>
        <rect x="5" y="5" width="90" height="130" rx="7" fill="none" stroke={accent} strokeWidth="1.65" strokeOpacity="0.78" />
        <rect x="9.5" y="9.5" width="81" height="121" rx="4.5" fill="none" stroke={line} strokeWidth="0.95" strokeOpacity="0.52" />
        <g clipPath={`url(#${clipId})`}>
          <path d={gridLines.join(' ')} fill="none" stroke={accent} strokeWidth="0.75" strokeOpacity="0.28" />
        </g>
        {/* 四角经典折弧与细点 */}
        <path
          d="M9.5 25 A15.5 15.5 0 0 0 25 9.5 M90.5 25 A15.5 15.5 0 0 1 75 9.5 M9.5 115 A15.5 15.5 0 0 1 25 130.5 M90.5 115 A15.5 15.5 0 0 0 75 130.5"
          fill="none"
          stroke={accent}
          strokeWidth="1.2"
          strokeOpacity="0.68"
        />
        <circle cx="15.5" cy="15.5" r="1.5" fill={accent} fillOpacity="0.72" />
        <circle cx="84.5" cy="15.5" r="1.5" fill={accent} fillOpacity="0.72" />
        <circle cx="15.5" cy="124.5" r="1.5" fill={accent} fillOpacity="0.72" />
        <circle cx="84.5" cy="124.5" r="1.5" fill={accent} fillOpacity="0.72" />
        {/* 中央反尖角菱形（去除外框方块，保留干净星芒轮廓） */}
        <path
          d="M50 52 Q52.5 67 66 70 Q52.5 73 50 88 Q47.5 73 34 70 Q47.5 67 50 52 Z"
          fill="#b45a18"
          fillOpacity="0.82"
          stroke={accent}
          strokeWidth="1.55"
          strokeOpacity="0.88"
        />
      </svg>
    );
  }
  if (theme === 'cinnabar') {
    // 绛朱砂：提亮暖绯红底 + 赤金回纹折角 + 清朗空心方胜
    return (
      <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
        <rect x="5" y="5" width="90" height="130" rx="6" fill="none" stroke={line} strokeWidth="1.8" strokeOpacity="0.78" />
        <rect x="10.5" y="10.5" width="79" height="119" rx="3" fill="none" stroke={accent} strokeWidth="0.95" strokeOpacity="0.5" />
        {[
          'M5 24 V5 H24 M9.5 20 V9.5 H20',
          'M95 24 V5 H76 M90.5 20 V9.5 H80',
          'M5 116 V135 H24 M9.5 120 V130.5 H20',
          'M95 116 V135 H76 M90.5 120 V130.5 H80',
        ].map((d, i) => (
          <path key={i} d={d} fill="none" stroke={accent} strokeWidth="1.3" strokeOpacity="0.78" />
        ))}
        <polygon points="50,48 68,70 50,92 32,70" fill="none" stroke={line} strokeWidth="1.5" strokeOpacity="0.82" />
        <polygon points="50,56 61,70 50,84 39,70" fill="none" stroke={accent} strokeWidth="1.15" strokeOpacity="0.68" />
        <circle cx="50" cy="70" r="2.2" fill={accent} fillOpacity="0.82" />
      </svg>
    );
  }
  // emerald 默认：经典墨绿满版双线椭圆 + 空心短菱形
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
      <rect x="5" y="5" width="90" height="130" rx="7" fill="none" stroke={line} strokeWidth="1.7" strokeOpacity="0.65" />
      <rect x="9.5" y="9.5" width="81" height="121" rx="4.5" fill="none" stroke={accent} strokeWidth="0.9" strokeOpacity="0.34" />
      <path d="M5 20 L20 5 M95 20 L80 5 M5 120 L20 135 M95 120 L80 135" stroke={accent} strokeWidth="1.15" strokeOpacity="0.48" />
      <ellipse cx="50" cy="70" rx="33" ry="44" fill="none" stroke={line} strokeWidth="1.5" strokeOpacity="0.52" />
      <ellipse cx="50" cy="70" rx="23" ry="32" fill="none" stroke={accent} strokeWidth="1.1" strokeDasharray="3 3" strokeOpacity="0.38" />
      <polygon points="50,60 61,70 50,80 39,70" fill="none" stroke={accent} strokeWidth="1.5" strokeOpacity="0.78" />
    </svg>
  );
}

function renderInkCardBack(uid: string) {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <radialGradient id={`${uid}-ink-moon`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f2ead4" stopOpacity="0.34" />
          <stop offset="50%" stopColor="#dcd3bc" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#dcd3bc" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-ink-m1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#171e21" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#0f1416" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id={`${uid}-ink-m2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d1214" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#090d0f" stopOpacity="0.96" />
        </linearGradient>
      </defs>
      <rect x="4.5" y="4.5" width="91" height="131" rx="7" fill="none" stroke="#e8dfca" strokeWidth="1.05" strokeOpacity="0.46" />
      <rect x="7.5" y="7.5" width="85" height="125" rx="4.5" fill="none" stroke="#e8dfca" strokeWidth="0.6" strokeOpacity="0.2" />
      <circle cx="67" cy="34" r="28" fill={`url(#${uid}-ink-moon)`} />
      <circle cx="67" cy="34" r="10.5" fill="#f0e6cc" fillOpacity="0.22" />
      <g stroke="#e4dcc8" strokeWidth="0.55" strokeOpacity="0.14" strokeLinecap="round">
        <line x1="28" y1="16" x2="23" y2="34" />
        <line x1="46" y1="22" x2="41" y2="42" />
        <line x1="80" y1="28" x2="75" y2="48" />
        <line x1="60" y1="50" x2="55" y2="68" />
      </g>
      <g stroke="#0e1316" fill="#0e1316" opacity="0.72">
        <path d="M12 4 Q20 26 26 52" fill="none" strokeWidth="1.8" />
        <path d="M22 4 Q25 18 36 36" fill="none" strokeWidth="1.1" />
        <ellipse cx="29" cy="24" rx="9" ry="1.8" transform="rotate(24 29 24)" />
        <ellipse cx="18" cy="31" rx="8" ry="1.6" transform="rotate(-18 18 31)" />
        <ellipse cx="32" cy="38" rx="7.5" ry="1.5" transform="rotate(14 32 38)" />
        <ellipse cx="20" cy="46" rx="7" ry="1.4" transform="rotate(36 20 46)" />
        <ellipse cx="40" cy="31" rx="6" ry="1.2" transform="rotate(-24 40 31)" />
      </g>
      <path d="M4 95 Q24 68 46 84 T96 74 L96 135 L4 135 Z" fill={`url(#${uid}-ink-m1)`} />
      <path d="M4 102 Q36 96 62 104 T96 98" fill="none" stroke="#ece5d3" strokeOpacity="0.16" strokeWidth="7" />
      <path d="M4 114 Q28 96 58 110 T96 106 L96 135 L4 135 Z" fill={`url(#${uid}-ink-m2)`} />
      {/* 放大后的乌篷孤舟与江水倒影 */}
      <g transform="translate(52 96)">
        <path d="M-15 6.8 Q0 8.6 15 6.8" fill="none" stroke="#ece5d3" strokeOpacity="0.3" strokeWidth="0.7" strokeLinecap="round" />
        <path d="M-10 9.6 Q0 10.9 10 9.6" fill="none" stroke="#ece5d3" strokeOpacity="0.18" strokeWidth="0.55" strokeLinecap="round" />
        <path d="M-16 0.2 Q-11 4.2 0 4.5 Q11 4.2 16 -0.8 Q12 5.2 0 5.9 Q-12 5.2 -16 0.2 Z" fill="#101518" stroke="#efe6d2" strokeOpacity="0.62" strokeWidth="0.65" />
        <path d="M-6 2.8 Q0 -6.4 6.8 2.8 Z" fill="#141a1e" stroke="#efe6d2" strokeOpacity="0.55" strokeWidth="0.6" />
        <path d="M-11.2 -1.8 L-8.7 -3.9 L-6.2 -1.8 Z" fill="#101518" stroke="#efe6d2" strokeOpacity="0.48" strokeWidth="0.42" />
        <line x1="-10.2" y1="0.8" x2="-15.5" y2="-7.2" stroke="#efe6d2" strokeOpacity="0.52" strokeWidth="0.6" strokeLinecap="round" />
      </g>
      <g transform="translate(74 113)">
        <rect x="0" y="0" width="13" height="13" rx="1.8" fill="#a8322d" fillOpacity="0.92" />
        <rect x="1.2" y="1.2" width="10.6" height="10.6" rx="1" fill="none" stroke="#f7ece2" strokeWidth="0.55" strokeOpacity="0.55" />
        <text x="6.5" y="9.8" fontSize="8.6" textAnchor="middle" fill="#faefe4" fontFamily="serif" fontWeight="600">墨</text>
      </g>
    </svg>
  );
}

function renderCyberEnergyOverlay(uid: string) {
  // 横向 Z 形折射光路：自左侧水平射入 → 折转斜穿中央棱镜 → 折转向右侧水平射出（静止）
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <defs>
        <linearGradient id={`${uid}-cy-zbeam`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4df3ed" stopOpacity="0.16" />
          <stop offset="32%" stopColor="#4df3ed" stopOpacity="0.72" />
          <stop offset="50%" stopColor="#e8ffff" stopOpacity="0.9" />
          <stop offset="68%" stopColor="#e873ff" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#e873ff" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id={`${uid}-cy-washL`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#4df3ed" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#4df3ed" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${uid}-cy-washR`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#e873ff" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#e873ff" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* 极简玻璃内框 */}
      <rect x="6" y="6" width="88" height="128" rx="5" fill="none" stroke="#6af7f2" strokeOpacity="0.22" strokeWidth="0.65" />

      {/* 宽幅柔和折射光带（横置 Z 字形） */}
      <polygon points="-2,30 33,30 50,58 50,82 26,43 -2,43" fill={`url(#${uid}-cy-washL)`} />
      <polygon points="50,58 74,97 102,97 102,110 67,110 50,82" fill={`url(#${uid}-cy-washR)`} />

      {/* 另外两象限斜穿直线（与 Z 形中斜精确镜像，自左下穿经中央棱镜至右上） */}
      <g fill="none" strokeLinecap="round">
        <line x1="8.2" y1="140" x2="91.8" y2="0" stroke="#9b7cff" strokeOpacity="0.16" strokeWidth="4.4" />
        <line x1="8.2" y1="140" x2="91.8" y2="0" stroke={`url(#${uid}-cy-zbeam)`} strokeOpacity="0.62" strokeWidth="1.25" />
        <line x1="8.2" y1="140" x2="91.8" y2="0" stroke="#f0f8ff" strokeOpacity="0.58" strokeWidth="0.45" />
      </g>

      {/* 外层柔光 + 清晰主光束 + 白热细芯 */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-2,36.5 L30,36.5 L50,70 L70,103.5 L102,103.5" stroke={`url(#${uid}-cy-zbeam)`} strokeWidth="6" strokeOpacity="0.28" />
        <path d="M-2,36.5 L30,36.5 L50,70 L70,103.5 L102,103.5" stroke={`url(#${uid}-cy-zbeam)`} strokeWidth="2.1" />
        <path d="M-2,36.5 L30,36.5 L50,70 L70,103.5 L102,103.5" stroke="#f0ffff" strokeWidth="0.65" strokeOpacity="0.85" />
      </g>

      {/* 转折节点微光 */}
      <circle cx="30" cy="36.5" r="2.2" fill="#8dfaf5" fillOpacity="0.72" />
      <circle cx="70" cy="103.5" r="2.2" fill="#f09bff" fillOpacity="0.72" />

      {/* 中心悬浮多面菱形棱镜 */}
      <polygon points="50,44 70,70 50,96 30,70" fill="rgba(12,18,30,0.82)" stroke="#70f5ef" strokeWidth="1.2" />
      <polygon points="50,44 70,70 50,70" fill="#4df3ed" fillOpacity="0.16" />
      <polygon points="50,44 30,70 50,70" fill="#f0fdfa" fillOpacity="0.12" />
      <polygon points="50,96 70,70 50,70" fill="#e873ff" fillOpacity="0.2" />
      <polygon points="50,96 30,70 50,70" fill="#8b5cf6" fillOpacity="0.14" />
      <polygon points="50,54 61.5,70 50,86 38.5,70" fill="none" stroke="#f0a6ff" strokeWidth="0.75" strokeOpacity="0.72" />
      {/* 穿过棱镜内芯的光线 */}
      <line x1="40.5" y1="54.2" x2="59.5" y2="85.8" stroke="#f2ffff" strokeWidth="0.9" strokeOpacity="0.86" />
      <circle cx="50" cy="70" r="2.6" fill="#ffffff" fillOpacity="0.92" />
    </svg>
  );
}

// 确定性微粒金砂排布（沿斜河中心密集、向两侧自然疏散，呈细腻莳绘流沙感）
const LACQUER_SAND_DUST: [number, number, number, string, number][] = (() => {
  const pts: [number, number, number, string, number][] = [];
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 64; i++) {
    const t = rand();
    // 沿 S 形斜河中轴 y: 138 -> 2, x: -4 -> 104
    const baseY = 138 - t * 136;
    const baseX = -4 + t * 108 + Math.sin(t * Math.PI * 2) * 5.5;
    // 正态近似：靠近中心密集，外缘自然稀落
    const spread = (rand() + rand() + rand() - 1.5) * 14;
    const x = baseX + spread * 0.85;
    const y = baseY + spread * 0.6;
    const r = 0.28 + rand() * 0.48;
    const pick = rand();
    const color =
      pick > 0.82 ? '#98ece0' : pick > 0.72 ? '#e2c2ff' : pick > 0.62 ? '#f8dce9' : pick > 0.35 ? '#f5d988' : '#fff0c2';
    const op = 0.24 + (1 - Math.min(1, Math.abs(spread) / 18)) * 0.58;
    pts.push([Number(x.toFixed(1)), Number(y.toFixed(1)), Number(r.toFixed(2)), color, Number(op.toFixed(2))]);
  }
  return pts;
})();

function renderLacquerSandOverlay(uid: string) {
  // 金箔螺钿卡背：细腻莳绘斜河金沙（高密度微粒渐散 + 纤柔螺钿暗光 + 细金内框）
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <defs>
        <linearGradient id={`${uid}-lq-river`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#a87624" stopOpacity="0.04" />
          <stop offset="30%" stopColor="#e5be62" stopOpacity="0.28" />
          <stop offset="52%" stopColor="#fff0bd" stopOpacity="0.38" />
          <stop offset="76%" stopColor="#d4a442" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#8a5e18" stopOpacity="0.03" />
        </linearGradient>
        <linearGradient id={`${uid}-lq-edge`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#b8842a" stopOpacity="0.08" />
          <stop offset="48%" stopColor="#f8e096" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#9e6d20" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id={`${uid}-lq-irid`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8be0d1" stopOpacity="0.34" />
          <stop offset="50%" stopColor="#f7d6e6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#cfa0ff" stopOpacity="0.34" />
        </linearGradient>
      </defs>
      {/* 宽幅鎏金流沙斜河 */}
      <path d="M-12,138 C16,118 28,90 48,70 C68,50 80,22 112,-2 L112,26 C82,50 72,78 52,98 C32,118 18,136 -12,152 Z" fill={`url(#${uid}-lq-river)`} />
      <path d="M-6,130 C20,108 32,84 51,65 C70,46 82,22 108,4" fill="none" stroke={`url(#${uid}-lq-irid)`} strokeWidth="5" />
      <path d="M-10,137 C18,116 30,89 49,69 C68,49 80,21 110,-2" fill="none" stroke={`url(#${uid}-lq-edge)`} strokeWidth="0.9" />
      <path d="M-8,144 C20,124 34,98 54,78 C74,58 84,30 112,8" fill="none" stroke={`url(#${uid}-lq-edge)`} strokeWidth="0.55" strokeOpacity="0.6" />
      {/* 细腻莳绘金砂微粒群（中心密集、向两侧自然疏散） */}
      {LACQUER_SAND_DUST.map(([cx, cy, r, fill, op], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill={fill} fillOpacity={op} />
      ))}
      {/* 3 片极细平金箔微屑点睛 */}
      <rect x="33" y="91" width="1.9" height="1.1" transform="rotate(-38 33 91)" fill="#f7e2a0" fillOpacity="0.68" />
      <rect x="52" y="69" width="2.2" height="1.2" transform="rotate(-44 52 69)" fill="#fff2c8" fillOpacity="0.72" />
      <rect x="70" y="42" width="1.8" height="1" transform="rotate(-32 70 42)" fill="#98ece0" fillOpacity="0.62" />
      <rect x="4.5" y="4.5" width="91" height="131" rx="6" fill="none" stroke="#e9c872" strokeWidth="0.6" strokeOpacity="0.28" />
    </svg>
  );
}

function renderLeatherBackOverlay(uid: string) {
  // ② 皮带铜扣：勃艮第皮 + 盲压竖纹 + 横贯车缝皮带 + 圆角方黄铜搭扣
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <defs>
        <linearGradient id={`${uid}-lt-brass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7dca0" />
          <stop offset="50%" stopColor="#c99648" />
          <stop offset="100%" stopColor="#784f1d" />
        </linearGradient>
        <linearGradient id={`${uid}-lt-strap`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4e291d" />
          <stop offset="50%" stopColor="#3a1d14" />
          <stop offset="100%" stopColor="#22100b" />
        </linearGradient>
      </defs>
      {/* 盲压竖向皮革细条纹 */}
      <g stroke="#1b0d09" strokeOpacity="0.38" strokeWidth="0.9">
        <line x1="22" y1="14" x2="22" y2="126" />
        <line x1="78" y1="14" x2="78" y2="126" />
      </g>
      <g stroke="#dfb46e" strokeOpacity="0.16" strokeWidth="0.6">
        <line x1="23.2" y1="14" x2="23.2" y2="126" />
        <line x1="76.8" y1="14" x2="76.8" y2="126" />
      </g>
      {/* 外框车缝明线 */}
      <rect x="6" y="6" width="88" height="128" rx="6" fill="none" stroke="#dfb46e" strokeWidth="1" strokeDasharray="3.2 2.4" strokeOpacity="0.56" />
      {/* 横贯正中的深棕皮带 */}
      <rect x="0" y="59" width="100" height="22" fill={`url(#${uid}-lt-strap)`} stroke="#170a07" strokeWidth="0.8" />
      <line x1="0" y1="62" x2="100" y2="62" stroke="#dfb46e" strokeWidth="0.7" strokeDasharray="2.6 2.2" strokeOpacity="0.62" />
      <line x1="0" y1="78" x2="100" y2="78" stroke="#dfb46e" strokeWidth="0.7" strokeDasharray="2.6 2.2" strokeOpacity="0.62" />
      {/* 两侧皮带铜铆钉 */}
      <circle cx="15" cy="70" r="2.2" fill={`url(#${uid}-lt-brass)`} />
      <circle cx="85" cy="70" r="2.2" fill={`url(#${uid}-lt-brass)`} />
      {/* 正中圆角方形黄铜搭扣 */}
      <rect x="33" y="52" width="34" height="36" rx="6.5" fill={`url(#${uid}-lt-brass)`} stroke="#4f3110" strokeWidth="1" />
      <rect x="37" y="56" width="26" height="28" rx="4" fill="#2d1711" stroke="#663f16" strokeWidth="0.8" />
      {/* 扣芯黄铜小菱星 */}
      <polygon points="50,61.5 56.5,70 50,78.5 43.5,70" fill={`url(#${uid}-lt-brass)`} />
      <circle cx="50" cy="70" r="2" fill="#3a1e16" />
    </svg>
  );
}

function renderLanternBackOverlay(uid: string) {
  // 印绘风卡通贺岁小灯笼：降饱和降亮，呈融入卡面的印刷插画质感
  return (
    <svg
      viewBox="0 0 100 140"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <defs>
        <radialGradient id={`${uid}-ct-body`} cx="44%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#d9765c" />
          <stop offset="52%" stopColor="#b83b36" />
          <stop offset="100%" stopColor="#7a1c1e" />
        </radialGradient>
        <linearGradient id={`${uid}-ct-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d9bd78" />
          <stop offset="100%" stopColor="#9c7330" />
        </linearGradient>
      </defs>

      {/* 细金内框 */}
      <rect x="4" y="4" width="92" height="132" rx="7" fill="none" stroke="#d8b870" strokeWidth="0.65" strokeOpacity="0.3" />

      {/* 小星光与梅瓣（低饱和印绘） */}
      <g fill="#d8bc78" opacity="0.56">
        <path d="M23,28 L24.5,32 L28.5,33.5 L24.5,35 L23,39 L21.5,35 L17.5,33.5 L21.5,32 Z" />
        <path d="M78,96 L79.2,99.2 L82.4,100.4 L79.2,101.6 L78,104.8 L76.8,101.6 L73.6,100.4 L76.8,99.2 Z" opacity="0.62" />
        <circle cx="77" cy="34" r="1.6" opacity="0.48" />
      </g>
      <path d="M18,92 C14,87 21,84 22.5,90 C23.5,94 19.5,96 18,92 Z" fill="#d9a9a7" fillOpacity="0.45" />
      <path d="M78,48 C75,44 80,42 81.5,46.5 C82.5,49.5 79.5,51 78,48 Z" fill="#cc9492" fillOpacity="0.4" />

      {/* 斜倾印绘红灯笼主体 */}
      <g transform="translate(50 66) rotate(-17)" opacity="0.9">
        <path d="M0,-33 C-1,-46 5,-52 12,-58" fill="none" stroke="#cfae68" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.82" />
        <circle cx="0" cy="-31" r="2.8" fill="none" stroke="#cfae68" strokeWidth="1.5" strokeOpacity="0.82" />
        <rect x="-12.5" y="-28.5" width="25" height="6.5" rx="3.2" fill={`url(#${uid}-ct-gold)`} stroke="#4a1d12" strokeWidth="1.1" />
        <ellipse cx="0" cy="-2" rx="25.5" ry="21.5" fill={`url(#${uid}-ct-body)`} stroke="#491614" strokeWidth="1.3" />
        <path d="M-10,-22.5 C-18,-10 -18,6 -10,18.5 M10,-22.5 C18,-10 18,6 10,18.5" fill="none" stroke="#d99f62" strokeOpacity="0.34" strokeWidth="1.1" />
        {/* 柔和印刷高光（克制低亮） */}
        <path d="M-16,-11 C-14,-15 -10,-17 -6,-17.5" fill="none" stroke="#ecd7ae" strokeOpacity="0.38" strokeWidth="2" strokeLinecap="round" />
        <circle cx="-18" cy="-5.5" r="1.5" fill="#ecd7ae" fillOpacity="0.32" />
        {/* 做旧米金福菱贴 */}
        <rect x="-8.5" y="-10.5" width="17" height="17" rx="3" transform="rotate(45 0 -2)" fill="#e3d1a3" stroke="#9e6d28" strokeWidth="1" />
        <text x="0" y="2.6" textAnchor="middle" fontSize="12" fontWeight="800" fill="#8f2424" fontFamily="serif">福</text>
        <rect x="-11.5" y="17.5" width="23" height="5.8" rx="2.9" fill={`url(#${uid}-ct-gold)`} stroke="#4a1d12" strokeWidth="1.1" />
        <path d="M0,23.3 Q4,29 8,33" fill="none" stroke="#cfae68" strokeWidth="1.45" strokeLinecap="round" strokeOpacity="0.86" />
        <circle cx="8" cy="33.5" r="2.6" fill="#a8322e" stroke="#cfae68" strokeWidth="1" />
        <path d="M6.4,36 Q9.5,45 11.5,51 M8.2,36 Q12,44.5 14.5,50 M10,35.5 Q14.5,43 17.5,48" fill="none" stroke="#cfae68" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.84" />
      </g>
    </svg>
  );
}

function renderCatsCardBack() {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
      <rect x="6" y="6" width="88" height="128" rx="7" fill="none" stroke="#f5ead4" strokeOpacity="0.62" strokeWidth="1.35" />
      <rect x="10" y="10" width="80" height="120" rx="4.5" fill="none" stroke="#f5ead4" strokeOpacity="0.28" strokeWidth="0.7" />
      <g transform="translate(22 44) scale(1.55)">
        <path d="M6 16 L7 5 L14 11 Q18 9.8 22 11 L29 5 L30 16 C32 21 31 28 26 30.5 C23 32 13 32 10 30.5 C5 28 4 21 6 16 Z" fill="#fcf5e6" />
        <path d="M9 14 L9.2 8.8 L13 12.2 Z M27 14 L26.8 8.8 L23 12.2 Z" fill="#f2c2c6" />
        <circle cx="13.5" cy="20.2" r="2.2" fill="#4a5a40" />
        <circle cx="12.8" cy="19.5" r="0.8" fill="#fff" />
        <circle cx="22.5" cy="20.2" r="2.2" fill="#4a5a40" />
        <circle cx="21.8" cy="19.5" r="0.8" fill="#fff" />
        <ellipse cx="10.2" cy="23.5" rx="2.4" ry="1.3" fill="#f2a2ae" opacity="0.58" />
        <ellipse cx="25.8" cy="23.5" rx="2.4" ry="1.3" fill="#f2a2ae" opacity="0.58" />
        <ellipse cx="18" cy="22.4" rx="1.6" ry="1.1" fill="#e58894" />
        <path d="M15.6 24.4 Q17 26.2 18 24.2 Q19 26.2 20.4 24.4" fill="none" stroke="#4a5a40" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M8.5 21.5 L3.8 20.5 M8.5 23.6 L4.2 24.2 M27.5 21.5 L32.2 20.5 M27.5 23.6 L31.8 24.2" stroke="#4a5a40" strokeOpacity="0.38" strokeWidth="1" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function renderHuangshanCardBack(uid: string) {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <linearGradient id={`${uid}-hs-pk1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2c3335" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#4e585a" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${uid}-hs-pk2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#191f21" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#2b3335" stopOpacity="0.62" />
        </linearGradient>
        <radialGradient id={`${uid}-hs-sun`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d45c44" stopOpacity="0.68" />
          <stop offset="65%" stopColor="#d45c44" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#d45c44" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* 细墨双框 */}
      <rect x="4" y="4" width="92" height="132" rx="6" fill="none" stroke="#2c3335" strokeWidth="1.2" strokeOpacity="0.56" />
      <rect x="7" y="7" width="86" height="126" rx="4" fill="none" stroke="#3c4445" strokeWidth="0.55" strokeOpacity="0.28" />

      {/* 旭日淡朱晕 */}
      <circle cx="71" cy="30" r="18" fill={`url(#${uid}-hs-sun)`} />
      <circle cx="71" cy="30" r="7.5" fill="#c24834" fillOpacity="0.58" />

      {/* 远山缥缈峰影 */}
      <path d="M4,86 L18,52 L28,66 L41,38 L52,58 L64,44 L76,66 L86,56 L96,82 L96,108 L4,108 Z" fill="#525c5d" fillOpacity="0.22" />

      {/* 中景奇拔主峰（折棱花岗岩峰林） */}
      <path d="M22,102 L40,62 L49,74 L60,42 L72,68 L80,58 L96,94 L96,120 L22,120 Z" fill={`url(#${uid}-hs-pk1)`} />
      <path d="M60,42 L57,80 L49,74 Z M40,62 L38,88 L30,85 Z" fill="#f0eae0" fillOpacity="0.22" />

      {/* 峰腰大片翻涌云海（留白呼吸感） */}
      <path d="M4,96 Q18,86 34,94 Q50,83 68,93 Q84,84 96,92 L96,112 L4,112 Z" fill="#f0ebe0" fillOpacity="0.88" />
      <path d="M4,100 Q22,94 42,100 Q64,92 84,99 L96,97" fill="none" stroke="#3d4648" strokeOpacity="0.22" strokeWidth="0.7" />

      {/* 前景近崖与怪石 */}
      <path d="M4,84 L20,88 L28,104 L42,118 L42,136 L4,136 Z" fill={`url(#${uid}-hs-pk2)`} />
      <path d="M56,136 L68,116 L84,112 L96,102 L96,136 Z" fill="#232a2c" fillOpacity="0.88" />

      {/* 迎客松：峭壁探出虬曲苍干 + 层云松针簇 */}
      <g stroke="#171d1e" fill="#171d1e" strokeLinecap="round">
        <path d="M12,92 C16,80 28,74 48,74" fill="none" strokeWidth="2.5" />
        <path d="M22,80 C24,70 30,64 40,62" fill="none" strokeWidth="1.5" />
        <path d="M18,84 C12,77 10,68 14,62" fill="none" strokeWidth="1.2" />
        <ellipse cx="48" cy="72.5" rx="13" ry="3.2" opacity="0.88" />
        <ellipse cx="40" cy="60.8" rx="10" ry="2.7" opacity="0.84" />
        <ellipse cx="29" cy="68.5" rx="8" ry="2.4" opacity="0.78" />
        <ellipse cx="14.5" cy="61" rx="7.2" ry="2.2" opacity="0.82" />
      </g>

      {/* 左下白文朱印：岳 */}
      <g transform="translate(13 114)">
        <rect x="0" y="0" width="12.5" height="12.5" rx="1.6" fill="#a8322d" fillOpacity="0.9" />
        <text x="6.25" y="9.4" textAnchor="middle" fill="#faefe4" fontFamily="serif" fontWeight="700" fontSize="8.4">岳</text>
      </g>
    </svg>
  );
}

function renderQinghuaCardBack(_uid: string) {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <img
        src={qinghuaBackUrl}
        alt="白地青花瓷卡背"
        draggable={false}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          objectPosition: 'center center',
          mixBlendMode: 'multiply',
          transform: 'scale(0.92)',
          display: 'block',
          pointerEvents: 'none',
        }}
      />
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
      >
        <rect x="5" y="5" width="90" height="130" rx="6" fill="none" stroke="#18479c" strokeWidth="1.5" />
        <rect x="8.5" y="8.5" width="83" height="123" rx="3.8" fill="none" stroke="#18479c" strokeWidth="0.65" strokeOpacity="0.42" />
        <g fill="none" stroke="#18479c" strokeWidth="1">
          <path d="M5,15 H15 V5 M95,15 H85 V5 M5,125 H15 V135 M95,125 H85 V135" />
        </g>
      </svg>
    </div>
  );
}

export const CardBack: React.FC<{
  width?: number;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
  tableStyleOverride?: TableStyleId;
  themeOverride?: ThemeId;
  deckSkinOverride?: DeckSkinId;
}> = ({
  width = 52,
  height = 74,
  className = '',
  style,
  tableStyleOverride,
  themeOverride,
  deckSkinOverride,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ctx = useContext(CardBackThemeContext);
  const activeStyle = tableStyleOverride ?? ctx.tableStyle;
  const activeTheme = themeOverride ?? ctx.theme;
  const activeDeck = deckSkinOverride ?? ctx.deckSkinId;
  const isCats = activeDeck === 'cats';
  const isHuangshan = activeDeck === 'huangshan';
  const isQinghua = activeDeck === 'qinghua';
  const isAiStory = activeDeck === 'ai-story';
  const isCustomDeck = isCats || isHuangshan || isQinghua || isAiStory;
  const isInk = !isCustomDeck && activeStyle === 'ink';
  const isFelt = !isCustomDeck && activeStyle === 'felt';
  const isFullBleed = isCustomDeck || isInk || isFelt;
  const margin = isFullBleed
    ? 0
    : activeStyle === 'cyber'
    ? Math.max(2, Math.round(width * 0.058))
    : activeStyle === 'lantern'
    ? 1
    : Math.max(1.2, Math.min(2.2, width * 0.03));
  const outerRadius = Math.max(5, Math.round(width * 0.14));
  const innerRadius = Math.max(3, Math.round(outerRadius - margin * 0.55));
  const scenicFrame = !isCustomDeck && !isInk && activeStyle !== 'felt' ? SCENIC_CARD_BACK_FRAMES[activeStyle] : null;
  const feltPalette = FELT_CARD_BACK_PALETTES[activeTheme] ?? FELT_CARD_BACK_PALETTES.emerald;

  return (
    <div
      className={className}
      style={{
        width,
        height,
        borderRadius: outerRadius,
        padding: margin,
        position: 'relative',
        boxSizing: 'border-box',
        overflow: 'hidden',
        flexShrink: 0,
        ...(isCats
          ? {
              background: 'radial-gradient(ellipse at 50% 42%, #718762 0%, #5a6e4d 66%, #45563b 100%)',
              border: '1px solid rgba(245, 234, 212, 0.55)',
              boxShadow: '0 8px 18px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
            }
          : isHuangshan
          ? {
              background: 'radial-gradient(ellipse at 50% 24%, #f4efe3 0%, #e5decb 64%, #cfc6b2 100%)',
              border: '1.2px solid rgba(44, 50, 50, 0.48)',
              boxShadow: '0 8px 18px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.32)',
            }
          : isQinghua
          ? {
              background: 'radial-gradient(ellipse at 50% 42%, #ffffff 0%, #eef4fb 68%, #dae6f5 100%)',
              border: '1.2px solid rgba(20, 58, 118, 0.46)',
              boxShadow: '0 8px 18px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
            }
          : isAiStory
          ? {
              background: 'radial-gradient(ellipse at 50% 34%, #eef8ff 0%, #cde8ff 62%, #a8d5fb 100%)',
              border: '1.2px solid rgba(116, 168, 224, 0.58)',
              boxShadow: '0 8px 18px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
            }
          : isInk
          ? {
              background: 'radial-gradient(ellipse at 58% 30%, #3d494c 0%, #222b2e 58%, #101517 100%)',
              border: '1px solid rgba(232, 223, 202, 0.52)',
              boxShadow: '0 8px 18px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
            }
          : scenicFrame
          ? {
              background: scenicFrame.frameBg,
              border: scenicFrame.outerBorder,
              boxShadow:
                scenicFrame.shadow ??
                '0 8px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
            }
          : {
              background: feltPalette.bg,
              border: feltPalette.border,
              boxShadow: '0 8px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
            }),
        ...style,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: innerRadius,
          overflow: 'hidden',
          boxShadow: scenicFrame ? `inset 0 0 0 1px ${scenicFrame.innerTrim}` : undefined,
          background: isFullBleed ? 'transparent' : '#101418',
        }}
      >
        {isCats ? (
          renderCatsCardBack()
        ) : isHuangshan ? (
          renderHuangshanCardBack(uid)
        ) : isQinghua ? (
          renderQinghuaCardBack(uid)
        ) : isAiStory ? (
          <>
            <img
              src={aiDeepSeekBackUrl}
              alt="AI物语卡背"
              draggable={false}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center center',
                display: 'block',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: Math.max(2, Math.round(width * 0.055)),
                borderRadius: Math.max(3, innerRadius - 2),
                border: '1px solid rgba(255, 255, 255, 0.72)',
                pointerEvents: 'none',
              }}
            />
          </>
        ) : isInk ? (
          renderInkCardBack(uid)
        ) : isFelt ? (
          renderFeltBackMotif(activeTheme, feltPalette.line, feltPalette.accent, uid)
        ) : (
          <>
            <TableBackdrop styleId={activeStyle} motion={false} compact forCardBack opacity={1} />
            {activeStyle === 'cyber' && renderCyberEnergyOverlay(uid)}
            {activeStyle === 'lacquer' && renderLacquerSandOverlay(uid)}
            {activeStyle === 'leather' && renderLeatherBackOverlay(uid)}
            {activeStyle === 'lantern' && renderLanternBackOverlay(uid)}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: innerRadius,
                boxShadow: 'inset 0 0 6px rgba(0,0,0,0.28)',
                pointerEvents: 'none',
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};
