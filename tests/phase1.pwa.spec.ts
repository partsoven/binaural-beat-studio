// SPDX-License-Identifier: GPL-2.0-only
// Phone layout, installability and offline playback of the production build.
import {test,expect,chromium} from '@playwright/test';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dist=path.resolve('artifacts/binaural-studio/dist/public');
const TYPES:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm',
  '.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.json':'application/json'};
// Own server, so the test can really take the network away by stopping it.
async function serve(){
  const server=http.createServer((req,res)=>{
    let file=path.join(dist,new URL(req.url!,'http://x').pathname);
    if(!file.startsWith(dist)||!fs.existsSync(file)||fs.statSync(file).isDirectory())file=path.join(dist,'index.html');
    res.writeHead(200,{'content-type':TYPES[path.extname(file)]||'text/plain'});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const url=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
  const stop=()=>new Promise<void>(done=>{server.close(()=>done());server.closeAllConnections();});
  return {url,stop};
}

test('375x812: one-row transport, mix sheet, untruncated type labels, reachable Source link',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/lab');
  await expect(page.getByTestId('button-play')).toBeEnabled();
  for(const type of ['isochronic','white','monaural']){
    await page.getByTestId('select-add-type').selectOption(type);
    await page.getByTestId('button-add-layer').click();
  }
  const transport=page.getByTestId('panel-transport');
  expect((await transport.boundingBox())!.height).toBeLessThanOrEqual(64);
  for(const id of ['button-play','input-master','slider-master','meter-total-amp','button-mix-settings']){
    const box=(await page.getByTestId(id).boundingBox())!;
    expect(box.x+box.width).toBeLessThanOrEqual(375);
  }
  await expect(page.getByTestId('input-glide')).toHaveCount(0);
  // Every option label must fit inside its select at its real font.
  const clipped=await page.locator('select').evaluateAll(selects=>selects.flatMap(el=>{
    const select=el as HTMLSelectElement,style=getComputedStyle(select);
    const g=document.createElement('canvas').getContext('2d')!;g.font=style.font;
    const room=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-24;
    return [...select.options].filter(o=>g.measureText(o.text).width>room).map(o=>o.text);
  }));
  expect(clipped).toEqual([]);
  for(let n=1;n<=4;n++){
    const row=(await page.getByTestId(`row-layer-${n}`).boundingBox())!;
    const select=(await page.getByTestId(`select-type-${n}`).boundingBox())!;
    expect(select.width).toBeGreaterThan(row.width-40);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  // Sticky position stays below the header after scrolling.
  await page.mouse.wheel(0,700);
  await expect.poll(async()=>{
    const header=(await page.locator('header').boundingBox())!;
    return Math.round((await transport.boundingBox())!.y-(header.y+header.height));
  }).toBeGreaterThanOrEqual(0);
  await page.getByTestId('button-mix-settings').click();
  for(const id of ['input-glide','button-undo','button-redo','toggle-normalize'])await expect(page.getByTestId(id)).toBeVisible();
  await page.getByRole('button',{name:'Close mix settings'}).click();
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await page.getByTestId('link-source').click({trial:true});
});

test('installable, then loads and plays with the network off',async()=>{
  const server=await serve();
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bbs-pwa-'));
  // A persistent profile: Chrome never offers installation in incognito contexts.
  const context=await chromium.launchPersistentContext(profile,{
    executablePath:process.env.REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,
    viewport:{width:375,height:812},args:['--autoplay-policy=no-user-gesture-required'],
  });
  try{
    const page=await context.newPage();
    await page.goto(`${server.url}/lab`);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const cdp=await context.newCDPSession(page);
    expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
    const manifest=await cdp.send('Page.getAppManifest');
    expect(manifest.errors).toEqual([]);

    await server.stop();
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('button-play')).toBeEnabled();
    await page.getByTestId('input-tonespec').fill('200+4/20 pink/20');
    await expect(page.getByTestId('row-layer-2')).toBeVisible();
    await page.getByTestId('button-play').click();
    await page.getByTestId('checkbox-safety').check();
    await page.getByTestId('button-safety-accept').click();
    await expect(page.getByTestId('button-play')).toHaveText('Stop');
    // "live" readouts only arrive from the running worklet and WASM engine.
    await expect(page.getByTestId('readout-1')).toContainText('live');
    await expect(page.getByTestId('status-error')).toHaveCount(0);
    // Quick Start and its cached background sounds work offline too.
    await page.goto(server.url);
    await page.getByTestId('button-preset-power-nap').click();
    await expect(page.getByTestId('text-mini-status')).toContainText('Hz');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.goto(`${server.url}/credits`);
    await expect(page.getByTestId('link-source-credits')).toBeVisible();
  }finally{
    await context.close();
    if(fs.existsSync(profile))fs.rmSync(profile,{recursive:true,force:true});
    await server.stop();
  }
});
