import { CLASSIC_DECK, CLASSIC_RULES } from '../engine/presets';
import { MatchRecord } from '../engine/types';

const FALLBACK_KEY = 'ddz-lab-matches-fallback-v1';

export interface MatchStoreSnapshot {
  records: MatchRecord[];
  totalBytes: number;
  storage: 'disk' | 'local';
  logDir?: string;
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

export async function saveMatchRecord(record: MatchRecord): Promise<'disk' | 'local'> {
  try {
    const res = await fetch('/api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (res.ok) return 'disk';
  } catch {
    // ignore & fall back to localStorage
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
    // fallback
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
  try {
    const res = await fetch(`/api/matches/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) return;
  } catch {
    // fallback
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

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
