import {strict as assert} from 'node:assert';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';import fs from 'node:fs/promises';import path from 'node:path';
import {browser} from '../tools/browser-lib.mjs';import {pathTo} from '../server/game.mjs';import {seats,openAt,restroomX} from '../shared/world.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),out=path.join(root,'captures');
const srv=spawn(process.execPath,['server/pocha.cjs'],{cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1'},windowsHide:true});
let A,B,cA,cB,p,q,errors=[],checks=[],stats={},loadClients=[];const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,limit=6000){const end=Date.now()+limit;let v;while(Date.now()<end){if(v=await fn())return v;await delay(55);}throw Error('timeout '+String(fn).slice(0,130));}
async function instrument(ctx){await ctx.addInitScript(()=>{const Native=window.WebSocket;
 window.WebSocket=class extends Native{constructor(...args){super(...args);window.testSocket=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='joined')window.testID=m.id;if(m.type==='state')window.testState=m;if(m.type==='events')(window.testEvents||=[]).push(...m.events);});}};});}
const current=pg=>pg.evaluate(()=>window.testState?.players.find(v=>v.id===window.testID));
async function waitMe(pg,fn){return until(async()=>{let a=await current(pg);return a&&fn(a);});}
async function snap(name,pg=p){await pg.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});}
async function input(pg,x,z,run=true){await pg.evaluate(([x,z,run])=>window.testSocket.send(JSON.stringify({type:'input',x,z,run})),[x,z,run]);}
async function walk(pg,x,z){const goal={x,z},start=await current(pg);let pass=pathTo(start,goal);pass.push([x,z]);let end=Date.now()+18000;
 while(pass.length&&Date.now()<end){let pos=await current(pg),d=Math.hypot(x-pos.x,z-pos.z);if(d<.23)break;
 while(pass.length>1&&Math.hypot(pass[0][0]-pos.x,pass[0][1]-pos.z)<.34)pass.shift();
 // Follow the farthest visible route waypoint through the same collision geometry.
 let at=0;for(let i=1;i<pass.length;i++){let [a,b]=pass[i],dx=a-pos.x,dz=b-pos.z,len=Math.hypot(dx,dz),ok=true;
  for(let s=.08;s<len;s+=.08)if(!openAt(pos.x+dx*s/len,pos.z+dz*s/len)){ok=false;break;}if(!ok)break;at=i;}
 if(at)pass.splice(0,at);let [a,b]=pass[0];await input(pg,a-pos.x,b-pos.z,d>1.2);await delay(75);}
 await input(pg,0,0);let v=await current(pg);assert.ok(Math.hypot(x-v.x,z-v.z)<.57,'walk destination '+JSON.stringify([x,z,v]));}
async function action(pg,sel){await pg.locator(sel).click();await delay(230);}
async function order(pg,title){await action(pg,'#menuBtn');await pg.locator('button.row').filter({hasText:title}).last().click();await delay(300);}
async function fillDrink(pg){
 await waitMe(pg,a=>!a.pose&&!a.glass);await action(pg,'#useBottle');
 await waitMe(pg,a=>a.glass&&!a.pose);await action(pg,'#drink');
 await waitMe(pg,a=>!a.glass&&!a.pose);
}
function check(name){checks.push(name);console.log('PASS',name);}
try{
 await fs.mkdir(out,{recursive:true});let port=await new Promise((r,j)=>{srv.stdout.once('data',d=>r(String(d).match(/localhost:(\d+)/)[1]));srv.once('error',j);});let url='http://127.0.0.1:'+port;
 A=await browser();B=await browser();const size={width:1366,height:820};cA=await A.newContext({viewport:size,...(process.env.POCHA_VIDEO==='1'?{recordVideo:{dir:out,size:{width:960,height:576}}}:{})});cB=await B.newContext({viewport:{width:960,height:640}});
 await instrument(cA);await instrument(cB);p=await cA.newPage();q=await cB.newPage();
 for(const pg of [p,q])pg.on('pageerror',e=>errors.push(String(e)));await p.goto(url);await p.waitForFunction(()=>window.pochaMetrics);await delay(1500);await snap('01-alley');stats.lobby=await p.evaluate(()=>window.pochaMetrics());
 await p.locator('#nickname').fill('달손님');await p.getByLabel('공개방',{exact:true}).check();await action(p,'#enter');await p.waitForSelector('#profile');let code=(await p.locator('#roomLabel').innerText()).slice(0,5);
 await q.goto(url);await q.waitForFunction(()=>window.pochaMetrics);await q.locator('#looks button').nth(1).click();await q.locator('#nickname').fill('별손님');await q.locator('#browseTab').click();await q.getByRole('button',{name:/달손님의 포차/}).click();await until(()=>p.evaluate(()=>window.testState?.players.length===2));
 check('Public room appears by name and a second browser joins from the directory');
 async function verticalDrag(delta){
  await p.mouse.move(900,390);await p.mouse.down();await p.mouse.move(900,390+delta,{steps:10});await p.mouse.up();await delay(650);
 }
 const tagY=()=>p.locator('.nametag.mine').evaluate(e=>e.getBoundingClientRect().y);
 await delay(500);let initialY=await tagY();await verticalDrag(130);let raisedY=await tagY();assert.ok(Math.abs(raisedY-initialY)>10);await verticalDrag(-130);assert.ok(Math.abs((await tagY())-initialY)<8);
 check('Vertical drag changes and restores the camera elevation');
 const a0=await current(p);await p.keyboard.down('KeyW');await delay(450);await p.keyboard.up('KeyW');await delay(240);assert.ok((await current(p)).z<a0.z-.4);await snap('02-entering');check('WASD movement');
 await walk(p,seats[0].x+.30,seats[0].z+.77);await action(p,'#context');await waitMe(p,a=>a.seat>=0);let seatA=(await current(p)).seat;
 await walk(q,seats[3].x,seats[3].z+.86);await action(q,'#context');await waitMe(q,a=>a.seat>=0);let seatB=(await current(q)).seat;assert.notEqual(seatA,seatB);assert.equal(seats[seatA].t,seats[seatB].t);
 await order(p,'달이슬');await order(p,'꼬치 어묵탕');await order(p,'두툼 계란말이');await delay(500);await snap('03-table');check('Two seated guests, food and bottle');
 await action(p,'#useBottle');await delay(550);await action(p,'#give');await p.locator('button.row').filter({hasText:'별손님'}).click();await waitMe(q,a=>a.glass==='dal');await delay(850);
 await action(p,'#useBottle');await waitMe(p,a=>!!a.glass);await delay(800);
 await p.mouse.move(760,380);await p.mouse.down();await p.mouse.move(925,343,{steps:12});await p.mouse.up();await delay(600);
 await action(p,'#cheers');await snap('04-cheers');check('Pour to another player and shared toast');
 await delay(950);await action(p,'#drink');await snap('05-drink');await waitMe(p,a=>a.drunk===15);await delay(900);
 await p.mouse.move(925,343);await p.mouse.down();await p.mouse.move(760,380,{steps:12});await p.mouse.up();
 await q.locator('#message').fill('국물 뜨거울 때 한 술!');await q.locator('#message').press('Enter');await until(()=>p.locator('#log').innerText().then(t=>t.includes('국물 뜨거울 때')));check('Room chat');
 await action(q,'#drink');await waitMe(q,a=>a.drunk===15);
 for(let j=0;j<3;j++)await fillDrink(p);await waitMe(p,a=>a.drunk===60);
 const pre=await p.evaluate(()=>window.pochaMetrics());await delay(2100);const post=await p.evaluate(()=>window.pochaMetrics());stats.twoGuests={...post,networkBytesPerSecond:Math.round((post.receivedBytes-pre.receivedBytes)/(post.networkSeconds-pre.networkSeconds))};
 await action(p,'#context');await waitMe(p,a=>a.seat<0);await walk(p,-.75,2.8);await p.keyboard.down('KeyD');await delay(250);await snap('06-drunk-walk');await p.keyboard.up('KeyD');await delay(300);
 await walk(p,restroomX+.04,-2.48);await action(p,'#context');await waitMe(p,a=>a.mode==='sick');await snap('07-safe-zone');assert.equal((await current(p)).stars,0);
 assert.equal(await p.locator('#percent').innerText(),'0%');assert.equal(await q.locator('#percent').innerText(),'15%');
 assert.equal(await q.locator('#meter .track i').evaluate(el=>el.style.width),'15%');
 assert.notEqual(await q.locator('#notice').innerText(),'한결 속이 편해졌어요.');check('Bathroom relief affects only the acting guest');
 await delay(1800);await walk(p,seats[0].x+.30,seats[0].z+.77);await action(p,'#context');await waitMe(p,a=>a.seat>=0);await order(p,'새벽결');await action(p,'#useBottle');await delay(600);
 for(let i=0;i<6;i++)await fillDrink(p);await waitMe(p,a=>a.drunk===90);await action(p,'#useBottle');await waitMe(p,a=>a.glass&&!a.pose);await action(p,'#drink');
 await waitMe(p,a=>a.mode==='sick'&&a.stars===1);await snap('08-spill');await until(()=>p.evaluate(()=>window.testState.npc.state==='chase'));await delay(450);await snap('09-chase');
 await waitMe(p,a=>a.mode==='hit');await delay(320);await snap('10-tumble');await waitMe(p,a=>a.mode==='idle'&&!a.stars);await delay(750);await snap('11-recovery');check('One shop spill, NPC pursuit, hit, recovery');
 const hits=await p.evaluate(()=>window.testEvents.filter(e=>e.id===window.testID&&e.type==='hit').length);assert.equal(hits,1);
 let old=await current(q);await q.reload();await waitMe(q,a=>a.id===old.id&&a.seat===old.seat);await until(()=>p.evaluate(()=>window.testState.players.length===2));check('Reload resume with seat restoration');
 for(let i=0;i<14;i++){let ws=new WebSocket(url.replace('http:','ws:')+'/play');loadClients.push(ws);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.send(JSON.stringify({type:'join',name:'부하검증'+(i+1),look:i%4,code}));}
 await until(()=>p.evaluate(()=>window.testState.players.length===16));await delay(4200);const f0=await p.evaluate(()=>window.pochaMetrics());await delay(2400);const f1=await p.evaluate(()=>window.pochaMetrics());stats.fullRoom={...f1,networkBytesPerSecond:Math.round((f1.receivedBytes-f0.receivedBytes)/(f1.networkSeconds-f0.networkSeconds))};check('16 rendered players with two browsers and 14 protocol clients');
 for(const s of loadClients)s.close();
 await q.locator('#help').click();await q.getByRole('button',{name:/포차 나가기/}).click();await q.waitForFunction(()=>window.pochaMetrics&&!window.testState);
 await q.getByLabel('비밀방',{exact:true}).check();await q.locator('#enter').click();await q.waitForSelector('#profile');const secret=(await q.locator('#roomLabel').innerText()).slice(0,5);
 assert.equal(new URL(q.url()).searchParams.has('room'),false);assert.equal(await q.locator('#invite').getAttribute('aria-label'),'비밀방 코드 복사');
 const visitor=await B.newPage();try{await visitor.goto(url+'/?room='+secret);await visitor.waitForFunction(()=>window.pochaMetrics);await visitor.locator('#enter').click();await visitor.waitForFunction(()=>document.querySelector('#roomCode').value===''&&!document.querySelector('#enter').disabled);
  await visitor.locator('#browseTab').click();await visitor.getByRole('button',{name:/달손님의 포차/}).waitFor();assert.equal(await visitor.getByRole('button',{name:/별손님의 포차/}).count(),0);
  await visitor.locator('#joinTab').click();await visitor.locator('#roomCode').fill(secret);await visitor.locator('#enter').click();await visitor.waitForSelector('#profile');assert.ok((await visitor.locator('#roomLabel').innerText()).includes(secret));
 }finally{await visitor.close();}
 check('Private room is absent from the list, refuses direct invite, and accepts an entered code');
 assert.deepEqual(errors,[]);stats.browser=await A.version();stats.gpu=await p.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});stats.checks=checks;stats.errors=errors;await fs.writeFile(path.join(root,'docs/performance.json'),JSON.stringify(stats,null,2));
 if(process.env.POCHA_VIDEO==='1'){const video=p.video();await cA.close();cA=null;const vpath=await video.path();await fs.rename(vpath,path.join(out,'gameplay.webm'));}
} catch(e){if(p)try{await snap('test-failure');console.error('last player',await current(p));}catch{}throw e;}
finally{for(const s of loadClients)s.close();if(cA)await cA.close();if(cB)await cB.close();if(A)await A.close();if(B)await B.close();srv.kill();}

