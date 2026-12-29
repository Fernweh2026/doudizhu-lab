import React, { useId } from 'react';
import { AvatarFrameId } from '../types/appearance';

interface AvatarFrameOverlayProps {
  frameId: AvatarFrameId;
  /** 选中或轮到行动时轻微提亮 */
  highlighted?: boolean;
}

/**
 * 头像框装饰层（取材自项目自带三套主力卡面美术：白地青花瓷 / 萌猫茶会 / AI物语）
 * 坐标系 viewBox="-16 -16 132 132"，搭配 top/left: -16%, width/height: 132% 精确对齐 0..100 至头像边缘。
 * 当 frameId === 'none' 时不渲染任何外框装饰。
 */
export const AvatarFrameOverlay: React.FC<AvatarFrameOverlayProps> = ({ frameId, highlighted = false }) => {
  const uid = useId().replace(/:/g, '');

  if (frameId === 'none') return null;

  const style: React.CSSProperties = {
    position: 'absolute',
    top: '-16%',
    left: '-16%',
    width: '132%',
    height: '132%',
    pointerEvents: 'none',
    zIndex: 3,
    overflow: 'visible',
    filter: highlighted ? 'brightness(1.08) drop-shadow(0 0 6px rgba(255,214,120,0.28))' : undefined,
    transition: 'filter 0.2s ease',
  };

  // ① 萌猫茶会（id 沿用 gold-rim 兼容存档）
  // 呼应 renderCatsCardBack：奶油米白 #fcf5e6 + 柔和茶绿 #6e835c + 淡粉肉垫/猫耳 #f2bec4
  if (frameId === 'gold-rim') {
    const cCream = `${uid}-cc`;
    const cRim = `${uid}-cr`;
    return (
      <svg viewBox="-16 -16 132 132" style={style} aria-hidden="true">
        <defs>
          <linearGradient id={cCream} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fffaf0" />
            <stop offset="100%" stopColor="#f0e4cd" />
          </linearGradient>
          <linearGradient id={cRim} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a7bd93" />
            <stop offset="55%" stopColor="#70875f" />
            <stop offset="100%" stopColor="#586c49" />
          </linearGradient>
        </defs>

        {/* 双猫耳（轻盈立在顶角，与奶油外框融成一体） */}
        <g>
          {/* 左耳 */}
          <path
            d="M 10.5 7.5 C 8.5 -4.5 11.5 -13.2 16.2 -13.2 C 21.8 -13.2 29 -5 33.8 1.2 Z"
            fill={`url(#${cCream})`}
            stroke="#596c49"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M 14.5 2.4 C 13.8 -4.4 15.2 -9 17.5 -9.2 C 20.4 -9.2 24.4 -4.5 27.6 0.2 Z"
            fill="#f2b8c0"
            opacity="0.92"
          />
          {/* 右耳 */}
          <path
            d="M 89.5 7.5 C 91.5 -4.5 88.5 -13.2 83.8 -13.2 C 78.2 -13.2 71 -5 66.2 1.2 Z"
            fill={`url(#${cCream})`}
            stroke="#596c49"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M 85.5 2.4 C 86.2 -4.4 84.8 -9 82.5 -9.2 C 79.6 -9.2 75.6 -4.5 72.4 0.2 Z"
            fill="#f2b8c0"
            opacity="0.92"
          />
        </g>

        {/* 茶绿外细框 + 奶油主圈 + 细腻虚线缝边 */}
        <rect x="-1.8" y="-1.8" width="103.6" height="103.6" rx="25" fill="none" stroke={`url(#${cRim})`} strokeWidth="5.2" />
        <rect x="-1.6" y="-1.6" width="103.2" height="103.2" rx="24.8" fill="none" stroke={`url(#${cCream})`} strokeWidth="2.6" />
        <rect x="2.2" y="2.2" width="95.6" height="95.6" rx="21.2" fill="none" stroke="#fcf5e6" strokeWidth="1" strokeDasharray="3.5 3" opacity="0.72" />

        {/* 左右两侧极简小胡须（淡淡奶油色，灵动不遮脸） */}
        <g stroke="#fff8ec" strokeWidth="1.6" strokeLinecap="round" opacity="0.88">
          <line x1="-8.2" y1="45" x2="-3.4" y2="46.2" />
          <line x1="-9" y1="51.5" x2="-3.6" y2="51.2" />
          <line x1="108.2" y1="45" x2="103.4" y2="46.2" />
          <line x1="109" y1="51.5" x2="103.6" y2="51.2" />
        </g>

        {/* 顶中小粉色蝴蝶结/花饰 */}
        <g transform="translate(50,-2.6)">
          <path d="M 0 0 C -4 -4 -8.2 -4 -8.4 0 C -8.2 4 -4 3.6 0 0 Z" fill="#f2b8c0" stroke="#6f534c" strokeWidth="0.9" />
          <path d="M 0 0 C 4 -4 8.2 -4 8.4 0 C 8.2 4 4 3.6 0 0 Z" fill="#f2b8c0" stroke="#6f534c" strokeWidth="0.9" />
          <circle cx="0" cy="0" r="2.2" fill="#fff6ea" stroke="#6f534c" strokeWidth="0.85" />
        </g>

        {/* 下右软萌小肉垫印（克制小巧，错开底部角标） */}
        <g transform="translate(97.5,24) rotate(16) scale(0.56)" opacity="0.94">
          <circle cx="0" cy="2" r="5" fill="#f2b8c0" stroke="#fff7eb" strokeWidth="1.5" />
          <circle cx="-5.5" cy="-4" r="2.3" fill="#f2b8c0" stroke="#fff7eb" strokeWidth="1.1" />
          <circle cx="0" cy="-6.2" r="2.3" fill="#f2b8c0" stroke="#fff7eb" strokeWidth="1.1" />
          <circle cx="5.5" cy="-4" r="2.3" fill="#f2b8c0" stroke="#fff7eb" strokeWidth="1.1" />
        </g>
      </svg>
    );
  }

  // ② 星海鲸汐（id 沿用 jade-rim 兼容存档）
  // 呼应 AI物语（deepseek-back / gemini-pope / SuitGlyph 星海芒）：晴空蓝 #86ccf9 → 暮星紫 #b8a8fa + 星海芒 + 柔光浮泡
  if (frameId === 'jade-rim') {
    const aRing = `${uid}-ar`;
    const aSoft = `${uid}-as`;
    const aBubble = `${uid}-ab`;
    return (
      <svg viewBox="-16 -16 132 132" style={style} aria-hidden="true">
        <defs>
          <linearGradient id={aRing} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9ce0ff" />
            <stop offset="38%" stopColor="#69aaf7" />
            <stop offset="72%" stopColor="#a79df9" />
            <stop offset="100%" stopColor="#e7b6ee" />
          </linearGradient>
          <linearGradient id={aSoft} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#eefaff" />
            <stop offset="100%" stopColor="#f3ecff" />
          </linearGradient>
          <radialGradient id={aBubble} cx="32%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#bde8ff" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#8ec2fa" stopOpacity="0.34" />
          </radialGradient>
        </defs>

        {/* 外层柔光白蓝星晕 */}
        <rect x="-3.4" y="-3.4" width="106.8" height="106.8" rx="26.5" fill="none" stroke={`url(#${aRing})`} strokeWidth="5.4" opacity="0.28" />
        {/* 晴蓝渐变主圆角环 */}
        <rect x="-1.6" y="-1.6" width="103.2" height="103.2" rx="24.8" fill="none" stroke={`url(#${aRing})`} strokeWidth="3.4" />
        {/* 珍珠白内细边 */}
        <rect x="1.8" y="1.8" width="96.4" height="96.4" rx="21.6" fill="none" stroke={`url(#${aSoft})`} strokeWidth="1.25" opacity="0.88" />

        {/* 柔和弧形反光高光 */}
        <path
          d="M 8 24 C 8 10 14 4 28 4"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.72"
          transform="translate(-5.6,-5.6)"
        />

        {/* 右上星海芒双星（复刻 SuitGlyph.tsx 星海芒 4 角星形） */}
        <g transform="translate(94,4)">
          <path d="M 0 -10.5 L 2.5 -2.5 L 10.5 0 L 2.5 2.5 L 0 10.5 L -2.5 2.5 L -10.5 0 L -2.5 -2.5 Z" fill={`url(#${aSoft})`} stroke="#587be0" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="2" fill="#89a8ff" />
        </g>
        <g transform="translate(82,-5) scale(0.48)">
          <path d="M 0 -10 L 2.5 -2.5 L 10 0 L 2.5 2.5 L 0 10 L -2.5 2.5 L -10 0 L -2.5 -2.5 Z" fill="#fff2ff" stroke="#9982f0" strokeWidth="1.4" strokeLinejoin="round" />
        </g>

        {/* 左上与右上小浮泡群 */}
        <circle cx="4" cy="9.5" r="5.2" fill={`url(#${aBubble})`} stroke="#ffffff" strokeWidth="0.95" />
        <circle cx="2.5" cy="7.8" r="1.4" fill="#ffffff" opacity="0.92" />
        <circle cx="-3.5" cy="18.5" r="2.8" fill={`url(#${aBubble})`} stroke="#ffffff" strokeWidth="0.75" />
        <circle cx="101.5" cy="24" r="3.4" fill={`url(#${aBubble})`} stroke="#ffffff" strokeWidth="0.85" />
        <circle cx="100.3" cy="22.8" r="0.9" fill="#ffffff" opacity="0.9" />

        {/* 左上浅海鲸尾小剪影（呼应 AI物语 whale-hood 与 SuitGlyph 鲸尾） */}
        <g transform="translate(15,-6.2) rotate(-18) scale(0.76)">
          <path
            d="M 0 10.5 C 0.3 7.5 1 4.6 3 3.2 C 5.6 1.5 10.2 0.2 12.6 -4.6 C 8.6 -5.4 3.6 -3.8 0 1 C -3.6 -3.8 -8.6 -5.4 -12.6 -4.6 C -10.2 0.2 -5.6 1.5 -3 3.2 C -1 4.6 -0.3 7.5 0 10.5 Z"
            fill="#4f7fc7"
            stroke="#e8f6ff"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>

        {/* 下左软萌小星点 */}
        <g transform="translate(4,86) scale(0.45)">
          <path d="M 0 -10 L 2.5 -2.5 L 10 0 L 2.5 2.5 L 0 10 L -2.5 2.5 L -10 0 L -2.5 -2.5 Z" fill="#dff4ff" stroke="#6aa0ee" strokeWidth="1.4" />
        </g>
      </svg>
    );
  }

  // ③ 青花素瓷（default）
  // 呼应 renderQinghuaCardBack：瓷白釉底 #f7faff + 霁青钴蓝 #1d4ea6 + 经典直角折边回纹与小花苞点缀
  return (
    <svg viewBox="-16 -16 132 132" style={style} aria-hidden="true">
      {/* 素白瓷釉外托（清爽透亮，在深色桌面和金色皇冠上都格外雅致） */}
      <rect x="-2.4" y="-2.4" width="104.8" height="104.8" rx="22" fill="none" stroke="#f5f8ff" strokeWidth="5.2" opacity="0.96" />
      {/* 钴蓝外主线 */}
      <rect x="-4.4" y="-4.4" width="108.8" height="108.8" rx="23.6" fill="none" stroke="#1b4ca3" strokeWidth="1.8" />
      {/* 钴蓝内细线 */}
      <rect x="0.6" y="0.6" width="98.8" height="98.8" rx="19.6" fill="none" stroke="#285cb8" strokeWidth="1.05" opacity="0.78" />

      {/* 四角复刻青花瓷卡背的直角回纹折角 */}
      {[
        'translate(0,0)',
        'translate(100,0) scale(-1,1)',
        'translate(0,100) scale(1,-1)',
        'translate(100,100) scale(-1,-1)',
      ].map((tf, i) => (
        <g key={i} transform={tf} fill="none" stroke="#18479c" strokeLinecap="round" strokeLinejoin="round">
          <path d="M -6.8 18 V 5 C -6.8 -1.5 -1.5 -6.8 5 -6.8 H 18" strokeWidth="2.1" />
          <path d="M -2.2 14 V 6.2 C -2.2 1.6 1.6 -2.2 6.2 -2.2 H 14" strokeWidth="1.15" opacity="0.88" />
          <circle cx="-2.4" cy="-2.4" r="1.8" fill="#18479c" stroke="#f5f8ff" strokeWidth="0.9" />
        </g>
      ))}

      {/* 上右 & 下左 对称青花小牡丹五瓣点（呼应青花罐肚花纹） */}
      {['translate(93,8)', 'translate(7,92)'].map((tf, i) => (
        <g key={i} transform={tf}>
          <circle cx="0" cy="-3.4" r="2.2" fill="#275db8" stroke="#f7faff" strokeWidth="0.8" />
          <circle cx="3.3" cy="-1.1" r="2.2" fill="#275db8" stroke="#f7faff" strokeWidth="0.8" />
          <circle cx="2.1" cy="2.8" r="2.2" fill="#275db8" stroke="#f7faff" strokeWidth="0.8" />
          <circle cx="-2.1" cy="2.8" r="2.2" fill="#275db8" stroke="#f7faff" strokeWidth="0.8" />
          <circle cx="-3.3" cy="-1.1" r="2.2" fill="#275db8" stroke="#f7faff" strokeWidth="0.8" />
          <circle cx="0" cy="0" r="1.65" fill="#f7faff" />
          <circle cx="0" cy="0" r="0.85" fill="#18479c" />
        </g>
      ))}

      {/* 顶中极简青花莲瓣珠 */}
      <g transform="translate(50,-4.4)">
        <ellipse cx="0" cy="0" rx="6.5" ry="2.6" fill="#f5f8ff" stroke="#18479c" strokeWidth="1.35" />
        <circle cx="-2.8" cy="0" r="1" fill="#18479c" />
        <circle cx="0" cy="0" r="1.25" fill="#275db8" />
        <circle cx="2.8" cy="0" r="1" fill="#18479c" />
      </g>
    </svg>
  );
};
