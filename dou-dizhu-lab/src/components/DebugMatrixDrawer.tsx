import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, BookmarkPlus, Check, Clock, Copy, History, Home, Layers, Lock, Play, RefreshCw, RotateCcw, SlidersHorizontal, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import { summarizeDeck } from '../engine/deck';
import { LabPreset } from '../engine/presets';
import {
  BombOrderPreset,
  DeckConfig,
  DualJokerRule,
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
  TriJokerRule,
  TripleMode,
  TurnTimerSeconds,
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
  seriesRoundIndex: number;
  canReturnToGame?: boolean;
  /** 联机客机端规则面板只读，以房主设置为准 */
  rulesReadOnly?: boolean;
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
}> = ({ label, desc, checked, onChange, badge }) => (
  <div className={`lab-toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--text-main)' }}>
        <span>{label}</span>
        {badge && (
          <span
            style={{
              fontSize: 9,
              padding: '1px 5px',
              borderRadius: 4,
              background: 'rgba(255,255,255,0.09)',
              color: 'var(--accent)',
            }}
          >
            {badge}
          </span>
        )}
      </div>
      {desc && <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 2 }}>{desc}</div>}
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
}> = ({ label, value, min, max, disabled, onChange, suffix = '' }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '6px 10px',
      borderRadius: 10,
      background: 'rgba(255,255,255,0.035)',
      border: '1px solid rgba(255,255,255,0.06)',
      opacity: disabled ? 0.52 : 1,
    }}
  >
    <span style={{ fontSize: 12, color: 'var(--text-main)' }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        className="btn-glass"
        style={{ padding: '2px 8px', fontSize: 13, minWidth: 24 }}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, minWidth: 28, textAlign: 'center', fontWeight: 600 }}>
        {value}{suffix}
      </span>
      <button
        className="btn-glass"
        style={{ padding: '2px 8px', fontSize: 13, minWidth: 24 }}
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
  seriesRoundIndex,
  canReturnToGame = false,
  rulesReadOnly = false,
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

  const handleCopyPresetsJson = () => {
    const json = JSON.stringify(customPresets, null, 2);
    navigator.clipboard?.writeText(json).then(() => {
      setCopiedPresets(true);
      window.setTimeout(() => setCopiedPresets(false), 1800);
    }).catch(() => {});
  };
  const isSetup = mode === 'setup';
  const isDeckLocked = !isSetup || rulesReadOnly;
  const summary = summarizeDeck(deckConfig, 3);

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>
          <Layers size={15} /> 纵向轴 · 牌库加料组块
        </div>
        {isDeckLocked ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-dim)' }}>
            <Lock size={11} /> 开局已锁定
          </span>
        ) : (
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>自由组合叠加</span>
        )}
      </div>

      {/* 花色数量 */}
      <div
        style={{
          padding: 10,
          borderRadius: 12,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          opacity: isDeckLocked ? 0.6 : 1,
        }}
      >
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>花色数量（每点配齐对应张数）</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[4, 5].map((sc) => (
            <button
              key={sc}
              disabled={isDeckLocked}
              className={`lab-chip ${deckConfig.suitCount === sc ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center', padding: '7px 10px' }}
              onClick={() => patchDeck({ suitCount: sc as 4 | 5 })}
            >
              <span>{sc} 花色</span>
              {sc === 5 && (
                <span style={{ background: '#faf7f1', borderRadius: 4, padding: '1px 2px', display: 'inline-flex' }}>
                  <SuitGlyph suit="treble" size={12} />
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 新花牌点数（与 J/Q/K 同级） */}
      <div
        style={{
          padding: 10,
          borderRadius: 12,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          opacity: isDeckLocked ? 0.6 : 1,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>新增花牌点数（配齐全部花色）</span>
          <span style={{ fontSize: 10, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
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
              <label style={{ fontSize: 10, color: 'var(--text-dim)' }}>插入位置</label>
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
                  <span style={{ fontSize: 11, color: 'var(--text-dim)', whiteSpace: 'nowrap', flexShrink: 0 }}>花牌 {idx + 1}</span>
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', paddingLeft: 2 }}>王牌自由加料</div>
        <Stepper label="小王" value={deckConfig.smallJokerCount} min={0} max={4} disabled={isDeckLocked} onChange={(v) => patchDeck({ smallJokerCount: v })} suffix=" 张" />
        <Stepper label="大王" value={deckConfig.bigJokerCount} min={0} max={4} disabled={isDeckLocked} onChange={(v) => patchDeck({ bigJokerCount: v })} suffix=" 张" />
        <Stepper label="教皇（新王）" value={deckConfig.colorJokerCount} min={0} max={3} disabled={isDeckLocked} onChange={(v) => patchDeck({ colorJokerCount: v })} suffix=" 张" />

        {/* 王牌大小顺序调整窗口（从小到大） */}
        <div
          style={{
            marginTop: 4,
            padding: '9px 10px',
            borderRadius: 10,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
            opacity: isDeckLocked ? 0.6 : 1,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>王牌大小顺序</span>
            <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>左小 &lt; 中 &lt; 右大</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', alignItems: 'center', gap: 4 }}>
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
                      gap: 4,
                      padding: '6px 4px',
                      borderRadius: 9,
                      background: count > 0 ? 'rgba(250,247,241,0.08)' : 'rgba(255,255,255,0.02)',
                      border: `1px solid ${count > 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)'}`,
                      opacity: count > 0 ? 1 : 0.45,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ background: '#faf7f1', borderRadius: 4, padding: 2, display: 'inline-flex' }}>
                        <SuitGlyph suit="joker" jokerKind={kind} size={13} />
                      </span>
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>{label}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn-glass"
                        style={{ padding: '1px 5px', fontSize: 10 }}
                        disabled={isDeckLocked || idx === 0}
                        onClick={() => swapWith(idx - 1)}
                        title="调小一位"
                      >
                        <ArrowLeft size={10} />
                      </button>
                      <button
                        className="btn-glass"
                        style={{ padding: '1px 5px', fontSize: 10 }}
                        disabled={isDeckLocked || idx === 2}
                        onClick={() => swapWith(idx + 1)}
                        title="调大一位"
                      >
                        <ArrowRight size={10} />
                      </button>
                    </div>
                  </div>
                  {idx < 2 && <span style={{ fontSize: 11, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>&lt;</span>}
                </React.Fragment>
              );
            })}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>
            同时影响单王、同色双王对子、异色双王炸比大小、记牌器排序及 AI 估值。
          </div>
        </div>
      </div>

      {/* 底牌选择 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', paddingLeft: 2 }}>发牌分配（底牌张数）</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          <button
            disabled={isDeckLocked}
            className={`lab-chip ${deckConfig.bottomCardCount === 'auto' ? 'active' : ''}`}
            onClick={() => patchDeck({ bottomCardCount: 'auto' })}
          >
            自动推荐
          </button>
          {summary.dealOptions.map((opt) => (
            <button
              key={opt.bottomCards}
              disabled={isDeckLocked}
              className={`lab-chip ${deckConfig.bottomCardCount === opt.bottomCards ? 'active' : ''}`}
              onClick={() => patchDeck({ bottomCardCount: opt.bottomCards })}
            >
              {opt.handPerPlayer} / {opt.bottomCards}底
            </button>
          ))}
        </div>
      </div>

      {/* 实时牌库数学指标卡 */}
      <div
        style={{
          padding: 11,
          borderRadius: 12,
          background: 'linear-gradient(145deg, rgba(216,183,116,0.11), rgba(255,255,255,0.02))',
          border: '1px solid var(--accent-border)',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
        }}
      >
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>总牌数</div>
          <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
            {summary.totalCards}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>每人 / 底牌</div>
          <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)', paddingTop: 4 }}>
            {summary.activeDeal.handPerPlayer} / {summary.activeDeal.bottomCards}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>地主手牌</div>
          <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)', paddingTop: 4 }}>
            {summary.activeDeal.landlordTotal} 张
          </div>
        </div>
        <div style={{ gridColumn: 'span 3', display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 10, color: 'var(--text-muted)', paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <span>普通牌 {summary.normalCards}</span>
          <span>王牌 {summary.jokerCards}</span>
          <span>最长顺 {summary.maxStraightLen}连</span>
          <span>同点上限 {summary.maxSameRankCount}</span>
          {summary.hasTriJokerPotential && <span style={{ color: '#f3b7b7' }}>可凑三色王炸</span>}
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: rulesReadOnly ? 0.62 : 1, pointerEvents: rulesReadOnly ? 'none' : 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>
          <SlidersHorizontal size={15} /> 横向轴 · 出牌规则限制
        </div>
        <span style={{ fontSize: 10, color: rulesReadOnly ? 'var(--text-dim)' : 'var(--emerald-ok)' }}>
          {rulesReadOnly ? '房主控制（只读）' : '支持局中热切换'}
        </span>
      </div>

      {/* 顺子与连对 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 4 }}>顺子起算</div>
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
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 4 }}>连对起算</div>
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
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 4 }}>飞机起连</div>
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

      {/* 三张 & 飞机（统一跟随三张带牌规则） */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>三张与飞机带牌限制</span>
          <span style={{ fontSize: 9.5, color: 'var(--accent)', opacity: 0.85 }}>飞机始终跟随三张规则</span>
        </div>
        <select
          className="lab-select"
          value={ruleConfig.tripleMode}
          onChange={(e) => patchRule({ tripleMode: e.target.value as TripleMode })}
        >
          <option value="free-or-pair">可不带 / 可带对（禁带单）</option>
          <option value="pair-only">必须带对子（禁不带 / 带单）</option>
          <option value="free-or-single-or-pair">原版（不带 / 带单 / 带对）</option>
        </select>
      </div>

      {/* 四张 & 五花 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <SwitchRow
          label="四张直接算炸弹"
          desc="关闭后纯四张不能单出，必须带牌"
          checked={ruleConfig.fourAsBomb}
          onChange={(v) => patchRule({ fourAsBomb: v })}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: 6, alignItems: 'end' }}>
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 4 }}>四张带牌模式</div>
            <select
              className="lab-select"
              value={ruleConfig.fourAttachMode}
              onChange={(e) => patchRule({ fourAttachMode: e.target.value as FourAttachMode })}
            >
              <option value="two-singles-or-two-pairs">4+2单 或 4+2对</option>
              <option value="two-singles-or-one-pair">4+2单 或 4+1对 (6张)</option>
              <option value="two-pairs-only">严格：仅 4+2对</option>
              <option value="one-or-two-singles-or-two-pairs">宽松：4+1/2单 或 2对</option>
              <option value="none">禁止四带牌</option>
            </select>
          </div>
          <SwitchRow
            label="五花炸"
            checked={ruleConfig.fiveCardBombEnabled}
            onChange={(v) => patchRule({ fiveCardBombEnabled: v })}
          />
        </div>
      </div>

      {/* 炸弹阶梯 & 王炸边界 */}
      <div
        style={{
          padding: 10,
          borderRadius: 12,
          background: 'rgba(201, 74, 74, 0.06)',
          border: '1px solid rgba(201, 74, 74, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 600, color: '#f3b7b7' }}>炸弹阶梯与多王硬边界</div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
          注：同色双王永远为普通对子；三张杂色王（如2大+1小）绝不算王炸。
        </div>
        <select
          className="lab-select"
          value={ruleConfig.bombOrder}
          onChange={(e) => patchRule({ bombOrder: e.target.value as BombOrderPreset })}
        >
          <option value="five>tri-joker>dual-joker>four">五花 &gt; 三色王 &gt; 双色王 &gt; 四炸</option>
          <option value="tri-joker>five>dual-joker>four">三色王 &gt; 五花 &gt; 双色王 &gt; 四炸</option>
          <option value="five>four>tri-joker>dual-joker">五花 &gt; 四炸 &gt; 三色王 &gt; 双色王</option>
          <option value="dual-joker>four">经典：王炸 &gt; 四炸</option>
        </select>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 3 }}>双色王炸范围</div>
            <select
              className="lab-select"
              value={ruleConfig.dualJokerRule}
              onChange={(e) => patchRule({ dualJokerRule: e.target.value as DualJokerRule })}
            >
              <option value="any-distinct-pair">任意异色双王</option>
              <option value="classic-only">仅小王 + 大王</option>
            </select>
          </div>
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 3 }}>三色全异色王</div>
            <select
              className="lab-select"
              value={ruleConfig.triJokerRule}
              onChange={(e) => patchRule({ triJokerRule: e.target.value as TriJokerRule })}
            >
              <option value="all-distinct-only">算三色王炸</option>
              <option value="off">关闭</option>
            </select>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 3 }}>四王炸（待斟酌预留）</div>
          <select
            className="lab-select"
            value={ruleConfig.quadJokerRule}
            onChange={(e) => patchRule({ quadJokerRule: e.target.value as QuadJokerRule })}
          >
            <option value="off">关闭</option>
            <option value="all-distinct">仅全异色 4 王算炸</option>
            <option value="any-four">任意 4 王算炸</option>
          </select>
        </div>
      </div>

      {/* 流程选项 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <SwitchRow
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

  const globalSettingsSection = (
    <div
      style={{
        padding: 12,
        borderRadius: 14,
        background: 'rgba(255,255,255,0.035)',
        border: '1px solid var(--accent-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>
          <Clock size={14} /> 全局设置与积分
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          {matchSettings.mode === 'free'
            ? '自由模式（无积分/无限时）'
            : `定局 第 ${Math.min(seriesRoundIndex, matchSettings.seriesLength)}/${matchSettings.seriesLength} 局`}
        </span>
      </div>

      {/* 模式与局数 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>模式与局数（单机与联机统一）</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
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

      {/* 打牌倒计时 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>打牌时间倒计时</span>
          <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>地主首手自动 +5s</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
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
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>积分基数</span>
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
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>封顶倍数</span>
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

      <div style={{ fontSize: 10, color: 'var(--text-dim)', lineHeight: 1.45 }}>
        倍率规则：四炸 / 双王炸 / 春天·反春 <strong style={{ color: 'var(--text-muted)' }}>×2</strong> · 五炸 / 三王炸 <strong style={{ color: 'var(--text-muted)' }}>×3</strong> · 四王炸 <strong style={{ color: 'var(--text-muted)' }}>×4</strong>
      </div>

      {/* 当前积分概况 */}
      {matchSettings.mode === 'series' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Trophy size={11} color="#ffd166" /> 当前场积分
            </span>
            {!rulesReadOnly && (
              <button className="btn-danger" style={{ padding: '2px 8px', fontSize: 10.5 }} onClick={onResetScores}>
                <Trash2 size={10} /> 清零
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {gameState.players.map((p, idx) => {
              const sc = sessionScores[idx] ?? 0;
              return (
                <div
                  key={p.id}
                  style={{
                    padding: '6px 6px',
                    borderRadius: 9,
                    background: 'rgba(255,255,255,0.04)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.name.replace(/^.*?·\s*/, '')}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13.5, fontWeight: 800, color: sc < 0 ? '#e59f9f' : '#ffd166' }}>
                    {sc > 0 ? `+${sc}` : sc}
                  </div>
                  <div style={{ fontSize: 9.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                    {sessionWins[idx] ?? 0}胜 · {sessionBombs[idx] ?? 0}炸
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const presetBar = (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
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
            <Sparkles size={11} />
            <span>
              {p.name}
              {isCurrent && isActiveDirty ? ' •' : isOverridden ? ' *' : ''}
            </span>
            <span style={{ fontSize: 10, opacity: 0.72, fontFamily: 'var(--font-mono)' }}>{p.badge}</span>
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
              <span style={{ fontSize: 10, opacity: 0.78, fontFamily: 'var(--font-mono)' }}>{p.badge}</span>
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
          style={{ padding: '4px 10px', fontSize: 11.5, gap: 4 }}
          onClick={() => onUpdatePreset(activePreset.id)}
          title={`用当前参数覆盖更新「${activePreset.name}」`}
        >
          <RefreshCw size={11} />
          <span>更新「{activePreset.name}」</span>
        </button>
      )}
      {activePreset && isActiveBuiltinOverridden && (
        <button
          className="lab-chip"
          style={{ fontSize: 10.5, borderColor: 'rgba(255,255,255,0.2)', color: 'var(--text-muted)' }}
          onClick={() => onResetBuiltinPreset(activePreset.id)}
          title={`将「${activePreset.name}」恢复为出厂默认参数`}
        >
          <RotateCcw size={10} />
          <span>恢复默认</span>
        </button>
      )}

      {savingPreset ? (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <input
            autoFocus
            className="lab-input"
            style={{ width: 124, padding: '4px 8px', fontSize: 12 }}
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
            style={{ padding: '4px 8px', fontSize: 11 }}
            disabled={!presetName.trim()}
            onClick={submitPreset}
            title="确认保存"
          >
            <Check size={12} />
          </button>
          <button
            className="btn-glass"
            style={{ padding: '4px 6px', fontSize: 11 }}
            onClick={() => {
              setSavingPreset(false);
              setPresetName('');
            }}
            title="取消"
          >
            <X size={12} />
          </button>
        </div>
      ) : (
        <button
          className="lab-chip"
          style={{ borderStyle: 'dashed', borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
          onClick={() => setSavingPreset(true)}
          title="将当前的纵向牌库 + 横向规则保存为自定义标签"
        >
          <BookmarkPlus size={12} />
          <span>保存当前搭配</span>
        </button>
      )}

      {customPresets.length > 0 && (
        <button
          className="lab-chip"
          style={{ fontSize: 11, opacity: 0.85 }}
          onClick={handleCopyPresetsJson}
          title="复制全部自定义搭配 JSON（可发给别人导入或发给开发者设为默认预设）"
        >
          {copiedPresets ? <Check size={11} color="#5bc297" /> : <Copy size={11} />}
          <span>{copiedPresets ? '已复制' : '导出JSON'}</span>
        </button>
      )}
    </div>
  );

  // ---------------- 全屏居中开局配置大厅 ----------------
  if (isSetup) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          background: 'rgba(6, 12, 12, 0.42)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div
          style={{
            width: 'min(980px, 100%)',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 22,
            background: 'var(--glass-bg-strong)',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 32px 80px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
            overflow: 'hidden',
          }}
        >
          {/* 头部：第一行标题 + 右上角大号返回键，第二行完整预设栏 */}
          <div
            style={{
              padding: '16px 22px 12px',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 19, fontWeight: 700, letterSpacing: '0.02em' }}>斗地主改良实验台</span>
                  <span
                    style={{
                      fontSize: 10,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'var(--accent-soft)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--accent)',
                      fontWeight: 600,
                    }}
                  >
                    STAGE 1 · 纵横二维配置
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  左侧纵向组合牌库组块（开局锁定），右侧横向勾选规则限制（对局中可随时热切换）
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                {onReturnToHome && (
                  <button
                    className="btn-glass"
                    style={{ padding: '8px 16px', fontSize: 13.5, fontWeight: 600 }}
                    onClick={onReturnToHome}
                    title="返回游戏选区"
                  >
                    <Home size={15} /> 返回选区
                  </button>
                )}
                {canReturnToGame && onReturnToGame && (
                  <button
                    className="btn-glass"
                    style={{ padding: '8px 16px', fontSize: 13.5, fontWeight: 600, borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
                    onClick={onReturnToGame}
                    title="返回当前牌桌"
                  >
                    <X size={16} /> 返回牌桌
                  </button>
                )}
              </div>
            </div>
            <div>{presetBar}</div>
          </div>

          {/* 纵横双栏主体 + 全局设置 */}
          <div
            style={{
              padding: '16px 24px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {globalSettingsSection}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: 22,
              }}
            >
              {verticalAxis}
              {horizontalAxis}
            </div>
          </div>

          {/* 底部启动栏 */}
          <div
            style={{
              padding: '14px 24px',
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              background: 'rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              当前配置：<strong style={{ color: 'var(--accent)' }}>{summary.totalCards} 张</strong> ·{' '}
              {deckConfig.suitCount} 花色{deckConfig.extraFaceCards > 0 ? ` + ${deckConfig.extraFaceCards} 花牌` : ''} · 每人{' '}
              <strong>{summary.activeDeal.handPerPlayer}</strong> 张 / 底牌 <strong>{summary.activeDeal.bottomCards}</strong> 张
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {canReturnToGame && onReturnToGame && (
                <button className="btn-glass" style={{ padding: '10px 20px', fontSize: 13 }} onClick={onReturnToGame}>
                  返回当前牌局
                </button>
              )}
              <button className="btn-primary" style={{ padding: '10px 28px', fontSize: 14 }} onClick={onStartGame}>
                <Play size={16} fill="currentColor" /> {canReturnToGame ? '按当前配置重新发牌' : '启动牌桌并开始发牌'}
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

      {/* 子标签栏 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 4,
          padding: '8px 12px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        {[
          { id: 'matrix', label: '纵横规则', icon: <SlidersHorizontal size={12} /> },
          { id: 'tracker', label: '记牌矩阵', icon: <Layers size={12} /> },
          { id: 'log', label: '出牌日志', icon: <History size={12} /> },
          { id: 'sim', label: '批量跑局', icon: <BarChart3 size={12} /> },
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
            {globalSettingsSection}
            {onReturnToHome && (
              <button
                className="btn-glass"
                style={{ width: '100%', padding: '7px 12px', fontSize: 12 }}
                onClick={() => {
                  onClose?.();
                  onReturnToHome();
                }}
              >
                <Home size={13} /> 返回游戏选区
              </button>
            )}
            <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />
            {horizontalAxis}
            <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />
            {verticalAxis}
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

        {subTab === 'sim' && (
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
