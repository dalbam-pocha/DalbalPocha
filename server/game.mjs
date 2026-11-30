import {randomBytes,randomUUID} from 'node:crypto';
import {CFG,seats,tables,drinks,food,kitchen,floor,openAt,inside,wc,nearestSeat,stepBody,walkBody,responders} from '../shared/world.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function clearPath(a,b){
  const d=dist(a,b);
  for(let i=.15;i<d-.32;i+=.15)if(!openAt(a.x+(b.x-a.x)*i/d,a.z+(b.z-a.z)*i/d,.05))return false;
  return true;
}
const k=(i,j)=>i+','+j, cell=.34;
const valid=new Map();
function gridOpen(i,j){let key=k(i,j); if(!valid.has(key))valid.set(key,openAt(i*cell,j*cell,.23));return valid.get(key);}
function nearestGrid(x,z){
  const a=Math.round(x/cell),b=Math.round(z/cell);
  for(let r=0;r<4;r++){let best=null,n=Infinity;for(let i=a-r;i<=a+r;i++)for(let j=b-r;j<=b+r;j++)if(gridOpen(i,j)){let d=Math.hypot(i*cell-x,j*cell-z);if(d<n){n=d;best=[i,j];}}if(best)return best;}return null;
}
export function pathTo(from,to){
  let start=nearestGrid(from.x,from.z),end=nearestGrid(to.x,to.z);if(!start||!end)return [];
  const [tx,tz]=end, first=k(...start),goal=k(...end),queue=[[...start,0,0]],parent=new Map(),score=new Map([[first,0]]);
  for(let n=0;queue.length&&n<5500;n++){
    let at=0;for(let i=1;i<queue.length;i++)if(queue[i][3]<queue[at][3])at=i;
    const [x,z,g]=queue[at];queue[at]=queue[queue.length-1];queue.pop();const id=k(x,z);
    if(g!==score.get(id))continue;
    if(id===goal){let list=[],ptr=id;while(ptr!==first){list.push(ptr.split(',').map(Number).map(v=>v*cell));ptr=parent.get(ptr);}return list.reverse();}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      let i=x+dx,j=z+dz; if(!gridOpen(i,j)||(dx&&dz&&(!gridOpen(x+dx,z)||!gridOpen(x,z+dz))))continue;
      let ng=g+Math.hypot(dx,dz),key=k(i,j);if(ng>=(score.get(key)??Infinity))continue;
      score.set(key,ng);parent.set(key,id);queue.push([i,j,ng,ng+Math.hypot(tx-i,tz-j)]);
    }
  }return [];
}
export class Room {
  constructor(code,visibility='private',now=Date.now){this.code=code;this.visibility=visibility;this.title='';this.time=0;this.players=new Map();this.sleepers=new Map();this.events=[];this.eseq=0;this.marks=[];
    this.tables=tables.map(()=>({bottles:[],food:[]}));this.npc={...kitchen,yaw:0,state:'idle',target:null,age:0};
    this.backup=new Map();this.navigation=new WeakMap();this.expelled=new Map();this.now=now;}
  join(name,look,token,restoreSeat=false){if(this.players.size>=CFG.cap)throw Error('만석이에요. 다른 포차를 이용해 주세요.');
    let old=this.sleepers.get(token),p=old?.until>=this.time?old.p:null;
    if(p){
      this.sleepers.delete(token);
      if(restoreSeat&&old.seat>=0&&![...this.players.values()].some(v=>v.seat===old.seat)){
        const s=seats[old.seat];Object.assign(p,{seat:s.id,x:s.x,z:s.z,yaw:s.yaw});
      }
    }else {
      const i=this.players.size;p={id:randomUUID().slice(0,8),token:randomBytes(24).toString('hex'),name:String(name||'밤손님').trim().slice(0,12)||'밤손님',
        look:clamp(Math.floor(Number(look)||0),0,3),x:-.8+(i%4)*.6,z:floor.front+.9+Math.floor(i/4)*.6,yaw:Math.PI,
        seat:-1,glass:null,drunk:0,stars:0,mode:'idle',until:0,pose:'',poseEnd:0,seen:0,chaseEnd:0,immune:0,lastChat:-10,lastAct:-10,step:0};}
    if(!this.title)this.title=p.name+'의 포차';
    p.input={x:0,z:0,run:false};this.players.set(p.id,p);this.event('join',p);return p;}
  leave(p){const seat=p.seat;this.unseat(p);p.input={x:0,z:0};this.players.delete(p.id);this.sleepers.set(p.token,{p,seat,until:this.time+CFG.reconnect});this.event('leave',p);}
  event(type,p,data={}){let e={n:++this.eseq,type,id:p?.id,name:p?.name,x:p?.x,z:p?.z,...data};this.events.push(e);if(this.events.length>100)this.events.shift();return e;}
  unseat(p){if(p.seat<0)return;const s=seats[p.seat];p.seat=-1;
    const tries=[[s.dx,s.dz],[s.dx,-s.dz],[-s.dx,s.dz],[-s.dx,-s.dz]];
    for(const [dx,dz] of tries){const x=s.x+dx*.88,z=s.z+dz*.88;if(openAt(x,z)){p.x=x;p.z=z;return;}}
    const near=nearestGrid(p.x,p.z);if(near){p.x=near[0]*cell;p.z=near[1]*cell;}}
  anim(p,type,dur=.8){p.pose=type;p.poseEnd=this.time+dur;this.event(type,p);}
  vomit(p){if(p.mode==='sick')return;
    const shop=inside(p.x,p.z)&&!wc(p.x,p.z);this.unseat(p);p.mode='sick';p.until=this.time+CFG.sickTime;p.drunk=0;p.glass=null;
    if(shop){p.stars=Math.min(5,p.stars+1);p.chaseEnd=this.time+CFG.escape;}
    this.marks.push({x:p.x+.25*Math.sin(p.yaw),z:p.z+.25*Math.cos(p.yaw),end:this.time+33});this.event('sick',p,{shop});}
  act(p,msg){const seq=msg.seq;if(!Number.isSafeInteger(seq)||seq<=p.seen)return;p.seen=seq;
    const a=msg.action, t=this.time;
    if(a==='chat'||a==='emote'){if(t-p.lastChat<.5)return;p.lastChat=t;
      const value=String(msg.value||'').trim().slice(0,140);if(value&&(a==='chat'||['🍻','💛','😵','👏'].includes(value)))this.event(a,p,{value});return;}
    if(p.mode==='sick'||p.mode==='hit'||p.mode==='stunned'||t-p.lastAct<.15)return;
    const poseBusy=p.poseEnd>t&&['drink','pour','open','give'].includes(p.pose);
    if(poseBusy)return;
    p.lastAct=t;
    if(a==='attack'){
      if(p.stars<1)return '별이 1개 이상일 때 공격할 수 있어요.';
      if(p.seat>=0||p.mode!=='idle')return;
      if(t-(p.lastAttack??-10)<CFG.attackCooldown)return;
      const n=this.npc;
      if(n.state==='down'||n.state==='gettingUp')return;
      p.lastAttack=t;this.anim(p,'shove',.45);
      const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz);
      if(d>CFG.attackRange)return '사장님에게 조금 더 가까이 가세요.';
      for(let s=.15;s<d;s+=.15)if(!openAt(p.x+dx*s/d,p.z+dz*s/d,.06))return;
      p.yaw=Math.atan2(dx,dz);
      p.stars=Math.min(5,p.stars+1);p.chaseEnd=t+CFG.escape;
      n.target=p.id;n.pacing=false;this.npcState('down');
      this.event('ownerDown',p,{stars:p.stars});return;
    }
    if(a==='stand'&&p.seat>=0){this.unseat(p);this.anim(p,'stand',.55);return;}
    if(a==='sit'&&p.seat<0){const s=Number.isInteger(msg.value)?seats[msg.value]:nearestSeat(p,[...this.players.values()]);
      if(!s||dist(p,s)>1.85||[...this.players.values()].some(v=>v.seat===s.id))return '빈 의자 가까이 다가가세요.';
      Object.assign(p,{x:s.x,z:s.z,yaw:s.yaw,seat:s.id});this.anim(p,'sit');return;}
    if(a==='relief'&&wc(p.x,p.z)&&p.drunk>=60){this.vomit(p);return;}
    if(a==='drink'&&p.glass){const item=drinks.find(d=>d[0]===p.glass);p.glass=null;p.drunk=clamp(p.drunk+CFG[item[2]],0,100);this.anim(p,'drink',.95);
      if(p.drunk===100){p.mode='pending';p.until=t+1;}return;}
    if(p.seat<0||p.mode==='pending')return;
    const table=this.tables[seats[p.seat].t];
    if(a==='order'){
      const d=drinks.find(d=>d[0]===msg.value);if(d){const empty=table.bottles.findIndex(b=>b.left===0);
        const bottle={type:d[0],open:false,left:CFG.servings};
        if(empty>=0)table.bottles[empty]=bottle;else if(table.bottles.length<4)table.bottles.push(bottle);else return '테이블의 병을 먼저 비워 주세요.';}
      else if(food.some(f=>f[0]===msg.value)){if(table.food.length>=2)return '안주 접시가 가득 찼어요.';table.food.push(msg.value);}else return;
      this.event('order',p,{value:msg.value});return;}
    if(a==='open'||a==='pour'||a==='give'){
      let b=table.bottles[Number(msg.bottle)||0];if(!b||!b.left)return '주문한 술병을 선택하세요.';
      if(a==='open'){if(!b.open){b.open=true;this.anim(p,'open',.5);}return;}
      let recipient=a==='give'?this.players.get(msg.value):p;
      if(!recipient||recipient.seat<0||seats[recipient.seat].t!==seats[p.seat].t||recipient.mode!=='idle')return;
      if(!b.open)return '먼저 병뚜껑을 여세요.';if(recipient.glass)return '이미 잔이 차 있어요.';
      b.left--;recipient.glass=b.type;this.anim(p,a,.75);return;}
    if(a==='cheers'){this.anim(p,'cheers',1.05);for(const v of this.players.values())if(v!==p&&v.seat>=0&&seats[v.seat].t===seats[p.seat].t&&v.mode==='idle'&&v.poseEnd<=t){v.pose='cheers';v.poseEnd=t+1.05;}}
  }
  npcState(state){this.npc.state=state;this.npc.age=0;this.navigation.delete(this.npc);}
  npcMove(target,dt,speed,n=this.npc){
    let nav=this.navigation.get(n);
    if(!nav||nav.next<=this.time){nav={path:pathTo(n,target),next:this.time+.65};this.navigation.set(n,nav);}
    let next=nav.path[0];if(!next)return;let dx=next[0]-n.x,dz=next[1]-n.z,d=Math.hypot(dx,dz),move=Math.min(d,speed*dt);
    if(d>.001){n.yaw=Math.atan2(dx,dz);stepBody(n,dx/d*move,dz/d*move,.215);}if(d<speed*dt+.015)nav.path.shift();}
  knockDown(p,n){
    this.unseat(p);const d=dist(p,n)||1,low=p.stars<=3;
    Object.assign(p,{mode:'hit',until:this.time+(low?CFG.hitTime:.45),immune:this.time+CFG.hitTime+CFG.protection,
      kx:4*(p.x-n.x)/d,kz:4*(p.z-n.z)/d,stars:low?0:p.stars});
    this.event('hit',p,{source:n.id||'owner'});
  }
  policeHit(p,n){
    this.unseat(p);
    if(p.stars===5){
      this.event('shot',p,{source:n.id,fromX:n.x,fromZ:n.z});this.players.delete(p.id);
      this.sleepers.delete(p.token);this.expelled.set(p.token,this.time+CFG.reconnect);
      this.onExpel?.(p);return;
    }
    p.mode='stunned';p.wakeAt=this.now()+CFG.stunSeconds*1000;p.pose='';p.input={x:0,z:0};p.step=0;
    this.event('tased',p,{source:n.id,fromX:n.x,fromZ:n.z});
  }
  tickBackup(dt,list){
    const level=list.reduce((max,p)=>Math.max(max,p.stars),0);
    for(const spec of responders){
      if(level<spec.tier){this.backup.delete(spec.id);continue;}
      let n=this.backup.get(spec.id);
      if(!n){n={...spec,yaw:0,state:'arrive',target:null,age:0,step:0};this.backup.set(n.id,n);}
      n.age+=dt;
      if(n.state==='arrive'&&n.age<1.4)continue;
      const police=spec.tier>=4;
      const eligible=p=>this.players.has(p.id)&&p.stars>=spec.tier&&(p.mode==='idle'||(police&&p.mode==='hit'));
      const target=list.filter(eligible).sort((a,b)=>b.stars-a.stars||dist(n,a)-dist(n,b))[0];
      if(!target){n.state='idle';n.step=0;n.target=null;continue;}
      if(n.target!==target.id){n.target=target.id;n.state='chase';n.age=0;this.navigation.delete(n);}
      const range=police?3.9:1.25;
      if(dist(n,target)>range||!clearPath(n,target)){
        n.state='chase';n.age=0;n.step=2;this.npcMove(target,dt,police?3.25:3.02,n);continue;
      }
      n.step=0;n.yaw=Math.atan2(target.x-n.x,target.z-n.z);
      const attack=police?(target.stars===5?'aimShot':'aimTaser'):'attack';
      if(n.state!==attack){n.state=attack;n.age=0;continue;}
      if(n.age<(police?1.05:.45))continue;
      if(police)this.policeHit(target,n);
      else if(this.time>=target.immune)this.knockDown(target,n);
      n.state='idle';n.age=0;
    }
  }
  tick(dt){this.time+=dt;const t=this.time,n=this.npc;n.age+=dt;
    for(const [token,v] of this.sleepers)if(v.until<t)this.sleepers.delete(token);
    for(const [token,until] of this.expelled)if(until<t)this.expelled.delete(token);
    this.marks=this.marks.filter(m=>m.end>t);
    for(const p of this.players.values()){
      if(p.mode==='stunned'){
        if(this.now()<p.wakeAt)continue;
        Object.assign(p,{mode:'idle',stars:0,wakeAt:0,immune:t+CFG.protection});this.anim(p,'recover',.55);
      }
      if(p.stars&&t>p.chaseEnd){p.stars--;p.chaseEnd=t+CFG.escape;this.event('escape',p);}
      if(p.poseEnd<=t)p.pose='';
      if(p.mode==='pending'&&t>=p.until)this.vomit(p);
      if((p.mode==='hit'||p.mode==='sick')&&t>=p.until){p.mode='idle';this.anim(p,'recover',.55);}
      if(p.mode==='hit'){stepBody(p,p.kx*dt,p.kz*dt);p.kx*=Math.exp(-7*dt);p.kz*=Math.exp(-7*dt);}
      p.step=0;if(p.seat>=0||p.mode!=='idle')continue;
      if(t-(p.input.at??0)<.8)walkBody(p,p.input,dt);
    }
    const list=[...this.players.values()];for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const a=list[i],b=list[j],d=dist(a,b);if(a.seat>=0||b.seat>=0||a.mode==='stunned'||b.mode==='stunned'||d>=.48||d<.001)continue;
      const s=(.48-d)*.22/d,dx=(a.x-b.x)*s,dz=(a.z-b.z)*s;stepBody(a,dx,dz);stepBody(b,-dx,-dz);}
    this.tickBackup(dt,list);
    if(n.state==='down'){
      if(n.age>=CFG.ownerDown)this.npcState('gettingUp');
      return;
    }
    if(n.state==='gettingUp'){
      if(n.age<CFG.ownerRecover)return;
      this.npcState(this.players.get(n.target)?.stars?'chase':'return');
    }
    let target=this.players.get(n.target);
    if(!target?.stars||target.mode==='stunned'){target=list.filter(p=>this.players.has(p.id)&&p.mode!=='stunned'&&p.stars&&t>=p.immune).sort((a,b)=>b.stars-a.stars||dist(n,a)-dist(n,b))[0];
      if(target){n.target=target.id;this.npcState('detect');this.event('anger',target);}
      else if(n.target){n.target=null;this.npcState('search');}}
    if(n.state==='search'&&n.age>1)this.npcState('return');
    if(n.state==='return'){if(dist(n,kitchen)<.34){this.npcState('idle');n.yaw=.2;}else this.npcMove(kitchen,dt,2.2);}
    if(!target){if(n.state==='idle'){const chores=[['cook',-.85,-3.9,-1.30],['wipe',-.8,-2.5,Math.PI/2],['sweep',-.8,-.3,.32]],task=chores[Math.floor(t/12)%3];n.task=task[0];const goal={x:task[1],z:task[2]};n.pacing=dist(n,goal)>.32;if(n.pacing)this.npcMove(goal,dt,1.23);else n.yaw=task[3];}return;}
    if(n.state==='detect'&&n.age>.42)this.npcState('angry');else if(n.state==='angry'&&n.age>.72)this.npcState('chase');
    else if(n.state==='chase'){if(dist(n,target)<1.28&&target.mode==='idle'&&t>=target.immune)this.npcState('attack');else this.npcMove(target,dt,2.8+.3*target.stars);}
    else if(n.state==='attack'&&n.age>.32){
      if(dist(n,target)<1.6&&target.mode==='idle'&&t>=target.immune&&clearPath(n,target))this.knockDown(target,n);
      this.npcState('chase');}
  }
  input(p,m){
    if(!Number.isFinite(m.x)||!Number.isFinite(m.z))return;
    const seq=Number.isSafeInteger(m.moveSeq)&&m.moveSeq>0?m.moveSeq:0;
    if(seq&&seq<=(p.input.seq||0))return;
    p.input={x:clamp(m.x,-1,1),z:clamp(m.z,-1,1),run:!!m.run,seq,at:this.time};
  }
  snapshot(){return {type:'state',time:+this.time.toFixed(2),players:[...this.players.values()].map(p=>({id:p.id,name:p.name,look:p.look,x:+p.x.toFixed(3),z:+p.z.toFixed(3),yaw:+p.yaw.toFixed(3),seat:p.seat,glass:p.glass,drunk:p.drunk,stars:p.stars,mode:p.mode,stunLeft:p.mode==='stunned'?Math.max(0,Math.ceil((p.wakeAt-this.now())/1000)):undefined,pose:p.pose,step:p.step,moveSeq:p.input.seq||0,moveAt:+(p.input.at||0).toFixed(3)})),tables:this.tables,npc:this.npc,backup:[...this.backup.values()],marks:this.marks};}
}
