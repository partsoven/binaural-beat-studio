// SPDX-License-Identifier: GPL-2.0-only
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
// @ts-expect-error plain ESM build helper.
import {sourceCommit} from '../scripts/source-commit.mjs';
const ready=async(page:any)=>{await page.goto('/lab');await expect(page.getByTestId('button-play')).toBeEnabled();};
const acknowledge=async(page:any)=>{
  await page.getByTestId('button-play').click();
  await page.getByTestId('checkbox-safety').check();
  await page.getByTestId('button-safety-accept').click();
  await expect(page.getByTestId('button-play')).toHaveText('Stop');
};
test('safety gate, exact credit text, licenses, and deployed-commit source',async({page})=>{
  await ready(page);
  await page.getByTestId('button-play').click();
  await expect(page.getByTestId('dialog-safety')).toBeVisible();
  await expect(page.getByTestId('button-safety-accept')).toBeDisabled();
  await page.getByTestId('button-safety-cancel').click();
  await expect(page.getByTestId('button-play')).toHaveText('Play');
  await acknowledge(page);
  await page.reload();
  await expect(page.getByTestId('button-play')).toBeEnabled();
  await page.getByTestId('button-play').click();
  await expect(page.getByTestId('button-play')).toHaveText('Stop');
  await expect(page.getByTestId('dialog-safety')).not.toBeVisible();
  await page.goto('/credits');
  const credit='Sound engine: sbagenxlib from SBaGenX by Lech Madrzyk, based on SBaGen+ by Ruan Klein and SBaGen by Jim Peters. GPL v2.';
  for(const element of await page.getByTestId('text-credits').all())await expect(element).toHaveText(credit);
  const source=page.getByTestId('link-source-credits');
  await expect(source).toHaveAttribute('href',new RegExp(`/tree/${sourceCommit()}$`));
  for(const path of ['/legal/LICENSE','/legal/COPYING.txt','/legal/NOTICE.txt','/legal/licenses/']){
    const response=await page.request.get(path);expect(response.status()).toBe(200);
    expect(await response.text()).not.toContain('<div id="root">');
  }
});
test('text editing, invalid text preserves playback, limit and warnings',async({page})=>{
  await ready(page);await acknowledge(page);
  const text=page.getByTestId('input-tonespec');
  await text.fill('200+4/20');
  await expect(page.getByTestId('input-beat-1')).toHaveValue('4.00');
  await text.fill('not-a-tone');
  await expect(page.getByTestId('text-spec-status')).toContainText('Invalid');
  await expect(page.getByTestId('input-beat-1')).toHaveValue('4.00');
  await expect(page.getByTestId('button-play')).toHaveText('Stop');
  await text.fill('40+0.2/20 1600+40/20');
  await expect(page.getByTestId('row-layer-2')).toBeVisible();
  await expect(page.getByTestId('row-layer-1')).toContainText('It will still play');
  await text.fill(Array(16).fill('200+10/5').join(' '));
  await expect(page.getByTestId('text-layer-count')).toHaveText('16/16');
  await expect(page.getByTestId('button-add-layer')).toBeDisabled();
  await text.fill(Array(17).fill('200+10/5').join(' '));
  await expect(page.getByTestId('text-spec-status')).toContainText('16');
  await expect(page.getByTestId('text-layer-count')).toHaveText('16/16');
});
test('share in a second browser context and saves after reload',async({page,browser})=>{
  await ready(page);
  await page.getByTestId('input-tonespec').fill('200M10/20 pink/40');
  await expect(page.getByTestId('row-layer-2')).toBeVisible();
  await page.getByTestId('input-save-name').fill('Acceptance design');
  await page.getByTestId('button-save').click();
  await page.reload();
  await expect(page.getByRole('button',{name:'Load Acceptance design',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Load Acceptance design',exact:true}).click();
  await expect(page.getByTestId('row-layer-2')).toBeVisible();
  await page.getByTestId('button-share').click();
  const url=await page.getByTestId('input-share-link').inputValue();
  const second=await browser.newContext();
  const tab=await second.newPage();await tab.goto(url);
  await expect(tab.getByTestId('row-layer-2')).toBeVisible();
  await expect(tab.getByTestId('button-play')).toHaveText('Play');
  await expect(tab.getByTestId('input-tonespec')).toHaveValue(await page.getByTestId('input-tonespec').inputValue());
  await second.close();
});
test('keyboard controls, undo/redo, phone layout and axe serious violations',async({page})=>{
  await page.setViewportSize({width:360,height:800});await ready(page);
  const carrier=page.getByTestId('input-carrier-1');
  await carrier.focus();await page.keyboard.press('ArrowUp');
  await expect(carrier).toHaveValue('200.1');
  await page.keyboard.press('Shift+ArrowUp');
  await expect(carrier).toHaveValue('201.1');
  // Below 768 px undo and redo live in the Mix settings sheet.
  await page.getByTestId('button-mix-settings').click();
  await page.getByTestId('button-undo').click();
  await expect(carrier).toHaveValue('200.0');
  await page.getByTestId('button-redo').click();
  await page.keyboard.press('Escape');
  await expect(carrier).toHaveValue('201.1');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  const audit=await new AxeBuilder({page}).analyze();
  expect(audit.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);
});
for(const rate of [48000,44100])test(`browser OfflineAudioContext 60 s ear accuracy ${rate}`,async({page})=>{
  await page.goto('/engine-harness.html');
  await page.waitForFunction(()=>(window as any).harnessReady);
  const result=await page.evaluate(async(rate)=>await (window as any).runOffline('200+10/20',rate,[[205],[195]]),rate);
  expect(Math.abs(result[0].tones[0].frequency-205)).toBeLessThanOrEqual(.01);
  expect(Math.abs(result[1].tones[0].frequency-195)).toBeLessThanOrEqual(.01);
});
test('browser OfflineAudioContext native parity for all reference fixtures',async({page})=>{
  const reference=JSON.parse(fs.readFileSync('generated-artifacts/audio-results.json','utf8'));
  await page.goto('/engine-harness.html');await page.waitForFunction(()=>(window as any).harnessReady);
  for(const [name,text,frequencies] of [
    ['mixed','pink/40 100+1.5/20 200-4/36 400+8/2',[[100.75,198,404],[99.25,202,396]]],
    ['monaural','200M10/20',[[195,205],[195,205]]],
    ['isochronic','300@10/20',[[300],[300]]],
  ] as const){
    const result=await page.evaluate(async(args:any)=>await (window as any).runOffline(args.text,48000,args.frequencies,args.name==='mixed'),{name,text,frequencies});
    const ref=reference.find((r:any)=>r.name===`60 s ${name} native parity`);expect(ref.pass).toBe(true);
    for(let ear=0;ear<2;ear++)for(let j=0;j<frequencies[ear].length;j++){
      const native=ref.detail.find((d:any)=>d.ear===ear&&d.f===frequencies[ear][j]);
      expect(Math.abs(result[ear].tones[j].frequency-native.nativeHz)).toBeLessThanOrEqual(.01);
      expect(Math.abs(20*Math.log10(result[ear].tones[j].amplitude/native.nativeAmplitude))).toBeLessThanOrEqual(.1);
    }
    if(name==='mixed')for(let ear=0;ear<2;ear++){
      const bands=ref.detail.find((d:any)=>d.ear===ear&&d.nativeBands).nativeBands;
      for(let i=0;i<bands.length;i++)expect(Math.abs(10*Math.log10(result[ear].bands[i].power/bands[i].power))).toBeLessThanOrEqual(1);
    }
    if(name==='isochronic'){
      const native=ref.detail.find((d:any)=>d.nativeEnvelope).nativeEnvelope;
      const a=result[0].envelope,b=native;
      const am=a.reduce((s:number,v:number)=>s+v,0)/100,bm=b.reduce((s:number,v:number)=>s+v,0)/100;
      let xy=0,xx=0,yy=0;for(let i=0;i<100;i++){const x=a[i]-am,y=b[i]-bm;xy+=x*y;xx+=x*x;yy+=y*y;}
      expect(xy/Math.sqrt(xx*yy)).toBeGreaterThanOrEqual(.99);
    }
  }
});
