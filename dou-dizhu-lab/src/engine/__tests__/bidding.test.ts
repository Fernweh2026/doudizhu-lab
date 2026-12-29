import { describe, expect, it } from 'vitest';
import { applyBidAction, dealNewGame } from '../gameEngine';
import { CLASSIC_DECK, CLASSIC_RULES } from '../presets';

describe('bidding call & grab flow', () => {
  it('gives the original caller a final counter-grab chance when both others grab', () => {
    // 找一个 seed 让上家(2)先叫
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 2, true, true);
    expect(st.biddingTurn).toBe(2);

    st = applyBidAction(st, 2, true); // 上家 叫地主
    expect(st.biddingStep).toBe('grab');
    expect(st.biddingTurn).toBe(0); // 你

    st = applyBidAction(st, 0, true); // 你 抢地主
    expect(st.phase).toBe('bidding');
    expect(st.biddingTurn).toBe(1); // 下家

    st = applyBidAction(st, 1, true); // 下家 抢地主
    // 必须回到上家(2)做最终反抢，不能直接判给下家(1)！
    expect(st.phase).toBe('bidding');
    expect(st.biddingTurn).toBe(2);

    // 上家若反抢，上家当地主
    const callerWins = applyBidAction(st, 2, true);
    expect(callerWins.phase).toBe('playing');
    expect(callerWins.landlordId).toBe(2);

    // 上家若不抢，最后抢地主的下家(1)当地主
    const grabberWins = applyBidAction(st, 2, false);
    expect(grabberWins.phase).toBe('playing');
    expect(grabberWins.landlordId).toBe(1);
  });

  it('skips players who already passed when entering grab phase', () => {
    // seed 1 -> firstBidder = 1 (下家)
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 1, true, true);
    expect(st.biddingTurn).toBe(1);

    st = applyBidAction(st, 1, false); // 下家 不叫
    expect(st.biddingTurn).toBe(2);

    st = applyBidAction(st, 2, true); // 上家 叫地主
    expect(st.biddingTurn).toBe(0); // 只有你(0)可抢

    st = applyBidAction(st, 0, true); // 你 抢地主
    // 下家已不叫，必须跳过下家(1)，直接轮回上家(2)最终反抢！
    expect(st.phase).toBe('bidding');
    expect(st.biddingTurn).toBe(2);

    const youWin = applyBidAction(st, 2, false);
    expect(youWin.phase).toBe('playing');
    expect(youWin.landlordId).toBe(0);
  });

  it('assigns landlord immediately when all other eligible players pass', () => {
    let st = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 0, true, true);
    st = applyBidAction(st, 0, false); // 你 不叫
    st = applyBidAction(st, 1, false); // 下家 不叫
    st = applyBidAction(st, 2, true); // 上家 叫地主 -> 其余两家已不叫，直接当选
    expect(st.phase).toBe('playing');
    expect(st.landlordId).toBe(2);

    // 上家叫地主后，你与下家都不抢 -> 上家直接当选
    let st2 = dealNewGame(CLASSIC_DECK, CLASSIC_RULES, 2, true, true);
    st2 = applyBidAction(st2, 2, true);
    st2 = applyBidAction(st2, 0, false);
    st2 = applyBidAction(st2, 1, false);
    expect(st2.phase).toBe('playing');
    expect(st2.landlordId).toBe(2);
  });
});
