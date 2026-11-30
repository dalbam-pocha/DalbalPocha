import http from 'node:http';
import fs from 'node:fs';
import {networkInterfaces} from 'node:os';
import path from 'node:path';
import {randomInt} from 'node:crypto';
import {WebSocketServer} from 'ws';
import {CFG} from '../shared/world.mjs';
import {Room} from './game.mjs';
const root=path.resolve(process.argv[2]||'client'),port=Number(process.env.PORT||4173);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  if(req.method==='GET'&&req.url==='/api/rooms'){
    const list=[];
    for(const room of rooms.values())if(room.visibility==='public'&&room.players.size){
      list.push({code:room.code,title:room.title,count:room.players.size,cap:CFG.cap});
    }
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(list));return;
  }
  let f;try{let url=new URL(req.url,'http://local');f=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));}catch{res.writeHead(400).end();return;}
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});fs.createReadStream(f).pipe(res);});
const ws=new WebSocketServer({server,path:'/play',maxPayload:4096}),rooms=new Map();
const send=(s,m)=>{if(s.readyState===1&&s.bufferedAmount<150000)s.send(JSON.stringify(m));};
const lan=Object.entries(networkInterfaces()).sort(([a],[b])=>Number(/virtual|vpn|wsl|vmware/i.test(a))-Number(/virtual|vpn|wsl|vmware/i.test(b))).flatMap(([,rows])=>rows||[]).find(n=>n.family==='IPv4'&&!n.internal)?.address;
const owners=new WeakMap();
function eject(s,code){
  if(!s)return;
  s.room=null;send(s,{type:'ejected',code});s.close(4003,'room exit');
}
ws.on('connection',s=>{let room,p,count=0,windowTime=Date.now();s.lastSeen=Date.now();s.on('pong',()=>s.lastSeen=Date.now());
  s.on('error',()=>{});s.on('message',raw=>{if(p&&owners.get(p)!==s)return;
    const now=Date.now();if(now-windowTime>=1000){count=0;windowTime=now;}if(++count>160){s.close(1008,'rate limit');return;}
    let m;try{m=JSON.parse(raw);}catch{return;}if(!m||typeof m!=='object')return;
    s.lastSeen=now;if(m.type==='pong'||count>65)return;
    if(!p){if(m.type!=='join')return;let code=String(m.code||'').toUpperCase().trim();
      const via=m.via??(code?'code':'create');
      if(via==='create'&&!code){
        do{code=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');}while(rooms.has(code));
        room=new Room(code,m.visibility==='public'?'public':'private');
        room.onExpel=player=>{const current=owners.get(player);owners.delete(player);eject(current,code);};
      }else{
        room=rooms.get(code);
        if(via==='resume'&&room?.expelled.has(m.token)){eject(s,code);return;}
        const discovery=via==='directory'||via==='invite';
        if(!room||!['code','directory','invite','resume'].includes(via)||
           (discovery&&(room.visibility!=='public'||!room.players.size))||
           (via==='resume'&&!room.sleepers.has(m.token)&&![...room.players.values()].some(v=>v.token===m.token))){
          send(s,{type:'error',text:discovery?'참여할 수 있는 공개방이 아니에요. 비밀방은 코드를 입력해 주세요.':'이 코드로 입장할 수 없어요. 방 코드를 확인해 주세요.'});return;
        }
      }
      const resume=via==='resume';
      p=resume?[...room.players.values()].find(v=>v.token===m.token):undefined;
      const previous=p&&owners.get(p);
      try{if(p)p.input={x:0,z:0,run:false};else p=room.join(m.name,m.look,resume||via==='code'?m.token:undefined,resume);}catch(e){send(s,{type:'error',text:e.message});return;}
      owners.set(p,s);rooms.set(code,room);s.room=room;
      if(previous)previous.room=null;
      s.cursor=resume&&Number.isSafeInteger(m.cursor)?Math.max(0,Math.min(room.eseq,m.cursor)):room.eseq-1;
      send(s,{type:'joined',id:p.id,token:p.token,seen:p.seen,code,visibility:room.visibility,renewAfterMs:process.env.POCHA_HOSTED==='vercel'?215000+randomInt(15000):undefined,lanHost:(!process.env.HOST||process.env.HOST==='0.0.0.0')&&lan?lan+':'+server.address().port:undefined});
      send(s,room.snapshot());if(previous)previous.close(4001,'session continued');return;}
    if(m.type==='input')room.input(p,m);if(m.type==='action'){const error=room.act(p,m);if(error)send(s,{type:'notice',text:error});}});
  s.on('close',()=>{if(p&&owners.get(p)===s){owners.delete(p);room.leave(p);}s.room=null;});});
let ticks=0;
setInterval(()=>{ticks++;for(const [code,r] of rooms){r.tick(1/CFG.hz);if(!r.players.size&&!r.sleepers.size&&!r.expelled.size)rooms.delete(code);}
  if(ticks%(CFG.hz/CFG.snapshotHz)===0){const frames=new Map();for(const s of ws.clients){const r=s.room;if(!r)continue;
    if(!frames.has(r))frames.set(r,JSON.stringify(r.snapshot()));if(s.readyState===1&&s.bufferedAmount<150000){
      s.send(frames.get(r));let events=r.events.filter(e=>e.n>s.cursor);if(events.length){send(s,{type:'events',events});s.cursor=events.at(-1).n;}}}}
  if(ticks%(CFG.hz*15)===0)for(const s of ws.clients){
    if(Date.now()-s.lastSeen>90000)s.terminate();
    else if(s.readyState===1){send(s,{type:'ping'});s.ping();}
  }
},1000/CFG.hz);
server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('달밤포차  http://localhost:'+server.address().port));

