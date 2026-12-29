import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CornerDownRight,
  Folder,
  HardDrive,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { reconstructReplayState } from '../engine/gameEngine';
import { MatchRecord } from '../engine/types';
import { formatBytes } from '../utils/matchStore';
import { computeClassicDiffs } from '../utils/ruleDiffs';

interface ReplayModalProps {
  records: MatchRecord[];
  totalBytes: number;
  storage: 'disk' | 'indexeddb' | 'local';
  loading: boolean;
  canSaveCurrent: boolean;
  onSaveCurrent: () => void;
  onRefresh: () => void;
  onSelectReplay: (record: MatchRecord) => void;
  onRematch: (record: MatchRecord) => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
  onClose: () => void;
}

interface DerivedMatchMeta {
  landlordId: number | null;
  landlordLabel: string;
  youWon: boolean | null;
  youRole: '地主' | '农民' | null;
  totalBombs: number;
  winnerText: string;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return iso;
  }
}

/** 归一化牌型名称，避免统计里出现「对A / 对4 / 对Q」碎片 */
function normalizePatternCategory(raw: string): string {
  if (/^对(?![于])/.test(raw) || raw === '对子') return '对子';
  if (raw.startsWith('三带一')) return '三带一';
  if (raw.startsWith('三带对')) return '三带对';
  if (raw.startsWith('纯三张') || raw === '三张') return '三张';
  if (raw.startsWith('四带')) return '四带';
  if (raw.startsWith('飞机')) return '飞机';
  if (raw.startsWith('连对')) return '连对';
  if (raw.startsWith('顺子')) return '顺子';
  if (raw.includes('炸')) return '炸弹';
  if (raw.startsWith('单')) return '单张';
  return raw;
}

function describeConfigSignature(r: MatchRecord): string {
  return JSON.stringify({ d: r.deckConfig, r: r.initialRuleConfig });
}

function deriveMatchMeta(r: MatchRecord): DerivedMatchMeta {
  try {
    const st = reconstructReplayState(r, r.actions.length);
    const landlordId = st.landlordId;
    const landlordLabel =
      landlordId === null ? '未定' : landlordId === 0 ? '你' : landlordId === 1 ? '下家' : '上家';
    const totalBombs = st.players.reduce((s, p) => s + p.bombsUsed, 0);
    const isPaused = r.summary.status === 'paused' || r.summary.winnerId === null;
    if (isPaused) {
      return {
        landlordId,
        landlordLabel,
        youWon: null,
        youRole: landlordId === null ? null : landlordId === 0 ? '地主' : '农民',
        totalBombs,
        winnerText: '暂停',
      };
    }
    const youIsLandlord = landlordId === 0;
    const youWon = youIsLandlord ? r.summary.winnerIsLandlord : !r.summary.winnerIsLandlord;
    return {
      landlordId,
      landlordLabel,
      youWon,
      youRole: youIsLandlord ? '地主' : '农民',
      totalBombs,
      winnerText: r.summary.winnerIsLandlord ? '地主胜' : '农民胜',
    };
  } catch {
    return {
      landlordId: null,
      landlordLabel: '未定',
      youWon: null,
      youRole: null,
      totalBombs: 0,
      winnerText: r.summary.winnerIsLandlord ? '地主胜' : '农民胜',
    };
  }
}

export const ReplayModal: React.FC<ReplayModalProps> = ({
  records,
  totalBytes,
  storage,
  loading,
  canSaveCurrent,
  onSaveCurrent,
  onRefresh,
  onSelectReplay,
  onRematch,
  onDelete,
  onDeleteAll,
  onClose,
}) => {
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [copiedAll, setCopiedAll] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // 按配置标签名分组
  const groups = useMemo(() => {
    const map = new Map<string, MatchRecord[]>();
    for (const r of records) {
      const key = r.presetName || '未命名搭配';
      const arr = map.get(key);
      if (arr) arr.push(r);
      else map.set(key, [r]);
    }
    return Array.from(map.entries()).map(([tag, items]) => ({ tag, items }));
  }, [records]);

  const filtered = useMemo(() => {
    if (selectedTag === 'ALL') return records;
    return records.filter((r) => (r.presetName || '未命名搭配') === selectedTag);
  }, [records, selectedTag]);

  // 缓存每条记录的实局元数据（地主是谁 / 我方输赢 / 炸弹总数）
  const metaMap = useMemo(() => {
    const map = new Map<string, DerivedMatchMeta>();
    for (const r of filtered) {
      map.set(r.id, deriveMatchMeta(r));
    }
    return map;
  }, [filtered]);

  // 当前选中标签的代表全局规则（仅当选中具体标签时展示专属规则窗格，不在每条记录里重复）
  const tagRuleSummary = useMemo(() => {
    if (selectedTag === 'ALL' || filtered.length === 0) return null;
    const sample = filtered[0];
    const diffs = computeClassicDiffs(sample.deckConfig, sample.initialRuleConfig);
    const sigSet = new Set(filtered.map(describeConfigSignature));
    return {
      sample,
      diffs,
      baselineSig: describeConfigSignature(sample),
      hasMultipleVersions: sigSet.size > 1,
    };
  }, [selectedTag, filtered]);

  const handleExportAll = () => {
    const jsonl = filtered.map((r) => JSON.stringify(r)).join('\n');
    navigator.clipboard
      ?.writeText(jsonl)
      .then(() => {
        setCopiedAll(true);
        window.setTimeout(() => setCopiedAll(false), 1800);
      })
      .catch(() => {});
  };

  // 将当前筛选记录组织成「原件 → 紧跟其下的重打展开列表」树形结构
  const { rootRecords, rematchesByParent } = useMemo(() => {
    const idSet = new Set(filtered.map((r) => r.id));
    const map = new Map<string, MatchRecord[]>();
    const roots: MatchRecord[] = [];
    for (const r of filtered) {
      if (r.rematchOfId && idSet.has(r.rematchOfId)) {
        const list = map.get(r.rematchOfId);
        if (list) list.push(r);
        else map.set(r.rematchOfId, [r]);
      } else {
        roots.push(r);
      }
    }
    map.forEach((list) => list.sort((a, b) => a.playedAt.localeCompare(b.playedAt)));
    return { rootRecords: roots, rematchesByParent: map };
  }, [filtered]);

  // 当前筛选标签的汇总统计（归一化牌型占比）
  const tagAggregate = useMemo(() => {
    if (filtered.length === 0) return null;
    const n = filtered.length;
    const avgRounds = filtered.reduce((s, r) => s + r.summary.totalRounds, 0) / n;
    const finishedRecords = filtered.filter((r) => r.summary.status !== 'paused' && r.summary.winnerId !== null);
    const landlordWins = finishedRecords.filter((r) => r.summary.winnerIsLandlord).length;
    const finishedCount = finishedRecords.length;
    const patternTotals: Record<string, number> = {};
    let totalPatterns = 0;
    for (const r of filtered) {
      for (const [k, v] of Object.entries(r.summary.patternCounts ?? {})) {
        const cat = normalizePatternCategory(k);
        patternTotals[cat] = (patternTotals[cat] ?? 0) + v;
        totalPatterns += v;
      }
    }
    const topPatterns = Object.entries(patternTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({
        name,
        count,
        pct: totalPatterns > 0 ? ((count / totalPatterns) * 100).toFixed(1) : '0.0',
      }));
    return {
      count: n,
      avgRounds: avgRounds.toFixed(1),
      landlordWinRate: finishedCount > 0 ? ((landlordWins / finishedCount) * 100).toFixed(0) : '—',
      topPatterns,
    };
  }, [filtered]);

  const renderOutcomeBadge = (r: MatchRecord) => {
    const isPaused = r.summary.status === 'paused' || r.summary.winnerId === null;
    return (
      <span
        style={{
          fontSize: 12.5,
          fontWeight: 700,
          color: isPaused ? '#f6cf8e' : r.summary.winnerIsLandlord ? '#f5d487' : '#9be8c6',
        }}
      >
        {isPaused ? '暂停' : r.summary.winnerIsLandlord ? '地主胜' : '农民胜'}
      </span>
    );
  };

  const renderRecordCard = (
    r: MatchRecord,
    opts?: {
      isChild?: boolean;
      childIndex?: number;
      orphanRematch?: boolean;
      childCount?: number;
      expanded?: boolean;
      onToggleExpand?: () => void;
    }
  ) => {
    const isChild = Boolean(opts?.isChild);
    const meta = metaMap.get(r.id);
    const differsFromTagRule =
      tagRuleSummary && describeConfigSignature(r) !== tagRuleSummary.baselineSig;
    const youDelta = r.summary.scoreDeltas?.[0];
    const hasScore = typeof youDelta === 'number' && r.summary.status !== 'paused';

    return (
      <div
        key={r.id}
        style={{
          padding: isChild ? '9px 13px' : '11px 14px',
          borderRadius: 12,
          background: isChild ? 'rgba(216,183,116,0.06)' : 'rgba(255,255,255,0.035)',
          border: `1px solid ${isChild ? 'rgba(216,183,116,0.22)' : 'rgba(255,255,255,0.08)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 360px', display: 'flex', flexDirection: 'column', gap: 5 }}>
          {/* 第一行：标签 / 胜负 / 轮次 / 手数 / 时间 / 展开重打 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {isChild && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: 999,
                  background: 'rgba(216,183,116,0.2)',
                  border: '1px solid rgba(216,183,116,0.45)',
                  color: '#f5d487',
                }}
              >
                <CornerDownRight size={10} /> 重打 #{(opts?.childIndex ?? 0) + 1}
              </span>
            )}
            {!isChild && opts?.orphanRematch && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  padding: '1px 7px',
                  borderRadius: 999,
                  background: 'rgba(216,183,116,0.16)',
                  border: '1px solid rgba(216,183,116,0.38)',
                  color: '#f5d487',
                }}
                title="原对局记录已被删除或不在当前筛选内"
              >
                重打自「{r.rematchOfLabel || r.presetName}」
              </span>
            )}
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              {r.presetName}
            </span>
            {renderOutcomeBadge(r)}
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              R{r.summary.totalRounds} · {r.summary.totalPlays}手 · 首炸{r.summary.firstBombRound ?? '—'}
            </span>
            {r.summary.ruleChangeCount > 0 && (
              <span
                style={{
                  fontSize: 10,
                  color: '#f3b778',
                  background: 'rgba(243,183,120,0.14)',
                  padding: '1px 6px',
                  borderRadius: 4,
                }}
              >
                含 {r.summary.ruleChangeCount} 次热切换
              </span>
            )}
            {differsFromTagRule && (
              <span
                style={{
                  fontSize: 10,
                  color: '#bfd9ff',
                  background: 'rgba(125,180,248,0.14)',
                  padding: '1px 6px',
                  borderRadius: 4,
                }}
              >
                旧版参数
              </span>
            )}
            <span style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              {formatTime(r.playedAt)}
            </span>
            {!isChild && (opts?.childCount ?? 0) > 0 && (
              <button
                type="button"
                className="lab-chip"
                style={{
                  padding: '1px 8px',
                  fontSize: 10.5,
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)',
                }}
                onClick={opts?.onToggleExpand}
              >
                {opts?.expanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                <span>
                  {opts?.expanded ? '收起重打' : '展开重打'} ({opts?.childCount})
                </span>
              </button>
            )}
          </div>

          {/* 第二行：单局实用摘要（我方身份与输赢 / 谁是地主 / 炸弹数 / 倍率与分值 / 春天） */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11.5, color: 'var(--text-muted)' }}>
            {meta?.youRole && (
              <span>
                你（<strong style={{ color: meta.youRole === '地主' ? '#f5d487' : 'var(--text-main)' }}>{meta.youRole}</strong>）
                {meta.youWon !== null && (
                  <strong style={{ marginLeft: 3, color: meta.youWon ? '#9be8c6' : '#e5a3a3' }}>
                    {meta.youWon ? '胜' : '负'}
                  </strong>
                )}
              </span>
            )}
            <span>地主：{meta?.landlordLabel ?? '未定'}</span>
            <span>{meta && meta.totalBombs > 0 ? `炸弹×${meta.totalBombs}` : '无炸'}</span>
            {r.summary.isSpring && (
              <span style={{ color: '#ffe09c', fontWeight: 600 }}>
                {r.summary.isSpring === 'spring' ? '春天 ×2' : '反春 ×2'}
              </span>
            )}
            {r.summary.multiplier && r.summary.multiplier > 1 && (
              <span style={{ fontFamily: 'var(--font-mono)' }}>倍数 ×{r.summary.multiplier}</span>
            )}
            {hasScore && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: youDelta! >= 0 ? '#ffd166' : '#e5a3a3',
                }}
              >
                {youDelta! > 0 ? `+${youDelta}` : youDelta}分
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            className="btn-glass"
            style={{
              padding: '6px 12px',
              fontSize: 12,
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
            onClick={() => onRematch(r)}
            title="用同一副牌重新亲手打一遍（重打模式允许悔牌与开透视）"
          >
            <RotateCcw size={12} /> 重打
          </button>
          <button
            className="btn-primary"
            style={{ padding: '6px 14px', fontSize: 12 }}
            onClick={() => onSelectReplay(r)}
          >
            <Play size={12} fill="currentColor" /> 复查回放
          </button>
          <button
            className="btn-glass"
            style={{ padding: '6px 9px', fontSize: 12 }}
            onClick={() => onDelete(r.id)}
            title="删除本条记录"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(10px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))',
        background: 'rgba(6, 12, 12, 0.56)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(940px, 100%)',
          maxHeight: 'min(90vh, 90dvh)',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 20,
          background: 'var(--glass-bg-strong)',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: '0 32px 80px rgba(0,0,0,0.58)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部栏 */}
        <div
          style={{
            padding: '15px 20px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 700 }}>
              <Folder size={17} color="var(--accent)" />
              <span>历史对局与回放中心</span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11,
                color: 'var(--text-muted)',
                marginTop: 3,
              }}
            >
              <HardDrive size={11} />
              <span>
                共 {records.length} 局 · 占用 {formatBytes(totalBytes)} ·{' '}
                {storage === 'disk'
                  ? '本地 match-logs/ 持久化'
                  : storage === 'indexeddb'
                  ? 'IndexedDB 海量本地库（可存数千局）'
                  : '浏览器本地存储'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {canSaveCurrent && (
              <button className="btn-glass" style={{ padding: '6px 11px', fontSize: 12 }} onClick={onSaveCurrent}>
                <Save size={13} /> 保存当前局
              </button>
            )}
            {filtered.length > 0 && (
              <button
                className="btn-glass"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={handleExportAll}
                title="复制当前筛选牌谱（JSONL 格式，方便发回电脑复盘）"
              >
                {copiedAll ? <Check size={13} color="#5bc297" /> : <Copy size={13} />}
                <span>{copiedAll ? '已复制' : '导出JSONL'}</span>
              </button>
            )}
            {records.length > 0 &&
              (confirmClearAll ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <button
                    className="btn-danger"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={() => {
                      setConfirmClearAll(false);
                      onDeleteAll();
                    }}
                    title="彻底清空全部历史记录（不可恢复）"
                  >
                    <Trash2 size={13} /> 确认清空({records.length})
                  </button>
                  <button
                    className="btn-glass"
                    style={{ padding: '6px 9px', fontSize: 12 }}
                    onClick={() => setConfirmClearAll(false)}
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  className="btn-danger"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  onClick={() => setConfirmClearAll(true)}
                  title="一键清空全部历史对局记录"
                >
                  <Trash2 size={13} /> 清空全部
                </button>
              ))}
            <button className="btn-glass" style={{ padding: '6px 10px', fontSize: 12 }} onClick={onRefresh} title="刷新列表">
              <RefreshCw size={13} />
            </button>
            <button className="btn-glass" style={{ padding: '6px 9px' }} onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        {/* 标签分组筛选栏 */}
        <div
          style={{
            padding: '10px 20px',
            borderBottom: '1px solid rgba(255,255,255,0.07)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            alignItems: 'center',
          }}
        >
          <button
            className={`lab-chip ${selectedTag === 'ALL' ? 'active' : ''}`}
            onClick={() => setSelectedTag('ALL')}
          >
            全部 ({records.length})
          </button>
          {groups.map((g) => (
            <button
              key={g.tag}
              className={`lab-chip ${selectedTag === g.tag ? 'active' : ''}`}
              onClick={() => setSelectedTag(g.tag)}
            >
              <span>{g.tag}</span>
              <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.78 }}>({g.items.length})</span>
            </button>
          ))}
        </div>

        {/* 当前选中标签的汇总统计 + 专属全局规则窗格（不在每条记录里重复写规则） */}
        {tagAggregate && (
          <div
            style={{
              margin: '12px 20px 0',
              padding: '11px 14px',
              borderRadius: 12,
              background: 'rgba(216,183,116,0.08)',
              border: '1px solid var(--accent-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 12 }}>
              <span>
                筛选：<strong style={{ color: 'var(--accent)' }}>{selectedTag === 'ALL' ? '全部配置' : selectedTag}</strong>
              </span>
              <span>
                局数：<strong style={{ fontFamily: 'var(--font-mono)' }}>{tagAggregate.count}</strong>
              </span>
              <span>
                平均轮次：<strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{tagAggregate.avgRounds}</strong>
              </span>
              <span>
                地主胜率：<strong style={{ fontFamily: 'var(--font-mono)' }}>{tagAggregate.landlordWinRate}%</strong>
              </span>
            </div>

            {tagRuleSummary && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 6,
                  paddingTop: 6,
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  fontSize: 11,
                }}
              >
                <span style={{ color: 'var(--accent)', fontWeight: 700, marginRight: 2 }}>
                  全局规则 · {tagRuleSummary.sample.summary.deckTotal}张
                </span>
                {tagRuleSummary.diffs.length === 0 ? (
                  <span style={{ color: 'var(--text-muted)' }}>标准 54 张经典斗地主</span>
                ) : (
                  tagRuleSummary.diffs.map((d, idx) => (
                    <span
                      key={idx}
                      style={{
                        fontSize: 10.5,
                        fontWeight: d.kind === 'neutral' ? 500 : 600,
                        padding: '1px 8px',
                        borderRadius: 999,
                        background:
                          d.kind === 'deck'
                            ? 'rgba(125, 180, 248, 0.16)'
                            : d.kind === 'accent'
                            ? 'rgba(246, 195, 125, 0.16)'
                            : 'transparent',
                        border: `1px solid ${
                          d.kind === 'deck'
                            ? 'rgba(125, 180, 248, 0.38)'
                            : d.kind === 'accent'
                            ? 'rgba(246, 195, 125, 0.38)'
                            : 'rgba(255, 255, 255, 0.14)'
                        }`,
                        color:
                          d.kind === 'deck'
                            ? '#bfd9ff'
                            : d.kind === 'accent'
                            ? '#f7d598'
                            : 'var(--text-muted)',
                      }}
                    >
                      {d.text}
                    </span>
                  ))
                )}
                {tagRuleSummary.hasMultipleVersions && (
                  <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>（含参数修订前的历史局）</span>
                )}
              </div>
            )}

            {tagAggregate.topPatterns.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 11 }}>
                <span style={{ color: 'var(--text-dim)' }}>牌型占比：</span>
                {tagAggregate.topPatterns.map((p) => (
                  <span
                    key={p.name}
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: p.name.includes('三') ? 'rgba(246,195,125,0.16)' : 'rgba(255,255,255,0.07)',
                      border: `1px solid ${p.name.includes('三') ? 'rgba(246,195,125,0.38)' : 'rgba(255,255,255,0.1)'}`,
                      color: p.name.includes('三') ? '#f6cf8e' : 'var(--text-main)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {p.name} {p.pct}% ({p.count})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 对局卡片列表（重打记录紧贴原件下方树形展开） */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 20px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {loading ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 40, fontSize: 13 }}>正在读取历史对局…</div>
          ) : rootRecords.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 40, fontSize: 13, lineHeight: 1.7 }}>
              暂无对局记录。<br />
              每打完一局会自动静默保存到本地（也可以点击右上角「保存当前局」手动存档）。
            </div>
          ) : (
            rootRecords.map((r) => {
              const children = rematchesByParent.get(r.id) ?? [];
              const expanded = !collapsedIds.has(r.id);
              return (
                <div key={r.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {renderRecordCard(r, {
                    orphanRematch: Boolean(r.rematchOfId),
                    childCount: children.length,
                    expanded,
                    onToggleExpand: () => toggleCollapse(r.id),
                  })}
                  {children.length > 0 && expanded && (
                    <div
                      style={{
                        marginLeft: 18,
                        paddingLeft: 14,
                        borderLeft: '2px solid rgba(216,183,116,0.34)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      {children.map((child, cIdx) =>
                        renderRecordCard(child, {
                          isChild: true,
                          childIndex: cIdx,
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
