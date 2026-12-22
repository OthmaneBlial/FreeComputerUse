// Synthesizes the film's music bed and cues, then mixes them under the narration. No samples: every sound is generated here.
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const RATE=44100;
export function sound({folder,out,duration,voices,cues}){
  const n=Math.ceil(duration*RATE),L=new Float32Array(n),R=new Float32Array(n),beat=60/96,hz=note=>440*2**((note-69)/12);
  const chords=[[57,60,64,67],[53,57,60,64],[60,64,67,71],[55,59,62,65]];
  const tone=(at,length,freq,gain,pan,shape)=>{const start=Math.floor(at*RATE),count=Math.min(n-start,Math.floor(length*RATE));for(let i=Math.max(0,-start);i<count;i++){const t=i/RATE,value=shape(t,freq,length)*gain;L[start+i]+=value*(1-pan);R[start+i]+=value*(1+pan);}};
  const pad=(t,f,length)=>Math.sin(2*Math.PI*f*t+.6*Math.sin(2*Math.PI*.21*t))*Math.min(1,t/.9,(length-t)/.9)+.35*Math.sin(2*Math.PI*f*1.003*t)*Math.min(1,t/.9,(length-t)/.9);
  const pluck=(t,f)=>(Math.sin(2*Math.PI*f*t)+.3*Math.sin(4*Math.PI*f*t)*Math.exp(-t*9))*Math.exp(-t*5.5)*Math.min(1,t/.004);
  for(let bar=0;bar*beat*4<duration;bar++){
    const chord=chords[Math.floor(bar/2)%4],at=bar*beat*4;
    if(bar%2===0)chord.forEach((note,i)=>tone(at,beat*8+.6,hz(note-12),.05,(i-1.5)*.25,pad));
    tone(at,beat*3.5,hz(chord[0]-24),.11,0,(t,f)=>Math.sin(2*Math.PI*f*t)*Math.exp(-t*1.1)*Math.min(1,t/.01));
    if(bar>1)for(let step=0;step<8;step++)if([0,3,5,6].includes(step)||bar%4===3)tone(at+step*beat/2,1.1,hz(chord[(step*3+bar)%4]+12),.032,step%2?.4:-.4,pluck);
  }
  const fade=t=>Math.min(1,t/1.2,(duration-t)/2.2);for(let i=0;i<n;i++){const f=Math.max(0,fade(i/RATE));L[i]*=f;R[i]*=f;}
  const music=wav(L,R);writeFileSync(`${folder}/music.wav`,music);
  L.fill(0);R.fill(0);let seed=7;const noise=()=>(seed=(seed*16807)%2147483647)/1073741823.5-1;
  for(const {at,kind} of cues){
    if(kind==='click')tone(at,.05,1900,.22,0,(t,f)=>(Math.sin(2*Math.PI*f*t)*.5+noise()*.5)*Math.exp(-t*110));
    if(kind==='chime')[76,83].forEach((note,i)=>tone(at+i*.09,.9,hz(note),.1,i?.2:-.2,(t,f)=>Math.sin(2*Math.PI*f*t)*Math.exp(-t*5)));
    if(kind==='move'){let low=0;tone(at-.18,.42,0,.22,0,(t,_f,length)=>{low+=(noise()-low)*.06;return low*Math.sin(Math.PI*t/length)**2;});}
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
