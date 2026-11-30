import {T,group,mat,mesh,egg,shadow,canvasTex,geo} from './geometry.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createActor,loadActors,poseActor,holdingCup} from './actor.js';
import {bottle,dish,glass} from './props.js';
import {LocalMovement} from './local-movement.mjs';
import {tables,seats,inside,wc,floor,roofEdges,restroomX,bulbRows,bulbX,entranceBulbX,kitchen} from '../shared/world.mjs';
let start=performance.now();
function discard(g){g.removeFromParent();g.traverse(o=>{if(o.material?.map&&o.material.userData.disposable){o.material.map.dispose();o.material.dispose();o.geometry.dispose();}});}
export async function loadEnvironment(){
 const gltf=await new GLTFLoader().loadAsync('./assets/alley.glb'),env={root:gltf.scene};
 env.root.traverse(o=>{if(o.userData.pochaRole)env[o.userData.pochaRole]=o;});return env;
}
export class View{
 constructor(canvas,environment){
  this.canvas=canvas;this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFSoftShadowMap;this.r.shadowMap.autoUpdate=false;this.r.shadowMap.needsUpdate=true;
  this.r.setPixelRatio(Math.min(devicePixelRatio,1.6));this.r.outputColorSpace=T.SRGBColorSpace;this.r.toneMapping=T.ACESFilmicToneMapping;this.r.toneMappingExposure=1.04;
  this.world=new T.Scene();this.world.background=new T.Color('#25364c');this.world.fog=new T.FogExp2('#354864',.028);
  this.cam=new T.PerspectiveCamera(39,1,.08,105);this.world.add(new T.HemisphereLight('#cddcf3','#8e776c',.99));
  let sun=new T.DirectionalLight('#ffdbac',1.33);sun.position.set(-8,13,8);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.2,far:37});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00026;sun.shadow.normalBias=.018;sun.shadow.intensity=.62;this.world.add(sun);
  let moon=new T.DirectionalLight('#94b8f2',.94);moon.position.set(8,8,-8);this.world.add(moon);
  const light=(x,y,z,c,v,dist)=>{let l=new T.PointLight(c,v,dist,1.8);l.position.set(x,y,z);this.world.add(l);};
  light(-1.45,2.12,floor.front+.30,'#ffbd75',7,6.6);light(tables[0].x,2.42,tables[0].z+.55,'#ffb556',12,8);light(tables[3].x,2.41,tables[3].z+.60,'#ffbf69',10,8);light(restroomX,2,-3,'#b6e6ff',5,4);
  this.env=environment;this.world.add(this.env.root);this.env.fixed.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.receiveShadow=true;o.castShadow=o.geometry.type!=='PlaneGeometry';}});
  this.glows=group(this.world,'Light_halos');let glow=canvasTex(64,64,(c)=>{let g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,229,156,.68)');g.addColorStop(.23,'rgba(255,186,99,.33)');g.addColorStop(1,'rgba(255,155,65,0)');c.fillStyle=g;c.fillRect(0,0,64,64);});
  const halo=new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  for(const z of bulbRows)for(let i=0;i<4;i++){let s=new T.Sprite(halo);s.position.set(bulbX(i),2.39+Math.abs(i-1.5)*.083,z);s.scale.setScalar(.77);this.glows.add(s);}
  this.frontHalos=group(this.glows,'Entrance_glow');for(let i=1;i<10;i++){const u=i/10,s=new T.Sprite(halo);s.position.set(entranceBulbX(u),2.44-.25*Math.sin(u*Math.PI),roofEdges.front+.16);s.scale.setScalar(.53);this.frontHalos.add(s);}
  const disk=canvasTex(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,189,114,.54)');g.addColorStop(.55,'rgba(255,179,101,.29)');g.addColorStop(1,'rgba(255,175,90,0)');c.fillStyle=g;c.fillRect(0,0,128,128);});
  for(let [x,z,w,d] of [[-1,.55,13.4,10],[.2,floor.front+.2,10,4],[floor.left-.85,floor.front+.3,3.7,4]]){let s=mesh(this.world,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:disk,opacity:.22,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),x,.022,z);s.rotation.x=-Math.PI/2;}
  this.fadables=[];for(const g of [this.env.roof]){const unique=new Map();g.traverse(o=>{if(!o.isMesh)return;if(!unique.has(o.material)){let m=o.material.clone();m.userData.alpha=m.opacity;unique.set(o.material,m);this.fadables.push(m);}o.material=unique.get(o.material);});}
  this.fade=1;this.focus=new T.Vector3();this.orbit=.32;this.elevation=Math.atan2(.62,.84);this.zoom=7.3;this.drag=null;
  canvas.onpointerdown=e=>{
   if(!this.state||!e.isPrimary||e.button!==0)return;
   this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
   const drag=this.drag;if(!drag||e.pointerId!==drag.id)return;
   this.orbit-=(e.clientX-drag.x)*.008;
   this.elevation=T.MathUtils.clamp(this.elevation+(e.clientY-drag.y)*.006,.14,1.32);
   drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(this.drag?.id===e.pointerId)this.drag=null;
  };
  canvas.onwheel=e=>{e.preventDefault();this.zoom=T.MathUtils.clamp(this.zoom+e.deltaY*.008,4.6,12);};
  this.people=new Map();this.tableGroups=[];this.tableKeys=[];this.tableCups=[];this.actorLayer=group(this.world,'Cast');this.state=null;this.tagLayer=document.getElementById('tags');
  this.particles=[];this.marks=group(this.world,'Confetti_marks');this.markKey='';
  this.steamMat=new T.MeshBasicMaterial({color:'#e8d8bf',transparent:true,opacity:.23,depthWrite:false});
  this.steam=Array.from({length:8},(_,i)=>{const o=egg(this.world,0,0,0,.05,.07,.05,this.steamMat);return o;});
  this.fxMesh=geo('fxchip',()=>new T.IcosahedronGeometry(1,0));this.fxMats=['#aaca71','#dda84f','#fff0af','#b79c83'].map(c=>mat(c));
  for(let i=0;i<96;i++){let o=mesh(this.world,this.fxMesh,this.fxMats[i%4]);o.visible=false;this.particles.push({o,life:0});}
  this.clock=0;this.frameMs=[];this.last=performance.now();this.movement=new LocalMovement();this.msgs=new Map();
 }
 async init(){
  await loadActors();
  this.lobby=[{id:'one',look:0,x:-1.91,z:floor.front+.75,yaw:.53,seat:-1},
   ...[[3,1],[4,2],[8,3]].map(([seat,look])=>{const {x,z,yaw}=seats[seat];return {id:'guest'+look,seat,look,x,z,yaw};})];
  for(const p of this.lobby)this.add(p.id,p.look);
  this.owner=this.add('owner',4);this.selected=0;
  this.drawTables(tables.map((t,i)=>({bottles:[{type:i%2?'gold':'dal',left:5,open:true},{type:'green',left:7,open:false}],food:[i%2?'egg':'soup','nuts']})));
  this.resize();this.camera(1,true);this.readyMs=performance.now()-start;this.update();return this;
 }
 resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(this.width===w&&this.height===h)return;this.width=w;this.height=h;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();}
 add(id,look){const a=createActor(look,look===4);this.actorLayer.add(a.root);a.shadow=shadow(this.actorLayer,0,0,1.24,.9,.38,.032);a.label=document.createElement('span');a.label.className='nametag';this.tagLayer.append(a.label);this.people.set(id,a);return a;}
 remove(id){let a=this.people.get(id);if(a){a.label.remove();a.shadow.removeFromParent();discard(a.root);this.people.delete(id);}}
 select(n){this.selected=n;if(this.lobby&&this.lobby[0].look!==n){this.remove('one');this.lobby[0].look=n;this.add('one',n);}}
 updateState(s,id){if(!this.state){for(const p of this.lobby)this.remove(p.id);this.tableKeys=[];this.focus.set(s.players.find(p=>p.id===id)?.x||0,1,3);}
  this.state=s;this.id=id;const local=s.players.find(p=>p.id===id);
  if(local)this.movement.accept(local,s.time,performance.now());
  const ids=new Set([...s.players,...(s.backup||[])].map(p=>p.id));for(const key of [...this.people.keys()])if(key!=='owner'&&!ids.has(key))this.remove(key);
  this.drawTables(s.tables);
  const lifted=new Set(s.players.filter(p=>p.seat>=0&&holdingCup(p)).map(p=>p.seat));
  this.tableCups.forEach((cup,seat)=>{cup.visible=!lifted.has(seat);});
  const mk=s.marks.map(m=>m.end).join();if(mk!==this.markKey){this.markKey=mk;this.marks.clear();
  for(const m of s.marks)for(let i=0;i<9;i++){let a=i*2.4;egg(this.marks,m.x+.09*Math.sqrt(i)*Math.cos(a),.024,m.z+.084*Math.sqrt(i)*Math.sin(a),.078,.014,.063,this.fxMats[i%3?0:1]);}}}
 drawTables(rows){rows.forEach((t,i)=>{const key=JSON.stringify(t);if(key===this.tableKeys[i])return;this.tableKeys[i]=key;
  if(this.tableGroups[i])discard(this.tableGroups[i]);let g=group(this.world,'Served_table',tables[i].x,.963,tables[i].z);this.tableGroups[i]=g;
  t.bottles.forEach((b,j)=>bottle(g,-.28+j*.186,0,-.38,b.type,b.open,b.left));
  t.food.forEach((f,j)=>{let d=dish(g,(j-.5)*.51,0,.07,f);d.scale.setScalar(.88);});
  for(let j=0;j<4;j++){const a=(j+.5)*Math.PI/2;this.tableCups[i*4+j]=glass(g,.54*Math.sin(a),0,.54*Math.cos(a));}
 });}
 event(e){const a=this.people.get(e.id);if(['chat','emote'].includes(e.type))this.msgs.set(e.id,{v:e.value,end:this.clock+3.4});
  if((e.type==='tased'||e.type==='shot')&&Number.isFinite(e.fromX)){
   const zap=e.type==='tased',start=new T.Vector3(e.fromX,1.15,e.fromZ),end=new T.Vector3(e.x,.95,e.z);
   const points=[start];if(zap)for(let j=1;j<6;j++){const v=start.clone().lerp(end,j/6);v.y+=(j%2?.13:-.13);points.push(v);}points.push(end);
   const line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:zap?0x99e9ff:0xffc77a}));
   this.world.add(line);setTimeout(()=>{line.removeFromParent();line.geometry.dispose();line.material.dispose();},zap?240:120);
  }
  if(['sick','anger','hit','cheers','pour','give'].includes(e.type)){let x=a?.root.position.x??e.x,z=a?.root.position.z??e.z;
  let count=e.type==='sick'?26:e.type==='hit'?23:9;for(let j=0;j<count;j++){let v=this.particles.find(v=>v.life<=0);if(!v)break;
  v.life=.55+Math.random()*.55;v.o.visible=true;v.o.material=this.fxMats[e.type==='sick'?0:e.type==='hit'?j%3:2];v.o.scale.setScalar(.029+Math.random()*.042);
  v.o.position.set(x,.85+Math.random()*.57,z);v.vx=(Math.random()-.5)*2;v.vy=1.2+Math.random()*1.4;v.vz=(Math.random()-.5)*2;}}}
 camera(dt,instant=false){let cam=this.cam,aspect=cam.aspect;
  if(!this.state){let t=this.clock*.065;const narrow=aspect<1.2;
   this.focus.set(narrow?-.8:-2.22,1.28,narrow?1.55:1.68);
   const d=narrow?16.8:16.2;cam.position.set(this.focus.x+(.362+.018*Math.sin(t))*d, this.focus.y+d*.355,this.focus.z+d*.87);
   cam.fov=narrow?48:41;cam.setViewOffset(this.width,this.height,narrow?0:-this.width*.093,narrow?this.height*.18:0,this.width,this.height);
  }else{cam.clearViewOffset();let me=this.state.players.find(p=>p.id===this.id);if(!me)return;const a=this.people.get(me.id),at=a?.root.position||me,seat=me.seat>=0?tables[seats[me.seat].t]:null;
   let target=new T.Vector3(seat?seat.x:at.x,seat?.i>=0?.70:.98,seat?seat.z:at.z);this.focus.lerp(target,1-Math.exp(-8*dt));
   const azimuth=seat?this.orbit+seats[me.seat].yaw+.28:this.orbit;
   const inWC=wc(at.x,at.z),horizontal=Math.cos(this.elevation);
   let d=inWC?Math.min(4.25,this.zoom):seat?Math.min(this.zoom,5.25):this.zoom;
   const dir=new T.Vector3(Math.sin(azimuth)*horizontal,Math.sin(this.elevation),Math.cos(azimuth)*horizontal);
   // Camera collision for solid alley and bathroom walls, with open-roof interior view.
   for(let k=.7;k<d;k+=.18){let q=this.focus.clone().addScaledVector(dir,k);
    if((q.y<6.95&&[[8.5,3.42],[-7.65,-2.4],[floor.left-1.38,floor.front+.22]].some(([x,z])=>Math.hypot(q.x-x,q.z-z)<.4))||(q.z<-5.68&&q.y<8)||(q.x>restroomX-1.61&&q.x<restroomX+1.62&&q.z>-4.78&&q.z<-1.38&&q.y<2.48&&(Math.abs(q.x-(restroomX-1.52))<.12||Math.abs(q.x-(restroomX+1.51))<.12||Math.abs(q.z+4.69)<.12))){d=Math.max(1.35,k-.2);break;}}
   const dest=this.focus.clone().addScaledVector(dir,d);cam.position.lerp(dest,instant?1:1-Math.exp(-7*dt));cam.fov=42;
   let fade=inside(at.x,at.z)||at.z<floor.front+1.15&&at.x>floor.left-.33&&at.x<floor.right+.3||at.z<floor.front&&cam.position.z<floor.front+.4||Math.cos(this.orbit)<.4?.025:1;
   this.fade=T.MathUtils.lerp(this.fade,fade,1-Math.exp(-8*dt));const hidden=this.fade<.055;
   this.env.roof.visible=!hidden;this.frontHalos.visible=this.fade>.80;
   this.env.walls.children.forEach((wall,i)=>{wall.visible=fade===1||!(i===0?cam.position.z<floor.back+.33:i===1?cam.position.x<floor.left+.22:cam.position.x>floor.right-.23);});
   this.env.front.visible=!inWC;
   for(const m of this.fadables){let transparent=this.fade<.986||m.userData.alpha<1;if(m.transparent!==transparent){m.transparent=transparent;m.needsUpdate=true;}m.opacity=m.userData.alpha*this.fade;m.depthWrite=!transparent;}}
  cam.lookAt(this.focus);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 }
 update=()=>{let now=performance.now(),interval=now-this.last,dt=Math.min(.04,interval/1000);this.last=now;this.clock+=dt;this.resize();
  if(!document.hidden&&interval>0){this.frameMs.push(interval);if(this.frameMs.length>240)this.frameMs.shift();}
  const players=this.state?.players||this.lobby;
  const npc=this.state?.npc||{...kitchen,yaw:.14,state:'idle'};
  const cast=[...players,...(this.state?.backup||[]),{...npc,id:'owner',name:'사장님',look:4,seat:-1,step:['return','chase'].includes(npc.state)?2:npc.state==='idle'&&npc.pacing?1:0}];
  for(const p of cast){
   const local=p.id===this.id?this.movement.sample(now):null;
   let a=this.people.get(p.id)||this.add(p.id,p.look);poseActor(a,local||p,dt,this.clock,!!local&&local.seat<0&&local.mode==='idle');
   a.shadow.position.x=a.root.position.x;a.shadow.position.z=a.root.position.z;
  }
  this.camera(dt);
  if(this.state){for(const p of cast){let a=this.people.get(p.id),v=a.root.position.clone();v.y+=p.seat>=0?1.86:2.12;v.project(this.cam);const bubble=this.msgs.get(p.id);
   let txt=bubble?.end>this.clock?bubble.v:p.id==='owner'&&['angry','chase','attack'].includes(npc.state)?'💢 사장님':p.name;
   a.label.textContent=p.state==='aimShot'?p.name+' · 실탄 조준':p.state==='aimTaser'?p.name+' · 테이저 조준':txt||'';a.label.className='nametag'+(p.id===this.id?' mine':'')+(bubble?.end>this.clock?' speech':'');a.label.hidden=v.z>1||v.z<0||Math.abs(v.x)>1||Math.abs(v.y)>1;
   a.label.style.transform='translate('+((v.x*.5+.5)*this.width)+'px,'+((-.5*v.y+.5)*this.height)+'px) translate(-50%,-100%)';}}
  for(let i=0;i<this.steam.length;i++){const o=this.steam[i],f=(this.clock*.39+i/this.steam.length)%1;o.position.set(-3.78+.11*Math.sin(i*4+f*3),1.55+f*.68,-4.4+.08*Math.cos(i));o.scale.setScalar(.025+.067*Math.sin(f*Math.PI));}
  for(const p of players){const a=this.people.get(p.id);if(!a)continue;
   const dizzy=p.drunk>=60||p.mode==='hit';if(dizzy&&!a.dizzy){a.dizzy=group(a.root,'Dizzy_stars',0,1.99,0);for(let i=0;i<3;i++){let st=mesh(a.dizzy,this.fxMesh,this.fxMats[2],Math.sin(i*2.094)*.29,.035*(i%2),Math.cos(i*2.094)*.29);st.scale.set(.054,.076,.042);}}
   if(a.dizzy){a.dizzy.visible=dizzy;a.dizzy.rotation.y=this.clock*2.6;a.dizzy.position.y=p.mode==='hit'?.9:1.99;}}
  for(const v of this.particles){if(v.life<=0)continue;v.life-=dt;v.o.position.x+=v.vx*dt;v.o.position.y+=v.vy*dt;v.o.position.z+=v.vz*dt;v.vy-=5.2*dt;v.o.rotation.x+=dt*3;if(v.life<=0||v.o.position.y<.03){v.life=0;v.o.visible=false;}}
  this.r.render(this.world,this.cam);this.onFrame?.();this.raf=requestAnimationFrame(this.update);}
 stats(){let f=this.frameMs.filter(v=>v<5000).slice().sort((a,b)=>a-b),mean=f.reduce((a,b)=>a+b,0)/f.length;
 return {samples:f.length,fps:+(1000/mean).toFixed(1),meanFrameMs:+mean.toFixed(2),p95FrameMs:+(f[Math.floor(f.length*.95)]||0).toFixed(2),drawCalls:this.r.info.render.calls,triangles:this.r.info.render.triangles,geometries:this.r.info.memory.geometries,textures:this.r.info.memory.textures,jsHeapMiB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,initialSceneMs:Math.round(this.readyMs),width:this.r.domElement.width,height:this.r.domElement.height};}
}

