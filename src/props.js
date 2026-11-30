import {T,mat,group,box,egg,cyl,lathe,rod,wire,torus,sign,shadow,mesh,canvasTex} from './geometry.js';
import {drinks} from '../shared/world.mjs';
export const steel=mat('#bcc8c5',{metalness:.48,roughness:.37}),rim=mat('#758582',{metalness:.42,roughness:.45}),ink='#343f40';
export function stool(p,x,z,yaw=0,blue=false){
 const g=group(p,blue?'Blue_chair':'Red_chair',x,0,z);g.rotation.y=yaw;
 const col=blue?'#3e87a2':'#c75540';for(const a of [-1,1])for(const b of [-1,1]){
 let leg=box(g,a*.20,.235,b*.19,.085,.43,.084,col,.024);leg.rotation.z=a*.14;leg.rotation.x=-b*.11;}
 box(g,0,.478,0,.56,.085,.51,col,.04);for(const s of [-1,1]){
 rod(g,[s*.218,.46,-.186],[s*.228,.745,-.24],.047,col);
 rod(g,[s*.22,.19,-.2],[s*.22,.19,.19],.024,col);}
 box(g,0,.758,-.24,.54,.108,.075,col,.045);box(g,0,.589,-.212,.45,.065,.057,col,.03);
 return g;
}
export function table(p,x,z,i){const g=group(p,'Table_'+(i+1),x,0,z);
 lathe(g,0,0,0,[[.30,.035],[.4,.045],[.40,.074],[.13,.105],[.083,.16],[.077,.85],[.27,.895]],rim);
 lathe(g,0,0,0,[[0,.875],[.77,.875],[.842,.9],[.852,.93],[.835,.951],[.79,.962],[0,.962]],steel,48);
 torus(g,0,.95,0,.808,.011,'#cfd6cb',true);shadow(g,0,0,2.6,2.25,.45);
 const kit=group(g,'Cutlery',-.43,.963,-.30);cyl(kit,0,.11,0,.073,.059,.22,rim);
 for(let j=0;j<7;j++){let a=j*2.4;rod(kit,[.038*Math.sin(a),.16,.038*Math.cos(a)],[.065*Math.sin(a),.37+(j%3)*.022,.065*Math.cos(a)],.008,j<3?'#b6905c':'#c6cec7',5);}
 box(g,-.37,1.019,-.09,.16,.115,.12,'#d4b38a');box(g,-.37,1.092,-.09,.111,.065,.011,'#f7ead6');
 cyl(g,.47,1.073,-.20,.043,.050,.22,'#873d23');cyl(g,.47,1.205,-.20,.035,.042,.047,'#d65b3b');
 for(let j=0;j<2;j++){let a=j*3.14+.73;lathe(g,.62*Math.cos(a),.965,.62*Math.sin(a),[[0,0],[.111,0],[.144,.032],[.118,.038],[.095,.017],[0,.016]],'#e5dcca',16);}
 return g;}
export function bottle(p,x,y,z,id='dal',opened=false,left=7,decor=true){
 const d=drinks.find(d=>d[0]===id)||drinks[0],beer=d[2]==='beer',g=group(p,'Bottle_'+id,x,y,z);
 const sc=beer?1.12:1;g.scale.setScalar(sc);const glass=mat(d[3],{roughness:.27,metalness:.16});
 lathe(g,0,0,0,[[0,.006],[.073,.006],[.082,.023],[.083,.255],[.08,.28],[.07,.301],[.046,.326],[.035,.35],[.032,.438],[.037,.446],[.037,.459],[.027,.459],[.027,.442]],glass,18);
 cyl(g,0,.171,0,.084,.084,.141,d[4],18);
 if(decor){const b=sign(g,0,.176,.085,.125,.13,[[beer?'麥':'달',.55,.43],[beer?'밤 양 조':'달 밤 양 조',.14,.84]],d[4],beer?'#f5e7ba':'#2c6251',{px:96,py:92});b.rotation.y=.06;}
 if(!opened)cyl(g,0,.463,0,.038,.039,.034,beer?'#cda04f':'#598865');
 if(opened){const line=torus(g,0,.045+Math.min(1,left/7)*.219,0,.0835,.003,left?'#92b194':'#4f6756',true);line.name='Fill_line';}
 return g;}
export function glass(p,x,y,z,fill=null){
 const g=group(p,'Glass',x,y,z);const beer=drinks.find(d=>d[0]===fill)?.[2]==='beer';
 if(beer)g.scale.set(1.18,1.6,1.18);
 lathe(g,0,0,0,[[.032,0],[.045,.008],[.062,.119],[.058,.125],[.052,.116],[.038,.015]],mat('#d7ede4',{transparent:true,opacity:.43,side:T.DoubleSide,roughness:.18}),14);
 if(fill){cyl(g,0,.052,0,.05,.04,.073,beer?'#d39534':'#c0d2b3');if(beer)cyl(g,0,.093,0,.051,.05,.012,'#f6ebcc');}
 torus(g,0,.12,0,.058,.004,'#dce8dd',true);return g;}
export function dish(p,x,y,z,id){
 const g=group(p,'Dish_'+id,x,y,z);if(id==='soup'){
 lathe(g,0,0,0,[[0,.015],[.17,.015],[.21,.04],[.245,.166],[.237,.18],[.215,.17]],rim);
 cyl(g,0,.15,0,.221,.205,.028,'#ba752b');for(const a of [-1,1])torus(g,a*.237,.122,0,.054,.014,rim);
 for(let i=0;i<4;i++){const s=group(g,'Fishcake',-.114+i*.069,.14,(i%2-.5)*.08);s.rotation.z=(i-1.4)*-.22;
 rod(s,[0,0,0],[0,.36,0],.009,'#d1aa70');for(let j=0;j<3;j++){let f=egg(s,0,.051+j*.052,0,.062,.029,.045,j%2?'#d5a257':'#e8bc75');f.rotation.z=j%2?.39:-.4;}}
 }else{
 lathe(g,0,0,0,[[0,.002],[.19,.002],[.246,.037],[.24,.052],[.206,.037],[0,.02]],'#e8dcc0');
 if(id==='egg'){for(let i=0;i<4;i++){let s=box(g,(i-1.5)*.089,.09,0,.079,.107,.22,'#e8b638',.034);
 for(let j=0;j<2;j++)egg(g,s.position.x+(j-.5)*.025,.143,(i%2-.5)*.056,.012,.006,.014,'#588346');
 box(g,s.position.x,.09,.111,.055,.046,.006,'#f5d573',.002);}}
 else for(let i=0;i<17;i++){let a=i*2.4,r=.04*Math.sqrt(i);let nut=egg(g,Math.cos(a)*r,.061+(1-r/.2)*.034,Math.sin(a)*r,.035,.023,.051,i%2?'#ba8050':'#d9a26a');nut.rotation.y=a;}
 }return g;}
export function crate(p,x,y,z,blue=false){let g=group(p,'Bottle_crate',x,y,z),c=blue?'#366b78':'#468165';
 box(g,0,.045,0,.79,.08,.53,c);for(let h of [.13,.276,.403]){for(const s of [-1,1]){box(g,0,h,s*.245,.78,.085,.047,c,.012);box(g,s*.368,h,0,.05,.085,.47,c,.012);}}
 for(const a of [-1,1])for(const b of [-1,1])box(g,a*.363,.23,b*.232,.07,.415,.075,c,.015);
 for(let i=0;i<3;i++)for(let j=0;j<2;j++)bottle(g,(i-1)*.21,.05,(j-.5)*.21,'dal',false,7,false);
 sign(g,0,.268,.271,.40,.103,[['달밤상회',.77,.52]],blue?'#366b78':'#468165','#e0d9ab',{px:180,py:50});return g;}
export function broom(p){let g=group(p,'Broom');rod(g,[0,-.48,0],[0,.69,0],.025,'#aa7949');
 for(let i=-6;i<=6;i++)rod(g,[i*.008,-.39,0],[i*.022,-.67+(Math.abs(i)%2)*.018,.027*Math.cos(i)],.022,'#d9aa58',6);
 box(g,0,-.415,0,.186,.053,.058,'#aa593d');return g;}

