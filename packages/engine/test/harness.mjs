// SPDX-License-Identifier: GPL-2.0-only
import fs from 'node:fs';
import vm from 'node:vm';
import { WasmHost } from '../src/runtime.js';
export const module = await WebAssembly.compile(fs.readFileSync('generated-artifacts/engine.wasm'));
export function host() { return new WasmHost(module); }
export function processor(rate=48000) {
  let Processor;
  const messages = [];
  const scope = vm.createContext({
    WasmHost, sampleRate:rate, performance,
    AudioWorkletProcessor:class { constructor() { this.port={postMessage:m=>messages.push(m)}; } },
    registerProcessor:(_name, klass)=>{Processor=klass;},
  });
  const code = fs.readFileSync('packages/engine/src/processor.js','utf8').replace(/^import .*$/m,'');
  vm.runInContext(code,scope);
  const p = new Processor({processorOptions:{module}});
  const outputs = [[new Float32Array(128),new Float32Array(128)]];
  const inputs = [];
  return {p,messages,outputs,block() { p.process(inputs,outputs); return outputs[0]; }};
}
export function render(text,rate=48000,seconds=60) {
  const h=host(), c=h.create(text,rate,true);
  const n=Math.round(rate*seconds), out=[new Float32Array(n),new Float32Array(n)];
  for(let i=0;i<n;i+=128) {
    h.x.studio_render(c.ctx);
    for(let j=0;j<Math.min(128,n-i);j++) {out[0][i+j]=c.buffer[j*2];out[1][i+j]=c.buffer[j*2+1];}
  }
  h.x.studio_destroy(c.ctx);
  return out;
}
