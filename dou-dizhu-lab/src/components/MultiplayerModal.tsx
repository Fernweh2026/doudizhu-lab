import React, { useState } from 'react';
import { Check, Copy, LogOut, Play, Users, Wifi, X } from 'lucide-react';
import { SeatInfo } from '../utils/multiplayer';

interface MultiplayerModalProps {
  mode: 'idle' | 'host' | 'guest';
  roomCode: string | null;
  localSeat: number;
  seats: SeatInfo[];
  statusText: string;
  isError: boolean;
  playerName: string;
  inGame: boolean;
  onChangeName: (name: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStartMultiGame: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  mode,
  roomCode,
  localSeat,
  seats,
  statusText,
  isError,
  playerName,
  inGame,
  onChangeName,
  onCreateRoom,
  onJoinRoom,
  onStartMultiGame,
  onLeaveRoom,
  onClose,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(10px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))',
        background: 'rgba(6, 12, 12, 0.58)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(480px, 100%)',
          maxHeight: 'min(92vh, 92dvh)',
          overflowY: 'auto',
          borderRadius: 20,
          background: 'var(--glass-bg-strong)',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: '0 28px 70px rgba(0,0,0,0.58)',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 700 }}>
            <Wifi size={17} color="var(--accent)" />
            <span>4 位房间码联机（PeerJS）</span>
          </div>
          <button className="btn-glass" style={{ padding: '4px 8px' }} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {/* 昵称 */}
        {mode === 'idle' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>你的昵称</span>
            <input
              className="lab-input"
              style={{ flex: 1, minWidth: 0 }}
              maxLength={12}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="输入昵称"
            />
          </div>
        )}

        {/* 空闲：创建 / 加入 */}
        {mode === 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(216,183,116,0.08)',
                border: '1px solid var(--accent-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>作为房主创建房间</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                生成 4 位数字房间码发给朋友。空位会自动由内置 AI 补位，且你改规则时全桌同步生效。
              </div>
              <button className="btn-primary" style={{ alignSelf: 'flex-start' }} onClick={onCreateRoom}>
                <Users size={14} /> 创建 4 位房间
              </button>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(255,255,255,0.035)',
                border: '1px solid rgba(255,255,255,0.09)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>输入 4 位房间码加入</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="lab-input"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: 18,
                    letterSpacing: '0.28em',
                    textAlign: 'center',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                  }}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="0000"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && joinInput.length === 4) onJoinRoom(joinInput);
                  }}
                />
                <button
                  className="btn-primary"
                  disabled={joinInput.length !== 4}
                  onClick={() => onJoinRoom(joinInput)}
                >
                  加入
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 房间中 */}
        {mode !== 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 14,
                background: 'rgba(216,183,116,0.1)',
                border: '1px solid var(--accent-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  {mode === 'host' ? '房主房间码（发给朋友加入）' : '已加入房间'}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '0.22em', fontFamily: 'var(--font-mono)', color: 'var(--accent)', lineHeight: 1.15 }}>
                  {roomCode ?? '----'}
                </div>
              </div>
              <button className="btn-glass" style={{ padding: '6px 12px', fontSize: 12 }} onClick={handleCopy}>
                {copied ? <Check size={13} color="#5bc297" /> : <Copy size={13} />}
                <span>{copied ? '已复制' : '复制'}</span>
              </button>
            </div>

            {/* 3 座位状态 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {seats.map((s) => (
                <div
                  key={s.seat}
                  style={{
                    padding: '10px 8px',
                    borderRadius: 12,
                    textAlign: 'center',
                    background: s.seat === localSeat ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${s.seat === localSeat ? 'var(--accent-border)' : 'rgba(255,255,255,0.09)'}`,
                  }}
                >
                  <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>
                    {s.seat === 0 ? '房主位' : `客位 ${s.seat}`}
                    {s.seat === localSeat ? ' (你)' : ''}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {s.name}
                  </div>
                  <div style={{ fontSize: 10, marginTop: 3, color: s.isAi ? 'var(--text-dim)' : '#7de0b7' }}>
                    {s.isAi ? 'AI 补位' : '真人已连'}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <button className="btn-danger" style={{ padding: '7px 14px', fontSize: 12 }} onClick={onLeaveRoom}>
                <LogOut size={13} /> {mode === 'host' ? '解散房间' : '退出房间'}
              </button>
              {mode === 'host' ? (
                <button className="btn-primary" style={{ padding: '8px 20px', fontSize: 13 }} onClick={onStartMultiGame}>
                  <Play size={14} fill="currentColor" /> {inGame ? '重新发牌开局' : '立即发牌开局'}
                </button>
              ) : (
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {inGame ? '正在对局中' : '等待房主发牌开局…'}
                </span>
              )}
            </div>
          </div>
        )}

        {statusText && (
          <div
            style={{
              fontSize: 11.5,
              padding: '7px 11px',
              borderRadius: 9,
              background: isError ? 'rgba(201,74,74,0.14)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${isError ? 'rgba(201,74,74,0.35)' : 'rgba(255,255,255,0.08)'}`,
              color: isError ? '#f7baba' : 'var(--text-muted)',
            }}
          >
            {statusText}
          </div>
        )}

        <div style={{ fontSize: 10.5, color: 'var(--text-dim)', lineHeight: 1.5 }}>
          注：PeerJS 免费点对点直连无需账号和服务器；单机打 AI 时完全不联网。极少数严格校园网防火墙下若连不上，可改用手机热点测试。
        </div>
      </div>
    </div>
  );
};
