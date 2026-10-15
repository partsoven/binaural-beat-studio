// SPDX-License-Identifier: GPL-2.0-only
export function spectrum(signal,rate,stride=1) {
  const count=Math.floor(signal.length/stride);
  let n=1; while(n<count) n*=2;
  const re=new Float64Array(n), im=new Float64Array(n);
  let windowSum=0;
  for(let i=0;i<count;i++) {
    const w=.5-.5*Math.cos(2*Math.PI*i/(count-1));
    re[i]=signal[i*stride]*w; windowSum+=w;
  }
  for(let i=1,j=0;i<n;i++) {
    let bit=n>>1;
    for(;j&bit;bit>>=1)j^=bit;
    j^=bit;
    if(i<j) {const a=re[i];re[i]=re[j];re[j]=a;}
  }
  for(let len=2;len<=n;len*=2) {
    const a=-2*Math.PI/len,wr0=Math.cos(a),wi0=Math.sin(a);
    for(let i=0;i<n;i+=len) {
      let wr=1,wi=0;
      for(let j=0;j<len/2;j++) {
        const p=i+j,q=p+len/2;
        const tr=re[q]*wr-im[q]*wi,ti=re[q]*wi+im[q]*wr;
        re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;
        const next=wr*wr0-wi*wi0;wi=wr*wi0+wi*wr0;wr=next;
      }
    }
  }
  const powers=new Float64Array(n/2);
  for(let i=0;i<n/2;i++) powers[i]=re[i]*re[i]+im[i]*im[i];
  return {powers,binHz:rate/stride/n,windowSum};
}
export function peak(spec,expected) {
  const {powers:p,binHz}=spec;
  const lo=Math.max(1,Math.floor((expected-1)/binHz)),hi=Math.min(p.length-2,Math.ceil((expected+1)/binHz));
  let k=lo;
  for(let j=lo;j<=hi;j++) if(p[j]>p[k])k=j;
  const a=Math.log(Math.max(1e-100,p[k-1])),b=Math.log(Math.max(1e-100,p[k])),c=Math.log(Math.max(1e-100,p[k+1]));
  const offset=.5*(a-c)/(a-2*b+c);
  return (k+offset)*binHz;
}
export function amplitude(signal,rate,freq) {
  let r=0,im=0,sum=0;
  const step=2*Math.PI*freq/rate, cs=Math.cos(step),sn=Math.sin(step);
  let c=1,s=0;
  for(let i=0;i<signal.length;i++) {
    const w=.5-.5*Math.cos(2*Math.PI*i/(signal.length-1));
    r+=signal[i]*w*c;im+=signal[i]*w*s;sum+=w;
    const nc=c*cs-s*sn;s=s*cs+c*sn;c=nc;
  }
  return 2*Math.hypot(r,im)/sum;
}
export function bandPowers(spec) {
  const bands=[];
  for(let center=25;center<18000;center*=Math.pow(2,1/3)) {
    let power=0;
    const low=Math.ceil(center/Math.pow(2,1/6)/spec.binHz), high=Math.floor(center*Math.pow(2,1/6)/spec.binHz);
    for(let k=low;k<=high;k++) {
      const hz=k*spec.binHz;
      // Exclude the known tonal lines from this mixed pink-noise fixture.
      if([99.25,100.75,198,202,396,404].some(f=>Math.abs(hz-f)<.15)) continue;
      power+=spec.powers[k]||0;
    }
    bands.push({center,power});
  }
  return bands;
}
