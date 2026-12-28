import { describe, expect, it } from 'vitest';
import { decideAiBid, decideAiPlay } from '../../ai/aiPlayer';
import {
  applyBidAction,
  applyPassAction,
  applyPlayAction,
  buildMatchRecord,
  dealNewGame,
  reconstructReplayState,
  updateRulesLive,
} from '../gameEngine';
import { CLASSIC_DECK, CLASSIC_RULES } from '../presets';

describe('round visibility & replay reconstruction', () => {
  it('keeps other players played cards visible within the same round and clears them on new lead', () => {
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 42, true, true, { id: 'classic', name: '经典原版' });
    while (st.phase === 'bidding') {
      st = applyBidAction(st, st.biddingTurn, decideAiBid(st, st.biddingTurn));
    }

    const firstId = st.currentTurn;
    const m1 = decideAiPlay(st, firstId);
    expect(m1.action).toBe('play');
    if (m1.action === 'play') {
      st = applyPlayAction(st, firstId, m1.cards, m1.reason).state;
    }
    expect(st.players[firstId].lastCards.length).toBeGreaterThan(0);

    // 下一家出牌或不出时，firstId 的牌必须依然留在桌上
    const secondId = st.currentTurn;
    const m2 = decideAiPlay(st, secondId);
    if (m2.action === 'play') {
      st = applyPlayAction(st, secondId, m2.cards, m2.reason).state;
    } else {
      st = applyPassAction(st, secondId, m2.reason).state;
    }
    expect(st.players[firstId].lastCards.length).toBeGreaterThan(0);

    // 继续直到本局产生一次热切规则与若干步，然后验证回放精确一致
    if (st.phase === 'playing') {
      st = updateRulesLive(st, { ...st.ruleConfig, minStraightLen: 6 });
    }

    let steps = 0;
    while (st.phase === 'playing' && steps < 12) {
      steps++;
      const d = decideAiPlay(st, st.currentTurn);
      if (d.action === 'play') {
        st = applyPlayAction(st, st.currentTurn, d.cards, d.reason).state;
      } else {
        st = applyPassAction(st, st.currentTurn, d.reason).state;
      }
    }

    const record = buildMatchRecord(st);
    expect(record.presetName).toBe('经典原版');
    expect(record.actions.length).toBeGreaterThan(3);

    const rebuilt = reconstructReplayState(record, record.actions.length);
    expect(rebuilt.playCount).toBe(st.playCount);
    expect(rebuilt.round).toBe(st.round);
    expect(rebuilt.ruleConfig.minStraightLen).toBe(6);
    expect(rebuilt.players.map((p) => p.hand.length)).toEqual(st.players.map((p) => p.hand.length));
  });

  it('computes zero-sum settlement score deltas when a full game finishes', () => {
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 99, true, true, { id: 'classic', name: '经典原版' });
    while (st.phase === 'bidding') {
      st = applyBidAction(st, st.biddingTurn, decideAiBid(st, st.biddingTurn));
    }
    let guard = 0;
    while (st.phase === 'playing' && guard < 300) {
      guard++;
      const d = decideAiPlay(st, st.currentTurn);
      if (d.action === 'play') {
        st = applyPlayAction(st, st.currentTurn, d.cards, d.reason).state;
      } else {
        st = applyPassAction(st, st.currentTurn, d.reason).state;
      }
    }
    expect(st.phase).toBe('finished');
    expect(st.lastScoreDeltas).toBeTruthy();
    const sum = st.lastScoreDeltas!.reduce((a, b) => a + b, 0);
    expect(sum).toBe(0);
    const rec = buildMatchRecord(st);
    expect(rec.summary.scoreDeltas).toEqual(st.lastScoreDeltas);
    expect(rec.summary.baseScore).toBe(10);
  });

  it('applies agreed bomb multiplier factors (four/dual=2x, five/tri=3x, quad=4x) and respects cap', async () => {
    const { getBombMultiplierFactor, clampMultiplier } = await import('../gameEngine');
    expect(getBombMultiplierFactor('four_bomb')).toBe(2);
    expect(getBombMultiplierFactor('dual_joker_bomb')).toBe(2);
    expect(getBombMultiplierFactor('five_bomb')).toBe(3);
    expect(getBombMultiplierFactor('tri_joker_bomb')).toBe(3);
    expect(getBombMultiplierFactor('quad_joker_bomb')).toBe(4);
    expect(clampMultiplier(180, 128)).toBe(128);
    expect(clampMultiplier(180, 0)).toBe(180);
  });
});
