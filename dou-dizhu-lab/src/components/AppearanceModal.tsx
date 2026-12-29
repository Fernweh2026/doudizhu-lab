import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookmarkPlus,
  Check,
  Crown,
  Image as ImageIcon,
  Layers,
  ListMusic,
  Music,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AVATAR_FRAME_OPTIONS,
  AppearanceSettings,
  BOMB_IMPACT_FX_OPTIONS,
  BUBBLE_SKIN_OPTIONS,
  BUILTIN_BGM_TRACKS,
  BUILTIN_THEME_OPTIONS,
  DECK_SKIN_OPTIONS,
  RICH_TABLE_STYLE_OPTIONS,
  SkinPreset,
} from '../types/appearance';
import { MediaAssetSummary } from '../utils/appearanceStore';
import { formatBytes } from '../utils/matchStore';
import { CardBack, PlayingCard } from './PlayingCard';
import { BombThrowFx } from './BombThrowFx';
import { BombGroupFrame } from './BombGroupFrame';
import { TableBackdrop } from './TableBackdrop';
import { AvatarFrameOverlay } from './AvatarFrame';
import { ActionBubble } from './ActionBubble';

type AppearanceTab = 'bg' | 'audio' | 'card' | 'profile';

interface AppearanceModalProps {
  settings: AppearanceSettings;
  skinPresets: SkinPreset[];
  customBgAssets: MediaAssetSummary[];
  customBgmAssets: MediaAssetSummary[];
  customAvatarAssets: MediaAssetSummary[];
  victorySfxAsset: MediaAssetSummary | null;
  defeatSfxAsset: MediaAssetSummary | null;
  bgPreviewUrl: string | null;
  avatarPreviewUrl: string | null;
  onChange: (next: AppearanceSettings) => void;
  onUploadBg: (file: File) => void;
  onClearBg: () => void;
  onUploadBgm: (file: File) => void;
  onDeleteBgm: (id: string) => void;
  onUploadAvatar: (file: File) => void;
  onClearAvatar: () => void;
  onUploadOutcomeSfx: (kind: 'victory-sfx' | 'defeat-sfx', file: File) => void;
  onClearOutcomeSfx: (kind: 'victory-sfx' | 'defeat-sfx') => void;
  onPreviewOutcomeSfx: (kind: 'victory-sfx' | 'defeat-sfx') => void;
  onSaveSkinPreset: (name: string) => void;
  onApplySkinPreset: (preset: SkinPreset) => void;
  onDeleteSkinPreset: (id: string) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

const SAMPLE_CARD = {
  id: 'preview-heart-a',
  suit: 'heart' as const,
  rankId: 'A',
  label: 'A',
  order: 12,
  canStraight: true,
};

const PREVIEW_JOKER_CARDS = [
  { id: 'pv-js', suit: 'joker' as const, rankId: 'SJ', label: '小王', order: 13, canStraight: false, isJoker: true, jokerKind: 'small' as const },
  { id: 'pv-jb', suit: 'joker' as const, rankId: 'BJ', label: '大王', order: 14, canStraight: false, isJoker: true, jokerKind: 'big' as const },
  { id: 'pv-jc', suit: 'joker' as const, rankId: 'CJ', label: '教皇', order: 15, canStraight: false, isJoker: true, jokerKind: 'color' as const },
];

const DEMO_FOUR_BOMB = [
  { id: 'demo-4-s', suit: 'spade' as const, rankId: 'A', label: 'A', order: 12, canStraight: true },
  { id: 'demo-4-h', suit: 'heart' as const, rankId: 'A', label: 'A', order: 12, canStraight: true },
  { id: 'demo-4-c', suit: 'club' as const, rankId: 'A', label: 'A', order: 12, canStraight: true },
  { id: 'demo-4-d', suit: 'diamond' as const, rankId: 'A', label: 'A', order: 12, canStraight: true },
];

const DEMO_FIVE_BOMB = [
  { id: 'demo-5-s', suit: 'spade' as const, rankId: 'K', label: 'K', order: 11, canStraight: true },
  { id: 'demo-5-h', suit: 'heart' as const, rankId: 'K', label: 'K', order: 11, canStraight: true },
  { id: 'demo-5-c', suit: 'club' as const, rankId: 'K', label: 'K', order: 11, canStraight: true },
  { id: 'demo-5-d', suit: 'diamond' as const, rankId: 'K', label: 'K', order: 11, canStraight: true },
  { id: 'demo-5-t', suit: 'treble' as const, rankId: 'K', label: 'K', order: 11, canStraight: true },
];

export const AppearanceModal: React.FC<AppearanceModalProps> = ({
  settings,
  skinPresets,
  customBgmAssets,
  victorySfxAsset,
  defeatSfxAsset,
  bgPreviewUrl,
  avatarPreviewUrl,
  onChange,
  onUploadBg,
  onClearBg,
  onUploadBgm,
  onDeleteBgm,
  onUploadAvatar,
  onClearAvatar,
  onUploadOutcomeSfx,
  onClearOutcomeSfx,
  onPreviewOutcomeSfx,
  onSaveSkinPreset,
  onApplySkinPreset,
  onDeleteSkinPreset,
  onResetDefaults,
  onClose,
}) => {
  const [tab, setTab] = useState<AppearanceTab>('bg');
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [avatarDragging, setAvatarDragging] = useState(false);
  const [isShort, setIsShort] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );

  useEffect(() => {
    const onResize = () => setIsShort(window.innerHeight <= 520);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const bgmInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const victoryInputRef = useRef<HTMLInputElement | null>(null);
  const defeatInputRef = useRef<HTMLInputElement | null>(null);

  const patchBg = (patch: Partial<AppearanceSettings['bg']>) =>
    onChange({ ...settings, bg: { ...settings.bg, ...patch } });
  const patchAudio = (patch: Partial<AppearanceSettings['audio']>) =>
    onChange({ ...settings, audio: { ...settings.audio, ...patch } });
  const patchCard = (patch: Partial<AppearanceSettings['card']>) =>
    onChange({ ...settings, card: { ...settings.card, ...patch } });
  const [previewImpactTick, setPreviewImpactTick] = useState(0);
  const [previewImpactTier, setPreviewImpactTier] = useState<'standard' | 'super'>('standard');
  const [previewDealTick, setPreviewDealTick] = useState(0);
  const patchProfile = (patch: Partial<AppearanceSettings['profile']>) =>
    onChange({ ...settings, profile: { ...settings.profile, ...patch } });

  const toggleInPlaylist = (trackId: string) => {
    const exists = settings.audio.playlistIds.includes(trackId);
    const next = exists
      ? settings.audio.playlistIds.filter((id) => id !== trackId)
      : [...settings.audio.playlistIds, trackId];
    patchAudio({ playlistIds: next });
  };

  const allTracks = [
    ...BUILTIN_BGM_TRACKS.map((t) => ({
      id: t.id,
      label: t.label,
      subtitle: t.subtitle,
      isCustom: false,
      assetId: null as string | null,
    })),
    ...customBgmAssets.map((a) => ({
      id: `custom:${a.id}`,
      label: a.name.replace(/\.[^.]+$/, ''),
      subtitle: `本地导入 · ${formatBytes(a.size)}`,
      isCustom: true,
      assetId: a.id,
    })),
  ];

  const displayName = settings.profile.nickname.trim() || '你';
  const avatarGlyph = displayName.slice(0, 1);

  const getFrameShadow = (frameId: AppearanceSettings['profile']['avatarFrameId']) =>
    frameId === 'none'
      ? '0 6px 16px rgba(0,0,0,0.34)'
      : frameId === 'gold-rim'
      ? '0 8px 20px rgba(0,0,0,0.38), 0 0 12px rgba(185,204,162,0.18)'
      : frameId === 'jade-rim'
      ? '0 8px 20px rgba(0,0,0,0.38), 0 0 14px rgba(134,194,252,0.28)'
      : '0 8px 20px rgba(0,0,0,0.38), 0 0 12px rgba(190,214,252,0.18)';

  const submitPreset = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSaveSkinPreset(trimmed);
    setPresetName('');
    setSavingPreset(false);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 72,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isShort
          ? 0
          : 'max(10px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))',
        background: isShort ? 'rgba(8, 16, 16, 0.96)' : 'rgba(6, 12, 12, 0.56)',
        backdropFilter: isShort ? undefined : 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: isShort ? '100%' : 'min(980px, 96vw)',
          height: isShort ? '100%' : undefined,
          maxHeight: isShort ? '100dvh' : 'min(92vh, 92dvh)',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: isShort ? 0 : 22,
          background: isShort ? 'rgba(11, 18, 20, 0.98)' : 'var(--glass-bg-strong)',
          border: isShort ? 'none' : '1px solid rgba(255,255,255,0.13)',
          boxShadow: isShort ? 'none' : '0 32px 84px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部（手机横屏收紧为单行游戏顶栏，并将保存/恢复默认移至右上，腾出全部纵向视野） */}
        <div
          style={{
            padding: isShort
              ? 'max(6px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 6px max(12px, env(safe-area-inset-left))'
              : '16px 24px 12px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: isShort ? 8 : 12,
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 7 : 9, fontSize: isShort ? 15.5 : 20, fontWeight: 800 }}>
              <Palette size={isShort ? 16 : 20} color="var(--accent)" />
              <span>外观与设置</span>
            </div>
            {!isShort && (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
                皮肤、音频歌单与个人形象仅保存在本地（联机仅自己可见，昵称同步进房间）
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: isShort ? 6 : 8, flexShrink: 0 }}>
            {isShort && (
              <>
                <button
                  type="button"
                  className="lab-chip"
                  style={{ padding: '4px 9px', fontSize: 11.5, borderStyle: 'dashed', borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
                  onClick={() => setSavingPreset((v) => !v)}
                >
                  <BookmarkPlus size={12} /> 存皮肤
                </button>
                <button
                  type="button"
                  className="btn-glass"
                  style={{ padding: '4px 9px', fontSize: 11.5 }}
                  onClick={onResetDefaults}
                >
                  <RotateCcw size={12} /> 默认
                </button>
              </>
            )}
            <button
              className="btn-glass"
              style={{ padding: isShort ? '5px 11px' : '8px 16px', fontSize: isShort ? 12.5 : 14, fontWeight: 600 }}
              onClick={onClose}
            >
              <X size={isShort ? 14 : 16} /> 关闭
            </button>
          </div>
        </div>

        {/* 手机横屏：内联弹出皮肤保存条（不常驻占用底部空间） */}
        {isShort && savingPreset && (
          <div
            style={{
              padding: '6px max(12px, env(safe-area-inset-right)) 6px max(12px, env(safe-area-inset-left))',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(0,0,0,0.28)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            <input
              autoFocus
              className="lab-input"
              style={{ width: 150, fontSize: 12, padding: '4px 8px' }}
              placeholder="命名皮肤方案..."
              maxLength={14}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitPreset();
                if (e.key === 'Escape') {
                  setSavingPreset(false);
                  setPresetName('');
                }
              }}
            />
            <button className="btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={submitPreset}>
              <Check size={12} /> 保存
            </button>
            {skinPresets.map((p) => (
              <div key={p.id} className="lab-chip" style={{ padding: '3px 6px', fontSize: 11.5 }}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', padding: 0 }}
                  onClick={() => onApplySkinPreset(p)}
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                  onClick={() => onDeleteSkinPreset(p.id)}
                >
                  <X size={10} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 主体容器：手机横屏改为「左竖排分栏 + 右全高内容」（类似王者荣耀设置），桌面端维持顶部横排 */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: isShort ? 'row' : 'column',
            overflow: 'hidden',
          }}
        >
        {/* 4 大分栏切换 */}
        <div
          style={
            isShort
              ? {
                  width: 'max(86px, calc(74px + env(safe-area-inset-left)))',
                  padding: '10px 8px max(10px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left))',
                  borderRight: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(0,0,0,0.2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  flexShrink: 0,
                  overflowY: 'auto',
                }
              : {
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 8,
                  padding: '10px 24px',
                  borderBottom: '1px solid rgba(255,255,255,0.07)',
                  flexShrink: 0,
                }
          }
        >
          {([
            { id: 'bg', label: '背景', icon: <ImageIcon size={isShort ? 14 : 15} /> },
            { id: 'audio', label: '音乐', icon: <Music size={isShort ? 14 : 15} /> },
            { id: 'card', label: '卡牌', icon: <Layers size={isShort ? 14 : 15} /> },
            { id: 'profile', label: '头像', icon: <User size={isShort ? 14 : 15} /> },
          ] as { id: AppearanceTab; label: string; icon: React.ReactNode }[]).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`lab-chip ${tab === item.id ? 'active' : ''}`}
              style={{
                justifyContent: 'center',
                padding: isShort ? '10px 8px' : '9px 12px',
                fontSize: isShort ? 13 : 14.5,
                gap: isShort ? 5 : 7,
                width: isShort ? '100%' : undefined,
                borderRadius: isShort ? 10 : undefined,
              }}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* 分栏内容区 */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            padding: isShort
              ? '10px max(14px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) 14px'
              : '18px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: isShort ? 12 : 16,
          }}
        >
          {/* ---------- 背景 ---------- */}
          {tab === 'bg' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: isShort ? 7 : 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontSize: isShort ? 13 : 14.5, fontWeight: 700, color: 'var(--accent)' }}>经典绒面桌布</div>
                  {settings.bg.customBgImageId && (
                    <span style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>当前启用自定义背景图，清除后显示内置桌布</span>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isShort ? 'repeat(auto-fill, minmax(126px, 1fr))' : 'repeat(auto-fill, minmax(175px, 1fr))', gap: isShort ? 8 : 10 }}>
                  {BUILTIN_THEME_OPTIONS.map((t) => {
                    const active = settings.bg.tableStyle === 'felt' && settings.bg.theme === t.id && !settings.bg.customBgImageId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => patchBg({ tableStyle: 'felt', theme: t.id })}
                        style={{
                          textAlign: 'left',
                          width: '100%',
                          padding: isShort ? 7 : 9,
                          borderRadius: isShort ? 11 : 13,
                          background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.035)',
                          border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.09)'}`,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          gap: isShort ? 5 : 6,
                          color: 'var(--text-main)',
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: isShort ? 44 : 54,
                            flexShrink: 0,
                            borderRadius: 7,
                            background: t.swatch,
                            border: '1px solid rgba(255,255,255,0.12)',
                            position: 'relative',
                            display: 'block',
                          }}
                        >
                          <div
                            style={{
                              position: 'absolute',
                              inset: '12% 10%',
                              borderRadius: 999,
                              border: `1px solid ${t.accent}55`,
                            }}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              right: 6,
                              top: 6,
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: t.accent,
                              boxShadow: '0 0 6px rgba(0,0,0,0.45)',
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontSize: isShort ? 12.5 : 13.5, fontWeight: 700 }}>{t.name}</span>
                          {active && (
                            <span style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 700 }}>使用中</span>
                          )}
                        </div>
                        <div style={{ fontSize: isShort ? 10 : 11, color: 'var(--text-muted)', lineHeight: 1.3 }}>{t.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 意境桌布 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: isShort ? 7 : 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ fontSize: isShort ? 13 : 14.5, fontWeight: 700, color: 'var(--accent)' }}>意境桌布</div>
                  <button
                    type="button"
                    className={`lab-chip ${settings.bg.tableMotion ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => patchBg({ tableMotion: !settings.bg.tableMotion })}
                  >
                    <Sparkles size={12} />
                    <span>{settings.bg.tableMotion ? '环境微动效：开' : '环境微动效：关'}</span>
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: isShort ? 'repeat(auto-fill, minmax(140px, 1fr))' : 'repeat(auto-fill, minmax(195px, 1fr))', gap: isShort ? 8 : 10 }}>
                  {RICH_TABLE_STYLE_OPTIONS.map((s) => {
                    const active = settings.bg.tableStyle === s.id && !settings.bg.customBgImageId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => patchBg({ tableStyle: s.id })}
                        style={{
                          textAlign: 'left',
                          width: '100%',
                          padding: isShort ? 6 : 8,
                          borderRadius: isShort ? 11 : 13,
                          background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.035)',
                          border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.09)'}`,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          gap: isShort ? 5 : 6,
                          color: 'var(--text-main)',
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: isShort ? 58 : 76,
                            flexShrink: 0,
                            borderRadius: 7,
                            overflow: 'hidden',
                            position: 'relative',
                            border: '1px solid rgba(255,255,255,0.12)',
                            display: 'block',
                          }}
                        >
                          <TableBackdrop styleId={s.id} motion={false} compact />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontSize: isShort ? 12.5 : 13.5, fontWeight: 700 }}>{s.name}</span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: active ? 'var(--accent)' : 'var(--text-dim)',
                            }}
                          >
                            {active ? '使用中' : s.tag}
                          </span>
                        </div>
                        <div style={{ fontSize: isShort ? 10 : 11, color: 'var(--text-muted)', lineHeight: 1.3 }}>{s.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 暗纹光环与桌心徽章强度 */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                  <span>桌面椭圆暗纹与徽章强度</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                    {Math.round(settings.bg.ringOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.bg.ringOpacity}
                  onChange={(e) => patchBg({ ringOpacity: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent)' }}
                />
                <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                  同时控制经典绒面的外圈椭圆框与桌心水印徽章，拖到 0% 可完全隐去
                </div>
              </div>

              {/* 自定义本地图片背景 */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>自定义背景图片</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      预留给手绘或 AI 生成的桌布图，自动存储在本地 IndexedDB
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      ref={bgInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadBg(f);
                        e.target.value = '';
                      }}
                    />
                    <button className="btn-primary" style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => bgInputRef.current?.click()}>
                      <Upload size={14} /> 导入背景图
                    </button>
                    {settings.bg.customBgImageId && (
                      <button className="btn-danger" style={{ padding: '7px 12px', fontSize: 12.5 }} onClick={onClearBg}>
                        <Trash2 size={13} /> 清除
                      </button>
                    )}
                  </div>
                </div>

                {bgPreviewUrl && (
                  <div
                    style={{
                      height: 110,
                      borderRadius: 12,
                      overflow: 'hidden',
                      position: 'relative',
                      border: '1px solid rgba(255,255,255,0.14)',
                    }}
                  >
                    <img
                      src={bgPreviewUrl}
                      alt="自定义背景预览"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        filter: `blur(${settings.bg.customBgBlur}px)`,
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: `rgba(6, 12, 12, ${settings.bg.customBgDim})`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'rgba(255,255,255,0.9)',
                      }}
                    >
                      当前牌桌效果预览
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                      <span>压暗遮罩</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(settings.bg.customBgDim * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={settings.bg.customBgDim}
                      onChange={(e) => patchBg({ customBgDim: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--accent)' }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                      <span>柔和模糊</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{settings.bg.customBgBlur}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={1}
                      value={settings.bg.customBgBlur}
                      onChange={(e) => patchBg({ customBgBlur: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--accent)' }}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ---------- 音乐 ---------- */}
          {tab === 'audio' && (
            <>
              {/* 音量与播放行为 */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 4 }}>
                      <span>背景音乐音量</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                        {Math.round(settings.audio.bgmVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={settings.audio.bgmVolume}
                      onChange={(e) => patchAudio({ bgmVolume: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--accent)' }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 4 }}>
                      <span>出牌 / 炸弹音效音量</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                        {settings.audio.sfxMuted ? '静音' : `${Math.round(settings.audio.sfxVolume * 100)}%`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={settings.audio.sfxVolume}
                      onChange={(e) => patchAudio({ sfxVolume: Number(e.target.value), sfxMuted: false })}
                      style={{ width: '100%', accentColor: 'var(--accent)' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`lab-chip ${settings.audio.sfxMuted ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: 13 }}
                    onClick={() => patchAudio({ sfxMuted: !settings.audio.sfxMuted })}
                  >
                    {settings.audio.sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    <span>{settings.audio.sfxMuted ? '音效已静音' : '音效开启中'}</span>
                  </button>
                  <button
                    type="button"
                    className={`lab-chip ${settings.audio.autoPauseInBackground ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: 13 }}
                    onClick={() => patchAudio({ autoPauseInBackground: !settings.audio.autoPauseInBackground })}
                  >
                    <Check size={14} style={{ opacity: settings.audio.autoPauseInBackground ? 1 : 0.3 }} />
                    <span>切后台自动暂停</span>
                  </button>
                  <button
                    type="button"
                    className={`lab-chip ${settings.audio.autoPauseOnAppearance ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: 13 }}
                    onClick={() => patchAudio({ autoPauseOnAppearance: !settings.audio.autoPauseOnAppearance })}
                  >
                    <Check size={14} style={{ opacity: settings.audio.autoPauseOnAppearance ? 1 : 0.3 }} />
                    <span>打开外观自动暂停</span>
                  </button>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
                    <ListMusic size={14} color="var(--text-muted)" />
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>歌单模式</span>
                    <button
                      type="button"
                      className={`lab-chip ${settings.audio.playlistOrder === 'sequential' ? 'active' : ''}`}
                      onClick={() => patchAudio({ playlistOrder: 'sequential' })}
                    >
                      顺序
                    </button>
                    <button
                      type="button"
                      className={`lab-chip ${settings.audio.playlistOrder === 'shuffle' ? 'active' : ''}`}
                      onClick={() => patchAudio({ playlistOrder: 'shuffle' })}
                    >
                      随机
                    </button>
                  </div>
                </div>
              </div>

              {/* 曲目库与「加入局内歌单」 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <span style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>曲目库与局内歌单</span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>
                      已加入 {settings.audio.playlistIds.length} 首（顶栏切歌只轮播歌单内曲目）
                    </span>
                  </div>
                  <div>
                    <input
                      ref={bgmInputRef}
                      type="file"
                      accept="audio/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadBgm(f);
                        e.target.value = '';
                      }}
                    />
                    <button className="btn-primary" style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => bgmInputRef.current?.click()}>
                      <Upload size={14} /> 导入本地 MP3
                    </button>
                  </div>
                </div>

                {/* 无配乐 */}
                <div
                  style={{
                    padding: '9px 14px',
                    borderRadius: 12,
                    background: settings.audio.activeTrackId === 'off' ? 'var(--accent-soft)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${settings.audio.activeTrackId === 'off' ? 'var(--accent-border)' : 'rgba(255,255,255,0.08)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>无配乐（静默）</span>
                  <button
                    className={settings.audio.activeTrackId === 'off' ? 'btn-primary' : 'btn-glass'}
                    style={{ padding: '5px 12px', fontSize: 12.5 }}
                    onClick={() => patchAudio({ activeTrackId: 'off' })}
                  >
                    {settings.audio.activeTrackId === 'off' ? '当前选中' : '使用'}
                  </button>
                </div>

                {allTracks.map((t) => {
                  const isActive = settings.audio.activeTrackId === t.id;
                  const inPlaylist = settings.audio.playlistIds.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: isActive ? 'var(--accent-soft)' : 'rgba(255,255,255,0.035)',
                        border: `1px solid ${isActive ? 'var(--accent-border)' : 'rgba(255,255,255,0.08)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: isActive ? 'var(--accent)' : 'var(--text-main)' }}>
                          {t.label}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{t.subtitle}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                        <button
                          type="button"
                          className={`lab-chip ${inPlaylist ? 'active' : ''}`}
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => toggleInPlaylist(t.id)}
                          title="决定该曲是否出现在顶栏切歌轮播的局内歌单中"
                        >
                          <Check size={12} style={{ opacity: inPlaylist ? 1 : 0.3 }} />
                          <span>{inPlaylist ? '已在歌单' : '加入歌单'}</span>
                        </button>
                        <button
                          className={isActive ? 'btn-primary' : 'btn-glass'}
                          style={{ padding: '5px 12px', fontSize: 12.5 }}
                          onClick={() => patchAudio({ activeTrackId: t.id })}
                        >
                          <Play size={12} fill="currentColor" />
                          <span>{isActive ? '播放中' : '试听'}</span>
                        </button>
                        {t.isCustom && t.assetId && (
                          <button
                            className="btn-glass"
                            style={{ padding: '5px 8px' }}
                            onClick={() => onDeleteBgm(t.assetId!)}
                            title="删除本地导入的音频"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 预留空位：胜利 / 失败音效 */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.025)',
                  border: '1px dashed rgba(255,255,255,0.16)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)' }}>
                  结算音效插槽（预留入口 · 暂未内置资源）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                  {([
                    { kind: 'victory-sfx' as const, title: '胜利音效', asset: victorySfxAsset, ref: victoryInputRef },
                    { kind: 'defeat-sfx' as const, title: '失败音效', asset: defeatSfxAsset, ref: defeatInputRef },
                  ]).map((slot) => (
                    <div
                      key={slot.kind}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 11,
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{slot.title}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {slot.asset ? slot.asset.name : '未配置（留空）'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                        <input
                          ref={slot.ref}
                          type="file"
                          accept="audio/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) onUploadOutcomeSfx(slot.kind, f);
                            e.target.value = '';
                          }}
                        />
                        {slot.asset && (
                          <>
                            <button className="btn-glass" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => onPreviewOutcomeSfx(slot.kind)}>
                              试听
                            </button>
                            <button className="btn-glass" style={{ padding: '4px 7px' }} onClick={() => onClearOutcomeSfx(slot.kind)}>
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                        <button className="btn-glass" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => slot.ref.current?.click()}>
                          导入
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ---------- 卡牌 ---------- */}
          {tab === 'card' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>牌面套装</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    统一设定卡背、花边与花色风格
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                  {DECK_SKIN_OPTIONS.map((skin) => {
                    const active = settings.card.deckSkinId === skin.id;
                    return (
                      <div
                        key={skin.id}
                        onClick={() => patchCard({ deckSkinId: skin.id })}
                        style={{
                          padding: 16,
                          borderRadius: 14,
                          background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.035)',
                          border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.1)'}`,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 16,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                          <CardBack width={56} height={80} deckSkinOverride={skin.id} />
                          <div style={{ marginLeft: -16, transform: 'rotate(5deg)' }}>
                            <PlayingCard card={SAMPLE_CARD} size="sm" deckSkinOverride={skin.id} />
                          </div>
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 15, fontWeight: 700 }}>{skin.name}</span>
                            {active && <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>使用中</span>}
                          </div>
                          {skin.desc && (
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 5, lineHeight: 1.5 }}>{skin.desc}</div>
                          )}
                          {skin.id === 'ai-story' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                              {PREVIEW_JOKER_CARDS.map((jc) => (
                                <PlayingCard key={jc.id} card={jc} size="xs" deckSkinOverride="ai-story" />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div
                    style={{
                      padding: 16,
                      borderRadius: 14,
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px dashed rgba(255,255,255,0.16)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted)' }}>更多套装</div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>
                      敬请期待
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>炸弹特效</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    三阶段独立配置，区分常规炸弹与超级炸弹
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 14,
                      background: 'rgba(255,255,255,0.035)',
                      border: `1px solid ${settings.card.bombDealHintEnabled ? 'var(--accent-border)' : 'rgba(255,255,255,0.09)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-main)' }}>起手提示</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          炸弹首次成型时显示 5 秒流光边框
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`lab-chip ${settings.card.bombDealHintEnabled ? 'active' : ''}`}
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                        onClick={() => {
                          patchCard({ bombDealHintEnabled: !settings.card.bombDealHintEnabled });
                          setPreviewDealTick((t) => t + 1);
                        }}
                      >
                        {settings.card.bombDealHintEnabled ? '开启' : '关闭'}
                      </button>
                    </div>
                    <div
                      onClick={() => setPreviewDealTick((t) => t + 1)}
                      style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-around',
                        flexWrap: 'wrap',
                        gap: 12,
                        padding: '34px 16px 16px',
                        borderRadius: 10,
                        background: 'rgba(8, 18, 16, 0.65)',
                        cursor: 'pointer',
                      }}
                      title="点击重播"
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                          {DEMO_FOUR_BOMB.map((c, i) => (
                            <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -32, zIndex: i }}>
                              <PlayingCard card={c} size="sm" />
                            </div>
                          ))}
                          {settings.card.bombDealHintEnabled && (
                            <BombGroupFrame
                              key={`ds-${previewDealTick}`}
                              mode="deal"
                              tier="standard"
                              compact
                              style={{ inset: 0 }}
                            />
                          )}
                        </div>
                        <span style={{ fontSize: 10.5, color: '#9cd8ff' }}>常规炸弹</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                          {DEMO_FIVE_BOMB.map((c, i) => (
                            <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -32, zIndex: i }}>
                              <PlayingCard card={c} size="sm" />
                            </div>
                          ))}
                          {settings.card.bombDealHintEnabled && (
                            <BombGroupFrame
                              key={`dp-${previewDealTick}`}
                              mode="deal"
                              tier="super"
                              compact
                              style={{ inset: 0 }}
                            />
                          )}
                        </div>
                        <span style={{ fontSize: 10.5, color: '#ff9ea8' }}>超级炸弹</span>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: 14,
                      borderRadius: 14,
                      background: 'rgba(255,255,255,0.035)',
                      border: `1px solid ${settings.card.bombSelectFireEnabled ? 'var(--accent-border)' : 'rgba(255,255,255,0.09)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-main)' }}>选中特效</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          提起炸弹时燃起青绯双色焰影
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`lab-chip ${settings.card.bombSelectFireEnabled ? 'active' : ''}`}
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                        onClick={() => patchCard({ bombSelectFireEnabled: !settings.card.bombSelectFireEnabled })}
                      >
                        {settings.card.bombSelectFireEnabled ? '开启' : '关闭'}
                      </button>
                    </div>
                    <div
                      style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-around',
                        flexWrap: 'wrap',
                        gap: 12,
                        padding: '34px 16px 16px',
                        borderRadius: 10,
                        background: 'rgba(8, 18, 16, 0.72)',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                          {settings.card.bombSelectFireEnabled && (
                            <BombGroupFrame
                              mode="select"
                              layer="back"
                              tier="standard"
                              compact
                              style={{ inset: 0, zIndex: 0 }}
                            />
                          )}
                          {DEMO_FOUR_BOMB.map((c, i) => (
                            <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -32, zIndex: i + 1 }}>
                              <PlayingCard card={c} size="sm" selected />
                            </div>
                          ))}
                          {settings.card.bombSelectFireEnabled && (
                            <BombGroupFrame
                              mode="select"
                              layer="front"
                              tier="standard"
                              compact
                              style={{ inset: 0, zIndex: 10 }}
                            />
                          )}
                        </div>
                        <span style={{ fontSize: 10.5, color: '#9cd8ff' }}>青绯焰影</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                          {settings.card.bombSelectFireEnabled && (
                            <BombGroupFrame
                              mode="select"
                              layer="back"
                              tier="super"
                              compact
                              style={{ inset: 0, zIndex: 0 }}
                            />
                          )}
                          {DEMO_FIVE_BOMB.map((c, i) => (
                            <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -32, zIndex: i + 1 }}>
                              <PlayingCard card={c} size="sm" selected />
                            </div>
                          ))}
                          {settings.card.bombSelectFireEnabled && (
                            <BombGroupFrame
                              mode="select"
                              layer="front"
                              tier="super"
                              compact
                              style={{ inset: 0, zIndex: 10 }}
                            />
                          )}
                        </div>
                        <span style={{ fontSize: 10.5, color: '#ff9ea8' }}>炽烈焰影</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    padding: 15,
                    borderRadius: 14,
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid var(--accent-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-main)' }}>落桌演出</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        炸弹打出瞬间的桌面冲击与爆燃表现
                      </div>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className={`lab-chip ${previewImpactTier === 'standard' ? 'active' : ''}`}
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                        onClick={() => {
                          setPreviewImpactTier('standard');
                          setPreviewImpactTick((t) => t + 1);
                        }}
                      >
                        <Play size={11} fill="currentColor" />
                        <span>预览常规</span>
                      </button>
                      <button
                        type="button"
                        className={`lab-chip ${previewImpactTier === 'super' ? 'active' : ''}`}
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                        onClick={() => {
                          setPreviewImpactTier('super');
                          setPreviewImpactTick((t) => t + 1);
                        }}
                      >
                        <Play size={11} fill="currentColor" />
                        <span>预览超级</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 9 }}>
                    {BOMB_IMPACT_FX_OPTIONS.map((opt) => {
                      const active = settings.card.bombImpactFxId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            patchCard({ bombImpactFxId: opt.id });
                            setPreviewImpactTick((t) => t + 1);
                          }}
                          style={{
                            textAlign: 'left',
                            padding: '10px 12px',
                            borderRadius: 12,
                            background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.03)',
                            border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.1)'}`,
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                            <span style={{ fontSize: 13.5, fontWeight: 700 }}>{opt.name}</span>
                            {active && <span style={{ fontSize: 10.5, color: 'var(--accent)', fontWeight: 700 }}>当前</span>}
                          </div>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 迷你桌面落点实时预览 */}
                  <div
                    style={{
                      position: 'relative',
                      height: 116,
                      borderRadius: 12,
                      background: 'radial-gradient(circle at 50% 50%, rgba(30,68,58,0.55), rgba(8,18,16,0.88))',
                      border: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {settings.card.bombImpactFxId === 'firebomb' && (
                      <BombThrowFx
                        fxKey={`preview-fb-${previewImpactTier}-${previewImpactTick}`}
                        origin="center"
                        tier={previewImpactTier}
                        compact
                      />
                    )}
                    {settings.card.bombImpactFxId !== 'none' &&
                      settings.card.bombImpactFxId !== 'slam' &&
                      settings.card.bombImpactFxId !== 'firebomb' && (
                        <motion.div
                          key={`ring-${settings.card.bombImpactFxId}-${previewImpactTier}-${previewImpactTick}`}
                          initial={{ scale: 0.45, opacity: 0.85 }}
                          animate={{ scale: settings.card.bombImpactFxId === 'shockwave' ? 2.4 : 1.9, opacity: 0 }}
                          transition={{ duration: settings.card.bombImpactFxId === 'shockwave' ? 0.56 : 0.65, ease: 'easeOut' }}
                          style={{
                            position: 'absolute',
                            width: 72,
                            height: 72,
                            borderRadius: '50%',
                            border:
                              settings.card.bombImpactFxId === 'shockwave' || previewImpactTier === 'super'
                                ? '3px solid rgba(255, 112, 112, 0.92)'
                                : '2.5px solid rgba(255, 214, 112, 0.88)',
                            boxShadow:
                              settings.card.bombImpactFxId === 'shockwave' || previewImpactTier === 'super'
                                ? '0 0 24px rgba(255, 92, 96, 0.6)'
                                : '0 0 18px rgba(255, 209, 102, 0.45)',
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                    <motion.div
                      key={`cards-${settings.card.bombImpactFxId}-${previewImpactTier}-${previewImpactTick}`}
                      initial={
                        settings.card.bombImpactFxId === 'slam'
                          ? { scale: 1.55, y: -22, opacity: 0 }
                          : settings.card.bombImpactFxId === 'firebomb'
                          ? { scale: 1.16, opacity: 0.15 }
                          : settings.card.bombImpactFxId === 'shockwave'
                          ? { scale: 1.24, rotate: -3, opacity: 0.2 }
                          : { opacity: 1 }
                      }
                      animate={{
                        scale: 1,
                        y: 0,
                        x:
                          settings.card.bombImpactFxId === 'shockwave' || settings.card.bombImpactFxId === 'firebomb'
                            ? [0, -5, 4, -2, 0]
                            : 0,
                        rotate: 0,
                        opacity: 1,
                      }}
                      transition={
                        settings.card.bombImpactFxId === 'slam'
                          ? { type: 'spring', stiffness: 460, damping: 18 }
                          : settings.card.bombImpactFxId === 'firebomb'
                          ? { delay: 0.22, duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                          : settings.card.bombImpactFxId === 'shockwave'
                          ? { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
                          : { duration: 0.32, ease: 'easeOut' }
                      }
                      style={{ display: 'flex', alignItems: 'center', position: 'relative', zIndex: 1 }}
                    >
                      {(previewImpactTier === 'super' ? DEMO_FIVE_BOMB : DEMO_FOUR_BOMB).map((c, i) => (
                        <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -18, zIndex: i }}>
                          <PlayingCard
                            card={c}
                            size="sm"
                            style={{
                              borderColor:
                                previewImpactTier === 'super'
                                  ? 'rgba(255,112,126,0.82)'
                                  : 'rgba(220,176,84,0.72)',
                            }}
                          />
                        </div>
                      ))}
                    </motion.div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ---------- 头像 ---------- */}
          {tab === 'profile' && (
            <>
              {/* 实时预览 + 昵称 */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
                  <div
                    style={{
                      position: 'relative',
                      width: 72,
                      height: 72,
                      margin: '10px 10px 2px',
                      borderRadius: 18,
                      overflow: 'visible',
                      boxShadow: getFrameShadow(settings.profile.avatarFrameId),
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 18,
                        overflow: 'hidden',
                        background: 'linear-gradient(145deg, #28313e, #12171e)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 27,
                        fontWeight: 700,
                        color: 'var(--text-main)',
                        border: settings.profile.avatarFrameId === 'none' ? '1px solid rgba(255,255,255,0.16)' : undefined,
                      }}
                    >
                      {avatarPreviewUrl ? (
                        <img src={avatarPreviewUrl} alt="头像预览" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        avatarGlyph
                      )}
                    </div>
                    <AvatarFrameOverlay frameId={settings.profile.avatarFrameId} />
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{displayName}</span>
                </div>

                <div style={{ flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent)' }}>玩家昵称（同步进联机房间）</label>
                  <input
                    className="lab-input"
                    style={{ width: '100%', maxWidth: 380, fontSize: 14, padding: '9px 12px' }}
                    maxLength={12}
                    value={settings.profile.nickname}
                    placeholder="输入昵称..."
                    onChange={(e) => patchProfile({ nickname: e.target.value })}
                  />
                  <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                    未上传图片时，默认使用昵称首字「{displayName.slice(0, 1)}」作为头像。
                  </div>
                </div>
              </div>

              {/* 自主上传头像 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>自定义头像</div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadAvatar(f);
                    e.target.value = '';
                  }}
                />
                <div
                  onClick={() => avatarInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setAvatarDragging(true);
                  }}
                  onDragLeave={() => setAvatarDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setAvatarDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f && f.type.startsWith('image/')) onUploadAvatar(f);
                  }}
                  style={{
                    padding: '16px 18px',
                    borderRadius: 14,
                    border: `1.5px dashed ${avatarDragging ? 'var(--accent)' : 'rgba(255,255,255,0.2)'}`,
                    background: avatarDragging ? 'var(--accent-soft)' : 'rgba(255,255,255,0.03)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    flexWrap: 'wrap',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                    {avatarPreviewUrl ? (
                      <img
                        src={avatarPreviewUrl}
                        alt="已上传头像"
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          objectFit: 'cover',
                          border: '1px solid rgba(255,255,255,0.2)',
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          background: 'rgba(255,255,255,0.06)',
                          border: '1px solid rgba(255,255,255,0.12)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--accent)',
                          flexShrink: 0,
                        }}
                      >
                        <Upload size={19} />
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-main)' }}>
                        {avatarPreviewUrl ? '已使用自定义头像（点击或拖入新图片可替换）' : '点击或拖入图片上传头像'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        支持 PNG / JPG / WebP，仅保存在本地浏览器
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn-glass"
                      style={{ padding: '7px 14px', fontSize: 13 }}
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      <Upload size={14} /> {avatarPreviewUrl ? '更换图片' : '选择图片'}
                    </button>
                    {settings.profile.customAvatarImageId && (
                      <button
                        type="button"
                        className="btn-danger"
                        style={{ padding: '7px 12px', fontSize: 12.5 }}
                        onClick={onClearAvatar}
                      >
                        恢复首字
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 头像框样式 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>头像框（兼容地主皇冠）</div>
                <div style={{ display: 'grid', gridTemplateColumns: isShort ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fit, minmax(210px, 1fr))', gap: isShort ? 8 : 12 }}>
                  {AVATAR_FRAME_OPTIONS.map((f) => {
                    const active = settings.profile.avatarFrameId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => patchProfile({ avatarFrameId: f.id })}
                        style={{
                          textAlign: 'left',
                          padding: '16px 16px 14px',
                          borderRadius: 14,
                          background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.035)',
                          border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.09)'}`,
                          color: 'var(--text-main)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 16,
                        }}
                      >
                        <div
                          style={{
                            position: 'relative',
                            width: 54,
                            height: 54,
                            margin: '8px 6px 4px',
                            borderRadius: 13,
                            overflow: 'visible',
                            boxShadow: getFrameShadow(f.id),
                            flexShrink: 0,
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: 13,
                              overflow: 'hidden',
                              background: 'linear-gradient(145deg, #28313e, #12171e)',
                              color: 'var(--text-main)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 21,
                              fontWeight: 700,
                              border: f.id === 'none' ? '1px solid rgba(255,255,255,0.16)' : undefined,
                            }}
                          >
                            {avatarPreviewUrl ? (
                              <img src={avatarPreviewUrl} alt={f.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              avatarGlyph
                            )}
                          </div>
                          <AvatarFrameOverlay frameId={f.id} highlighted={active} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700 }}>{f.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.4 }}>{f.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 连胜与翻倍悬赏显示设置 */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid var(--accent-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>连胜与翻倍悬赏</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      底外角固定显示连胜数量，内侧固定显示翻倍倍数
                    </div>
                  </div>
                  {/* 实时预览头像效果（地主皇冠态 + 当前头像框 + 底外角连胜 / 底内侧倍数） */}
                  <div style={{ position: 'relative', margin: '10px 18px 14px 18px' }}>
                    <div
                      style={{
                        position: 'relative',
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        overflow: 'visible',
                        boxShadow:
                          settings.profile.streakBadgeStyle === 'badge-and-glow'
                            ? `0 0 ${Math.round(12 + settings.profile.streakGlowOpacity * 16)}px rgba(255, 198, 64, ${settings.profile.streakGlowOpacity})`
                            : getFrameShadow(settings.profile.avatarFrameId),
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          borderRadius: 12,
                          background: 'linear-gradient(145deg, #ecc977, #a87b2d)',
                          color: '#18140d',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Crown size={23} />
                      </div>
                      <AvatarFrameOverlay frameId={settings.profile.avatarFrameId} />
                    </div>
                    {settings.profile.streakBadgeStyle !== 'hidden' && (
                      <>
                        <div
                          style={{
                            position: 'absolute',
                            bottom: -9,
                            left: -13,
                            transform: `scale(${settings.profile.streakBadgeScale})`,
                            transformOrigin: 'bottom left',
                            zIndex: 6,
                            padding: '1px 6px',
                            borderRadius: 999,
                            fontSize: 10,
                            fontWeight: 800,
                            fontFamily: 'var(--font-mono)',
                            whiteSpace: 'nowrap',
                            background: 'linear-gradient(135deg, #ffd166, #d98d26)',
                            border: '1px solid rgba(255, 245, 200, 0.85)',
                            color: '#1d1204',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                          }}
                        >
                          🔥5
                        </div>
                        <div
                          style={{
                            position: 'absolute',
                            bottom: -9,
                            right: -12,
                            transform: `scale(${settings.profile.streakBadgeScale})`,
                            transformOrigin: 'bottom right',
                            zIndex: 6,
                            padding: '1px 5px',
                            borderRadius: 999,
                            fontSize: 10,
                            fontWeight: 800,
                            fontFamily: 'var(--font-mono)',
                            whiteSpace: 'nowrap',
                            background: 'linear-gradient(135deg, #fff0b8, #e6a834)',
                            border: '1px solid rgba(255, 250, 224, 0.92)',
                            color: '#2a1602',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                          }}
                        >
                          ×4
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* 显示方式（位置已固定分配：底外角连胜，内侧倍数） */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginRight: 2 }}>显示方式</span>
                  {([
                    { id: 'badge-and-glow', label: '角标 + 光晕' },
                    { id: 'badge-only', label: '仅角标' },
                    { id: 'hidden', label: '隐藏' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`lab-chip ${settings.profile.streakBadgeStyle === opt.id ? 'active' : ''}`}
                      style={{ padding: '5px 12px', fontSize: 12.5 }}
                      onClick={() => patchProfile({ streakBadgeStyle: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* 角标缩放 + 光晕强度 */}
                {settings.profile.streakBadgeStyle !== 'hidden' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                        <span>角标大小</span>
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(settings.profile.streakBadgeScale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.3}
                        step={0.05}
                        value={settings.profile.streakBadgeScale}
                        onChange={(e) => patchProfile({ streakBadgeScale: Number(e.target.value) })}
                        style={{ width: '100%', accentColor: 'var(--accent)' }}
                      />
                    </div>
                    {settings.profile.streakBadgeStyle === 'badge-and-glow' && (
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                          <span>悬赏光晕强度</span>
                          <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(settings.profile.streakGlowOpacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={settings.profile.streakGlowOpacity}
                          onChange={(e) => patchProfile({ streakGlowOpacity: Number(e.target.value) })}
                          style={{ width: '100%', accentColor: 'var(--accent)' }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 气泡样式皮肤（6 款可实时切换与预览） */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>气泡样式皮肤</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    点击即切换，对局中「不出 / 叫地主 / 抢地主」三家同步生效
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(255px, 1fr))', gap: 10 }}>
                  {BUBBLE_SKIN_OPTIONS.map((opt) => {
                    const active = settings.profile.bubbleSkinId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => patchProfile({ bubbleSkinId: opt.id })}
                        style={{
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: 13,
                          background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.035)',
                          border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.09)'}`,
                          color: 'var(--text-main)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 9,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 13.5, fontWeight: 700 }}>{opt.name}</span>
                          {active && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>使用中</span>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, padding: '2px 2px' }}>
                          <ActionBubble
                            skinId={opt.id}
                            text="不出"
                            isLandlord={false}
                            isNegative
                            preview
                            side="left"
                          />
                          <ActionBubble
                            skinId={opt.id}
                            text="叫地主"
                            isLandlord
                            isNegative={false}
                            isBidBubble
                            preview
                            side="left"
                          />
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

        {/* 气泡样式按钮显式 stretch，兼容所有安卓 WebView */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px dashed rgba(255,255,255,0.16)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted)' }}>
                  上家 / 下家 AI 形象包（预留接口）
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>
                  后续可在此一键切换「文人雅士 / 国风戏脸 / 庄园剪影」等对手形象与称号包。
                </div>
              </div>
            </>
          )}
        </div>
        </div>

        {/* 底部：整套皮肤方案保存 / 切换 + 一键恢复默认（仅桌面端常驻底部，手机横屏已合入顶栏腾出高度） */}
        {!isShort && (
        <div
          style={{
            padding: '13px 24px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            background: 'rgba(0,0,0,0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: '1 1 320px' }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginRight: 2 }}>整套皮肤：</span>
            {skinPresets.map((p) => (
              <div key={p.id} className="lab-chip" style={{ paddingRight: 6 }}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', padding: 0 }}
                  onClick={() => onApplySkinPreset(p)}
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 15,
                    height: 15,
                    borderRadius: '50%',
                    border: 'none',
                    padding: 0,
                    background: 'rgba(255,255,255,0.12)',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                  }}
                  onClick={() => onDeleteSkinPreset(p.id)}
                  title={`删除「${p.name}」`}
                >
                  <X size={9} />
                </button>
              </div>
            ))}

            {savingPreset ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <input
                  autoFocus
                  className="lab-input"
                  style={{ width: 132, fontSize: 12.5, padding: '4px 8px' }}
                  placeholder="命名皮肤方案..."
                  maxLength={14}
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitPreset();
                    if (e.key === 'Escape') {
                      setSavingPreset(false);
                      setPresetName('');
                    }
                  }}
                />
                <button className="btn-primary" style={{ padding: '4px 9px', fontSize: 12 }} onClick={submitPreset}>
                  <Check size={12} />
                </button>
                <button
                  className="btn-glass"
                  style={{ padding: '4px 7px', fontSize: 12 }}
                  onClick={() => {
                    setSavingPreset(false);
                    setPresetName('');
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="lab-chip"
                style={{ borderStyle: 'dashed', borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
                onClick={() => setSavingPreset(true)}
              >
                <BookmarkPlus size={12} /> 保存当前皮肤
              </button>
            )}
          </div>

          <button className="btn-glass" style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={onResetDefaults}>
            <RotateCcw size={13} /> 恢复默认
          </button>
        </div>
        )}
      </div>
    </div>
  );
};
