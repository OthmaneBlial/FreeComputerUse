// Builds the launch film as a HyperFrames project from the footage of scripts/capture-launch-video.ts and ElevenLabs narration.
// node scripts/launch-film/build.mjs <capture folder> <voice folder> <wide|tall> <gsap.min.js>
// The story is told with the logo's two inks: black and white is the old way, red is what you do, blue is what the machine repeats.
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {sound} from './sound.mjs';
const [capture,voiceFolder,format,gsap]=process.argv.slice(2),tall=format==='tall',project=resolve(capture,`film-${format}`),assets=join(project,'assets');mkdirSync(assets,{recursive:true});
copyFileSync(gsap,join(assets,'gsap.min.js'));copyFileSync('src/ui/archivo.woff2',join(assets,'archivo.woff2'));
const {marks:D}=JSON.parse(readFileSync(join(capture,'times.json'),'utf8'));
const W=tall?1080:1920,H=tall?1920:1080,BEAT=60/112,INK='#15171c',PAPER='#f3f4f6',RED='#d6371a',BLUE='#2743d8',p=(wide,vertical)=>tall?vertical:wide;
const html=[],tweens=[],voices=[],cues=[],esc=value=>value.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[char]),at=value=>Math.max(0,value).toFixed(3);
const spoken=id=>JSON.parse(readFileSync(join(voiceFolder,`${id}.json`),'utf8'));
/** Seconds into a voice line at which a word starts. */
const when=(id,word)=>{const {text,alignment}=spoken(id);return alignment.character_start_times_seconds[text.indexOf(word)];};
const tl=(kind,target,vars,time)=>tweens.push(`tl.${kind}('${target}',${vars},${at(time)});`);
const cue=(kind,time)=>cues.push({at:time,kind});
const ARROW='M5 5H37L27 15L43 31L31 43L15 27L5 37Z';
const arrow=(id,x,y,size,color,cls='')=>`<svg id="${id}" class="arrow ${cls}" viewBox="0 0 48 48" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px"><path d="${ARROW}" fill="${color}" stroke="#fff" stroke-width="1.2" paint-order="stroke"/></svg>`;
const box=(x,y,w,h)=>`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
const words=(id,text,style)=>`<div id="${id}" class="type" style="${style}">${text.split(' ').map(word=>`<span class="w"><span>${word}</span></span>`).join(' ')}</div>`;
const rise=(id,time,stagger=.07)=>tl('fromTo',`#${id} .w>span`,`{yPercent:112},{yPercent:0,duration:.5,ease:'expo.out',stagger:${stagger}}`,time);
const stretch=(id,time,to=122,duration=.7)=>tl('fromTo',`#${id}`,`{'--w':62},{'--w':${to},duration:${duration},ease:'expo.out'}`,time);
let clips=0;
/** Real footage: seconds [from,to] of the recording, cropped to a rectangle given in dashboard pixels. */
function footage(id,start,length,{from,to,crop,place,tag}){
  const name=`clip${++clips}`,speed=(to-from)/length,[cx,cy,cw,ch]=crop.map(value=>Math.round(value)*2),[x,y,w,h]=place;
  execFileSync('ffmpeg',['-y','-v','error','-ss',at(from),'-to',at(to+.4),'-i',join(capture,'master.mp4'),'-vf',`crop=${cw}:${ch}:${cx}:${cy},setpts=(PTS-STARTPTS)/${speed},fps=30,tpad=stop_mode=clone:stop_duration=2,scale=${Math.round(w/2)*2}:${Math.round(h/2)*2}:flags=lanczos,format=yuv420p`,'-t',at(length+.6),'-an','-c:v','libx264','-crf','13','-preset','fast','-g','15',join(assets,`${name}.mp4`)]);
  return`<div id="${id}" class="window" style="${box(x,y,w,h)}"><video id="${name}" src="assets/${name}.mp4" data-start="${at(start)}" data-duration="${at(length+.3)}" muted playsinline></video></div>${tag&&speed>1.15?`<span class="speed" style="left:${x+(tall?w-230:0)}px;top:${y+h+(tall?-128:14)}px">${speed.toFixed(1)}× speed</span>`:''}`;
}
const steps=[['Open ','Snake Arena','app'],['Test and release'],['Production'],['Create new release'],['Upload ','snake-1.4.aab','file'],['Notes: ','Bug fixes','notes'],['Next'],['Save and publish'],['Send for review']];
const sheet=(id,style,color,values)=>`<div id="${id}" class="sheet" style="${style};background:${color}"><ol>${steps.map(([label,value,blank],i)=>`<li id="${id}-s${i}">${label}${value?`<b class="value"><span id="${id}-v${i}">${values?.[blank]??value}</span>${values?'':`<i id="${id}-b${i}">${blank}</i>`}</b>`:''}</li>`).join('')}</ol></div>`;
const PAGE=[361,232,856,481],TEACH=[361,182,856,481];

const all={
  // One frame that keeps rebuilding: the same nine calls, day after day.
  before:{bg:INK,beats:p(17,14),voices:p([['s01',.15],['s02',3.85],['s03',7.05]],[['s01',.05],['s02',3.45],['s03',6.05]]),draw(t){
    const days=['Monday','Tuesday','Wednesday'],starts=this.voices.map(([,offset])=>t+offset),shrink=starts[1]-.3;
    // Monday fills the frame first, then shrinks into the first of three rows.
    tl('fromTo','#day0 strong',`{scale:${p(2.3,1.5)},y:${p(70,60)}},{scale:1,y:0,duration:.5,ease:'expo.inOut'}`,shrink);tl('fromTo','#day0 p',`{scale:${p(2.1,1)},x:${p(-912,0)},y:${p(400,200)}},{scale:1,x:0,y:0,duration:.5,ease:'expo.inOut'}`,shrink);tl('fromTo','#day0 em','{opacity:0},{opacity:1,duration:.3}',shrink+.3);cue('move',shrink+.2);
    days.forEach((day,row)=>{const y=p(70,290)+row*p(290,310),s=starts[row];
      if(row){tl('fromTo',`#day${row}`,`{y:120,opacity:0},{y:0,opacity:1,duration:.45,ease:'expo.out'}`,s);cue('hit',s);}
      for(let i=0;i<9;i++){const time=row===0?(i<2?t:t+.25+i*.36):row===1?s+when('s02','Nine')-.1+i*.07:s+.5+i*.035;
        if(row===0&&i<2)continue;tl('fromTo',`#call${row}-${i}`,`{scale:0,opacity:1},{scale:1,duration:.22,ease:'back.out(2.4)'}`,time);cue('tick',time);}});
    return days.map((day,row)=>`<div id="day${row}" class="day" style="top:${p(70,290)+row*p(290,310)}px"><div><strong>${day}</strong><em>9 model calls</em></div><p>${Array.from({length:9},(_,i)=>`<svg id="call${row}-${i}" viewBox="4 4 40 40"><path d="${ARROW}" fill="#fff"/></svg>`).join('')}</p></div>`).join('')
      +`<div class="foot">9 calls: a first run of our benchmark task, measured with Claude Code.</div>`;}},
  once:{bg:RED,beats:p(6,4),voices:[['s04',.25]],from:'bottom',draw(t){
    rise('once1',t+.2);const hit=t+.25+when('s04','Once');stretch('once2',hit-.05,125,.8);tl('fromTo','#once2 .w>span','{yPercent:112},{yPercent:0,duration:.35,ease:"expo.out"}',hit-.05);cue('drop',hit);
    tl('fromTo','#once-arrow',`{x:700,y:600},{x:0,y:0,duration:.55,ease:'power3.out'}`,hit-.6);tl('to','#once-arrow','{scale:.86,duration:.08,yoyo:true,repeat:1}',hit);
    return words('once1','Teach it.',`left:${p(90,90)}px;top:${p(90,360)}px;font-size:${p(300,168)}px`)+words('once2','Once.',`left:${p(90,90)}px;top:${p(460,640)}px;font-size:${p(400,250)}px`)+arrow('once-arrow',p(1480,560),p(580,930),p(370,380),'#fff');}},
  teach:{bg:PAPER,beats:p(14,12),voices:[['s05',.3]],from:'right',draw(t,length){
    const from=6.9,to=27.1,times=[8,10.3,12,14,16,21.3,22.5,24.5,26.5];
    times.forEach((time,i)=>{const s=t+(time-from)/(to-from)*length;tl('fromTo',`#rec-s${i}`,`{opacity:0,x:-50},{opacity:1,x:0,duration:.3,ease:'expo.out'}`,s);cue('click',s);});
    tl('fromTo','#rec',`{${p('x:740','y:1100')}},{${p('x:0','y:0')},duration:.45,ease:'expo.out'}`,t+(times[0]-from)/(to-from)*length-.05);
    return footage('teach-film',t,length,{from,to,crop:TEACH,place:p([60,90,1200,675],[0,270,1080,608]),tag:true})+sheet('rec',p(box(1200,170,650,740),box(60,820,900,450)),RED);}},
  blanks:{bg:PAPER,beats:10,voices:[['s06',.2]],from:'cut',draw(t){
    const s=t+.2+when('s06','becomes');[[0],[4],[5]].forEach(([i],n)=>{const time=s+n*.22;tl('to',`#orig-v${i}`,`{yPercent:-110,opacity:0,duration:.25}`,time);tl('fromTo',`#orig-b${i}`,`{scale:.6,opacity:0},{scale:1,opacity:1,duration:.3,ease:'back.out(2)'}`,time+.08);cue('tick',time);});
    const copies=[['New levels','snake-1.5.aab'],['Faster start','snake-1.6.aab'],['Fixes','snake-1.7.aab']],r=t+.2+when('s06','ready');
    tl('fromTo','#orig',`{x:585},{x:0,duration:.5,ease:'expo.inOut'}`,r-.35);
    copies.forEach((_,i)=>{tl('fromTo',`#copy${i}`,`{x:${-560*(i+1)},y:${-28*(i+1)}},{x:0,y:0,duration:.6,ease:'expo.out'}`,r+i*.2);cue('hit',r+i*.2+.1);});for(let i=0;i<3;i++)tl('set',`#copy${i}`,'{autoAlpha:0}',t);for(let i=0;i<3;i++)tl('set',`#copy${i}`,'{autoAlpha:1}',r+i*.2);
    return copies.map(([notes,file],i)=>sheet(`copy${i}`,box(90+560*(i+1),90+28*(i+1),570,740),BLUE,{app:'Snake Arena',file,notes})).reverse().join('')+sheet('orig',box(90,90,570,740),RED);}},
  ask:{bg:BLUE,beats:7,voices:[['s07',.35]],from:'right',draw(t,length){rise('ask1',t+.3);rise('ask2',t+.35+when('s07','Just'));
    return footage('ask-film',t,length,{from:D['replay-ask']-.1,to:D['replay-found']-.2,crop:[4,72,328,361],place:[110,70,770,847],tag:true})+words('ask1','Next release?','left:960px;top:80px;font-size:180px;width:900px')+words('ask2','Just ask.','left:960px;top:510px;font-size:180px;width:940px');}},
  fill:{bg:BLUE,beats:7,voices:[['s08',.1]],from:'cut',draw(t,length){['fill1','fill2','fill3'].forEach((id,i)=>{const s=t+.1+[when('s08','finds'),when('s08','fills'),when('s08','gets')][i];rise(id,s);cue('tick',s);});
    return footage('fill-film',t,length,{from:D['replay-found']-.05,to:D['replay-run']+.1,crop:[474,248,652,402],place:[90,120,1200,740],tag:true})+['Found.','Filled.','Go.'].map((word,i)=>words(`fill${i+1}`,word,`left:1350px;top:${130+i*250}px;font-size:124px`)).join('');}},
  zero:{bg:BLUE,beats:p(10,6),voices:[['s09',.2]],from:p('cut','right'),draw(t,length){const s=t+.2+when('s09','Zero');rise('zero-label',t+.2);tl('fromTo','#zero',`{'--w':62,scaleY:0},{'--w':125,scaleY:1,duration:.75,ease:'expo.out'}`,s-.1);cue('drop',s);
    tl('fromTo','#zero-note',`{opacity:0,y:30},{opacity:1,y:0,duration:.4,ease:'power3.out'}`,s+1);
    return`<div id="zero" class="type zero" style="left:${p(60,70)}px;top:${p(90,850)}px;font-size:${p(860,470)}px">0</div>`+words('zero-label','model calls',p('left:90px;top:800px;font-size:104px','left:470px;top:1090px;font-size:84px;width:560px'))
      +footage('zero-film',t,length,{from:47.2,to:63.9,crop:PAGE,place:p([830,120,1010,568],[0,270,1080,608]),tag:true})+`<div id="zero-note" class="note" style="${p('left:830px;top:760px;width:1010px','left:470px;top:910px;width:500px')}">9 browser actions in 20 seconds, on your computer</div>`;}},
  change:{bg:PAPER,beats:p(6,5),voices:[['s10',.25]],from:'left',draw(t){const s=t+.25+when('s10','changes');
    tl('fromTo','#swap-arrow',`{x:${p(800,500)},y:500},{x:0,y:0,duration:.7,ease:'power3.out'}`,t+.1);tl('to','#swap-old','{yPercent:-130,duration:.3,ease:"power2.in"}',s);tl('fromTo','#swap-new',`{yPercent:130},{yPercent:0,duration:.45,ease:'expo.out'}`,s+.2);cue('hit',s+.2);
    tl('to','#swap',`{keyframes:{x:[0,-16,14,-8,0]},duration:.35}`,s+.2);tl('to','#swap-arrow',`{x:${p(150,90)},y:${p(130,110)},rotation:14,duration:.5,ease:'back.out(2)'}`,s+.25);
    return`<div id="swap" class="button" style="${p(box(210,300,1500,360),box(70,560,940,270))}"><span id="swap-old">Next</span><span id="swap-new">Review release</span></div>`+arrow('swap-arrow',p(1180,560),p(560,760),p(330,330),BLUE);}},
  repair:{bg:PAPER,beats:p(13,12),voices:[['s11',.15]],from:'cut',draw(t,length){const next=t+.15+when('s11','Next')-.15,first=next-t,fixed=t+.15+when('s11','that'),saved=t+.15+when('s11','fix is');
    tl('fromTo','#fix','{y:80,opacity:0},{y:0,opacity:1,duration:.4,ease:"expo.out"}',t+.25);tl('fromTo','#fix-line',`{scaleX:0},{scaleX:1,duration:.25,ease:'power2.out'}`,fixed);tl('fromTo','#fix-new',`{opacity:0,x:60},{opacity:1,x:0,duration:.35,ease:'expo.out'}`,fixed+.2);cue('click',fixed+.2);
    tl('fromTo','#fix-saved',`{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'expo.out'}`,saved);cue('hit',saved);
    tl('fromTo','#again',`{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:.4,ease:'expo.inOut'}`,next-.1);tl('fromTo','#again-zero',`{'--w':62,scaleY:0},{'--w':125,scaleY:1,duration:.7,ease:'expo.out'}`,t+.15+when('s11','Back')+.1);rise('again-label',next+.15);cue('drop',t+.15+when('s11','zero'));
    return footage('repair-film',t,first,{from:89.2,to:93.4,crop:[362,250,804,452],place:p([60,90,1200,675],[0,270,1080,608]),tag:true})
      +`<div id="fix" class="sheet fix" style="${p(box(1200,170,650,430),box(60,820,900,330))};background:${BLUE}"><h3>One step repaired</h3><p><span class="old">Next<i id="fix-line"></i></span></p><p id="fix-new">Review release</p><em>2 model calls in this run</em></div>`
      +(tall?`<div id="fix-saved" class="saved" style="left:60px;top:1175px;font-size:44px">Saved as version 2</div>`:`<div id="fix-saved" class="saved">${footage('version',t,first,{from:108.2,to:109.4,crop:[474,86,470,86],place:[700,650,1150,210]})}</div>`)
      +`<div id="again" class="flood" style="background:${BLUE}"><div id="again-zero" class="type zero" style="left:${p(90,90)}px;top:${p(40,380)}px;font-size:${p(960,700)}px">0</div>${words('again-label','model calls on the next run',p('left:1000px;top:270px;font-size:136px;width:840px','left:90px;top:1000px;font-size:100px;width:850px'))}</div>`;}},
  approve:{bg:RED,beats:9,voices:[['s12',.25]],from:'bottom',draw(t,length){rise('wait',t+.2);const s=t+length*(59.1-57)/(60.4-57);tl('to','#wait .w>span',`{yPercent:-112,duration:.3,stagger:.03,ease:'power2.in'}`,s-.1);rise('sent',s+.2);cue('drop',s);
    tl('fromTo','#approve-film',`{y:140,scale:.94},{y:0,scale:1,duration:.6,ease:'expo.out'}`,t+.1);
    return words('wait','It waits for you.','left:90px;top:110px;font-size:196px')+words('sent','You approve.','left:90px;top:110px;font-size:230px')+footage('approve-film',t,length,{from:57,to:60.4,crop:[352,692,936,200],place:[90,480,1740,372],tag:false});}},
  use:{bg:BLUE,beats:14,voices:[['s13',.25]],from:'right',draw(t,length){const two=t+.25+when('s13','Call')-.25,three=t+.25+when('s13','Or export')-.25;
    for(const [id,time] of [['plate2',two],['plate3',three]]){tl('fromTo',`#${id}`,`{x:1920},{x:0,duration:.6,ease:'expo.inOut'}`,time);cue('move',time+.2);}
    rise('use1',t+.3);rise('use2',two+.35);rise('use3',three+.35);tl('fromTo','#mcp-lines span',`{opacity:0,x:-30},{opacity:1,x:0,duration:.3,stagger:.22}`,two+.7);tl('fromTo','#code-lines span',`{opacity:0,x:-30},{opacity:1,x:0,duration:.3,stagger:.12}`,three+.6);
    const lines=(id,code)=>`<pre id="${id}">${code.map(line=>`<span>${line||' '}</span>`).join('\n')}</pre>`;
    return words('use1','The dashboard','left:90px;top:70px;font-size:130px')+footage('use-film',t,length,{from:47,to:47+length,crop:[0,64,1600,836],place:[90,250,1270,664],tag:true})
      +`<div id="plate2" class="plate" style="left:150px;background:${INK}">${words('use2','Your coding agent','left:90px;top:70px;font-size:130px')}${lines('mcp-lines',['$ claude mcp add free-computer-use \\','    -- npx -y free-computer-use mcp','','<b>list_procedures</b>   finds what you taught','<b>run_procedure</b>     replays it with new values'])}</div>`
      +`<div id="plate3" class="plate" style="left:300px;background:#fff;color:${INK}">${words('use3','A Playwright script','left:90px;top:70px;font-size:130px')}${lines('code-lines',['await (await find(() => [',"  page.getByLabel('Release notes'),",'])).fill(params.notes);','',"await approve('click Save and publish');"].map(esc))}</div>`;}},
  free:{bg:INK,beats:8,voices:[['s14',.2]],from:'left',draw(t){const command='npx free-computer-use demo';[['free1','free'],['free2','open'],['free3','the demo']].forEach(([id,word])=>{rise(id,t+.2+when('s14',word));cue('hit',t+.2+when('s14',word));});
    [...command].forEach((_,i)=>tl('set',`#key${i}`,'{opacity:1}',t+1.2+i*.055));for(let i=0;i<command.length;i+=2)cue('tick',t+1.2+i*.055);
    return words('free1','Free.','left:90px;top:60px;font-size:164px')+words('free2','Open source.','left:90px;top:236px;font-size:164px')+words('free3','No API key.','left:90px;top:412px;font-size:164px')
      +`<div class="command" style="left:90px;top:680px;font-size:78px"><i>$</i> ${[...command].map((char,i)=>`<span id="key${i}" style="opacity:0">${char===' '?'&nbsp;':char}</span>`).join('')}</div>`;}},
  end:{bg:RED,beats:p(9,7),voices:[['s15',.25]],silent:true,from:'cut',draw(t){const s=t+.25+when('s15','It repeats');rise('end1',t+.15);tl('fromTo','#end-blue',`{clipPath:'inset(100% 0 0 0)'},{clipPath:'inset(0% 0 0 0)',duration:.45,ease:'expo.inOut'}`,s-.25);rise('end2',s);cue('drop',s);
    tl('fromTo','#end-tile',`{scale:.7,opacity:0},{scale:1,opacity:1,duration:.5,ease:'back.out(1.6)'}`,t+.1);tl('fromTo','#end-echo',`{x:-16,y:-16},{x:0,y:0,duration:.6,ease:'expo.out'}`,s+.05);tl('fromTo','#end-both',`{opacity:0},{opacity:1,duration:.15}`,s+.35);
    ['end-command','end-link'].forEach((id,i)=>tl('fromTo',`#${id}`,`{opacity:0,y:30},{opacity:1,y:0,duration:.4,ease:'expo.out'}`,s+.7+i*.2));cue('chime',s+.8);
    return`<div id="end-blue" class="flood" style="background:${BLUE};top:${p(540,960)}px"></div>`+words('end1','Teach it once.',p('left:90px;top:290px;font-size:180px','left:80px;top:600px;font-size:112px'))+words('end2','It repeats it.',p('left:90px;top:590px;font-size:180px','left:80px;top:1010px;font-size:112px'))
      +`<div id="end-tile" class="tile" style="${p(box(1580,70,250,250),box(80,290,220,220))}"><svg viewBox="0 0 64 64"><g transform="translate(16 16)"><path id="end-echo" d="${ARROW}" fill="${BLUE}"/></g><path d="${ARROW}" fill="#e8401f"/><path id="end-both" d="M21 21H33L43 31L31 43L21 33Z" fill="${INK}"/></svg></div>`
      +`<div id="end-name" class="type" style="${p('left:96px;top:110px;font-size:76px','left:330px;top:360px;font-size:62px')}">FreeComputerUse</div>`
      +`<div id="end-command" class="command" style="${p('left:90px;top:830px;font-size:46px','left:80px;top:1190px;font-size:40px')}"><i>$</i> npx free-computer-use demo</div><div id="end-link" class="link" style="${p('left:1000px;top:856px;font-size:38px','left:84px;top:1310px;font-size:34px')}">github.com/OthmaneBlial/FreeComputerUse</div>`;}},
};
const order=tall?['before','once','teach','zero','repair','end']:Object.keys(all);let now=0;
order.forEach((name,index)=>{
  const scene=all[name],length=scene.beats*BEAT,cut=scene.from==='cut'||!index,body=scene.draw(now,length),id=`stage-${name}`;
  html.push(`<div id="${id}" class="stage" style="z-index:${index+1};background:${scene.bg};color:${scene.bg===PAPER?INK:'#fff'}">${body}</div>`);
  tl('set',`#${id}`,'{autoAlpha:1}',cut?now:now-.2);if(index<order.length-1)tl('set',`#${id}`,'{autoAlpha:0}',now+length+.3);
  if(!cut){const edge={bottom:'100% 0 0 0',right:'0 0 0 100%',left:'0 100% 0 0'}[scene.from];tl('fromTo',`#${id}`,`{clipPath:'inset(${edge})'},{clipPath:'inset(0% 0% 0% 0%)',duration:.45,ease:'expo.inOut'}`,now-.2);cue('move',now);}
  for(const [voice,offset] of scene.voices)voices.push({id:voice,file:join(voiceFolder,`${voice}.mp3`),at:now+offset,silent:scene.silent,dark:scene.bg!==PAPER,flood:name==='repair'?now+.15+when('s11','Next')-.15:Infinity});
  now+=length;
});
const duration=Math.floor(now*30)/30;
// Captions follow the narration's own character timings.
let caption=0;
for(const [index,voice] of voices.entries()){
  if(voice.silent)continue;
  const {text,alignment}=spoken(voice.id),limit=tall?28:50,groups=[];
  for(const sentence of text.matchAll(/[^.?!]+[.?!]+/g)){
    // Long sentences break at commas first, then into lines of similar length, so no word is left alone.
    const clauses=[];for(const part of sentence[0].matchAll(/[^,]+,?/g)){const last=clauses.at(-1);if(last&&(last.text+part[0]).trim().length<=limit)last.text+=part[0];else clauses.push({text:part[0],index:sentence.index+part.index});}
    for(const clause of clauses){
      const target=clause.text.length/Math.ceil(clause.text.trim().length/limit);let line=[],size=0;
      for(const found of clause.text.matchAll(/\S+/g)){const from=clause.index+found.index;
        if(line.length&&size+found[0].length/2>target){groups.push(line);line=[];size=0;}
        size+=found[0].length+1;line.push({text:found[0],from:alignment.character_start_times_seconds[from],to:alignment.character_end_times_seconds[from+found[0].length-1]});}
      groups.push(line);
    }
  }
  groups.forEach((group,i)=>{const from=voice.at+group[0].from,to=Math.min((voices[index+1]?.at??duration)-.05,voice.at+(groups[i+1]?.[0].from??group.at(-1).to+.4)),light=voice.dark||from>=voice.flood;
    html.push(`<div id="caption${++caption}" class="clip caption" data-start="${at(from)}" data-duration="${at(to-from)}" style="color:${light?'#fff':INK}"><span>${esc(group.map(item=>item.text).join(' '))}</span></div>`);});
}
const drop=voices.find(voice=>voice.id==='s04');
sound({folder:assets,out:join(assets,'mix.wav'),duration,voices,cues,beat:BEAT,drop:drop.at-.25});
writeFileSync(join(project,'index.html'),`<!doctype html><html><head><meta charset="utf-8"><title>FreeComputerUse launch film</title><script src="assets/gsap.min.js"></script><style>
@font-face{font-family:Archivo;src:url(assets/archivo.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%}
*{box-sizing:border-box;margin:0}body{margin:0;background:${INK}}#root{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${INK};color:#fff;font-family:Archivo,sans-serif;font-weight:600}
.stage{position:absolute;inset:0;visibility:hidden;opacity:0;overflow:hidden}.clip{position:absolute}
.type{position:absolute;--w:118;font-variation-settings:"wdth" var(--w);font-weight:790;line-height:1;letter-spacing:-.035em}
.w{display:inline-block;overflow:hidden;padding:.04em .04em .14em 0;margin-bottom:-.14em;vertical-align:top}.w>span{display:inline-block}
.zero{transform-origin:50% 88%;letter-spacing:0;line-height:.86}
.arrow{position:absolute;overflow:visible}
.window{position:absolute;overflow:hidden;border-radius:${tall?0:18}px;background:#fff}.window video{display:block;width:100%;height:100%}
.speed{position:absolute;font-size:28px;${tall?`padding:8px 18px;border-radius:10px;background:${INK};color:#fff`:''}}
.caption{z-index:60;left:${p(160,90)}px;right:${p(160,150)}px;top:${p(952,1310)}px;height:${p(80,130)}px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:${p(46,50)}px;line-height:1.15;font-weight:650}
.foot{position:absolute;left:${p(94,92)}px;top:${p(905,1235)}px;font-size:${p(28,28)}px;font-weight:500;color:#aeb4c0;${tall?'width:820px':''}}
.day{position:absolute;left:90px;right:${p(90,130)}px;height:250px;display:${p('flex','block')};justify-content:space-between;align-items:center}.day strong,.day p{transform-origin:0 0}.day strong{display:block;font-size:${p(138,116)}px;line-height:1;letter-spacing:-.035em;font-weight:790;font-variation-settings:"wdth" 118}.day em{${tall?'display:none':'display:block'};font-style:normal;font-size:42px;margin-top:14px;color:#aeb4c0}.day p{display:flex;gap:${p(10,8)}px;${tall?'margin-top:26px':''}}.day svg{width:${p(82,84)}px;height:${p(82,84)}px}
.sheet{position:absolute;color:#fff;padding:${p('34px 44px','22px 34px')}}.sheet ol{list-style:none;padding:0;${tall?'display:grid;grid-template-columns:1fr 1fr;column-gap:36px':''}}.sheet li{height:${p(74,78)}px;display:flex;align-items:center;gap:.3em;font-size:${p(33,31)}px;border-bottom:2px solid #ffffff59;white-space:nowrap}.sheet li:last-child{border:0}
.value{position:relative;display:inline-block;font-weight:800}.value>span{display:inline-block}.value i{position:absolute;left:0;top:-6px;font-style:normal;color:${RED};background:#fff;border-radius:8px;padding:2px 18px;opacity:0}
.note{position:absolute;font-size:${p(48,46)}px;line-height:1.2;font-weight:650}
.button{position:absolute;border-radius:${p(44,34)}px;background:#1a73e8;color:#fff;overflow:hidden;font-size:${p(180,112)}px;font-weight:650;letter-spacing:-.02em}.button span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;white-space:nowrap}
.fix h3{font-size:${p(44,40)}px;font-weight:650}.fix p{font-size:${p(74,64)}px;font-weight:790;letter-spacing:-.03em;line-height:1.25;white-space:nowrap}.fix h3+p{margin-top:16px}.fix em{display:block;font-style:normal;font-size:${p(36,34)}px;margin-top:20px}.old{position:relative;opacity:.75}.old i{position:absolute;left:-6px;right:-10px;top:54%;height:8px;background:#fff;transform-origin:0 50%}
.saved{position:absolute;${tall?'font-weight:700':'inset:0;pointer-events:none'}}.saved .window{border:3px solid ${INK}}
.flood{position:absolute;inset:0;color:#fff}
.plate{position:absolute;top:0;width:1920px;height:940px;padding:0}.plate pre{position:absolute;left:94px;top:310px;font:500 43px/1.65 "JetBrains Mono",monospace}.plate pre b{color:#9fb0ff;font-weight:700}
.command{position:absolute;background:#fff;color:${INK};border-radius:18px;padding:.5em .8em;font-family:"JetBrains Mono",monospace;font-weight:700;white-space:nowrap}.command i{font-style:normal;color:#7a808d}
.link{position:absolute;white-space:nowrap}.tile{position:absolute;background:${PAPER};border-radius:22%;padding:3%}.tile svg{display:block;width:100%;height:100%;overflow:visible}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${at(duration)}" data-width="${W}" data-height="${H}" data-fps="30">
${html.join('\n')}
<audio id="mix" src="assets/mix.wav" data-start="0" data-duration="${at(duration)}" data-volume="1"></audio>
</div><script>window.__timelines=window.__timelines||{};const tl=gsap.timeline({paused:true});
${tweens.join('\n')}
window.__timelines.main=tl;</script></body></html>
`);
console.log(JSON.stringify({project,duration,script:voices.map(voice=>voice.id)}));
