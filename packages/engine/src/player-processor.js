// SPDX-License-Identifier: GPL-2.0-only
// Quick Start playback. sbagenxlib generates every tone and noise sample; this
// only mixes decoded background loops and applies gain envelopes. Beat Lab uses
// processor.js and is unaffected.
import { WasmHost } from './runtime.js';

class PlayerProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.host = new WasmHost(options.processorOptions.module);
    this.session = null;
    this.next = null;
    this.frame = 0;
    this.gain = 0;
    this.target = 0;
    this.step = 0;
    this.volume = 0;
    this.paused = true;
    this.ended = false;
    this.sleepLeft = -1;
    this.port.onmessage = event => {
      try { this.message(event.data); }
      catch (error) { this.port.postMessage({ kind: 'error', message: String(error.message || error) }); }
    };
    if (options.processorOptions.initialLoad) this.message(options.processorOptions.initialLoad);
  }
  ramp(target, seconds = 0.03) {
    this.target = target;
    this.step = (target - this.gain) / Math.max(1, Math.round(sampleRate * seconds));
  }
  install(data) {
    const created = this.host.createSession(data.engine, sampleRate);
    if (this.session) this.host.x.studio_destroy(this.session.ctx);
    if (data.startSec > 0) this.host.x.studio_seek(created.ctx, data.startSec);
    this.session = {
      ...created, durationFrames: Math.round(data.durationSec * sampleRate),
      fadeIn: Math.round(data.fadeIn * sampleRate), fadeOut: Math.round(data.fadeOut * sampleRate),
      loops: data.loops || [], loopGain: data.loopGain || 0,
    };
    this.frame = Math.round((data.startSec || 0) * sampleRate);
    this.volume = data.volume / 100;
    this.id = data.id;
    this.paused = !!data.paused;
    this.ended = false;
    this.gain = 0;
    this.target = 0;
    // A resumed session eases in; a new one relies on its 30 s fade.
    if (!this.paused) this.ramp(this.volume, data.startSec > 0 ? 1 : 0.03);
  }
  message(data) {
    const s = this.session;
    if (data.kind === 'load') {
      // An ended session no longer renders, so there is nothing to ramp down.
      if (s && this.gain > 0 && !this.ended) { this.next = data; this.ramp(0); }
      else this.install(data);
    } else if (data.kind === 'loops' && s) { s.loops = data.loops; s.loopGain = data.loopGain; }
    else if (data.kind === 'pause') { this.paused = true; this.ramp(0); }
    else if (data.kind === 'resume' && s && !this.ended) { this.paused = false; this.ramp(this.volume); }
    else if (data.kind === 'volume') { this.volume = data.volume / 100; if (!this.paused) this.ramp(this.volume); }
    else if (data.kind === 'sleep') this.sleepLeft = data.seconds > 0 ? Math.round(data.seconds * sampleRate) : -1;
    else if (data.kind === 'stop') { this.paused = true; this.next = null; this.ramp(0, data.fadeSec || 0.03); }
    else if (data.kind === 'tick' && s) {
      this.port.postMessage({
        kind: 'state', id: this.id, time: this.frame / sampleRate, paused: this.paused, ended: this.ended,
        silent: this.gain === 0 && this.target === 0,
        sleep: this.sleepLeft < 0 ? null : this.sleepLeft / sampleRate,
        tones: this.host.readouts(s.ctx),
      });
    }
  }
  process(_inputs, outputs) {
    const left = outputs[0][0];
    const right = outputs[0][1];
    if (this.next && this.gain === 0) { const next = this.next; this.next = null; this.install(next); }
    const s = this.session;
    // Silent while paused or stopped: the session clock holds its position.
    if (!s || this.ended || (this.gain === 0 && this.target === 0)) return true;
    if (!this.host.x.studio_render(s.ctx)) return false;
    const tones = s.buffer;
    const loops = s.loops;
    for (let i = 0; i < 128; i++) {
      if (this.gain !== this.target) {
        this.gain += this.step;
        if (this.step === 0 || (this.step > 0 ? this.gain >= this.target : this.gain <= this.target)) this.gain = this.target;
      }
      let l = tones[i * 2], r = tones[i * 2 + 1];
      for (let k = 0; k < loops.length; k++) {
        const loop = loops[k];
        const at = this.frame % loop.left.length;
        l += loop.left[at] * s.loopGain;
        r += loop.right[at] * s.loopGain;
      }
      let envelope = 1;
      if (this.frame < s.fadeIn) envelope = this.frame / s.fadeIn;
      const remaining = s.durationFrames - this.frame;
      if (remaining < s.fadeOut) envelope *= Math.max(0, remaining) / s.fadeOut;
      if (this.sleepLeft >= 0) {
        const fade = 30 * sampleRate;
        if (this.sleepLeft < fade) envelope *= this.sleepLeft / fade;
        if (this.sleepLeft > 0) this.sleepLeft--;
      }
      const g = this.gain * envelope;
      left[i] = Math.max(-1, Math.min(1, l * g));
      right[i] = Math.max(-1, Math.min(1, r * g));
      this.frame++;
    }
    if (this.frame >= s.durationFrames || this.sleepLeft === 0) {
      this.ended = true;
      this.paused = true;
      this.sleepLeft = -1;
    }
    return true;
  }
}
registerProcessor('sbagenx-player', PlayerProcessor);
