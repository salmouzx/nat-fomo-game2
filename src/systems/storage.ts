import type { FlagMap, PosisiAlur } from '../types/index.ts';

const SAVE_KEY = 'nat_fomo_save_v1';
const GALLERY_KEY = 'nat_fomo_gallery_v1';
const AUDIO_KEY = 'nat_fomo_audio_v1';

export interface SavedProgress {
  indikator: Record<string, number>;
  flag: FlagMap;
  posisi: PosisiAlur;
  savedAt: string;
}

export interface AudioSettings {
  muted: boolean;
  volume: number;
}

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress: Omit<SavedProgress, 'savedAt'>): void {
  const store = safeStorage();
  if (!store) return;
  try {
    const payload: SavedProgress = {
      ...progress,
      savedAt: new Date().toISOString(),
    };
    store.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // abaikan jika kuota penuh / diblokir browser
  }
}

export function loadProgress(): SavedProgress | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    if (!parsed.indikator || !parsed.posisi) return null;
    return {
      indikator: parsed.indikator,
      flag: parsed.flag ?? {},
      posisi: parsed.posisi,
      savedAt: parsed.savedAt ?? '',
    };
  } catch {
    return null;
  }
}

export function clearProgress(): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    // abaikan
  }
}

export function loadUnlockedEndings(): string[] {
  const store = safeStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(GALLERY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function unlockEnding(endingId: string): string[] {
  const current = new Set(loadUnlockedEndings());
  current.add(endingId);
  const next = Array.from(current);
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(GALLERY_KEY, JSON.stringify(next));
    } catch {
      // abaikan
    }
  }
  return next;
}

export function loadAudioSettings(): AudioSettings {
  const store = safeStorage();
  if (!store) return { muted: false, volume: 0.65 };
  try {
    const raw = store.getItem(AUDIO_KEY);
    if (!raw) return { muted: false, volume: 0.65 };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      muted: Boolean(parsed.muted),
      volume:
        typeof parsed.volume === 'number'
          ? Math.max(0, Math.min(1, parsed.volume))
          : 0.65,
    };
  } catch {
    return { muted: false, volume: 0.65 };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(AUDIO_KEY, JSON.stringify(settings));
  } catch {
    // abaikan
  }
}
