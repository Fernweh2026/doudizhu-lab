import React from 'react';
import { Card } from '../engine/types';
import { SuitGlyph } from './SuitGlyph';

interface PlayingCardProps {
  card: Card;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  dimmed?: boolean;
  /** 拖动区间预览叠加状态 */
  dragPreview?: 'none' | 'active' | 'cancel';
  className?: string;
  style?: React.CSSProperties;
}

const SIZE_MAP = {
  xs: { w: 36, h: 52, rankFs: 12, glyphSm: 10, glyphLg: 18 },
  sm: { w: 52, h: 74, rankFs: 15, glyphSm: 12, glyphLg: 24 },
  md: { w: 72, h: 102, rankFs: 19, glyphSm: 14, glyphLg: 34 },
  lg: { w: 90, h: 128, rankFs: 23, glyphSm: 17, glyphLg: 42 },
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  size = 'md',
  selected = false,
  dimmed = false,
  dragPreview = 'none',
  className = '',
  style,
}) => {
  const s = SIZE_MAP[size];
  const color =
    card.suit === 'heart' || card.suit === 'diamond'
      ? '#b92d35'
      : card.suit === 'treble'
      ? '#16181c'
      : card.isJoker
      ? card.jokerKind === 'big'
        ? '#b92d35'
        : card.jokerKind === 'color'
        ? '#7342cc'
        : '#3c4a5d'
      : '#1b1e23';

  const variantClass = card.isJoker
    ? card.jokerKind === 'small'
      ? 'joker-small'
      : card.jokerKind === 'big'
      ? 'joker-big'
      : 'joker-color'
    : card.isExtraFace
    ? 'extra-face'
    : '';

  return (
    <div
      className={`pcard ${variantClass} ${selected ? 'selected' : ''} ${className}`}
      style={{
        width: s.w,
        height: s.h,
        filter: dimmed ? 'brightness(0.72) saturate(0.7)' : undefined,
        ...style,
      }}
    >
      {/* 左上角标 */}
      <div
        style={{
          position: 'absolute',
          top: size === 'xs' ? 4 : 6,
          left: size === 'xs' ? 4 : 6,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          color,
        }}
      >
        {card.isJoker ? (
          <span
            style={{
              fontSize: size === 'xs' ? 8 : size === 'sm' ? 9 : 11,
              fontWeight: 800,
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
                fontSize: card.label.length > 1 ? Math.max(10, s.rankFs - 2) : s.rankFs,
                fontWeight: 700,
                fontFamily: card.label.length > 1 ? 'var(--font-sans)' : 'Georgia, serif',
                letterSpacing: card.label.length > 1 ? '-0.05em' : '0',
                color: card.suit === 'treble' ? '#1d5bbf' : color,
              }}
            >
              {card.label}
            </span>
            <div style={{ marginTop: size === 'xs' ? 1 : 2 }}>
              <SuitGlyph suit={card.suit} size={s.glyphSm} />
            </div>
          </>
        )}
      </div>

      {/* 中央主符号 */}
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
        <SuitGlyph suit={card.suit} jokerKind={card.jokerKind} size={s.glyphLg} />
      </div>

      {/* 蓝星花色底部纤细点缀 */}
      {card.suit === 'treble' && size !== 'xs' && (
        <div
          style={{
            position: 'absolute',
            bottom: 5,
            right: 6,
            width: size === 'lg' ? 14 : 10,
            height: 2,
            borderRadius: 99,
            background: '#1d5bbf',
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
            transition: 'background 0.08s ease, box-shadow 0.08s ease',
          }}
        />
      )}
    </div>
  );
};

export const CardBack: React.FC<{ width?: number; height?: number; className?: string; style?: React.CSSProperties }> = ({
  width = 52,
  height = 74,
  className = '',
  style,
}) => <div className={`pcard-back ${className}`} style={{ width, height, ...style }} />;
