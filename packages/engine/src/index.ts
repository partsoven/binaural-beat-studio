// SPDX-License-Identifier: GPL-2.0-only
import { WasmHost } from './runtime.js';

export interface Layer {
  id: string;
  type: 'binaural' | 'monaural' | 'isochronic' | 'tone' | 'white' | 'pink' | 'brown';
  carrier: number;
  beat: number;
  amplitude: number;
  waveform: 'sine' | 'square' | 'triangle' | 'sawtooth';
  mute: boolean;
  solo: boolean;
}
export interface ToneReadout { left: number; right: number; beat: number; amplitude: number }
export interface EngineOptions { normalize: boolean; volume: number; glide: number }
const waveforms: Layer['waveform'][] = ['sine', 'square', 'triangle', 'sawtooth'];
const types: Layer['type'][] = ['tone', 'binaural', 'monaural', 'isochronic', 'white', 'pink', 'brown'];
const base = import.meta.env.BASE_URL;
let modulePromise: Promise<WebAssembly.Module> | null = null;
export function compiledModule() {
  if (!modulePromise) modulePromise = fetch(`${base}engine.wasm`).then(async response => {
    if (!response.ok) throw new Error(`Engine unavailable (${response.status}). Run the native build.`);
    return WebAssembly.compile(await response.arrayBuffer());
  }).catch(error => { modulePromise = null; throw error; });
  return modulePromise;
}

export class Engine {
  version = '';
  apiVersion = 0;
  sampleRate = 0;
  onReadouts: ((tones: ToneReadout[]) => void) | null = null;
  onEar: ((ear: 'left' | 'right' | null) => void) | null = null;
  onError: ((message: string) => void) | null = null;
  private host: WasmHost | null = null;
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private audioReady: Promise<void> | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private pending: {layers: Layer[]; options: EngineOptions} | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private previous: {layers: Layer[]; options: EngineOptions} | null = null;
  private lastRebuild = -Infinity;
  private playing = false;
  private testing = false;
  private async load() {
    if (this.host) return;
    this.host = new WasmHost(await compiledModule());
    this.apiVersion = this.host.x.sbx_api_version();
    this.version = this.host.string(this.host.x.sbx_version());
  }
  async init(): Promise<void> { await this.load(); }
  private getHost() {
    if (!this.host) throw new Error('The engine is still initializing.');
    return this.host;
  }
  parse(text: string): Layer[] {
    return this.getHost().parse(text).map((row, i) => ({
      id: `parsed-${i}`, type: row[0] === 1 && row[3] === 0 ? 'tone' : types[row[0]],
      waveform: waveforms[row[1]], carrier: row[2], beat: row[3], amplitude: row[4],
      mute: false, solo: false,
    }));
  }
  format(layers: Layer[]): string {
    return this.getHost().format(layers.map(l => {
      if (![l.carrier,l.beat,l.amplitude].every(Number.isFinite)) throw new Error('Layer values must be finite.');
      return [l.type === 'tone' ? 1 : types.indexOf(l.type), waveforms.indexOf(l.waveform),
        l.carrier, l.type === 'tone' ? 0 : l.beat, l.amplitude];
    }));
  }
  private audible(layers: Layer[]) {
    const anySolo = layers.some(l => l.solo);
    return layers.map(l => ({...l, amplitude: l.mute || (anySolo && !l.solo) ? 0 : l.amplitude}));
  }
  private ensureAudio(): Promise<void> {
    // This is invoked synchronously within the user's Play/Test event, before any await.
    if (!this.context) {
      const nav = navigator as Navigator & {audioSession?: {type: string}};
      if (nav.audioSession) { try { nav.audioSession.type = 'playback'; } catch { /* unsupported type */ } }
      this.context = new AudioContext({ latencyHint: 'interactive' });
      this.sampleRate = this.context.sampleRate;
    }
    const resume = this.context.resume();
    if (!this.audioReady) {
      this.audioReady = (async () => {
        await this.load();
        const context = this.context!;
        await context.audioWorklet.addModule(`${base}processor.js`);
        this.node = new AudioWorkletNode(context, 'sbagenx-studio', {
          numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
          processorOptions: { module: await compiledModule() },
        });
        this.node.onprocessorerror = () => this.onError?.('AudioWorklet failed. Reload the page to restart the engine.');
        this.node.port.onmessage = event => {
          if (event.data.kind === 'readouts') {
            this.onReadouts?.(event.data.tones);
            this.onEar?.(event.data.ear);
          } else if (event.data.kind === 'error') this.onError?.(event.data.message);
          else if (event.data.kind === 'telemetry') console.info('SBaGenX render budget', event.data);
        };
        this.node.connect(context.destination);
        let ticks = 0;
        this.tick = setInterval(() => this.node?.port.postMessage({ kind: 'tick', read: ++ticks % 4 === 0 }), 25);
      })().catch(error => { this.audioReady = null; throw error; });
    }
    return Promise.all([resume, this.audioReady]).then(() => undefined);
  }
  async play(layers: Layer[], options: EngineOptions): Promise<void> {
    const ready = this.ensureAudio();
    await ready;
    this.testing = false;
    this.playing = true;
    this.previous = null;
    this.update(layers, options);
  }
  stop(): void {
    this.playing = false;
    this.pending = null;
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    this.node?.port.postMessage({kind:'stop'});
  }
  update(layers: Layer[], options: EngineOptions): void {
    if (layers.length > 16) throw new Error('A design can contain at most 16 layers.');
    if (!this.playing || this.testing) return;
    this.pending = { layers: layers.map(l => ({...l})), options: {...options} };
    this.flush();
  }
  private flush = () => {
    if (!this.pending || !this.node) return;
    const next = this.pending;
    const prev = this.previous;
    const audible = this.audible(next.layers);
    const old = prev ? this.audible(prev.layers) : [];
    let liveOnly = !!prev && prev.options.normalize === next.options.normalize && old.length === audible.length;
    for (let i = 0; liveOnly && i < audible.length; i++) {
      const a = audible[i], b = old[i];
      if (a.id !== b.id || a.type !== b.type || a.waveform !== b.waveform || a.mute !== b.mute || a.solo !== b.solo) liveOnly = false;
      if (i > 0 && (a.carrier !== b.carrier || a.beat !== b.beat || a.amplitude !== b.amplitude)) liveOnly = false;
    }
    // Normalize changes to layer one's amplitude also affect all other lanes.
    if (liveOnly && next.options.normalize && (
      audible.reduce((s,l) => s+l.amplitude,0)>100 || old.reduce((s,l) => s+l.amplitude,0)>100
    ) && audible[0]?.amplitude !== old[0]?.amplitude) liveOnly = false;
    if (!liveOnly && performance.now()-this.lastRebuild < 50) {
      if (!this.flushTimer) this.flushTimer = setTimeout(() => {
        this.flushTimer = null; this.flush();
      }, Math.max(1,50-(performance.now()-this.lastRebuild)));
      return;
    }
    this.pending = null;
    if (liveOnly && audible[0]) {
      const sum = audible.reduce((s,l) => s+l.amplitude,0);
      const scale = next.options.normalize && sum>100 ? 100/sum : 1;
      this.node.port.postMessage({kind:'live',carrier:audible[0].carrier,
        beat:audible[0].type==='tone'?0:audible[0].beat, amplitude:audible[0].amplitude*scale,
        glide:next.options.glide, volume:next.options.volume,
        text:this.format(audible),normalize:next.options.normalize});
    } else {
      this.node.port.postMessage({kind:'design',text:this.format(audible),normalize:next.options.normalize,volume:next.options.volume});
      this.lastRebuild = performance.now();
    }
    this.previous = next;
  };
  async headphoneTest(): Promise<void> {
    const ready = this.ensureAudio();
    this.stop();
    await ready;
    this.testing = true;
    this.node!.port.postMessage({kind:'test',text:'440/10',normalize:true,volume:30});
  }
  endHeadphoneTest(): void {
    if (!this.testing) return;
    this.testing = false;
    this.node?.port.postMessage({kind:'stop'});
    this.onEar?.(null);
  }
}
