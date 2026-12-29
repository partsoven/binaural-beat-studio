// SPDX-License-Identifier: GPL-2.0-only
import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({viewport:{width:375,height:812},hasTouch:true});

// Records what reaches the speakers, so "sound within 1 s" is measured, not assumed.
const probe=()=>{
  const connect=AudioNode.prototype.connect as any;
  (AudioNode.prototype as any).connect=function(target:any,...rest:any[]){
    if(target instanceof AudioDestinationNode){
      const analyser=(this.context as AudioContext).createAnalyser();analyser.fftSize=2048;
      connect.call(this,analyser);(window as any).analyser=analyser;
    }
    return connect.call(this,target,...rest);
  };
};
const peak=(page:Page)=>page.evaluate(()=>{
  const a=(window as any).analyser as AnalyserNode|undefined;if(!a)return 0;
  const data=new Float32Array(a.fftSize);a.getFloatTimeDomainData(data);
  return Math.max(...data.map(Math.abs));
});
const acknowledged=(page:Page)=>page.addInitScript(()=>localStorage.setItem('bbs.ack.v1','1'));
const serious=async(page:Page)=>(await new AxeBuilder({page}).analyze()).violations.filter(v=>v.impact==='serious'||v.impact==='critical');

test('cold start: one acknowledgement, one tap, sound within 1 s',async({page})=>{
  await page.addInitScript(probe);
  await page.goto('/');
  await page.getByTestId('button-preset-calm').tap();
  await expect(page.getByTestId('dialog-safety')).toBeVisible();
  expect(await peak(page)).toBe(0);
  await page.getByTestId('checkbox-safety').check();
  const started=Date.now();
  await page.getByTestId('button-safety-accept').tap();
  await expect.poll(()=>peak(page),{intervals:[25],timeout:1000}).toBeGreaterThan(0);
  expect(Date.now()-started).toBeLessThan(1000);
  await expect(page.getByTestId('mini-player')).toContainText('Calm');
  // Every later preset is a single tap, engine and sounds not yet in memory included.
  await page.reload();
  await page.getByTestId('button-preset-unwind').tap();
  await expect.poll(()=>peak(page),{intervals:[25],timeout:1000}).toBeGreaterThan(0);
});

test('cards: 17 presets, labels, size, chips, workout reminder, axe',async({page})=>{
  await page.goto('/');
  const cards=page.getByTestId('grid-presets').locator('li');
  await expect(cards).toHaveCount(17);
  for(const button of await page.locator('[data-testid^="button-preset-"]').all()){
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await button.getAttribute('aria-label')).toMatch(/^.+, (Meditate|Focus|Workout|Relax|Sleep|Recharge|Schumann), \d+ minutes, (needs headphones|no headphones needed)$/);
  }
  await expect(page.getByTestId('button-preset-calm')).toHaveAccessibleName('Calm, Meditate, 20 minutes, needs headphones');
  const [a,b]=[(await cards.nth(0).boundingBox())!,(await cards.nth(1).boundingBox())!];
  expect(a.y).toBe(b.y);
  await page.getByTestId('chip-workout').tap();
  await expect(cards).toHaveCount(4);
  await expect(page.getByText('Keep the volume low enough to hear traffic outdoors.')).toHaveCount(4);
  await page.getByTestId('chip-all').tap();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await page.getByTestId('link-source').click({trial:true});
});

test('options sheet, per-preset settings, favourites, Continue and long press',async({page})=>{
  await acknowledged(page);
  await page.goto('/');
  const card=page.getByTestId('button-preset-calm');
  const box=(await card.boundingBox())!;
  await page.mouse.move(box.x+20,box.y+40);await page.mouse.down();
  await expect(page.getByTestId('sheet-preset')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId('mini-player')).toHaveCount(0);
  await page.getByTestId('button-length-45').tap();
  await page.getByTestId('button-background-brown').tap();
  await page.getByLabel('Preset volume').fill('35');
  await page.getByTestId('button-favourite').tap();
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await expect(card).toHaveAccessibleName(/45 minutes/);
  await expect(page.getByTestId('button-fav-calm')).toBeVisible();
  await page.getByTestId('button-options-calm').tap();
  await expect(page.getByTestId('button-background-brown')).toHaveAttribute('aria-pressed','true');
  await expect(page.getByLabel('Preset volume')).toHaveValue('35');
  await page.getByTestId('button-sheet-play').tap();
  await expect(page.getByTestId('text-mini-status')).toContainText('0:03',{timeout:8000});
  await page.getByTestId('button-mini-toggle').tap();
  await page.reload();
  await expect(page.getByTestId('card-continue')).toContainText('Calm');
  await expect(page.getByTestId('card-continue')).toContainText('45:5');
  await page.getByTestId('card-continue').tap();
  await expect(page.getByTestId('text-mini-status')).toContainText(/0:0[4-9]/);
  // Another session replaces Continue.
  await page.getByTestId('button-preset-cardio').tap();
  await page.getByTestId('button-mini-close').tap();
  await expect(page.getByTestId('card-continue')).toContainText('Cardio');
});

test('Player: live state, pause, sleep timer, wake toggle, navigation keeps playing, axe',async({page})=>{
  await acknowledged(page);
  await page.goto('/');
  await page.getByTestId('button-preset-calm-focus').tap();
  await page.getByTestId('link-player').tap();
  await expect(page.getByTestId('text-beat')).toContainText('10.00');
  await expect(page.getByTestId('text-band')).toHaveText('alpha');
  await expect(page.getByTestId('text-period')).toHaveText('Fade in');
  await expect(page.getByTestId('text-remaining')).toContainText(/30:5/);
  await page.getByTestId('select-sleep').selectOption('5');
  await expect(page.getByTestId('text-sleep')).toContainText(/4:5|5:00/);
  await expect(page.getByTestId('button-wake')).toHaveAttribute('aria-checked','false');
  await page.getByTestId('button-wake').tap();
  await expect(page.getByTestId('button-wake')).toHaveAttribute('aria-checked','true');
  expect(await serious(page)).toEqual([]);
  await page.getByTestId('button-player-toggle').tap();
  await expect(page.getByTestId('button-player-toggle')).toHaveText('Play');
  await page.waitForTimeout(400);
  const at=await page.getByTestId('text-elapsed').textContent();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('text-elapsed')).toHaveText(at!);
  await page.getByTestId('button-player-toggle').tap();
  await page.getByTestId('link-nav-credits').tap();
  await expect(page.getByTestId('section-sound-credits')).toContainText('Jim Peters');
  await expect(page.getByTestId('section-sound-credits')).toContainText('CC BY-SA');
  await expect(page.getByTestId('mini-player')).toBeVisible();
  await page.getByTestId('link-player').tap();
  await page.getByTestId('button-fade-stop').tap();
  await expect(page.getByTestId('mini-player')).toHaveCount(0);
});

test('Speaker mode, Tweak in Beat Lab, pinned designs and share links',async({page})=>{
  await acknowledged(page);
  await page.goto('/');
  await page.getByTestId('button-listen-speaker').tap();
  await expect(page.getByTestId('button-preset-calm')).toHaveAccessibleName(/no headphones needed/);
  await page.getByTestId('button-options-calm').tap();
  await page.getByTestId('button-background-pink').tap();
  await page.getByTestId('button-tweak').tap();
  await expect(page).toHaveURL(/\/lab#d=/);
  await expect(page.getByTestId('input-tonespec')).toHaveValue('pink/50 sine:200M6/9');
  // A binaural layer stays binaural in the design but plays as monaural.
  await page.getByTestId('input-tonespec').fill('200+6/8');
  await expect(page.getByTestId('select-type-1')).toHaveValue('binaural');
  await page.getByTestId('button-play').tap();
  await expect(page.getByTestId('readout-1')).toContainText('live');
  await expect(page.getByTestId('readout-1')).toContainText('L 200.00');
  await page.getByTestId('button-listen-headphones').tap();
  await expect(page.getByTestId('readout-1')).toContainText('L 203.00');
  await page.getByTestId('input-save-name').fill('Evening');
  await page.getByTestId('button-save').tap();
  await page.getByRole('button',{name:'Pin Evening to Quick Start'}).tap();
  await page.getByTestId('link-nav-quick-start').tap();
  await page.getByTestId('chip-my-presets').tap();
  const mine=page.getByTestId('grid-presets').locator('button').first();
  await expect(mine).toHaveAccessibleName('Evening, My presets, 20 minutes, needs headphones');
  await mine.tap();
  await expect(page.getByTestId('text-mini-status')).toContainText('theta 6.0 Hz');

  await page.goto('/?p=deep-work&len=10&bg=rain');
  await expect(page.getByTestId('button-length-10')).toHaveAttribute('aria-pressed','true');
  await expect(page.getByTestId('button-background-rain')).toHaveAttribute('aria-pressed','true');
  await expect(page.getByTestId('mini-player')).toHaveCount(0);

  // Old Beat Lab links, both forms.
  await page.goto('/#d='+Buffer.from('200+4/20').toString('base64url'));
  await expect(page).toHaveURL(/\/lab#d=/);
  await expect(page.getByTestId('input-beat-1')).toHaveValue('4.00');
  await page.goto('/?t='+encodeURIComponent('300+8/20'));
  await expect(page).toHaveURL(/\/lab\?t=/);
  await expect(page.getByTestId('input-carrier-1')).toHaveValue('300.0');
});

test('API serves the versioned catalogue',async({request})=>{
  test.skip(!process.env.API_BASE_URL,'needs the API server');
  const body=await (await request.get(`${process.env.API_BASE_URL}/api/presets`)).json();
  expect(body.version).toBe(1);expect(body.presets).toHaveLength(17);
});
