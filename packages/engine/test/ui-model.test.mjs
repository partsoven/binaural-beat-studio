// SPDX-License-Identifier: GPL-2.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import ts from 'typescript';
function load(filename,globals={}) {
  const code=ts.transpileModule(fs.readFileSync(filename,'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const scope=vm.createContext({exports:{},TextEncoder,TextDecoder,Uint8Array,btoa,atob,...globals});
  vm.runInContext(code,scope);
  return scope.exports;
}
test('left, right and beat locks preserve the requested frequency including signed beats',()=>{
  const {applyLock,makeLayer,nominalEars}=load('artifacts/binaural-studio/src/lib/layers.ts');
  const layer=makeLayer('binaural');
  for(const lock of ['left','right']) {
    for(const patch of [{carrier:250},{carrier:40},{beat:4.01}]) {
      const next=applyLock(layer,patch,lock);
      assert(Math.abs(nominalEars(next)[lock]-nominalEars(layer)[lock])<1e-9);
    }
  }
  assert.equal(applyLock(layer,{carrier:250,beat:4},'beat').beat,10);
});
test('all warning boundaries are non-blocking model states',()=>{
  const {warnings,makeLayer}=load('artifacts/binaural-studio/src/lib/layers.ts');
  assert.equal(warnings({...makeLayer('binaural'),carrier:40,beat:.2}).length,2);
  assert.equal(warnings({...makeLayer('binaural'),carrier:1600,beat:40}).length,2);
});
test('save/read survives reloading model and share tokens roundtrip',()=>{
  const memory=new Map();
  const localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  const path='artifacts/binaural-studio/src/lib/storage.ts';
  const a=load(path,{localStorage});
  a.writeAck();assert.equal(load(path,{localStorage}).readAck(),true);
  assert(a.writeSaves([{id:'design',name:'Saved design',text:'sine:200M10/20 pink/40',savedAt:0}]));
  const b=load(path,{localStorage});
  assert.equal(b.readSaves()[0].text,'sine:200M10/20 pink/40');
  const text='sine:200M10/20 pink/40';
  assert.equal(b.fromB64(a.toB64(text)),text);
  const denied=load(path,{localStorage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}}});
  assert.equal(denied.readAck(),false);assert.equal(denied.readSaves().length,0);
  assert.equal(denied.writeSaves([]),false);assert.doesNotThrow(()=>denied.writeAck());
});
test('inventory documents every requested Phase 2 investigation',()=>{
  const text=fs.readFileSync('docs/engine-inventory.md','utf8').toLowerCase();
  for(const feature of ['tone-sets','time lines','blocks','fade codes','->','clock mode','NOW','waveNN',
    'bell','spin','mix','SBAGEN_LOOPER','-c','drop','slide','sigmoid'])assert(text.includes(feature.toLowerCase()),feature);
});
