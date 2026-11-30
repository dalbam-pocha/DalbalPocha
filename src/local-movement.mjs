import {CFG,openAt,walkBody} from '../shared/world.mjs';

const stopped={x:0,z:0,run:false};
const movable=p=>p&&p.seat<0&&p.mode==='idle';
const tickMs=1000/CFG.hz;

function travel(p,input,ms){
  if(!input.x&&!input.z){p.step=0;return;}
  while(ms>0){
    const slice=Math.min(tickMs,ms);
    walkBody(p,input,slice/1000);
    ms-=slice;
  }
}

export class LocalMovement {
  constructor(){
    this.history=[];
    this.sequence=0;
    this.offsetX=0;
    this.offsetZ=0;
  }
  record(input,now){
    const cmd={...input,at:now,seq:++this.sequence};
    this.history.push(cmd);
    if(this.history.length>160)this.history.shift();
    return cmd.seq;
  }
  accept(player,serverTime,now){
    const previous=this.base;
    const before=this.sample(now);
    const i=this.history.findIndex(cmd=>cmd.seq===player.moveSeq);
    if(i>0)this.history.splice(0,i);
    const first=this.history[0];
    // Map the last simulated tick to the local clock using the originating input.
    const acknowledged=i>=0;
    this.baseAt=acknowledged?first.at+1000*(serverTime-player.moveAt):first?.at??now;
    if(!movable(previous)&&movable(player))this.unlockedAt=now;
    this.baseAt=Math.max(this.unlockedAt??now, Math.min(now,this.baseAt));
    this.receivedAt=now;
    this.base=player;
    this.baseInput=acknowledged?first:stopped;
    this.offsetX=this.offsetZ=0;
    if(!before||!movable(previous)||!movable(player))return;
    const after=this.sample(now);
    const dx=before.x-after.x,dz=before.z-after.z;
    if(Math.hypot(dx,dz)<1.2){this.offsetX=dx;this.offsetZ=dz;}
  }
  sample(now){
    if(!movable(this.base))return this.base;
    const p={...this.base};
    // Stop extrapolating on a silent socket. Long frames use the server's collision step size.
    const end=Math.min(now,this.receivedAt+800);
    let cursor=Math.max(this.baseAt,end-1800);
    let input=this.baseInput;
    for(const cmd of this.history){
      if(cmd.at>end)break;
      if(cmd.at>cursor){travel(p,input,cmd.at-cursor);cursor=cmd.at;}
      input=cmd;
    }
    travel(p,input,end-cursor);
    const decay=Math.exp(-(now-this.receivedAt)/65);
    const x=p.x+this.offsetX*decay,z=p.z+this.offsetZ*decay;
    if(openAt(x,z)){p.x=x;p.z=z;}
    return p;
  }
}
