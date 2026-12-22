import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp,mkdir,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { TraceStore,type Trace } from '../history/TraceStore.js';
import { startServer } from '../server/index.js';
import { parseSteps } from '../teach/steps.js';
import { WorkflowEngine,type Parameter } from '../workflows/WorkflowEngine.js';
import { playConsole } from './playConsole.js';

/** The Play release procedure, written once with English and French labels. */
export const releaseSteps=(url:string)=>`open ${url}/play/console
require "All apps" | "Toutes les applications"
click "View app: {{params.app}}" | "Afficher l'application: {{params.app}}"
click button "Test and release" | button "Tester et publier"
click "Production"
click button "Create new release" | button "Créer une release"
upload {{params.bundle}} to "Upload app bundle" | "Importer un app bundle"
wait for "({{params.version}})" (timeout 20s)
type "{{params.notes}}" into field "Release notes" | field "Notes de version"
click "Next" | "Suivant"
click "Save and publish" | "Enregistrer et publier" (sensitive)
click "Send changes for review" | "Envoyer les modifications pour examen"
expect "In review" | "En cours d'examen"`;
export const releaseParameters:Parameter[]=[
  {name:'app',kind:'text',aliases:['app','application',"l'app"],required:true},{name:'bundle',kind:'file',aliases:['aab','bundle','fichier'],required:true},
  {name:'version',kind:'text',aliases:['version'],required:true},{name:'notes',kind:'text',aliases:['notes','release notes'],required:true},
];
export function saveReleaseProcedure(engine:WorkflowEngine,url:string){
  const parsed=parseSteps(releaseSteps(url),'Publish a Play production release');
  return engine.saveSteps({name:'Publish a Play production release',description:'Upload an app bundle and send a production release for review',startUrl:parsed.startUrl!,
    actions:parsed.plan.actions,completion:parsed.plan.completion,preconditions:parsed.preconditions,parameters:releaseParameters},'taught');
}
/** Fails early with something a first-time user can act on. */
export async function assertBrowser(){
  const channel=process.env.FCU_BROWSER_CHANNEL;
  try{await (await chromium.launch({channel,headless:true})).close();}
  catch(error){
    const message=error instanceof Error?error.message:String(error);
    if(!/is not found|executable doesn't exist/i.test(message))throw error;
    throw new Error(channel==='chrome'?'Google Chrome was not found. Install it from https://www.google.com/chrome/ and run the demo again.\nMicrosoft Edge also works: set FCU_BROWSER_CHANNEL=msedge.':`The browser "${channel}" was not found. Unset FCU_BROWSER_CHANNEL to use Google Chrome.`);
  }
}
function openInBrowser(url:string){
  const [command,args]=process.platform==='darwin'?['open',[url]]:process.platform==='win32'?['cmd',['/c','start','',url]]:['xdg-open',[url]];
  const child=spawn(command as string,args as string[],{stdio:'ignore',detached:true});child.on('error',()=>{});child.unref();
}
/** Serves the simulator, saves the procedure in a throwaway folder and replays it when the dashboard opens. The person still gives every approval. */
export async function startDemo(options:{port?:number;open?:boolean;log?:(line:string)=>void}={}){
  const log=options.log??console.log,previous={cwd:process.cwd(),data:process.env.FCU_DATA_DIR,channel:process.env.FCU_BROWSER_CHANNEL};
  process.env.FCU_BROWSER_CHANNEL||='chrome';
  let folder:string|undefined,dashboard:Awaited<ReturnType<typeof startServer>>|undefined;
  const play=playConsole();
  const simulator=createServer((req,res)=>void play.handle(req,res,new URL(req.url??'/','http://127.0.0.1')).then(handled=>{if(!handled){res.writeHead(404);res.end('Not found');}}).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end();}));
  const close=async()=>{
    await dashboard?.close();
    if(simulator.listening)await new Promise<void>(done=>{simulator.close(()=>done());simulator.closeAllConnections();});
    process.chdir(previous.cwd);
    for(const [name,value] of [['FCU_DATA_DIR',previous.data],['FCU_BROWSER_CHANNEL',previous.channel]] as const)if(value===undefined)delete process.env[name];else process.env[name]=value;
    if(folder)await rm(folder,{recursive:true,force:true,maxRetries:3});
  };
  try{
    await assertBrowser();
    folder=await mkdtemp(join(tmpdir(),'fcu-demo-'));
    await mkdir(join(folder,'build'));
    for(const minor of [5,6,7])await writeFile(join(folder,`build/snake-1.${minor}.aab`),`PK simulator bundle\nversionCode=1${minor}\nversionName=1.${minor}\n`);
    // Requests name ./build/snake-1.6.aab, which file parameters resolve from the working directory.
    process.chdir(folder);process.env.FCU_DATA_DIR=join(folder,'data');
    await mkdir(process.env.FCU_DATA_DIR,{mode:0o700});
    await new Promise<void>((done,fail)=>{simulator.once('error',fail);simulator.listen(0,'127.0.0.1',done);});
    const url=`http://127.0.0.1:${(simulator.address() as {port:number}).port}`;
    const store=new TraceStore(join(process.env.FCU_DATA_DIR,'history.sqlite'));
    let id:string;try{id=saveReleaseProcedure(new WorkflowEngine(store),url).id;}finally{store.close();}
    let finish!:(trace:Trace)=>void;const finished=new Promise<Trace>(done=>{finish=done;});
    dashboard=await startServer({port:options.port??0,quiet:true,firstRun:{id,values:{app:'Snake Arena',bundle:'./build/snake-1.5.aab',version:'1.5',notes:'New levels and bug fixes'},done:finish}});
    log(`FreeComputerUse demo: ${dashboard.url}\n\nA saved procedure publishes "Snake Arena" 1.5 on a local Play Console simulator (not Google software).\nApprove the site, then the two sensitive steps, in the dashboard. No model key is used.`);
    void finished.then(trace=>log(trace.status==='completed'
      ?`\nDone: ${trace.metrics.browserActions} browser actions, ${trace.metrics.llmCalls} model calls. The simulator holds version 1.5 in review.\n\nNow ask in your own words in the dashboard, for example:\n  Publish version 1.6 of the app "Snake Arena" with ./build/snake-1.6.aab\n  Publie la version 1.7 de l'app "Snake Arena" avec ./build/snake-1.7.aab\n\nThen teach your own: https://github.com/OthmaneBlial/FreeComputerUse/blob/main/docs/TEACH.md\nPress Ctrl+C to stop. The demo folder is deleted.`
      :`\nThe replay ${trace.status}: ${trace.error??'no error reported'}\nPress Ctrl+C to stop.`));
    if(options.open!==false)openInBrowser(dashboard.url);
    return{url:dashboard.url,simulatorUrl:url,play,finished,close,getAgent:dashboard.getAgent};
  }catch(error){await close();throw error;}
}
