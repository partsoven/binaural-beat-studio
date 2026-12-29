import { useSyncExternalStore } from 'react';
import { compiledModule } from '../../../../packages/engine/src/index';
import { buildSession, isFileBackground, type Background, type Preset, type Session } from '../../../../packages/presets';
import { LOOP_RMS, seamlessLoop } from '../../../../packages/presets/loop';
import { DEFAULT_VOLUME, quick } from '@/lib/quick-storage';

export interface Tone { left: number; right: number; beat: number; amplitude: number }
export interface PlayerState {
  preset: Preset | null;
  session: Session | null;
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'ended';
  time: number;
  tones: Tone[];
  sleep: number | null;
  volume: number;
  error: string | null;
}
type Loop = { left: Float32Array; right: Float32Array };
export interface PlayOptions { lengthMin?: number; background?: Background; volume?: number; startSec?: number }

const base = import.meta.env.BASE_URL;
const FILES: Record<string, string[]> = { river: ['river1', 'river2'], rain: ['rain'], stream: ['stream'] };
let state: PlayerState = { preset: null, session: null, status: 'idle', time: 0, tones: [], sleep: null, volume: DEFAULT_VOLUME, error: null };
const listeners = new Set<() => void>();
const willPlay = new Set<() => void>();
const set = (patch: Partial<PlayerState>) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); };

let context: AudioContext | null = null;
let node: AudioWorkletNode | null = null;
let ready: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let generation = 0;
let savedAt = 0;
// The session the audio thread holds, and its load number.
let loaded: Session | null = null;
let loadedId = 0;
const bytes = new Map<string, Promise<ArrayBuffer>>();
const loops = new Map<string, Promise<Loop>>();

function fetchSound(name: string) {
  let p = bytes.get(name);
  if (!p) {
    p = fetch(`${base}sounds/${name}.mp3`).then((r) => {
      if (!r.ok) throw new Error(`Background sound unavailable (${r.status}).`);
      return r.arrayBuffer();
    });
    p.catch(() => bytes.delete(name));
    bytes.set(name, p);
  }
  return p;
}
function loop(name: string, share: number) {
  let p = loops.get(name);
  if (!p) {
    p = fetchSound(name).then(async (data) => {
      const audio = await context!.decodeAudioData(data.slice(0));
      return seamlessLoop(audio.getChannelData(0), audio.getChannelData(audio.numberOfChannels - 1), audio.sampleRate, 3, LOOP_RMS / Math.sqrt(share));
    });
    p.catch(() => loops.delete(name));
    loops.set(name, p);
  }
  return p;
}

/** Warm the engine and sounds so a tap is heard within a second. */
export function prefetch(background?: Background) {
  void compiledModule().catch(() => {});
  if (background && FILES[background]) FILES[background].forEach((n) => void fetchSound(n).catch(() => {}));
}

// Must run inside the tap, before any await, or phones keep the audio muted.
function ensureAudio(): Promise<void> {
  if (!context) {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) { try { nav.audioSession.type = 'playback'; } catch { /* unsupported */ } }
    context = new AudioContext({ latencyHint: 'playback' });
  }
  const resumed = context.resume();
  if (!ready) {
    ready = (async () => {
      const module = await compiledModule();
      await context!.audioWorklet.addModule(`${base}player-processor.js`);
      node = new AudioWorkletNode(context!, 'sbagenx-player', {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { module },
      });
      node.port.onmessage = (event) => receive(event.data);
      node.onprocessorerror = () => set({ error: 'Audio stopped unexpectedly. Reload the page.', status: 'idle' });
      node.connect(context!.destination);
    })().catch((error) => { ready = null; throw error; });
  }
  return Promise.all([resumed, ready]).then(() => undefined);
}
const post = (message: unknown) => node?.port.postMessage(message);
function ticking(on: boolean) {
  if (on && !timer) timer = setInterval(() => post({ kind: 'tick' }), 100);
  if (!on && timer) { clearInterval(timer); timer = null; }
}
function save(position = state.time) {
  const { session } = state;
  if (session) quick.set({ last: { id: session.id, lengthMin: session.lengthMin, background: session.background, position, durationSec: session.durationSec } });
}
function receive(data: { kind: string; id: number; time: number; ended: boolean; silent: boolean; sleep: number | null; tones: Tone[]; message?: string }) {
  if (data.kind === 'error') { set({ error: data.message ?? 'Playback failed.', status: 'idle' }); ticking(false); return; }
  if (!state.session || state.status === 'loading' || data.id !== loadedId) return;
  set({ time: data.time, tones: data.tones, sleep: data.sleep, status: data.ended ? 'ended' : state.status });
  if (data.ended) { ticking(false); save(); return; }
  if (state.status === 'playing' && performance.now() - savedAt > 5000) { savedAt = performance.now(); save(); }
  if (state.status === 'paused' && data.silent) ticking(false);
}

async function load(preset: Preset, options: Required<Omit<PlayOptions, 'startSec'>> & { startSec: number; paused?: boolean }) {
  const mine = ++generation;
  const audio = ensureAudio();
  const session = buildSession(preset, {
    lengthMin: options.lengthMin, background: options.background, speaker: quick.get().listening === 'speaker',
  });
  const startSec = Math.min(options.startSec, Math.max(0, session.durationSec - 1));
  set({ preset, session, status: 'loading', time: startSec, tones: [], volume: options.volume, error: null });
  save(startSec);
  try {
    await audio;
    if (mine !== generation) return;
    post({
      kind: 'load', id: mine, paused: options.paused, engine: session.engine, startSec, durationSec: session.durationSec, volume: options.volume,
      fadeIn: session.hostFade ? 30 : 0, fadeOut: session.hostFade ? 60 : 0, loops: [], loopGain: session.fileGain,
    });
    loaded = session;
    loadedId = mine;
    set({ status: options.paused ? 'paused' : 'playing', sleep: null });
    post({ kind: 'sleep', seconds: 0 });
    ticking(true);
    if (isFileBackground(session.background)) {
      const names = FILES[session.background];
      const decoded = await Promise.all(names.map((n) => loop(n, names.length)));
      if (mine === generation) post({ kind: 'loops', loops: decoded, loopGain: session.fileGain });
    }
  } catch (error) {
    if (mine === generation) set({ error: error instanceof Error ? error.message : String(error), status: state.status === 'playing' ? 'playing' : 'idle' });
  }
}

export const player = {
  get: () => state,
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  /** Beat Lab registers here so the two never sound together. */
  onWillPlay(fn: () => void) { willPlay.add(fn); return () => { willPlay.delete(fn); }; },
  play(preset: Preset, options: PlayOptions = {}) {
    willPlay.forEach((fn) => fn());
    const prefs = quick.get().prefs[preset.id] ?? {};
    const lengthMin = options.lengthMin ?? prefs.length ?? preset.length;
    const background = options.background ?? prefs.background ?? preset.background;
    const volume = options.volume ?? prefs.volume ?? DEFAULT_VOLUME;
    quick.remember(preset.id, { length: lengthMin, background, volume });
    void load(preset, { lengthMin, background, volume, startSec: options.startSec ?? 0 });
  },
  pause() {
    if (state.status !== 'playing' && state.status !== 'loading') return;
    if (state.status === 'loading') generation++;
    post({ kind: 'pause' });
    set({ status: 'paused' });
    save();
  },
  resume() {
    const { preset, session, status, time, volume } = state;
    if (!preset || !session) return;
    willPlay.forEach((fn) => fn());
    if (status === 'ended') { player.play(preset); return; }
    // A pause during loading never reached the audio thread, so load again.
    if (loaded !== session) { void load(preset, { lengthMin: session.lengthMin, background: session.background, volume, startSec: time }); return; }
    void context!.resume();
    post({ kind: 'resume' });
    set({ status: 'playing' });
    ticking(true);
  },
  /** Fades out and closes the session. */
  stop(fadeSec = 5) {
    generation++;
    post({ kind: 'stop', fadeSec });
    save();
    ticking(false);
    loaded = null;
    set({ preset: null, session: null, status: 'idle', tones: [], sleep: null });
  },
  setVolume(volume: number) {
    set({ volume });
    post({ kind: 'volume', value: volume });
    if (state.preset) quick.remember(state.preset.id, { volume });
  },
  setSleep(seconds: number) {
    post({ kind: 'sleep', seconds });
    set({ sleep: seconds > 0 ? seconds : null });
  },
  /** Re-reads the listening mode for the current session. */
  reload() {
    const { preset, session, status, time, volume, sleep } = state;
    if (!preset || !session || (status !== 'playing' && status !== 'paused')) return;
    void load(preset, { lengthMin: session.lengthMin, background: session.background, volume, startSec: time, paused: status === 'paused' })
      .then(() => { if (sleep) player.setSleep(sleep); });
  },
};
export const usePlayer = () => useSyncExternalStore(player.subscribe, player.get);

export const BANDS = [['delta', 4], ['theta', 8], ['alpha', 13], ['beta', 30], ['gamma', Infinity]] as const;
/** The loudest voice that has a beat: what the listener is following. */
export function liveBeat(tones: Tone[]) {
  const voices = tones.filter((t) => Math.abs(t.beat) > 0).sort((a, b) => b.amplitude - a.amplitude);
  if (!voices.length) return null;
  const hz = Math.abs(voices[0].beat);
  return { hz, band: BANDS.find(([, top]) => hz < top)![0] };
}
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
