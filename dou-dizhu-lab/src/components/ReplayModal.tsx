import React, { useMemo, useState } from 'react';
import { Check, Copy, Folder, HardDrive, Play, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { MatchRecord } from '../engine/types';
import { formatBytes } from '../utils/matchStore';

interface ReplayModalProps {
  records: MatchRecord[];
  totalBytes: number;
  storage: 'disk' | 'indexeddb' | 'local';
  loading: boolean;
  canSaveCurrent: boolean;
  onSaveCurrent: () => void;
  onRefresh: () => void;
  onSelectReplay: (record: MatchRecord) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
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

function describeConfigBrief(r: MatchRecord): string {
  const dc = r.deckConfig;
  const rc = r.initialRuleConfig;
  const face = dc.extraFaceCards > 0 ? `+${dc.extraFaceCards}花(${dc.extraFaceNames.slice(0, dc.extraFaceCards).join('/')})` : '';
  const jokers = `王${dc.smallJokerCount}/${dc.bigJokerCount}/${dc.colorJokerCount}`;
  return `${dc.suitCount}色${face} · ${jokers} · 顺${rc.minStraightLen}+ · 对${rc.minPairSeqLen}+ · ${rc.fourAsBomb ? '四炸' : '四带'}`;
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
  onDelete,
  onClose,
}) => {
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [copiedAll, setCopiedAll] = useState(false);

  const handleExportAll = () => {
    const jsonl = filtered.map((r) => JSON.stringify(r)).join('\n');
    navigator.clipboard?.writeText(jsonl).then(() => {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    }).catch(() => {});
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

  // 当前选中标签的汇总统计（含牌型占比）
  const tagAggregate = useMemo(() => {
    if (filtered.length === 0) return null;
    const n = filtered.length;
    const avgRounds = filtered.reduce((s, r) => s + r.summary.totalRounds, 0) / n;
    const landlordWins = filtered.filter((r) => r.summary.winnerId !== null && r.summary.winnerIsLandlord).length;
    const finishedCount = filtered.filter((r) => r.summary.winnerId !== null).length;
    const patternTotals: Record<string, number> = {};
    let totalPatterns = 0;
    for (const r of filtered) {
      for (const [k, v] of Object.entries(r.summary.patternCounts ?? {})) {
        patternTotals[k] = (patternTotals[k] ?? 0) + v;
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

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(6, 12, 12, 0.56)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(920px, 100%)',
          maxHeight: '86vh',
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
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
              <button className="btn-glass" style={{ padding: '6px 10px', fontSize: 12 }} onClick={handleExportAll} title="复制当前筛选牌谱（JSONL 格式，方便发回电脑复盘）">
                {copiedAll ? <Check size={13} color="#5bc297" /> : <Copy size={13} />}
                <span>{copiedAll ? '已复制' : '导出JSONL'}</span>
              </button>
            )}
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

        {/* 当前筛选标签的汇总统计（含牌型占比，直接校验“三带是不是太多”） */}
        {tagAggregate && (
          <div
            style={{
              margin: '12px 20px 0',
              padding: '10px 14px',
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
              <span>局数：<strong style={{ fontFamily: 'var(--font-mono)' }}>{tagAggregate.count}</strong></span>
              <span>平均轮次：<strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{tagAggregate.avgRounds}</strong></span>
              <span>地主胜率：<strong style={{ fontFamily: 'var(--font-mono)' }}>{tagAggregate.landlordWinRate}%</strong></span>
            </div>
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

        {/* 对局卡片列表 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 20px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {loading ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 40, fontSize: 13 }}>正在读取历史对局…</div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 40, fontSize: 13, lineHeight: 1.7 }}>
              暂无对局记录。<br />
              每打完一局会自动静默保存到本地（也可以点击右上角「保存当前局」手动存档）。
            </div>
          ) : (
            filtered.map((r) => {
              const topPats = Object.entries(r.summary.patternCounts ?? {})
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4);
              return (
                <div
                  key={r.id}
                  style={{
                    padding: '11px 14px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 360px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
                      <span style={{ fontSize: 12, fontWeight: 600, color: r.summary.winnerIsLandlord ? '#f5d487' : '#9be8c6' }}>
                        {r.summary.winnerId === null ? '中途存档' : r.summary.winnerIsLandlord ? '地主胜' : '农民胜'}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {r.summary.deckTotal}张 · R{r.summary.totalRounds} · {r.summary.totalPlays}手 · 首炸{r.summary.firstBombRound ?? '—'}
                      </span>
                      {r.summary.ruleChangeCount > 0 && (
                        <span style={{ fontSize: 10, color: '#f3b778', background: 'rgba(243,183,120,0.14)', padding: '1px 6px', borderRadius: 4 }}>
                          含 {r.summary.ruleChangeCount} 次热切换
                        </span>
                      )}
                      <span style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                        {formatTime(r.playedAt)}
                      </span>
                    </div>

                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {describeConfigBrief(r)}
                      {topPats.length > 0 && (
                        <span style={{ color: 'var(--text-dim)', marginLeft: 8 }}>
                          · {topPats.map(([k, v]) => `${k}×${v}`).join(' / ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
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
            })
          )}
        </div>
      </div>
    </div>
  );
};
