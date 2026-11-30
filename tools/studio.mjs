import {build} from 'esbuild';import http from 'node:http';import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {browser} from './browser-lib.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const alleyOnly=process.argv.includes('--alley');
const bundle=await build({absWorkingDir:root,entryPoints:['src/studio.js'],format:'esm',bundle:true,write:false});
const body=await fs.readFile(path.join(root,'client/assets/jelly.glb'));
const server=http.createServer((req,res)=>{if(req.url==='/studio.js')res.writeHead(200,{'Content-Type':'text/javascript'}).end(bundle.outputFiles[0].contents);
else if(req.url==='/assets/jelly.glb')res.end(body);
else if(['/assets/EastSeaDokdo.woff2','/assets/GowunDodum.woff2'].includes(req.url))fs.readFile(path.join(root,'client',req.url)).then(buf=>res.writeHead(200,{'Content-Type':'font/woff2'}).end(buf));else res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><meta charset="utf-8"><script type="module" src="/studio.js"></script>');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let b;
try{b=await browser();const page=await b.newPage();page.on('pageerror',console.error);page.on('console',m=>{if(m.type()==='error')console.log(m.text());});page.on('requestfailed',r=>console.error(r.url(),r.failure()));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.studioReady,null,{timeout:60000});
if(!alleyOnly){
for(let i=0;i<4;i++){const data=await page.evaluate(i=>window.portrait(i),i);await fs.writeFile(path.join(root,'client/assets/look'+i+'.png'),Buffer.from(data.split(',')[1],'base64'));}
const parts=[];for(const [i,angle,pose] of [[0,0,''],[0,Math.PI/4,''],[0,Math.PI/2,''],[0,Math.PI,''],[1,.18,'walk'],[2,.15,'sit'],[3,.22,'drink'],[4,.25,'']]){
 parts.push(await page.evaluate(([i,a,p])=>window.portrait(i,a,true,p),[i,angle,pose]));}
const sheet=await page.evaluate(async parts=>{let can=document.createElement('canvas');can.width=1280;can.height=800;let c=can.getContext('2d');c.fillStyle='#434f59';c.fillRect(0,0,1280,800);
 const labels=['정면','45도','측면','후면','걷기 · 대학생','착석 · 등산객','마시기 · 단골손님','사장님'];for(let j=0;j<8;j++){let im=new Image();im.src=parts[j];await im.decode();let x=j%4*320,y=Math.floor(j/4)*400;c.drawImage(im,x,y);c.fillStyle='#f2e7cb';c.font='18px Malgun Gothic';c.textAlign='center';c.fillText(labels[j],x+160,y+375);}return can.toDataURL();},parts);
await fs.writeFile(path.join(root,'captures/character-sheet.png'),Buffer.from(sheet.split(',')[1],'base64'));
}
for(const item of (alleyOnly?['alley']:['alley','props','0','1','2','3','4'])){const data=await page.evaluate(type=>window.asset(type),item);const file=path.join(root,item==='alley'?'client/assets':'art',item.length===1?'cast-'+item+'.glb':item+'.glb');await fs.writeFile(file,Buffer.from(data,'base64'));console.log(path.basename(file),(await fs.stat(file)).size);}
}finally{if(b)await b.close();server.close();}

