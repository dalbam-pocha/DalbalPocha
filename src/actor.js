import {T,group,mat,mesh,box,egg,cyl,lathe,torus,rod,shadow} from './geometry.js';
import {glass,bottle,broom} from './props.js';
import {drinks} from '../shared/world.mjs';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
let base;const cache=new Map(),toastPose=new Map();
export const holdingCup=p=>!['open','pour','give'].includes(p.pose)&&(!!p.glass||p.pose==='drink'||p.pose==='cheers');
export async function loadActors(url='./assets/jelly.glb'){
 base=await new GLTFLoader().loadAsync(url);
 const clip=T.AnimationClip.findByName(base.animations,'Cheers');
 for(const track of clip.tracks){
  const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name);
  if(propertyName==='quaternion')toastPose.set(nodeName,new T.Quaternion().fromArray(track.createInterpolant().evaluate(clip.duration*.5)));
 }
}
const palettes=[
 ['#efbb94','#eee6cf','#374658','#493e35'],['#ecb18a','#e4a14b','#455d73','#e4dbc2'],
 ['#d39b74','#76a291','#615b50','#494b42'],['#e4a681','#839ca8','#4c4e59','#7c5040'],
 ['#e4a87f','#b76762','#4f5654','#49483e'],
 ['#dca57e','#c58e58','#514b4a','#393535'],['#f0bd94','#8cb0a3','#4d5752','#3e3c37'],
 ['#e9af8c','#506681','#303c50','#303342'],['#ca9679','#455a79','#28374a','#343441']];
function colored(body,look){
 if(!cache.has(look)){let g=body.geometry.clone(),uv=g.attributes.uv,a=g.attributes.color,cs=palettes[look].map(c=>new T.Color(c));
 for(let i=0;i<a.count;i++){const c=cs[Math.min(3,Math.round(uv.getX(i)*4))];a.setXYZ(i,c.r,c.g,c.b);}cache.set(look,g);}body.geometry=cache.get(look);
}
function shape(g,xy,material,z=.22){let s=new T.Shape();s.moveTo(...xy[0]);xy.slice(1).forEach(p=>s.lineTo(...p));s.closePath();return mesh(g,new T.ExtrudeGeometry(s,{depth:.014,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.007,bevelThickness:.007}),material,0,0,z);}
export function createActor(look=0,npc=false){
 if(npc)look=4;let root=new T.Group();root.name=npc?'Pocha_owner':'Jelly_'+look;
 let rig=group(root,'Spring_controller'),model=clone(base.scene);rig.add(model);
 let bones={},body;model.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isSkinnedMesh){body=o;colored(o,look);o.frustumCulled=false;}});
 const head=bones.Head,chest=bones.Chest,coat=bones.Spine;
 const hair=look===2?'#544b42':look===4?'#4a3b35':'#3f3937';
 const cap=egg(head,0,.418,-.016,.31,.176,.271,hair);cap.rotation.x=-.23;cap.visible=look!==1&&look!==2;
 if(look===1||look===2){egg(head,0,.444,-.017,.33,.16,.29,look===1?'#386979':'#91845b');let brim=egg(head,0,.422,.22,look===1?.265:.376,.044,look===1?.213:.212,look===1?'#315b68':'#8a784d');brim.rotation.x=.11;
 if(look===1)box(head,0,.49,.249,.084,.059,.012,'#ecd4a2',.006);}
 else if(look===4){for(let i=0;i<12;i++){let a=i*2.399;egg(head,.236*Math.cos(a),.388+.06*Math.sin(i*1.3),.204*Math.sin(a),.094,.096,.098,hair);}egg(head,0,.43,-.264,.147,.134,.136,hair);}
 else{for(let j=0;j<3;j++){let bang=egg(head,(j-1)*.122,.389+(j-1)*.022,.196,.146,.071,.080,hair);bang.rotation.z=-.32;}}
 let eyes=[];for(const s of [-1,1]){eyes.push(egg(head,s*.108,.249,.282,.024,.034,.017,'#342f30'));
 if(look===0){torus(head,s*.105,.252,.313,.071,.009,'#484640');}
 }
 if(look===0){rod(head,[-.035,.253,.316],[.035,.253,.316],.008,'#484640');
 shape(chest,[[-.158,.136],[-.015,.105],[-.074,-.003]],'#faf1d7',.224);
 shape(chest,[[.158,.136],[.015,.105],[.074,-.003]],'#faf1d7',.224);
 shape(chest,[[-.032,.081],[.035,.081],[.024,.024],[.071,-.175],[.031,-.238],[-.021,-.179],[-.012,.028]],'#a95543',.301);
 box(coat,-.19,.264,.248,.095,.094,.016,'#d5cdb7',.01);}
 if(look===1){let hood=torus(chest,0,.106,0,.226,.068,'#b88241',true);hood.scale.set(1.16,.9,1);
 for(const s of [-1,1])rod(chest,[s*.088,.096,.19],[s*.085,-.039,.245],.008,'#f2dfb3');
 box(coat,0,-.012,.274,.252,.084,.017,'#cc9149',.025);}
 if(look===2){for(const s of [-1,1]){shape(chest,[[s*.119,.136],[s*.244,.096],[s*.269,-.158],[s*.065,-.184]],'#546e57',.266);
 box(coat,s*.167,.043,.278,.108,.077,.017,'#a9ac76',.018);}rod(chest,[0,.084,.24],[0,-.267,.28],.011,'#c5b980');}
 if(look===3){let band=torus(head,0,.374,.009,.295,.038,'#ad5348',true);band.scale.z=.91;
 for(let i=0;i<2;i++){let tail=egg(head,.274,.322-i*.04,-.038-i*.07,.052,.112,.041,'#ad5348');tail.rotation.z=.45+i*.24;}
 shape(chest,[[-.13,.145],[0,.07],[.113,.145],[.04,-.006],[-.02,-.034]],'#e5d9ba',.245);}
 if(look===4){root.scale.set(1.13,1.06,1.13);shape(chest,[[-.16,.104],[.16,.104],[.247,-.15],[.272,-.398],[-.26,-.398],[-.23,-.15]],'#587f72',.259);
 for(let j=0;j<9;j++){let x=(j%3-1)*.115,y=.015-Math.floor(j/3)*.123;for(let k=0;k<5;k++)egg(chest,x+Math.sin(k*1.257)*.016,y+Math.cos(k*1.257)*.016,.285,.014,.014,.005,'#d9bc8c');}}
 if(look===5||look===6){
  const apron=look===5?'#934e42':'#3e685e';
  shape(chest,[[-.13,.11],[.13,.11],[.25,-.16],[.24,-.38],[-.24,-.38],[-.25,-.16]],apron,.27);
  box(chest,.10,-.12,.293,.12,.077,.015,'#e6d4a6',.01);
  const band=torus(head,0,.38,0,.30,.028,apron,true);band.scale.z=.9;
 }
 if(look>=7){
  egg(head,0,.46,-.005,.34,.13,.31,'#233448');egg(head,0,.395,.22,.275,.031,.18,'#192b3d');
  box(head,0,.46,.281,.085,.066,.018,'#efc366',.015);
  box(chest,-.13,.04,.25,.083,.095,.02,'#efc366',.014);
  for(const s of [-1,1])box(chest,s*.20,.13,.15,.09,.033,.115,'#c4c9d0',.007);
 }
 let blush=[];for(const s of [-1,1])blush.push(egg(head,s*.203,.177,.232,.050,.020,.008,'#dc8173'));
 let hand=group(bones.RHand,'Grip_socket',-.011,-.053,.085);let cup=glass(hand,0,-.03,.04),held=bottle(hand,0,0,0,'dal',true,5,false);
 cup.scale.setScalar(1.28);
 const liquid=cyl(cup,0,.052,0,.05,.04,.073,'#c0d2b3');liquid.visible=false;
 let br,ladle;if(npc){br=broom(hand);br.rotation.z=.27;br.rotation.x=-.5;ladle=group(hand,'Soup_ladle');rod(ladle,[0,-.05,0],[0,-.24,.22],.014,'#b8c4bd');egg(ladle,0,-.265,.25,.075,.027,.08,'#b8c4bd');}
 if(look>=7){box(hand,0,-.025,.095,.10,.12,.24,'#344155',.025);box(hand,0,.04,.10,.07,.026,.12,'#e9bd67',.006);}
 let stream=rod(hand,[.14,.024,.022],[.13,-.19,.025],.012,mat('#c3dfc2',{transparent:true,opacity:.72}));stream.visible=false;cup.visible=held.visible=false;
 const ik=group(root,'Seat_IK_target',0,.50,0);ik.visible=false;
 const rag=Object.fromEntries(['Head','LArm','RArm','LForearm','RForearm','LThigh','RThigh','LShin','RShin'].map(k=>[k,{x:0,z:0,vx:0,vz:0}]));
 const previous=Object.fromEntries(Object.keys(bones).map(k=>[k,new T.Quaternion()]));
 return {root,rig,rag,br,ladle,stream,previous,grip:hand,wasHit:false,b:bones,blush,eyes,cup,liquid,held,look,angle:0,pitch:0,roll:0,vpitch:0,vroll:0,seatBlend:0,walkBlend:0,fall:0,fallV:0,phase:Math.random()*5,oldX:0,oldZ:0,initialized:false};
}
const damp=(a,b,s,dt)=>T.MathUtils.lerp(a,b,1-Math.exp(-s*dt));
export function poseActor(a,p,dt,t,directPosition=false){
 const b=a.b,dr=(p.drunk||0)/100,sit=p.seat>=0,npc=a.look===4;
 for(const [key,bone] of Object.entries(b))a.previous[key].copy(bone.quaternion);
 const step=p.step||0,action=p.pose||'',hit=p.mode==='hit'||p.mode==='stunned'||npc&&p.state==='down',sick=p.mode==='sick',walk=step>0;
 if(!a.initialized){a.root.position.set(p.x||0,0,p.z||0);a.angle=p.yaw||0;a.initialized=true;}
 const desired=p.yaw||0,turn=Math.atan2(Math.sin(desired-a.angle),Math.cos(desired-a.angle));
 a.angle+=turn*(1-Math.exp(-10*dt));let cx=a.root.position.x,cz=a.root.position.z;
 a.root.position.x=directPosition?p.x:damp(cx,p.x||0,18,dt);a.root.position.z=directPosition?p.z:damp(cz,p.z||0,18,dt);a.root.rotation.y=a.angle;
 a.seatBlend=damp(a.seatBlend,sit?1:0,9,dt);a.walkBlend=damp(a.walkBlend,walk?1:0,7,dt);let ss=a.seatBlend,m=a.walkBlend;
 a.phase+=dt*(step===2?10.6:7.1)*(1+.12*Math.sin(t*3)*dr);let s=Math.sin(a.phase),c=Math.cos(a.phase);
 let speed=((a.root.position.x-cx)*Math.sin(a.angle)+(a.root.position.z-cz)*Math.cos(a.angle))/Math.max(.001,dt);
 let pitch=Math.min(.23,speed*.052)+.028*Math.sin(t*2.1+a.phase*.1)+dr*.14+(sick?.94:0)+(p.drunk>=80?.18:0);
 let roll=-turn*.13+m*s*.084+Math.sin(t*(2.2+dr)+a.phase*.1)*dr*.21;
 a.vpitch+=(95*(pitch-a.pitch)-13*a.vpitch)*dt;a.vroll+=(85*(roll-a.roll)-11*a.vroll)*dt;a.pitch+=a.vpitch*dt;a.roll+=a.vroll*dt;
 a.fallV+=((hit?1.43:0)-a.fall)*92*dt-a.fallV*9*dt;a.fall+=a.fallV*dt;
 a.rig.rotation.set(a.pitch*.31,0,a.roll+a.fall);a.rig.position.y=-.18*ss+Math.abs(c)*.047*m+Math.sin(t*2.4)*.012+.18*Math.sin(a.fall);
 a.rig.scale.set(1+.017*Math.cos(a.phase*2)*m,1-.023*Math.cos(a.phase*2)*m,1);
 b.Spine.rotation.set(a.pitch*.65,.045*s*m,a.roll*.19);b.Chest.rotation.set(sick?.24:0,.07*s*m,-a.roll*.21);
 b.Head.rotation.set(-a.pitch*.39+(sick?.51:0),.085*Math.sin(t*1.45)*(.3+dr),-.52*a.roll);
 b.RHand.quaternion.identity();
 let right=-.12,left=-.12;
 if(action==='drink'){right=-1.53;b.Head.rotation.x=-.48;}if(action==='cheers')left=-.29;
 if(['open','pour','give'].includes(action)){right=-1.16;left=-.61;}
 if(action==='shove'){right=-1.45;left=-1.32;b.Chest.rotation.x=.20;}
 if(a.look>=5&&p.state==='attack')right=-1.5;
 if(a.look>=7&&['aimTaser','aimShot'].includes(p.state)){right=-1.47;left=-1.2;}
 if(dr>=.8||sick)left=-1.24;if(npc){right=p.state==='attack'?-1.86:p.state==='idle'?-.65+.32*Math.sin(t*(p.task==='sweep'?3:2)):-.91;a.br.visible=p.state!=='idle'||p.task==='sweep';a.ladle.visible=!a.br.visible;}
 for(const [side,sign] of [['L',1],['R',-1]]){
   const arm=b[side+'Arm'],f=b[side+'Forearm'],th=b[side+'Thigh'],sh=b[side+'Shin'];
   const reach=side==='R'?right:left,amp=step===2?.87:.51;
   arm.rotation.set(reach +s*m*amp*sign-ss*.36+Math.sin(a.fall*2)*sign*.47,0,sign*(.028+dr*.13+Math.abs(a.roll)*.29));
   f.rotation.set(-.12+(action==='drink'&&side==='R'?-.91:0)-m*.12,0,-sign*.045);
   th.rotation.set(-1.42*ss-s*m*.57*sign+.28*a.fall*sign,0,sign*(ss*.13+.025));
   sh.rotation.x=1.36*ss+m*Math.max(0,s*sign)*.71+a.fall*.25;
 }
 a.cup.visible=!npc&&holdingCup(p);a.held.visible=!npc&&['pour','give','open'].includes(action);
 a.liquid.visible=!!p.glass;
 if(p.glass&&p.glass!==a.lastGlass){
  a.liquid.material=mat(drinks.find(d=>d[0]===p.glass)?.[2]==='beer'?'#d39534':'#c0d2b3');a.lastGlass=p.glass;
 }
 a.held.rotation.z=action==='open'?0:-1.13;a.held.position.x=action==='open'?0:-.24;a.stream.visible=['pour','give'].includes(action);
 for(const o of a.blush){o.visible=dr>=.3||a.look===3||npc&&p.state==='angry';o.scale.y=.014+dr*.02;}
 // Angular impulses and damped joints layer a partial ragdoll over the controlled root.
 for(const [name,j] of Object.entries(a.rag)){const sign=name.startsWith('L')?1:-1,leg=/Thigh|Shin/.test(name),stiff=hit?13:47;
  if(hit&&!a.wasHit){j.vx=(leg?2.8:4.2)*sign;j.vz=(leg?-1.8:3.6)*sign;}
  const target=hit?(leg?.26:-.44)*sign:0;
  j.vx+=((target-j.x)*stiff-j.vx*(hit?3.5:8))*dt;j.vz+=((-j.z+target*.6)*stiff-j.vz*(hit?3.2:8))*dt;
  j.x=T.MathUtils.clamp(j.x+j.vx*dt,-.85,.85);j.z=T.MathUtils.clamp(j.z+j.vz*dt,-.62,.62);
  const bone=b[name];if(name.endsWith('Shin'))bone.rotation.z=0;bone.rotation.x+=j.x;bone.rotation.z+=j.z;
 }a.wasHit=hit;
 if(!npc&&action==='cheers'){
  for(const [name,rotation] of toastPose)b[name].quaternion.copy(rotation);
 }else if(!npc&&['drink','pour','give'].includes(action)){
  const target=action==='drink'?new T.Vector3(-.08,1.51,.31):new T.Vector3(-.16,1.07,.47);
  a.rig.localToWorld(target);
  for(let i=0;i<3;i++)for(const joint of [b.RForearm,b.RArm]){
   const o=joint.getWorldPosition(new T.Vector3()),end=a.grip.getWorldPosition(new T.Vector3()).sub(o).normalize(),dir=target.clone().sub(o).normalize();
   const q=new T.Quaternion().setFromUnitVectors(end,dir),parent=joint.parent.getWorldQuaternion(new T.Quaternion());
   q.premultiply(parent.clone().invert()).multiply(parent);joint.quaternion.premultiply(q);
  }
 }
 const blend=1-Math.exp(-(hit?22:16)*dt);
 for(const [key,bone] of Object.entries(b))bone.quaternion.slerp(a.previous[key],1-blend);
 if(a.cup.visible){
  // The wrist follows the arm, while the glass stays upright until a sip tips it toward the face.
  const tilt=action==='drink'?-.95:0,worldRotation=new T.Quaternion().setFromEuler(new T.Euler(tilt,a.angle,0,'YXZ'));
  a.cup.quaternion.copy(a.grip.getWorldQuaternion(new T.Quaternion()).invert().multiply(worldRotation));
 }
 for(const o of a.eyes)o.scale.y=p.state==='angry'?.014:dr>=.6?.019:.034;
}

