import { useSyncExternalStore } from 'react';
import type { Background } from '../../../../packages/presets';

export interface PresetPrefs { length?: number; background?: Background; volume?: number }
export interface LastSession { id: string; lengthMin: number; background: Background; position: number; durationSec: number }
export interface QuickState {
  prefs: Record<string, PresetPrefs>;
  favourites: string[];
  pinned: string[];
  last: LastSession | null;
  listening: 'headphones' | 'speaker';
}
export const DEFAULT_VOLUME = 60;
const KEY = 'bbs.quick.v1';
const empty: QuickState = { prefs: {}, favourites: [], pinned: [], last: null, listening: 'headphones' };

function read(): QuickState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      prefs: v.prefs && typeof v.prefs === 'object' ? v.prefs : {},
      favourites: Array.isArray(v.favourites) ? v.favourites : [],
      pinned: Array.isArray(v.pinned) ? v.pinned : [],
      last: v.last && typeof v.last.id === 'string' ? v.last : null,
      listening: v.listening === 'speaker' ? 'speaker' : 'headphones',
    };
  } catch { return empty; }
}

let state = read();
const listeners = new Set<() => void>();
export const quick = {
  get: () => state,
  set(patch: Partial<QuickState>) {
    state = { ...state, ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable: kept for this visit only */ }
    listeners.forEach((fn) => fn());
  },
  remember(id: string, prefs: PresetPrefs) {
    quick.set({ prefs: { ...state.prefs, [id]: { ...state.prefs[id], ...prefs } } });
  },
  toggle(list: 'favourites' | 'pinned', id: string) {
    const has = state[list].includes(id);
    quick.set({ [list]: has ? state[list].filter((x) => x !== id) : [...state[list], id] });
  },
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
};
export const useQuick = () => useSyncExternalStore(quick.subscribe, quick.get);
