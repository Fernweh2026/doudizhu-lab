import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FlaskConical, History, Maximize2, Minimize2, Palette, Play, Trophy, Users, Wifi } from 'lucide-react';
import { SeriesLength, ThemeId } from '../engine/types';
import { TableStyleId } from '../types/appearance';
import { TableBackdrop } from './TableBackdrop';

interface HomeZoneModalProps {
  theme: ThemeId;
  defaultSeriesLength: SeriesLength;
  isNativeApp?: boolean;
  bgImageUrl?: string | null;
  bgDim?: number;
  bgBlur?: number;
  tableStyle?: TableStyleId;
  tableMotion?: boolean;
  onOpenAppearance: () => void;
  onSelectSoloSeries: (length: SeriesLength) => void;
  onSelectFreeLab: () => void;
  onSelectMultiplayer: () => void;
  onOpenReplay: () => void;
  onReturnToGame?: () => void;
  canReturnToGame?: boolean;
}

const SERIES_OPTIONS: SeriesLength[] = [6, 12, 18, 24];

export const HomeZoneModal: React.FC<HomeZoneModalProps> = ({
  defaultSeriesLength,
  isNativeApp = false,
  bgImageUrl = null,
  bgDim = 0.35,
  bgBlur = 2,
  tableStyle = 'felt',
  tableMotion = true,
  onOpenAppearance,
  onSelectSoloSeries,
  onSelectFreeLab,
  onSelectMultiplayer,
  onOpenReplay,
  onReturnToGame,
  canReturnToGame = false,
}) => {
  const [pickedLen, setPickedLen] = useState<SeriesLength>(defaultSeriesLength);
  const [isShort, setIsShort] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 460 : false
  );
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    const onResize = () => setIsShort(window.innerHeight <= 460);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      className="felt-stage home-felt"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isShort
          ? '10px max(16px, env(safe-area-inset-left), env(safe-area-inset-right))'
          : '24px 28px',
        overflowY: 'auto',
      }}
    >
      {!bgImageUrl && <TableBackdrop styleId={tableStyle} motion={tableMotion} opacity={0.86} />}
      {bgImageUrl && (
        <div
          style={{
            position: 'absolute',
            inset: -24,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <img
            src={bgImageUrl}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: `blur(${bgBlur}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `rgba(6, 12, 12, ${bgDim})`,
            }}
          />
        </div>
      )}
      {/* 顶部标题区 */}
      <div style={{ textAlign: 'center', marginBottom: isShort ? 10 : 28, zIndex: 2 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: isShort ? '2px 10px' : '5px 18px',
            borderRadius: 999,
            background: 'var(--accent-soft)',
            border: '1px solid var(--accent-border)',
            color: 'var(--accent)',
            fontSize: isShort ? 9.5 : 13,
            fontWeight: 700,
            letterSpacing: '0.14em',
            marginBottom: isShort ? 4 : 12,
          }}
        >
          创新斗地主 · 模式选择
        </div>
        <h1
          style={{
            margin: 0,
            fontSize: isShort ? 20 : 'clamp(32px, 4.2vw, 46px)',
            fontWeight: 800,
            letterSpacing: '0.06em',
            textShadow: '0 4px 24px rgba(0,0,0,0.45)',
          }}
        >
          游戏选区
        </h1>
      </div>

      {/* 三张核心选区卡片 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: isShort ? 10 : 22,
          width: isShort ? 'min(920px, 100%)' : 'min(1160px, 94vw)',
          zIndex: 2,
        }}
      >
        {/* 卡片 1：联机房间 */}
        <motion.div
          whileHover={isShort ? undefined : { y: -4 }}
          transition={{ duration: 0.16 }}
          style={{
            borderRadius: isShort ? 15 : 24,
            padding: isShort ? '12px 12px' : '28px 24px',
            background: 'var(--glass-bg-strong)',
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: '0 22px 54px rgba(0,0,0,0.38)',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 7 : 15,
            backdropFilter: 'blur(16px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 8 : 14 }}>
            <div
              style={{
                width: isShort ? 32 : 52,
                height: isShort ? 32 : 52,
                borderRadius: isShort ? 10 : 15,
                background: 'linear-gradient(135deg, rgba(125,180,248,0.35), rgba(45,86,158,0.65))',
                border: '1px solid rgba(146,194,255,0.5)',
                color: '#b8d7ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Users size={isShort ? 16 : 27} />
            </div>
            <div>
              <div style={{ fontSize: isShort ? 14 : 21, fontWeight: 700 }}>联机房间</div>
              <div style={{ fontSize: isShort ? 10 : 13.5, color: '#b8d7ff', marginTop: isShort ? 0 : 2 }}>
                4 位房间码 · AI 补位
              </div>
            </div>
          </div>

          <div style={{ fontSize: isShort ? 10.5 : 14, color: 'var(--text-muted)', lineHeight: isShort ? 1.4 : 1.65, flex: 1 }}>
            与单机完全一致：房主可选自由或 6/12/18/24 定局，积分与倒计时全桌同步，禁明牌/悔牌。
          </div>

          <div
            style={{
              fontSize: isShort ? 9.5 : 12.5,
              color: 'var(--text-dim)',
              padding: isShort ? '3px 6px' : '8px 10px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.035)',
              textAlign: 'center',
            }}
          >
            允许每人私自开关实时记牌器
          </div>

          <button
            className="btn-glass"
            style={{
              width: '100%',
              padding: isShort ? '6px 10px' : '13px 16px',
              fontSize: isShort ? 12 : 15.5,
              fontWeight: 600,
              borderColor: 'rgba(146,194,255,0.45)',
              color: '#d0e5ff',
            }}
            onClick={onSelectMultiplayer}
          >
            <Wifi size={isShort ? 12 : 16} /> 创建或加入房间
          </button>
        </motion.div>

        {/* 卡片 2：单机定局 */}
        <motion.div
          whileHover={isShort ? undefined : { y: -4 }}
          transition={{ duration: 0.16 }}
          style={{
            borderRadius: isShort ? 15 : 24,
            padding: isShort ? '12px 12px' : '28px 24px',
            background: 'var(--glass-bg-strong)',
            border: '1px solid var(--accent-border)',
            boxShadow: '0 22px 54px rgba(0,0,0,0.42)',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 7 : 15,
            backdropFilter: 'blur(16px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 8 : 14 }}>
            <div
              style={{
                width: isShort ? 32 : 52,
                height: isShort ? 32 : 52,
                borderRadius: isShort ? 10 : 15,
                background: 'linear-gradient(135deg, rgba(229,198,128,0.35), rgba(148,108,38,0.65))',
                border: '1px solid rgba(229,198,128,0.55)',
                color: '#f5dca0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Trophy size={isShort ? 16 : 27} />
            </div>
            <div>
              <div style={{ fontSize: isShort ? 14 : 21, fontWeight: 700 }}>单机定局</div>
              <div style={{ fontSize: isShort ? 10 : 13.5, color: 'var(--accent)', marginTop: isShort ? 0 : 2 }}>
                计分 · 倒计时 · 总排名
              </div>
            </div>
          </div>

          <div style={{ fontSize: isShort ? 10.5 : 14, color: 'var(--text-muted)', lineHeight: isShort ? 1.4 : 1.65, flex: 1 }}>
            开启完整积分（炸弹翻倍 + 封顶）、默认 20s 倒计时（地主首手 25s），打满弹出总排名。
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: isShort ? 4 : 7 }}>
            {SERIES_OPTIONS.map((len) => (
              <button
                key={len}
                type="button"
                className={`lab-chip ${pickedLen === len ? 'active' : ''}`}
                style={{
                  justifyContent: 'center',
                  padding: isShort ? '3px 0' : '8px 0',
                  fontSize: isShort ? 10.5 : 13.5,
                  fontFamily: 'var(--font-mono)',
                }}
                onClick={() => setPickedLen(len)}
              >
                {len}局
              </button>
            ))}
          </div>

          <button
            className="btn-primary"
            style={{ width: '100%', padding: isShort ? '6px 10px' : '13px 16px', fontSize: isShort ? 12 : 15.5 }}
            onClick={() => onSelectSoloSeries(pickedLen)}
          >
            <Play size={isShort ? 12 : 16} fill="currentColor" /> 配置牌库并开局
          </button>
        </motion.div>

        {/* 卡片 3：自由实验模式 */}
        <motion.div
          whileHover={isShort ? undefined : { y: -4 }}
          transition={{ duration: 0.16 }}
          style={{
            borderRadius: isShort ? 15 : 24,
            padding: isShort ? '12px 12px' : '28px 24px',
            background: 'var(--glass-bg-strong)',
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: '0 22px 54px rgba(0,0,0,0.38)',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 7 : 15,
            backdropFilter: 'blur(16px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 8 : 14 }}>
            <div
              style={{
                width: isShort ? 32 : 52,
                height: isShort ? 32 : 52,
                borderRadius: isShort ? 10 : 15,
                background: 'linear-gradient(135deg, rgba(91,194,151,0.35), rgba(32,96,74,0.65))',
                border: '1px solid rgba(91,194,151,0.5)',
                color: '#9ce8c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <FlaskConical size={isShort ? 16 : 27} />
            </div>
            <div>
              <div style={{ fontSize: isShort ? 14 : 21, fontWeight: 700 }}>自由实验</div>
              <div style={{ fontSize: isShort ? 10 : 13.5, color: '#9ce8c7', marginTop: isShort ? 0 : 2 }}>
                无积分 · 无倒计时
              </div>
            </div>
          </div>

          <div style={{ fontSize: isShort ? 10.5 : 14, color: 'var(--text-muted)', lineHeight: isShort ? 1.4 : 1.65, flex: 1 }}>
            纯粹打磨规则：随时热切横向规则、支持明牌透视、悔牌与批量跑局模拟，随时重开下一局。
          </div>

          <div
            style={{
              fontSize: isShort ? 9.5 : 12.5,
              color: 'var(--text-dim)',
              padding: isShort ? '3px 6px' : '8px 10px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.035)',
              textAlign: 'center',
            }}
          >
            支持修订并保存 5 套默认预设
          </div>

          <button
            className="btn-glass"
            style={{
              width: '100%',
              padding: isShort ? '6px 10px' : '13px 16px',
              fontSize: isShort ? 12 : 15.5,
              fontWeight: 600,
              borderColor: 'rgba(91,194,151,0.45)',
              color: '#c4f5df',
            }}
            onClick={onSelectFreeLab}
          >
            <FlaskConical size={isShort ? 12 : 16} /> 进入规则实验台
          </button>
        </motion.div>
      </div>

      {/* 底部辅助入口 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: isShort ? 10 : 14,
          marginTop: isShort ? 10 : 28,
          zIndex: 2,
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <button
          className="btn-glass"
          style={{ padding: isShort ? '5px 12px' : '9px 20px', fontSize: isShort ? 11.5 : 14 }}
          onClick={onOpenReplay}
        >
          <History size={isShort ? 13 : 15} /> 历史对局回放
        </button>
        <button
          className="btn-glass"
          style={{ padding: isShort ? '5px 12px' : '9px 20px', fontSize: isShort ? 11.5 : 14 }}
          onClick={onOpenAppearance}
        >
          <Palette size={isShort ? 13 : 15} /> 外观与设置
        </button>
        {!isNativeApp && (
          <button
            className="btn-glass"
            style={{
              padding: isShort ? '5px 12px' : '9px 20px',
              fontSize: isShort ? 11.5 : 14,
              borderColor: isFullscreen ? 'var(--accent-border)' : undefined,
              color: isFullscreen ? 'var(--accent)' : undefined,
            }}
            onClick={toggleFullscreen}
            title={isFullscreen ? '退出全屏' : '进入全屏'}
          >
            {isFullscreen ? <Minimize2 size={isShort ? 13 : 15} /> : <Maximize2 size={isShort ? 13 : 15} />}
            <span>{isFullscreen ? '退出全屏' : '全屏'}</span>
          </button>
        )}
        {canReturnToGame && onReturnToGame && (
          <button
            className="btn-primary"
            style={{ padding: isShort ? '5px 12px' : '9px 22px', fontSize: isShort ? 11.5 : 14 }}
            onClick={onReturnToGame}
          >
            返回当前牌局
          </button>
        )}
      </div>
    </div>
  );
};
