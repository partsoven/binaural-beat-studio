import type { Layer } from './engine';

export type LayerType = Layer['type'];
export type Lock = 'none' | 'beat' | 'left' | 'right';
export const MAX_LAYERS = 16;

export const TYPE_LABEL: Record<LayerType, string> = {
  binaural: 'Binaural',
  monaural: 'Monaural',
  isochronic: 'Isochronic',
  tone: 'Pure tone',
  white: 'White noise',
  pink: 'Pink noise',
  brown: 'Brown noise',
};
export const TYPES = Object.keys(TYPE_LABEL) as LayerType[];
export const WAVES: Layer['waveform'][] = ['sine', 'square', 'triangle', 'sawtooth'];
export const isNoise = (t: LayerType) => t === 'white' || t === 'pink' || t === 'brown';
export const hasCarrier = (t: LayerType) => !isNoise(t);
export const hasBeat = (t: LayerType) => t === 'binaural' || t === 'monaural' || t === 'isochronic';

let n = 0;
export const newId = () => `l${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function makeLayer(type: LayerType): Layer {
  const base = { id: newId(), type, waveform: 'sine' as const, mute: false, solo: false };
  switch (type) {
    case 'binaural': case 'monaural': return { ...base, carrier: 200, beat: 10, amplitude: 20 };
    case 'isochronic': return { ...base, carrier: 300, beat: 10, amplitude: 20 };
    case 'tone': return { ...base, carrier: 200, beat: 0, amplitude: 20 };
    case 'pink': return { ...base, carrier: 0, beat: 0, amplitude: 40 };
    default: return { ...base, carrier: 0, beat: 0, amplitude: 20 };
  }
}

export const BANDS = [
  { name: 'Delta', lo: 0.5, hi: 4, mid: 2, color: 'hsl(220 75% 64%)' },
  { name: 'Theta', lo: 4, hi: 8, mid: 6, color: 'hsl(175 60% 50%)' },
  { name: 'Alpha', lo: 8, hi: 13, mid: 10, color: 'hsl(95 50% 56%)' },
  { name: 'Beta', lo: 13, hi: 30, mid: 20, color: 'hsl(38 92% 56%)' },
  { name: 'Gamma', lo: 30, hi: 45, mid: 40, color: 'hsl(355 75% 62%)' },
] as const;

export function bandOf(beat: number) {
  if (beat < 4) return BANDS[0];
  if (beat < 8) return BANDS[1];
  if (beat < 13) return BANDS[2];
  if (beat <= 30) return BANDS[3];
  return BANDS[4];
}

export function nominalEars(l: Layer): { left: number; right: number } {
  if (l.type === 'binaural') return { left: l.carrier + l.beat / 2, right: l.carrier - l.beat / 2 };
  return { left: l.carrier, right: l.carrier };
}

export function warnings(l: Layer): string[] {
  const w: string[] = [];
  if (hasCarrier(l.type) && (l.carrier < 50 || l.carrier > 1500))
    w.push(`Carrier ${l.carrier} Hz is outside 50-1500 Hz. It will still play.`);
  if (hasBeat(l.type) && (l.beat < 0.5 || l.beat > 30))
    w.push(`Beat ${l.beat} Hz is outside 0.5-30 Hz. It will still play.`);
  return w;
}

const clampBeat = (b: number) => Math.round(b * 100) / 100;

export function applyLock(l: Layer, patch: Partial<Layer>, lock: Lock): Layer {
  const next = { ...l, ...patch };
  if (lock === 'none') return next;
  const hasC = patch.carrier !== undefined;
  const hasB = patch.beat !== undefined;
  if (lock === 'beat') {
    if (hasC) next.beat = l.beat;
    return next;
  }
  if (l.type !== 'binaural') return next;
  const L = l.carrier + l.beat / 2;
  const R = l.carrier - l.beat / 2;
  if (lock === 'left') {
    if (hasC) next.beat = clampBeat(2 * (L - next.carrier));
    else if (hasB) next.carrier = L - next.beat / 2;
  } else {
    if (hasC) next.beat = clampBeat(2 * (next.carrier - R));
    else if (hasB) next.carrier = R + next.beat / 2;
  }
  return next;
}

export function totalAmplitude(ls: Layer[]) {
  const anySolo = ls.some((l) => l.solo);
  return ls.reduce((s, l) => (l.mute || (anySolo && !l.solo) ? s : s + l.amplitude), 0);
}
