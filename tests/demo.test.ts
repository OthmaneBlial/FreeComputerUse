import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { chromium } from 'playwright';
import { assertBrowser,startDemo } from '../src/demo/index.js';

test('the demo replays a release without a model once the person approves it, then cleans up',{timeout:90_000},async()=>{
  const cwd=process.cwd(),data=process.env.FCU_DATA_DIR,lines:string[]=[],demo=await startDemo({open:false,log:line=>lines.push(line)}),folder=process.cwd();
  const browser=await chromium.launch(process.env.FCU_BROWSER_CHANNEL?{channel:process.env.FCU_BROWSER_CHANNEL}:{});
  try{
    assert.notEqual(folder,cwd);assert.equal(demo.getAgent(),undefined,'Nothing runs before the dashboard opens');
    const page=await browser.newPage();await page.goto(demo.url);
    const approvals:string[]=[];
    for(let step=0;step<3;step++){
      await page.locator('#approval').waitFor({state:'visible',timeout:30_000});
      approvals.push(await page.locator('#approval-reason').innerText());
      if(step<2)assert.equal(demo.play.apps[0]!.releases.some(release=>release.status==='in_review'),false,'Nothing is submitted before the last approval');
      const pending=demo.getAgent()!.control.pending;
      await page.locator('#approve').click();
      while(demo.getAgent()!.control.pending===pending)await page.waitForTimeout(20);
      await page.locator('#approval').waitFor({state:'hidden'});
    }
    const trace=await demo.finished;
    assert.equal(trace.status,'completed',trace.error??'');assert.equal(trace.metrics.llmCalls,0);
    assert.match(approvals[0]!,/Allow browser access/);
    assert(demo.play.apps[0]!.releases.some(release=>release.versionName==='1.5'&&release.status==='in_review'));
    assert.match(lines.join('\n'),/0 model calls/);
  }finally{await browser.close();await demo.close();}
  assert.equal(process.cwd(),cwd);assert.equal(process.env.FCU_DATA_DIR,data);
  await assert.rejects(access(folder),'The demo folder is deleted');
});

test('the demo says what to install when the browser is missing',async()=>{
  const channel=process.env.FCU_BROWSER_CHANNEL;
  try{process.env.FCU_BROWSER_CHANNEL='chrome-canary';await assertBrowser().then(()=>{},error=>assert.match(error.message,/was not found/));}
  finally{if(channel===undefined)delete process.env.FCU_BROWSER_CHANNEL;else process.env.FCU_BROWSER_CHANNEL=channel;}
});
