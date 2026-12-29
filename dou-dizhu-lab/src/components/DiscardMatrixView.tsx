import React, { useMemo, useState } from 'react';
import { SUIT_META, SUIT_ORDER } from '../engine/deck';
import { GameState } from '../engine/types';
import { SuitGlyph } from './SuitGlyph';

interface DiscardMatrixViewProps {
  state: GameState;
  revealHands: boolean;
  layout?: 'vertical' | 'horizontal';
  localSeat?: number;
}

/**
 * 按「点数 × 花色」二维网格清晰展示整副牌的状态：
 * - vertical：适合右侧抽屉里纵览
 * - horizontal：适合牌桌中央横版展开的经典记牌条（不遮挡左右座位）
 */
export const DiscardMatrixView: React.FC<DiscardMatrixViewProps> = ({
  state,
  revealHands,
  layout = 'vertical',
  localSeat = 0,
}) => {
  const activeSuits = SUIT_ORDER.slice(0, state.deckConfig.suitCount);
  const [inspectedRankId, setInspectedRankId] = useState<string | null>(null);

  const statusMap = useMemo(() => {
    const map = new Map<string, 'played' | 'mine' | 'other' | 'bottom'>();
    state.allCards.forEach((c) => map.set(c.id, 'other'));
    (state.players[localSeat]?.hand ?? []).forEach((c) => map.set(c.id, 'mine'));
    state.bottomCards.forEach((c) => {
      if (state.landlordId === null) map.set(c.id, 'bottom');
    });
    state.logs.forEach((log) => {
      if (log.kind === 'play' && log.cards) {
        log.cards.forEach((c) => map.set(c.id, 'played'));
      }
    });
    return map;
  }, [state, localSeat]);

  const rankSummary = useMemo(() => {
    const arr = state.rankDefs.slice().reverse();
    return arr.map((r) => {
      const cardsOfRank = state.allCards.filter((c) => c.rankId === r.id);
      const remaining = cardsOfRank.filter((c) => statusMap.get(c.id) !== 'played' && statusMap.get(c.id) !== 'mine').length;
      const mine = cardsOfRank.filter((c) => statusMap.get(c.id) === 'mine').length;
      return { rank: r, cards: cardsOfRank, remaining, mine };
    });
  }, [state, statusMap]);

  // ---------- 横版记牌条（单行精简展开在牌桌空区，避免遮挡左右出牌） ----------
  if (layout === 'horizontal') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${rankSummary.length}, minmax(30px, 1fr))`,
            gap: 3,
            alignItems: 'stretch',
            overflowX: 'auto',
          }}
        >
          {rankSummary.map(({ rank, cards, remaining }) => {
            const isInspected = inspectedRankId === rank.id;
            return (
              <button
                type="button"
                key={rank.id}
                onClick={() => setInspectedRankId((cur) => (cur === rank.id ? null : rank.id))}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2.5,
                  padding: '4px 2px 4px',
                  borderRadius: 7,
                  cursor: 'pointer',
                  font: 'inherit',
                  background: isInspected
                    ? 'rgba(216,183,116,0.22)'
                    : remaining === 0
                    ? 'rgba(255,255,255,0.03)'
                    : 'rgba(255,255,255,0.075)',
                  border: `1px solid ${
                    isInspected
                      ? 'var(--accent-border)'
                      : remaining >= 4
                      ? 'rgba(243,183,120,0.48)'
                      : rank.isExtraFace
                      ? 'rgba(216,183,116,0.34)'
                      : 'rgba(255,255,255,0.1)'
                  }`,
                }}
                title={`${rank.label}：外面剩 ${remaining} 张（点击查看各花色）`}
              >
              {/* 点数 */}
              <div
                style={{
                  fontSize: rank.isJoker ? 9.5 : 11,
                  fontWeight: 700,
                  lineHeight: 1.1,
                  whiteSpace: 'nowrap',
                  color:
                    remaining === 0
                      ? 'var(--text-dim)'
                      : rank.isJoker
                      ? '#f2b8b8'
                      : rank.isExtraFace
                      ? 'var(--accent)'
                      : 'var(--text-main)',
                }}
              >
                {rank.isJoker ? rank.label.replace('王', '') : rank.label}
              </div>

              {/* 外面剩余大数字 */}
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: 1,
                  color:
                    remaining === 0
                      ? 'rgba(255,255,255,0.22)'
                      : remaining >= 4
                      ? '#f6c37d'
                      : 'var(--text-main)',
                }}
              >
                {remaining}
              </div>

              {/* 各花色状态微点（金=手牌，亮白=未现，暗灰=已出） */}
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 2, maxWidth: 26 }}>
                {cards.map((c) => {
                  const st = statusMap.get(c.id);
                  return (
                    <span
                      key={c.id}
                      style={{
                        width: 4.5,
                        height: 4.5,
                        borderRadius: '50%',
                        background:
                          st === 'played'
                            ? 'rgba(255,255,255,0.14)'
                            : st === 'mine'
                            ? 'var(--accent)'
                            : 'rgba(255,255,255,0.58)',
                      }}
                      title={`${c.isJoker ? c.label : `${SUIT_META[c.suit].name}${rank.label}`} · ${st === 'played' ? '已出' : st === 'mine' ? '手牌' : '未现'}`}
                    />
                  );
                })}
              </div>
            </button>
            );
          })}
        </div>

        {/* 触屏友好：点击任意点数格即刻展开该点数的各花色状态 */}
        {inspectedRankId && (() => {
          const item = rankSummary.find((r) => r.rank.id === inspectedRankId);
          if (!item) return null;
          return (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 6,
                padding: '5px 8px',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                fontSize: 10.5,
              }}
            >
              <strong style={{ color: 'var(--accent)' }}>{item.rank.label} 详情：</strong>
              {item.cards.map((c) => {
                const st = statusMap.get(c.id);
                const stateText = st === 'played' ? '已出' : st === 'mine' ? '手牌' : '未现';
                return (
                  <span
                    key={c.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '1px 6px',
                      borderRadius: 5,
                      background:
                        st === 'mine'
                          ? 'var(--accent-soft)'
                          : st === 'played'
                          ? 'rgba(255,255,255,0.03)'
                          : 'rgba(255,255,255,0.12)',
                      color: st === 'played' ? 'var(--text-dim)' : st === 'mine' ? 'var(--accent)' : 'var(--text-main)',
                      textDecoration: st === 'played' ? 'line-through' : undefined,
                    }}
                  >
                    <span style={{ background: '#faf7f1', borderRadius: 3, padding: 1, display: 'inline-flex' }}>
                      <SuitGlyph suit={c.suit} jokerKind={c.jokerKind} size={11} />
                    </span>
                    <span>{stateText}</span>
                  </span>
                );
              })}
            </div>
          );
        })()}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 10, color: 'rgba(243,241,235,0.58)', padding: '0 2px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} /> 手牌
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.52)' }} /> 外面未现
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.15)' }} /> 已出
            </span>
            {revealHands && <span style={{ color: '#f3d085' }}>明牌已开</span>}
          </div>
          <span>数字 = 外面剩余（橙框 ≥4 张防炸）</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11, color: 'var(--text-muted)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--accent)' }} /> 自己手牌
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: 'rgba(255,255,255,0.22)' }} /> 未知/对手
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)' }} /> 已打出
        </span>
        {revealHands && <span style={{ color: '#f3d085' }}>（已开启明牌透视）</span>}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `54px repeat(${activeSuits.length}, minmax(0, 1fr)) 40px`,
          gap: 4,
          alignItems: 'center',
          fontSize: 11,
        }}
      >
        <div style={{ color: 'var(--text-dim)', paddingLeft: 4 }}>点数</div>
        {activeSuits.map((s) => (
          <div key={s} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 3, color: 'var(--text-muted)' }} title={SUIT_META[s].name}>
            <div style={{ background: 'rgba(250,247,241,0.9)', borderRadius: 4, padding: 2, display: 'flex' }}>
              <SuitGlyph suit={s} size={12} />
            </div>
          </div>
        ))}
        <div style={{ textAlign: 'right', color: 'var(--text-dim)', paddingRight: 4 }}>外</div>

        {rankSummary.map(({ rank, cards, remaining }) => (
          <React.Fragment key={rank.id}>
            <div
              style={{
                fontWeight: 600,
                paddingLeft: 4,
                color: rank.isJoker ? '#f1b9b9' : rank.isExtraFace ? 'var(--accent)' : 'var(--text-main)',
              }}
            >
              {rank.label}
            </div>

            {rank.isJoker ? (
              <div
                style={{
                  gridColumn: `span ${activeSuits.length}`,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 4,
                }}
              >
                {cards.map((c) => {
                  const st = statusMap.get(c.id);
                  return (
                    <span
                      key={c.id}
                      style={{
                        padding: '2px 7px',
                        borderRadius: 5,
                        fontSize: 10,
                        background:
                          st === 'played'
                            ? 'rgba(255,255,255,0.04)'
                            : st === 'mine'
                            ? 'var(--accent-soft)'
                            : 'rgba(255,255,255,0.14)',
                        color: st === 'played' ? 'var(--text-dim)' : st === 'mine' ? 'var(--accent)' : 'var(--text-main)',
                        textDecoration: st === 'played' ? 'line-through' : undefined,
                        border: `1px solid ${st === 'mine' ? 'var(--accent-border)' : 'rgba(255,255,255,0.09)'}`,
                      }}
                    >
                      {c.label}
                    </span>
                  );
                })}
              </div>
            ) : (
              activeSuits.map((suit) => {
                const c = cards.find((x) => x.suit === suit);
                if (!c) return <div key={suit} />;
                const st = statusMap.get(c.id);
                return (
                  <div
                    key={suit}
                    style={{
                      height: 20,
                      borderRadius: 5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 10,
                      background:
                        st === 'played'
                          ? 'rgba(255,255,255,0.03)'
                          : st === 'mine'
                          ? 'var(--accent-soft)'
                          : 'rgba(255,255,255,0.16)',
                      border: `1px solid ${
                        st === 'played'
                          ? 'rgba(255,255,255,0.05)'
                          : st === 'mine'
                          ? 'var(--accent-border)'
                          : 'rgba(255,255,255,0.18)'
                      }`,
                      color: st === 'played' ? 'var(--text-dim)' : st === 'mine' ? 'var(--accent)' : 'var(--text-main)',
                    }}
                    title={`${SUIT_META[suit].name}${rank.label} · ${st === 'played' ? '已出' : st === 'mine' ? '手牌' : '未现'}`}
                  >
                    {st === 'played' ? '·' : st === 'mine' ? '持' : '●'}
                  </div>
                );
              })
            )}

            <div
              style={{
                textAlign: 'right',
                paddingRight: 4,
                fontFamily: 'var(--font-mono)',
                color: remaining === 0 ? 'var(--text-dim)' : remaining >= 4 ? '#f3b778' : 'var(--text-muted)',
              }}
            >
              {remaining}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
