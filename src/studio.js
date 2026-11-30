import {T,group,loadLettering} from './geometry.js';
import {loadActors,createActor,poseActor} from './actor.js';
import {buildAlley} from './alley.js';
import {broom,bottle,dish,stool,table,crate,glass} from './props.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
await Promise.all([loadActors(),loadLettering()]);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setSize(230,200);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new T.Scene();scene.add(new T.HemisphereLight('#fff5dd','#a6adbb',1.8));let key=new T.DirectionalLight('#ffe3c0',2.5),rim=new T.DirectionalLight('#c8e2ff',1.3);key.position.set(-3,5,4);rim.position.set(3,3,-3);scene.add(key,rim);
const cam=new T.PerspectiveCamera(28,1.15,.01,30);
window.portrait=(look,angle=.19,full=false,pose='')=>{const a=createActor(look,look===4);scene.add(a.root);for(let i=0;i<28;i++)poseActor(a,{x:0,z:0,yaw:angle,seat:pose==='sit'?1:-1,drunk:pose==='drunk'?88:0,pose,mode:pose==='hit'?'hit':'idle',step:pose==='walk'?1:0},1/60,1+i/60);
 renderer.setSize(full?320:230,full?360:200);cam.aspect=full?320/360:1.15;cam.position.set(0,full?1.89:1.73,full?4.56:2.09);cam.lookAt(0,full?1.03:1.429,0);cam.updateProjectionMatrix();renderer.render(scene,cam);let data=renderer.domElement.toDataURL('image/png');scene.remove(a.root);return data;};
window.asset=async type=>{
 let model;if(type==='alley')model=buildAlley().root;else if(type==='props'){model=new T.Group();model.name='Prop_library';
  table(model,-2,0,0);stool(model,0,0,0);stool(model,.8,0,0,true);for(let i=0;i<3;i++)dish(model,i*.7-.7,0,1.1,['egg','soup','nuts'][i]);
  for(let i=0;i<3;i++)bottle(model,-1+i*.32,0,2.0,['dal','gold','dew'][i]);glass(model,.3,0,2);crate(model,1.6,0,0);broom(model).position.set(2,.68,1);}
 else{const actor=createActor(Number(type),type==='4');model=actor.root;}
 const result=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:true,maxTextureSize:1024});
 const blob=new Blob([result]);return await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob);});};
window.studioReady=true;

