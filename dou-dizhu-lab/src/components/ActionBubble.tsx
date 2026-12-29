import React from 'react';
import { BubbleSkinId } from '../types/appearance';

interface ActionBubbleProps {
  skinId: BubbleSkinId;
  text: string;
  isLandlord: boolean;
  isNegative: boolean;
  isBidBubble?: boolean;
  compact?: boolean;
  /** 仅用于设置页预览卡片中的小尺寸渲染 */
  preview?: boolean;
  /** 尾标朝向：'left' 表示头像在左侧（如上家/自己），'right' 表示头像在右侧（如下家） */
  side?: 'left' | 'right';
}

/**
 * 统一动作气泡渲染组件（覆盖 6 款风格：默认双态 + 宣纸题签 + 青瓷云朵 + 切角铭牌 + 朱漆令旗 + 漫画爆裂）
 */
export const ActionBubble: React.FC<ActionBubbleProps> = ({
  skinId,
  text,
  isLandlord,
  isNegative,
  isBidBubble = false,
  compact = false,
  preview = false,
  side = 'left',
}) => {
  const fontSize = preview
    ? isBidBubble ? 13 : 12.5
    : isBidBubble
    ? compact ? 20 : 28
    : compact ? 16 : 21;

  const padY = preview
    ? 4
    : isBidBubble
    ? compact ? 8 : 12
    : compact ? 5 : 9;

  const padX = preview
    ? 12
    : isBidBubble
    ? compact ? 20 : 30
    : compact ? 15 : 22;

  const baseText: React.CSSProperties = {
    fontSize,
    fontWeight: 800,
    lineHeight: 1.15,
    letterSpacing: isBidBubble ? '0.06em' : '0.04em',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: preview ? 4 : 6,
  };

  // ① 宣纸题签（水墨古风：浅米宣纸 / 洒金蜡笺 + 朱砂印点 + 楷宋字韵）
  if (skinId === 'ink-slip') {
    const bg = isLandlord
      ? isNegative
        ? 'rgba(134, 102, 52, 0.72)'
        : 'linear-gradient(135deg, #f3e2b0 0%, #dab96c 100%)'
      : isNegative
      ? 'rgba(229, 224, 212, 0.86)'
      : 'linear-gradient(135deg, #f7f1e3 0%, #e9e0cc 100%)';
    const color = isLandlord
      ? isNegative ? '#f7e7ba' : '#2a1808'
      : isNegative ? '#394042' : '#1f2526';
    const borderCol = isLandlord
      ? isNegative ? 'rgba(226, 174, 106, 0.72)' : '#a8322d'
      : isNegative ? 'rgba(72, 82, 86, 0.42)' : 'rgba(50, 58, 60, 0.72)';
    const innerLine = isLandlord && !isNegative ? 'rgba(168, 50, 45, 0.36)' : 'rgba(40, 46, 48, 0.16)';

    return (
      <div
        style={{
          ...baseText,
          position: 'relative',
          padding: `${padY}px ${padX}px`,
          borderRadius: preview ? 3 : 4,
          background: bg,
          color,
          border: `1.5px solid ${borderCol}`,
          boxShadow: `inset 0 0 0 ${preview ? 1.5 : 2.5}px ${isLandlord && !isNegative ? 'rgba(255,248,225,0.45)' : 'rgba(255,255,255,0.28)'}, inset 0 0 0 ${preview ? 2.5 : 3.5}px ${innerLine}, 0 6px 16px rgba(0,0,0,0.34)`,
          fontFamily: '"STKaiti", "KaiTi", "Songti SC", "Noto Serif SC", Georgia, serif',
          letterSpacing: '0.1em',
          backdropFilter: isNegative ? 'blur(6px)' : undefined,
        }}
      >
        {!isNegative && (
          <span
            aria-hidden="true"
            style={{
              width: preview ? 6 : compact ? 7 : 9,
              height: preview ? 6 : compact ? 7 : 9,
              borderRadius: 1.5,
              background: isLandlord ? '#b3322c' : '#3a4648',
              opacity: isLandlord ? 0.92 : 0.75,
              flexShrink: 0,
            }}
          />
        )}
        <span>{text}</span>
      </div>
    );
  }

  // ② 青瓷云朵（软萌圆润：冰透海蓝白瓷 / 奶油香槟金 + 柔和对话尾尖）
  if (skinId === 'celadon-cloud') {
    const bg = isLandlord
      ? isNegative
        ? 'rgba(248, 232, 192, 0.78)'
        : 'linear-gradient(180deg, #fff5d6 0%, #f5cf78 100%)'
      : isNegative
      ? 'rgba(225, 240, 252, 0.86)'
      : 'linear-gradient(180deg, #f6fcff 0%, #d4ebfc 100%)';
    const color = isLandlord
      ? isNegative ? '#6b4914' : '#4a2c06'
      : isNegative ? '#3b5878' : '#1b477d';
    const borderCol = isLandlord
      ? isNegative ? 'rgba(242, 200, 118, 0.75)' : '#fff8e2'
      : isNegative ? 'rgba(255, 255, 255, 0.7)' : '#ffffff';
    const tailFill = isLandlord
      ? isNegative ? 'rgba(248, 232, 192, 0.78)' : '#f5cf78'
      : isNegative ? 'rgba(225, 240, 252, 0.86)' : '#d4ebfc';

    return (
      <div
        style={{
          ...baseText,
          position: 'relative',
          padding: `${padY}px ${padX + (preview ? 1 : 2)}px`,
          borderRadius: preview ? 16 : 26,
          background: bg,
          color,
          border: `${preview ? 1.5 : 2}px solid ${borderCol}`,
          boxShadow: isLandlord && !isNegative
            ? '0 8px 20px rgba(0,0,0,0.3), 0 0 14px rgba(255, 212, 108, 0.34), inset 0 2px 3px rgba(255,255,255,0.72)'
            : '0 6px 16px rgba(0,0,0,0.28), inset 0 2px 3px rgba(255,255,255,0.68)',
          fontFamily: '"Hiragino Maru Gothic ProN", "YouYuan", "PingFang SC", var(--font-sans)',
        }}
      >
        {/* 对话小圆尾 */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: preview ? -5 : -7,
            [side === 'right' ? 'right' : 'left']: preview ? 10 : 18,
            width: preview ? 9 : 13,
            height: preview ? 9 : 13,
            borderRadius: '50%',
            background: tailFill,
            border: `1.5px solid ${borderCol}`,
          }}
        />
        <span>{text}</span>
      </div>
    );
  }

  // ③ 切角铭牌（轻奢金属 / 棋牌竞技：硬朗八角斜切 + 双层嵌套金属边）
  if (skinId === 'chamfer-hud') {
    const cut = preview ? 7 : isBidBubble ? 12 : 9;
    const clip = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
    const rimBg = isLandlord
      ? 'linear-gradient(135deg, #fff0b8 0%, #e0ac48 50%, #8f6015 100%)'
      : isNegative
      ? 'linear-gradient(135deg, #a8bdd4 0%, #55667a 100%)'
      : 'linear-gradient(135deg, #f3f7fc 0%, #99afc9 100%)';
    const fillBg = isLandlord
      ? isBidBubble && !isNegative
        ? 'linear-gradient(135deg, #f3d37e 0%, #c89132 100%)'
        : 'linear-gradient(135deg, rgba(32, 24, 12, 0.94) 0%, rgba(16, 12, 7, 0.96) 100%)'
      : isNegative
      ? 'linear-gradient(135deg, rgba(20, 26, 36, 0.9) 0%, rgba(12, 16, 22, 0.92) 100%)'
      : 'linear-gradient(135deg, #eef3fa 0%, #c9d6e6 100%)';
    const color = isLandlord
      ? isBidBubble && !isNegative ? '#1c1204' : '#ffe394'
      : isNegative ? '#d5e0ec' : '#121b27';

    return (
      <div
        style={{
          display: 'inline-flex',
          padding: preview ? 1.5 : 2,
          clipPath: clip,
          background: rimBg,
          filter: isLandlord && !isNegative
            ? 'drop-shadow(0 6px 12px rgba(0,0,0,0.45)) drop-shadow(0 0 8px rgba(242,196,88,0.28))'
            : 'drop-shadow(0 5px 10px rgba(0,0,0,0.4))',
        }}
      >
        <div
          style={{
            ...baseText,
            padding: `${padY}px ${padX + (preview ? 1 : 2)}px`,
            clipPath: clip,
            background: fillBg,
            color,
            letterSpacing: '0.08em',
          }}
        >
          {text}
        </div>
      </div>
    );
  }

  // ④ 朱漆令旗（节庆戏台：两侧菱尖六边令牌 + 烫金双边）
  if (skinId === 'lacquer-banner') {
    const tip = preview ? 9 : isBidBubble ? 16 : 12;
    const clip = `polygon(${tip}px 0, calc(100% - ${tip}px) 0, 100% 50%, calc(100% - ${tip}px) 100%, ${tip}px 100%, 0 50%)`;
    const rimBg = isLandlord
      ? 'linear-gradient(135deg, #fff0ba 0%, #f0c665 55%, #b37a1e 100%)'
      : 'linear-gradient(135deg, #ebd295 0%, #a88240 100%)';
    const fillBg = isLandlord
      ? isNegative
        ? 'linear-gradient(180deg, rgba(102, 30, 28, 0.9) 0%, rgba(64, 16, 16, 0.92) 100%)'
        : 'linear-gradient(180deg, #c9382f 0%, #8e1c1a 100%)'
      : isNegative
      ? 'linear-gradient(180deg, rgba(28, 38, 52, 0.92) 0%, rgba(18, 25, 36, 0.94) 100%)'
      : 'linear-gradient(180deg, #1f544b 0%, #123630 100%)';
    const color = isLandlord ? '#ffebb0' : isNegative ? '#e3dccb' : '#fff0c6';

    return (
      <div
        style={{
          display: 'inline-flex',
          padding: preview ? 1.5 : 2,
          clipPath: clip,
          background: rimBg,
          filter: isLandlord && !isNegative
            ? 'drop-shadow(0 6px 12px rgba(0,0,0,0.44)) drop-shadow(0 0 10px rgba(226, 86, 56, 0.34))'
            : 'drop-shadow(0 5px 10px rgba(0,0,0,0.38))',
        }}
      >
        <div
          style={{
            ...baseText,
            padding: `${padY}px ${padX + tip * 0.48}px`,
            clipPath: clip,
            background: fillBg,
            color,
            letterSpacing: '0.09em',
          }}
        >
          <span style={{ fontSize: preview ? 7 : 9, opacity: 0.78, color: '#f3d280' }}>◆</span>
          <span>{text}</span>
          <span style={{ fontSize: preview ? 7 : 9, opacity: 0.78, color: '#f3d280' }}>◆</span>
        </div>
      </div>
    );
  }

  // ⑤ 漫画爆裂（轻动感：不出 = 漫画网点小气泡+尖尾+汗滴，叫/抢地主 = 倾斜爆发框+硬边墨影）
  if (skinId === 'comic-burst') {
    const isBurst = !isNegative;
    const ink = isLandlord ? '#381909' : '#202632';

    if (!isBurst) {
      const fill = isLandlord ? '#f5e4bf' : '#edf2f7';
      const dotColor = isLandlord ? 'rgba(168, 108, 42, 0.22)' : 'rgba(66, 92, 128, 0.16)';
      const tailOffset = preview ? 10 : 18;
      return (
        <div
          style={{
            ...baseText,
            position: 'relative',
            padding: `${padY + (preview ? 0 : 1)}px ${padX + (preview ? 2 : 4)}px`,
            borderRadius: preview ? '14px 12px 15px 11px' : '22px 19px 23px 17px',
            backgroundColor: fill,
            backgroundImage: `radial-gradient(${dotColor} 1.15px, transparent 1.15px)`,
            backgroundSize: preview ? '5px 5px' : '6px 6px',
            backgroundPosition: 'right bottom',
            color: ink,
            border: `${preview ? 1.8 : 2.2}px solid ${ink}`,
            transform: 'rotate(-1.2deg)',
            boxShadow: `${preview ? 2 : 3}px ${preview ? 2.5 : 3.5}px 0 rgba(16, 22, 32, 0.52)`,
          }}
        >
          {/* 漫画小尖尾（朝向玩家头像方向） */}
          <svg
            aria-hidden="true"
            viewBox="0 0 14 10"
            style={{
              position: 'absolute',
              top: preview ? -7 : -8.5,
              [side === 'right' ? 'right' : 'left']: tailOffset,
              width: preview ? 11 : 14,
              height: preview ? 8 : 10,
              transform: side === 'right' ? 'scaleX(-1)' : undefined,
              pointerEvents: 'none',
            }}
          >
            <path d="M 1 9.5 Q 2.5 2 0.5 0.5 Q 6.5 2.5 12.5 9.5 Z" fill={fill} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            <rect x="2" y="8" width="9.8" height="2.4" fill={fill} />
          </svg>
          {/* 漫画汗滴点缀（轻喜剧感） */}
          <svg
            aria-hidden="true"
            viewBox="0 0 12 16"
            style={{
              position: 'absolute',
              top: preview ? -5 : -7,
              [side === 'right' ? 'left' : 'right']: preview ? -3 : -4,
              width: preview ? 8 : 11,
              height: preview ? 11 : 14,
              transform: `rotate(${side === 'right' ? '-16deg' : '16deg'})`,
              pointerEvents: 'none',
            }}
          >
            <path
              d="M 6 1 C 6 1 11 7.6 11 10.6 A 5 5 0 0 1 1 10.6 C 1 7.6 6 1 6 1 Z"
              fill={isLandlord ? '#ffd485' : '#96d0f7'}
              stroke={ink}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <circle cx="4.6" cy="9.6" r="1.2" fill="#ffffff" opacity="0.88" />
          </svg>
          <span>{text}</span>
        </div>
      );
    }

    const bg = isLandlord
      ? 'linear-gradient(135deg, #ffe05d 0%, #ff9d2e 100%)'
      : 'linear-gradient(135deg, #fff9d6 0%, #ffe694 100%)';
    const shadowCol = isLandlord ? '#381608' : '#141922';

    return (
      <div
        style={{
          ...baseText,
          position: 'relative',
          padding: `${padY + (preview ? 0 : 2)}px ${padX + (preview ? 0 : 4)}px`,
          borderRadius: preview ? 8 : 12,
          background: bg,
          color: ink,
          border: `${preview ? 2 : 2.5}px solid ${ink}`,
          transform: 'rotate(-3deg)',
          boxShadow: `${preview ? 2.5 : 4}px ${preview ? 2.5 : 4}px 0 ${shadowCol}`,
          fontStyle: 'italic',
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 120 48"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: preview ? -4 : -7,
            width: preview ? 'calc(100% + 8px)' : 'calc(100% + 14px)',
            height: preview ? 'calc(100% + 8px)' : 'calc(100% + 14px)',
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          <polygon
            points="4,8 16,12 24,2 38,10 58,0 74,10 92,2 102,12 118,6 112,24 120,40 100,38 92,48 72,38 56,48 40,38 22,46 14,36 0,40 8,24"
            fill={isLandlord ? '#ff7d26' : '#ffd84d'}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>
        <span>{text}</span>
      </div>
    );
  }

  // ⑥ 默认双态（classic）
  return (
    <div
      style={{
        ...baseText,
        padding: `${padY}px ${padX}px`,
        borderRadius: 999,
        background: isLandlord
          ? isNegative
            ? 'rgba(120, 82, 16, 0.72)'
            : 'linear-gradient(135deg, #f4d37e 0%, #c89132 100%)'
          : isNegative
          ? 'rgba(20, 26, 32, 0.78)'
          : 'rgba(244, 232, 198, 0.96)',
        color: isLandlord
          ? isNegative ? '#ffe7a0' : '#241704'
          : isNegative ? 'var(--text-main)' : '#3a2b0d',
        border: `${isBidBubble || isLandlord ? (preview ? '1.5px' : '2px') : '1.5px'} solid ${
          isLandlord
            ? isNegative ? 'rgba(255, 214, 112, 0.78)' : '#ffe9a8'
            : isNegative ? 'rgba(255,255,255,0.34)' : 'rgba(216,183,116,0.96)'
        }`,
        boxShadow: isLandlord
          ? '0 8px 20px rgba(0,0,0,0.36), 0 0 14px rgba(255, 204, 84, 0.3)'
          : '0 6px 16px rgba(0,0,0,0.32)',
        backdropFilter: 'blur(8px)',
      }}
    >
      {text}
    </div>
  );
};
