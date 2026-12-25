import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {chmod,mkdtemp,readFile,rm,stat,symlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {TraceStore,type Trace} from '../src/history/TraceStore.js';
import {WorkflowEngine} from '../src/workflows/WorkflowEngine.js';

test('CLI version matches the package manifest',{timeout:10000},async()=>{
  const manifest=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')) as {version:string};
  const result=await new Promise<{code:number|null;stdout:string;stderr:string}>((resolve,reject)=>{
    const child=spawn(process.execPath,['--import','tsx','src/cli/index.ts','--version'],{cwd:process.cwd(),env:{...process.env,LLM_API_KEY:''},stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';child.stdout.setEncoding('utf8').on('data',chunk=>stdout+=chunk);child.stderr.setEncoding('utf8').on('data',chunk=>stderr+=chunk);
    child.once('error',reject);child.once('close',code=>resolve({code,stdout,stderr}));
  });
  assert.equal(result.code,0,result.stderr);assert.equal(result.stdout.trim(),manifest.version);
});

test('environment loading restricts local credentials and rejects symbolic links',{timeout:20000},async t=>{
  if(process.platform==='win32'){t.skip('POSIX .env file modes do not apply on Windows');return;}
  const directory=await mkdtemp(join(tmpdir(),'fcu-env-security-')),path=join(directory,'.env'),secret='fcu-env-file-test-key';
  const runLoader=()=>new Promise<{code:number|null;stdout:string;stderr:string}>((resolve,reject)=>{
    const entry=pathToFileURL(join(process.cwd(),'src/config.ts')).href;
    const code=`import {loadEnvironment} from ${JSON.stringify(entry)};loadEnvironment();console.log(process.env.LLM_API_KEY?'configured':'missing')`;
    const env={...process.env};delete env.LLM_API_KEY;
    const loader=join(process.cwd(),'node_modules/tsx/dist/loader.mjs');
    const child=spawn(process.execPath,['--import',loader,'--input-type=module','-e',code],{cwd:directory,env,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';child.stdout.setEncoding('utf8').on('data',chunk=>stdout+=chunk);child.stderr.setEncoding('utf8').on('data',chunk=>stderr+=chunk);
    child.once('error',reject);child.once('close',code=>resolve({code,stdout,stderr}));
  });
  try{
    await writeFile(path,`LLM_API_KEY=${secret}\n`);await chmod(path,0o644);
    const loaded=await runLoader();assert.equal(loaded.code,0,loaded.stderr);assert.equal(loaded.stdout.trim(),'configured');
    assert.equal((await stat(path)).mode&0o777,0o600);assert(!loaded.stdout.includes(secret));assert(!loaded.stderr.includes(secret));
    const shared=join(directory,'shared.env');await writeFile(shared,`LLM_API_KEY=${secret}\n`);await chmod(shared,0o644);
    await rm(path);await symlink(shared,path);
    const linked=await runLoader();assert.notEqual(linked.code,0);assert.match(linked.stderr,/regular file/);
    assert.equal((await stat(shared)).mode&0o777,0o644);assert(!linked.stdout.includes(secret));assert(!linked.stderr.includes(secret));
  }finally{await rm(directory,{recursive:true,force:true});}
});

test('history CLI redacts credential query and fragment values from saved traces',{timeout:15000},async()=>{
  const directory=await mkdtemp(join(tmpdir(),'fcu-history-redaction-')),store=new TraceStore(join(directory,'history.sqlite'));
  const secret='legacy-history-access-secret',fragmentToken='legacy-history-fragment-token',oauthCode='legacy-history-oauth-code',oauthState='legacy-history-oauth-state';
  const trace:Trace={version:1,id:'history-redaction',goal:'Inspect a saved route',url:`https://example.test/?access_token=${secret}&search=Paris&state=${oauthState}#access_token=${fragmentToken}&code=${oauthCode}&state=${oauthState}`,status:'completed',startedAt:1,durationMs:0,plans:[],actions:[],completion:[],calls:[],metrics:{}};
  store.save(trace);store.close();
  try{
    const child=spawn(process.execPath,['--import','tsx','src/cli/index.ts','history'],{cwd:process.cwd(),env:{...process.env,FCU_DATA_DIR:directory},stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';child.stdout.setEncoding('utf8').on('data',chunk=>stdout+=chunk);child.stderr.setEncoding('utf8').on('data',chunk=>stderr+=chunk);
    const code=await new Promise<number|null>((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
    assert.equal(code,0,stderr);for(const value of [secret,fragmentToken,oauthCode,oauthState])assert(!stdout.includes(value));
    const rows=JSON.parse(stdout) as {url:string}[];assert.equal(rows[0]?.url,'https://example.test/?access_token=REDACTED&search=Paris&state=REDACTED#access_token=REDACTED&code=REDACTED&state=REDACTED');
  }finally{await rm(directory,{recursive:true,force:true});}
});

test('doctor keeps network checks opt-in and reports safe API failures',{timeout:45000},async()=>{
  const directory=await mkdtemp(join(tmpdir(),'fcu-doctor-'));
  let fail=false;
  const requests:{path:string;authorization:string|undefined}[]=[];
  const server=createServer((req,res)=>{
    requests.push({path:req.url??'',authorization:req.headers.authorization});
    if(fail){res.writeHead(503,{'Content-Type':'application/json'});res.end('{"error":"synthetic private provider response"}');return;}
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({usage:{prompt_tokens:20,completion_tokens:4},choices:[{finish_reason:'stop',message:{content:'{"ok":true}'}}]}));
  });
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address() as {port:number};
  const runDoctor=(api=false,overrides:NodeJS.ProcessEnv={})=>new Promise<{code:number|null;stdout:string;stderr:string}>((resolve,reject)=>{
    const child=spawn(process.execPath,['--import','tsx','src/cli/index.ts','doctor',...(api?['--api']:[])],{
      cwd:process.cwd(),
      env:{...process.env,FCU_DATA_DIR:directory,LLM_PROVIDER:'openai-compatible',LLM_API_KEY:'test-only-key',LLM_MODEL:'fixture-model',LLM_BASE_URL:`http://127.0.0.1:${address.port}/v1`,...overrides},
      stdio:['ignore','pipe','pipe'],
    });
    let stdout='',stderr='';
    child.stdout.setEncoding('utf8').on('data',chunk=>stdout+=chunk);
    child.stderr.setEncoding('utf8').on('data',chunk=>stderr+=chunk);
    child.once('error',reject);child.once('close',code=>resolve({code,stdout,stderr}));
  });
  try{
    const offline=await runDoctor();
    assert.equal(offline.code,0,offline.stderr);assert.match(offline.stdout,/Browser launch: passed/);assert.equal(requests.length,0);
    const online=await runDoctor(true);
    assert.equal(online.code,0,online.stderr);assert.match(online.stdout,/Provider openai-compatible: passed one real request with fixture-model in \d+ ms\. Reported usage: 20 input/);
    assert.deepEqual(requests,[{path:'/v1/chat/completions',authorization:'Bearer test-only-key'}]);
    fail=true;
    const failed=await runDoctor(true);
    assert.equal(failed.code,1);assert.match(failed.stderr,/HTTP 503/);
    assert(!failed.stdout.includes('test-only-key'));assert(!failed.stderr.includes('test-only-key'));
    assert(!failed.stdout.includes('synthetic private provider response'));assert(!failed.stderr.includes('synthetic private provider response'));
    const missing=await runDoctor(true,{LLM_API_KEY:''});
    assert.equal(missing.code,1);assert.match(missing.stderr,/No model provider configured; set LLM_API_KEY or sign in with a supported CLI subscription/);
    assert.equal(requests.length,4,"A 503 is retried twice; a missing key sends nothing");
  }finally{
    await new Promise<void>(resolve=>server.close(()=>resolve()));
    await rm(directory,{recursive:true,force:true});
  }
});

test('procedures --json lists only parameter names and kinds and handles an empty store',{timeout:20000},async()=>{
  const directory=await mkdtemp(join(tmpdir(),'fcu-procedures-'));
  const list=(...args:string[])=>execFileSync(process.execPath,['--import','tsx','src/cli/index.ts','procedures',...args],
    {encoding:'utf8',env:{...process.env,FCU_DATA_DIR:directory,LLM_API_KEY:''}});
  try{
    assert.deepEqual(JSON.parse(list('--json')),[]);
    assert.match(list(),/^No procedures yet\./);
    const store=new TraceStore(join(directory,'history.sqlite'));
    const value='private-fixture-value';
    let id:string;
    try{
      id=new WorkflowEngine(store).create({name:'Submit form https://example.test/?token=fixture-secret" next',startUrl:'https://example.test/',intent:value,
        parameters:[{name:'token',kind:'secret',description:value}],
        plan:{goal:'Submit',steps:['Submit'],actions:[{type:'click',target:{role:'button',name:'Submit'}}],
          completion:[{type:'text_exists',value:'Done'}],continue:false}},'taught').id;
    }finally{store.close();}
    const raw=list('--json'),items=JSON.parse(raw);
    assert.equal(items.length,1);assert.equal(items[0].id,id);
    assert.deepEqual(items[0].parameters,[{name:'token',kind:'secret'}]);
    assert(!raw.includes(value));assert(!raw.includes('fixture-secret'));
    assert.match(list(),/Submit form[\s\S]*asks for token/);
  }finally{await rm(directory,{recursive:true,force:true});}
});
