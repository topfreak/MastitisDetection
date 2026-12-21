import type { AppState } from '../types/mastitis.ts';
import { STORAGE_KEY } from './decisionEngine.ts';
import { createInitialSeedState } from '../data/seedData.ts';

export function loadAppState(): AppState {
  if (typeof window === 'undefined') {
    return createInitialSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSeedState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || parsed.version !== 4 || !Array.isArray(parsed.cows) || !parsed.settings) {
      return createInitialSeedState();
    }
    return parsed as AppState;
  } catch {
    return createInitialSeedState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika kuota penyimpanan penuh pada mode privat browser
  }
}

export function resetAppState(): AppState {
  const fresh = createInitialSeedState();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // No-op
    }
  }
  return fresh;
}
