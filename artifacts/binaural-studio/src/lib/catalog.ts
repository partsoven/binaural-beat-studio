import { useSyncExternalStore } from 'react';
import bundled from '../../../../packages/presets/catalog.json';
import type { Preset } from '../../../../packages/presets';
import { readSaves, type SavedDesign } from '@/lib/storage';

// The bundled catalogue works offline; a newer one from the server replaces it.
let catalog = bundled as unknown as { version: number; presets: Preset[] };
const listeners = new Set<() => void>();
void fetch(`${import.meta.env.BASE_URL}api/presets`)
  .then((r) => (r.ok ? r.json() : null))
  .then((next) => {
    if (next && next.version > catalog.version && Array.isArray(next.presets)) { catalog = next; listeners.forEach((fn) => fn()); }
  })
  .catch(() => { /* offline or static hosting */ });

export const useCatalog = () => useSyncExternalStore(
  (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  () => catalog.presets,
);

export function pinnedPreset(save: SavedDesign): Preset {
  return {
    id: `my:${save.id}`, name: save.name, category: 'My presets', length: 20, background: 'none',
    voice: /\d[+-]\d/.test(save.text) ? 'binaural' : 'isochronic', about: 'Saved from Beat Lab.', tokens: save.text,
  };
}
export const myPresets = (pinned: string[]) => readSaves().filter((s) => pinned.includes(s.id)).map(pinnedPreset);
export const findPreset = (presets: Preset[], id: string, pinned: string[]) =>
  presets.find((p) => p.id === id) ?? myPresets(pinned).find((p) => p.id === id);
