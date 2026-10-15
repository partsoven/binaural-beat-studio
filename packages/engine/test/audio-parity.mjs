// SPDX-License-Identifier: GPL-2.0-only
// Node WASM/worklet parity. Browser OfflineAudioContext is checked separately.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {render,processor} from './harness.mjs';
import {spectrum,peak,amplitude,bandPowers} from './spectrum.mjs';
fs.mkdirSync('generated-artifacts/references',{recursive:true});
const results=[];
function native(text,rate,name) {
  const file=`generated-artifacts/references/${name}-${rate}.wav`;
  execFileSync('generated-artifacts/sbagenx',['-Q','-r',String(rate),'-Wo',file,'-L','0:01','-i',...text.split(/\s+/)],{stdio:'pipe'});
  const b=fs.readFileSync(file);
  assert.equal(b.toString('ascii',0,4),'RIFF');
  let offset=12, data=0,length=0;
  while(offset+8<b.length) {
    const size=b.readUInt32LE(offset+4);
    if(b.toString('ascii',offset,offset+4)==='data'){data=offset+8;length=size;break;}
    offset+=8+size+(size%2);
  }
  assert(data);
  const n=Math.min(length/4,rate*60),out=[new Float32Array(n),new Float32Array(n)];
  for(let i=0;i<n;i++){out[0][i]=b.readInt16LE(data+i*4)/32768;out[1][i]=b.readInt16LE(data+i*4+2)/32768;}
  return out;
}
function record(name,fn) {
  try {const detail=fn();results.push({name,pass:true,detail});console.log('PASS',name,detail);}
  catch(error){results.push({name,pass:false,error:error.message});console.error('FAIL',name,error.message);}
}
for(const rate of [48000,44100]) {
  record(`60 s binaural frequency and ear parity at ${rate} Hz`,()=>{
    const wasm=render('200+10/20',rate),cli=native('200+10/20',rate,'binaural');
    const measured=[];
    for(let ear=0;ear<2;ear++) {
      const expected=ear===0?205:195;
      const a=peak(spectrum(wasm[ear],rate,8),expected),b=peak(spectrum(cli[ear],rate,8),expected);
      assert(Math.abs(a-expected)<=.01,`WASM ${a}`);
      assert(Math.abs(b-expected)<=.01,`CLI ${b}`);
      measured.push({ear,wasmHz:a,nativeHz:b});
    }
    return measured;
  });
}
for(const [name,text,frequencies] of [
  ['mixed','pink/40 100+1.5/20 200-4/36 400+8/2',[[100.75,198,404],[99.25,202,396]]],
  ['monaural','200M10/20',[[195,205],[195,205]]],
  ['isochronic','300@10/20',[[300],[300]]],
]) record(`60 s ${name} native parity`,()=>{
  const rate=48000,wasm=render(text,rate),cli=native(text,rate,name),detail=[];
  for(let ear=0;ear<2;ear++) {
    const a=spectrum(wasm[ear],rate,8),b=spectrum(cli[ear],rate,8);
    for(const f of frequencies[ear]) {
      const af=peak(a,f),bf=peak(b,f);
      assert(Math.abs(af-bf)<=.01,`${f} Hz frequency mismatch: ${af} vs ${bf}`);
      const nativeAmplitude=amplitude(cli[ear],rate,f);
      const db=20*Math.log10(amplitude(wasm[ear],rate,f)/nativeAmplitude);
      detail.push({ear,f,db,wasmHz:af,nativeHz:bf,nativeAmplitude});
      assert(Math.abs(db)<=.1,`${f} Hz ear ${ear}: ${db} dB`);
    }
    if(name==='mixed') {
      const wa=bandPowers(spectrum(wasm[ear],rate)),na=bandPowers(spectrum(cli[ear],rate));
      let maxDb=0;
      for(let i=0;i<wa.length;i++) {
        const db=10*Math.log10(wa[i].power/na[i].power);
        maxDb=Math.max(maxDb,Math.abs(db));
        assert(Math.abs(db)<=1,`noise ${wa[i].center} Hz ear ${ear}: ${db} dB`);
      }
      detail.push({ear,thirdOctaveMaxDb:maxDb,nativeBands:na});
    }
  }
  if(name==='isochronic') {
    // Squared carrier averaged in 1ms bins, one complete 100ms pulse cycle.
    const arrays=[wasm[0],cli[0]].map(signal=>{
      const env=[];
      for(let k=0;k<100;k++) {
        let sum=0;for(let j=0;j<48;j++)sum+=signal[48000+k*48+j]**2;
        env.push(Math.sqrt(sum/48));
      }
      return env;
    });
    const means=arrays.map(a=>a.reduce((s,v)=>s+v,0)/a.length);
    let xy=0,xx=0,yy=0;
    for(let i=0;i<100;i++){const x=arrays[0][i]-means[0],y=arrays[1][i]-means[1];xy+=x*y;xx+=x*x;yy+=y*y;}
    const correlation=xy/Math.sqrt(xx*yy);
    assert(correlation>=.99,`envelope correlation ${correlation}`);
    detail.push({envelopeCorrelation:correlation,nativeEnvelope:arrays[1]});
  }
  return detail;
});
record('same worklet: 60 s dragging plus add/remove/waveform/start/stop click bound',()=>{
  const {p,block}=processor();
  const send=text=>p.message({kind:'design',text,normalize:true,volume:30});
  send('200+10/20');
  let baseline=0,transition=0,lastL=0,lastR=0;
  const measure=(blocks,transient)=>{
    for(let b=0;b<blocks;b++) {
      const [l,r]=block();
      for(let i=0;i<128;i++){
        const jump=Math.max(Math.abs(l[i]-lastL),Math.abs(r[i]-lastR));
        if(transient)transition=Math.max(transition,jump);else baseline=Math.max(baseline,jump);
        lastL=l[i];lastR=r[i];
      }
      if(b%10===0)p.message({kind:'tick',read:false});
    }
  };
  measure(400,false);
  for(let n=0;n<1200;n++){
    p.message({kind:'live',carrier:200+50*Math.sin(n/20),beat:10+5*Math.sin(n/30),amplitude:20,glide:300,volume:30});
    measure(19,true);
  }
  for(const text of ['200+10/20 300+4/20','200+10/20','square:200+10/20']){
    send(text);measure(40,true);measure(100,false);
  }
  p.message({kind:'stop'});measure(40,true);
  assert(transition<=baseline*1.5,`${transition} > 1.5 × ${baseline}`);
  return {maxTransitionStep:transition,largestSteadyStep:baseline,ratio:transition/baseline};
});
fs.writeFileSync('generated-artifacts/audio-results.json',JSON.stringify(results,null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
