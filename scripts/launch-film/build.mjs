// Builds the launch film as a HyperFrames project from the footage of scripts/capture-launch-video.ts and ElevenLabs narration.
// node scripts/launch-film/build.mjs <capture folder> <voice folder> <wide|tall> <gsap.min.js>
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {sound} from './sound.mjs';
const [capture,voiceFolder,format,gsap]=process.argv.slice(2),tall=format==='tall',project=resolve(capture,`film-${format}`),assets=join(project,'assets');mkdirSync(assets,{recursive:true});
copyFileSync(gsap,join(assets,'gsap.min.js'));copyFileSync('docs/brand-mark.svg',join(assets,'mark.svg'));
const {marks}=JSON.parse(readFileSync(join(capture,'times.json'),'utf8'));
const W=tall?1080:1920,H=tall?1920:1080,win=tall?{x:0,y:400,w:1080,h:720}:{x:144,y:44,w:1632,h:878};
const metrics=[1430,545,tall?2.5:2.5],D=marks;
// Each shot plays footage seconds [from, to] at a speed; cam is [seconds into the shot, centre x, centre y, zoom] in dashboard pixels.
const teach=[
  {from:D['teach-steps']-4.4,to:D['teach-steps']-2.9,speed:1,cam:[[0,250,690,tall?2.2:2]]},
  {from:D['teach-steps']+.2,to:D['teach-save']-.4,speed:tall?8:5,cam:[[0,tall?740:780,360,tall?1.55:1.6]],tag:`${tall?8:5}× speed`},
  {from:D['teach-save']+1,to:D['teach-saved']-.1,speed:tall?2.6:1.9,cam:[[0,800,330,tall?1.65:1.7],[1,800,tall?600:590,tall?1.65:1.7]],tag:`${tall?2.6:1.9}× speed`}];
const repair=[
  {from:90.4,to:tall?93.2:94,speed:tall?1.05:1.3,tag:tall?'':'1.3× speed',cam:[[0,820,470,1.3],[.7,tall?720:760,610,tall?1.9:2.1]],note:'“Next” is now “Review release”'},
  {from:94,to:tall?96.1:96.2,speed:1,cam:[[0,...metrics]],note:'One step repaired by the model'},
  {from:D['versions-list']+.1,to:D['versions-list']+(tall?2.3:2.7),speed:1,cam:[[0,800,790,tall?1.75:2.1]],note:'Saved as version 2'}];
const scenes=tall?[
  {id:'hook',voice:'s01',length:4},{id:'teach',voice:'s03',shots:teach,title:'Teach it once'},
  {id:'ask',voice:'s04',title:'Ask in your words',shots:[{from:D['french-ask']+.1,to:D['french-found']-.1,speed:1.05,cam:[[0,180,480,3]]}]},
  {id:'replay',voice:'s06',title:'Replay locally',shots:[{from:47.4,to:59.4,speed:2.8,cam:[[0,760,430,1.25],[2.3,...metrics]],tag:'2.8× speed'}]},
  {id:'repair',voice:'s07',title:'Repair one step',shots:repair},{id:'end',voice:'v10',length:4.5}]
:[
  {id:'hook',voice:'s01',length:4.1},{id:'problem',voice:'s02',length:5.8},{id:'teach',voice:'s03',shots:teach},
  {id:'ask',voice:'s04',shots:[{from:D['french-ask']+.1,to:D['french-found']-.05,speed:.98,cam:[[0,190,480,2.7]]}]},
  {id:'found',voice:'s05',shots:[{from:D['french-found'],to:D['french-run'],speed:.78,cam:[[0,800,440,1.75]]}]},
  {id:'replay',voice:'s06',shots:[{from:46,to:59.4,speed:2.2,cam:[[0,820,430,1.42],[2.9,...metrics]],tag:'2.2× speed'}]},
  {id:'repair',voice:'s07',shots:[...repair,{from:D['again-done']-.3,to:D['again-done']+1.9,speed:1,cam:[[0,...metrics]],note:'Next run: 0 model calls'}]},
  {id:'approve',voice:'s08',shots:[{from:D['french-approval-2']-.9,to:D['french-approval-2']+2.5,speed:1,cam:[[0,820,450,1.35],[.9,820,690,1.7]]},{from:D['french-done']-.4,to:D['french-done']+2,speed:1,cam:[[0,760,490,2]],note:'In review, after your approval'}]},
  {id:'use',voice:'s09',length:6.1},{id:'end',voice:'s10',length:9.4}];
const html=[],tweens=[],voices=[],cues=[],esc=value=>value.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[char]);let now=0,clip=0;
const at=value=>value.toFixed(3),k=Math.max(win.w/1600,win.h/900);
const camera=([,x,y,zoom])=>{const scale=zoom,clamp=(centre,view,size)=>Math.min(0,Math.max(view-size*k*scale,view/2-centre*k*scale));return`{x:${clamp(x,win.w,1600).toFixed(1)},y:${clamp(y,win.h,900).toFixed(1)},scale:${scale}}`;};
const timed=(id,start,length,body,style='',cls='')=>`<div id="${id}" class="clip ${cls}" data-start="${at(start)}" data-duration="${at(length)}" style="${style}">${body}</div>`;
// A timed video must not sit inside a timed element, so the timeline shows and hides the frame around it.
const stage=(id,start,length,body,cls='')=>{tweens.push(`tl.set('#${id}',{autoAlpha:1},${at(start)});`,`tl.set('#${id}',{autoAlpha:0},${at(start+length)});`);return`<div id="${id}" class="stage ${cls}">${body}</div>`;};
for(const scene of scenes){
  const start=now;if(start)cues.push({at:start,kind:'move'});
  if(scene.shots){
    if(scene.title)html.push(timed(`${scene.id}-title`,start,scene.shots.reduce((sum,shot)=>sum+(shot.to-shot.from)/shot.speed,0),`<b>${scene.title}</b>`,'','title'));
    for(const shot of scene.shots){
      const length=(shot.to-shot.from)/shot.speed,name=`shot${++clip}`,file=join(assets,`${name}.mp4`);
      execFileSync('ffmpeg',['-y','-v','error','-ss',at(shot.from),'-to',at(shot.to+.2),'-i',join(capture,'master.mp4'),'-vf',`setpts=(PTS-STARTPTS)/${shot.speed},fps=30,tpad=stop_mode=clone:stop_duration=1,format=yuv420p`,'-t',at(length+.1),'-an','-c:v','libx264','-crf','14','-preset','fast','-g','15',file]);
      html.push(stage(name,now,length,`<div class="window"><div class="camera" id="${name}-camera"><video id="${name}-video" src="assets/${name}.mp4" data-start="${at(now)}" data-duration="${at(length)}" muted playsinline></video></div>${shot.tag?`<span class="tag">${shot.tag}</span>`:''}</div>${shot.note?`<div class="note" id="${name}-note">${shot.note}</div>`:''}`));
      tweens.push(`tl.set('#${name}-camera',${camera(shot.cam[0])},${at(now)});`);
      for(const move of shot.cam.slice(1))tweens.push(`tl.to('#${name}-camera',{...${camera(move)},duration:.8,ease:'power3.inOut'},${at(now+move[0])});`);
      if(shot.note){tweens.push(`tl.fromTo('#${name}-note',{y:26,opacity:0},{y:0,opacity:1,duration:.35,ease:'power3.out'},${at(now+(shot.cam[1]?.[0]??0)+.45)});`);cues.push({at:now+(shot.cam[1]?.[0]??0)+.45,kind:'chime'});}
      now+=length;
    }
  }else{
    const end=start+scene.length;
    if(scene.id==='hook'){
      const hits=[.35,1.25,2.75];
      html.push(timed('hook',start,scene.length,`<div class="stack">${hits.map((_,i)=>`<span class="call" id="hook-call${i}">model call</span>`).join('')}</div><div class="publish" id="hook-button">Publish</div><svg id="hook-cursor" viewBox="0 0 28 28"><path d="M5 3l16 9.5-7 1.6-3.6 6.6z" fill="#101712" stroke="#f4f1e7" stroke-width="1.5" stroke-linejoin="round"/></svg>`,'','full'));
            hits.forEach((hit,i)=>{cues.push({at:hit,kind:'click'});tweens.push(`tl.to('#hook-button',{scale:.94,duration:.07},${at(hit-.05)});`,`tl.to('#hook-button',{scale:1,duration:.22,ease:'back.out(3)'},${at(hit+.03)});`,`tl.fromTo('#hook-call${i}',{opacity:0,y:60},{opacity:1,y:0,duration:.3,ease:'back.out(1.6)'},${at(hit+.04)});`,`tl.to('#hook-cursor',{x:-46,y:-40,duration:.3,ease:'power2.out'},${at(Math.max(0,hit-.33))});`);if(i<2)tweens.push(`tl.to('#hook-cursor',{x:0,y:0,duration:.3},${at(hit+.2)});`);});
    }
    if(scene.id==='problem'){
      const rows=['Monday','Tuesday','Wednesday'];
      html.push(timed('problem',start,scene.length,`<p class="lead">The same task, every day</p>${rows.map((day,i)=>`<div class="row" id="row${i}"><strong>${day}</strong><span>Publish the release</span><em id="ask${i}">asks the model again</em></div>`).join('')}`,'','full days'));
      rows.forEach((_,i)=>{const t=start+.35+i*1.05;tweens.push(`tl.fromTo('#row${i}',{opacity:0,x:-50},{opacity:1,x:0,duration:.4,ease:'power3.out'},${at(t)});`,`tl.fromTo('#ask${i}',{opacity:0,scale:.8},{opacity:1,scale:1,duration:.3,ease:'back.out(2)'},${at(t+.45)});`);cues.push({at:t+.45,kind:'click'});});
    }
    if(scene.id==='use'){
      const code=`await (await find(() => [\n  page.getByLabel(\n    'Release notes'),\n])).fill(params.notes);\n\nawait approve(\n  'click Save and publish');`;
      const cards=[['Dashboard','<div class="mini"><video id="use-video" src="assets/use.mp4" data-start="'+at(start)+'" data-duration="'+at(scene.length)+'" muted playsinline></video></div>'],['Claude Code, over MCP','<pre>$ claude mcp add \\\n  free-computer-use \\\n  -- npx -y \\\n  free-computer-use mcp\n\n<i>list_procedures</i>\n<i>run_procedure</i></pre>'],['Playwright script',`<pre>${esc(code)}</pre>`]];
      execFileSync('ffmpeg',['-y','-v','error','-ss','47','-t',at(scene.length+.3),'-i',join(capture,'master.mp4'),'-vf','crop=1860:1240:700:190,scale=930:620,fps=30,format=yuv420p','-an','-c:v','libx264','-crf','14','-g','15',join(assets,'use.mp4')]);
      html.push(stage('use',start,scene.length,cards.map(([title,body],i)=>`<section class="card" id="card${i}"><h3>${title}</h3>${body}</section>`).join(''),'full cards'));
      [.05,1.2,2.7].forEach((offset,i)=>{tweens.push(`tl.fromTo('#card${i}',{opacity:0,y:70},{opacity:1,y:0,duration:.5,ease:'power3.out'},${at(start+offset)});`);cues.push({at:start+offset+.1,kind:'click'});});
    }
    if(scene.id==='end'){
      html.push(timed('end',start,scene.length,`<img id="end-mark" src="assets/mark.svg" alt=""><h1 id="end-name">FreeComputerUse</h1><p id="end-claim">Teach it once.<br><i>Replay it without the model.</i></p><div id="end-command"><span>$</span> npx free-computer-use demo</div><p id="end-link">github.com/OthmaneBlial/FreeComputerUse</p>`,'','full end'));
      ['mark','name','claim','command','link'].forEach((name,i)=>tweens.push(`tl.fromTo('#end-${name}',{opacity:0,y:34${name==='mark'?',scale:.6':''}},{opacity:1,y:0${name==='mark'?',scale:1':''},duration:.5,ease:'power3.out'},${at(start+i*.22)});`));cues.push({at:start+1,kind:'chime'});
    }
    now=end;
  }
  voices.push({id:scene.voice,file:join(voiceFolder,`${scene.voice}.mp3`),at:start+.25});
}
const duration=Math.floor(now*30)/30;
// Captions follow the narration's own character timings.
let caption=0;
for(const [index,voice] of voices.entries()){
  const {text,alignment}=JSON.parse(readFileSync(join(voiceFolder,`${voice.id}.json`),'utf8')),limit=tall?26:46,groups=[];
  for(const sentence of text.matchAll(/[^.?!]+[.?!]+/g)){
    // Split long sentences into lines of similar length, so no word is left alone.
    const target=sentence[0].length/Math.ceil(sentence[0].trim().length/limit);let words=[],size=0;
    for(const found of sentence[0].matchAll(/\S+/g)){const index=sentence.index+found.index;
      if(words.length&&size+found[0].length/2>target){groups.push(words);words=[];size=0;}
      size+=found[0].length+1;words.push({text:found[0],from:alignment.character_start_times_seconds[index],to:alignment.character_end_times_seconds[index+found[0].length-1]});}
    groups.push(words);
  }
  groups.forEach((group,i)=>{const from=voice.at+group[0].from,to=Math.min(voices[index+1]?.at??duration,voice.at+(groups[i+1]?.[0].from??group.at(-1).to+.35));html.push(timed(`caption${++caption}`,from,to-from,`<span>${esc(group.map(item=>item.text).join(' '))}</span>`,'','caption'));});
}
sound({folder:assets,out:join(assets,'mix.wav'),duration,voices,cues});
const face=(name,weight,style='normal')=>`@font-face{font-family:Brand;font-weight:${weight};font-style:${style};src:local("${name}")}`;
writeFileSync(join(project,'index.html'),`<!doctype html><html><head><meta charset="utf-8"><title>FreeComputerUse launch film</title><script src="assets/gsap.min.js"></script><style>
${face('Avenir Next Medium',500)}${face('Avenir Next Demi Bold',600)}${face('Avenir Next Bold',700)}@font-face{font-family:Editorial;font-style:italic;src:local("Georgia Italic")}
*{box-sizing:border-box;margin:0}body{margin:0;background:#101712}#root{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#101712;color:#f4f1e7;font-family:Brand,sans-serif;font-weight:600}
.clip,.stage{position:absolute;inset:0}.stage{visibility:hidden;opacity:0}.window{position:absolute;left:${win.x}px;top:${win.y}px;width:${win.w}px;height:${win.h}px;border-radius:${tall?0:20}px;overflow:hidden;background:#ecebe3}
.camera{position:absolute;left:0;top:0;width:${1600*k}px;height:${900*k}px;transform-origin:0 0}.camera video{width:100%;height:100%;display:block}
.tag{position:absolute;${tall?'left':'right'}:${tall?124:24}px;top:24px;padding:10px 20px;border-radius:99px;background:#101712;color:#c9ed72;font-size:30px}
.note{position:absolute;${tall?'left:120px;right:200px;top:990px;font-size:36px;padding:18px 28px':`left:50%;margin-left:-440px;width:880px;top:${win.y+win.h-128}px;font-size:42px;padding:20px 40px`};border-radius:18px;background:#c9ed72;color:#101712;text-align:center}
.caption{top:${tall?1128:948}px;bottom:auto;height:${tall?112:90}px;display:flex;align-items:center;justify-content:center;font-size:${tall?48:46}px;line-height:1.15;${tall?'left:124px;right:196px;':''}text-align:center}
.title{top:276px;bottom:auto;height:110px;left:100px;right:192px;display:flex;align-items:center;justify-content:center;font-size:76px;letter-spacing:-2px;color:#c9ed72}
.full{${tall?'':'height:922px;bottom:auto'}}
#hook .publish{position:absolute;left:${tall?150:610}px;top:${tall?760:470}px;width:${tall?680:700}px;height:${tall?210:230}px;border-radius:34px;background:#c9ed72;color:#101712;font-size:110px;letter-spacing:-3px;display:flex;align-items:center;justify-content:center}
#hook-cursor{position:absolute;width:${tall?170:190}px;left:${tall?656:1136}px;top:${tall?910:630}px}
.stack{position:absolute;left:${tall?120:260}px;right:${tall?212:260}px;top:${tall?540:250}px;display:flex;justify-content:center;gap:${tall?14:36}px}.call{border:3px solid #e8a04c;color:#e8a04c;border-radius:99px;padding:${tall?'14px 18px':'18px 40px'};font-size:${tall?33:46}px;white-space:nowrap}
.brand{position:absolute;left:0;right:0;top:1500px;display:flex;justify-content:center;align-items:center;gap:22px;font-size:46px;color:#9aaa91}.brand img{width:76px}.days{padding:150px 200px 0}.lead{font-size:66px;letter-spacing:-2px;margin-bottom:56px}.row{display:grid;grid-template-columns:360px 1fr auto;align-items:center;border-top:2px solid #34423a;padding:36px 0;font-size:48px}.row span{color:#b9c4b6;font-weight:500}.row em{font-style:normal;border:3px solid #e8a04c;color:#e8a04c;border-radius:99px;padding:12px 34px;font-size:40px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:36px;padding:170px 90px 130px}.card{background:#1a251e;border-radius:24px;padding:40px 36px;overflow:hidden}.card h3{font-size:42px;margin-bottom:34px;color:#c9ed72;letter-spacing:-1px}.card pre{font:500 28px/1.5 "JetBrains Mono",monospace;color:#e4e9df;white-space:pre-wrap}.card i{font-style:normal;color:#c9ed72}.mini{border-radius:14px;overflow:hidden;height:330px}.mini video{width:100%;height:100%;object-fit:cover;object-position:left top;display:block}
.end{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;${tall?'top:290px;bottom:800px;left:124px;right:196px;':''}}.end img{width:${tall?150:150}px}.end h1{font-size:${tall?72:74}px;letter-spacing:-2px;margin:22px 0 ${tall?34:30}px}.end p{font-size:${tall?54:76}px;line-height:1.14;letter-spacing:-1.5px}.end i{font-family:Editorial;color:#c9ed72}#end-command{margin-top:${tall?48:46}px;background:#f4f1e7;color:#101712;border-radius:18px;padding:${tall?'24px 26px':'26px 54px'};font:700 ${tall?34:46}px "JetBrains Mono",monospace;white-space:nowrap}#end-command span{color:#77806f}#end-link{font-size:${tall?30:34}px!important;margin-top:30px;color:#b9c4b6;letter-spacing:0!important;font-weight:500}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${at(duration)}" data-width="${W}" data-height="${H}" data-fps="30">
${tall?'<div class="brand"><img src="assets/mark.svg" alt="">FreeComputerUse</div>':''}${html.join('\n')}
<audio id="mix" src="assets/mix.wav" data-start="0" data-duration="${at(duration)}" data-volume="1"></audio>
</div><script>window.__timelines=window.__timelines||{};const tl=gsap.timeline({paused:true});
${tweens.join('\n')}
window.__timelines.main=tl;</script></body></html>
`);
console.log(JSON.stringify({project,duration,script:voices.map(voice=>voice.id)}));
