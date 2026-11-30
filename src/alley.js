import {T,mat,group,mesh,box,egg,cyl,lathe,rod,wire,torus,sign,shadow,canvasTex,rng,geo,batch} from './geometry.js';
import {stool,table,steel,rim,bottle,crate,dish} from './props.js';
import {tables,seats,drinks,floor,roofEdges,sideOpening,restroomX,bulbRows,bulbX,entranceBulbX} from '../shared/world.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const iron='#555c58',wood='#a17555',warm=mat('#ffe6a7',{emissive:'#ffc26a',emissiveIntensity:1.3});
const random=rng(8091);
function mergeStatic(root){
 batch(root);root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert(),sets=new Map();
 root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.material.transparent||!o.geometry.attributes.uv)return;
 const key=o.material.uuid;if(!sets.has(key))sets.set(key,[]);sets.get(key).push(o);});
 for(const arr of sets.values()){if(arr.length<2)continue;let gs=arr.map(o=>{let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));return g;});
 const g=mergeGeometries(gs);gs.forEach(v=>v.dispose());if(!g)continue;let o=mesh(root,g,arr[0].material);o.name=arr[0].parent.name;arr.forEach(v=>v.removeFromParent());}
}
function ground(p){
 let tex=canvasTex(512,512,(c,w,h)=>{c.fillStyle='#746e70';c.fillRect(0,0,w,h);
 for(let j=-1;j<8;j++)for(let i=-1;i<5;i++){let X=i*128+(j%2)*64,Y=j*64;
 let light=Math.floor(random()*11);c.fillStyle='rgb('+(87+light)+','+(88+light)+','+(94+light)+')';c.fillRect(X+1,Y+1,126,62);c.fillStyle='rgba(255,246,221,.13)';c.fillRect(X+2,Y+2,124,1);}
 for(let i=0;i<21000;i++){c.fillStyle=random()>.5?'rgba(255,236,193,.09)':'rgba(41,38,46,.09)';c.fillRect(random()*512,random()*512,1+random()*2,1);}});
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(23,22);
 let g=mesh(p,new T.PlaneGeometry(80,75),new T.MeshStandardMaterial({map:tex,roughness:.91}));g.rotation.x=-Math.PI/2;
 for(let i=-8;i<9;i++)box(p,i*1.8,.077,-5.51,1.77,.15,.36,'#827d7a');
 for(let i=0;i<4;i++)box(p,-10+i*6,.012,9.25,2.5,.012,.081,'#ad9979',0);
 for(let j=0;j<2;j++){let x=j?4:-5.9,z=j?5.72:4.4;cyl(p,x,.018,z,.49,.49,.025,'#545858',32);
 for(let t of [.43,.34,.23])torus(p,x,.038,z,t,.011,'#74746b',true);
 for(let i=-2;i<=2;i++)box(p,x+i*.10,.035,z,.029,.015,.41,'#454d4d',0);}
}
function canopy(p){
 const roof=group(p,'Removable_canopy'),x0=roofEdges.left,x1=roofEdges.right,z0=roofEdges.back,z1=roofEdges.front,mid=(z0+z1)/2;
 const point=(u,v)=>[x0+(x1-x0)*u,2.87+1.12*(1-Math.abs(v*2-1))-.092*Math.sin(u*Math.PI*6)**2+.029*Math.cos(u*40+v*2),z0+(z1-z0)*v];
 let pos=[],uv=[],idx=[];const nx=54,nz=20;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){pos.push(...point(i/nx,j/nz));uv.push(i/nx,j/nz);}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let a=j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
 const canvas=canvasTex(512,256,(c,W,H)=>{let grad=c.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#b05a37');grad.addColorStop(.49,'#e58b48');grad.addColorStop(.51,'#dc793c');grad.addColorStop(1,'#d96e36');c.fillStyle=grad;c.fillRect(0,0,W,H);for(let i=0;i<48;i++){const x=i*11;let g=c.createLinearGradient(x,0,x+11,0);g.addColorStop(0,'rgba(103,54,28,0)');g.addColorStop(.48,'rgba(103,54,28,.05)');g.addColorStop(1,'rgba(255,219,150,.06)');c.fillStyle=g;c.fillRect(x,0,11,H);}for(let i=0;i<8500;i++){c.fillStyle='rgba(255,225,174,.042)';c.fillRect(random()*W,random()*H,1.7,1);}});const fabric=new T.MeshStandardMaterial({map:canvas,side:T.DoubleSide,roughness:.84});mesh(roof,geo,fabric);
 for(let i=0;i<=6;i++)wire(roof,[0,.25,.5,.75,1].map(v=>{const a=point(i/6,v);a[1]+=.017;return a;}),.013,'#e79a58');
 for(let i=0;i<30;i++){let u=(i+.5)/30,y=point(u,1)[1];box(roof,x0+u*(x1-x0),y-.119,z1,(x1-x0)/30+.011,.27+.042*Math.sin(u*17),.065,'#d76a35',.029);}
 for(let x of [x0+.11,x1-.11]){for(let z of [z0+.12,z1-.12]){rod(p,[x,0,z],[x,2.94,z],.044,iron);for(let y of [.28,2.65])cyl(p,x,y,z,.061,.061,.09,'#c0a877');}
 rod(roof,[x,2.85,z0],[x,4.0,mid],.037,iron);rod(roof,[x,4,mid],[x,2.85,z1],.037,iron);}
 rod(roof,[x0,2.85,z1],[x1,2.85,z1],.044,iron);
 // Rolled entrance curtains hang clear of the central passage.
 for(const [x,w] of [[x0+1.1,1.93],[x1-.98,1.6]]){const roll=cyl(roof,x,2.48,z1-.10,.135,.135,w,'#e7a36c',20);roll.rotation.z=Math.PI/2;
 for(let s of [-.32,.32]){let tie=torus(roof,x+w*s,2.48,z1-.10,.138,.019,'#865c43');tie.rotation.y=Math.PI/2;}}
 const festoon=[];for(let i=0;i<=10;i++){const u=i/10,x=entranceBulbX(u),y=2.58-.25*Math.sin(u*Math.PI);festoon.push([x,y,z1+.14]);if(i>0&&i<10){rod(roof,[x,y,z1+.14],[x,y-.089,z1+.14],.013,iron);egg(roof,x,y-.14,z1+.14,.052,.073,.052,warm);}}wire(roof,festoon,.014,'#594c3e');
 const board=group(roof,'Painted_fascia',-.75,2.9,z1+.07);board.rotation.z=-.017;
 box(board,0,0,0,4.53,.91,.092,'#8d4b39',.064);box(board,0,.02,.054,4.42,.81,.05,'#f3deac',.035);
 sign(board,0,.018,.085,4.31,.74,[['달 밤 포 차',.79,.49]],'#f3dfb6','#923f2f',{px:1024,py:190,font:'"Gungsuh","Batang",serif',border:true,glow:.16});
 for(let x of [-1.65,1.65])rod(roof,[x-.75,3.4,z1],[x-.75,3.21,z1+.06],.015,iron);
 for(const [x,letter] of [[x0+1.03,'포'],[x1-.73,'차']]){const lamp=group(roof,'Paper_lantern',x,2.23,z1-.02);rod(lamp,[0,.28,0],[0,.61,0],.013,iron);lathe(lamp,0,0,0,[[.115,-.31],[.177,-.284],[.223,-.19],[.247,0],[.227,.177],[.174,.268],[.13,.29]],mat('#e97841',{emissive:'#ed6329',emissiveIntensity:.52}));for(let i=-2;i<=2;i++)torus(lamp,0,i*.088,0,.244-Math.abs(i)*.012,.006,'#bf633d',true);for(let s of [-1,1])cyl(lamp,0,s*.292,0,.135,.135,.046,iron);sign(lamp,0,0,.244,.23,.29,[[letter,.92,.51]],'#f19b5c','#6c3d32',{font:'Gungsuh,serif',glow:.17,px:88,py:110});}
 const walls=group(p,'Vinyl_walls');
 function panel(parent,x,y,z,w,h,c){box(parent,x,y,z,w,h,.045,c,.015);}
 const vinyl=mat('#e1b381',{transparent:true,opacity:.32,roughness:.34,side:T.DoubleSide});
 for(const [x,z,w,rot] of [[(floor.left+floor.right)/2,floor.back-.02,floor.right-floor.left,0],[floor.left,(floor.back+floor.front)/2,floor.front-floor.back,Math.PI/2],[floor.right,(floor.back+sideOpening)/2,sideOpening-floor.back,-Math.PI/2]]){
   const wall=group(walls,'Stitched_side',x,0,z);wall.rotation.y=rot;
   panel(wall,0,.49,0,w,.98,'#ce713e');panel(wall,0,2.53,0,w,.48,'#da7842');
   panel(wall,0,1.64,0,w,1.35,vinyl);
   const n=Math.ceil(w/1.6);for(let j=0;j<=n;j++)panel(wall,(j/n-.5)*w,1.67,.015,.045,1.47,'#c58b59');
   for(let a of [.966,2.302])panel(wall,0,a,.019,w,.052,'#edba77');}
 return {roof,walls};
}
function bulb(p,x,y,z){cyl(p,x,y+.095,z,.065,.075,.14,'#53514b',12);egg(p,x,y-.045,z,.102,.146,.102,warm);
 lathe(p,x,y+.062,z,[[.19,0],[.17,.035],[.07,.081],[.053,.086]],'#aa6e42');}
function kitchen(p){
 const g=group(p,'Street_kitchen');box(g,-3.5,.515,-4.5,3.6,.98,.8,'#80928e');box(g,-3.5,1.037,-4.5,3.74,.105,.96,steel);
 for(let i=0;i<3;i++){box(g,-4.65+i*1.12,.55,-4.084,.98,.77,.035,'#9daba5');box(g,-4.65+i*1.12,.81,-4.05,.26,.039,.031,inkColor);}
 box(g,-3.77,1.145,-4.4,.81,.11,.64,'#474e4b');let pot=dish(g,-3.76,1.207,-4.4,'soup');pot.scale.setScalar(1.9);
 rod(g,[-3.3,1.16,-4.2],[-3.04,1.64,-4.27],.024,steel);egg(g,-3.31,1.167,-4.21,.08,.038,.08,steel);
 box(g,-2.2,1.111,-4.42,.65,.045,.49,wood);bottle(g,-4.83,1.1,-4.45,'white');
 const fridge=group(g,'Lit_fridge',2.66,0,-4.27);
 box(fridge,0,1.16,0,1.23,2.32,.9,'#768d87',.08);box(fridge,0,1.21,.465,1.09,2,.05,'#c2dcd0');
 sign(fridge,0,2.088,.513,1,.25,[['달밤 주류',.73,.53]],'#e1ede2','#40635f',{glow:.35});
 for(let j=0;j<3;j++){box(fridge,0,.417+j*.51,.57,1.04,.045,.30,'#d5e5db');for(let i=0;i<4;i++)bottle(fridge,(i-1.5)*.223,.44+j*.51,.55,drinks[(i+j*2)%9][0],false,7,false);}
 box(fridge,0,1.22,.67,1.08,1.63,.015,mat('#c6eee6',{transparent:true,opacity:.15,roughness:.17}));box(fridge,.47,1.17,.71,.043,.42,.046,iron);
 sign(g,-2.95,2.11,-4.74,2.08,.71,[['오늘의 안주',.37,.29],['어묵탕   계란말이   땅콩',.21,.71]],'#efe0b8','#784d32',{border:true,glow:.09});
 sign(g,.73,1.83,-4.70,.66,1.02,[['달',.39,.27],['이슬',.21,.58],['달 밤 양 조',.09,.85]],'#6f9a77','#fff0cd',{font:'Batang,serif'});
 const fan=group(g,'Wall_fan',-4.92,2.07,-4.62);for(let t of [.22,.17,.12])torus(fan,0,0,.10,t,.009,'#afb8a5');
 for(let j=0;j<6;j++){const a=j*Math.PI/3;rod(fan,[0,0,.115],[Math.sin(a)*.22,Math.cos(a)*.22,.088],.008,'#bac4b6');}
 for(let j=0;j<3;j++){const a=j*2.094;let b=egg(fan,Math.sin(a)*.091,Math.cos(a)*.091,.04,.076,.126,.022,'#809c8e');b.rotation.z=-a+.4;}
}
const inkColor='#404b48';
function restroom(p){let g=group(p,'Alley_restroom',restroomX,0,-3.08);
 box(g,0,.035,0,3.15,.07,3.3,'#b9c8bd');
 for(const [x,z,w,d] of [[0,-1.63,3.16,.13],[-1.5,0,.13,3.18],[1.52,0,.13,3.18]])box(g,x,1.23,z,w,2.46,d,'#a1b7af');
 for(let i=-3;i<=3;i++){box(g,i*.43,1.13,-1.553,.017,2.22,.011,'#859e98',0);box(g,i*.43,.078,0,.015,.01,3.12,'#96aaa5',0);}
 for(let j=0;j<6;j++){box(g,0,j*.425,-1.548,3.03,.013,.012,'#859e98',0);box(g,0,.08,j*.45-1.22,3.03,.008,.015,'#96aaa5',0);}
 const front=group(g,'WC_front');box(front,-1.12,1.19,1.6,.79,2.36,.14,'#768e8b');box(front,1.12,1.19,1.6,.79,2.36,.14,'#768e8b');
 const door=group(front,'Open_metal_door',.8,0,1.62);door.rotation.y=-1.22;
 box(door,-.52,1.09,0,1.04,2.18,.062,'#6e8989');box(door,-.91,1.03,.057,.12,.034,.045,steel);
 box(front,0,2.47,1.62,3.16,.27,.19,'#718987');sign(front,0,2.46,1.729,1.22,.26,[['화 장 실',.79,.51]],'#c3e6dc','#365c65',{glow:.28});
 box(g,-.73,.69,-1.13,.61,.65,.23,'#d9ded2',.08);lathe(g,-.73,0,-.93,[[.195,0],[.205,.065],[.15,.23],[.27,.37],[.276,.43],[.202,.445],[.171,.39],[.08,.29]],'#e2dfd0');
 torus(g,-.73,.424,-.93,.228,.028,'#a1b4ae',true);
 box(g,.89,.88,-1.21,.68,.14,.44,'#d9e0d8');box(g,.89,1.45,-1.529,.69,.76,.043,'#617d80');box(g,.89,1.45,-1.495,.61,.68,.019,'#a6c7cc');
 rod(g,[.85,.96,-1.35],[.85,1.09,-1.35],.022,steel);rod(g,[.85,1.09,-1.35],[.85,1.09,-1.22],.024,steel);
 cyl(g,-1.18,.68,-.58,.069,.069,.13,'#e6ded0');box(g,0,2.18,-1.5,.93,.073,.081,mat('#eefff4',{emissive:'#c5eceb',emissiveIntensity:.78}));
 for(let i=0;i<5;i++)box(g,.41+i*.042,.083,.75,.019,.014,.22,iron,0);
 box(g,-1.09,1.89,-1.53,.36,.34,.053,'#607674');for(let i=0;i<4;i++)box(g,-1.09,1.79+i*.06,-1.49,.27,.019,.015,'#a8bbaf');
 return g;}
function building(p,x,z,w,h,d,c,label,accent){
 const g=group(p,'Shop_'+label,x,0,z);box(g,0,h/2,0,w,h,d,c,.055);box(g,0,h-.035,0,w+.21,.18,d+.18,'#48545e');
 for(let f=0;f<Math.floor((h-2.6)/1.5);f++)for(let i=0;i<Math.floor(w/1.1);i++){
 let xx=(i-(Math.floor(w/1.1)-1)/2)*1.11,yy=3.48+f*1.41,C=random()>.67?'#bab090':random()>.53?'#81959b':'#475965';
 box(g,xx,yy,d/2+.015,.83,1.0,.06,'#44515a');box(g,xx,yy,d/2+.052,.73,.89,.034,C==='#bab090'?mat('#d6b185',{emissive:'#eab578',emissiveIntensity:.42}):C);
 box(g,xx,yy,d/2+.086,.031,.89,.028,'#5d6a71');box(g,xx,yy-.49,d/2+.093,.93,.074,.155,'#70797b');}
 box(g,0,1.23,d/2+.045,w*.87,2.43,.072,'#4e5c60');
 for(let j=0;j<14;j++)box(g,0,.18+j*.129,d/2+.092,w*.84,.018,.034,'#687575',0);
 box(g,0,2.64,d/2+.052,w*.92,.623,.17,accent);
 sign(g,0,2.645,d/2+.148,w*.84,.481,[[label,.69,.52]],accent,'#dbd3b8',{font:'"Batang",serif'});
 for(let i=0;i<2;i++){const ac=group(g,'AC',w*.42,3.83+i*1.49,d/2+.18);box(ac,0,0,0,.79,.49,.32,'#91a09e');torus(ac,-.14,0,.168,.172,.017,'#516465');for(let j=0;j<6;j++)box(ac,.17,-.13+j*.05,.17,.20,.017,.012,'#536767',0);}
}
function street(p){
 const city=group(p,'Korean_backstreet');for(let i=0;i<7;i++){let w=4.85+(i%2)*.5,h=5.7+((i*7)%4)*1.3;
 building(city,(i-3)*5.48,-9.45-(i%2)*.6,w,h,6,['#5d6872','#6e747a','#777873','#586975'][i%4],['은하 세탁소','동원 전파사','대림상회','삼거리 이용원','복덕방','금성 철물','만물상'][i],['#5c716b','#606f83','#946c5e'][i%3]);}
 for(let i=0;i<16;i++){let x=-37+i*5,h=8+random()*12;box(city,x,h/2,-22-random()*8,4+random()*3,h,5,'#3e4c60');}
 for(let i=0;i<3;i++)crate(city,floor.left-1.77+i*.48,i===2?.47:0,1.3+(i%2)*.49,i===1);
 crate(city,floor.right+.85,0,floor.front-.35,true);crate(city,floor.right+.85,.48,floor.front-.35);
 lathe(city,floor.left-.57,0,floor.front-.44,[[.26,0],[.27,.05],[.39,.31],[.4,.34],[.37,.35],[.31,.13],[.23,.06]],'#a54c46');
 stool(city,floor.left-.66,floor.front+.08,-.56,true);
 for(let j=0;j<2;j++){const x=j?8.53:-7.65,z=j?3.42:-2.4;rod(city,[x,0,z],[x-.11,6.8,z+.08],.11,'#6b6d69',12);
 box(city,x,5.85,z,1.18,.115,.16,'#665d52');
 for(let b=-1;b<=1;b++){cyl(city,x+b*.49,6.04,z,.083,.073,.22,'#b3b6a3');}
 for(let b=0;b<4;b++)cyl(city,x,1+b*.13,z,.118,.118,.074,b%2?'#bd9c54':'#444f54');}
 for(let j=0;j<3;j++)wire(city,[[-7.65+(j-1)*.44,6.13,-2.4],[-2,5.18,-.45],[3.3,5.22,1.36],[8.53+(j-1)*.44,6.13,3.42]],.012,'#313d4a');
 wire(city,[[-15,6.25,-7],[-7.65,6.2,-2.4],[-9,5.77,4.1],[-12,7.33,12]],.021,'#354450');
 const lamp=group(city,'Street_lamp',floor.left-1.38,0,floor.front+.22);lathe(lamp,0,0,0,[[.18,0],[.19,.1],[.12,.19],[.093,.96],[.066,1.03],[.057,4.22]],'#4c605e');
 wire(lamp,[[0,4.12,0],[0,4.48,0],[.22,4.69,0],[.48,4.67,0],[.59,4.47,0]],.047,'#526462');lathe(lamp,.59,4.26,0,[[.265,0],[.24,.073],[.125,.138],[.073,.18]],'#577064');egg(lamp,.59,4.26,0,.223,.064,.223,warm);
 const board=group(city,'Standing_menu',floor.right-.12,0,floor.front+.70);board.rotation.y=-.23;const face=group(board,'Menu_front');face.rotation.x=-.14;
 box(face,0,.58,0,.75,1.13,.055,wood);sign(face,0,.60,.034,.64,.91,[['오늘의',.16,.16],['안 주',.26,.40],['─ ✦ ─',.09,.62],['꼬치 어묵탕',.11,.77],['계란말이',.10,.91]],'#3b5750','#f7e6b9',{font:'Gungsuh,serif'});
 for(const s of [-1,1])rod(board,[s*.31,.05,-.32],[s*.31,1.10,-.14],.023,wood);
 // Two warm pools on the threshold and a painted yellow curb line.
 for(let i=0;i<5;i++)box(city,floor.left+.25+i*(floor.right-floor.left-.35)/4,.014,floor.front+1.94,1.63,.011,.048,'#ad9773',0);
}
export function buildAlley({optimize=true}={}){
 let root=new T.Group();root.name='Dalbam_Alley';const fixed=group(root,'Fixed_environment');ground(fixed);street(fixed);kitchen(fixed);const toilet=restroom(root);
 for(const t of tables)table(fixed,t.x,t.z,t.i);
 for(const s of seats)stool(fixed,s.x,s.z,s.yaw,s.id%3===1);
 const trim=group(root,'Tent');const {roof,walls}=canopy(trim);
 for(const z of bulbRows){wire(fixed,[[floor.left+.03,2.96,z],[tables[0].x,2.64,z],[-.8,2.57,z],[tables[1].x,2.63,z],[floor.right-.03,2.96,z]],.018,'#565649');
 for(let i=0;i<4;i++){const x=bulbX(i),y=2.65+Math.abs(i-1.5)*.083;rod(fixed,[x,y,z],[x,y-.166,z],.012,'#514b41');bulb(fixed,x,y-.24,z);}}
 if(optimize){mergeStatic(fixed);mergeStatic(roof);for(const side of walls.children)mergeStatic(side);}
 for(const [role,node] of Object.entries({fixed,roof,walls,toilet,front:toilet.getObjectByName('WC_front')}))node.userData.pochaRole=role;
 return {root,roof,walls,toilet};
}
