import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { decideAiBid, decideAiPlay } from './ai/aiPlayer';
import { DebugMatrixDrawer } from './components/DebugMatrixDrawer';
import { GameTable } from './components/GameTable';
import { MultiplayerModal } from './components/MultiplayerModal';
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
import { CLASSIC_DECK, CLASSIC_RULES, LAB_PRESETS, LabPreset } from './engine/presets';
import { Card, DeckConfig, GameState, MatchAction, MatchRecord, RuleConfig, ScoreRoundRecord, SimStats, ThemeId } from './engine/types';
import { deleteMatchRecord, loadMatchRecords, saveMatchRecord } from './utils/matchStore';
import { generateRoomCode, NetMessage, RoomGuest, RoomHost, SeatInfo } from './utils/multiplayer';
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
const SCORES_STORAGE_KEY = 'ddz-lab-scores-v1';

interface StoredScores {
  totals: [number, number, number];
  history: ScoreRoundRecord[];
}

function loadStoredScores(): StoredScores {
  try {
    const raw = window.localStorage.getItem(SCORES_STORAGE_KEY);
    if (!raw) return { totals: [0, 0, 0], history: [] };
    const parsed = JSON.parse(raw);
    const totals: [number, number, number] = Array.isArray(parsed?.totals) && parsed.totals.length === 3
      ? [Number(parsed.totals[0]) || 0, Number(parsed.totals[1]) || 0, Number(parsed.totals[2]) || 0]
      : [0, 0, 0];
    const history: ScoreRoundRecord[] = Array.isArray(parsed?.history) ? parsed.history.slice(0, 200) : [];
    return { totals, history };
  } catch {
    return { totals: [0, 0, 0], history: [] };
  }
}

const BUILTIN_NAMES = new Set(LAB_PRESETS.map((p) => p.name));

function loadCustomPresets(): LabPreset[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p) =>
          p &&
          typeof p.id === 'string' &&
          typeof p.name === 'string' &&
          p.deck &&
          p.rules &&
          !BUILTIN_NAMES.has(p.name)
      )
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
  const [theme, setTheme] = useState<ThemeId>('emerald');
  const [storedScores, setStoredScores] = useState<StoredScores>(loadStoredScores);
  const scoredKeysRef = React.useRef<Set<string>>(new Set());
  const [musicStyle, setMusicStyleState] = useState<MusicStyle>('off');
  const [muted, setMuted] = useState(false);
  const [simHistory, setSimHistory] = useState<SimStats[]>([]);

  // 历史记录与回放状态
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [matchRecords, setMatchRecords] = useState<MatchRecord[]>([]);
  const [matchBytes, setMatchBytes] = useState(0);
  const [matchStorage, setMatchStorage] = useState<'disk' | 'indexeddb' | 'local'>('disk');
  const [matchLoading, setMatchLoading] = useState(false);
  const trackerOpenSetterRef = React.useRef<((open: boolean) => void) | null>(null);
  const isNativeApp = Capacitor.isNativePlatform();

  const [replayRecord, setReplayRecord] = useState<MatchRecord | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<0.5 | 1 | 2>(1);
  const [replayState, setReplayState] = useState<GameState | null>(null);
  const savedSeedsRef = React.useRef<Set<string>>(new Set());

  // 4 位房间码联机（PeerJS）状态
  const [multiModalOpen, setMultiModalOpen] = useState(false);
  const [multiMode, setMultiMode] = useState<'idle' | 'host' | 'guest'>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [localSeat, setLocalSeat] = useState(0);
  const [playerName, setPlayerName] = useState('玩家');
  const [multiStatus, setMultiStatus] = useState('');
  const [multiError, setMultiError] = useState(false);
  const [multiSeats, setMultiSeats] = useState<SeatInfo[]>([
    { seat: 0, name: '房主', isAi: false, connected: true },
    { seat: 1, name: 'AI · 陆羽', isAi: true, connected: false },
    { seat: 2, name: 'AI · 沈括', isAi: true, connected: false },
  ]);
  const hostRef = React.useRef<RoomHost | null>(null);
  const guestRef = React.useRef<RoomGuest | null>(null);
  const gameStateRef = React.useRef(gameState);
  gameStateRef.current = gameState;
  const multiModeRef = React.useRef(multiMode);
  multiModeRef.current = multiMode;
  const localSeatRef = React.useRef(localSeat);
  localSeatRef.current = localSeat;

  // 统一执行一条网络同步动作
  const applyRemoteAction = useCallback((action: MatchAction) => {
    setGameState((prev) => {
      if (action.kind === 'bid') {
        playBidSound(action.accept);
        return applyBidAction(prev, action.playerId, action.accept);
      }
      if (action.kind === 'play') {
        const idSet = new Set(action.cardIds);
        const cards = prev.players[action.playerId].hand.filter((c) => idSet.has(c.id));
        const res = applyPlayAction(prev, action.playerId, cards, action.reason);
        if (res.error) return prev;
        const pat = res.state.lastPlay?.pattern;
        if (pat?.isBomb) {
          playBombImpact(
            pat.type === 'five_bomb' ? 'five' : pat.type === 'four_bomb' ? 'four' : 'joker'
          );
        } else if (
          pat?.type === 'straight' ||
          pat?.type === 'pair_seq' ||
          pat?.type === 'airplane' ||
          pat?.type === 'airplane_single' ||
          pat?.type === 'airplane_pair'
        ) {
          playSequenceSound();
        } else {
          playCardSnap();
        }
        if (res.state.phase === 'finished') {
          playChime(
            res.state.players[res.state.winnerId!].isLandlord ===
              res.state.players[localSeatRef.current].isLandlord
          );
        }
        return res.state;
      }
      if (action.kind === 'pass') {
        playPassSound();
        return applyPassAction(prev, action.playerId, action.reason).state;
      }
      if (action.kind === 'rule') {
        return updateRulesLive(prev, action.rules);
      }
      return prev;
    });
  }, []);

  const handleLeaveRoom = useCallback(() => {
    hostRef.current?.destroy();
    hostRef.current = null;
    guestRef.current?.destroy();
    guestRef.current = null;
    setMultiMode('idle');
    setRoomCode(null);
    setLocalSeat(0);
    setMultiStatus('');
    setMultiError(false);
  }, []);

  const handleCreateRoom = useCallback(async () => {
    handleLeaveRoom();
    const code = generateRoomCode();
    const host = new RoomHost(
      code,
      playerName.trim() || '房主',
      (msg: NetMessage) => {
        const cur = gameStateRef.current;
        if (msg.type === 'INTENT_BID' && cur.phase === 'bidding' && cur.biddingTurn === msg.seat) {
          const action: MatchAction = { kind: 'bid', playerId: msg.seat, accept: msg.accept };
          applyRemoteAction(action);
          host.broadcast({ type: 'ACTION', action });
        } else if (msg.type === 'INTENT_PLAY' && cur.phase === 'playing' && cur.currentTurn === msg.seat) {
          const idSet = new Set(msg.cardIds);
          const cards = cur.players[msg.seat].hand.filter((c) => idSet.has(c.id));
          const check = applyPlayAction(cur, msg.seat, cards);
          if (!check.error) {
            const action: MatchAction = { kind: 'play', playerId: msg.seat, cardIds: msg.cardIds };
            applyRemoteAction(action);
            host.broadcast({ type: 'ACTION', action });
          }
        } else if (msg.type === 'INTENT_PASS' && cur.phase === 'playing' && cur.currentTurn === msg.seat) {
          const check = applyPassAction(cur, msg.seat);
          if (!check.error) {
            const action: MatchAction = { kind: 'pass', playerId: msg.seat };
            applyRemoteAction(action);
            host.broadcast({ type: 'ACTION', action });
          }
        }
      },
      (seats) => setMultiSeats(seats),
      (status, isErr) => {
        setMultiStatus(status);
        setMultiError(Boolean(isErr));
      }
    );
    hostRef.current = host;
    setMultiMode('host');
    setRoomCode(code);
    setLocalSeat(0);
    try {
      await host.start(deckConfig, ruleConfig);
    } catch {
      handleLeaveRoom();
    }
  }, [playerName, deckConfig, ruleConfig, applyRemoteAction, handleLeaveRoom]);

  const handleJoinRoom = useCallback(
    async (code: string) => {
      handleLeaveRoom();
      const guest = new RoomGuest(
        (msg: NetMessage) => {
          if (msg.type === 'ASSIGN_SEAT') {
            setLocalSeat(msg.seat);
            setRoomCode(msg.roomCode);
          } else if (msg.type === 'LOBBY_SYNC') {
            setMultiSeats(msg.seats);
            setDeckConfig(msg.deckConfig);
            setRuleConfig(msg.ruleConfig);
          } else if (msg.type === 'START_GAME') {
            setDeckConfig(msg.deckConfig);
            setRuleConfig(msg.ruleConfig);
            setMultiSeats(msg.seats);
            setMultiModalOpen(false);
            setShowSetup(false);
            setDrawerOpen(false);
            setRevealHands(false);
            if (Array.isArray(msg.sessionScores) && msg.sessionScores.length === 3) {
              setStoredScores((prev) => ({
                ...prev,
                totals: [msg.sessionScores![0], msg.sessionScores![1], msg.sessionScores![2]],
              }));
            }
            const dealt = dealNewGame(msg.deckConfig, msg.ruleConfig, msg.dealSeed, false, false, {
              id: msg.presetId,
              name: msg.presetName,
            });
            dealt.players = dealt.players.map((p, idx) => ({
              ...p,
              name: msg.seats[idx]?.name ?? p.name,
              isHuman: !msg.seats[idx]?.isAi,
            }));
            setGameState(dealt);
          } else if (msg.type === 'SCORE_RESET') {
            setStoredScores({ totals: [0, 0, 0], history: [] });
          } else if (msg.type === 'ACTION') {
            applyRemoteAction(msg.action);
          } else if (msg.type === 'RULE_UPDATE') {
            setRuleConfig(msg.rules);
            setGameState((prev) => updateRulesLive(prev, msg.rules));
          } else if (msg.type === 'HOST_CLOSED') {
            handleLeaveRoom();
            setMultiStatus('房主已解散或关闭房间');
            setMultiError(true);
          }
        },
        (status, isErr) => {
          setMultiStatus(status);
          setMultiError(Boolean(isErr));
        }
      );
      guestRef.current = guest;
      setMultiMode('guest');
      setRoomCode(code);
      try {
        await guest.join(code, playerName.trim() || '访客');
      } catch {
        guest.destroy();
        guestRef.current = null;
        setMultiMode('idle');
        setRoomCode(null);
      }
    },
    [playerName, applyRemoteAction, handleLeaveRoom]
  );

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

  // 对局自然结束时自动静默保存轻量化记录 + 累加多局积分战绩
  useEffect(() => {
    if (replayRecord) return;
    if (gameState.phase !== 'finished' || gameState.winnerId === null) return;
    const key = `${gameState.dealSeed}-${gameState.playCount}-${gameState.winnerId}`;
    if (!savedSeedsRef.current.has(key)) {
      savedSeedsRef.current.add(key);
      const rec = buildMatchRecord(gameState);
      saveMatchRecord(rec).then(() => refreshMatchList());
    }
    if (gameState.lastScoreDeltas && !scoredKeysRef.current.has(key)) {
      scoredKeysRef.current.add(key);
      const deltas = gameState.lastScoreDeltas;
      setStoredScores((prev) => {
        const nextTotals: [number, number, number] = [
          prev.totals[0] + (deltas[0] ?? 0),
          prev.totals[1] + (deltas[1] ?? 0),
          prev.totals[2] + (deltas[2] ?? 0),
        ];
        const entry: ScoreRoundRecord = {
          id: `sc-${Date.now()}-${gameState.dealSeed}`,
          playedAt: new Date().toISOString(),
          presetName: gameState.activePresetName || '未命名搭配',
          baseScore: gameState.baseScore,
          multiplier: gameState.multiplier,
          springType: gameState.springType,
          landlordWon: Boolean(gameState.players[gameState.winnerId!]?.isLandlord),
          deltas: deltas.slice(),
          names: gameState.players.map((p) => p.name.replace(/^.*?·\s*/, '')),
          totalsAfter: nextTotals.slice(),
        };
        return {
          totals: nextTotals,
          history: [entry, ...prev.history].slice(0, 200),
        };
      });
    }
  }, [gameState, replayRecord, refreshMatchList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(storedScores));
    } catch {
      // ignore storage quota errors
    }
  }, [storedScores]);

  const handleResetScores = useCallback(() => {
    setStoredScores({ totals: [0, 0, 0], history: [] });
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'SCORE_RESET' });
    }
  }, []);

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
    if (multiModeRef.current === 'guest') return;
    setDeckConfig(next);
  }, []);

  const handleChangeRules = useCallback(
    (next: RuleConfig) => {
      if (replayRecord && replayState) {
        // 回放中允许通过正常热切换观察不同规则下的表现，不修改原始存档
        setReplayState((prev) => (prev ? updateRulesLive(prev, next) : prev));
        return;
      }
      if (multiModeRef.current === 'guest') return;
      setRuleConfig(next);
      setGameState((prev) => updateRulesLive(prev, next));
      if (multiModeRef.current === 'host') {
        hostRef.current?.broadcast({ type: 'RULE_UPDATE', rules: next });
      }
    },
    [replayRecord, replayState]
  );

  const handleApplyPreset = useCallback((deck: DeckConfig, rules: RuleConfig, presetId: string | null = null) => {
    if (multiModeRef.current === 'guest') return;
    setDeckConfig(deck);
    setRuleConfig(rules);
    setActiveCustomPresetId(presetId);
    setGameState((prev) => updateRulesLive(prev, rules));
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'RULE_UPDATE', rules });
    }
  }, []);

  const handleStartGame = useCallback(() => {
    handleExitReplay();
    setShowSetup(false);
    setDrawerOpen(false);
    setMultiModalOpen(false);
    const activePresetName = activeCustomPresetId
      ? customPresets.find((p) => p.id === activeCustomPresetId)?.name ?? '自定义搭配'
      : JSON.stringify(deckConfig) === JSON.stringify(CLASSIC_DECK) &&
        JSON.stringify(ruleConfig) === JSON.stringify(CLASSIC_RULES)
      ? '经典原版'
      : '未命名搭配';
    const seed = Math.floor(Math.random() * 1_000_000);
    const dealt = dealNewGame(deckConfig, ruleConfig, seed, false, false, {
      id: activeCustomPresetId,
      name: activePresetName,
    });

    if (multiModeRef.current === 'host' && hostRef.current) {
      setRevealHands(false);
      const seats = hostRef.current.getSeats();
      dealt.players = dealt.players.map((p, idx) => ({
        ...p,
        name: seats[idx]?.name ?? p.name,
        isHuman: !seats[idx]?.isAi,
      }));
      hostRef.current.broadcast({
        type: 'START_GAME',
        deckConfig,
        ruleConfig,
        dealSeed: seed,
        seats,
        presetId: activeCustomPresetId,
        presetName: activePresetName,
        sessionScores: storedScores.totals.slice(),
      });
    }
    setGameState(dealt);
  }, [deckConfig, ruleConfig, activeCustomPresetId, customPresets, storedScores.totals, handleExitReplay]);

  const handleFinishDealing = useCallback(() => {
    setGameState((prev) => finishDealingAnimation(prev));
  }, []);

  const handleBid = useCallback(
    (accept: boolean) => {
      if (multiModeRef.current === 'guest') {
        guestRef.current?.send({ type: 'INTENT_BID', seat: localSeatRef.current, accept });
        return;
      }
      const action: MatchAction = { kind: 'bid', playerId: localSeatRef.current, accept };
      applyRemoteAction(action);
      if (multiModeRef.current === 'host') {
        hostRef.current?.broadcast({ type: 'ACTION', action });
      }
    },
    [applyRemoteAction]
  );

  const handlePlay = useCallback(
    (cards: Card[]) => {
      if (multiModeRef.current === 'guest') {
        guestRef.current?.send({
          type: 'INTENT_PLAY',
          seat: localSeatRef.current,
          cardIds: cards.map((c) => c.id),
        });
        return;
      }
      const action: MatchAction = {
        kind: 'play',
        playerId: localSeatRef.current,
        cardIds: cards.map((c) => c.id),
      };
      applyRemoteAction(action);
      if (multiModeRef.current === 'host') {
        hostRef.current?.broadcast({ type: 'ACTION', action });
      }
    },
    [applyRemoteAction]
  );

  const handlePass = useCallback(() => {
    if (multiModeRef.current === 'guest') {
      guestRef.current?.send({ type: 'INTENT_PASS', seat: localSeatRef.current });
      return;
    }
    const action: MatchAction = { kind: 'pass', playerId: localSeatRef.current };
    applyRemoteAction(action);
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'ACTION', action });
    }
  }, [applyRemoteAction]);

  // 自动驱动 AI 叫地主 / 出牌节奏（回放模式下暂停；联机客机端不驱动 AI，全部由房主权威广播）
  useEffect(() => {
    if (replayRecord) return;
    if (multiMode === 'guest') return;

    if (gameState.phase === 'bidding') {
      const turn = gameState.biddingTurn;
      if (gameState.players[turn]?.isHuman) return;
      const timer = window.setTimeout(() => {
        const prev = gameStateRef.current;
        if (prev.phase !== 'bidding' || prev.biddingTurn !== turn) return;
        const accept = decideAiBid(prev, turn);
        const action: MatchAction = { kind: 'bid', playerId: turn, accept };
        applyRemoteAction(action);
        if (multiModeRef.current === 'host') {
          hostRef.current?.broadcast({ type: 'ACTION', action });
        }
      }, 650);
      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === 'playing') {
      const turn = gameState.currentTurn;
      if (gameState.players[turn]?.isHuman) return;
      const timer = window.setTimeout(() => {
        const prev = gameStateRef.current;
        if (prev.phase !== 'playing' || prev.currentTurn !== turn) return;
        const decision = decideAiPlay(prev, turn);
        const action: MatchAction =
          decision.action === 'play'
            ? { kind: 'play', playerId: turn, cardIds: decision.cards.map((c) => c.id), reason: decision.reason }
            : { kind: 'pass', playerId: turn, reason: decision.reason };
        applyRemoteAction(action);
        if (multiModeRef.current === 'host') {
          hostRef.current?.broadcast({ type: 'ACTION', action });
        }
      }, 780);
      return () => window.clearTimeout(timer);
    }
  }, [
    replayRecord,
    multiMode,
    applyRemoteAction,
    gameState.phase,
    gameState.biddingTurn,
    gameState.currentTurn,
    gameState.playCount,
    gameState.bidResponses,
  ]);

  // 注册安卓系统返回键钩子：优先关闭弹窗/抽屉/实验台，避免直接误退 App
  useEffect(() => {
    const win = window as unknown as { __handleAndroidBack?: () => boolean };
    win.__handleAndroidBack = () => {
      if (multiModalOpen) {
        setMultiModalOpen(false);
        return true;
      }
      if (replayModalOpen) {
        setReplayModalOpen(false);
        return true;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (showSetup && gameStateRef.current.phase !== 'setup') {
        setShowSetup(false);
        return true;
      }
      if (trackerOpenSetterRef.current) {
        trackerOpenSetterRef.current(false);
      }
      return false;
    };
    return () => {
      delete win.__handleAndroidBack;
    };
  }, [multiModalOpen, replayModalOpen, drawerOpen, showSetup]);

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
        localSeat={localSeat}
        multiplayerRoomCode={roomCode}
        isMultiplayer={multiMode !== 'idle'}
        isGuest={multiMode === 'guest'}
        isNativeApp={isNativeApp}
        sessionScores={storedScores.totals}
        scoreHistory={storedScores.history}
        onTrackerOpenRef={trackerOpenSetterRef}
        onResetScores={handleResetScores}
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
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenReplayList={() => {
          refreshMatchList();
          setReplayModalOpen(true);
        }}
        onOpenMultiplayer={() => setMultiModalOpen(true)}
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
          rulesReadOnly={multiMode === 'guest'}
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
          rulesReadOnly={multiMode === 'guest'}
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

      {multiModalOpen && (
        <MultiplayerModal
          mode={multiMode}
          roomCode={roomCode}
          localSeat={localSeat}
          seats={multiSeats}
          statusText={multiStatus}
          isError={multiError}
          playerName={playerName}
          inGame={gameState.phase !== 'setup'}
          onChangeName={setPlayerName}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onStartMultiGame={handleStartGame}
          onLeaveRoom={handleLeaveRoom}
          onClose={() => setMultiModalOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
