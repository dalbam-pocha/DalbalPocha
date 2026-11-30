export const CFG = { hz:20, snapshotHz:10, cap:16, walk:2.75, run:4.65, radius:.26,
  soju:15, beer:8, servings:7, sickTime:1.65, hitTime:1.9, protection:4, escape:38, reconnect:180,
  attackRange:1.6, attackCooldown:.75, ownerDown:2.2, ownerRecover:.65, stunSeconds:30 };
export const responders=[
  {id:'staff1',name:'직원 1',tier:2,look:5,x:-4.8,z:4.4},
  {id:'staff2',name:'직원 2',tier:3,look:6,x:3.8,z:-3.4},
  {id:'police1',name:'경찰 1',tier:4,look:7,x:-3.8,z:7.65},
  {id:'police2',name:'경찰 2',tier:5,look:8,x:4.1,z:7.55}
];
export const outfits = ['직장인','대학생','등산객','단골손님'];
export const drinks = [
  ['dal','달이슬','soju','#397e54','#ece7cc'],['dew','새벽결','soju','#6299a5','#d6e9e5'],
  ['pine','솔잎주','soju','#39764d','#bbdcb1'],['white','하얀달','soju','#9cbbb0','#e8e7e3'],
  ['wave','파도맥주','beer','#885024','#337498'],['green','숲맥주','beer','#426949','#6baa5c'],
  ['gold','금빛맥','beer','#a46928','#ebbc56'],['cloud','구름맥','beer','#814b2d','#ddd6c3'],
  ['night','밤바람','beer','#935b30','#345677']];
export const food = [['soup','꼬치 어묵탕'],['egg','두툼 계란말이'],['nuts','볶은 땅콩']];
// Interior measurements in metres. The kitchen stays against the back wall.
export const floor={left:-6.09,right:4.14,back:-4.8,front:3.81};
export const roofEdges={left:floor.left-.25,right:floor.right+.26,back:floor.back-.24,front:floor.front+.22};
export const tables = [[-3.07,1.68],[1.51,1.68],[-3.07,-2.23],[1.51,-2.23]].map(([x,z],i)=>({x,z,i}));
export const seats = tables.flatMap(t=> Array.from({length:4},(_,i)=>{
  const a=(i+.5)*Math.PI/2, dx=Math.sin(a), dz=Math.cos(a);
  return {id:t.i*4+i,t:t.i,x:t.x+dx*1.08,z:t.z+dz*1.08,yaw:Math.atan2(-dx,-dz),dx,dz};
}));
export const bounds={x1:floor.left-3.15,x2:floor.right+5.2,z1:-4.85,z2:8.7};
export const inside=(x,z)=>x>floor.left&&x<floor.right&&z>floor.back&&z<floor.front;
export const restroomX=floor.right+3.05;
export const wc=(x,z)=>x>restroomX-1.4&&x<restroomX+1.4&&z>-4.58&&z<-1.55;
export const sideOpening=-.6;
export const bulbRows=[tables[0].z+.87,tables[2].z-.29];
export const bulbX=i=>floor.left+1.03+i*(floor.right-floor.left-2.28)/3;
export const entranceBulbX=u=>roofEdges.left+.18+u*(roofEdges.right-roofEdges.left-.36);
export const kitchen={x:-.65,z:-4.1};
export const boxes=[
  [floor.left-.07,floor.left+.07,floor.back-.08,floor.front],
  [floor.left-.03,floor.right+.05,floor.back-.15,floor.back],
  [floor.right-.08,floor.right+.06,floor.back-.07,sideOpening],
  [-5.3,-1.55,-4.8,-4.05],[1.98,3.45,-4.8,-3.8],
  [restroomX-1.59,restroomX-1.42,-4.75,-1.4],[restroomX+1.43,restroomX+1.59,-4.75,-1.4],
  [restroomX-1.55,restroomX+1.53,-4.8,-4.62],[restroomX-1.55,restroomX-.82,-1.58,-1.4],
  [restroomX+.83,restroomX+1.53,-1.58,-1.4],[restroomX-1.25,restroomX-.22,-4.5,-3.68],
  [floor.left-2.25,floor.left-.70,.5,2.15],[floor.right+.48,floor.right+1.22,floor.front-.72,floor.front+.02]
];
export function openAt(x,z,r=CFG.radius){
  if(x<bounds.x1+r||x>bounds.x2-r||z<bounds.z1+r||z>bounds.z2-r) return false;
  if(boxes.some(([a,b,c,d])=> x>a-r&&x<b+r&&z>c-r&&z<d+r))return false;
  if(tables.some(t=>Math.hypot(x-t.x,z-t.z)<.82+r))return false;
  return !seats.some(s=>Math.hypot(x-s.x,z-s.z)<.27+r);
}
export function stepBody(p,dx,dz,r=CFG.radius){
  if(openAt(p.x+dx,p.z,r)) p.x+=dx;
  if(openAt(p.x,p.z+dz,r)) p.z+=dz;
}
export function walkBody(p,input,dt){
  const length=Math.hypot(input.x,input.z);
  p.step=length?(input.run?2:1):0;
  if(!length)return;
  p.yaw=Math.atan2(input.x,input.z);
  const distance=dt*(input.run?CFG.run:CFG.walk)/length;
  stepBody(p,input.x*distance,input.z*distance);
}
export const stage=n=>n>=80?'위험':n>=60?'만취':n>=30?'알딸딸':'멀쩡';
export const nearestSeat=(p,players)=>seats.filter(s=>!players.some(v=>v.seat===s.id)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];

