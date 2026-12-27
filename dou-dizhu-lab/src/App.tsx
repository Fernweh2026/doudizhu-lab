import React, { useCallback, useEffect, useState } from 'react';
import { decideAiBid, decideAiPlay } from './ai/aiPlayer';
import { DebugMatrixDrawer } from './components/DebugMatrixDrawer';
import { GameTable } from './components/GameTable';
import { ReplayModal } from './components/ReplayModal';
import { summarizeDeck } from './engine/deck';
import {
  applyBidAction,
  applyPassAction,
  applyPlayAction,
  buildMatchRecord,
  createSetupState,
  dealNewGame,
  finishDealingAnimation,
  reconstructReplayState,
  undoLastHumanTurn,
  updateRulesLive,
} from './engine/gameEngine';
import { CLASSIC_DECK, CLASSIC_RULES, LabPreset } from './engine/presets';
import { Card, DeckConfig, GameState, MatchRecord, RuleConfig, SimStats, ThemeId } from './engine/types';
import { deleteMatchRecord, loadMatchRecords, saveMatchRecord } from './utils/matchStore';
import {
  MusicStyle,
  playBidSound,
  playBombImpact,
  playCardSnap,
  playChime,
  playPassSound,
  playSequenceSound,
  setMusicStyle,
  setSoundMuted,
} from './utils/sound';

const THEMES: ThemeId[] = ['emerald', 'indigo', 'charcoal'];
const MUSIC_STYLES: MusicStyle[] = ['off', 'gothic', 'garden', 'happy'];
const CUSTOM_PRESETS_KEY = 'ddz-lab-custom-presets-v1';

function loadCustomPresets(): LabPreset[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.deck && p.rules)
      .map((p) => ({
        ...p,
        deck: { ...CLASSIC_DECK, ...p.deck },
        rules: { ...CLASSIC_RULES, ...p.rules },
      }));
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const [deckConfig, setDeckConfig] = useState<DeckConfig>(CLASSIC_DECK);
  const [ruleConfig, setRuleConfig] = useState<RuleConfig>(CLASSIC_RULES);
  const [customPresets, setCustomPresets] = useState<LabPreset[]>(loadCustomPresets);
  const [activeCustomPresetId, setActiveCustomPresetId] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GameState>(() =>
    createSetupState(CLASSIC_DECK, CLASSIC_RULES)
  );
  const [showSetup, setShowSetup] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [revealHands, setRevealHands] = useState(false);
  const [sortMode, setSortMode] = useState<'rank' | 'suit'>('rank');
  const [theme, setTheme] = useState<ThemeId>('emerald');
  const [musicStyle, setMusicStyleState] = useState<MusicStyle>('off');
  const [muted, setMuted] = useState(false);
  const [simHistory, setSimHistory] = useState<SimStats[]>([]);

  // 历史记录与回放状态
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [matchRecords, setMatchRecords] = useState<MatchRecord[]>([]);
  const [matchBytes, setMatchBytes] = useState(0);
  const [matchStorage, setMatchStorage] = useState<'disk' | 'local'>('disk');
  const [matchLoading, setMatchLoading] = useState(false);

  const [replayRecord, setReplayRecord] = useState<MatchRecord | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<0.5 | 1 | 2>(1);
  const [replayState, setReplayState] = useState<GameState | null>(null);
  const savedSeedsRef = React.useRef<Set<string>>(new Set());

  const refreshMatchList = useCallback(async () => {
    setMatchLoading(true);
    const snap = await loadMatchRecords();
    setMatchRecords(snap.records);
    setMatchBytes(snap.totalBytes);
    setMatchStorage(snap.storage);
    setMatchLoading(false);
  }, []);

  useEffect(() => {
    refreshMatchList();
  }, [refreshMatchList]);

  // 对局自然结束时自动静默保存一条轻量化 JSONL 记录
  useEffect(() => {
    if (replayRecord) return;
    if (gameState.phase !== 'finished' || gameState.winnerId === null) return;
    const key = `${gameState.dealSeed}-${gameState.playCount}-${gameState.winnerId}`;
    if (savedSeedsRef.current.has(key)) return;
    savedSeedsRef.current.add(key);
    const rec = buildMatchRecord(gameState);
    saveMatchRecord(rec).then(() => refreshMatchList());
  }, [gameState, replayRecord, refreshMatchList]);

  // 进入回放 / 跳转步骤时重建对应 GameState
  const seekReplay = useCallback((record: MatchRecord, nextStep: number) => {
    const clamped = Math.max(0, Math.min(nextStep, record.actions.length));
    setReplayStep(clamped);
    setReplayState(reconstructReplayState(record, clamped));
  }, []);

  const handleEnterReplay = useCallback(
    (record: MatchRecord) => {
      setReplayModalOpen(false);
      setShowSetup(false);
      setRevealHands(true);
      setReplayRecord(record);
      setReplayPlaying(false);
      seekReplay(record, 0);
    },
    [seekReplay]
  );

  const handleExitReplay = useCallback(() => {
    setReplayPlaying(false);
    setReplayRecord(null);
    setReplayState(null);
  }, []);

  // 自动播放定时器
  useEffect(() => {
    if (!replayRecord || !replayPlaying) return;
    if (replayStep >= replayRecord.actions.length) {
      setReplayPlaying(false);
      return;
    }
    const delay = replaySpeed === 2 ? 420 : replaySpeed === 0.5 ? 1400 : 820;
    const timer = window.setTimeout(() => {
      seekReplay(replayRecord, replayStep + 1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [replayRecord, replayPlaying, replayStep, replaySpeed, seekReplay]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    setSoundMuted(muted);
  }, [muted]);

  const handleCycleMusic = useCallback(() => {
    setMusicStyleState((prev) => {
      const next = MUSIC_STYLES[(MUSIC_STYLES.indexOf(prev) + 1) % MUSIC_STYLES.length];
      setMusicStyle(next);
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore storage quota errors
    }
  }, [customPresets]);

  const buildPresetPayload = useCallback(
    (id: string, name: string): LabPreset => {
      const sum = summarizeDeck(deckConfig, 3);
      return {
        id,
        name,
        badge: `${sum.totalCards} 张`,
        description: `${deckConfig.suitCount} 花色${deckConfig.extraFaceCards > 0 ? ` + ${deckConfig.extraFaceCards} 花牌` : ''} · 顺${ruleConfig.minStraightLen}+ · 连对${ruleConfig.minPairSeqLen}+ · ${ruleConfig.fourAsBomb ? '四炸' : '四必带'}`,
        deck: {
          ...deckConfig,
          extraFaceNames: [...deckConfig.extraFaceNames],
          jokerOrder: [...deckConfig.jokerOrder],
        },
        rules: { ...ruleConfig },
      };
    },
    [deckConfig, ruleConfig]
  );

  const handleSaveCustomPreset = useCallback(
    (name: string) => {
      const id = `custom-${Date.now()}`;
      const item = buildPresetPayload(id, name);
      setCustomPresets((prev) => [...prev, item]);
      setActiveCustomPresetId(id);
    },
    [buildPresetPayload]
  );

  const handleUpdateCustomPreset = useCallback(
    (id: string) => {
      setCustomPresets((prev) =>
        prev.map((p) => (p.id === id ? buildPresetPayload(p.id, p.name) : p))
      );
    },
    [buildPresetPayload]
  );

  const handleDeleteCustomPreset = useCallback((id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
    setActiveCustomPresetId((cur) => (cur === id ? null : cur));
  }, []);

  const handleChangeDeck = useCallback((next: DeckConfig) => {
    setDeckConfig(next);
  }, []);

  const handleChangeRules = useCallback(
    (next: RuleConfig) => {
      if (replayRecord && replayState) {
        // 回放中允许通过正常热切换观察不同规则下的表现，不修改原始存档
        setReplayState((prev) => (prev ? updateRulesLive(prev, next) : prev));
        return;
      }
      setRuleConfig(next);
      setGameState((prev) => updateRulesLive(prev, next));
    },
    [replayRecord, replayState]
  );

  const handleApplyPreset = useCallback((deck: DeckConfig, rules: RuleConfig, presetId: string | null = null) => {
    setDeckConfig(deck);
    setRuleConfig(rules);
    setActiveCustomPresetId(presetId);
    setGameState((prev) => updateRulesLive(prev, rules));
  }, []);

  const handleStartGame = useCallback(() => {
    handleExitReplay();
    setShowSetup(false);
    setDrawerOpen(false);
    const activePresetName = activeCustomPresetId
      ? customPresets.find((p) => p.id === activeCustomPresetId)?.name ?? '自定义搭配'
      : JSON.stringify(deckConfig) === JSON.stringify(CLASSIC_DECK) &&
        JSON.stringify(ruleConfig) === JSON.stringify(CLASSIC_RULES)
      ? '经典原版'
      : '未命名搭配';
    setGameState(
      dealNewGame(deckConfig, ruleConfig, undefined, false, false, {
        id: activeCustomPresetId,
        name: activePresetName,
      })
    );
  }, [deckConfig, ruleConfig, activeCustomPresetId, customPresets, handleExitReplay]);

  const handleFinishDealing = useCallback(() => {
    setGameState((prev) => finishDealingAnimation(prev));
  }, []);

  const handleBid = useCallback((accept: boolean) => {
    playBidSound(accept);
    setGameState((prev) => applyBidAction(prev, 0, accept));
  }, []);

  const triggerPlaySound = useCallback((type?: string, isBomb?: boolean) => {
    if (isBomb) {
      if (type === 'tri_joker_bomb' || type === 'quad_joker_bomb' || type === 'dual_joker_bomb') {
        playBombImpact('joker');
      } else if (type === 'five_bomb') {
        playBombImpact('five');
      } else {
        playBombImpact('four');
      }
      return;
    }
    if (
      type === 'straight' ||
      type === 'pair_seq' ||
      type === 'airplane' ||
      type === 'airplane_single' ||
      type === 'airplane_pair'
    ) {
      playSequenceSound();
      return;
    }
    playCardSnap();
  }, []);

  const handlePlay = useCallback(
    (cards: Card[]) => {
      setGameState((prev) => {
        const res = applyPlayAction(prev, 0, cards);
        if (res.error) return prev;
        triggerPlaySound(res.state.lastPlay?.pattern.type, res.state.lastPlay?.pattern.isBomb);
        if (res.state.phase === 'finished') {
          playChime(res.state.winnerId === 0);
        }
        return res.state;
      });
    },
    [triggerPlaySound]
  );

  const handlePass = useCallback(() => {
    playPassSound();
    setGameState((prev) => applyPassAction(prev, 0).state);
  }, []);

  // 自动驱动 AI 叫地主 / 出牌节奏（回放模式下暂停自动 AI）
  useEffect(() => {
    if (replayRecord) return;
    if (gameState.phase === 'bidding' && gameState.biddingTurn !== 0) {
      const turn = gameState.biddingTurn;
      const timer = window.setTimeout(() => {
        setGameState((prev) => {
          if (prev.phase !== 'bidding' || prev.biddingTurn !== turn) return prev;
          const accept = decideAiBid(prev, turn);
          playBidSound(accept);
          return applyBidAction(prev, turn, accept);
        });
      }, 650);
      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === 'playing' && gameState.currentTurn !== 0) {
      const turn = gameState.currentTurn;
      const timer = window.setTimeout(() => {
        setGameState((prev) => {
          if (prev.phase !== 'playing' || prev.currentTurn !== turn) return prev;
          const decision = decideAiPlay(prev, turn);
          if (decision.action === 'play') {
            const res = applyPlayAction(prev, turn, decision.cards, decision.reason);
            if (!res.error) {
              triggerPlaySound(res.state.lastPlay?.pattern.type, res.state.lastPlay?.pattern.isBomb);
              if (res.state.phase === 'finished') {
                playChime(res.state.players[res.state.winnerId!].isLandlord === prev.players[0].isLandlord);
              }
              return res.state;
            }
          }
          playPassSound();
          return applyPassAction(prev, turn, decision.reason).state;
        });
      }, 780);
      return () => window.clearTimeout(timer);
    }
  }, [replayRecord, gameState.phase, gameState.biddingTurn, gameState.currentTurn, gameState.playCount, gameState.bidResponses]);

  const displayState = replayState ?? gameState;
  const replayRuleChangeSteps = replayRecord
    ? replayRecord.actions
        .map((a, idx) => (a.kind === 'rule' ? idx + 1 : -1))
        .filter((x) => x > 0)
    : [];

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <GameTable
        state={displayState}
        theme={theme}
        musicStyle={musicStyle}
        muted={muted}
        revealHands={revealHands}
        sortMode={sortMode}
        replayControl={
          replayRecord
            ? {
                presetName: replayRecord.presetName,
                step: replayStep,
                totalSteps: replayRecord.actions.length,
                isPlaying: replayPlaying,
                speed: replaySpeed,
                ruleChangeSteps: replayRuleChangeSteps,
                onSeek: (s) => {
                  setReplayPlaying(false);
                  seekReplay(replayRecord, s);
                },
                onTogglePlay: () => {
                  if (replayStep >= replayRecord.actions.length) {
                    seekReplay(replayRecord, 0);
                  }
                  setReplayPlaying((p) => !p);
                },
                onCycleSpeed: () => setReplaySpeed((sp) => (sp === 1 ? 2 : sp === 2 ? 0.5 : 1)),
                onExit: handleExitReplay,
              }
            : null
        }
        onCycleTheme={() => setTheme((t) => THEMES[(THEMES.indexOf(t) + 1) % THEMES.length])}
        onCycleMusic={handleCycleMusic}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleReveal={() => setRevealHands((r) => !r)}
        onToggleSort={() => setSortMode((s) => (s === 'rank' ? 'suit' : 'rank'))}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenReplayList={() => {
          refreshMatchList();
          setReplayModalOpen(true);
        }}
        onOpenSetup={() => setShowSetup(true)}
        onRedeal={handleStartGame}
        onUndo={() => setGameState((prev) => undoLastHumanTurn(prev))}
        onFinishDealing={handleFinishDealing}
        onBid={handleBid}
        onPlay={handlePlay}
        onPass={handlePass}
      />

      {showSetup && (
        <DebugMatrixDrawer
          mode="setup"
          deckConfig={deckConfig}
          ruleConfig={ruleConfig}
          gameState={gameState}
          revealHands={revealHands}
          simHistory={simHistory}
          customPresets={customPresets}
          activeCustomPresetId={activeCustomPresetId}
          canReturnToGame={gameState.phase !== 'setup'}
          onChangeDeck={handleChangeDeck}
          onChangeRules={handleChangeRules}
          onApplyPreset={handleApplyPreset}
          onSaveCustomPreset={handleSaveCustomPreset}
          onUpdateCustomPreset={handleUpdateCustomPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          onStartGame={handleStartGame}
          onReturnToGame={() => setShowSetup(false)}
          onAddSimResult={(s) => setSimHistory((h) => [s, ...h].slice(0, 12))}
          onClearSimHistory={() => setSimHistory([])}
        />
      )}

      {!showSetup && drawerOpen && (
        <DebugMatrixDrawer
          mode="drawer"
          deckConfig={replayRecord ? replayRecord.deckConfig : deckConfig}
          ruleConfig={replayState ? replayState.ruleConfig : ruleConfig}
          gameState={displayState}
          revealHands={revealHands}
          simHistory={simHistory}
          customPresets={customPresets}
          activeCustomPresetId={replayRecord ? null : activeCustomPresetId}
          onChangeDeck={handleChangeDeck}
          onChangeRules={handleChangeRules}
          onApplyPreset={handleApplyPreset}
          onSaveCustomPreset={handleSaveCustomPreset}
          onUpdateCustomPreset={handleUpdateCustomPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          onStartGame={handleStartGame}
          onClose={() => setDrawerOpen(false)}
          onAddSimResult={(s) => setSimHistory((h) => [s, ...h].slice(0, 12))}
          onClearSimHistory={() => setSimHistory([])}
        />
      )}

      {replayModalOpen && (
        <ReplayModal
          records={matchRecords}
          totalBytes={matchBytes}
          storage={matchStorage}
          loading={matchLoading}
          canSaveCurrent={!replayRecord && gameState.phase !== 'setup' && gameState.phase !== 'dealing' && gameState.playCount > 0}
          onSaveCurrent={async () => {
            const rec = buildMatchRecord(gameState);
            await saveMatchRecord(rec);
            await refreshMatchList();
          }}
          onRefresh={refreshMatchList}
          onSelectReplay={handleEnterReplay}
          onDelete={async (id) => {
            await deleteMatchRecord(id);
            await refreshMatchList();
          }}
          onClose={() => setReplayModalOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
