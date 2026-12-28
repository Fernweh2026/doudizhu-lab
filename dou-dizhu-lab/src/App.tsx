import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { decideAiBid, decideAiPlay } from './ai/aiPlayer';
import { DebugMatrixDrawer } from './components/DebugMatrixDrawer';
import { GameTable } from './components/GameTable';
import { HomeZoneModal } from './components/HomeZoneModal';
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
import { Card, DeckConfig, GameState, MatchAction, MatchRecord, MatchSettings, RuleConfig, ScoreRoundRecord, SeriesLength, SimStats, ThemeId } from './engine/types';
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
const BUILTIN_OVERRIDES_KEY = 'ddz-lab-builtin-overrides-v1';
const MATCH_SETTINGS_KEY = 'ddz-lab-settings-v1';
const SCORES_STORAGE_KEY = 'ddz-lab-scores-v1';

const DEFAULT_MATCH_SETTINGS: MatchSettings = {
  mode: 'free',
  seriesLength: 6,
  turnTimerSeconds: 0,
  baseScore: 10,
  multiplierCap: 128,
};

type BuiltinOverrides = Record<string, { deck: DeckConfig; rules: RuleConfig }>;

function loadBuiltinOverrides(): BuiltinOverrides {
  try {
    const raw = window.localStorage.getItem(BUILTIN_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: BuiltinOverrides = {};
    Object.entries(parsed).forEach(([k, v]) => {
      const entry = v as { deck?: DeckConfig; rules?: RuleConfig };
      if (entry?.deck && entry?.rules) {
        out[k] = {
          deck: { ...CLASSIC_DECK, ...entry.deck },
          rules: { ...CLASSIC_RULES, ...entry.rules },
        };
      }
    });
    return out;
  } catch {
    return {};
  }
}

function loadMatchSettings(): MatchSettings {
  try {
    const raw = window.localStorage.getItem(MATCH_SETTINGS_KEY);
    if (!raw) return DEFAULT_MATCH_SETTINGS;
    return { ...DEFAULT_MATCH_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_MATCH_SETTINGS;
  }
}

interface StoredScores {
  totals: [number, number, number];
  wins: [number, number, number];
  bombs: [number, number, number];
  seriesRoundIndex: number;
  history: ScoreRoundRecord[];
}

function emptyScores(): StoredScores {
  return {
    totals: [0, 0, 0],
    wins: [0, 0, 0],
    bombs: [0, 0, 0],
    seriesRoundIndex: 0,
    history: [],
  };
}

function loadStoredScores(): StoredScores {
  try {
    const raw = window.localStorage.getItem(SCORES_STORAGE_KEY);
    if (!raw) return emptyScores();
    const parsed = JSON.parse(raw);
    const toTri = (arr: unknown): [number, number, number] =>
      Array.isArray(arr) && arr.length === 3
        ? [Number(arr[0]) || 0, Number(arr[1]) || 0, Number(arr[2]) || 0]
        : [0, 0, 0];
    return {
      totals: toTri(parsed?.totals),
      wins: toTri(parsed?.wins),
      bombs: toTri(parsed?.bombs),
      seriesRoundIndex: Number(parsed?.seriesRoundIndex) || 0,
      history: Array.isArray(parsed?.history) ? parsed.history.slice(0, 200) : [],
    };
  } catch {
    return emptyScores();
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
  const [builtinOverrides, setBuiltinOverrides] = useState<BuiltinOverrides>(loadBuiltinOverrides);
  const [customPresets, setCustomPresets] = useState<LabPreset[]>(loadCustomPresets);
  const [activePresetId, setActivePresetId] = useState<string | null>(LAB_PRESETS[0].id);
  const [matchSettings, setMatchSettings] = useState<MatchSettings>(loadMatchSettings);
  const [gameState, setGameState] = useState<GameState>(() =>
    createSetupState(CLASSIC_DECK, CLASSIC_RULES)
  );
  const [showHome, setShowHome] = useState(true);
  const [showSetup, setShowSetup] = useState(false);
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
            if (msg.matchSettings) setMatchSettings(msg.matchSettings);
          } else if (msg.type === 'START_GAME') {
            setDeckConfig(msg.deckConfig);
            setRuleConfig(msg.ruleConfig);
            if (msg.matchSettings) setMatchSettings(msg.matchSettings);
            setMultiSeats(msg.seats);
            setMultiModalOpen(false);
            setShowHome(false);
            setShowSetup(false);
            setDrawerOpen(false);
            setRevealHands(false);
            if (Array.isArray(msg.sessionScores) && msg.sessionScores.length === 3) {
              setStoredScores((prev) => ({
                ...prev,
                totals: [msg.sessionScores![0], msg.sessionScores![1], msg.sessionScores![2]],
                seriesRoundIndex: msg.seriesRoundIndex ?? prev.seriesRoundIndex,
              }));
            }
            const dealt = dealNewGame(
              msg.deckConfig,
              msg.ruleConfig,
              msg.dealSeed,
              false,
              false,
              { id: msg.presetId, name: msg.presetName },
              msg.matchSettings
                ? { baseScore: msg.matchSettings.baseScore, multiplierCap: msg.matchSettings.multiplierCap }
                : undefined
            );
            dealt.players = dealt.players.map((p, idx) => ({
              ...p,
              name: msg.seats[idx]?.name ?? p.name,
              isHuman: !msg.seats[idx]?.isAi,
            }));
            setGameState(dealt);
          } else if (msg.type === 'SETTINGS_UPDATE') {
            setMatchSettings(msg.matchSettings);
            setGameState((prev) => ({
              ...prev,
              baseScore: msg.matchSettings.baseScore,
              multiplierCap: msg.matchSettings.multiplierCap,
            }));
          } else if (msg.type === 'SCORE_RESET') {
            setStoredScores(emptyScores());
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

  // 对局自然结束时自动静默保存轻量化记录；仅定局模式累加本场积分/胜场/炸弹
  useEffect(() => {
    if (replayRecord) return;
    if (gameState.phase !== 'finished' || gameState.winnerId === null) return;
    const key = `${gameState.dealSeed}-${gameState.playCount}-${gameState.winnerId}`;
    if (!savedSeedsRef.current.has(key)) {
      savedSeedsRef.current.add(key);
      const rec = buildMatchRecord(gameState);
      saveMatchRecord(rec).then(() => refreshMatchList());
    }
    if (matchSettings.mode === 'series' && gameState.lastScoreDeltas && !scoredKeysRef.current.has(key)) {
      scoredKeysRef.current.add(key);
      const deltas = gameState.lastScoreDeltas;
      const bombCounts = gameState.players.map((p) => p.bombsUsed);
      setStoredScores((prev) => {
        const nextTotals: [number, number, number] = [
          prev.totals[0] + (deltas[0] ?? 0),
          prev.totals[1] + (deltas[1] ?? 0),
          prev.totals[2] + (deltas[2] ?? 0),
        ];
        const nextWins: [number, number, number] = [
          prev.wins[0] + ((deltas[0] ?? 0) > 0 ? 1 : 0),
          prev.wins[1] + ((deltas[1] ?? 0) > 0 ? 1 : 0),
          prev.wins[2] + ((deltas[2] ?? 0) > 0 ? 1 : 0),
        ];
        const nextBombs: [number, number, number] = [
          prev.bombs[0] + (bombCounts[0] ?? 0),
          prev.bombs[1] + (bombCounts[1] ?? 0),
          prev.bombs[2] + (bombCounts[2] ?? 0),
        ];
        const entry: ScoreRoundRecord = {
          id: `sc-${Date.now()}-${gameState.dealSeed}`,
          playedAt: new Date().toISOString(),
          presetName: gameState.activePresetName || '未命名搭配',
          baseScore: gameState.baseScore,
          multiplier: gameState.multiplier,
          springType: gameState.springType,
          landlordWon: Boolean(gameState.players[gameState.winnerId!]?.isLandlord),
          winnerId: gameState.winnerId!,
          bombCounts,
          deltas: deltas.slice(),
          names: gameState.players.map((p) => p.name.replace(/^.*?·\s*/, '')),
          totalsAfter: nextTotals.slice(),
        };
        return {
          totals: nextTotals,
          wins: nextWins,
          bombs: nextBombs,
          seriesRoundIndex: prev.seriesRoundIndex + 1,
          history: [entry, ...prev.history].slice(0, 200),
        };
      });
    }
  }, [gameState, matchSettings.mode, replayRecord, refreshMatchList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(storedScores));
    } catch {
      // ignore storage quota errors
    }
  }, [storedScores]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BUILTIN_OVERRIDES_KEY, JSON.stringify(builtinOverrides));
    } catch {
      // ignore
    }
  }, [builtinOverrides]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MATCH_SETTINGS_KEY, JSON.stringify(matchSettings));
    } catch {
      // ignore
    }
  }, [matchSettings]);

  const handleResetScores = useCallback(() => {
    setStoredScores(emptyScores());
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'SCORE_RESET' });
    }
  }, []);

  const handleChangeMatchSettings = useCallback((next: MatchSettings) => {
    if (multiModeRef.current === 'guest') return;
    setMatchSettings(next);
    setGameState((prev) => ({
      ...prev,
      baseScore: next.baseScore,
      multiplierCap: next.multiplierCap,
    }));
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'SETTINGS_UPDATE', matchSettings: next });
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
      setShowHome(false);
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

  const effectiveBuiltinPresets: LabPreset[] = React.useMemo(
    () =>
      LAB_PRESETS.map((p) => {
        const ov = builtinOverrides[p.id];
        if (!ov) return p;
        const sum = summarizeDeck(ov.deck, 3);
        return {
          ...p,
          badge: `${sum.totalCards} 张`,
          deck: ov.deck,
          rules: ov.rules,
        };
      }),
    [builtinOverrides]
  );
  const overriddenBuiltinIds = React.useMemo(
    () => new Set(Object.keys(builtinOverrides)),
    [builtinOverrides]
  );

  const handleSaveCustomPreset = useCallback(
    (name: string) => {
      const id = `custom-${Date.now()}`;
      const item = buildPresetPayload(id, name);
      setCustomPresets((prev) => [...prev, item]);
      setActivePresetId(id);
    },
    [buildPresetPayload]
  );

  const handleUpdatePreset = useCallback(
    (id: string) => {
      const isBuiltin = LAB_PRESETS.some((p) => p.id === id);
      if (isBuiltin) {
        setBuiltinOverrides((prev) => ({
          ...prev,
          [id]: {
            deck: {
              ...deckConfig,
              extraFaceNames: [...deckConfig.extraFaceNames],
              jokerOrder: [...deckConfig.jokerOrder],
            },
            rules: { ...ruleConfig },
          },
        }));
      } else {
        setCustomPresets((prev) =>
          prev.map((p) => (p.id === id ? buildPresetPayload(p.id, p.name) : p))
        );
      }
    },
    [deckConfig, ruleConfig, buildPresetPayload]
  );

  const handleResetBuiltinPreset = useCallback((id: string) => {
    const orig = LAB_PRESETS.find((p) => p.id === id);
    if (!orig) return;
    setBuiltinOverrides((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setDeckConfig(orig.deck);
    setRuleConfig(orig.rules);
    setGameState((prev) => updateRulesLive(prev, orig.rules));
  }, []);

  const handleDeleteCustomPreset = useCallback((id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
    setActivePresetId((cur) => (cur === id ? null : cur));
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
    setActivePresetId(presetId);
    setGameState((prev) => updateRulesLive(prev, rules));
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'RULE_UPDATE', rules });
    }
  }, []);

  const startDealWithScores = useCallback(
    (scoresSnapshot: StoredScores, settingsSnapshot: MatchSettings) => {
      handleExitReplay();
      setShowHome(false);
      setShowSetup(false);
      setDrawerOpen(false);
      setMultiModalOpen(false);
      const found = [...effectiveBuiltinPresets, ...customPresets].find((p) => p.id === activePresetId);
      const name = found?.name ?? '未命名搭配';
      const seed = Math.floor(Math.random() * 1_000_000);
      const dealt = dealNewGame(
        deckConfig,
        ruleConfig,
        seed,
        false,
        false,
        { id: activePresetId, name },
        { baseScore: settingsSnapshot.baseScore, multiplierCap: settingsSnapshot.multiplierCap }
      );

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
          presetId: activePresetId,
          presetName: name,
          sessionScores: scoresSnapshot.totals.slice(),
          seriesRoundIndex: scoresSnapshot.seriesRoundIndex,
          matchSettings: settingsSnapshot,
        });
      }
      setGameState(dealt);
    },
    [deckConfig, ruleConfig, activePresetId, effectiveBuiltinPresets, customPresets, handleExitReplay]
  );

  const handleStartGame = useCallback(() => {
    startDealWithScores(storedScores, matchSettings);
  }, [startDealWithScores, storedScores, matchSettings]);

  const handleStartNewSeries = useCallback(() => {
    const fresh = emptyScores();
    setStoredScores(fresh);
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'SCORE_RESET' });
    }
    startDealWithScores(fresh, matchSettings);
  }, [startDealWithScores, matchSettings]);

  const handleSelectSoloSeries = useCallback(
    (length: SeriesLength) => {
      const nextSettings: MatchSettings = {
        ...matchSettings,
        mode: 'series',
        seriesLength: length,
        turnTimerSeconds: matchSettings.turnTimerSeconds === 0 ? 20 : matchSettings.turnTimerSeconds,
      };
      setMatchSettings(nextSettings);
      setStoredScores(emptyScores());
      setShowHome(false);
      setShowSetup(true);
    },
    [matchSettings]
  );

  const handleSelectFreeLab = useCallback(() => {
    const nextSettings: MatchSettings = {
      ...matchSettings,
      mode: 'free',
      turnTimerSeconds: 0,
    };
    setMatchSettings(nextSettings);
    setShowHome(false);
    setShowSetup(true);
  }, [matchSettings]);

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
        matchSettings={matchSettings}
        seriesRoundIndex={storedScores.seriesRoundIndex}
        seriesComplete={
          matchSettings.mode === 'series' &&
          gameState.phase === 'finished' &&
          storedScores.seriesRoundIndex >= matchSettings.seriesLength
        }
        sessionScores={storedScores.totals}
        sessionWins={storedScores.wins}
        sessionBombs={storedScores.bombs}
        scoreHistory={storedScores.history}
        onTrackerOpenRef={trackerOpenSetterRef}
        onResetScores={handleResetScores}
        onStartNewSeries={handleStartNewSeries}
        onReturnToHome={() => {
          setDrawerOpen(false);
          setShowSetup(false);
          setShowHome(true);
        }}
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

      {showHome && (
        <HomeZoneModal
          theme={theme}
          defaultSeriesLength={matchSettings.seriesLength}
          onCycleTheme={() => setTheme((t) => THEMES[(THEMES.indexOf(t) + 1) % THEMES.length])}
          onSelectSoloSeries={handleSelectSoloSeries}
          onSelectFreeLab={handleSelectFreeLab}
          onSelectMultiplayer={() => {
            setShowHome(false);
            setShowSetup(true);
            setMultiModalOpen(true);
          }}
          onOpenReplay={() => {
            refreshMatchList();
            setReplayModalOpen(true);
          }}
          canReturnToGame={gameState.phase !== 'setup'}
          onReturnToGame={() => setShowHome(false)}
        />
      )}

      {!showHome && showSetup && (
        <DebugMatrixDrawer
          mode="setup"
          deckConfig={deckConfig}
          ruleConfig={ruleConfig}
          gameState={gameState}
          revealHands={revealHands}
          simHistory={simHistory}
          builtinPresets={effectiveBuiltinPresets}
          overriddenBuiltinIds={overriddenBuiltinIds}
          customPresets={customPresets}
          activePresetId={activePresetId}
          matchSettings={matchSettings}
          sessionScores={storedScores.totals}
          sessionWins={storedScores.wins}
          sessionBombs={storedScores.bombs}
          seriesRoundIndex={storedScores.seriesRoundIndex}
          canReturnToGame={gameState.phase !== 'setup'}
          rulesReadOnly={multiMode === 'guest'}
          onChangeDeck={handleChangeDeck}
          onChangeRules={handleChangeRules}
          onChangeMatchSettings={handleChangeMatchSettings}
          onResetScores={handleResetScores}
          onApplyPreset={handleApplyPreset}
          onSaveCustomPreset={handleSaveCustomPreset}
          onUpdatePreset={handleUpdatePreset}
          onResetBuiltinPreset={handleResetBuiltinPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          onStartGame={handleStartGame}
          onReturnToGame={() => setShowSetup(false)}
          onReturnToHome={() => {
            setShowSetup(false);
            setShowHome(true);
          }}
          onAddSimResult={(s) => setSimHistory((h) => [s, ...h].slice(0, 12))}
          onClearSimHistory={() => setSimHistory([])}
        />
      )}

      {!showHome && !showSetup && drawerOpen && (
        <DebugMatrixDrawer
          mode="drawer"
          deckConfig={replayRecord ? replayRecord.deckConfig : deckConfig}
          ruleConfig={replayState ? replayState.ruleConfig : ruleConfig}
          gameState={displayState}
          revealHands={revealHands}
          simHistory={simHistory}
          builtinPresets={effectiveBuiltinPresets}
          overriddenBuiltinIds={overriddenBuiltinIds}
          customPresets={customPresets}
          activePresetId={replayRecord ? null : activePresetId}
          matchSettings={matchSettings}
          sessionScores={storedScores.totals}
          sessionWins={storedScores.wins}
          sessionBombs={storedScores.bombs}
          seriesRoundIndex={storedScores.seriesRoundIndex}
          rulesReadOnly={multiMode === 'guest'}
          onChangeDeck={handleChangeDeck}
          onChangeRules={handleChangeRules}
          onChangeMatchSettings={handleChangeMatchSettings}
          onResetScores={handleResetScores}
          onApplyPreset={handleApplyPreset}
          onSaveCustomPreset={handleSaveCustomPreset}
          onUpdatePreset={handleUpdatePreset}
          onResetBuiltinPreset={handleResetBuiltinPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          onStartGame={handleStartGame}
          onClose={() => setDrawerOpen(false)}
          onReturnToHome={() => {
            setDrawerOpen(false);
            setShowHome(true);
          }}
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
