// SPDX-License-Identifier: GPL-2.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { host, module, processor } from './harness.mjs';
import { checkLicense, bundledPackage } from '../../../scripts/client-license.mjs';

test('engine has API 37, stable version, no imports or filesystem',()=>{
  const h=host();
  assert.equal(h.x.sbx_api_version(),37);
  assert.equal(h.string(h.x.sbx_version()),'3.8.1');
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  assert(!WebAssembly.Module.exports(module).some(e=>/writer|file|lame|sndfile/i.test(e.name)));
});

test('64 tone fixtures have stable library text/layer/text round trips',()=>{
  const h=host(), fixtures=[];
  for(const prefix of ['sine:','square:','triangle:','sawtooth:'])
    for(const spec of ['200+10/20','201.1-4.25/33.3','200M10/20','300@10/20','200/20',
      '40+0.25/0.1','1600+40/99.9','440+0/0','123.4+6.78/22.2','100-1.5/9.9',
      'white/20','pink/40','brown/20','250M6/25','400@4/36','500+30/10'])
      fixtures.push(prefix+spec);
  for(const text of fixtures) {
    const first=h.parse(text), formatted=h.format(first), second=h.parse(formatted);
    assert.deepEqual(second,first,text);
    assert.equal(h.format(second),formatted,text);
  }
});

test('invalid input cannot replace a valid context; 17 layers refused; warnings remain playable',()=>{
  const h=host(), c=h.create('200+10/20',48000,true);
  assert.throws(()=>h.parse('invalid!!!'));
  assert.throws(()=>h.parse(Array(17).fill('200+10/20').join(' ')),/16/);
  assert.equal(h.parse('40+0.2/20 1600+40/20').length,2);
  assert(h.x.studio_render(c.ctx));
  assert.equal(h.readouts(c.ctx)[0].beat,10);
  h.x.studio_destroy(c.ctx);
});

test('500 ms glide is monotonic and reaches target by one extra block',()=>{
  const h=host(), c=h.create('200+10/20',48000,true);
  h.x.studio_ramp_live_control(c.ctx,1,4,500);
  let last=10;
  for(let i=0;i<Math.ceil(24000/128);i++) {
    h.x.studio_render(c.ctx);
    const beat=h.readouts(c.ctx)[0].beat;
    assert(beat<=last && beat>=4); last=beat;
  }
  assert.equal(last,4);
  h.x.studio_destroy(c.ctx);
});

test('worklet start/stop, rebuild and resume after an interrupted crossfade',()=>{
  const {p,block,outputs}=processor();
  p.message({kind:'design',text:'200+10/20',normalize:true,volume:30});
  for(let i=0;i<30;i++) block();
  assert(outputs[0][0].some(v=>v!==0));
  p.message({kind:'design',text:'300@10/20',normalize:true,volume:30});
  p.message({kind:'stop'});
  for(let i=0;i<30;i++) block();
  assert.equal(p.gain,0);
  p.message({kind:'design',text:'200M10/20',normalize:true,volume:30});
  for(let i=0;i<40;i++) block();
  assert(outputs[0][0].some(v=>v!==0));
});

test('process has no JS allocations and fixed memory/allocation count for 10 minutes of 16 layers',()=>{
  const source=fs.readFileSync('packages/engine/src/processor.js','utf8').split('  process(')[1];
  assert(!/\bnew\b|\.map\(|\.slice\(|\.subarray\(|postMessage\(|\.\.\./.test(source));
  const {p,block}=processor();
  p.message({kind:'design',text:Array(16).fill('200+10/5').join(' '),normalize:true,volume:30});
  const bytes=p.host.x.memory.buffer.byteLength;
  const count=p.host.x.studio_allocation_count();
  const blocks=Math.ceil(600*48000/128);
  for(let i=0;i<blocks;i++) block();
  assert.equal(p.host.x.memory.buffer.byteLength,bytes);
  assert.equal(p.host.x.studio_allocation_count(),count);
});

test('real bundle audit rejects Apache-2.0, GPL3-only, Unlicense and unknown; accepts allowlist',()=>{
  for(const license of ['Apache-2.0','GPL-3.0-only','Unlicense',undefined])
    assert.throws(()=>checkLicense({name:'fixture',version:'1',license}));
  for(const license of ['MIT','ISC','0BSD','BSD-3-Clause','Zlib','LGPL-2.1-only','GPL-2.0-only','MIT OR Apache-2.0'])
    assert(checkLicense({name:'fixture',version:'1',license}));
  const cva=fs.realpathSync('artifacts/binaural-studio/node_modules/class-variance-authority/dist/index.mjs');
  assert.throws(()=>checkLicense(bundledPackage(cva)),/Apache-2.0/);
});
