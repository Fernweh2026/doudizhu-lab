import { describe, expect, it } from 'vitest';
import { decideAiBid } from '../../ai/aiPlayer';
import { decideMasterAiPlaySync } from '../../ai/ismcts';
import { runSimulation } from '../../ai/simulator';
import { applyBidAction, buildMatchRecord, dealNewGame, reconstructReplayState } from '../gameEngine';
import { CLASSIC_DECK, CLASSIC_RULES, STAGE1_FIVE_SUIT_DECK, STAGE1_RULES } from '../presets';

describe('AI simulator stability', () => {
  it('completes 30 games cleanly in both classic and stage 1 presets', () => {
    const classic = runSimulation(CLASSIC_DECK, CLASSIC_RULES, 30, '经典测试');
    expect(classic.runs).toBe(30);
    expect(classic.landlordWinRate + classic.farmerWinRate).toBeCloseTo(100, 0);
    expect(classic.avgRounds).toBeGreaterThan(2);

    const stage1 = runSimulation(
      { ...STAGE1_FIVE_SUIT_DECK, extraFaceCards: 1, colorJokerCount: 1 },
      STAGE1_RULES,
      30,
      '阶段1满配测试'
    );
    expect(stage1.runs).toBe(30);
    expect(stage1.landlordWinRate + stage1.farmerWinRate).toBeCloseTo(100, 0);
    expect(stage1.avgPlays).toBeGreaterThan(classic.avgPlays - 2);
  });

  it('master ISMCTS returns a legal play or pass decision on both classic and 5-suit decks', () => {
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 77, true, true);
    while (st.phase === 'bidding') {
      st = applyBidAction(st, st.biddingTurn, decideAiBid(st, st.biddingTurn));
    }
    const d1 = decideMasterAiPlaySync(st, st.currentTurn, { samples: 8, maxCandidates: 4 });
    expect(['play', 'pass']).toContain(d1.action);
    expect(d1.reason).toBeTruthy();

    let st5 = dealNewGame(
      { ...STAGE1_FIVE_SUIT_DECK, extraFaceCards: 1, colorJokerCount: 1 },
      STAGE1_RULES,
      88,
      true,
      true
    );
    while (st5.phase === 'bidding') {
      st5 = applyBidAction(st5, st5.biddingTurn, decideAiBid(st5, st5.biddingTurn));
    }
    const d2 = decideMasterAiPlaySync(st5, st5.currentTurn, { samples: 6, maxCandidates: 4, scoreMode: true });
    expect(['play', 'pass']).toContain(d2.action);
    expect(d2.reason).toBeTruthy();
  });

  it('redeals twice on consecutive all-pass bidding, warns on round 3, then picks landlord deterministically', () => {
    const initialSeed = 12345;
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, initialSeed, true, false);
    const firstHandIds = st.players[0].hand.map((c) => c.id).join(',');

    // 第 1 轮无人叫地主 → 重洗牌（redealCount = 1），保留原始 dealSeed
    for (let i = 0; i < 3; i++) {
      st = applyBidAction(st, st.biddingTurn, false);
    }
    expect(st.phase).toBe('bidding');
    expect(st.redealCount).toBe(1);
    expect(st.dealSeed).toBe(initialSeed);
    expect(st.players[0].hand.map((c) => c.id).join(',')).not.toBe(firstHandIds);

    // 第 2 轮仍无人叫地主 → 再重洗牌（redealCount = 2），并提示本轮若仍无地主则随机指定地主
    for (let i = 0; i < 3; i++) {
      st = applyBidAction(st, st.biddingTurn, false);
    }
    expect(st.phase).toBe('bidding');
    expect(st.redealCount).toBe(2);
    expect(st.lastBanner?.text).toContain('本轮若仍无地主则随机指定地主');

    // 第 3 轮仍无人叫地主 → 随机指定地主开局，且回放精确复现
    for (let i = 0; i < 3; i++) {
      st = applyBidAction(st, st.biddingTurn, false);
    }
    expect(st.phase).toBe('playing');
    expect(st.landlordId).not.toBeNull();

    const rec = buildMatchRecord(st, { rematchOfId: 'orig-1', rematchOfLabel: '经典原版' });
    expect(rec.rematchOfId).toBe('orig-1');
    expect(rec.rematchOfLabel).toBe('经典原版');
    const replayed = reconstructReplayState(rec, rec.actions.length);
    expect(replayed.phase).toBe('playing');
    expect(replayed.landlordId).toBe(st.landlordId);
    expect(replayed.players[0].hand.map((c) => c.id)).toEqual(st.players[0].hand.map((c) => c.id));
  });
});
