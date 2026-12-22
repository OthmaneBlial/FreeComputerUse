// Synthesizes the film's music bed and cues, then mixes them under the narration. No samples: every sound is generated here.
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const RATE=44100;
export function sound({folder,out,duration,voices,cues,beat,drop}){
  const n=Math.ceil(duration*RATE),L=new Float32Array(n),R=new Float32Array(n),hz=note=>440*2**((note-69)/12);
  let seed=7;const noise=()=>(seed=(seed*16807)%2147483647)/1073741823.5-1;
  const tone=(at,length,freq,gain,pan,shape)=>{const start=Math.floor(at*RATE),count=Math.min(n-start,Math.floor(length*RATE));for(let i=Math.max(0,-start);i<count;i++){const t=i/RATE,value=shape(t,freq,length)*gain;L[start+i]+=value*(1-pan);R[start+i]+=value*(1+pan);}};
  const kick=t=>Math.sin(2*Math.PI*(48*t+9*(1-Math.exp(-t*32))))*Math.exp(-t*9);
  const hat=t=>noise()*Math.exp(-t*85),clap=t=>noise()*(Math.exp(-t*28)+.7*Math.exp(-Math.abs(t-.014)*200));
  const bass=(t,f)=>Math.tanh(1.8*(Math.sin(2*Math.PI*f*t)+.35*Math.sin(4*Math.PI*f*t)))*Math.exp(-t*4.5)*Math.min(1,t/.005);
  const stab=(t,f)=>(Math.sin(2*Math.PI*f*t)+.45*Math.sin(4*Math.PI*f*t)+.2*Math.sin(6*Math.PI*f*t))*Math.exp(-t*7)*Math.min(1,t/.004);
  // Before the drop there is only a clock and one low note; the groove starts when the task is taught.
  for(let step=0;step*beat<drop;step++){tone(step*beat,.06,0,step%2?.05:.09,step%2?.3:-.3,hat);if(step%4===0)tone(step*beat,1.6,hz(33),.16,0,bass);}
  const chords=[[57,60,64,67],[53,57,60,64],[60,64,67,71],[55,59,62,65]],line=[0,0,12,0,7,0,12,10];
  for(let step=0;drop+step*beat/2<duration-1.2;step++){
    const at=drop+step*beat/2,bar=Math.floor(step/8),chord=chords[Math.floor(bar/2)%4],last=duration-at<beat*5;
    if(last)continue;
    if(step%2===0)tone(at,.4,0,.34,0,kick);else tone(at,.05,0,.06,.25,hat);
    if(step%8===2||step%8===6)tone(at,.16,0,.1,-.1,clap);
    if([0,3,4,6].includes(step%8))tone(at,.5,hz(chord[0]-24+(line[step%8]===10?0:line[step%8]>7?12:0)),.2,0,bass);
    if([0,3,6].includes(step%8))chord.forEach((note,i)=>tone(at,.6,hz(note),.035,(i-1.5)*.3,stab));
    if(bar%4>1&&step%2)tone(at,.5,hz(chord[(step+bar)%4]+12),.03,step%4===1?.45:-.45,stab);
  }
  const end=drop+Math.floor((duration-drop)/beat-4.5)*beat;[45,57,60,64,69].forEach((note,i)=>tone(end,2.6,hz(note),i?.06:.2,(i-2)*.2,(t,f)=>(Math.sin(2*Math.PI*f*t)+.3*Math.sin(4*Math.PI*f*t))*Math.exp(-t*1.5)*Math.min(1,t/.006)));
  const fade=t=>Math.min(1,t/.05,(duration-t)/1.2);for(let i=0;i<n;i++){const f=Math.max(0,fade(i/RATE));L[i]=Math.tanh(L[i]*f);R[i]=Math.tanh(R[i]*f);}
  writeFileSync(`${folder}/music.wav`,wav(L,R));
  L.fill(0);R.fill(0);
  for(const {at,kind} of cues){
    if(kind==='tick')tone(at,.03,2400,.1,0,(t,f)=>(Math.sin(2*Math.PI*f*t)*.4+noise()*.6)*Math.exp(-t*160));
    if(kind==='click')tone(at,.05,1900,.2,0,(t,f)=>(Math.sin(2*Math.PI*f*t)*.5+noise()*.5)*Math.exp(-t*110));
    if(kind==='hit')tone(at,.3,110,.26,0,(t,f)=>(Math.sin(2*Math.PI*(f*t+3*(1-Math.exp(-t*40))))+noise()*.25*Math.exp(-t*60))*Math.exp(-t*16));
    if(kind==='drop')tone(at,1.1,52,.42,0,(t,f)=>(Math.sin(2*Math.PI*(f*t+5*(1-Math.exp(-t*22))))+noise()*.2*Math.exp(-t*30))*Math.exp(-t*4));
    if(kind==='chime')[76,83].forEach((note,i)=>tone(at+i*.09,.9,hz(note),.1,i?.2:-.2,(t,f)=>Math.sin(2*Math.PI*f*t)*Math.exp(-t*5)));
    if(kind==='move'){let low=0;tone(at-.2,.45,0,.3,0,(t,_f,length)=>{low+=(noise()-low)*.09;return low*Math.sin(Math.PI*t/length)**2;});}
  }
  writeFileSync(`${folder}/cues.wav`,wav(L,R));
  const inputs=[...voices.flatMap(voice=>['-i',voice.file]),'-i',`${folder}/music.wav`,'-i',`${folder}/cues.wav`],count=voices.length;
  const graph=voices.map((voice,i)=>`[${i}]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(voice.at*1000)}:all=1[v${i}]`).join(';')
    +`;${voices.map((_,i)=>`[v${i}]`).join('')}amix=inputs=${count}:normalize=0,apad,atrim=0:${duration},loudnorm=I=-15:TP=-2:LRA=9,aresample=44100,asplit[voice][key]`
    +`;[${count}]volume=-9dB[bed];[bed][key]sidechaincompress=threshold=0.03:ratio=5:attack=40:release=500[ducked];[${count+1}]volume=-7dB[fx];[voice][ducked][fx]amix=inputs=3:normalize=0,alimiter=limit=0.84,atrim=0:${duration}[out]`;
  execFileSync('ffmpeg',['-y','-v','error',...inputs,'-filter_complex',graph,'-map','[out]','-ar','48000','-c:a','pcm_s16le',out]);
}
function wav(L,R){
  const data=Buffer.alloc(44+L.length*4);data.write('RIFF',0);data.writeUInt32LE(36+L.length*4,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(2,22);data.writeUInt32LE(RATE,24);data.writeUInt32LE(RATE*4,28);data.writeUInt16LE(4,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(L.length*4,40);
  for(let i=0;i<L.length;i++){data.writeInt16LE(Math.max(-1,Math.min(1,L[i]))*32767|0,44+i*4);data.writeInt16LE(Math.max(-1,Math.min(1,R[i]))*32767|0,46+i*4);}
  return data;
}
