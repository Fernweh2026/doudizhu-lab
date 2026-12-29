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
  | { type: 'HOST_CLOSED' };

const PEER_PREFIX = 'ddz-lab-room-';

export function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export class RoomHost {
  public readonly roomCode: string;
  private peer: Peer | null = null;
  private conns = new Map<number, DataConnection>(); // seat(1|2) -> conn
  private seats: SeatInfo[];
  private onMessage: (msg: NetMessage, fromSeat: number) => void;
  private onSeatsChange: (seats: SeatInfo[]) => void;
  private onStatus: (status: string, isError?: boolean) => void;

  constructor(
    roomCode: string,
    hostName: string,
    onMessage: (msg: NetMessage, fromSeat: number) => void,
    onSeatsChange: (seats: SeatInfo[]) => void,
    onStatus: (status: string, isError?: boolean) => void
  ) {
    this.roomCode = roomCode;
    this.onMessage = onMessage;
    this.onSeatsChange = onSeatsChange;
    this.onStatus = onStatus;
    this.seats = [
      { seat: 0, name: hostName || '房主', isAi: false, connected: true },
      { seat: 1, name: 'AI · 陆羽', isAi: true, connected: false },
      { seat: 2, name: 'AI · 沈括', isAi: true, connected: false },
    ];
  }

  public getSeats(): SeatInfo[] {
    return this.seats.map((s) => ({ ...s }));
  }

  public start(deckConfig: DeckConfig, ruleConfig: RuleConfig): Promise<void> {
    return new Promise((resolve, reject) => {
      this.onStatus('正在创建房间…');
      const peer = new Peer(`${PEER_PREFIX}${this.roomCode}`, {
        debug: 0,
      });
      this.peer = peer;

      peer.on('open', () => {
        this.onStatus(`房间 ${this.roomCode} 已就绪，等待朋友加入`);
        this.onSeatsChange(this.getSeats());
        resolve();
      });

      peer.on('connection', (conn) => {
        // 分配第一个空闲 AI 座位
        const freeSeat = [1, 2].find((s) => !this.conns.has(s));
        if (freeSeat === undefined) {
          conn.on('open', () => {
            conn.send({ type: 'HOST_CLOSED' } satisfies NetMessage);
            window.setTimeout(() => conn.close(), 150);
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

        conn.on('open', () => {
          conn.send({ type: 'ASSIGN_SEAT', seat: freeSeat, roomCode: this.roomCode } satisfies NetMessage);
          this.broadcastLobby(deckConfig, ruleConfig);
          this.onSeatsChange(this.getSeats());
        });

        conn.on('data', (raw) => {
          const msg = raw as NetMessage;
          if (msg.type === 'HELLO') {
            this.seats[freeSeat] = {
              seat: freeSeat,
              name: msg.name.trim().slice(0, 12) || `玩家 ${freeSeat + 1}`,
              isAi: false,
              connected: true,
            };
            this.broadcastLobby(deckConfig, ruleConfig);
            this.onSeatsChange(this.getSeats());
            return;
          }
          this.onMessage(msg, freeSeat);
        });

        conn.on('close', () => {
          this.conns.delete(freeSeat);
          this.seats[freeSeat] = {
            seat: freeSeat,
            name: freeSeat === 1 ? 'AI · 陆羽' : 'AI · 沈括',
            isAi: true,
            connected: false,
          };
          this.broadcastLobby(deckConfig, ruleConfig);
          this.onSeatsChange(this.getSeats());
        });
      });

      peer.on('error', (err) => {
        const msg = err.type === 'unavailable-id' ? '房间码已被占用，请重试' : `联机服务错误：${err.message || err.type}`;
        this.onStatus(msg, true);
        reject(new Error(msg));
      });
    });
  }

  public broadcastLobby(deckConfig: DeckConfig, ruleConfig: RuleConfig) {
    this.broadcast({
      type: 'LOBBY_SYNC',
      roomCode: this.roomCode,
      seats: this.getSeats(),
      deckConfig,
      ruleConfig,
    });
  }

  public broadcast(msg: NetMessage) {
    this.conns.forEach((conn) => {
      if (conn.open) {
        conn.send(msg);
      }
    });
  }

  public destroy() {
    this.broadcast({ type: 'HOST_CLOSED' });
    this.conns.forEach((c) => c.close());
    this.conns.clear();
    this.peer?.destroy();
    this.peer = null;
  }
}

export class RoomGuest {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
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

      const timeout = window.setTimeout(() => {
        if (!this.conn?.open) {
          this.onStatus('连接超时：请确认房主已开房且网络互通', true);
          peer.destroy();
          reject(new Error('连接超时'));
        }
      }, 12000);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${clean}`, { reliable: true });
        this.conn = conn;

        conn.on('open', () => {
          window.clearTimeout(timeout);
          this.onStatus(`已进入房间 ${clean}`);
          conn.send({ type: 'HELLO', name: playerName || '访客' } satisfies NetMessage);
          resolve();
        });

        conn.on('data', (raw) => {
          this.onMessage(raw as NetMessage);
        });

        conn.on('close', () => {
          this.onStatus('与房主断开连接', true);
          this.onMessage({ type: 'HOST_CLOSED' });
        });

        conn.on('error', (err) => {
          window.clearTimeout(timeout);
          this.onStatus(`连接失败：${err.message}`, true);
          reject(err);
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg = err.type === 'peer-unavailable' ? `未找到房间 ${clean}` : `联机错误：${err.message || err.type}`;
        this.onStatus(msg, true);
        reject(new Error(msg));
      });
    });
  }

  public send(msg: NetMessage) {
    if (this.conn?.open) {
      this.conn.send(msg);
    }
  }

  public destroy() {
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
