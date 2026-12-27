import React from 'react';
import { JokerKind, SuitId } from '../engine/types';

interface SuitGlyphProps {
  suit: SuitId;
  jokerKind?: JokerKind;
  size?: number;
  className?: string;
}

/**
 * 定制矢量花色组件：
 * - 经典四花色（黑桃/红桃/梅花/方块）锐利极简 SVG
 * - 第 5 花色 treble：外黑内红高音谱号
 * - 王牌徽章：小王（冷银皇冠）、大王（绯金皇冠）、教皇（幻彩棱镜）
 */
export const SuitGlyph: React.FC<SuitGlyphProps> = ({ suit, jokerKind, size = 18, className }) => {
  const uid = React.useId();

  if (suit === 'spade') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="黑桃">
        <path
          fill="#1b1e23"
          d="M12 2.4C9.1 6.5 3.6 9.8 3.6 14.3c0 2.7 2.1 4.6 4.5 4.6 1.6 0 2.8-.7 3.5-1.8-.3 1.7-1.1 3.3-2.5 4.2h5.8c-1.4-.9-2.2-2.5-2.5-4.2.7 1.1 1.9 1.8 3.5 1.8 2.4 0 4.5-1.9 4.5-4.6 0-4.5-5.5-7.8-8.4-11.9z"
        />
      </svg>
    );
  }

  if (suit === 'heart') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="红桃">
        <path
          fill="#b92d35"
          d="M12 20.8s-7.9-4.9-8.8-10.3C2.6 6.8 5.1 4 8.2 4c1.8 0 3.1.9 3.8 2.1C12.7 4.9 14 4 15.8 4c3.1 0 5.6 2.8 5 6.5-.9 5.4-8.8 10.3-8.8 10.3z"
        />
      </svg>
    );
  }

  if (suit === 'club') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="梅花">
        <path
          fill="#1b1e23"
          d="M12 3a3.7 3.7 0 0 0-3.3 5.4A3.7 3.7 0 0 0 3.2 12c0 2.1 1.7 3.8 3.8 3.8 1.5 0 2.8-.9 3.4-2.2-.2 2.4-.9 5-2.2 6.8h7.6c-1.3-1.8-2-4.4-2.2-6.8.6 1.3 1.9 2.2 3.4 2.2 2.1 0 3.8-1.7 3.8-3.8a3.7 3.7 0 0 0-5.5-3.6A3.7 3.7 0 0 0 12 3z"
        />
      </svg>
    );
  }

  if (suit === 'diamond') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="方块">
        <path fill="#b92d35" d="M12 2.5L20 12l-8 9.5L4 12 12 2.5z" />
      </svg>
    );
  }

  if (suit === 'treble') {
    // 第 5 花色：皇家蓝五角星（与黑桃/梅花的墨黑、红桃/方块的绯红形成三色清晰辨识）
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="蓝星">
        <path
          fill="#1d5bbf"
          d="M12 2.1l2.92 6.08 6.69.92-4.88 4.68 1.2 6.63L12 17.2l-5.93 3.21 1.2-6.63-4.88-4.68 6.69-.92L12 2.1z"
        />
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
