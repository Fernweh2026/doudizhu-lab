import React, { useEffect, useState } from 'react';
import { Flame, ArrowLeft, ArrowRight, BarChart3, BookmarkPlus, Check, Clock, Copy, History, Home, Layers, Lock, Play, RefreshCw, RotateCcw, SlidersHorizontal, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import { summarizeDeck } from '../engine/deck';
import { DEFAULT_WIN_STREAK_CONFIG, getWinStreakMultiplier, normalizeWinStreakConfig } from '../engine/gameEngine';
import { LabPreset } from '../engine/presets';
import { computeClassicDiffs } from '../utils/ruleDiffs';
import {
  AiLevel,
  BombOrderPreset,
  DeckConfig,
  ExtraFacePosition,
  FourAttachMode,
  GameState,
  JokerKind,
  MatchSettings,
  MultiplierCap,
  QuadJokerRule,
  RuleConfig,
  SeriesLength,
  SimStats,
  TripleMode,
  TurnTimerSeconds,
  WinStreakConfig,
  WinStreakMultiplierOption,
} from '../engine/types';
import { DiscardMatrixView } from './DiscardMatrixView';
import { SimulatorPanel } from './SimulatorPanel';
import { SuitGlyph } from './SuitGlyph';

interface DebugMatrixDrawerProps {
  mode: 'setup' | 'drawer';
  deckConfig: DeckConfig;
  ruleConfig: RuleConfig;
  gameState: GameState;
  revealHands: boolean;
  simHistory: SimStats[];
  builtinPresets: LabPreset[];
  overriddenBuiltinIds: Set<string>;
  customPresets: LabPreset[];
  activePresetId: string | null;
  matchSettings: MatchSettings;
  sessionScores: number[];
  sessionWins: number[];
  sessionBombs: number[];
  sessionStreaks?: number[];
  seriesRoundIndex: number;
  canReturnToGame?: boolean;
  /** 联机客机端规则面板只读，以房主设置为准 */
  rulesReadOnly?: boolean;
  /** 是否处于联机模式（隐藏批量跑局等单机调试功能） */
  isMultiplayer?: boolean;
  onChangeDeck: (next: DeckConfig) => void;
  onChangeRules: (next: RuleConfig) => void;
  onChangeMatchSettings: (next: MatchSettings) => void;
  onResetScores: () => void;
  onApplyPreset: (deck: DeckConfig, rules: RuleConfig, presetId?: string | null) => void;
  onSaveCustomPreset: (name: string) => void;
  onUpdatePreset: (id: string) => void;
  onResetBuiltinPreset: (id: string) => void;
  onDeleteCustomPreset: (id: string) => void;
  onStartGame: () => void;
  onReturnToGame?: () => void;
  onReturnToHome?: () => void;
  onClose?: () => void;
  onAddSimResult: (stat: SimStats) => void;
  onClearSimHistory: () => void;
}

const SwitchRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  badge?: string;
  large?: boolean;
}> = ({ label, desc, checked, onChange, badge, large }) => (
  <div className={`lab-toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: large ? 14.5 : 12, fontWeight: 500, color: 'var(--text-main)' }}>
        <span>{label}</span>
        {badge && (
          <span
            style={{
              fontSize: large ? 11 : 9,
              padding: '1px 6px',
              borderRadius: 4,
              background: 'rgba(255,255,255,0.09)',
              color: 'var(--accent)',
            }}
          >
            {badge}
          </span>
        )}
      </div>
      {desc && <div style={{ fontSize: large ? 12.5 : 10, color: 'var(--text-dim)', marginTop: 3 }}>{desc}</div>}
    </div>
    <div className={`switch-track ${checked ? 'on' : ''}`}>
      <div className="switch-thumb" />
    </div>
  </div>
);

const Stepper: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (v: number) => void;
  suffix?: string;
  large?: boolean;
}> = ({ label, value, min, max, disabled, onChange, suffix = '', large }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: large ? '8px 14px' : '6px 10px',
      borderRadius: 10,
      background: 'rgba(255,255,255,0.035)',
      border: '1px solid rgba(255,255,255,0.06)',
      opacity: disabled ? 0.52 : 1,
    }}
  >
    <span style={{ fontSize: large ? 14.5 : 12, color: 'var(--text-main)' }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: large ? 10 : 8 }}>
      <button
        className="btn-glass"
        style={{ padding: large ? '4px 11px' : '2px 8px', fontSize: large ? 16 : 13, minWidth: large ? 32 : 24 }}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: large ? 15 : 12, minWidth: large ? 42 : 28, textAlign: 'center', fontWeight: 600 }}>
        {value}{suffix}
      </span>
      <button
        className="btn-glass"
        style={{ padding: large ? '4px 11px' : '2px 8px', fontSize: large ? 16 : 13, minWidth: large ? 32 : 24 }}
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  </div>
);

export const DebugMatrixDrawer: React.FC<DebugMatrixDrawerProps> = ({
  mode,
  deckConfig,
  ruleConfig,
  gameState,
  revealHands,
  simHistory,
  builtinPresets,
  overriddenBuiltinIds,
  customPresets,
  activePresetId,
  matchSettings,
  sessionScores,
  sessionWins,
  sessionBombs,
  sessionStreaks = [0, 0, 0],
  seriesRoundIndex,
  canReturnToGame = false,
  rulesReadOnly = false,
  isMultiplayer = false,
  onChangeDeck,
  onChangeRules,
  onChangeMatchSettings,
  onResetScores,
  onApplyPreset,
  onSaveCustomPreset,
  onUpdatePreset,
  onResetBuiltinPreset,
  onDeleteCustomPreset,
  onStartGame,
  onReturnToGame,
  onReturnToHome,
  onClose,
  onAddSimResult,
  onClearSimHistory,
}) => {
  const [subTab, setSubTab] = useState<'matrix' | 'tracker' | 'log' | 'sim'>('matrix');
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [copiedPresets, setCopiedPresets] = useState(false);
  const [isShort, setIsShort] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );

  useEffect(() => {
    const onResize = () => setIsShort(window.innerHeight <= 520);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleCopyPresetsJson = () => {
    const payload = {
      presets: [...builtinPresets, ...customPresets],
      customPresets,
      overriddenBuiltinIds: Array.from(overriddenBuiltinIds),
    };
    const json = JSON.stringify(payload, null, 2);
    navigator.clipboard?.writeText(json).then(() => {
      setCopiedPresets(true);
      window.setTimeout(() => setCopiedPresets(false), 1800);
    }).catch(() => {});
  };
  const isSetup = mode === 'setup';
  const fs = (drawerSize: number, setupSize: number) => (isSetup ? setupSize : drawerSize);
  const isDeckLocked = !isSetup || rulesReadOnly;
  const summary = summarizeDeck(deckConfig, 3);
  const hasFifthSuit = deckConfig.suitCount >= 5;
  const distinctJokerKinds =
    (deckConfig.smallJokerCount > 0 ? 1 : 0) +
    (deckConfig.bigJokerCount > 0 ? 1 : 0) +
    (deckConfig.colorJokerCount > 0 ? 1 : 0);
  const hasThreeDistinctJokers = distinctJokerKinds >= 3;
  const totalJokers =
    deckConfig.smallJokerCount + deckConfig.bigJokerCount + deckConfig.colorJokerCount;

  const patchDeck = (patch: Partial<DeckConfig>) => {
    if (isDeckLocked) return;
    const next = { ...deckConfig, ...patch };
    onChangeDeck(next);
  };
  const patchRule = (patch: Partial<RuleConfig>) => {
    if (rulesReadOnly) return;
    const next = { ...ruleConfig, ...patch };
    onChangeRules(next);
  };

  const verticalAxis = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isSetup ? 12 : 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: fs(13, 17), fontWeight: 700, color: 'var(--accent)' }}>
          <Layers size={fs(15, 18)} /> 牌库组块
        </div>
        {isDeckLocked ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>
            <Lock size={fs(11, 13)} /> 开局已锁定
          </span>
        ) : (
          <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-muted)' }}>自由组合叠加</span>
        )}
      </div>

      {/* 花色数量 */}
      <div
        style={{
          padding: isSetup ? 13 : 10,
          borderRadius: 12,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          display: 'flex',
          flexDirection: 'column',
          gap: isSetup ? 10 : 8,
          opacity: isDeckLocked ? 0.6 : 1,
        }}
      >
        <div style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)' }}>花色数量（每点配齐对应张数）</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[4, 5].map((sc) => (
            <button
              key={sc}
              disabled={isDeckLocked}
              className={`lab-chip ${deckConfig.suitCount === sc ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center', padding: isSetup ? '9px 12px' : '7px 10px' }}
              onClick={() => patchDeck({ suitCount: sc as 4 | 5 })}
            >
              <span>{sc} 花色</span>
              {sc === 5 && (
                <span style={{ background: '#faf7f1', borderRadius: 4, padding: '1px 2px', display: 'inline-flex' }}>
                  <SuitGlyph suit="treble" size={fs(12, 15)} />
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 新花牌点数（与 J/Q/K 同级） */}
      <div
        style={{
          padding: isSetup ? 13 : 10,
          borderRadius: 12,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          display: 'flex',
          flexDirection: 'column',
          gap: isSetup ? 10 : 8,
          opacity: isDeckLocked ? 0.6 : 1,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)' }}>新增花牌点数（配齐全部花色）</span>
          <span style={{ fontSize: fs(10, 12.5), color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
            +{deckConfig.extraFaceCards * deckConfig.suitCount} 张
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {([0, 1, 2] as const).map((cnt) => (
            <button
              key={cnt}
              disabled={isDeckLocked}
              className={`lab-chip ${deckConfig.extraFaceCards === cnt ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => patchDeck({ extraFaceCards: cnt })}
            >
              {cnt === 0 ? '不加' : `+${cnt} 个花牌`}
            </button>
          ))}
        </div>

        {deckConfig.extraFaceCards > 0 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>插入位置</label>
              <select
                className="lab-select"
                disabled={isDeckLocked}
                value={deckConfig.extraFacePosition}
                onChange={(e) => patchDeck({ extraFacePosition: e.target.value as ExtraFacePosition })}
              >
                <option value="between-K-A">K 与 A 之间（可连顺子）</option>
                <option value="before-J">10 与 J 之间（可连顺子）</option>
                <option value="between-A-2">A 与 2 之间（可连顺子）</option>
                <option value="above-2">2 之上王之下（不进顺子）</option>
              </select>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: deckConfig.extraFaceCards === 1 ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)',
                gap: 8,
              }}
            >
              {Array.from({ length: deckConfig.extraFaceCards }).map((_, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span style={{ fontSize: fs(11, 13.5), color: 'var(--text-dim)', whiteSpace: 'nowrap', flexShrink: 0 }}>花牌 {idx + 1}</span>
                  <input
                    className="lab-input"
                    disabled={isDeckLocked}
                    style={{
                      width: '100%',
                      minWidth: 0,
                      textAlign: 'center',
                      fontWeight: 600,
                      fontFamily: 'var(--font-mono)',
                      boxSizing: 'border-box',
                    }}
                    value={deckConfig.extraFaceNames[idx]}
                    maxLength={2}
                    onChange={(e) => {
                      const names: [string, string] = [...deckConfig.extraFaceNames];
                      names[idx] = e.target.value;
                      patchDeck({ extraFaceNames: names });
                    }}
                    title="花牌点数符号（默认 R / S）"
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 王牌组块 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: isSetup ? 8 : 6 }}>
        <div style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)', paddingLeft: 2 }}>王牌自由加料</div>
        <Stepper large={isSetup} label="小王" value={deckConfig.smallJokerCount} min={0} max={4} disabled={isDeckLocked} onChange={(v) => patchDeck({ smallJokerCount: v })} suffix=" 张" />
        <Stepper large={isSetup} label="大王" value={deckConfig.bigJokerCount} min={0} max={4} disabled={isDeckLocked} onChange={(v) => patchDeck({ bigJokerCount: v })} suffix=" 张" />
        <Stepper large={isSetup} label="教皇（新王）" value={deckConfig.colorJokerCount} min={0} max={3} disabled={isDeckLocked} onChange={(v) => patchDeck({ colorJokerCount: v })} suffix=" 张" />

        {/* 王牌大小顺序调整窗口（从小到大） */}
        <div
          style={{
            marginTop: 4,
            padding: isSetup ? '12px 13px' : '9px 10px',
            borderRadius: 10,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: isSetup ? 9 : 7,
            opacity: isDeckLocked ? 0.6 : 1,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)' }}>王牌大小顺序</span>
            <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>左小 &lt; 中 &lt; 右大</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', alignItems: 'center', gap: isSetup ? 6 : 4 }}>
            {deckConfig.jokerOrder.map((kind, idx) => {
              const label = kind === 'small' ? '小王' : kind === 'big' ? '大王' : '教皇';
              const count =
                kind === 'small'
                  ? deckConfig.smallJokerCount
                  : kind === 'big'
                  ? deckConfig.bigJokerCount
                  : deckConfig.colorJokerCount;
              const swapWith = (targetIdx: number) => {
                const next: [JokerKind, JokerKind, JokerKind] = [...deckConfig.jokerOrder];
                [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
                patchDeck({ jokerOrder: next });
              };
              return (
                <React.Fragment key={kind}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: isSetup ? 6 : 4,
                      padding: isSetup ? '8px 6px' : '6px 4px',
                      borderRadius: 9,
                      background: count > 0 ? 'rgba(250,247,241,0.08)' : 'rgba(255,255,255,0.02)',
                      border: `1px solid ${count > 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)'}`,
                      opacity: count > 0 ? 1 : 0.45,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ background: '#faf7f1', borderRadius: 4, padding: 2, display: 'inline-flex' }}>
                        <SuitGlyph suit="joker" jokerKind={kind} size={fs(13, 16)} />
                      </span>
                      <span style={{ fontSize: fs(11.5, 14), fontWeight: 600 }}>{label}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        className="btn-glass"
                        style={{ padding: isSetup ? '3px 8px' : '1px 5px', fontSize: fs(10, 12) }}
                        disabled={isDeckLocked || idx === 0}
                        onClick={() => swapWith(idx - 1)}
                        title="调小一位"
                      >
                        <ArrowLeft size={fs(10, 13)} />
                      </button>
                      <button
                        className="btn-glass"
                        style={{ padding: isSetup ? '3px 8px' : '1px 5px', fontSize: fs(10, 12) }}
                        disabled={isDeckLocked || idx === 2}
                        onClick={() => swapWith(idx + 1)}
                        title="调大一位"
                      >
                        <ArrowRight size={fs(10, 13)} />
                      </button>
                    </div>
                  </div>
                  {idx < 2 && <span style={{ fontSize: fs(11, 14), color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>&lt;</span>}
                </React.Fragment>
              );
            })}
          </div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', lineHeight: 1.4 }}>
            同时影响单王、同色双王对子、异色双王炸比大小、记牌器排序及 AI 估值。
          </div>
        </div>
      </div>

      {/* 精简合并后的牌库摘要卡（移除重复的独立发牌分配行） */}
      <div
        style={{
          padding: isSetup ? '13px 15px' : '10px 12px',
          borderRadius: 12,
          background: 'linear-gradient(145deg, rgba(216,183,116,0.11), rgba(255,255,255,0.02))',
          border: '1px solid var(--accent-border)',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
        }}
      >
        <div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>总牌数</div>
          <div style={{ fontSize: fs(18, 25), fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
            {summary.totalCards}
          </div>
        </div>
        <div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>每人 / 底牌</div>
          <div style={{ fontSize: fs(13.5, 18), fontWeight: 600, fontFamily: 'var(--font-mono)', paddingTop: isSetup ? 5 : 4 }}>
            {summary.activeDeal.handPerPlayer} / {summary.activeDeal.bottomCards}
          </div>
        </div>
        <div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>地主手牌</div>
          <div style={{ fontSize: fs(13.5, 18), fontWeight: 600, fontFamily: 'var(--font-mono)', paddingTop: isSetup ? 5 : 4 }}>
            {summary.activeDeal.landlordTotal} 张
          </div>
        </div>
        <div
          style={{
            gridColumn: 'span 3',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            fontSize: fs(10, 13),
            color: 'var(--text-muted)',
            paddingTop: 6,
            borderTop: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <span>普通牌 {summary.normalCards} · 王牌 {summary.jokerCards} · 最长顺 {summary.maxStraightLen}连</span>
          <span style={{ color: 'var(--accent)', opacity: 0.85 }}>自动分配底牌</span>
        </div>
      </div>

      {isDeckLocked && (
        <button className="btn-glass" style={{ width: '100%', fontSize: 12 }} onClick={onStartGame}>
          <RotateCcw size={13} /> 按当前配置重新发牌
        </button>
      )}
    </div>
  );

  const horizontalAxis = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isSetup ? 12 : 10, opacity: rulesReadOnly ? 0.62 : 1, pointerEvents: rulesReadOnly ? 'none' : 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: fs(13, 17), fontWeight: 700, color: 'var(--accent)' }}>
          <SlidersHorizontal size={fs(15, 18)} /> 出牌规则
        </div>
        <span style={{ fontSize: fs(10, 12.5), color: rulesReadOnly ? 'var(--text-dim)' : 'var(--emerald-ok)' }}>
          {rulesReadOnly ? '房主控制（只读）' : '支持局中热切换'}
        </span>
      </div>

      {/* 顺子与连对 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: isSetup ? 9 : 6 }}>
        <div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', marginBottom: 4 }}>顺子起算</div>
          <select
            className="lab-select"
            value={ruleConfig.minStraightLen}
            onChange={(e) => patchRule({ minStraightLen: Number(e.target.value) as 5 | 6 | 7 | 8 })}
          >
            {[5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>{n} 张起</option>
            ))}
          </select>
        </div>
        <div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', marginBottom: 4 }}>连对起算</div>
          <select
            className="lab-select"
            value={ruleConfig.minPairSeqLen}
            onChange={(e) => patchRule({ minPairSeqLen: Number(e.target.value) as 3 | 4 | 5 })}
          >
            {[3, 4, 5].map((n) => (
              <option key={n} value={n}>{n} 对起</option>
            ))}
          </select>
        </div>
        <div>
          <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', marginBottom: 4 }}>飞机起连</div>
          <select
            className="lab-select"
            value={ruleConfig.minTripleSeqLen}
            onChange={(e) => patchRule({ minTripleSeqLen: Number(e.target.value) as 2 | 3 })}
          >
            {[2, 3].map((n) => (
              <option key={n} value={n}>{n} 连起</option>
            ))}
          </select>
        </div>
      </div>

      {/* 三带 & 飞机（飞机始终跟随三带规则） */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>三带与飞机规则</span>
          <span style={{ fontSize: fs(9.5, 12), color: 'var(--accent)', opacity: 0.85 }}>飞机始终跟随三带规则</span>
        </div>
        <select
          className="lab-select"
          value={ruleConfig.tripleMode}
          onChange={(e) => patchRule({ tripleMode: e.target.value as TripleMode })}
        >
          <option value="free-or-pair">可不带 / 可带对，禁带单</option>
          <option value="pair-only">必须带对子</option>
          <option value="free-or-single-or-pair">原版：不带 / 带单 / 带对</option>
        </select>
      </div>

      {/* 四张 & 五花（仅在 5 花色时显示五花炸开关） */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: isSetup ? 8 : 6 }}>
        <SwitchRow
          large={isSetup}
          label="四张直接算炸弹"
          desc="关闭后纯四张不能单出，必须带牌"
          checked={ruleConfig.fourAsBomb}
          onChange={(v) => patchRule({ fourAsBomb: v })}
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: hasFifthSuit ? '1.25fr 0.75fr' : '1fr',
            gap: isSetup ? 9 : 6,
            alignItems: 'end',
          }}
        >
          <div>
            <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', marginBottom: 4 }}>四带规则</div>
            <select
              className="lab-select"
              value={ruleConfig.fourAttachMode === 'two-pairs-only' || ruleConfig.fourAttachMode === 'none' ? ruleConfig.fourAttachMode : 'two-singles-or-two-pairs'}
              onChange={(e) => patchRule({ fourAttachMode: e.target.value as FourAttachMode })}
            >
              <option value="two-singles-or-two-pairs">可带单 / 可带对</option>
              <option value="two-pairs-only">仅带对，禁带单</option>
              <option value="none">禁止四带牌</option>
            </select>
          </div>
          {hasFifthSuit && (
            <SwitchRow
              large={isSetup}
              label="五花炸"
              checked={ruleConfig.fiveCardBombEnabled}
              onChange={(v) => patchRule({ fiveCardBombEnabled: v })}
            />
          )}
        </div>
      </div>

      {/* 炸弹阶梯 & 王炸开关（严格按当前场上实际存在的炸弹动态生成） */}
      {(() => {
        const hasFourBomb = ruleConfig.fourAsBomb;
        const hasFiveBomb = hasFifthSuit && ruleConfig.fiveCardBombEnabled;
        const hasDualJokerBomb = distinctJokerKinds >= 2;
        const hasTriJokerBomb = hasThreeDistinctJokers && ruleConfig.triJokerRule === 'all-distinct-only';
        const dualName =
          hasThreeDistinctJokers && ruleConfig.dualJokerRule === 'classic-only' ? '大小王炸' : '双王炸';

        const ladderOptions: { value: BombOrderPreset; label: string }[] = [];
        if (hasFourBomb && hasFiveBomb && hasDualJokerBomb && hasTriJokerBomb) {
          ladderOptions.push(
            { value: 'tri-joker>five>dual-joker>four', label: `三王炸 > 五炸 > ${dualName} > 四炸` },
            { value: 'five>tri-joker>dual-joker>four', label: `五炸 > 三王炸 > ${dualName} > 四炸` },
            { value: 'five>four>tri-joker>dual-joker', label: `五炸 > 四炸 > 三王炸 > ${dualName}` }
          );
        } else if (!hasFourBomb && hasFiveBomb && hasDualJokerBomb && hasTriJokerBomb) {
          ladderOptions.push(
            { value: 'tri-joker>five>dual-joker>four', label: `三王炸 > 五炸 > ${dualName}` },
            { value: 'five>tri-joker>dual-joker>four', label: `五炸 > 三王炸 > ${dualName}` }
          );
        } else if (hasFourBomb && hasFiveBomb && hasDualJokerBomb && !hasTriJokerBomb) {
          ladderOptions.push(
            { value: 'five>tri-joker>dual-joker>four', label: `五炸 > ${dualName} > 四炸` },
            { value: 'five>four>tri-joker>dual-joker', label: `五炸 > 四炸 > ${dualName}` }
          );
        }

        const fixedSummary = (() => {
          if (hasFourBomb && !hasFiveBomb && hasDualJokerBomb && hasTriJokerBomb) {
            return `三王炸 > ${dualName} > 四炸`;
          }
          if (!hasFourBomb && hasFiveBomb && hasDualJokerBomb && !hasTriJokerBomb) {
            return `五炸 > ${dualName}`;
          }
          if (hasFourBomb && !hasFiveBomb && hasDualJokerBomb && !hasTriJokerBomb) {
            return `${dualName} > 四炸`;
          }
          if (hasFourBomb && hasFiveBomb && !hasDualJokerBomb && !hasTriJokerBomb) {
            return '五炸 > 四炸';
          }
          if (hasFourBomb) return '仅四炸';
          if (hasFiveBomb) return '仅五炸';
          if (hasDualJokerBomb) return hasTriJokerBomb ? `三王炸 > ${dualName}` : `仅${dualName}`;
          return '当前无可用炸弹';
        })();

        const effectiveOrder = ladderOptions.some((o) => o.value === ruleConfig.bombOrder)
          ? ruleConfig.bombOrder
          : ladderOptions[0]?.value ?? ruleConfig.bombOrder;

        return (
          <div
            style={{
              padding: isSetup ? 13 : 10,
              borderRadius: 12,
              background: 'rgba(201, 74, 74, 0.06)',
              border: '1px solid rgba(201, 74, 74, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: isSetup ? 9 : 7,
            }}
          >
            <div style={{ fontSize: fs(11, 14), fontWeight: 600, color: '#f3b7b7' }}>炸弹阶梯</div>
            <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-muted)' }}>
              {totalJokers >= 3
                ? '同色双王为普通对子；杂色三王不算炸。'
                : '同色双王为普通对子。'}
            </div>

            {ladderOptions.length > 1 ? (
              <select
                className="lab-select"
                value={effectiveOrder}
                onChange={(e) => patchRule({ bombOrder: e.target.value as BombOrderPreset })}
              >
                {ladderOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <div
                style={{
                  fontSize: fs(11, 14),
                  color: 'var(--text-main)',
                  padding: isSetup ? '9px 12px' : '6px 10px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                {fixedSummary}
              </div>
            )}

            {hasThreeDistinctJokers && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: isSetup ? 8 : 6 }}>
                <SwitchRow
                  large={isSetup}
                  label="三色王炸"
                  desc="小王 + 大王 + 教皇三张全异色算炸"
                  checked={ruleConfig.triJokerRule === 'all-distinct-only'}
                  onChange={(v) => patchRule({ triJokerRule: v ? 'all-distinct-only' : 'off' })}
                />
                <SwitchRow
                  large={isSetup}
                  label="任意异色双王炸"
                  desc="关闭则仅小王 + 大王算双王炸"
                  checked={ruleConfig.dualJokerRule === 'any-distinct-pair'}
                  onChange={(v) => patchRule({ dualJokerRule: v ? 'any-distinct-pair' : 'classic-only' })}
                />
              </div>
            )}

            {totalJokers >= 4 && (
              <div>
                <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', marginBottom: 4 }}>四王炸</div>
                <select
                  className="lab-select"
                  value={ruleConfig.quadJokerRule}
                  onChange={(e) => patchRule({ quadJokerRule: e.target.value as QuadJokerRule })}
                >
                  <option value="off">关闭</option>
                  <option value="all-distinct">仅全异色4王算炸</option>
                  <option value="any-four">任意4王算炸</option>
                </select>
              </div>
            )}
          </div>
        );
      })()}

      {/* 流程选项 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <SwitchRow
          large={isSetup}
          label="启用抢地主流程"
          desc="关闭则叫地主后直接开局"
          checked={ruleConfig.allowGrabLandlord}
          onChange={(v) => patchRule({ allowGrabLandlord: v })}
        />
      </div>
    </div>
  );

  const submitPreset = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed);
    setPresetName('');
    setSavingPreset(false);
  };

  const allPresets = [...builtinPresets, ...customPresets];
  const activePreset = activePresetId
    ? allPresets.find((p) => p.id === activePresetId) ?? null
    : null;
  const isActiveBuiltinOverridden = activePreset ? overriddenBuiltinIds.has(activePreset.id) : false;
  const isActiveDirty = activePreset
    ? JSON.stringify(activePreset.deck) !== JSON.stringify(deckConfig) ||
      JSON.stringify(activePreset.rules) !== JSON.stringify(ruleConfig)
    : false;

  const patchSettings = (patch: Partial<MatchSettings>) => {
    if (rulesReadOnly) return;
    onChangeMatchSettings({ ...matchSettings, ...patch });
  };

  const streakCfg = normalizeWinStreakConfig(matchSettings.winStreak);
  const streakTotalMax = Number((streakCfg.tier1Multiplier * streakCfg.tier2Multiplier).toFixed(2));
  const isStreakDefault =
    streakCfg.enabled === DEFAULT_WIN_STREAK_CONFIG.enabled &&
    streakCfg.tier1Threshold === DEFAULT_WIN_STREAK_CONFIG.tier1Threshold &&
    streakCfg.tier1Multiplier === DEFAULT_WIN_STREAK_CONFIG.tier1Multiplier &&
    streakCfg.tier2Threshold === DEFAULT_WIN_STREAK_CONFIG.tier2Threshold &&
    streakCfg.tier2Multiplier === DEFAULT_WIN_STREAK_CONFIG.tier2Multiplier;

  const patchWinStreak = (patch: Partial<WinStreakConfig>) => {
    if (rulesReadOnly) return;
    patchSettings({
      winStreak: normalizeWinStreakConfig({ ...streakCfg, ...patch }),
    });
  };

  const globalSettingsSection = (
    <div
      style={{
        padding: isSetup ? 16 : 12,
        borderRadius: 14,
        background: 'rgba(255,255,255,0.035)',
        border: '1px solid var(--accent-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: isSetup ? 13 : 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: fs(13, 17), fontWeight: 700, color: 'var(--accent)' }}>
          <Clock size={fs(14, 17)} /> 全局
        </span>
        <span style={{ fontSize: fs(10, 13), color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          {matchSettings.mode === 'free'
            ? '自由模式（无积分/无限时）'
            : `定局 第 ${Math.min(seriesRoundIndex, matchSettings.seriesLength)}/${matchSettings.seriesLength} 局`}
        </span>
      </div>

      {/* 模式与局数 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)' }}>模式与局数（单机与联机统一）</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: isSetup ? 8 : 5 }}>
          <button
            type="button"
            disabled={rulesReadOnly}
            className={`lab-chip ${matchSettings.mode === 'free' ? 'active' : ''}`}
            onClick={() => patchSettings({ mode: 'free', turnTimerSeconds: 0 })}
          >
            自由
          </button>
          {([6, 12, 18, 24] as SeriesLength[]).map((len) => (
            <button
              key={len}
              type="button"
              disabled={rulesReadOnly}
              className={`lab-chip ${matchSettings.mode === 'series' && matchSettings.seriesLength === len ? 'active' : ''}`}
              style={{ fontFamily: 'var(--font-mono)' }}
              onClick={() =>
                patchSettings({
                  mode: 'series',
                  seriesLength: len,
                  turnTimerSeconds: matchSettings.turnTimerSeconds === 0 ? 20 : matchSettings.turnTimerSeconds,
                })
              }
            >
              {len}局
            </button>
          ))}
        </div>
      </div>

      {/* 人机智能档位 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)' }}>人机智能</span>
          <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>
            {matchSettings.aiLevel === 'master' ? '蒙特卡洛平行世界推演' : '记牌器 + 配合启发式'}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: isSetup ? 8 : 6 }}>
          {([
            { id: 'advanced', label: '休闲' },
            { id: 'master', label: '进阶' },
          ] as { id: AiLevel; label: string }[]).map((lv) => (
            <button
              key={lv.id}
              type="button"
              disabled={rulesReadOnly}
              className={`lab-chip ${(matchSettings.aiLevel ?? 'advanced') === lv.id ? 'active' : ''}`}
              style={{ justifyContent: 'center', padding: isSetup ? '8px 12px' : '6px 10px', fontSize: fs(12, 14.5) }}
              onClick={() => patchSettings({ aiLevel: lv.id })}
            >
              {lv.label}
            </button>
          ))}
        </div>
      </div>

      {/* 打牌倒计时 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)' }}>打牌时间倒计时</span>
          <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)' }}>地主首手自动 +5s</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: isSetup ? 8 : 5 }}>
          {([0, 15, 20, 30, 45] as TurnTimerSeconds[]).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={rulesReadOnly}
              className={`lab-chip ${matchSettings.turnTimerSeconds === sec ? 'active' : ''}`}
              style={{ fontFamily: 'var(--font-mono)' }}
              onClick={() => patchSettings({ turnTimerSeconds: sec })}
            >
              {sec === 0 ? '不限时' : `${sec}s`}
            </button>
          ))}
        </div>
      </div>

      {/* 基数 & 封顶倍数 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: isSetup ? 10 : 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: fs(10.5, 13), color: 'var(--text-muted)' }}>积分基数</span>
          <select
            className="lab-select"
            disabled={rulesReadOnly}
            value={matchSettings.baseScore}
            onChange={(e) => patchSettings({ baseScore: Number(e.target.value) as MatchSettings['baseScore'] })}
          >
            {[1, 5, 10, 20, 50].map((v) => (
              <option key={v} value={v}>基数 {v}</option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: fs(10.5, 13), color: 'var(--text-muted)' }}>封顶倍数</span>
          <select
            className="lab-select"
            disabled={rulesReadOnly}
            value={matchSettings.multiplierCap}
            onChange={(e) => patchSettings({ multiplierCap: Number(e.target.value) as MultiplierCap })}
          >
            <option value={32}>32 倍封顶</option>
            <option value={64}>64 倍封顶</option>
            <option value={128}>128 倍封顶</option>
            <option value={256}>256 倍封顶</option>
            <option value={0}>无封顶</option>
          </select>
        </div>
      </div>

      {/* 连胜翻倍机制 */}
      <div
        style={{
          padding: isSetup ? '11px 14px' : '9px 10px',
          borderRadius: 11,
          background: streakCfg.enabled ? 'rgba(255, 209, 102, 0.055)' : 'rgba(255,255,255,0.025)',
          border: `1px solid ${streakCfg.enabled ? 'rgba(255, 209, 102, 0.24)' : 'rgba(255,255,255,0.08)'}`,
          display: 'flex',
          flexDirection: 'column',
          gap: isSetup ? 9 : 7,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Flame size={fs(13, 16)} color={streakCfg.enabled ? '#ffad42' : 'var(--text-dim)'} />
            <span style={{ fontSize: fs(11.5, 14), fontWeight: 700, color: 'var(--text-main)' }}>连胜翻倍</span>
            {streakCfg.enabled && (
              <span
                style={{
                  fontSize: fs(9.5, 11.5),
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: 999,
                  background: 'rgba(255, 209, 102, 0.16)',
                  color: '#ffd166',
                }}
              >
                {streakCfg.tier1Threshold}/{streakCfg.tier2Threshold}连 · ×{streakCfg.tier1Multiplier}/×{streakTotalMax}
              </span>
            )}
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {!rulesReadOnly && !isStreakDefault && (
              <button
                type="button"
                className="lab-chip"
                style={{ padding: isSetup ? '3px 9px' : '2px 7px', fontSize: fs(9.5, 11.5) }}
                onClick={() => patchSettings({ winStreak: { ...DEFAULT_WIN_STREAK_CONFIG } })}
                title="恢复默认 3/5 连胜 · ×2/×4"
              >
                <RotateCcw size={fs(9.5, 11)} />
                <span>默认</span>
              </button>
            )}
            <button
              type="button"
              disabled={rulesReadOnly}
              className={`lab-chip ${streakCfg.enabled ? 'active' : ''}`}
              style={{ padding: isSetup ? '3px 10px' : '2px 8px', fontSize: fs(10, 12) }}
              onClick={() => patchWinStreak({ enabled: !streakCfg.enabled })}
            >
              {streakCfg.enabled ? '已开启' : '已关闭'}
            </button>
          </div>
        </div>

        {streakCfg.enabled && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: isSetup ? '1fr 1fr' : '1fr', gap: isSetup ? 10 : 7 }}>
              {/* 一档 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-muted)', whiteSpace: 'nowrap', minWidth: isSetup ? 34 : 30 }}>
                  一档
                </span>
                <select
                  className="lab-select"
                  style={{ flex: 1, minWidth: 0, padding: isSetup ? '5px 8px' : '4px 6px', fontSize: fs(10.5, 12.5) }}
                  disabled={rulesReadOnly}
                  value={streakCfg.tier1Threshold}
                  onChange={(e) => {
                    const nextT1 = Number(e.target.value) as WinStreakConfig['tier1Threshold'];
                    patchWinStreak({
                      tier1Threshold: nextT1,
                      tier2Threshold: Math.max(nextT1 + 1, streakCfg.tier2Threshold) as WinStreakConfig['tier2Threshold'],
                    });
                  }}
                >
                  {[2, 3, 4].map((v) => (
                    <option key={v} value={v}>满 {v} 连胜</option>
                  ))}
                </select>
                <select
                  className="lab-select"
                  style={{ width: isSetup ? 82 : 70, padding: isSetup ? '5px 8px' : '4px 6px', fontSize: fs(10.5, 12.5) }}
                  disabled={rulesReadOnly}
                  value={streakCfg.tier1Multiplier}
                  onChange={(e) => patchWinStreak({ tier1Multiplier: Number(e.target.value) as WinStreakMultiplierOption })}
                >
                  {[1.5, 2, 3].map((v) => (
                    <option key={v} value={v}>×{v}</option>
                  ))}
                </select>
              </div>

              {/* 二档 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: fs(10, 12.5), color: 'var(--text-muted)', whiteSpace: 'nowrap', minWidth: isSetup ? 34 : 30 }}>
                  二档
                </span>
                <select
                  className="lab-select"
                  style={{ flex: 1, minWidth: 0, padding: isSetup ? '5px 8px' : '4px 6px', fontSize: fs(10.5, 12.5) }}
                  disabled={rulesReadOnly}
                  value={streakCfg.tier2Threshold}
                  onChange={(e) => patchWinStreak({ tier2Threshold: Number(e.target.value) as WinStreakConfig['tier2Threshold'] })}
                >
                  {[3, 4, 5, 6, 7]
                    .filter((v) => v > streakCfg.tier1Threshold)
                    .map((v) => (
                      <option key={v} value={v}>满 {v} 连胜</option>
                    ))}
                </select>
                <select
                  className="lab-select"
                  style={{ width: isSetup ? 82 : 70, padding: isSetup ? '5px 8px' : '4px 6px', fontSize: fs(10.5, 12.5) }}
                  disabled={rulesReadOnly}
                  value={streakCfg.tier2Multiplier}
                  onChange={(e) => patchWinStreak({ tier2Multiplier: Number(e.target.value) as WinStreakMultiplierOption })}
                >
                  {[1.5, 2, 3].map((v) => (
                    <option key={v} value={v}>再×{v}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ fontSize: fs(9.5, 12), color: 'var(--text-dim)', lineHeight: 1.45 }}>
              先达成 {streakCfg.tier1Threshold} / {streakCfg.tier2Threshold} 连胜，从<strong style={{ color: 'var(--text-muted)' }}>下一局赢球起</strong>生效（最高 ×{streakTotalMax}）；输家仍只扣本局原场分，赢家连胜加分纳入本局封顶倍数截断。
            </div>
          </>
        )}
      </div>

      <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-dim)', lineHeight: 1.5 }}>
        倍率规则：四炸 / 双王炸 / 春天·反春 <strong style={{ color: 'var(--text-muted)' }}>×2</strong> · 五炸 / 三王炸 <strong style={{ color: 'var(--text-muted)' }}>×3</strong> · 四王炸 <strong style={{ color: 'var(--text-muted)' }}>×4</strong>
      </div>

      {/* 当前积分概况 */}
      {matchSettings.mode === 'series' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: fs(11, 13.5), color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Trophy size={fs(11, 14)} color="#ffd166" /> 当前场积分
            </span>
            {!rulesReadOnly && (
              <button className="btn-danger" style={{ padding: isSetup ? '4px 11px' : '2px 8px', fontSize: fs(10.5, 12.5) }} onClick={onResetScores}>
                <Trash2 size={fs(10, 12)} /> 清零
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: isSetup ? 8 : 6 }}>
            {gameState.players.map((p, idx) => {
              const sc = sessionScores[idx] ?? 0;
              const streak = sessionStreaks[idx] ?? 0;
              const streakMult = getWinStreakMultiplier(streak, streakCfg);
              return (
                <div
                  key={p.id}
                  style={{
                    padding: isSetup ? '9px 8px' : '6px 6px',
                    borderRadius: 9,
                    background: 'rgba(255,255,255,0.04)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: fs(10, 12.5), color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.name.replace(/^.*?·\s*/, '')}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: fs(13.5, 18), fontWeight: 800, color: sc < 0 ? '#e59f9f' : '#ffd166' }}>
                    {sc > 0 ? `+${sc}` : sc}
                  </div>
                  <div style={{ fontSize: fs(9.5, 12), color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                    {sessionWins[idx] ?? 0}胜 · {sessionBombs[idx] ?? 0}炸
                  </div>
                  {streakCfg.enabled && streak >= 2 && (
                    <div
                      style={{
                        marginTop: 3,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 2,
                        padding: '1px 6px',
                        borderRadius: 999,
                        fontSize: fs(9, 11),
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        background: streakMult > 1 ? 'rgba(255, 196, 61, 0.2)' : 'rgba(255, 152, 66, 0.14)',
                        color: streakMult > 1 ? '#ffd166' : '#ffb870',
                      }}
                    >
                      🔥{streak}
                      {streakMult > 1 ? ` ×${streakMult}` : ''}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  // 实时计算与经典原版（54张）的差异气泡（复用公共 helper，保证与牌桌右侧词条板一致）
  const classicDiffs = computeClassicDiffs(deckConfig, ruleConfig);

  const classicDiffBanner = (
    <div
      style={{
        padding: isSetup ? '11px 16px' : '8px 10px',
        borderRadius: 12,
        background:
          classicDiffs.length === 0
            ? 'rgba(91, 194, 151, 0.09)'
            : 'linear-gradient(135deg, rgba(216,183,116,0.12), rgba(255,255,255,0.025))',
        border: `1px solid ${
          classicDiffs.length === 0
            ? 'rgba(91, 194, 151, 0.34)'
            : 'var(--accent-border)'
        }`,
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: isSetup ? 8 : 6,
      }}
    >
      <span
        style={{
          fontSize: fs(11, 14),
          fontWeight: 700,
          color: classicDiffs.length === 0 ? '#9ce8c7' : 'var(--accent)',
          whiteSpace: 'nowrap',
          marginRight: 2,
        }}
      >
        {classicDiffs.length === 0 ? '与原版一致' : '改动'}
      </span>
      {classicDiffs.length === 0 ? (
        <span style={{ fontSize: fs(11.5, 14), color: 'var(--text-muted)' }}>
          当前为标准 54 张经典斗地主，无额外改动
        </span>
      ) : (
        classicDiffs.map((d, idx) => (
          <span
            key={idx}
            style={{
              fontSize: fs(10.5, 13.5),
              fontWeight: d.kind === 'neutral' ? 500 : 600,
              padding: isSetup ? '3px 11px' : '2px 8px',
              borderRadius: 999,
              background:
                d.kind === 'deck'
                  ? 'rgba(125, 180, 248, 0.18)'
                  : d.kind === 'accent'
                  ? 'rgba(246, 195, 125, 0.18)'
                  : 'transparent',
              border: `1px solid ${
                d.kind === 'deck'
                  ? 'rgba(125, 180, 248, 0.42)'
                  : d.kind === 'accent'
                  ? 'rgba(246, 195, 125, 0.42)'
                  : 'rgba(255, 255, 255, 0.12)'
              }`,
              color:
                d.kind === 'deck'
                  ? '#bfd9ff'
                  : d.kind === 'accent'
                  ? '#f7d598'
                  : 'var(--text-muted)',
              whiteSpace: 'nowrap',
            }}
          >
            {d.text}
          </span>
        ))
      )}
    </div>
  );

  const presetBar = (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: isSetup ? 8 : 6 }}>
      {builtinPresets.map((p) => {
        const isCurrent = p.id === activePresetId;
        const isOverridden = overriddenBuiltinIds.has(p.id);
        return (
          <button
            key={p.id}
            className={`lab-chip ${isCurrent ? 'active' : ''}`}
            style={{
              borderColor: isCurrent && isActiveDirty ? 'rgba(246, 195, 125, 0.78)' : undefined,
            }}
            title={`${p.description}${isOverridden ? '（已自定义修订）' : ''}${isCurrent && isActiveDirty ? ' · 有未保存改动' : ''}`}
            onClick={() => onApplyPreset(p.deck, p.rules, p.id)}
          >
            <Sparkles size={fs(11, 13)} />
            <span>
              {p.name}
              {isCurrent && isActiveDirty ? ' •' : isOverridden ? ' *' : ''}
            </span>
            <span style={{ fontSize: fs(10, 12), opacity: 0.72, fontFamily: 'var(--font-mono)' }}>{p.badge}</span>
          </button>
        );
      })}

      {customPresets.map((p) => {
        const isCurrent = p.id === activePresetId;
        return (
          <div
            key={p.id}
            className={`lab-chip ${isCurrent ? 'active' : ''}`}
            style={{
              paddingRight: 6,
              borderColor: isCurrent && isActiveDirty ? 'rgba(246, 195, 125, 0.75)' : undefined,
            }}
            title={`${p.description}${isCurrent && isActiveDirty ? '（已修改，未更新）' : ''}`}
          >
            <button
              type="button"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                font: 'inherit',
                cursor: 'pointer',
              }}
              onClick={() => onApplyPreset(p.deck, p.rules, p.id)}
            >
              <span>
                {p.name}
                {isCurrent && isActiveDirty ? ' •' : ''}
              </span>
              <span style={{ fontSize: fs(10, 12), opacity: 0.78, fontFamily: 'var(--font-mono)' }}>{p.badge}</span>
            </button>
            <button
              type="button"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                borderRadius: '50%',
                width: 15,
                height: 15,
                padding: 0,
                justifyContent: 'center',
                color: 'var(--text-main)',
                cursor: 'pointer',
                marginLeft: 2,
              }}
              title={`删除「${p.name}」`}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteCustomPreset(p.id);
              }}
            >
              <X size={9} />
            </button>
          </div>
        );
      })}

      {/* 修订当前选中的预设（默认 5 套预设和自定义搭配均支持原地覆盖更新） */}
      {activePreset && isActiveDirty && (
        <button
          className="btn-primary"
          style={{ padding: isSetup ? '6px 13px' : '4px 10px', fontSize: fs(11.5, 13.5), gap: 4 }}
          onClick={() => onUpdatePreset(activePreset.id)}
          title={`用当前参数覆盖更新「${activePreset.name}」`}
        >
          <RefreshCw size={fs(11, 13)} />
          <span>更新「{activePreset.name}」</span>
        </button>
      )}
      {activePreset && isActiveBuiltinOverridden && !rulesReadOnly && (
        <button
          className="lab-chip"
          style={{ fontSize: fs(10.5, 13), borderColor: 'rgba(255,255,255,0.2)', color: 'var(--text-muted)' }}
          onClick={() => onResetBuiltinPreset(activePreset.id)}
          title={`将「${activePreset.name}」恢复为出厂默认参数`}
        >
          <RotateCcw size={fs(10, 12)} />
          <span>恢复默认</span>
        </button>
      )}

      {savingPreset ? (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <input
            autoFocus
            className="lab-input"
            style={{ width: isSetup ? 156 : 124, padding: isSetup ? '6px 10px' : '4px 8px', fontSize: fs(12, 14) }}
            placeholder="为当前搭配命名..."
            maxLength={16}
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitPreset();
              if (e.key === 'Escape') {
                setSavingPreset(false);
                setPresetName('');
              }
            }}
          />
          <button
            className="btn-primary"
            style={{ padding: isSetup ? '6px 10px' : '4px 8px', fontSize: fs(11, 13) }}
            disabled={!presetName.trim()}
            onClick={submitPreset}
            title="确认保存"
          >
            <Check size={fs(12, 14)} />
          </button>
          <button
            className="btn-glass"
            style={{ padding: isSetup ? '6px 9px' : '4px 6px', fontSize: fs(11, 13) }}
            onClick={() => {
              setSavingPreset(false);
              setPresetName('');
            }}
            title="取消"
          >
            <X size={fs(12, 14)} />
          </button>
        </div>
      ) : (
        <button
          className="lab-chip"
          style={{ borderStyle: 'dashed', borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
          onClick={() => setSavingPreset(true)}
          title="将当前的纵向牌库 + 横向规则保存为自定义标签"
        >
          <BookmarkPlus size={fs(12, 15)} />
          <span>保存当前搭配</span>
        </button>
      )}

      <button
        className="lab-chip"
        style={{ fontSize: fs(11, 13.5), opacity: 0.92 }}
        onClick={handleCopyPresetsJson}
        title="复制全部预设与自定义搭配 JSON（含已修订的 5 套默认预设）"
      >
        {copiedPresets ? <Check size={fs(11, 13)} color="#5bc297" /> : <Copy size={fs(11, 13)} />}
        <span>{copiedPresets ? '已复制' : '导出JSON'}</span>
      </button>
    </div>
  );

  // ---------------- 全屏居中开局配置大厅 ----------------
  if (isSetup) {
    if (isShort) {
      const hPad = 'max(14px, env(safe-area-inset-left), env(safe-area-inset-right))';
      return (
        <div
          className="setup-lab-modal setup-lab-modal-short"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            display: 'flex',
            flexDirection: 'column',
            background: 'rgba(8, 16, 16, 0.96)',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              maxHeight: '100dvh',
              display: 'flex',
              flexDirection: 'column',
              background: 'rgba(11, 18, 20, 0.98)',
              overflow: 'hidden',
            }}
          >
            {/* 手机横屏：头部与预设栏纳入滚动容器，向下滑时整体翻上去 */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                contain: 'layout paint style',
                willChange: 'scroll-position',
                transform: 'translateZ(0)',
                paddingTop: 'max(10px, env(safe-area-inset-top))',
                paddingBottom: 14,
                paddingLeft: hPad,
                paddingRight: hPad,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  paddingBottom: 10,
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.2 }}>
                      斗地主实验台
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      牌库组块与出牌规则配置（对局中可热切换出牌规则）
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {onReturnToHome && (
                      <button
                        className="btn-glass"
                        style={{ padding: '6px 12px', fontSize: 12.5, fontWeight: 600 }}
                        onClick={onReturnToHome}
                        title="返回游戏选区"
                      >
                        <Home size={14} /> 返回选区
                      </button>
                    )}
                    {canReturnToGame && onReturnToGame && (
                      <button
                        className="btn-glass"
                        style={{
                          padding: '6px 12px',
                          fontSize: 12.5,
                          fontWeight: 600,
                          borderColor: 'var(--accent-border)',
                          color: 'var(--accent)',
                        }}
                        onClick={onReturnToGame}
                        title="返回当前牌桌"
                      >
                        <X size={14} /> 返回牌桌
                      </button>
                    )}
                  </div>
                </div>
                <div>{presetBar}</div>
              </div>

              {classicDiffBanner}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: 16,
                }}
              >
                {verticalAxis}
                {horizontalAxis}
              </div>

              {globalSettingsSection}
            </div>

            {/* 紧凑单行底栏：大幅压低高度，为滚动视窗腾出空间 */}
            <div
              style={{
                flexShrink: 0,
                paddingTop: 7,
                paddingBottom: 'max(7px, env(safe-area-inset-bottom))',
                paddingLeft: hPad,
                paddingRight: hPad,
                borderTop: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'nowrap',
                background: 'rgba(6, 11, 13, 0.94)',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  minWidth: 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <strong style={{ color: 'var(--accent)' }}>{summary.totalCards} 张</strong> ·{' '}
                {deckConfig.suitCount} 花色{deckConfig.extraFaceCards > 0 ? ` + ${deckConfig.extraFaceCards} 花牌` : ''} ·{' '}
                每人 <strong>{summary.activeDeal.handPerPlayer}</strong> / 底牌 <strong>{summary.activeDeal.bottomCards}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                {canReturnToGame && onReturnToGame && (
                  <button
                    className="btn-glass"
                    style={{ padding: '7px 12px', fontSize: 12.5, whiteSpace: 'nowrap' }}
                    onClick={onReturnToGame}
                  >
                    返回当前牌局
                  </button>
                )}
                <button
                  className="btn-primary"
                  disabled={rulesReadOnly}
                  style={{ padding: '7px 18px', fontSize: 13.5, whiteSpace: 'nowrap' }}
                  onClick={onStartGame}
                >
                  <Play size={14} fill="currentColor" />{' '}
                  {rulesReadOnly ? '等待房主发牌' : canReturnToGame ? '重新发牌' : '启动牌桌并开始发牌'}
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className="setup-lab-modal"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 18,
          background: 'rgba(6, 12, 12, 0.42)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div
          style={{
            width: 'min(1220px, 96vw)',
            maxHeight: '94vh',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 24,
            background: 'var(--glass-bg-strong)',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 32px 80px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
            overflow: 'hidden',
          }}
        >
          {/* 头部：第一行标题 + 右上角大号返回键，第二行完整预设栏 */}
          <div
            style={{
              padding: '20px 28px 15px',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 27, fontWeight: 800, letterSpacing: '0.03em' }}>斗地主实验台</span>
                </div>
                <div style={{ fontSize: 14.5, color: 'var(--text-muted)', marginTop: 5 }}>
                  创新斗地主 · 牌库组块与出牌规则配置（对局中可热切换出牌规则）
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                {onReturnToHome && (
                  <button
                    className="btn-glass"
                    style={{ padding: '10px 20px', fontSize: 15, fontWeight: 600 }}
                    onClick={onReturnToHome}
                    title="返回游戏选区"
                  >
                    <Home size={17} /> 返回选区
                  </button>
                )}
                {canReturnToGame && onReturnToGame && (
                  <button
                    className="btn-glass"
                    style={{ padding: '10px 20px', fontSize: 15, fontWeight: 600, borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
                    onClick={onReturnToGame}
                    title="返回当前牌桌"
                  >
                    <X size={18} /> 返回牌桌
                  </button>
                )}
              </div>
            </div>
            <div>{presetBar}</div>
          </div>

          {/* 差异摘要 + 双栏主体 + 全局放最底部 */}
          <div
            style={{
              padding: '16px 28px 18px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {classicDiffBanner}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: 26,
              }}
            >
              {verticalAxis}
              {horizontalAxis}
            </div>
            {globalSettingsSection}
          </div>

          {/* 底部启动栏 */}
          <div
            style={{
              padding: '16px 28px',
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              background: 'rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ fontSize: 14.5, color: 'var(--text-muted)' }}>
              当前配置：<strong style={{ color: 'var(--accent)' }}>{summary.totalCards} 张</strong> ·{' '}
              {deckConfig.suitCount} 花色{deckConfig.extraFaceCards > 0 ? ` + ${deckConfig.extraFaceCards} 花牌` : ''} · 每人{' '}
              <strong>{summary.activeDeal.handPerPlayer}</strong> 张 / 底牌 <strong>{summary.activeDeal.bottomCards}</strong> 张
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {canReturnToGame && onReturnToGame && (
                <button className="btn-glass" style={{ padding: '12px 24px', fontSize: 15 }} onClick={onReturnToGame}>
                  返回当前牌局
                </button>
              )}
              <button className="btn-primary" disabled={rulesReadOnly} style={{ padding: '12px 32px', fontSize: 16.5 }} onClick={onStartGame}>
                <Play size={18} fill="currentColor" /> {rulesReadOnly ? '等待房主开始发牌' : canReturnToGame ? '按当前配置重新发牌' : '启动牌桌并开始发牌'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- 局中右侧可折叠抽屉 ----------------
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        width: 'min(390px, 92vw)',
        zIndex: 60,
        background: 'var(--glass-bg-strong)',
        borderLeft: '1px solid rgba(255,255,255,0.11)',
        backdropFilter: 'blur(20px)',
        boxShadow: '-20px 0 60px rgba(0,0,0,0.45)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 700 }}>实验调试面板</div>
        <button
          className="btn-glass"
          style={{ padding: '6px 14px', fontSize: 13, fontWeight: 600 }}
          onClick={onClose}
          title="关闭面板返回牌桌"
        >
          <X size={15} /> 返回
        </button>
      </div>

      {/* 子标签栏（联机模式隐藏「批量跑局」单机调试功能） */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMultiplayer ? 'repeat(3, 1fr)' : 'repeat(4, 1fr)',
          gap: 4,
          padding: '8px 12px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        {[
          { id: 'matrix', label: '牌库规则', icon: <SlidersHorizontal size={12} /> },
          { id: 'tracker', label: '记牌矩阵', icon: <Layers size={12} /> },
          { id: 'log', label: '出牌日志', icon: <History size={12} /> },
          ...(!isMultiplayer
            ? [{ id: 'sim', label: '批量跑局', icon: <BarChart3 size={12} /> }]
            : []),
        ].map((t) => (
          <button
            key={t.id}
            className={`lab-chip ${subTab === t.id ? 'active' : ''}`}
            style={{ justifyContent: 'center', padding: '6px 4px', fontSize: 11 }}
            onClick={() => setSubTab(t.id as typeof subTab)}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {subTab === 'matrix' && (
          <>
            {rulesReadOnly ? (
              <div
                style={{
                  fontSize: 11.5,
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'rgba(216,183,116,0.1)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent)',
                }}
              >
                联机模式：牌库、出牌规则与全局设置均以房主为准，当前为只读查看。
              </div>
            ) : (
              presetBar
            )}
            {classicDiffBanner}
            <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />
            {horizontalAxis}
            <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />
            {verticalAxis}
            <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />
            {globalSettingsSection}
            {onReturnToHome && (
              <button
                className="btn-glass"
                style={{ width: '100%', padding: '8px 12px', fontSize: 12.5, fontWeight: 600 }}
                onClick={() => {
                  onClose?.();
                  onReturnToHome();
                }}
              >
                <Home size={13} /> 返回游戏选区
              </button>
            )}
          </>
        )}

        {subTab === 'tracker' && <DiscardMatrixView state={gameState} revealHands={revealHands} />}

        {subTab === 'log' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {gameState.logs.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-dim)', textAlign: 'center', padding: 20 }}>暂无记录</div>
            ) : (
              gameState.logs
                .slice()
                .reverse()
                .map((log) => (
                  <div
                    key={log.id}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 9,
                      fontSize: 11,
                      background:
                        log.kind === 'rule'
                          ? 'var(--accent-soft)'
                          : log.isBomb
                          ? 'var(--crimson-soft)'
                          : 'rgba(255,255,255,0.035)',
                      border: `1px solid ${
                        log.kind === 'rule'
                          ? 'var(--accent-border)'
                          : log.isBomb
                          ? 'rgba(201,74,74,0.35)'
                          : 'rgba(255,255,255,0.06)'
                      }`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-main)' }}>
                      <span>{log.text}</span>
                      <span style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', marginLeft: 6 }}>R{log.round}</span>
                    </div>
                    {log.reason && <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>↳ {log.reason}</div>}
                  </div>
                ))
            )}
          </div>
        )}

        {!isMultiplayer && subTab === 'sim' && (
          <SimulatorPanel
            deckConfig={deckConfig}
            ruleConfig={ruleConfig}
            history={simHistory}
            onAddResult={onAddSimResult}
            onClearHistory={onClearSimHistory}
          />
        )}
      </div>
    </div>
  );
};
