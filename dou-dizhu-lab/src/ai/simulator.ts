import { summarizeDeck } from '../engine/deck';
import { applyBidAction, applyPassAction, applyPlayAction, dealNewGame } from '../engine/gameEngine';
import { DeckConfig, RuleConfig, SimStats } from '../engine/types';
import { decideAiBid, decideAiPlay } from './aiPlayer';

let nextSimId = 1;

/**
 * 纯逻辑批量跑局器：使用内置 AI 按当前纵横配置快速模拟 N 局，
 * 直接量化平均轮次、首次炸弹轮次、炸弹频次与胜率分布。
 */
export function runSimulation(
  deckConfig: DeckConfig,
  ruleConfig: RuleConfig,
  runs: number,
  label: string
): SimStats {
  const t0 = performance.now();
  const summary = summarizeDeck(deckConfig, 3);

  let totalRounds = 0;
  let totalPlays = 0;
  let totalPasses = 0;
  let firstBombSum = 0;
  let firstBombGames = 0;
  let landlordWins = 0;
  let farmerWins = 0;
  let fourBombs = 0;
  let fiveBombs = 0;
  let dualJokers = 0;
  let triJokers = 0;
  let quadJokers = 0;
  let maxRounds = 0;
  let minRounds = Number.POSITIVE_INFINITY;

  const baseSeed = Math.floor(Math.random() * 1_000_000);

  for (let i = 0; i < runs; i++) {
    let st = dealNewGame(deckConfig, ruleConfig, baseSeed + i * 7919, true, true);
    let safety = 0;

    while (st.phase === 'bidding' && safety < 20) {
      safety++;
      const accept = decideAiBid(st, st.biddingTurn);
      st = applyBidAction(st, st.biddingTurn, accept);
    }

    safety = 0;
    while (st.phase === 'playing' && safety < 400) {
      safety++;
      const decision = decideAiPlay(st, st.currentTurn);
      if (decision.action === 'play') {
        const res = applyPlayAction(st, st.currentTurn, decision.cards, decision.reason);
        if (res.error) {
          // 理论上不会触发；若万一失败，强制过牌避免死循环
          if (st.lastPlay && st.lastPlay.playerId !== st.currentTurn) {
            st = applyPassAction(st, st.currentTurn).state;
            totalPasses++;
          } else {
            break;
          }
        } else {
          const pat = res.state.lastPlay?.pattern;
          if (pat?.type === 'four_bomb') fourBombs++;
          else if (pat?.type === 'five_bomb') fiveBombs++;
          else if (pat?.type === 'dual_joker_bomb') dualJokers++;
          else if (pat?.type === 'tri_joker_bomb') triJokers++;
          else if (pat?.type === 'quad_joker_bomb') quadJokers++;
          st = res.state;
        }
      } else {
        const res = applyPassAction(st, st.currentTurn, decision.reason);
        st = res.state;
        totalPasses++;
      }
    }

    totalRounds += st.round;
    totalPlays += st.playCount;
    if (st.round > maxRounds) maxRounds = st.round;
    if (st.round < minRounds) minRounds = st.round;

    if (st.firstBombRound !== null) {
      firstBombSum += st.firstBombRound;
      firstBombGames++;
    }

    if (st.winnerId !== null) {
      if (st.players[st.winnerId].isLandlord) landlordWins++;
      else farmerWins++;
    }
  }

  const totalActions = totalPlays + totalPasses;

  return {
    id: nextSimId++,
    label,
    runs,
    deckTotal: summary.totalCards,
    suitCount: deckConfig.suitCount,
    extraFaceCards: deckConfig.extraFaceCards,
    avgRounds: Number((totalRounds / runs).toFixed(1)),
    avgPlays: Number((totalPlays / runs).toFixed(1)),
    avgFirstBombRound: firstBombGames > 0 ? Number((firstBombSum / firstBombGames).toFixed(1)) : null,
    landlordWinRate: Number(((landlordWins / runs) * 100).toFixed(1)),
    farmerWinRate: Number(((farmerWins / runs) * 100).toFixed(1)),
    fourBombAvg: Number((fourBombs / runs).toFixed(2)),
    fiveBombAvg: Number((fiveBombs / runs).toFixed(2)),
    dualJokerBombAvg: Number((dualJokers / runs).toFixed(2)),
    triJokerBombAvg: Number((triJokers / runs).toFixed(2)),
    quadJokerBombAvg: Number((quadJokers / runs).toFixed(2)),
    passRate: totalActions > 0 ? Number(((totalPasses / totalActions) * 100).toFixed(1)) : 0,
    maxRounds,
    minRounds: minRounds === Number.POSITIVE_INFINITY ? 0 : minRounds,
    durationMs: Math.round(performance.now() - t0),
  };
}
