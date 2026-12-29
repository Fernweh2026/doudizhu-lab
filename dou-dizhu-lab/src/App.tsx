import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { decideAiBid, decideAiPlay } from './ai/aiPlayer';
import { decideMasterAiPlayAsync } from './ai/ismcts';
import { AppearanceModal } from './components/AppearanceModal';
import { DebugMatrixDrawer } from './components/DebugMatrixDrawer';
import { GameTable } from './components/GameTable';
import { CardBackThemeProvider } from './components/PlayingCard';
import { HomeZoneModal } from './components/HomeZoneModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { ReplayModal } from './components/ReplayModal';
import { summarizeDeck } from './engine/deck';
import {
  DEFAULT_WIN_STREAK_CONFIG,
  applyBidAction,
  applyPassAction,
  applyPlayAction,
  applyWinStreakToDeltas,
  buildMatchRecord,
  createSetupState,
  dealNewGame,
  finishDealingAnimation,
  normalizeWinStreakConfig,
  reconstructReplayState,
  undoLastHumanTurn,
  updateRulesLive,
} from './engine/gameEngine';
import { CLASSIC_DECK, CLASSIC_RULES, LAB_PRESETS, LabPreset } from './engine/presets';
import { Card, DeckConfig, GameState, MatchAction, MatchRecord, MatchSettings, RuleConfig, ScoreRoundRecord, SeriesLength, SimStats, ThemeId } from './engine/types';
import {
  AppearanceSettings,
  BUILTIN_BGM_TRACKS,
  DEFAULT_APPEARANCE,
  SkinPreset,
} from './types/appearance';
import {
  MediaAssetSummary,
  deleteMediaAsset,
  getMediaAssetUrl,
  listMediaAssets,
  mergeAppearance,
  saveAppearance,
  saveMediaAsset,
  loadAppearance,
  loadSkinPresets,
  saveSkinPresets,
} from './utils/appearanceStore';
import { clearAllMatchRecords, deleteMatchRecord, loadMatchRecords, saveMatchRecord } from './utils/matchStore';
import { generateRoomCode, NetMessage, RoomGuest, RoomHost, SeatInfo } from './utils/multiplayer';
import {
  MusicStyle,
  playBgmTrack,
  playBidSound,
  playBombImpact,
  playCardSnap,
  playChime,
  playOutcomeSfx,
  playPassSound,
  playSequenceSound,
  setAutoPauseInBackground,
  setBgmVolume,
  setSfxVolume,
  setSoundMuted,
} from './utils/sound';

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
  aiLevel: 'advanced',
  winStreak: { ...DEFAULT_WIN_STREAK_CONFIG },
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
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_MATCH_SETTINGS,
      ...parsed,
      winStreak: normalizeWinStreakConfig(parsed?.winStreak),
    };
  } catch {
    return DEFAULT_MATCH_SETTINGS;
  }
}

interface StoredScores {
  totals: [number, number, number];
  wins: [number, number, number];
  bombs: [number, number, number];
  streaks: [number, number, number];
  seriesRoundIndex: number;
  history: ScoreRoundRecord[];
}

function emptyScores(): StoredScores {
  return {
    totals: [0, 0, 0],
    wins: [0, 0, 0],
    bombs: [0, 0, 0],
    streaks: [0, 0, 0],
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
      streaks: toTri(parsed?.streaks),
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
  const [paused, setPaused] = useState(false);
  const [revealHands, setRevealHands] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceSettings>(loadAppearance);
  const [skinPresets, setSkinPresets] = useState<SkinPreset[]>(loadSkinPresets);
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);
  const autoPausedByAppearanceRef = React.useRef(false);
  const autoPausedBySetupRef = React.useRef(false);
  const [customBgAssets, setCustomBgAssets] = useState<MediaAssetSummary[]>([]);
  const [customBgmAssets, setCustomBgmAssets] = useState<MediaAssetSummary[]>([]);
  const [customAvatarAssets, setCustomAvatarAssets] = useState<MediaAssetSummary[]>([]);
  const [victorySfxAsset, setVictorySfxAsset] = useState<MediaAssetSummary | null>(null);
  const [defeatSfxAsset, setDefeatSfxAsset] = useState<MediaAssetSummary | null>(null);
  const [bgPreviewUrl, setBgPreviewUrl] = useState<string | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [victorySfxUrl, setVictorySfxUrl] = useState<string | null>(null);
  const [defeatSfxUrl, setDefeatSfxUrl] = useState<string | null>(null);

  const theme = appearance.bg.theme;
  const muted = appearance.audio.sfxMuted;
  const musicStyle: MusicStyle =
    appearance.audio.activeTrackId === 'builtin:gothic'
      ? 'gothic'
      : appearance.audio.activeTrackId === 'builtin:garden'
      ? 'garden'
      : appearance.audio.activeTrackId === 'builtin:happy'
      ? 'happy'
      : appearance.audio.activeTrackId.startsWith('custom:')
      ? 'gothic'
      : 'off';

  const [storedScores, setStoredScores] = useState<StoredScores>(loadStoredScores);
  const scoredKeysRef = React.useRef<Set<string>>(new Set());
  const [simHistory, setSimHistory] = useState<SimStats[]>([]);

  // 历史记录与回放状态
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [matchRecords, setMatchRecords] = useState<MatchRecord[]>([]);
  const [matchBytes, setMatchBytes] = useState(0);
  const [matchStorage, setMatchStorage] = useState<'disk' | 'indexeddb' | 'local'>('disk');
  const [matchLoading, setMatchLoading] = useState(false);
  const trackerOpenSetterRef = React.useRef<((open: boolean) => boolean) | null>(null);
  const isNativeApp = Capacitor.isNativePlatform();

  const [replayRecord, setReplayRecord] = useState<MatchRecord | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<0.5 | 1 | 2>(1);
  const [replayState, setReplayState] = useState<GameState | null>(null);
  // 重打来源（仅历史回放「重打」衍生局有值；重打允许悔牌与开透视，且独立不计入定局总分）
  const [rematchSource, setRematchSource] = useState<{ id: string; label: string } | null>(null);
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
  const pendingBidsRef = React.useRef<Array<{ seat: number; accept: boolean }>>([]);
  const gameStateRef = React.useRef(gameState);
  gameStateRef.current = gameState;
  const deckConfigRef = React.useRef(deckConfig);
  deckConfigRef.current = deckConfig;
  const ruleConfigRef = React.useRef(ruleConfig);
  ruleConfigRef.current = ruleConfig;
  const matchSettingsRef = React.useRef(matchSettings);
  matchSettingsRef.current = matchSettings;
  const multiModeRef = React.useRef(multiMode);
  multiModeRef.current = multiMode;
  const localSeatRef = React.useRef(localSeat);
  localSeatRef.current = localSeat;
  const showHomeRef = React.useRef(showHome);
  showHomeRef.current = showHome;
  const showSetupRef = React.useRef(showSetup);
  showSetupRef.current = showSetup;
  const replayRecordRef = React.useRef(replayRecord);
  replayRecordRef.current = replayRecord;

  // 单机定局 / 自由实验切屏或切后台时自动暂停（冻结 AI 与倒计时，联机不暂停）
  useEffect(() => {
    const autoPauseIfPlaying = () => {
      if (multiModeRef.current !== 'idle') return;
      if (replayRecordRef.current) return;
      if (showHomeRef.current || showSetupRef.current) return;
      const ph = gameStateRef.current.phase;
      if (ph === 'bidding' || ph === 'playing') {
        setPaused(true);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') autoPauseIfPlaying();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', autoPauseIfPlaying);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', autoPauseIfPlaying);
    };
  }, []);

  // 统一执行一条网络同步动作（副作用放在 state updater 之外，避免 StrictMode 重复响声或无效响声）
  const applyRemoteAction = useCallback((action: MatchAction) => {
    const prev = gameStateRef.current;
    if (action.kind === 'bid') {
      if (prev.phase !== 'bidding' && prev.phase !== 'dealing') return;
      const base = prev.phase === 'dealing' ? { ...prev, phase: 'bidding' as const } : prev;
      if (base.biddingTurn !== action.playerId) return;
      const next = applyBidAction(base, action.playerId, action.accept, { withDealingAnim: true });
      gameStateRef.current = next;
      setGameState(next);
      playBidSound(action.accept);
      return;
    }
    if (action.kind === 'play') {
      const idSet = new Set(action.cardIds);
      const cards = prev.players[action.playerId].hand.filter((c) => idSet.has(c.id));
      const res = applyPlayAction(prev, action.playerId, cards, action.reason);
      if (res.error) return;
      gameStateRef.current = res.state;
      setGameState(res.state);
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
      return;
    }
    if (action.kind === 'pass') {
      const res = applyPassAction(prev, action.playerId, action.reason);
      if (res.error) return;
      gameStateRef.current = res.state;
      setGameState(res.state);
      playPassSound();
      return;
    }
    if (action.kind === 'rule') {
      const next = updateRulesLive(prev, action.rules);
      gameStateRef.current = next;
      setGameState(next);
    }
  }, []);

  // 房主发牌动画结束进入叫分时，自动冲刷客机提前发来的 INTENT_BID
  useEffect(() => {
    if (multiMode !== 'host' || gameState.phase !== 'bidding' || pendingBidsRef.current.length === 0) return;
    const queued = pendingBidsRef.current.splice(0);
    for (const item of queued) {
      const cur = gameStateRef.current;
      if (cur.phase === 'bidding' && cur.biddingTurn === item.seat) {
        const action: MatchAction = { kind: 'bid', playerId: item.seat, accept: item.accept };
        applyRemoteAction(action);
        hostRef.current?.broadcast({ type: 'ACTION', action });
      }
    }
  }, [multiMode, gameState.phase, gameState.biddingTurn, applyRemoteAction]);

  const handleLeaveRoom = useCallback((silent = false) => {
    hostRef.current?.destroy(silent);
    hostRef.current = null;
    guestRef.current?.destroy();
    guestRef.current = null;
    pendingBidsRef.current = [];
    setMultiMode('idle');
    setRoomCode(null);
    setLocalSeat(0);
    setMultiStatus('');
    setMultiError(false);
    // 退房后把所有座位恢复为「0 号位真人、1/2 号位 AI」，防止单机桌卡在等不存在的真人
    setGameState((prev) => ({
      ...prev,
      players: prev.players.map((p, idx) => ({
        ...p,
        isHuman: idx === 0,
      })),
    }));
  }, []);

  const handleCreateRoom = useCallback(async () => {
    handleLeaveRoom(true);
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generateRoomCode();
      const host = new RoomHost(
        code,
        playerName.trim() || '房主',
        (msg: NetMessage) => {
          const cur = gameStateRef.current;
          if (msg.type === 'INTENT_BID') {
            if (cur.phase === 'dealing') {
              pendingBidsRef.current.push({ seat: msg.seat, accept: msg.accept });
              return;
            }
            if (cur.phase === 'bidding' && cur.biddingTurn === msg.seat) {
              const action: MatchAction = { kind: 'bid', playerId: msg.seat, accept: msg.accept };
              applyRemoteAction(action);
              host.broadcast({ type: 'ACTION', action });
            }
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
        },
        () => ({
          deckConfig: deckConfigRef.current,
          ruleConfig: ruleConfigRef.current,
          matchSettings: matchSettingsRef.current,
        }),
        (disconnectedSeat) => {
          // 客机中途断线：立即转交 AI 托管，防止整桌卡死
          setGameState((prev) => ({
            ...prev,
            players: prev.players.map((p, idx) =>
              idx === disconnectedSeat ? { ...p, isHuman: false } : p
            ),
          }));
        }
      );
      hostRef.current = host;
      setMultiMode('host');
      setRoomCode(code);
      setLocalSeat(0);
      try {
        await host.start();
        return;
      } catch (err) {
        const errCode = err instanceof Error ? err.message : '';
        host.destroy(true);
        hostRef.current = null;
        if (errCode === 'unavailable-id' && attempt < 2) {
          continue;
        }
        // 保留 peer.on('error') 已写入的 multiStatus / multiError，不再被 handleLeaveRoom 擦除！
        setMultiMode('idle');
        setRoomCode(null);
        setLocalSeat(0);
        return;
      }
    }
  }, [playerName, applyRemoteAction, handleLeaveRoom]);

  const handleJoinRoom = useCallback(
    async (code: string) => {
      handleLeaveRoom(true);
      const guest = new RoomGuest(
        (msg: NetMessage) => {
          if (msg.type === 'ASSIGN_SEAT') {
            setLocalSeat(msg.seat);
            setRoomCode(msg.roomCode);
          } else if (msg.type === 'LOBBY_SYNC') {
            setMultiSeats(msg.seats);
            setDeckConfig(msg.deckConfig);
            setRuleConfig(msg.ruleConfig);
            if (msg.matchSettings) {
              setMatchSettings({
                ...msg.matchSettings,
                winStreak: normalizeWinStreakConfig(msg.matchSettings.winStreak),
              });
            }
          } else if (msg.type === 'START_GAME') {
            setReplayPlaying(false);
            setReplayRecord(null);
            setReplayState(null);
            setRematchSource(null);
            setPaused(false);
            setDeckConfig(msg.deckConfig);
            setRuleConfig(msg.ruleConfig);
            if (msg.matchSettings) {
              setMatchSettings({
                ...msg.matchSettings,
                winStreak: normalizeWinStreakConfig(msg.matchSettings.winStreak),
              });
            }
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
                streaks:
                  Array.isArray(msg.sessionStreaks) && msg.sessionStreaks.length === 3
                    ? [msg.sessionStreaks[0], msg.sessionStreaks[1], msg.sessionStreaks[2]]
                    : prev.streaks,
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
            setMatchSettings({
              ...msg.matchSettings,
              winStreak: normalizeWinStreakConfig(msg.matchSettings.winStreak),
            });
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
          } else if (msg.type === 'ROOM_FULL') {
            handleLeaveRoom(true);
            setMultiStatus('房间已满（最多 3 人）');
            setMultiError(true);
          } else if (msg.type === 'HOST_CLOSED') {
            handleLeaveRoom(true);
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
    const key = `${rematchSource ? `rm-${rematchSource.id}-` : ''}${gameState.dealSeed}-${gameState.playCount}-${gameState.winnerId}`;
    if (!savedSeedsRef.current.has(key)) {
      savedSeedsRef.current.add(key);
      const rec = buildMatchRecord(gameState, {
        rematchOfId: rematchSource?.id,
        rematchOfLabel: rematchSource?.label,
      });
      saveMatchRecord(rec).then(() => refreshMatchList());
    }
    if (!rematchSource && matchSettings.mode === 'series' && gameState.lastScoreDeltas && !scoredKeysRef.current.has(key)) {
      scoredKeysRef.current.add(key);
      const baseDeltas = gameState.lastScoreDeltas;
      const bombCounts = gameState.players.map((p) => p.bombsUsed);
      setStoredScores((prev) => {
        const settled = applyWinStreakToDeltas(
          baseDeltas,
          gameState.baseScore,
          gameState.multiplier,
          gameState.multiplierCap,
          prev.streaks,
          matchSettings.winStreak
        );
        const deltas = settled.deltas;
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
          streakBonuses: settled.streakBonuses.slice(),
          streakMultipliers: settled.streakMultipliers.slice(),
          roundKey: key,
          names: gameState.players.map((p) => p.name.replace(/^.*?·\s*/, '')),
          totalsAfter: nextTotals.slice(),
        };
        return {
          totals: nextTotals,
          wins: nextWins,
          bombs: nextBombs,
          streaks: settled.nextStreaks,
          seriesRoundIndex: prev.seriesRoundIndex + 1,
          history: [entry, ...prev.history].slice(0, 200),
        };
      });
    }
  }, [gameState, matchSettings.mode, matchSettings.winStreak, replayRecord, rematchSource, refreshMatchList]);

  useEffect(() => {
    if (multiModeRef.current === 'guest') return;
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
    if (multiModeRef.current === 'guest') return;
    try {
      window.localStorage.setItem(MATCH_SETTINGS_KEY, JSON.stringify(matchSettings));
    } catch {
      // ignore
    }
  }, [matchSettings]);

  const handleResetScores = useCallback(() => {
    if (multiModeRef.current === 'guest') return;
    setStoredScores(emptyScores());
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'SCORE_RESET' });
    }
  }, []);

  const handleChangeMatchSettings = useCallback((next: MatchSettings) => {
    if (multiModeRef.current === 'guest') return;
    const normalized: MatchSettings = {
      ...next,
      winStreak: normalizeWinStreakConfig(next.winStreak),
    };
    setMatchSettings(normalized);
    setGameState((prev) => ({
      ...prev,
      baseScore: normalized.baseScore,
      multiplierCap: normalized.multiplierCap,
    }));
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcast({ type: 'SETTINGS_UPDATE', matchSettings: normalized });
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
      if (multiModeRef.current !== 'idle') return;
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
    if (!rematchSource) setRevealHands(false);
  }, [rematchSource]);

  const handleStartRematch = useCallback(
    (record: MatchRecord) => {
      if (multiModeRef.current !== 'idle') return;
      setReplayPlaying(false);
      setReplayRecord(null);
      setReplayState(null);
      setReplayModalOpen(false);
      setShowHome(false);
      setShowSetup(false);
      setDrawerOpen(false);
      setPaused(false);
      autoPausedBySetupRef.current = false;
      setRevealHands(false); // 重打允许随时点「明牌」开启透视，默认先保持关闭
      const rootId = record.rematchOfId ?? record.id;
      const rootLabel = record.rematchOfLabel ?? record.presetName;
      setRematchSource({ id: rootId, label: rootLabel });
      setDeckConfig({
        ...record.deckConfig,
        extraFaceNames: [...record.deckConfig.extraFaceNames],
        jokerOrder: [...record.deckConfig.jokerOrder],
      });
      setRuleConfig({ ...record.initialRuleConfig });
      setActivePresetId(record.presetId);
      const dealt = dealNewGame(
        record.deckConfig,
        record.initialRuleConfig,
        record.dealSeed,
        false,
        false,
        { id: record.presetId, name: record.presetName },
        { baseScore: matchSettings.baseScore, multiplierCap: matchSettings.multiplierCap }
      );
      setGameState(dealt);
    },
    [matchSettings.baseScore, matchSettings.multiplierCap]
  );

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

  const refreshMediaAssets = useCallback(async () => {
    const all = await listMediaAssets();
    setCustomBgAssets(all.filter((a) => a.kind === 'bg'));
    setCustomBgmAssets(all.filter((a) => a.kind === 'bgm'));
    setCustomAvatarAssets(all.filter((a) => a.kind === 'avatar'));
    setVictorySfxAsset(all.find((a) => a.kind === 'victory-sfx') ?? null);
    setDefeatSfxAsset(all.find((a) => a.kind === 'defeat-sfx') ?? null);
  }, []);

  useEffect(() => {
    refreshMediaAssets();
  }, [refreshMediaAssets]);

  useEffect(() => {
    saveAppearance(appearance);
    document.documentElement.setAttribute('data-theme', appearance.bg.theme);
    document.documentElement.setAttribute('data-table-style', appearance.bg.tableStyle);
    document.documentElement.style.setProperty('--table-ring-opacity', String(appearance.bg.ringOpacity));
    setBgmVolume(appearance.audio.bgmVolume);
    setSfxVolume(appearance.audio.sfxVolume);
    setSoundMuted(appearance.audio.sfxMuted);
    setAutoPauseInBackground(appearance.audio.autoPauseInBackground);
  }, [appearance]);

  useEffect(() => {
    saveSkinPresets(skinPresets);
  }, [skinPresets]);

  // 同步昵称到联机默认名
  useEffect(() => {
    const nick = appearance.profile.nickname.trim();
    if (nick && nick !== '你') setPlayerName(nick);
  }, [appearance.profile.nickname]);

  // 解析自定义背景 / 头像 / 结算音效 URL
  useEffect(() => {
    let alive = true;
    getMediaAssetUrl(appearance.bg.customBgImageId).then((url) => {
      if (alive) setBgPreviewUrl(url);
    });
    return () => { alive = false; };
  }, [appearance.bg.customBgImageId]);

  useEffect(() => {
    let alive = true;
    getMediaAssetUrl(appearance.profile.customAvatarImageId).then((url) => {
      if (alive) setAvatarPreviewUrl(url);
    });
    return () => { alive = false; };
  }, [appearance.profile.customAvatarImageId]);

  useEffect(() => {
    let alive = true;
    getMediaAssetUrl(appearance.audio.victorySfxId).then((url) => {
      if (alive) setVictorySfxUrl(url);
    });
    return () => { alive = false; };
  }, [appearance.audio.victorySfxId]);

  useEffect(() => {
    let alive = true;
    getMediaAssetUrl(appearance.audio.defeatSfxId).then((url) => {
      if (alive) setDefeatSfxUrl(url);
    });
    return () => { alive = false; };
  }, [appearance.audio.defeatSfxId]);

  // 监听 activeTrackId 切换背景音乐（内置或 IndexedDB 自定义 MP3）
  useEffect(() => {
    let alive = true;
    const tid = appearance.audio.activeTrackId;
    if (tid.startsWith('custom:')) {
      const assetId = tid.slice('custom:'.length);
      getMediaAssetUrl(assetId).then((url) => {
        if (!alive) return;
        playBgmTrack(tid, url);
      });
    } else {
      playBgmTrack(tid);
    }
    return () => { alive = false; };
  }, [appearance.audio.activeTrackId]);

  const activeTrackLabel = React.useMemo(() => {
    const tid = appearance.audio.activeTrackId;
    if (tid === 'off') return '无配乐';
    const builtin = BUILTIN_BGM_TRACKS.find((t) => t.id === tid);
    if (builtin) return builtin.label;
    if (tid.startsWith('custom:')) {
      const assetId = tid.slice('custom:'.length);
      const found = customBgmAssets.find((a) => a.id === assetId);
      return found ? found.name.replace(/\.[^.]+$/, '').slice(0, 10) : '本地音乐';
    }
    return '无配乐';
  }, [appearance.audio.activeTrackId, customBgmAssets]);

  const handleCycleMusic = useCallback(() => {
    setAppearance((prev) => {
      const validIds = prev.audio.playlistIds.filter(
        (id) =>
          BUILTIN_BGM_TRACKS.some((t) => t.id === id) ||
          customBgmAssets.some((a) => `custom:${a.id}` === id)
      );
      if (validIds.length === 0) {
        return { ...prev, audio: { ...prev.audio, activeTrackId: 'off' } };
      }
      const cur = prev.audio.activeTrackId;
      let nextId: string;
      if (prev.audio.playlistOrder === 'shuffle' && validIds.length > 1) {
        const pool = validIds.filter((id) => id !== cur);
        nextId = pool[Math.floor(Math.random() * pool.length)];
      } else {
        const ring = ['off', ...validIds];
        nextId = ring[(ring.indexOf(cur) + 1) % ring.length];
      }
      return { ...prev, audio: { ...prev.audio, activeTrackId: nextId } };
    });
  }, [customBgmAssets]);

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
    if (multiModeRef.current === 'guest') return;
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
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcastLobby(orig.deck, orig.rules, matchSettingsRef.current);
      hostRef.current?.broadcast({ type: 'RULE_UPDATE', rules: orig.rules });
    }
  }, []);

  const handleDeleteCustomPreset = useCallback((id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
    setActivePresetId((cur) => (cur === id ? null : cur));
  }, []);

  const handleChangeDeck = useCallback((next: DeckConfig) => {
    if (multiModeRef.current === 'guest') return;
    setDeckConfig(next);
    if (multiModeRef.current === 'host') {
      hostRef.current?.broadcastLobby(next, ruleConfigRef.current, matchSettingsRef.current);
    }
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
      if (multiModeRef.current === 'guest') return;
      handleExitReplay();
      setRematchSource(null);
      setRevealHands(false);
      setShowHome(false);
      setShowSetup(false);
      setDrawerOpen(false);
      setPaused(false);
      autoPausedBySetupRef.current = false;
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
          sessionStreaks: scoresSnapshot.streaks.slice(),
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
    if (multiModeRef.current === 'guest') return;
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

  // 自动驱动 AI 叫地主 / 出牌节奏（回放/暂停时冻结；联机客机端不驱动 AI，全部由房主权威广播）
  useEffect(() => {
    if (replayRecord || paused) return;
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
      }, 1050);
      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === 'playing') {
      const turn = gameState.currentTurn;
      if (gameState.players[turn]?.isHuman) return;
      // 刚翻完底牌 + 飞入地主手牌，留足舒展的观赏时间
      const playDelay = gameState.playCount === 0 ? 2900 : 1300;
      const useMaster = (matchSettings.aiLevel ?? 'advanced') === 'master';

      let cancelled = false;
      let timer: number | undefined;

      const dispatchDecision = (
        decision: { action: 'play'; cards: Card[]; reason: string } | { action: 'pass'; reason: string }
      ) => {
        if (cancelled) return;
        const latest = gameStateRef.current;
        if (latest.phase !== 'playing' || latest.currentTurn !== turn) return;
        const action: MatchAction =
          decision.action === 'play'
            ? { kind: 'play', playerId: turn, cardIds: decision.cards.map((c) => c.id), reason: decision.reason }
            : { kind: 'pass', playerId: turn, reason: decision.reason };
        applyRemoteAction(action);
        if (multiModeRef.current === 'host') {
          hostRef.current?.broadcast({ type: 'ACTION', action });
        }
      };

      if (useMaster) {
        const startAt = Date.now();
        decideMasterAiPlayAsync(
          gameStateRef.current,
          turn,
          () => cancelled,
          { scoreMode: matchSettings.mode === 'series' }
        ).then((decision) => {
          if (cancelled || !decision) return;
          const remain = Math.max(0, playDelay - (Date.now() - startAt));
          timer = window.setTimeout(() => dispatchDecision(decision), remain);
        });
      } else {
        timer = window.setTimeout(() => {
          const prev = gameStateRef.current;
          if (prev.phase !== 'playing' || prev.currentTurn !== turn) return;
          dispatchDecision(decideAiPlay(prev, turn));
        }, playDelay);
      }

      return () => {
        cancelled = true;
        if (timer !== undefined) window.clearTimeout(timer);
      };
    }
  }, [
    replayRecord,
    paused,
    multiMode,
    matchSettings.aiLevel,
    matchSettings.mode,
    applyRemoteAction,
    gameState.phase,
    gameState.biddingTurn,
    gameState.currentTurn,
    gameState.playCount,
    gameState.bidResponses,
  ]);

  const handleOpenAppearance = useCallback(() => {
    const phase = gameStateRef.current.phase;
    const canAutoPause =
      appearance.audio.autoPauseOnAppearance &&
      multiModeRef.current === 'idle' &&
      !replayRecordRef.current &&
      !showHomeRef.current &&
      !showSetupRef.current &&
      (phase === 'bidding' || phase === 'playing') &&
      !paused;
    if (canAutoPause) {
      autoPausedByAppearanceRef.current = true;
      setPaused(true);
    }
    setAppearanceModalOpen(true);
  }, [appearance.audio.autoPauseOnAppearance, paused]);

  const handleCloseAppearance = useCallback(() => {
    setAppearanceModalOpen(false);
    if (autoPausedByAppearanceRef.current) {
      autoPausedByAppearanceRef.current = false;
      setPaused(false);
    }
  }, []);

  const handleOpenSetup = useCallback(() => {
    const phase = gameStateRef.current.phase;
    const canAutoPause =
      multiModeRef.current === 'idle' &&
      !replayRecordRef.current &&
      !showHomeRef.current &&
      (phase === 'bidding' || phase === 'playing') &&
      !paused;
    if (canAutoPause) {
      autoPausedBySetupRef.current = true;
      setPaused(true);
    }
    setShowSetup(true);
  }, [paused]);

  const handleCloseSetup = useCallback(() => {
    setShowSetup(false);
    if (autoPausedBySetupRef.current) {
      autoPausedBySetupRef.current = false;
      setPaused(false);
    }
  }, []);

  // 注册安卓系统返回键钩子：优先关闭弹窗/抽屉/实验台，避免直接误退 App
  useEffect(() => {
    const win = window as unknown as { __handleAndroidBack?: () => boolean };
    win.__handleAndroidBack = () => {
      if (appearanceModalOpen) {
        handleCloseAppearance();
        return true;
      }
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
        handleCloseSetup();
        return true;
      }
      if (trackerOpenSetterRef.current && trackerOpenSetterRef.current(false)) {
        return true;
      }
      return false;
    };
    return () => {
      delete win.__handleAndroidBack;
    };
  }, [appearanceModalOpen, multiModalOpen, replayModalOpen, drawerOpen, showSetup, handleCloseAppearance, handleCloseSetup]);

  const displayState = replayState ?? gameState;
  const canReveal = multiMode === 'idle' && (Boolean(replayRecord) || Boolean(rematchSource));
  const canUndo =
    multiMode === 'idle' &&
    !replayRecord &&
    (matchSettings.mode === 'free' || Boolean(rematchSource));
  const effectiveRevealHands = canReveal ? revealHands : false;
  const replayRuleChangeSteps = replayRecord
    ? replayRecord.actions
        .map((a, idx) => (a.kind === 'rule' ? idx + 1 : -1))
        .filter((x) => x > 0)
    : [];

  return (
    <CardBackThemeProvider value={{ theme, tableStyle: appearance.bg.tableStyle, deckSkinId: appearance.card.deckSkinId }}>
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <GameTable
        state={displayState}
        theme={theme}
        musicStyle={musicStyle}
        activeTrackLabel={activeTrackLabel}
        muted={muted}
        revealHands={effectiveRevealHands}
        bgImageUrl={bgPreviewUrl}
        bgDim={appearance.bg.customBgDim}
        bgBlur={appearance.bg.customBgBlur}
        tableStyle={appearance.bg.tableStyle}
        tableMotion={appearance.bg.tableMotion}
        profileNickname={appearance.profile.nickname}
        avatarPresetId={appearance.profile.avatarPresetId}
        avatarImageUrl={avatarPreviewUrl}
        avatarFrameId={appearance.profile.avatarFrameId}
        bubbleSkinId={appearance.profile.bubbleSkinId}
        streakBadgeStyle={appearance.profile.streakBadgeStyle}
        streakBadgeScale={appearance.profile.streakBadgeScale}
        streakBadgePos={appearance.profile.streakBadgePos}
        streakGlowOpacity={appearance.profile.streakGlowOpacity}
        bombDealHintEnabled={appearance.card.bombDealHintEnabled}
        bombSelectFireEnabled={appearance.card.bombSelectFireEnabled}
        bombImpactFxId={appearance.card.bombImpactFxId}
        victorySfxUrl={victorySfxUrl}
        defeatSfxUrl={defeatSfxUrl}
        canReveal={canReveal}
        canUndo={canUndo}
        isRematch={Boolean(rematchSource)}
        rematchLabel={rematchSource?.label}
        localSeat={localSeat}
        multiplayerRoomCode={roomCode}
        isMultiplayer={multiMode !== 'idle'}
        isGuest={multiMode === 'guest'}
        isNativeApp={isNativeApp}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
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
        sessionStreaks={storedScores.streaks}
        scoreHistory={storedScores.history}
        onTrackerOpenRef={trackerOpenSetterRef}
        onResetScores={handleResetScores}
        onStartNewSeries={handleStartNewSeries}
        onReturnToHome={() => {
          setDrawerOpen(false);
          setShowSetup(false);
          setShowHome(true);
        }}
        onAbortGame={() => {
          setPaused(false);
          autoPausedBySetupRef.current = false;
          if (gameState.recordedActions.length > 0 || gameState.playCount > 0) {
            const pausedRec = buildMatchRecord(gameState, {
              paused: true,
              rematchOfId: rematchSource?.id,
              rematchOfLabel: rematchSource?.label,
            });
            saveMatchRecord(pausedRec).then(() => refreshMatchList());
          }
          setRematchSource(null);
          setRevealHands(false);
          setDrawerOpen(false);
          setShowSetup(false);
          setGameState(createSetupState(deckConfig, ruleConfig));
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
                onRematch: multiMode === 'idle' ? () => handleStartRematch(replayRecord) : undefined,
                onExit: handleExitReplay,
              }
            : null
        }
        onCycleTheme={() => {
          const order: ThemeId[] = ['emerald', 'indigo', 'plum', 'amber', 'cinnabar'];
          setAppearance((p) => {
            const idx = order.indexOf(p.bg.theme);
            const nextTheme = order[(idx + 1) % order.length];
            return { ...p, bg: { ...p.bg, tableStyle: 'felt', theme: nextTheme } };
          });
        }}
        onOpenAppearance={handleOpenAppearance}
        onCycleMusic={handleCycleMusic}
        onToggleMute={() => setAppearance((p) => ({ ...p, audio: { ...p.audio, sfxMuted: !p.audio.sfxMuted } }))}
        onToggleReveal={() => {
          if (!canReveal) return;
          setRevealHands((r) => !r);
        }}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenReplayList={() => {
          refreshMatchList();
          setReplayModalOpen(true);
        }}
        onOpenMultiplayer={() => setMultiModalOpen(true)}
        onOpenSetup={handleOpenSetup}
        onRedeal={handleStartGame}
        onUndo={() => {
          if (!canUndo) return;
          setGameState((prev) => undoLastHumanTurn(prev));
        }}
        onFinishDealing={handleFinishDealing}
        onBid={handleBid}
        onPlay={handlePlay}
        onPass={handlePass}
      />

      {showHome && (
        <HomeZoneModal
          theme={theme}
          defaultSeriesLength={matchSettings.seriesLength}
          isNativeApp={isNativeApp}
          bgImageUrl={bgPreviewUrl}
          bgDim={appearance.bg.customBgDim}
          bgBlur={appearance.bg.customBgBlur}
          tableStyle={appearance.bg.tableStyle}
          tableMotion={appearance.bg.tableMotion}
          onOpenAppearance={handleOpenAppearance}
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
          revealHands={effectiveRevealHands}
          simHistory={simHistory}
          builtinPresets={effectiveBuiltinPresets}
          overriddenBuiltinIds={overriddenBuiltinIds}
          customPresets={customPresets}
          activePresetId={activePresetId}
          matchSettings={matchSettings}
          sessionScores={storedScores.totals}
          sessionWins={storedScores.wins}
          sessionBombs={storedScores.bombs}
          sessionStreaks={storedScores.streaks}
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
          onReturnToGame={handleCloseSetup}
          onReturnToHome={() => {
            autoPausedBySetupRef.current = false;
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
          revealHands={effectiveRevealHands}
          simHistory={simHistory}
          builtinPresets={effectiveBuiltinPresets}
          overriddenBuiltinIds={overriddenBuiltinIds}
          customPresets={customPresets}
          activePresetId={replayRecord ? null : activePresetId}
          matchSettings={matchSettings}
          sessionScores={storedScores.totals}
          sessionWins={storedScores.wins}
          sessionBombs={storedScores.bombs}
          sessionStreaks={storedScores.streaks}
          seriesRoundIndex={storedScores.seriesRoundIndex}
          rulesReadOnly={multiMode === 'guest'}
          isMultiplayer={multiMode !== 'idle'}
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
            const rec = buildMatchRecord(gameState, {
              rematchOfId: rematchSource?.id,
              rematchOfLabel: rematchSource?.label,
            });
            await saveMatchRecord(rec);
            await refreshMatchList();
          }}
          onRefresh={refreshMatchList}
          onSelectReplay={handleEnterReplay}
          onRematch={handleStartRematch}
          onDelete={async (id) => {
            await deleteMatchRecord(id);
            await refreshMatchList();
          }}
          onDeleteAll={async () => {
            await clearAllMatchRecords();
            await refreshMatchList();
          }}
          onClose={() => setReplayModalOpen(false)}
        />
      )}

      {appearanceModalOpen && (
        <AppearanceModal
          settings={appearance}
          skinPresets={skinPresets}
          customBgAssets={customBgAssets}
          customBgmAssets={customBgmAssets}
          customAvatarAssets={customAvatarAssets}
          victorySfxAsset={victorySfxAsset}
          defeatSfxAsset={defeatSfxAsset}
          bgPreviewUrl={bgPreviewUrl}
          avatarPreviewUrl={avatarPreviewUrl}
          onChange={setAppearance}
          onUploadBg={async (file) => {
            const meta = await saveMediaAsset('bg', file);
            await refreshMediaAssets();
            setAppearance((p) => ({ ...p, bg: { ...p.bg, customBgImageId: meta.id } }));
          }}
          onClearBg={async () => {
            const id = appearance.bg.customBgImageId;
            setAppearance((p) => ({ ...p, bg: { ...p.bg, customBgImageId: null } }));
            if (id) await deleteMediaAsset(id);
            await refreshMediaAssets();
          }}
          onUploadBgm={async (file) => {
            const meta = await saveMediaAsset('bgm', file);
            await refreshMediaAssets();
            const trackId = `custom:${meta.id}`;
            setAppearance((p) => ({
              ...p,
              audio: {
                ...p.audio,
                activeTrackId: trackId,
                playlistIds: p.audio.playlistIds.includes(trackId)
                  ? p.audio.playlistIds
                  : [...p.audio.playlistIds, trackId],
              },
            }));
          }}
          onDeleteBgm={async (assetId) => {
            const trackId = `custom:${assetId}`;
            setAppearance((p) => ({
              ...p,
              audio: {
                ...p.audio,
                activeTrackId: p.audio.activeTrackId === trackId ? 'off' : p.audio.activeTrackId,
                playlistIds: p.audio.playlistIds.filter((id) => id !== trackId),
              },
            }));
            await deleteMediaAsset(assetId);
            await refreshMediaAssets();
          }}
          onUploadAvatar={async (file) => {
            const meta = await saveMediaAsset('avatar', file);
            await refreshMediaAssets();
            setAppearance((p) => ({ ...p, profile: { ...p.profile, customAvatarImageId: meta.id } }));
          }}
          onClearAvatar={async () => {
            const id = appearance.profile.customAvatarImageId;
            setAppearance((p) => ({ ...p, profile: { ...p.profile, customAvatarImageId: null } }));
            if (id) await deleteMediaAsset(id);
            await refreshMediaAssets();
          }}
          onUploadOutcomeSfx={async (kind, file) => {
            const meta = await saveMediaAsset(kind, file);
            await refreshMediaAssets();
            setAppearance((p) => ({
              ...p,
              audio: {
                ...p.audio,
                ...(kind === 'victory-sfx' ? { victorySfxId: meta.id } : { defeatSfxId: meta.id }),
              },
            }));
          }}
          onClearOutcomeSfx={async (kind) => {
            const id = kind === 'victory-sfx' ? appearance.audio.victorySfxId : appearance.audio.defeatSfxId;
            setAppearance((p) => ({
              ...p,
              audio: {
                ...p.audio,
                ...(kind === 'victory-sfx' ? { victorySfxId: null } : { defeatSfxId: null }),
              },
            }));
            if (id) await deleteMediaAsset(id);
            await refreshMediaAssets();
          }}
          onPreviewOutcomeSfx={async (kind) => {
            const url = kind === 'victory-sfx' ? victorySfxUrl : defeatSfxUrl;
            playOutcomeSfx(url);
          }}
          onSaveSkinPreset={(name) => {
            const preset: SkinPreset = {
              id: `skin-${Date.now()}`,
              name,
              createdAt: new Date().toISOString(),
              settings: mergeAppearance(appearance),
            };
            setSkinPresets((prev) => [...prev, preset]);
          }}
          onApplySkinPreset={(preset) => {
            setAppearance(mergeAppearance(preset.settings));
          }}
          onDeleteSkinPreset={(id) => {
            setSkinPresets((prev) => prev.filter((p) => p.id !== id));
          }}
          onResetDefaults={() => {
            setAppearance(mergeAppearance(DEFAULT_APPEARANCE));
          }}
          onClose={handleCloseAppearance}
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
    </CardBackThemeProvider>
  );
};

export default App;
