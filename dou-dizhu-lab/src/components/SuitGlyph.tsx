import React from 'react';
import { JokerKind, SuitId } from '../engine/types';

interface SuitGlyphProps {
  suit: SuitId;
  jokerKind?: JokerKind;
  size?: number;
  colorOverride?: string;
  jokerStyle?: 'classic' | 'porcelain-jester' | 'vintage-jester' | 'cats' | 'huangshan' | 'qinghua';
  suitStyle?: 'classic' | 'cats' | 'ai-story';
  className?: string;
}

/**
 * 定制矢量花色组件：
 * - 经典四花色（黑桃/红桃/梅花/方块）锐利极简 SVG
 * - 第 5 花色 treble：皇家蓝五角星
 * - 支持「萌猫茶会」专属萌宠花色与皇冠绒猫王牌
 * - 支持「AI物语」专属海洋星泡花色（舒展鲸尾/珍珠心/海花簇/浪晶菱/星海芒）
 * - 支持「水墨黄山」专属奇峰云松王牌（教皇横带紫雾）
 * - 支持「白地青花瓷」专属官窑名器三王（汝窑天青 / 郎窑霁红 / 钧窑玫瑰紫）
 * - 支持霁色青莲与黄铜皮垫专属三叉小丑帽
 */
export const SuitGlyph: React.FC<SuitGlyphProps> = ({
  suit,
  jokerKind,
  size = 18,
  colorOverride,
  jokerStyle = 'classic',
  suitStyle = 'classic',
  className,
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  // AI物语专属海洋星泡花色（舒展饱满鲸尾 / 珍珠心 / 海花簇 / 浪晶菱 / 星海芒）
  if (suitStyle === 'ai-story') {
    if (suit === 'spade') {
      const c = colorOverride ?? '#2f54eb';
      return (
        <svg width={size} height={size} viewBox="0 0 28 24" className={className} aria-label="鲸鱼尾">
          <path
            fill={c}
            d="M14 21.2 C14.4 18.2 15 14.8 17 13.4 C19.4 11.72 24.4 10.2 26.8 5.2 C22.8 4.2 17.8 5.6 14 10.6 C10.2 5.6 5.2 4.2 1.2 5.2 C3.6 10.2 8.6 11.72 11 13.4 C13 14.8 13.6 18.2 14 21.2 Z"
          />
          <path d="M10.5 21.6 Q14 20.1 17.5 21.6" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="7.4" cy="3.2" r="1.2" fill={c} opacity="0.45" />
          <circle cx="20.6" cy="3.2" r="1" fill={c} opacity="0.38" />
        </svg>
      );
    }
    if (suit === 'heart') {
      const c = colorOverride ?? '#e05a7e';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="珍珠心">
          <path
            fill={c}
            d="M12 20.6 C12 20.6 4.2 15.8 3.6 10 C3.1 5.8 6.8 3.8 9.6 5.4 C10.8 6.1 11.5 7 12 8 C12.5 7 13.2 6.1 14.4 5.4 C17.2 3.8 20.9 5.8 20.4 10 C19.8 15.8 12 20.6 12 20.6 Z"
          />
          <circle cx="8.6" cy="9.2" r="1.4" fill="#fff" opacity="0.68" />
        </svg>
      );
    }
    if (suit === 'club') {
      const c = colorOverride ?? '#298f9e';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="海花簇">
          <circle cx="12" cy="7.5" r="4.3" fill={c} />
          <circle cx="7.2" cy="13" r="4.1" fill={c} />
          <circle cx="16.8" cy="13" r="4.1" fill={c} />
          <path d="M11 14 L9.5 21 H14.5 L13 14 Z" fill={c} />
          <circle cx="12" cy="11.8" r="2.2" fill="#e8fbff" />
        </svg>
      );
    }
    if (suit === 'diamond') {
      const c = colorOverride ?? '#e08242';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="浪晶菱">
          <path fill={c} d="M12 2.4 L19.8 12 L12 21.6 L4.2 12 Z" />
          <circle cx="12" cy="12" r="2.6" fill="#fff8ea" opacity="0.82" />
        </svg>
      );
    }
    if (suit === 'treble') {
      const c = colorOverride ?? '#4d6bfe';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="星海芒">
          <path fill={c} d="M12 1.8 L14.8 9.2 L22.2 12 L14.8 14.8 L12 22.2 L9.2 14.8 L1.8 12 L9.2 9.2 Z" />
          <circle cx="12" cy="12" r="1.8" fill="#fff" />
        </svg>
      );
    }
  }

  // 萌猫茶会专属花色（小胖鱼 / 猫肉垫 / 蝴蝶结 / 三叶草 / 毛线球）
  if (suitStyle === 'cats') {
    if (suit === 'spade') {
      const c = colorOverride ?? '#3c4d63';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="小胖鱼">
          <path d="M17.5 12 L22 7.5 V16.5 Z" fill={c} />
          <ellipse cx="10.5" cy="12" rx="8" ry="5.5" fill={c} />
          <circle cx="6.2" cy="10.8" r="1.2" fill="#fffaf0" />
          <path d="M12.5 8.5 Q10.5 12 12.5 15.5" fill="none" stroke="#fffaf0" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    }
    if (suit === 'heart') {
      const c = colorOverride ?? '#d45a70';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="猫肉垫">
          <ellipse cx="12" cy="15.8" rx="5.6" ry="4.4" fill={c} />
          <ellipse cx="6.2" cy="10.2" rx="2.1" ry="2.7" transform="rotate(-18 6.2 10.2)" fill={c} />
          <ellipse cx="10.2" cy="6.8" rx="2" ry="2.7" transform="rotate(-6 10.2 6.8)" fill={c} />
          <ellipse cx="14.2" cy="6.8" rx="2" ry="2.7" transform="rotate(6 14.2 6.8)" fill={c} />
          <ellipse cx="18" cy="10.2" rx="2.1" ry="2.7" transform="rotate(18 18 10.2)" fill={c} />
        </svg>
      );
    }
    if (suit === 'diamond') {
      const c = colorOverride ?? '#d9664c';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="小蝴蝶结">
          <path d="M11 12 C7.5 6.5 2.5 6.8 2.5 12 C2.5 17.2 7.5 17.5 11 12 Z" fill={c} />
          <path d="M13 12 C16.5 6.5 21.5 6.8 21.5 12 C21.5 17.2 16.5 17.5 13 12 Z" fill={c} />
          <circle cx="12" cy="12" r="2.8" fill="#fae2a2" stroke={c} strokeWidth="1" />
        </svg>
      );
    }
    if (suit === 'club') {
      const c = colorOverride ?? '#547348';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="三叶草">
          <circle cx="12" cy="7.8" r="4.4" fill={c} />
          <circle cx="7.4" cy="13.2" r="4.2" fill={c} />
          <circle cx="16.6" cy="13.2" r="4.2" fill={c} />
          <path d="M11 14 L9.5 21 H14.5 L13 14 Z" fill={c} />
        </svg>
      );
    }
    if (suit === 'treble') {
      const c = colorOverride ?? '#3474b8';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="毛线球">
          <circle cx="12" cy="12" r="8" fill={c} />
          <path d="M5.5 9 Q12 11 18.5 8 M5 14 Q12 12 19 15 M9 5 Q11 12 8 19" fill="none" stroke="#eef6ff" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M18 18 Q21 20 22 17" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    }
  }

  if (suit === 'spade') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="黑桃">
        <path
          fill={colorOverride ?? '#1b1e23'}
          d="M12 2.4C9.1 6.5 3.6 9.8 3.6 14.3c0 2.7 2.1 4.6 4.5 4.6 1.6 0 2.8-.7 3.5-1.8-.3 1.7-1.1 3.3-2.5 4.2h5.8c-1.4-.9-2.2-2.5-2.5-4.2.7 1.1 1.9 1.8 3.5 1.8 2.4 0 4.5-1.9 4.5-4.6 0-4.5-5.5-7.8-8.4-11.9z"
        />
      </svg>
    );
  }

  if (suit === 'heart') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="红桃">
        <path
          fill={colorOverride ?? '#b92d35'}
          d="M12 20.8s-7.9-4.9-8.8-10.3C2.6 6.8 5.1 4 8.2 4c1.8 0 3.1.9 3.8 2.1C12.7 4.9 14 4 15.8 4c3.1 0 5.6 2.8 5 6.5-.9 5.4-8.8 10.3-8.8 10.3z"
        />
      </svg>
    );
  }

  if (suit === 'club') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="梅花">
        <path
          fill={colorOverride ?? '#1b1e23'}
          d="M12 3a3.7 3.7 0 0 0-3.3 5.4A3.7 3.7 0 0 0 3.2 12c0 2.1 1.7 3.8 3.8 3.8 1.5 0 2.8-.9 3.4-2.2-.2 2.4-.9 5-2.2 6.8h7.6c-1.3-1.8-2-4.4-2.2-6.8.6 1.3 1.9 2.2 3.4 2.2 2.1 0 3.8-1.7 3.8-3.8a3.7 3.7 0 0 0-5.5-3.6A3.7 3.7 0 0 0 12 3z"
        />
      </svg>
    );
  }

  if (suit === 'diamond') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="方块">
        <path fill={colorOverride ?? '#b92d35'} d="M12 2.5L20 12l-8 9.5L4 12 12 2.5z" />
      </svg>
    );
  }

  if (suit === 'treble') {
    // 第 5 花色：五角星
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="蓝星">
        <path
          fill={colorOverride ?? '#1d5bbf'}
          d="M12 2.1l2.92 6.08 6.69.92-4.88 4.68 1.2 6.63L12 17.2l-5.93 3.21 1.2-6.63-4.88-4.68 6.69-.92L12 2.1z"
        />
      </svg>
    );
  }

  // 白地青花瓷专属：统一官窑审美与尺寸，三种迥异名器器型 + 代表性名窑釉色
  // 小王：北宋汝窑天青釉弦纹盘口瓶 / 大王：清康熙郎窑霁红观音尊 / 教皇：宋代钧窑玫瑰紫双耳尊
  if (jokerStyle === 'qinghua') {
    if (jokerKind === 'small') {
      return (
        <svg width={size * 1.15} height={size * 1.2} viewBox="0 0 60 66" className={className} aria-label="小王 · 汝窑天青瓶">
          <defs>
            <linearGradient id={`${uid}-qh-ru`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#628a88" />
              <stop offset="30%" stopColor="#add0cc" />
              <stop offset="68%" stopColor="#759e9a" />
              <stop offset="100%" stopColor="#486b69" />
            </linearGradient>
          </defs>
          <ellipse cx="30" cy="59.5" rx="13.5" ry="2.4" fill="#466866" fillOpacity="0.2" />
          {/* 宋代汝窑纸槌/盘口弦纹瓶（细长颈 + 圆直肩 + 撇盘口） */}
          <path
            d="M23,11 H37 L35.2,14.5 H33.5 V24 C42.5,26.5 46,34 44.8,44 C43.8,52 40.5,56.5 38.5,58.5 H21.5 C19.5,56.5 16.2,52 15.2,44 C14,34 17.5,26.5 26.5,24 V14.5 H24.8 Z"
            fill={`url(#${uid}-qh-ru)`}
          />
          {/* 标志弦纹颈环 */}
          <line x1="25.5" y1="18.2" x2="34.5" y2="18.2" stroke="#edf7f6" strokeOpacity="0.58" strokeWidth="0.9" />
          <line x1="25.2" y1="21.2" x2="34.8" y2="21.2" stroke="#edf7f6" strokeOpacity="0.48" strokeWidth="0.85" />
          {/* 淡金丝冰裂开片网 */}
          <path
            d="M17,34 L28,39 L43,32 M28,39 L24,55 M35,36 L40,51 M19,46 L32,48"
            fill="none"
            stroke="#f0e8ce"
            strokeOpacity="0.42"
            strokeWidth="0.7"
          />
          <path d="M21,30 C19,38 20,46 23,53" fill="none" stroke="#f5fdfc" strokeOpacity="0.48" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="21.8" y="9.8" width="16.4" height="2.8" rx="1.2" fill="#dcece9" />
        </svg>
      );
    }
    if (jokerKind === 'big') {
      return (
        <svg width={size * 1.15} height={size * 1.2} viewBox="0 0 60 66" className={className} aria-label="大王 · 郎窑霁红尊">
          <defs>
            <linearGradient id={`${uid}-qh-lang`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7a1816" />
              <stop offset="30%" stopColor="#d9483e" />
              <stop offset="68%" stopColor="#9e2420" />
              <stop offset="100%" stopColor="#520f0d" />
            </linearGradient>
            <linearGradient id={`${uid}-qh-lang-v`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffcfc8" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#8c1d1a" stopOpacity="0" />
              <stop offset="100%" stopColor="#3b0908" stopOpacity="0.34" />
            </linearGradient>
          </defs>
          <ellipse cx="30" cy="59.5" rx="12.5" ry="2.4" fill="#5e1614" fillOpacity="0.24" />
          {/* 清康熙郎窑红观音尊（阔撇口 + 丰肩修腹 + 稳足） */}
          <path
            d="M19,11.5 H41 C37,16 35.5,20 35.5,24 C45.5,26.5 49,33 47,42 C45,49 39.5,53.5 39,58.5 H21 C20.5,53.5 15,49 13,42 C11,33 14.5,26.5 24.5,24 C24.5,20 23,16 19,11.5 Z"
            fill={`url(#${uid}-qh-lang)`}
          />
          <path
            d="M19,11.5 H41 C37,16 35.5,20 35.5,24 C45.5,26.5 49,33 47,42 C45,49 39.5,53.5 39,58.5 H21 C20.5,53.5 15,49 13,42 C11,33 14.5,26.5 24.5,24 C24.5,20 23,16 19,11.5 Z"
            fill={`url(#${uid}-qh-lang-v)`}
          />
          {/* 郎窑自然牛血红积釉高光 */}
          <path d="M19,30 C16.5,37 18,45 22,52" fill="none" stroke="#fff2ef" strokeOpacity="0.46" strokeWidth="2.3" strokeLinecap="round" />
          {/* 郎窑标志「灯草口」白沿 + 「郎不流」整齐白足线 */}
          <path d="M19.5,11.5 Q30,13.6 40.5,11.5" fill="none" stroke="#f9eee9" strokeWidth="2.3" strokeLinecap="round" />
          <line x1="21.5" y1="57.2" x2="38.5" y2="57.2" stroke="#f7e8e3" strokeOpacity="0.52" strokeWidth="1.2" />
        </svg>
      );
    }
    return (
      <svg width={size * 1.15} height={size * 1.2} viewBox="0 0 60 66" className={className} aria-label="教皇 · 钧窑紫霞尊">
        <defs>
          <linearGradient id={`${uid}-qh-jun`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4882bf" />
            <stop offset="36%" stopColor="#a35ab8" />
            <stop offset="70%" stopColor="#753482" />
            <stop offset="100%" stopColor="#352157" />
          </linearGradient>
        </defs>
        <ellipse cx="30" cy="59.5" rx="14.5" ry="2.4" fill="#422466" fillOpacity="0.24" />
        {/* 宋代钧窑双耳扁腹花口尊（鲜明器型区分：双云耳 + 鼓腹 + 高圈足） */}
        <path d="M14,29 C8,29 8,39 15,39" fill="none" stroke="#62468f" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M46,29 C52,29 52,39 45,39" fill="none" stroke="#62468f" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M21,15 C24,13.2 27,13.2 30,14.5 C33,13.2 36,13.2 39,15 L37.2,23 C46,26.5 49,34 46,42.5 C43.5,49.5 39,52.5 38.5,58.5 H21.5 C21,52.5 16.5,49.5 14,42.5 C11,34 14,26.5 22.8,23 Z"
          fill={`url(#${uid}-qh-jun)`}
        />
        {/* 钧窑乳白蓝霞流釉挂痕 */}
        <path d="M18,26 Q28,34 43,25" fill="none" stroke="#d0e8fc" strokeOpacity="0.46" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M17,39 Q29,48 44,37" fill="none" stroke="#c3dcf8" strokeOpacity="0.28" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M23,24 Q24,38 26,50" fill="none" stroke="#d6ecff" strokeOpacity="0.24" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M19,31 C17,37 18,44 21,49" fill="none" stroke="#f7f0ff" strokeOpacity="0.44" strokeWidth="2" strokeLinecap="round" />
        {/* 尊足与花口亮沿 */}
        <path d="M21.5,14.8 Q30,16.8 38.5,14.8" fill="none" stroke="#e4ecf8" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="21.5" y1="53.5" x2="38.5" y2="53.5" stroke="#d2def2" strokeOpacity="0.32" strokeWidth="1" />
      </svg>
    );
  }

  // 水墨黄山专属：奇峰云松王牌（小王淡墨银雾 / 大王朱日金松 / 教皇横带紫雾无日轮）
  if (jokerStyle === 'huangshan') {
    const isPope = jokerKind === 'color';
    const pal =
      jokerKind === 'small'
        ? { ink: '#4f5c63', sun: '#c8cfd6', pine: '#334042' }
        : jokerKind === 'big'
        ? { ink: '#242b2d', sun: '#c94332', pine: '#1f2b22' }
        : { ink: '#2d2e42', sun: '', pine: '#214a40' };
    return (
      <svg
        width={size * 1.16}
        height={size * 1.16}
        viewBox="0 0 64 64"
        className={className}
        aria-label={jokerKind === 'big' ? '大王' : jokerKind === 'small' ? '小王' : '教皇'}
      >
        {isPope ? (
          <>
            <defs>
              <linearGradient id={`${uid}-hs-hb1`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8d65cc" stopOpacity="0" />
                <stop offset="22%" stopColor="#8d65cc" stopOpacity="0.46" />
                <stop offset="50%" stopColor="#a780df" stopOpacity="0.5" />
                <stop offset="78%" stopColor="#8d65cc" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#8d65cc" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`${uid}-hs-hb2`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#b999e8" stopOpacity="0" />
                <stop offset="20%" stopColor="#c9b0f0" stopOpacity="0.56" />
                <stop offset="54%" stopColor="#e4d6fa" stopOpacity="0.62" />
                <stop offset="82%" stopColor="#c0a3ec" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#b999e8" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`${uid}-hs-hb3`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#a681de" stopOpacity="0" />
                <stop offset="24%" stopColor="#b898e8" stopOpacity="0.44" />
                <stop offset="68%" stopColor="#d9c6f6" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#a681de" stopOpacity="0" />
              </linearGradient>
              <filter id={`${uid}-hs-hblur`} x="-15%" y="-60%" width="130%" height="220%">
                <feGaussianBlur stdDeviation="1.35" />
              </filter>
            </defs>
            {/* 峰后平直横带紫雾（无拱形） */}
            <g filter={`url(#${uid}-hs-hblur)`}>
              <rect x="2" y="15.5" width="60" height="5.5" rx="2.75" fill={`url(#${uid}-hs-hb1)`} />
              <rect x="4" y="24.5" width="56" height="4.8" rx="2.4" fill={`url(#${uid}-hs-hb3)`} />
            </g>
          </>
        ) : (
          <circle cx="40" cy="20" r="9" fill={pal.sun} fillOpacity="0.72" />
        )}
        {/* 三座峭拔黄山主峰剪影 */}
        <path d="M9,47 L20,25 L26,34 L33,14 L41,31 L47,23 L55,47 Z" fill={pal.ink} />
        {/* 峰体披麻皴亮面折影 */}
        <path d="M33,14 L31,37 L26,34 Z M20,25 L18,40 L14,39 Z M47,23 L45,39 L41,31 Z" fill="#f3eee2" fillOpacity="0.24" />
        {/* 教皇专属：峰前平铺薄带紫岚（横掠山体，峰尖清晰露出） */}
        {isPope && (
          <g filter={`url(#${uid}-hs-hblur)`}>
            <rect x="4" y="20.5" width="56" height="3.8" rx="1.9" fill={`url(#${uid}-hs-hb2)`} />
            <rect x="2" y="31.5" width="60" height="5" rx="2.5" fill={`url(#${uid}-hs-hb2)`} opacity="0.88" />
          </g>
        )}
        {/* 峰脚留白云海 */}
        <path
          d="M5,47 Q17,39 29,45 Q41,38 53,44 Q57,42 59,46 L59,52 L5,52 Z"
          fill={isPope ? '#f2ecf9' : '#f3eee2'}
          fillOpacity="0.9"
        />
        <path
          d="M9,48 Q22,44 37,47 Q49,44 56,48"
          fill="none"
          stroke={isPope ? '#7b55b8' : pal.ink}
          strokeOpacity={isPope ? 0.28 : 0.25}
          strokeWidth="0.9"
        />
        {/* 左崖小劲松剪影 */}
        <path d="M14,40 Q17,32 22,31" fill="none" stroke={pal.pine} strokeWidth="1.8" strokeLinecap="round" />
        <ellipse cx="22" cy="30.5" rx="5.8" ry="2" fill={pal.pine} />
        <ellipse cx="16" cy="33.8" rx="4.2" ry="1.5" fill={pal.pine} opacity="0.88" />
      </svg>
    );
  }

  // 萌猫茶会专属：① 皇冠绒猫（小王/大王/教皇）
  if (jokerStyle === 'cats') {
    const pal =
      jokerKind === 'small'
        ? { fill: '#a8b4c4', earIn: '#f2c0c8', cheek: '#f2a2ae', crown: '#72869e', gem: '#dce6f0' }
        : jokerKind === 'big'
        ? { fill: '#e99d58', earIn: '#f7c2b8', cheek: '#f28b82', crown: '#d99838', gem: '#fae298' }
        : { fill: '#cbb4e6', earIn: '#f7c2d6', cheek: '#f094b8', crown: '#8b45d8', gem: '#fae096' };
    const isPope = jokerKind === 'color';
    return (
      <svg width={size * 1.18} height={size * 1.18} viewBox="0 0 54 54" className={className} aria-label={jokerKind === 'big' ? '大王' : jokerKind === 'small' ? '小王' : '教皇'}>
        <g transform="translate(0,4)">
          <path d="M9,27 L10.5,11 L20,19.5 Q27,17.2 34,19.5 L43.5,11 L45,27 C48,34 46,43 39.5,46.5 C34,49.2 20,49.2 14.5,46.5 C8,43 6,34 9,27 Z" fill={pal.fill} />
          <path d="M13,24.5 L13.8,15.5 L19.2,20.8 Z M41,24.5 L40.2,15.5 L34.8,20.8 Z" fill={pal.earIn} />
          <ellipse cx="20.2" cy="31.5" rx="3.1" ry="3.4" fill="#2f2420" />
          <circle cx="19.1" cy="30.2" r="1.15" fill="#fff" />
          <circle cx="21.2" cy="32.7" r="0.55" fill="#fff" opacity="0.7" />
          <ellipse cx="33.8" cy="31.5" rx="3.1" ry="3.4" fill="#2f2420" />
          <circle cx="32.7" cy="30.2" r="1.15" fill="#fff" />
          <circle cx="34.8" cy="32.7" r="0.55" fill="#fff" opacity="0.7" />
          <ellipse cx="14.5" cy="36.2" rx="3.5" ry="1.8" fill={pal.cheek} opacity="0.52" />
          <ellipse cx="39.5" cy="36.2" rx="3.5" ry="1.8" fill={pal.cheek} opacity="0.52" />
          <ellipse cx="27" cy="34.8" rx="2.1" ry="1.4" fill="#e07e8c" />
          <path d="M23.8,37.8 Q25.6,40.2 27,37.6 Q28.4,40.2 30.2,37.8" fill="none" stroke="#2f2420" strokeWidth="1.4" strokeLinecap="round" />
          <g stroke="#2f2420" strokeOpacity="0.34" strokeWidth="1.05" strokeLinecap="round">
            <line x1="11.5" y1="33.5" x2="5" y2="32.2" />
            <line x1="11.5" y1="36.5" x2="5.4" y2="37.6" />
            <line x1="42.5" y1="33.5" x2="49" y2="32.2" />
            <line x1="42.5" y1="36.5" x2="48.6" y2="37.6" />
          </g>
        </g>
        <path d="M18.5,21.5 L19.5,11.5 L24,16 L27,8.5 L30,16 L34.5,11.5 L35.5,21.5 Z" fill={pal.crown} stroke="rgba(42,31,26,0.2)" strokeWidth="0.6" />
        <rect x="18" y="20.5" width="18" height="2.8" rx="1.4" fill={pal.gem} />
        <circle cx="27" cy="8" r="1.8" fill={pal.gem} />
        {isPope ? (
          <>
            <circle cx="23.5" cy="18.2" r="1.3" fill="#fff" />
            <circle cx="27" cy="17.5" r="1.6" fill="#0d9488" />
            <circle cx="30.5" cy="18.2" r="1.3" fill="#f472b6" />
          </>
        ) : (
          <circle cx="27" cy="17.6" r="1.4" fill="#fff" opacity="0.82" />
        )}
      </svg>
    );
  }

  // 霁色青莲 / 黄铜皮垫专属三叉小丑帽王牌徽章
  if (jokerStyle === 'porcelain-jester' || jokerStyle === 'vintage-jester') {
    const isP = jokerStyle === 'porcelain-jester';
    const pal =
      jokerKind === 'small'
        ? isP
          ? { l: '#5d7490', m: '#7690ad', r: '#4d6480', b: '#b8cadc', bell: '#dce6f0' }
          : { l: '#5d6269', m: '#6d727a', r: '#494e54', b: '#b0a184', bell: '#d4c6a8' }
        : jokerKind === 'big'
        ? isP
          ? { l: '#b83436', m: '#cc3d3e', r: '#992326', b: '#d9a648', bell: '#f7d982' }
          : { l: '#913028', m: '#a83a32', r: '#73221c', b: '#c49342', bell: '#e6c373' }
        : isP
        ? { l: '#6f38c5', m: '#9333ea', r: '#0d9488', b: '#e6b94c', bell: '#fde68a' }
        : { l: '#693496', m: '#9b2c68', r: '#2d736b', b: '#c99a45', bell: '#edd07b' };
    const isPope = jokerKind === 'color';
    return (
      <svg width={size * 1.1} height={size * 1.1} viewBox="0 0 56 56" className={className} aria-label={jokerKind === 'big' ? '大王' : jokerKind === 'small' ? '小王' : '教皇'}>
        {isPope && (
          <defs>
            <linearGradient id={`${uid}-pm`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isP ? '#7c3aed' : '#693496'} />
              <stop offset="52%" stopColor={isP ? '#db2777' : '#9b2c68'} />
              <stop offset="100%" stopColor={isP ? '#0d9488' : '#2d736b'} />
            </linearGradient>
          </defs>
        )}
        <path d="M21 31 C16 20 8 18 6 24 C11 24 14 28 16 33 Z" fill={pal.l} />
        <path d="M35 31 C40 20 48 18 50 24 C45 24 42 28 40 33 Z" fill={pal.r} />
        <path d="M20 33 C20 18 26 9 35 12 C32 15 34 23 36 33 Z" fill={isPope ? `url(#${uid}-pm)` : pal.m} />
        <path d="M23 30 C23 20 27 14 31 14" fill="none" stroke="#fff" strokeOpacity="0.32" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M14 34 Q19 30 24 34 Q28 30 32 34 Q37 30 42 34 L40 40 Q28 43 16 40 Z" fill={pal.b} />
        <circle cx="6.2" cy="25.2" r="3.4" fill={pal.bell} />
        <circle cx="49.8" cy="25.2" r="3.4" fill={pal.bell} />
        <circle cx="35.6" cy="12.2" r="3.8" fill={pal.bell} />
      </svg>
    );
  }

  // 王牌徽标
  if (jokerKind === 'small') {
    // 小王：与大王同款的皇冠造型，改为冷灰银配色
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" className={className} aria-label="小王">
        <path
          fill="#5c6878"
          d="M4 20L6 9l5.2 4.5L14 6l2.8 7.5L22 9l2 11H4z"
        />
        <rect x="4" y="21.5" width="20" height="2.4" rx="1.2" fill="#9aa6b8" />
        <circle cx="14" cy="5" r="1.8" fill="#9aa6b8" />
      </svg>
    );
  }

  if (jokerKind === 'big') {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" className={className} aria-label="大王">
        <path
          fill="#b92d35"
          d="M4 20L6 9l5.2 4.5L14 6l2.8 7.5L22 9l2 11H4z"
        />
        <rect x="4" y="21.5" width="20" height="2.4" rx="1.2" fill="#d8a24a" />
        <circle cx="14" cy="5" r="1.8" fill="#d8a24a" />
      </svg>
    );
  }

  // 教皇（幻彩菱形星辉）
  const gid = `${uid}-joker`;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" className={className} aria-label="教皇">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7b5cf0" />
          <stop offset="50%" stopColor="#d64f9a" />
          <stop offset="100%" stopColor="#26b89a" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gid})`}
        d="M14 2l3.4 8.6L26 14l-8.6 3.4L14 26l-3.4-8.6L2 14l8.6-3.4L14 2z"
      />
      <circle cx="14" cy="14" r="2.8" fill="#fffaf0" opacity="0.9" />
    </svg>
  );
};
