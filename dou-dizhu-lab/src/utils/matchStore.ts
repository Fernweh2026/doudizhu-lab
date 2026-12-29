import { Capacitor } from '@capacitor/core';
import { CLASSIC_DECK, CLASSIC_RULES } from '../engine/presets';
import { MatchRecord } from '../engine/types';

const FALLBACK_KEY = 'ddz-lab-matches-fallback-v1';
const DB_NAME = 'ddz-lab-matches-db';
const DB_VERSION = 1;
const STORE_NAME = 'matches';

export interface MatchStoreSnapshot {
  records: MatchRecord[];
  totalBytes: number;
  storage: 'disk' | 'indexeddb' | 'local';
  logDir?: string;
}

/** 仅在本地 HTTP Vite Dev 服务下探测 /api/matches，避免单文件 HTML 与 APK 产生无效请求 */
function shouldUseDiskApi(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return false;
  const proto = window.location.protocol;
  const host = window.location.hostname;
  return (proto === 'http:' || proto === 'https:') && (host === 'localhost' || host === '127.0.0.1');
}

function normalizeRecord(raw: MatchRecord): MatchRecord {
  return {
    ...raw,
    presetName: raw.presetName || '未命名搭配',
    deckConfig: {
      ...CLASSIC_DECK,
      ...raw.deckConfig,
      extraFaceNames: raw.deckConfig?.extraFaceNames ?? ['R', 'S'],
      jokerOrder: raw.deckConfig?.jokerOrder ?? ['small', 'big', 'color'],
    },
    initialRuleConfig: {
      ...CLASSIC_RULES,
      ...raw.initialRuleConfig,
    },
    actions: Array.isArray(raw.actions) ? raw.actions : [],
  };
}

function openMatchesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

async function idbPutRecord(record: MatchRecord): Promise<void> {
  const db = await openMatchesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbGetAllRecords(): Promise<MatchRecord[]> {
  const db = await openMatchesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const list = (req.result as MatchRecord[]) ?? [];
      list.sort((a, b) => (b.playedAt ?? '').localeCompare(a.playedAt ?? ''));
      resolve(list);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function idbDeleteRecord(id: string): Promise<void> {
  const db = await openMatchesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbClearRecords(): Promise<void> {
  const db = await openMatchesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/** 一次性把旧 localStorage 里的记录静默迁移到 IndexedDB */
async function migrateLegacyLocalStorage(): Promise<void> {
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as MatchRecord[];
    if (Array.isArray(list) && list.length > 0) {
      for (const rec of list) {
        if (rec && rec.id) await idbPutRecord(normalizeRecord(rec));
      }
    }
    window.localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // ignore migration error
  }
}

export async function saveMatchRecord(record: MatchRecord): Promise<'disk' | 'indexeddb' | 'local'> {
  if (shouldUseDiskApi()) {
    try {
      const res = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
      if (res.ok) return 'disk';
    } catch {
      // fall through to IndexedDB
    }
  }

  try {
    await idbPutRecord(record);
    return 'indexeddb';
  } catch {
    // fall back to localStorage only if IndexedDB blocked
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    const list: MatchRecord[] = raw ? JSON.parse(raw) : [];
    const next = [record, ...list].slice(0, 200);
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return 'local';
}

export async function loadMatchRecords(): Promise<MatchStoreSnapshot> {
  if (shouldUseDiskApi()) {
    try {
      const res = await fetch('/api/matches');
      if (res.ok) {
        const data = (await res.json()) as {
          records?: MatchRecord[];
          totalBytes?: number;
          logDir?: string;
        };
        return {
          records: (data.records ?? []).map(normalizeRecord),
          totalBytes: data.totalBytes ?? 0,
          storage: 'disk',
          logDir: data.logDir,
        };
      }
    } catch {
      // fall through to IndexedDB
    }
  }

  try {
    await migrateLegacyLocalStorage();
    const list = (await idbGetAllRecords()).map(normalizeRecord);
    const bytes = new Blob([JSON.stringify(list)]).size;
    return {
      records: list,
      totalBytes: bytes,
      storage: 'indexeddb',
    };
  } catch {
    // fall back to localStorage
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY) ?? '[]';
    const parsed = JSON.parse(raw) as MatchRecord[];
    return {
      records: parsed.map(normalizeRecord),
      totalBytes: new Blob([raw]).size,
      storage: 'local',
    };
  } catch {
    return { records: [], totalBytes: 0, storage: 'local' };
  }
}

export async function deleteMatchRecord(id: string): Promise<void> {
  if (shouldUseDiskApi()) {
    try {
      const res = await fetch(`/api/matches/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) return;
    } catch {
      // fall through
    }
  }

  try {
    await idbDeleteRecord(id);
    return;
  } catch {
    // fall through
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return;
    const list = (JSON.parse(raw) as MatchRecord[]).filter((r) => r.id !== id);
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export async function clearAllMatchRecords(): Promise<void> {
  if (shouldUseDiskApi()) {
    try {
      const res = await fetch('/api/matches', { method: 'DELETE' });
      if (res.ok) return;
    } catch {
      // fall through
    }
  }

  try {
    await idbClearRecords();
  } catch {
    // fall through
  }

  try {
    window.localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // ignore
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
