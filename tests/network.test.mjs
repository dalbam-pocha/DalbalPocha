import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
test('two WebSocket clients share a room, action stream, movement and restored identity',{timeout:15000},async()=>{const root=fileURLToPath(new URL('../',import.meta.url));
 const srv=spawn(process.execPath,['server/pocha.cjs'],{cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1'},stdio:['ignore','pipe','pipe'],windowsHide:true});
 let sockets=[];try{const port=await new Promise((r,j)=>{srv.stdout.once('data',v=>r(String(v).match(/localhost:(\d+)/)[1]));srv.once('error',j);srv.once('exit',c=>j(Error('server exit '+c)));});
 const listing=async()=>{let response=await fetch('http://127.0.0.1:'+port+'/api/rooms');assert.equal(response.status,200);return response.json();};
 async function join(name,code,token,options={}){const s=new WebSocket('ws://127.0.0.1:'+port+'/play');sockets.push(s);let packets=[];s.onmessage=e=>packets.push(JSON.parse(e.data));
 await new Promise((r,j)=>{s.onopen=r;s.onerror=j;});s.send(JSON.stringify({type:'join',name,code,token,...options}));return {s,packets,wait:async f=>{let end=Date.now()+3500;while(Date.now()<end){let m=packets.find(f);if(m)return m;await new Promise(r=>setTimeout(r,15));}throw Error('packet timeout');}};}
 let A=await join('A'),a=await A.wait(m=>m.type==='joined'),B=await join('B',a.code),b=await B.wait(m=>m.type==='joined');assert.notEqual(a.id,b.id);
 await A.wait(m=>m.type==='state'&&m.players.length===2);A.s.send(JSON.stringify({type:'action',action:'chat',seq:1,value:'건배!'}));await B.wait(m=>m.events?.some(e=>e.value==='건배!'&&e.id===a.id));
 const initial=(await A.wait(m=>m.type==='state')).players.find(p=>p.id===a.id).z;
 A.s.send(JSON.stringify({type:'input',x:0,z:1}));await B.wait(m=>m.type==='state'&&m.players.some(p=>p.id===a.id&&p.z>initial+.2));
 await new Promise(r=>{A.s.onclose=r;A.s.close();});await B.wait(m=>m.events?.some(e=>e.type==='leave'&&e.id===a.id));
 let C=await join('resume',a.code,a.token),c=await C.wait(m=>m.type==='joined');assert.equal(c.id,a.id);
 const handoff=await join('resume',a.code,a.token,{via:'resume',cursor:0});
 const continued=await handoff.wait(m=>m.type==='joined');assert.equal(continued.id,a.id);
 await handoff.wait(m=>m.type==='state'&&m.players.length===2);
 handoff.s.send(JSON.stringify({type:'action',action:'chat',seq:2,value:'다시 연결'}));
 await new Promise(r=>setTimeout(r,550));
 handoff.s.send(JSON.stringify({type:'action',action:'chat',seq:3,value:'연결 유지'}));
 await B.wait(m=>m.events?.some(e=>e.value==='연결 유지'&&e.id===a.id));
 let D=await join('separate');const d=await D.wait(m=>m.type==='joined');assert.notEqual(d.code,c.code);await D.wait(m=>m.type==='state'&&m.players.length===1);
 assert.deepEqual(await listing(),[]);
 for(const via of ['directory','invite']){
  const attempt=await join('guest',a.code,null,{via,visibility:'public'});await attempt.wait(m=>m.type==='error');
 }
 const pub=await join('호박',null,null,{via:'create',visibility:'public'}),host=await pub.wait(m=>m.type==='joined');
 const row={code:host.code,title:'호박의 포차',count:1,cap:16};assert.deepEqual(await listing(),[row]);
 const guests=[];for(let i=0;i<15;i++){const g=await join('손님',host.code,null,{via:'directory'});await g.wait(m=>m.type==='joined');guests.push(g);}
 assert.deepEqual(await listing(),[{...row,count:16}]);const full=await join('late',host.code,null,{via:'directory'});await full.wait(m=>m.type==='error');
 const rollover=await join('호박',host.code,host.token,{via:'resume'});
 assert.equal((await rollover.wait(m=>m.type==='joined')).id,host.id);
 await rollover.wait(m=>m.type==='state'&&m.players.length===16);
 assert.deepEqual(await listing(),[{...row,count:16}]);
 await Promise.all([rollover,...guests].map(g=>new Promise(r=>{g.s.onclose=r;g.s.close();})));
 // The client's close handshake can finish just before the server's close callback.
 const deadline=Date.now()+2000;let remaining=await listing();
 while(remaining.length&&Date.now()<deadline){await new Promise(r=>setTimeout(r,20));remaining=await listing();}
 assert.deepEqual(remaining,[]);const stale=await join('late',host.code,null,{via:'directory'});await stale.wait(m=>m.type==='error');
 }finally{for(const s of sockets)s.close();srv.kill();}});

