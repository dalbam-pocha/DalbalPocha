import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {T};
const mats=new Map(),geos=new Map();
export function mat(color,opts={}){const k=color+JSON.stringify(opts);if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color,roughness:.79,...opts}));return mats.get(k);}
export function geo(k,make){if(!geos.has(k))geos.set(k,make());return geos.get(k);}
export const group=(parent,name,x=0,y=0,z=0)=>{let g=new T.Group();g.name=name;g.position.set(x,y,z);parent?.add(g);return g;};
export function mesh(p,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,typeof m==='string'?mat(m):m);o.position.set(x,y,z);p.add(o);return o;}
export function box(p,x,y,z,w,h,d,m,r=.035){
  const dims=[w,h,d,r].map(n=>n.toFixed(3)).join();return mesh(p,geo('box'+dims,()=>r?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.45,h*.45,d*.45)):new T.BoxGeometry(w,h,d)),m,x,y,z);}
export function egg(p,x,y,z,w,h,d,m){let o=mesh(p,geo('egg',()=>new T.SphereGeometry(1,18,12)),m,x,y,z);o.scale.set(w,h,d);return o;}
export function cyl(p,x,y,z,rt,rb,h,m,n=16){return mesh(p,geo('c'+[rt,rb,h,n],()=>new T.CylinderGeometry(rt,rb,h,n)),m,x,y,z);}
export function lathe(p,x,y,z,profile,m,n=24){return mesh(p,geo('l'+n+JSON.stringify(profile),()=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n)),m,x,y,z);}
export function rod(p,a,b,r,m,n=8){let va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);let o=mesh(p,geo('rod'+n,()=>new T.CylinderGeometry(1,1,1,n)),m);
o.position.copy(va.add(vb).multiplyScalar(.5));o.scale.set(r,d.length(),r);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
export function wire(p,points,r,m){const c=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));return mesh(p,new T.TubeGeometry(c,Math.max(7,points.length*4),r,5,false),m);}
export function torus(p,x,y,z,r,t,m,horizontal=false){let o=mesh(p,geo('tor'+r+','+t,()=>new T.TorusGeometry(r,t,6,32)),m,x,y,z);if(horizontal)o.rotation.x=Math.PI/2;return o;}
export function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
export async function loadLettering(){
 await Promise.all([['PochaBrush','EastSeaDokdo'],['PochaText','GowunDodum']].map(async ([family,file])=>{
 const f=new FontFace(family,'url("./assets/'+file+'.woff2")');document.fonts.add(await f.load());}));
}
export function sign(p,x,y,z,w,h,lines,bg,ink,opt={}){
 const tex=canvasTex(opt.px||512,opt.py||Math.max(90,Math.round(512*h/w)),(c,W,H)=>{
   c.fillStyle=bg;c.fillRect(0,0,W,H);if(opt.border){c.strokeStyle=ink;c.lineWidth=Math.max(1,W*.006);c.strokeRect(W*.025,H*.08,W*.95,H*.84);}
   c.textBaseline='middle';c.textAlign='center';lines.forEach((l,i)=>{const [txt,sz,yy,col]=Array.isArray(l)?l:[l,.63/lines.length,(i+.5)/lines.length];
   c.fillStyle=col||ink;c.font='bold '+Math.round(H*sz*(opt.font?1.16:1))+'px '+(opt.font?'PochaBrush, serif':'PochaText, sans-serif');c.fillText(txt,W/2,H*yy,W*.93);});});
 const m=mat('#ffffff').clone();m.map=tex;m.userData.disposable=true;if(opt.glow){m.emissive.set('#ffffff');m.emissiveMap=tex;m.emissiveIntensity=opt.glow;}
 return mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);
}
let shadowTex;
export function shadow(p,x,z,sx,sz,alpha=.28,y=.013){
 if(!shadowTex)shadowTex=canvasTex(64,64,(c,w,h)=>{let g=c.createRadialGradient(32,32,0,32,32,31);g.addColorStop(0,'rgba(24,15,21,0.9)');g.addColorStop(.52,'rgba(24,15,21,.62)');g.addColorStop(1,'rgba(24,15,21,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
 let o=mesh(p,geo('quad',()=>new T.PlaneGeometry(1,1)),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,opacity:alpha}),x,y,z);o.rotation.x=-Math.PI/2;o.scale.set(sx,sz,1);return o;
}
export function rng(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
// Instance repeated authored parts. Keep source groups intact for editable GLB export.
export function batch(root){
 root.updateWorldMatrix(true,true);let groups=new Map();const inv=root.matrixWorld.clone().invert();
 root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.material.transparent)return;let k=o.geometry.uuid+o.material.uuid;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o);});
 for(const arr of groups.values()){if(arr.length<3)continue;let o=new T.InstancedMesh(arr[0].geometry,arr[0].material,arr.length);o.name='Repeated_'+arr[0].parent.name;
 arr.forEach((v,i)=>{o.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,v.matrixWorld));v.removeFromParent();});o.computeBoundingSphere();root.add(o);}
}

