import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp,rm,symlink,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { TraceStore } from '../src/history/TraceStore.js';
import { WorkflowEngine } from '../src/workflows/WorkflowEngine.js';
import { toPlaywright } from '../src/workflows/playwright.js';
import { saveReleaseProcedure } from '../src/demo/index.js';
import { startFixtures } from '../fixtures/server.js';

const exportSteps=(actions:unknown[],extra:Record<string,unknown>={})=>{
  const store=new TraceStore(':memory:'),engine=new WorkflowEngine(store);
  try{return toPlaywright(engine.export(engine.create({name:'Test\n*/ process.exit()',startUrl:'https://example.test/',plan:{goal:'Test',steps:['Test'],actions:actions as never,completion:[{type:'text_exists',value:'Done'}],continue:false},...extra},'taught').id));}
  finally{store.close();}
};
/** Runs a script as a person at a terminal would, answering each approval. */
async function run(folder:string,args:string[],answer?:string){
  const terminal=answer?['--import','data:text/javascript,process.stdin.isTTY=true']:[];
  const child=spawn(process.execPath,[...terminal,'release.mjs',...args],{cwd:folder,stdio:['pipe','pipe','pipe']});let output='';
  child.stdout.on('data',chunk=>{output+=chunk;if(answer&&/\[y\/N\] $/.test(String(chunk)))child.stdin.write(answer+'\n');});child.stderr.on('data',chunk=>{output+=chunk;});
  const code=await new Promise<number|null>(done=>child.on('close',done));return{code,output};
}

test('an exported Playwright script publishes with new values only after a person approves',{timeout:120_000},async()=>{
  const fixture=await startFixtures(),folder=await mkdtemp(join(tmpdir(),'fcu-playwright-')),store=new TraceStore(':memory:'),engine=new WorkflowEngine(store);
  try{
    const script=toPlaywright(engine.export(saveReleaseProcedure(engine,fixture.url).id));
    assert(!/Snake Arena|\{\{/.test(script),'No parameter value or placeholder is left');
    await symlink(resolve('node_modules'),join(folder,'node_modules'),'junction');
    await writeFile(join(folder,'release.mjs'),script.replace('headless: false','headless: true'));
    await writeFile(join(folder,'app.aab'),'versionCode=21\nversionName=2.1\n');
    const args=['--app','Snake Arena','--bundle','app.aab','--version','2.1','--notes','Fixes'],submitted=()=>fixture.play.apps[0]!.releases.some(release=>release.versionCode===21&&release.status==='in_review');
    assert.match((await run(folder,[])).output,/Missing value: app/);
    const unattended=await run(folder,args);assert.equal(unattended.code,1);assert.match(unattended.output,/Run this script in a terminal to approve/);assert(!submitted());
    const refused=await run(folder,args,'n');assert.equal(refused.code,1);assert.match(refused.output,/Not approved/);assert(!submitted());
    const approved=await run(folder,args,'y');assert.equal(approved.code,0,approved.output);// The French name of the "Test and release" menu contains "publier", so the script asks there too.
    assert.deepEqual(approved.output.match(/(?<=Approve: click ).*?(?=\?)/g),['Test and release','Save and publish','Send changes for review']);assert(submitted());
  }finally{store.close();await fixture.close();await rm(folder,{recursive:true,force:true});}
});

test('exported scripts keep secrets out and cannot be broken by names or texts',async()=>{
  const script=exportSteps([
    {type:'fill',target:{label:'Password'},value:'hunter2-literal'},
    {type:'fill',target:{label:'Email'},value:'{{profile.email}}'},
    {type:'click',target:{role:'button',name:'`${process.exit()}` "{{params.app}}"\n'}},
    {type:'click',target:{css:'#go'}},
    {type:'click',target:{role:'link',name:'Details'}},
    {type:'extract',target:{css:'table'},format:'table',key:'rows'},
  ],{parameters:[{name:'app'},{name:'token',kind:'secret'}]});
  assert(!script.includes('hunter2-literal'));assert.match(script,/process\.env\.PASSWORD/);assert.match(script,/process\.env\.TOKEN/);assert(!/"token": \{ type/.test(script));
  assert.match(script,/params\["profile\.email"\]/);
  assert(script.includes('\\`\\${process.exit()}\\` "${params.app}"'));
  assert.match(script,/^\/\/ Test \*\/ process\.exit\(\)$/m,'The name stays on its comment line');
  assert.equal(script.match(/await approve\(/g)?.length,1,'Only the control without a readable name asks');
  const folder=await mkdtemp(join(tmpdir(),'fcu-playwright-')),file=join(folder,'check.mjs');
  try{await writeFile(file,script);const child=spawn(process.execPath,['--check',file]);assert.equal(await new Promise(done=>child.on('close',done)),0,'The script parses');}
  finally{await rm(folder,{recursive:true,force:true});}
});
