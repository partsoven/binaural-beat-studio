export const LENGTHS: number[];
export const CATEGORIES: string[];
export const BACKGROUNDS: Background[];
export const FADE_IN_SEC: number;
export const FADE_OUT_SEC: number;
export type Background = 'none' | 'white' | 'pink' | 'brown' | 'river' | 'rain' | 'stream';
export interface Preset {
  id: string; name: string; category: string; length: number; background: Background;
  voice: 'binaural' | 'isochronic'; about: string; carrier?: number;
  path?: (number | string)[][];
  set?: { carrier: number; beat: number; amp: number }[]; noiseAmp?: number;
  program?: { kind: 'drop' | 'slide'; spec: string };
  bell?: boolean;
  /** Set for a pinned Beat Lab design. */
  tokens?: string;
}
export interface SessionEngine { kind: 'sbg' | 'design' | 'program'; text?: string; program?: Record<string, unknown>; noise?: { type: string; amp: number } | null }
export interface Session {
  id: string; name: string; lengthMin: number; background: Background; speaker: boolean;
  durationSec: number; fileGain: number; engine: SessionEngine; hostFade: boolean;
}
export function isNoiseBackground(bg: string): boolean;
export function isFileBackground(bg: string): boolean;
export function beatPath(preset: Preset, lengthMin: number): [number, number][];
export function beatAt(points: [number, number][], sec: number): number;
export function toSpeakerText(text: string): string;
export function speakerLayers<T extends { type: string; beat: number }>(layers: T[]): T[];
export function buildSession(preset: Preset, options?: { lengthMin?: number; background?: Background; speaker?: boolean }): Session;
export function tweakText(preset: Preset, options?: { lengthMin?: number; background?: Background; speaker?: boolean }): string;
export function periodAt(preset: Preset, lengthMin: number, sec: number): string;
export function programSpec(preset: Preset, lengthMin: number, speaker: boolean): Record<string, any> & { args: string[] };
export function beatAmp(preset: Preset): number;
export const NOISE_LEVEL: number;
