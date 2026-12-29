import Peer, { DataConnection } from 'peerjs';
import { DeckConfig, MatchAction, MatchSettings, RuleConfig } from '../engine/types';

export interface SeatInfo {
  seat: number; // 0 = 房主, 1 = 右位, 2 = 左位
  name: string;
  isAi: boolean;
  connected: boolean;
}

export type NetMessage =
  | { type: 'HELLO'; name: string }
  | {
      type: 'LOBBY_SYNC';
      roomCode: string;
      seats: SeatInfo[];
      deckConfig: DeckConfig;
      ruleConfig: RuleConfig;
      matchSettings?: MatchSettings;
    }
  | { type: 'ASSIGN_SEAT'; seat: number; roomCode: string }
  | {
      type: 'START_GAME';
      deckConfig: DeckConfig;
      ruleConfig: RuleConfig;
      dealSeed: number;
      seats: SeatInfo[];
      presetId: string | null;
      presetName: string;
      sessionScores?: number[];
      sessionStreaks?: number[];
      seriesRoundIndex?: number;
      matchSettings?: MatchSettings;
    }
  | { type: 'SETTINGS_UPDATE'; matchSettings: MatchSettings }
  | { type: 'SCORE_RESET' }
  | { type: 'ACTION'; action: MatchAction }
  | { type: 'INTENT_BID'; seat: number; accept: boolean }
  | { type: 'INTENT_PLAY'; seat: number; cardIds: string[] }
  | { type: 'INTENT_PASS'; seat: number }
  | { type: 'RULE_UPDATE'; rules: RuleConfig }
  | { type: 'ROOM_FULL' }
  | { type: 'HOST_CLOSED' };

const PEER_PREFIX = 'ddz-lab-room-';

const VALID_MSG_TYPES = new Set<string>([
  'HELLO',
  'LOBBY_SYNC',
  'ASSIGN_SEAT',
  'START_GAME',
  'SETTINGS_UPDATE',
  'SCORE_RESET',
  'ACTION',
  'INTENT_BID',
  'INTENT_PLAY',
  'INTENT_PASS',
  'RULE_UPDATE',
  'ROOM_FULL',
  'HOST_CLOSED',
]);

function isValidNetMessage(raw: unknown): raw is NetMessage {
  return Boolean(
    raw &&
      typeof raw === 'object' &&
      'type' in raw &&
      typeof (raw as { type?: unknown }).type === 'string' &&
      VALID_MSG_TYPES.has((raw as { type: string }).type)
  );
}

export function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export interface LobbySnapshot {
  deckConfig: DeckConfig;
  ruleConfig: RuleConfig;
  matchSettings?: MatchSettings;
}

export class RoomHost {
  public readonly roomCode: string;
  private peer: Peer | null = null;
  private conns = new Map<number, DataConnection>(); // seat(1|2) -> conn
  private seats: SeatInfo[];
  private destroyed = false;
  private onMessage: (msg: NetMessage, fromSeat: number) => void;
  private onSeatsChange: (seats: SeatInfo[]) => void;
  private onStatus: (status: string, isError?: boolean) => void;
  private onGuestDisconnect?: (seat: number) => void;
  private getLobbyState: () => LobbySnapshot;

  constructor(
    roomCode: string,
    hostName: string,
    onMessage: (msg: NetMessage, fromSeat: number) => void,
    onSeatsChange: (seats: SeatInfo[]) => void,
    onStatus: (status: string, isError?: boolean) => void,
    getLobbyState: () => LobbySnapshot,
    onGuestDisconnect?: (seat: number) => void
  ) {
    this.roomCode = roomCode;
    this.onMessage = onMessage;
    this.onSeatsChange = onSeatsChange;
    this.onStatus = onStatus;
    this.getLobbyState = getLobbyState;
    this.onGuestDisconnect = onGuestDisconnect;
    this.seats = [
      { seat: 0, name: hostName || '房主', isAi: false, connected: true },
      { seat: 1, name: 'AI · 陆羽', isAi: true, connected: false },
      { seat: 2, name: 'AI · 沈括', isAi: true, connected: false },
    ];
  }

  public getSeats(): SeatInfo[] {
    return this.seats.map((s) => ({ ...s }));
  }

  public start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.onStatus('正在创建房间…');
      const peer = new Peer(`${PEER_PREFIX}${this.roomCode}`, {
        debug: 0,
      });
      this.peer = peer;
      let opened = false;

      peer.on('open', () => {
        opened = true;
        this.onStatus(`房间 ${this.roomCode} 已就绪，等待朋友加入`);
        this.onSeatsChange(this.getSeats());
        resolve();
      });

      peer.on('disconnected', () => {
        if (this.destroyed || peer.destroyed) return;
        this.onStatus('信令连接波动，正在尝试重连…', true);
        window.setTimeout(() => {
          if (!this.destroyed && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // ignore reconnect errors
            }
          }
        }, 800);
      });

      peer.on('connection', (conn) => {
        const freeSeat = [1, 2].find((s) => !this.conns.has(s));
        if (freeSeat === undefined) {
          conn.on('open', () => {
            conn.send({ type: 'ROOM_FULL' } satisfies NetMessage);
            window.setTimeout(() => conn.close(), 180);
          });
          return;
        }

        this.conns.set(freeSeat, conn);
        this.seats[freeSeat] = {
          seat: freeSeat,
          name: `玩家 ${freeSeat + 1}`,
          isAi: false,
          connected: true,
        };

        const markDisconnected = () => {
          if (!this.conns.has(freeSeat)) return;
          this.conns.delete(freeSeat);
          this.seats[freeSeat] = {
            seat: freeSeat,
            name: freeSeat === 1 ? 'AI · 陆羽' : 'AI · 沈括',
            isAi: true,
            connected: false,
          };
          const snap = this.getLobbyState();
          this.broadcastLobby(snap.deckConfig, snap.ruleConfig, snap.matchSettings);
          this.onSeatsChange(this.getSeats());
          this.onGuestDisconnect?.(freeSeat);
        };

        conn.on('open', () => {
          conn.send({ type: 'ASSIGN_SEAT', seat: freeSeat, roomCode: this.roomCode } satisfies NetMessage);
          const snap = this.getLobbyState();
          this.broadcastLobby(snap.deckConfig, snap.ruleConfig, snap.matchSettings);
          this.onSeatsChange(this.getSeats());
        });

        conn.on('data', (raw) => {
          if (!isValidNetMessage(raw)) return;
          if (raw.type === 'HELLO') {
            this.seats[freeSeat] = {
              seat: freeSeat,
              name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 12) : `玩家 ${freeSeat + 1}`,
              isAi: false,
              connected: true,
            };
            const snap = this.getLobbyState();
            this.broadcastLobby(snap.deckConfig, snap.ruleConfig, snap.matchSettings);
            this.onSeatsChange(this.getSeats());
            return;
          }
          this.onMessage(raw, freeSeat);
        });

        conn.on('close', markDisconnected);
        conn.on('error', markDisconnected);
      });

      peer.on('error', (err) => {
        const msg = err.type === 'unavailable-id' ? '房间码已被占用，请重试' : `联机服务错误：${err.message || err.type}`;
        this.onStatus(msg, true);
        if (!opened) {
          reject(new Error(err.type || msg));
        }
      });
    });
  }

  public broadcastLobby(deckConfig: DeckConfig, ruleConfig: RuleConfig, matchSettings?: MatchSettings) {
    this.broadcast({
      type: 'LOBBY_SYNC',
      roomCode: this.roomCode,
      seats: this.getSeats(),
      deckConfig,
      ruleConfig,
      matchSettings,
    });
  }

  public broadcast(msg: NetMessage) {
    this.conns.forEach((conn) => {
      if (conn.open) {
        conn.send(msg);
      }
    });
  }

  public destroy(silent = false) {
    this.destroyed = true;
    const conns = Array.from(this.conns.values());
    const peer = this.peer;
    this.conns.clear();
    this.peer = null;
    if (!silent && conns.length > 0) {
      conns.forEach((c) => {
        if (c.open) {
          try {
            c.send({ type: 'HOST_CLOSED' } satisfies NetMessage);
          } catch {
            // ignore send errors during teardown
          }
        }
      });
      window.setTimeout(() => {
        conns.forEach((c) => {
          try {
            c.close();
          } catch {
            // ignore
          }
        });
        peer?.destroy();
      }, 120);
    } else {
      conns.forEach((c) => {
        try {
          c.close();
        } catch {
          // ignore
        }
      });
      peer?.destroy();
    }
  }
}

export class RoomGuest {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private destroyed = false;
  private onMessage: (msg: NetMessage) => void;
  private onStatus: (status: string, isError?: boolean) => void;

  constructor(
    onMessage: (msg: NetMessage) => void,
    onStatus: (status: string, isError?: boolean) => void
  ) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  public join(roomCode: string, playerName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const clean = roomCode.trim().replace(/\D/g, '').slice(0, 4);
      if (clean.length !== 4) {
        reject(new Error('请输入 4 位数字房间码'));
        return;
      }

      this.onStatus(`正在连接房间 ${clean}…`);
      const peer = new Peer({ debug: 0 });
      this.peer = peer;
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!this.conn?.open && !settled) {
          settled = true;
          this.onStatus('连接超时：请确认房主已开房且网络互通', true);
          peer.destroy();
          reject(new Error('连接超时'));
        }
      }, 12000);

      peer.on('disconnected', () => {
        if (this.destroyed || peer.destroyed) return;
        this.onStatus('信令连接波动，正在尝试重连…', true);
        window.setTimeout(() => {
          if (!this.destroyed && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // ignore
            }
          }
        }, 800);
      });

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${clean}`, { reliable: true });
        this.conn = conn;

        conn.on('open', () => {
          window.clearTimeout(timeout);
          settled = true;
          this.onStatus(`已进入房间 ${clean}`);
          conn.send({ type: 'HELLO', name: playerName || '访客' } satisfies NetMessage);
          resolve();
        });

        conn.on('data', (raw) => {
          if (!isValidNetMessage(raw)) return;
          this.onMessage(raw);
        });

        conn.on('close', () => {
          if (this.destroyed) return;
          this.onStatus('与房主断开连接', true);
          this.onMessage({ type: 'HOST_CLOSED' });
        });

        conn.on('error', (err) => {
          window.clearTimeout(timeout);
          this.onStatus(`连接失败：${err.message}`, true);
          if (!settled) {
            settled = true;
            reject(err);
          }
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg = err.type === 'peer-unavailable' ? `未找到房间 ${clean}` : `联机错误：${err.message || err.type}`;
        this.onStatus(msg, true);
        if (!settled) {
          settled = true;
          reject(new Error(msg));
        }
      });
    });
  }

  public send(msg: NetMessage) {
    if (this.conn?.open) {
      this.conn.send(msg);
    }
  }

  public destroy() {
    this.destroyed = true;
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
