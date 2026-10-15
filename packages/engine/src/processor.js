// SPDX-License-Identifier: GPL-2.0-only
import { WasmHost } from './runtime.js';
const clock = typeof performance !== 'undefined' ? () => performance.now() : Date.now;

class StudioProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.host = new WasmHost(options.processorOptions.module);
    this.active = null;
    this.old = null;
    this.retired = null;
    this.pending = null;
    this.fade = 0;
    this.fadeLength = Math.round(sampleRate * .05);
    this.gain = 0;
    this.targetGain = 0;
    this.gainStep = 0;
    this.gainFrames = 0;
    this.test = false;
    this.testFrame = 0;
    this.earGainL = 0;
    this.earGainR = 0;
    this.blocks = 0;
    this.maxMs = 0;
    this.histogram = new Uint32Array(400);
    this.port.onmessage = event => {
      try { this.message(event.data); }
      catch (error) { this.port.postMessage({kind:'error',message:String(error.message || error)}); }
    };
    // Offline harness can supply an initial design before rendering begins.
    if (options.processorOptions.initialDesign) this.rebuild(options.processorOptions.initialDesign);
  }
  volume(value) {
    this.targetGain = value / 100;
    this.gainFrames = Math.round(sampleRate * .03);
    this.gainStep = (this.targetGain-this.gain)/this.gainFrames;
  }
  collect() {
    if (this.retired) {
      this.host.x.studio_destroy(this.retired.ctx);
      this.retired = null;
    }
  }
  rebuild(data) {
    this.collect();
    if (this.old && !this.gainFrames && this.gain === 0) {
      this.host.x.studio_destroy(this.old.ctx);
      this.host.x.studio_destroy(this.active.ctx);
      this.old = null; this.active = null;
    }
    if (this.old) { this.pending = data; return; }
    const next = this.host.create(data.text, sampleRate, data.normalize);
    this.old = this.active;
    this.active = next;
    this.fade = 0;
    this.test = data.kind === 'test';
    this.testFrame = 0;
    if (this.test) { this.earGainL = 0; this.earGainR = 0; }
    this.volume(data.volume);
  }
  message(data) {
    this.collect();
    if (data.kind === 'design' || data.kind === 'test') this.rebuild(data);
    else if (data.kind === 'live' && this.active) {
      if (this.pending) {
        this.pending = {kind:'design',text:data.text,normalize:data.normalize,volume:data.volume};
        return;
      }
      this.host.x.studio_ramp_live_control(this.active.ctx,0,data.carrier,data.glide);
      this.host.x.studio_ramp_live_control(this.active.ctx,1,data.beat,data.glide);
      // A zero glide still ramps amplitude for click suppression.
      this.host.x.studio_ramp_live_control(this.active.ctx,2,data.amplitude,Math.max(30,data.glide));
      this.volume(data.volume);
    } else if (data.kind === 'stop') {
      this.pending = null;
      this.volume(0);
    } else if (data.kind === 'tick') {
      if (!this.old && this.pending) { const next = this.pending; this.pending = null; this.rebuild(next); }
      if (data.read && this.active) this.port.postMessage({
        kind:'readouts', tones:this.host.readouts(this.active.ctx),
        ear:this.test && this.targetGain > 0 ? (Math.floor(this.testFrame/sampleRate)%2===0?'left':'right') : null,
      });
      if (this.blocks >= Math.round(sampleRate/128)*60) {
        this.port.postMessage({kind:'telemetry',blocks:this.blocks,maxMs:this.maxMs,
          histogram:this.histogram,heapBytes:this.host.x.memory.buffer.byteLength,
          timer:typeof performance !== 'undefined' ? 'performance.now' : 'Date.now (coarse milliseconds)'});
        this.blocks = 0; this.maxMs = 0; this.histogram.fill(0);
      }
    }
  }
  process(_inputs, outputs) {
    const left = outputs[0][0];
    const right = outputs[0][1];
    if (!this.active || (!this.gainFrames && this.gain === 0)) return true;
    const start = clock();
    if (!this.host.x.studio_render(this.active.ctx)) return false;
    if (this.old && !this.host.x.studio_render(this.old.ctx)) return false;
    const a = this.active.buffer;
    const b = this.old ? this.old.buffer : null;
    for (let i = 0; i < 128; i++) {
      if (this.gainFrames > 0) {
        this.gain += this.gainStep;
        if (--this.gainFrames === 0) this.gain = this.targetGain;
      }
      let l = a[i*2], r = a[i*2+1];
      if (b) {
        const k = Math.min(1,++this.fade/this.fadeLength);
        l = b[i*2]*(1-k)+l*k;
        r = b[i*2+1]*(1-k)+r*k;
      }
      if (this.test) {
        const earLeft = Math.floor(this.testFrame++/sampleRate)%2===0;
        const step = 1/(sampleRate*.03);
        this.earGainL = Math.max(0,Math.min(1,this.earGainL+(earLeft?step:-step)));
        this.earGainR = Math.max(0,Math.min(1,this.earGainR+(earLeft?-step:step)));
        l *= this.earGainL; r *= this.earGainR;
      }
      left[i] = l*this.gain;
      right[i] = r*this.gain;
    }
    if (this.old && this.fade >= this.fadeLength) {
      this.retired = this.old; this.old = null;
    }
    const elapsed = clock()-start;
    this.maxMs = Math.max(this.maxMs,elapsed);
    this.histogram[Math.min(399,Math.floor(elapsed*100))]++;
    this.blocks++;
    return true;
  }
}
registerProcessor('sbagenx-studio', StudioProcessor);
