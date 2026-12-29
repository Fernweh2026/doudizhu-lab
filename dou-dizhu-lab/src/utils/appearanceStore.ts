import { AppearanceSettings, BUILTIN_THEME_OPTIONS, DEFAULT_APPEARANCE, SkinPreset } from '../types/appearance';

const APPEARANCE_KEY = 'ddz-lab-appearance-v1';
const SKIN_PRESETS_KEY = 'ddz-lab-skin-presets-v1';
const MEDIA_DB_NAME = 'ddz-lab-media-v1';
const MEDIA_STORE_NAME = 'assets';

export type MediaAssetKind = 'bg' | 'avatar' | 'bgm' | 'victory-sfx' | 'defeat-sfx';

export interface MediaAssetRecord {
  id: string;
  kind: MediaAssetKind;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
  createdAt: string;
}

export type MediaAssetSummary = Omit<MediaAssetRecord, 'blob'>;

function cloneDefaultAppearance(): AppearanceSettings {
  return {
    bg: { ...DEFAULT_APPEARANCE.bg },
    audio: {
      ...DEFAULT_APPEARANCE.audio,
      playlistIds: DEFAULT_APPEARANCE.audio.playlistIds.slice(),
    },
    card: { ...DEFAULT_APPEARANCE.card },
    profile: { ...DEFAULT_APPEARANCE.profile },
  };
}

export function mergeAppearance(partial?: Partial<AppearanceSettings> | null): AppearanceSettings {
  if (!partial || typeof partial !== 'object') {
    return cloneDefaultAppearance();
  }
  const rawRing = typeof partial.bg?.ringOpacity === 'number' ? partial.bg.ringOpacity : DEFAULT_APPEARANCE.bg.ringOpacity;
  const clampedRing = Math.min(1, Math.max(0, rawRing));
  const rawTheme = partial.bg?.theme;
  const safeTheme = BUILTIN_THEME_OPTIONS.some((t) => t.id === rawTheme)
    ? rawTheme!
    : DEFAULT_APPEARANCE.bg.theme;
  return {
    bg: {
      ...DEFAULT_APPEARANCE.bg,
      ...(partial.bg ?? {}),
      theme: safeTheme,
      tableStyle: partial.bg?.tableStyle ?? DEFAULT_APPEARANCE.bg.tableStyle,
      tableMotion: typeof partial.bg?.tableMotion === 'boolean' ? partial.bg.tableMotion : DEFAULT_APPEARANCE.bg.tableMotion,
      ringOpacity: clampedRing,
    },
    audio: {
      ...DEFAULT_APPEARANCE.audio,
      ...(partial.audio ?? {}),
      autoPauseOnAppearance:
        typeof partial.audio?.autoPauseOnAppearance === 'boolean'
          ? partial.audio.autoPauseOnAppearance
          : DEFAULT_APPEARANCE.audio.autoPauseOnAppearance,
      playlistIds: Array.isArray(partial.audio?.playlistIds)
        ? partial.audio!.playlistIds.slice()
        : DEFAULT_APPEARANCE.audio.playlistIds.slice(),
    },
    card: {
      ...DEFAULT_APPEARANCE.card,
      ...(partial.card ?? {}),
      deckSkinId:
        partial.card?.deckSkinId === 'classic' ||
        partial.card?.deckSkinId === 'cats' ||
        partial.card?.deckSkinId === 'huangshan' ||
        partial.card?.deckSkinId === 'qinghua' ||
        partial.card?.deckSkinId === 'ai-story'
          ? partial.card.deckSkinId
          : DEFAULT_APPEARANCE.card.deckSkinId,
      bombDealHintEnabled:
        typeof partial.card?.bombDealHintEnabled === 'boolean'
          ? partial.card.bombDealHintEnabled
          : DEFAULT_APPEARANCE.card.bombDealHintEnabled,
      bombSelectFireEnabled:
        typeof partial.card?.bombSelectFireEnabled === 'boolean'
          ? partial.card.bombSelectFireEnabled
          : DEFAULT_APPEARANCE.card.bombSelectFireEnabled,
      bombImpactFxId:
        partial.card?.bombImpactFxId === 'none' ||
        partial.card?.bombImpactFxId === 'shockwave' ||
        partial.card?.bombImpactFxId === 'firebomb' ||
        partial.card?.bombImpactFxId === 'slam'
          ? partial.card.bombImpactFxId
          : DEFAULT_APPEARANCE.card.bombImpactFxId,
    },
    profile: {
      ...DEFAULT_APPEARANCE.profile,
      ...(partial.profile ?? {}),
      avatarFrameId:
        partial.profile?.avatarFrameId === 'none' ||
        partial.profile?.avatarFrameId === 'default' ||
        partial.profile?.avatarFrameId === 'gold-rim' ||
        partial.profile?.avatarFrameId === 'jade-rim'
          ? partial.profile.avatarFrameId
          : DEFAULT_APPEARANCE.profile.avatarFrameId,
      bubbleSkinId:
        partial.profile?.bubbleSkinId === 'classic' ||
        partial.profile?.bubbleSkinId === 'ink-slip' ||
        partial.profile?.bubbleSkinId === 'celadon-cloud' ||
        partial.profile?.bubbleSkinId === 'chamfer-hud' ||
        partial.profile?.bubbleSkinId === 'lacquer-banner' ||
        partial.profile?.bubbleSkinId === 'comic-burst'
          ? partial.profile.bubbleSkinId
          : DEFAULT_APPEARANCE.profile.bubbleSkinId,
      streakBadgeStyle:
        partial.profile?.streakBadgeStyle === 'badge-and-glow' ||
        partial.profile?.streakBadgeStyle === 'badge-only' ||
        partial.profile?.streakBadgeStyle === 'hidden'
          ? partial.profile.streakBadgeStyle
          : DEFAULT_APPEARANCE.profile.streakBadgeStyle,
      streakBadgeScale:
        typeof partial.profile?.streakBadgeScale === 'number'
          ? Math.min(1.3, Math.max(0.8, partial.profile.streakBadgeScale))
          : DEFAULT_APPEARANCE.profile.streakBadgeScale,
      streakBadgePos:
        partial.profile?.streakBadgePos === 'bottom-inner' ||
        (partial.profile?.streakBadgePos as string | undefined) === 'top-inner'
          ? 'bottom-inner'
          : 'bottom-outer',
      streakGlowOpacity:
        typeof partial.profile?.streakGlowOpacity === 'number'
          ? Math.min(1, Math.max(0, partial.profile.streakGlowOpacity))
          : DEFAULT_APPEARANCE.profile.streakGlowOpacity,
    },
  };
}

export function loadAppearance(): AppearanceSettings {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return mergeAppearance(null);
    return mergeAppearance(JSON.parse(raw));
  } catch {
    return mergeAppearance(null);
  }
}

export function saveAppearance(settings: AppearanceSettings) {
  try {
    window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSkinPresets(): SkinPreset[] {
  try {
    const raw = window.localStorage.getItem(SKIN_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.settings)
      .map((p) => ({
        id: p.id,
        name: p.name,
        createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
        settings: mergeAppearance(p.settings),
      }));
  } catch {
    return [];
  }
}

export function saveSkinPresets(presets: SkinPreset[]) {
  try {
    window.localStorage.setItem(SKIN_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage quota errors
  }
}

// ---------------- IndexedDB 本地自定义媒体库（音频 & 图片） ----------------

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(MEDIA_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
        db.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open media DB'));
  });
}

const urlCache = new Map<string, string>();

export async function saveMediaAsset(
  kind: MediaAssetKind,
  file: File
): Promise<MediaAssetSummary> {
  const id = `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: MediaAssetRecord = {
    id,
    kind,
    name: file.name,
    mime: file.type || (kind === 'bg' || kind === 'avatar' ? 'image/png' : 'audio/mpeg'),
    size: file.size,
    blob: file,
    createdAt: new Date().toISOString(),
  };
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
    tx.objectStore(MEDIA_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  const { blob: _blob, ...summary } = record;
  void _blob;
  return summary;
}

export async function listMediaAssets(kind?: MediaAssetKind): Promise<MediaAssetSummary[]> {
  try {
    const db = await openMediaDb();
    const all = await new Promise<MediaAssetRecord[]>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as MediaAssetRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all
      .filter((r) => (!kind ? true : r.kind === kind))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(({ blob: _blob, ...summary }) => {
        void _blob;
        return summary;
      });
  } catch {
    return [];
  }
}

export async function getMediaAssetUrl(id: string | null): Promise<string | null> {
  if (!id) return null;
  const cached = urlCache.get(id);
  if (cached) return cached;
  try {
    const db = await openMediaDb();
    const rec = await new Promise<MediaAssetRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as MediaAssetRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!rec?.blob) return null;
    const url = URL.createObjectURL(rec.blob);
    urlCache.set(id, url);
    return url;
  } catch {
    return null;
  }
}

export async function deleteMediaAsset(id: string): Promise<void> {
  const existing = urlCache.get(id);
  if (existing) {
    URL.revokeObjectURL(existing);
    urlCache.delete(id);
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
