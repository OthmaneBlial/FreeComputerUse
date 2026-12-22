import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join,resolve} from 'node:path';
import {chromium,type Locator} from 'playwright';
import {loadEnvironment,runtimeConfig} from '../src/config.js';
import {startServer} from '../src/server/index.js';
import {playConsole} from '../src/demo/playConsole.js';

// Records the launch film's dashboard footage at 2x: teach a release, replay it from a new request, then replay it after the site changed.
// The repair makes real model calls, so LLM_PROVIDER and its key must be set. The simulator is local and is not Google software.
const root=resolve('.fcu');await mkdir(root,{recursive:true});
const folder=await mkdtemp(join(root,'launch-film-')),frames=join(folder,'frames');
loadEnvironment();process.env.FCU_DATA_DIR=join(folder,'data');
if(!runtimeConfig().provider)throw new Error('The repair scene needs a configured model provider');
await mkdir(frames);await mkdir(join(folder,'build'));await mkdir(process.env.FCU_DATA_DIR,{mode:0o700});
for(const minor of [4,5,6,7])await writeFile(join(folder,`build/snake-1.${minor}.aab`),`PK simulator bundle\nversionCode=1${minor}\nversionName=1.${minor}\n`);
await writeFile(join(process.env.FCU_DATA_DIR,'profile.json'),JSON.stringify({profile:{},files:{snake:join(folder,'build/snake-1.4.aab')}}),{mode:0o600});
process.chdir(folder);
// The site itself is redesigned between two runs: new ids, a banner, and "Next" becomes "Review release".
let redesigned=false;const play=playConsole();
const site=createServer((req,res)=>{const url=new URL(req.url??'/','http://127.0.0.1');if(redesigned)url.searchParams.set('variant','2');void play.handle(req,res,url).then(handled=>{if(!handled){res.writeHead(404);res.end();}});});
await new Promise<void>(done=>site.listen(3000,'127.0.0.1',done));
const start='http://127.0.0.1:3000/play/console',dashboard=await startServer({port:0,quiet:true});
const browser=await chromium.launch({headless:true,channel:process.env.FCU_BROWSER_CHANNEL,args:['--force-device-scale-factor=2','--window-size=1600,987','--hide-scrollbars']});
// Screencast frames ignore an emulated scale factor, so the window itself runs at 2x.
const context=await browser.newContext({viewport:null});
await context.addInitScript(`addEventListener('DOMContentLoaded',()=>{
  const dot=document.createElement('div');dot.popover='manual';
  dot.style.cssText='margin:0;padding:0;border:0;background:none;inset:auto;position:fixed;left:0;top:0;width:34px;height:34px;pointer-events:none;overflow:visible;transform:translate(-80px,-80px)';
  dot.innerHTML='<svg width="34" height="34" viewBox="0 0 28 28"><path d="M5 3l16 9.5-7 1.6-3.6 6.6z" fill="#d6371a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  document.body.append(dot);dot.showPopover();let top=null;
  addEventListener('mousemove',event=>{const modal=document.querySelector('dialog:modal');if(modal!==top){top=modal;dot.hidePopover();dot.showPopover();}dot.style.transform='translate('+(event.clientX-5)+'px,'+(event.clientY-3)+'px)';},true);
});`);
const page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
const cdp=await context.newCDPSession(page),times:number[]=[],writes:Promise<void>[]=[],marks:Record<string,number>={};
cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{times.push(metadata.timestamp!);writes.push(writeFile(join(frames,`${String(times.length).padStart(5,'0')}.jpg`),Buffer.from(data,'base64')));void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});});
const pause=(ms:number)=>page.waitForTimeout(ms),mark=(name:string)=>{marks[name]=Date.now()/1000;console.log(name);};
const glide=async(x:number,y:number)=>{await page.mouse.move(x,y,{steps:22});await pause(180);};
async function press(locator:Locator){await locator.scrollIntoViewIfNeeded();const box=(await locator.boundingBox())!;await glide(box.x+box.width/2,box.y+box.height/2);await locator.click();}
/** Clicks a control of the taught site through the dashboard's live preview, as a person does. */
async function show(find:(page:import('playwright').Page)=>Locator,settle=1500){
  const site=dashboard.getAgent()!.browser.page,target=find(site);await site.waitForLoadState('load');await target.waitFor();const box=(await target.boundingBox())!,view=site.viewportSize()!;
  const image=(await page.locator('#preview').boundingBox())!,scale=Math.min(image.width/view.width,image.height/view.height);
  await glide(image.x+(image.width-view.width*scale)/2+(box.x+box.width/2)*scale,image.y+(image.height-view.height*scale)/2+(box.y+box.height/2)*scale);
  await page.mouse.down();await page.mouse.up();await pause(settle);
}
const typeInto=async(value:string)=>{await press(page.locator('#manual-value'));await page.locator('#manual-value').pressSequentially(value,{delay:26});await press(page.locator('#manual-type'));await pause(800);};
/** Approves only the simulator and its two publishing steps, and counts the approvals. */
async function finish(label:string,previous?:string){
  const approved:string[]=[],until=Date.now()+4*60_000,actions:number[]=[];let calls=0,repairs=0;
  while(Date.now()<until){
    const agent=dashboard.getAgent(),pending=agent?.control.pending;
    if(pending){
      const action=pending.action as {origin?:string}|string;
      if(!(typeof action==='object'?action.origin==='http://127.0.0.1:3000':/Save and publish|Send changes for review/.test(action)))throw new Error(`Unexpected approval: ${pending.reason}`);
      await page.locator('#approval').waitFor({state:'visible'});mark(`${label}-approval-${approved.length+1}`);await pause(1500);
      await press(page.locator('#approve'));approved.push(pending.reason);while(dashboard.getAgent()?.control.pending===pending)await pause(40);
    }
    const metrics=agent?.trace&&agent.trace.id!==previous?agent.trace.metrics as unknown as Record<string,number>:undefined;
    if(metrics){while(actions.length<metrics.browserActions!){actions.push(1);mark(`${label}-action-${actions.length}`);}if(metrics.llmCalls!>calls){calls=metrics.llmCalls!;mark(`${label}-model-${calls}`);}if(metrics.repairs!>repairs){repairs=metrics.repairs!;mark(`${label}-repaired`);}}
    if(agent?.trace&&agent.trace.id!==previous&&agent.trace.status!=='running'&&!agent.active)break;
    await pause(60);
  }
  const trace=dashboard.getAgent()!.trace!;mark(`${label}-done`);await pause(2600);
  if(trace.status!=='completed')throw new Error(`${label}: ${trace.status} ${trace.error??''}`);
  return{label,approvals:approved.length,durationMs:trace.durationMs,metrics:trace.metrics};
}
async function ask(label:string,request:string,notes:string){
  await press(page.locator('#goal'));await page.locator('#goal').fill('');mark(`${label}-ask`);
  await page.locator('#goal').pressSequentially(request,{delay:36});await pause(700);await press(page.locator('#run'));
  await page.locator('#run-dialog').waitFor({state:'visible'});mark(`${label}-found`);await pause(2300);
  await press(page.locator('#param-notes'));await page.locator('#param-notes').pressSequentially(notes,{delay:36});await pause(700);
  const previous=dashboard.getAgent()?.trace?.id;await press(page.getByRole('button',{name:'Run procedure',exact:true}));mark(`${label}-run`);return finish(label,previous);
}
const inReview=(code:number)=>play.apps[0]!.releases.some(release=>release.versionCode===code&&release.status==='in_review');
try{
  await page.goto(dashboard.url);await pause(600);
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:3200,maxHeight:1800,everyNthFrame:1});await pause(700);
  mark('teach');await press(page.locator('#start-url'));await page.locator('#start-url').pressSequentially(start,{delay:18});
  await press(page.locator('#teach-start'));
  while(!dashboard.getAgent()?.recorder.active){if(dashboard.getAgent()?.control.pending&&await page.locator('#approval').isVisible()){await pause(500);await press(page.locator('#approve'));await pause(500);}await pause(80);}
  await page.locator('#preview').waitFor({state:'visible'});await pause(1300);mark('teach-steps');
  await show(site=>site.getByRole('link',{name:'View app: Snake Arena'}));
  await show(site=>site.getByRole('button',{name:'Test and release'}));
  await show(site=>site.getByRole('link',{name:'Production'}));
  await show(site=>site.getByRole('button',{name:'Create new release'}));
  await page.locator('#manual-file').selectOption('{{files.snake}}');await show(site=>site.getByRole('button',{name:'Upload'}),2100);
  await page.locator('#manual-file').selectOption('');
  await show(site=>site.getByLabel('Release notes'),600);await typeInto('Bug fixes');
  await show(site=>site.getByRole('button',{name:'Next'}));
  await show(site=>site.getByRole('button',{name:'Save and publish'}));
  await show(site=>site.getByRole('button',{name:'Send changes for review'}),1700);
  if(!inReview(14))throw new Error('The taught release is not in review');
  mark('teach-save');await press(page.locator('#teach-save'));await page.locator('#save-dialog').waitFor({state:'visible'});await pause(1500);
  await page.locator('#save-name').pressSequentially('Publish a Play production release',{delay:20});await page.locator('#save-expect').fill('In review');
  const rows=page.locator('#param-rows .param-row'),kinds=await rows.evaluateAll(items=>items.map(item=>[(item.querySelector('input') as HTMLInputElement).value,(item.querySelector('select') as HTMLSelectElement).value,(item.querySelectorAll('input')[1] as HTMLInputElement).value]));
  console.log(JSON.stringify(kinds));
  for(let index=0;index<kinds.length;index++){const row=rows.nth(index),name=row.getByLabel('Parameter name'),file=kinds[index]![1]==='file';await name.fill(file?'bundle':'notes');await row.getByLabel('Words that introduce it in a request').fill(file?'aab, bundle':'notes');}
  // File parameters keep the name used in the recorded step.
  if(kinds.some(item=>item[1]==='file'&&item[0]&&item[0]!=='bundle'))for(let index=0;index<kinds.length;index++)if(kinds[index]![1]==='file')await rows.nth(index).getByLabel('Parameter name').fill(kinds[index]![0]!);
  await press(page.locator('#param-add'));const app=rows.last();await app.getByLabel('Parameter name').fill('app');await app.getByLabel('Value used while teaching').fill('Snake Arena');await app.getByLabel('Words that introduce it in a request').fill('app');
  await pause(1200);await press(page.locator('#save-submit'));await page.locator('#save-dialog').waitFor({state:'hidden'});mark('teach-saved');await pause(1800);
  await page.locator('#start-url').fill('');
  const runs=[await ask('replay','Release the app "Snake Arena" with ./build/snake-1.5.aab','New levels')];
  if(!inReview(15)||runs[0]!.metrics.llmCalls!==0)throw new Error('The replay must finish in review without the model');
  redesigned=true;runs.push(await ask('repair','Release the app "Snake Arena" with ./build/snake-1.6.aab','Faster start'));
  if(!inReview(16)||!Number(runs[1]!.metrics.llmCalls))throw new Error('The repair scene must use the model and finish in review');
  mark('versions');await press(page.locator('#workflows-open'));await pause(1300);await press(page.getByRole('button',{name:'View / edit'}).first());await pause(900);
  await page.locator('#procedure-versions').scrollIntoViewIfNeeded();mark('versions-list');await pause(2600);await page.keyboard.press('Escape');await page.keyboard.press('Escape');await pause(500);
  runs.push(await ask('again','Release the app "Snake Arena" with ./build/snake-1.7.aab','Fixes'));
  if(!inReview(17)||runs[2]!.metrics.llmCalls!==0)throw new Error('The repaired procedure must replay without the model');
  await cdp.send('Page.stopScreencast');await Promise.all(writes);
  if(errors.length)throw new Error(`Dashboard errors: ${JSON.stringify(errors)}`);
  const evidence={recording:'one dashboard session, 22 December 2026 or later',simulator:'src/demo/playConsole.ts (local, not Google software)',runs};
  await writeFile(join(folder,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(runs,null,1));
}finally{
  await writeFile(join(folder,'times.json'),JSON.stringify({times,marks:Object.fromEntries(Object.entries(marks).map(([name,at])=>[name,at-(times[0]??0)]))}));
  console.log(folder,times.length,'frames');
  await page.screenshot({path:join(folder,'last.png')}).catch(()=>{});
  await context.close();await browser.close();await dashboard.close();await new Promise<void>(done=>{site.close(()=>done());site.closeAllConnections();});
}
