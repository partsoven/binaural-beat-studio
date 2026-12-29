// SPDX-License-Identifier: GPL-2.0-only
// Shared by the UI, AudioWorklet and offline/native parity harness.
export class WasmHost {
  constructor(module) {
    this.instance = new WebAssembly.Instance(module, {});
    this.x = this.instance.exports;
    this.x._initialize();
    this.bytes = new Uint8Array(this.x.memory.buffer);
    this.doubles = new Float64Array(this.x.memory.buffer);
    this.floats = new Float32Array(this.x.memory.buffer);
    if (this.x.sbx_api_version() !== 37) throw new Error("Unsupported sbagenxlib API: expected 37.");
  }
  string(ptr) {
    let end = ptr;
    while (this.bytes[end]) end++;
    let result = '';
    for (let i = ptr; i < end; i++) result += String.fromCharCode(this.bytes[i]);
    return result;
  }
  text(text) {
    if (text.length >= 8192) throw new Error("Tone specification is too long.");
    const ptr = this.x.studio_text();
    for (let i = 0; i < text.length; i++) {
      if (text.charCodeAt(i) > 127) throw new Error("Tone tokens must use ASCII characters.");
      this.bytes[ptr+i] = text.charCodeAt(i);
    }
    this.bytes[ptr + text.length] = 0;
  }
  parse(text) {
    this.text(text);
    const count = this.x.studio_parse();
    if (count < 0) throw new Error(this.string(this.x.studio_error()) || "Invalid tone specification.");
    const start = this.x.studio_fields() / 8;
    return Array.from({ length: count }, (_, i) => Array.from(this.doubles.subarray(start+i*5, start+i*5+5)));
  }
  format(rows) {
    if (rows.length > 16) throw new Error("A design can contain at most 16 layers.");
    const start = this.x.studio_fields() / 8;
    for (let i = 0; i < rows.length; i++) this.doubles.set(rows[i], start+i*5);
    const ptr = this.x.studio_format(rows.length);
    if (!ptr) throw new Error("Invalid layer values.");
    return this.string(ptr);
  }
  create(text, rate, normalize) {
    this.text(text);
    const ctx = this.x.studio_create(rate, normalize ? 1 : 0);
    if (!ctx) throw new Error(this.string(this.x.studio_error()) || "Unable to create the sound engine.");
    // Establish the view outside process(), never in the audio callback.
    const ptr = this.x.studio_output(ctx);
    return { ctx, buffer: new Float32Array(this.x.memory.buffer, ptr, 256) };
  }
  createSession(engine, rate) {
    if (engine.kind === 'design') return this.create(engine.text, rate, true);
    let ctx;
    if (engine.kind === 'sbg') {
      this.text(engine.text);
      ctx = this.x.studio_create_sbg(rate);
    } else {
      const p = engine.program, noise = engine.noise;
      const modes = { binaural: 1, monaural: 2 }, noises = { white: 4, pink: 5, brown: 6 };
      ctx = this.x.studio_create_program(rate, p.kind === 'slide' ? 1 : 0, modes[p.mode],
        p.carrier, p.carrierEnd, p.beat, p.beatTarget, p.dropSec, p.holdSec, p.wakeSec, p.slideSec,
        p.amp, noise ? noises[noise.type] : 0, noise ? noise.amp : 0);
    }
    if (!ctx) throw new Error(this.string(this.x.studio_error()) || "Unable to load the session.");
    const ptr = this.x.studio_output(ctx);
    return { ctx, buffer: new Float32Array(this.x.memory.buffer, ptr, 256) };
  }
  readouts(ctx) {
    const count = this.x.studio_readouts(ctx);
    const p = this.x.studio_readout_buffer() / 8;
    return Array.from({ length: count }, (_, i) => ({
      left: this.doubles[p+i*4], right: this.doubles[p+i*4+1],
      beat: this.doubles[p+i*4+2], amplitude: this.doubles[p+i*4+3],
    }));
  }
}
