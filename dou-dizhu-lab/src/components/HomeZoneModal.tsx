import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FlaskConical, History, Palette, Play, Trophy, Users, Wifi } from 'lucide-react';
import { SeriesLength, ThemeId } from '../engine/types';

interface HomeZoneModalProps {
  theme: ThemeId;
  defaultSeriesLength: SeriesLength;
  onCycleTheme: () => void;
  onSelectSoloSeries: (length: SeriesLength) => void;
  onSelectFreeLab: () => void;
  onSelectMultiplayer: () => void;
  onOpenReplay: () => void;
  onReturnToGame?: () => void;
  canReturnToGame?: boolean;
}

const THEME_NAMES: Record<ThemeId, string> = {
  emerald: '墨玉绿',
  indigo: '深靛青',
  charcoal: '暖炭灰',
};

const SERIES_OPTIONS: SeriesLength[] = [6, 12, 18, 24];

export const HomeZoneModal: React.FC<HomeZoneModalProps> = ({
  theme,
  defaultSeriesLength,
  onCycleTheme,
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

  useEffect(() => {
    const onResize = () => setIsShort(window.innerHeight <= 460);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div
      className="felt-stage"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isShort
          ? '10px max(14px, env(safe-area-inset-right)) 10px max(14px, env(safe-area-inset-left))'
          : '18px max(16px, env(safe-area-inset-right)) 18px max(16px, env(safe-area-inset-left))',
        overflowY: 'auto',
      }}
    >
      {/* 顶部标题区 */}
      <div style={{ textAlign: 'center', marginBottom: isShort ? 10 : 18, zIndex: 2 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: isShort ? '2px 10px' : '3px 12px',
            borderRadius: 999,
            background: 'var(--accent-soft)',
            border: '1px solid var(--accent-border)',
            color: 'var(--accent)',
            fontSize: isShort ? 9.5 : 10.5,
            fontWeight: 700,
            letterSpacing: '0.12em',
            marginBottom: isShort ? 4 : 8,
          }}
        >
          创新斗地主 · 选择模式
        </div>
        <h1
          style={{
            margin: 0,
            fontSize: isShort ? 20 : 'clamp(22px, 3.6vw, 34px)',
            fontWeight: 800,
            letterSpacing: '0.04em',
            textShadow: '0 4px 20px rgba(0,0,0,0.42)',
          }}
        >
          选择游戏选区
        </h1>
      </div>

      {/* 三张核心选区卡片 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: isShort ? 10 : 14,
          width: 'min(920px, 100%)',
          zIndex: 2,
        }}
      >
        {/* 卡片 1：单机定局 */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={{ duration: 0.16 }}
          style={{
            borderRadius: isShort ? 15 : 20,
            padding: isShort ? '12px 12px' : '18px 16px',
            background: 'var(--glass-bg-strong)',
            border: '1px solid var(--accent-border)',
            boxShadow: '0 18px 46px rgba(0,0,0,0.38)',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 7 : 10,
            backdropFilter: 'blur(16px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 8 : 10 }}>
            <div
              style={{
                width: isShort ? 32 : 38,
                height: isShort ? 32 : 38,
                borderRadius: isShort ? 10 : 12,
                background: 'linear-gradient(135deg, #e5c680, #b88b3a)',
                color: '#19130a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Trophy size={isShort ? 16 : 20} />
            </div>
            <div>
              <div style={{ fontSize: isShort ? 14 : 16, fontWeight: 700 }}>单机定局</div>
              <div style={{ fontSize: isShort ? 10 : 11, color: 'var(--accent)' }}>计分 · 倒计时 · 领奖台</div>
            </div>
          </div>

          <div style={{ fontSize: isShort ? 10.5 : 11.5, color: 'var(--text-muted)', lineHeight: 1.4, flex: 1 }}>
            开启完整积分（炸弹翻倍 + 封顶）、默认 20s 倒计时（地主首手 25s），打满弹出总排名领奖台。
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {SERIES_OPTIONS.map((len) => (
              <button
                key={len}
                type="button"
                className={`lab-chip ${pickedLen === len ? 'active' : ''}`}
                style={{ justifyContent: 'center', padding: isShort ? '3px 0' : '5px 0', fontSize: isShort ? 10.5 : 11.5, fontFamily: 'var(--font-mono)' }}
                onClick={() => setPickedLen(len)}
              >
                {len}局
              </button>
            ))}
          </div>

          <button
            className="btn-primary"
            style={{ width: '100%', padding: isShort ? '6px 10px' : '9px 12px', fontSize: isShort ? 12 : 13 }}
            onClick={() => onSelectSoloSeries(pickedLen)}
          >
            <Play size={isShort ? 12 : 14} fill="currentColor" /> 配置牌库并开局
          </button>
        </motion.div>

        {/* 卡片 2：自由实验模式 */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={{ duration: 0.16 }}
          style={{
            borderRadius: isShort ? 15 : 20,
            padding: isShort ? '12px 12px' : '18px 16px',
            background: 'var(--glass-bg-strong)',
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: '0 18px 46px rgba(0,0,0,0.34)',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 7 : 10,
            backdropFilter: 'blur(16px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 8 : 10 }}>
            <div
              style={{
                width: isShort ? 32 : 38,
                height: isShort ? 32 : 38,
                borderRadius: isShort ? 10 : 12,
                background: 'linear-gradient(135deg, rgba(91,194,151,0.35), rgba(32,96,74,0.65))',
                border: '1px solid rgba(91,194,151,0.5)',
                color: '#9ce8c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <FlaskConical size={isShort ? 16 : 20} />
            </div>
            <div>
              <div style={{ fontSize: isShort ? 14 : 16, fontWeight: 700 }}>自由实验</div>
              <div style={{ fontSize: isShort ? 10 : 11, color: '#9ce8c7' }}>无积分 · 无倒计时</div>
            </div>
          </div>

          <div style={{ fontSize: isShort ? 10.5 : 11.5, color: 'var(--text-muted)', lineHeight: 1.4, flex: 1 }}>
            纯粹打磨规则：随时热切横向规则、支持明牌透视、悔牌与批量跑局模拟，随时重开下一局。
          </div>

          <div style={{ fontSize: isShort ? 9.5 : 10.5, color: 'var(--text-dim)', padding: isShort ? '3px 6px' : '5px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', textAlign: 'center' }}>
            支持修订并保存 5 套默认预设
          </div>

          <button
            className="btn-glass"
            style={{ width: '100%', padding: isShort ? '6px 10px' : '9px 12px', fontSize: isShort ? 12 : 13, fontWeight: 600, borderColor: 'rgba(91,194,151,0.45)', color: '#c4f5df' }}
            onClick={onSelectFreeLab}
          >
            <FlaskConical size={isShort ? 12 : 14} /> 进入规则实验台
          </button>
        </motion.div>

        {/* 卡片 3：联机房间 */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={{ duration: 0.16 }}
          style={{
            borderRadius: isShort ? 15 : 20,
            padding: isShort ? '12px 12px' : '18px 16px',
            background: 'var(--glass-bg-strong)',
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: '0 18px 46px rgba(0,0,0,0.34)',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 7 : 10,
            backdropFilter: 'blur(16px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 8 : 10 }}>
            <div
              style={{
                width: isShort ? 32 : 38,
                height: isShort ? 32 : 38,
                borderRadius: isShort ? 10 : 12,
                background: 'linear-gradient(135deg, rgba(125,180,248,0.35), rgba(45,86,158,0.65))',
                border: '1px solid rgba(146,194,255,0.5)',
                color: '#b8d7ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Users size={isShort ? 16 : 20} />
            </div>
            <div>
              <div style={{ fontSize: isShort ? 14 : 16, fontWeight: 700 }}>联机房间</div>
              <div style={{ fontSize: isShort ? 10 : 11, color: '#b8d7ff' }}>4 位房间码 · AI 补位</div>
            </div>
          </div>

          <div style={{ fontSize: isShort ? 10.5 : 11.5, color: 'var(--text-muted)', lineHeight: 1.4, flex: 1 }}>
            与单机完全一致：房主可选自由或 6/12/18/24 定局，积分与倒计时全桌同步，禁明牌/悔牌。
          </div>

          <div style={{ fontSize: isShort ? 9.5 : 10.5, color: 'var(--text-dim)', padding: isShort ? '3px 6px' : '5px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', textAlign: 'center' }}>
            允许每人私自开关实时记牌器
          </div>

          <button
            className="btn-glass"
            style={{ width: '100%', padding: isShort ? '6px 10px' : '9px 12px', fontSize: isShort ? 12 : 13, fontWeight: 600, borderColor: 'rgba(146,194,255,0.45)', color: '#d0e5ff' }}
            onClick={onSelectMultiplayer}
          >
            <Wifi size={isShort ? 12 : 14} /> 创建或加入房间
          </button>
        </motion.div>
      </div>

      {/* 底部辅助入口 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: isShort ? 10 : 18, zIndex: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn-glass" style={{ padding: isShort ? '5px 12px' : '6px 14px', fontSize: isShort ? 11.5 : 12 }} onClick={onOpenReplay}>
          <History size={13} /> 历史对局回放
        </button>
        <button className="btn-glass" style={{ padding: isShort ? '5px 12px' : '6px 14px', fontSize: isShort ? 11.5 : 12 }} onClick={onCycleTheme}>
          <Palette size={13} /> 桌布：{THEME_NAMES[theme]}
        </button>
        {canReturnToGame && onReturnToGame && (
          <button className="btn-primary" style={{ padding: isShort ? '5px 12px' : '6px 14px', fontSize: isShort ? 11.5 : 12 }} onClick={onReturnToGame}>
            返回当前牌局
          </button>
        )}
      </div>
    </div>
  );
};
