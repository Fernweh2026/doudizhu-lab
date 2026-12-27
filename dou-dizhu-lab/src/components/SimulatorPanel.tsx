import React, { useState } from 'react';
import { BarChart3, Play, Trash2 } from 'lucide-react';
import { runSimulation } from '../ai/simulator';
import { summarizeDeck } from '../engine/deck';
import { DeckConfig, RuleConfig, SimStats } from '../engine/types';

interface SimulatorPanelProps {
  deckConfig: DeckConfig;
  ruleConfig: RuleConfig;
  history: SimStats[];
  onAddResult: (stat: SimStats) => void;
  onClearHistory: () => void;
}

export const SimulatorPanel: React.FC<SimulatorPanelProps> = ({
  deckConfig,
  ruleConfig,
  history,
  onAddResult,
  onClearHistory,
}) => {
  const [running, setRunning] = useState(false);
  const [label, setLabel] = useState('');

  const handleRun = (runs: number) => {
    setRunning(true);
    // 让浏览器先绘制按钮 loading 态
    window.setTimeout(() => {
      const sum = summarizeDeck(deckConfig, 3);
      const autoName =
        label.trim() ||
        `${deckConfig.suitCount}色${deckConfig.extraFaceCards > 0 ? `+${deckConfig.extraFaceCards}花` : ''} ${sum.totalCards}张 · 顺${ruleConfig.minStraightLen}`;
      const stat = runSimulation(deckConfig, ruleConfig, runs, autoName);
      onAddResult(stat);
      setRunning(false);
    }, 20);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          padding: 12,
          borderRadius: 12,
          background: 'rgba(255,255,255,0.035)',
          border: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
          <BarChart3 size={14} /> 一键 AI 批量跑局对比器
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          按当前「纵向牌库 + 横向规则」秒跑模拟对局，量化博弈窗口是否真正拉长（平均轮次、首炸轮次、炸弹频次与地主胜率）。
        </div>
        <input
          className="lab-input"
          placeholder="可选：为本次实验命名（例如：五花禁跨级顺）"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-primary" style={{ flex: 1, padding: '7px 12px', fontSize: 12 }} disabled={running} onClick={() => handleRun(100)}>
            <Play size={13} /> {running ? '推演中...' : '跑 100 局'}
          </button>
          <button className="btn-glass" style={{ padding: '7px 12px', fontSize: 12 }} disabled={running} onClick={() => handleRun(300)}>
            跑 300 局
          </button>
        </div>
      </div>

      {history.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>实验对照记录（最新在前）</span>
            <button
              className="btn-glass"
              style={{ padding: '3px 8px', fontSize: 11 }}
              onClick={onClearHistory}
            >
              <Trash2 size={11} /> 清空
            </button>
          </div>

          {history.map((s) => (
            <div
              key={s.id}
              style={{
                padding: 10,
                borderRadius: 11,
                background: 'rgba(255,255,255,0.035)',
                border: '1px solid rgba(255,255,255,0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-main)' }}>{s.label}</span>
                <span style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                  {s.runs}局 · {s.durationMs}ms
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, fontSize: 11 }}>
                <div>
                  <div style={{ color: 'var(--text-dim)', fontSize: 10 }}>均轮次</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent)' }}>{s.avgRounds}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-dim)', fontSize: 10 }}>均出牌</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{s.avgPlays}手</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-dim)', fontSize: 10 }}>首炸轮</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{s.avgFirstBombRound ?? '—'}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-dim)', fontSize: 10 }}>地主胜</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{s.landlordWinRate}%</div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 10, color: 'var(--text-muted)' }}>
                <span>四炸/局 {s.fourBombAvg}</span>
                <span>五花/局 {s.fiveBombAvg}</span>
                <span>双王/局 {s.dualJokerBombAvg}</span>
                {s.triJokerBombAvg > 0 && <span style={{ color: '#f3b7b7' }}>三色王/局 {s.triJokerBombAvg}</span>}
                <span>过牌率 {s.passRate}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
