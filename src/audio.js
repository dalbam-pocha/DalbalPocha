let ctx,master,bg,sfx,enabled=false;
export const volumes=JSON.parse(localStorage.getItem('dalbam.vol')||'null')||{master:.55,bg:.35,sfx:.75};
function adjust(){if(!ctx)return;for(const [g,v] of [[master,enabled?volumes.master:0],[bg,volumes.bg],[sfx,volumes.sfx]])g.gain.setTargetAtTime(v,ctx.currentTime,.06);}
export function volume(k,v){volumes[k]=v;localStorage.setItem('dalbam.vol',JSON.stringify(volumes));adjust();}
export function toggle(){
 if(!ctx){ctx=new AudioContext();master=ctx.createGain();bg=ctx.createGain();sfx=ctx.createGain();master.connect(ctx.destination);bg.connect(master);sfx.connect(master);
  let buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),ch=buf.getChannelData(0),last=0;for(let i=0;i<ch.length;i++){last=.965*last+.035*(Math.random()*2-1);ch[i]=last;}
  let n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=buf;n.loop=true;filter.type='lowpass';filter.frequency.value=680;g.gain.value=.34;n.connect(filter).connect(g).connect(bg);n.start();
  let fan=ctx.createOscillator(),hum=ctx.createGain();fan.frequency.value=72;hum.gain.value=.013;fan.connect(hum).connect(bg);fan.start();}
 ctx.resume();enabled=!enabled;adjust();return enabled;
}
export function effect(type){
 if(!enabled)return;const now=ctx.currentTime;
 const notes={cheers:[1220,1790],drink:[258,184],pour:[430,610,475],give:[430,610,475],open:[860,462],sit:[210,132],stand:[190,233],order:[790,520],sick:[207,133,95],hit:[162,81,196],anger:[318,283,419],escape:[520,698],emote:[670,920]};
 (notes[type]||[]).forEach((f,i)=>{let o=ctx.createOscillator(),g=ctx.createGain(),t=now+i*.075;o.type=['hit','sick','anger'].includes(type)?'triangle':'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*(type==='cheers'?.99:.79),t+.14);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.09,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+(type==='cheers'?.37:.18));o.connect(g).connect(sfx);o.start(t);o.stop(t+.4);});}

