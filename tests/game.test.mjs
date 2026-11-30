import test from 'node:test';import assert from 'node:assert/strict';
import {Room,pathTo} from '../server/game.mjs';import {CFG,tables,seats,floor,restroomX,inside,openAt,wc,kitchen} from '../shared/world.mjs';
import {LocalMovement} from '../src/local-movement.mjs';
function setup(){const r=new Room('TEST2'),a=r.join('단골',0),b=r.join('손님',2);return {r,a,b};}
test('restroom relief resets only the acting player, including in the shared snapshot',()=>{
 const {r,a,b}=setup();Object.assign(a,{x:restroomX,z:-2.6,drunk:60,glass:'dal'});
 Object.assign(b,{drunk:30,glass:'gold',stars:2,chaseEnd:100});
 act(r,a,'relief');r.tick(.05);
 const players=r.snapshot().players;
 assert.deepEqual(players.map(p=>[p.id,p.drunk,p.glass,p.stars,p.mode]),[[a.id,0,null,0,'sick'],[b.id,30,'gold',2,'idle']]);
 assert.deepEqual(r.events.filter(e=>e.type==='sick').map(e=>e.id),[a.id]);
});
test('the roster scales up and down at every star; the owner remains present',()=>{
 const {r,a}=setup();a.chaseEnd=100;
 const ids=['staff1','staff2','police1','police2'];
 for(const stars of [0,1,2,3,4,5,4,3,2,1,0]){
   a.stars=stars;r.tick(.05);const s=r.snapshot();
   assert.ok(s.npc);assert.deepEqual(s.backup.map(n=>n.id),ids.slice(0,Math.max(0,stars-1)));
 }
});
test('each low tier resets all stars on capture',()=>{
 for(const stars of [1,2,3]){
   const {r,a}=setup();Object.assign(a,{stars,chaseEnd:100,x:0,z:5});Object.assign(r.npc,{x:0,z:5.8,target:a.id,state:'attack',age:.4});
   r.tick(.05);assert.equal(a.mode,'hit');assert.equal(a.stars,0);tick(r,2);assert.equal(a.mode,'idle');
 }
});
test('officers use the individual target tier; a taser lasts 30 wall-clock seconds across reconnect',()=>{
 let wall=100000;const r=new Room('STUN','private',()=>wall),p=r.join('손님',0),b=r.join('구경',1);
 Object.assign(p,{x:-3.7,z:7.1,stars:4,chaseEnd:99});Object.assign(b,{stars:2,chaseEnd:99});
 tick(r,3.3);assert.equal(p.mode,'stunned');assert.equal(b.mode,'idle');
 const start=p.wakeAt-CFG.stunSeconds*1000;assert.equal(start,wall);
 const pos=[p.x,p.z];r.input(p,{x:1,z:0});act(r,p,'sit');tick(r,1);assert.deepEqual([p.x,p.z],pos);assert.equal(p.seat,-1);
 r.leave(p);wall=start+29999;const back=r.join('돌아옴',0,p.token,true);r.tick(.05);assert.equal(back.mode,'stunned');
 assert.equal(r.snapshot().players.find(v=>v.id===p.id).stunLeft,1);
 wall=start+30000;r.tick(.05);assert.equal(back.mode,'idle');assert.equal(back.stars,0);
});
test('a live round ejects only its five-star target, with a clean immediate readmission',()=>{
 const {r,a,b}=setup();Object.assign(a,{x:4.1,z:7.1,stars:5,chaseEnd:100});
 let expelled;r.onExpel=p=>{expelled=p;};tick(r,3.3);
 assert.equal(expelled,a);assert.equal(r.expelled.has(a.token),true);assert.equal(r.sleepers.has(a.token),false);
 assert.equal(r.players.has(a.id),false);assert.ok(r.players.has(b.id));assert.equal(b.stars,0);
 assert.equal(r.events.filter(e=>e.type==='shot').length,1);assert.equal(r.events.some(e=>e.type==='tased'),false);
 const fresh=r.join(a.name,a.look);assert.notEqual(fresh.id,a.id);assert.equal(fresh.stars,0);
});
function tick(r,s){for(let i=0;i<Math.ceil(s*20);i++)r.tick(.05);}
function act(r,p,action,extra={}){r.act(p,{action,seq:p.seen+1,...extra});}
function sit(r,p,i){const s=seats[i];p.x=s.x+s.dx*.8;p.z=s.z+s.dz*.8;act(r,p,'sit',{value:i});}
test('only a wanted standing player in reach can knock down the owner, one award per fall',()=>{
 const {r,a,b}=setup();Object.assign(r.npc,{x:0,z:5});Object.assign(a,{x:0,z:5.8,chaseEnd:99});
 const hit=p=>act(r,p,'attack');
 hit(a);assert.equal(a.stars,0);assert.notEqual(r.npc.state,'down');
 a.stars=1;a.x=4;tick(r,.2);hit(a);assert.equal(a.stars,1);
 Object.assign(r.npc,{x:0,z:5});a.x=0;tick(r,.05);a.lastAttack=-10;a.lastAct=-10;hit(a);
 assert.equal(a.stars,2);assert.equal(r.npc.state,'down');
 Object.assign(b,{x:.25,z:5,stars:1,chaseEnd:99});hit(b);hit(a);assert.equal(b.stars,1);assert.equal(a.stars,2);
 tick(r,CFG.ownerDown+.1);assert.equal(r.npc.state,'gettingUp');hit(b);assert.equal(b.stars,1);
 tick(r,CFG.ownerRecover);hit(b);assert.equal(b.stars,2);assert.equal(r.events.filter(e=>e.type==='ownerDown').length,2);
 tick(r,CFG.ownerDown+CFG.ownerRecover+.15);a.stars=5;hit(a);assert.equal(a.stars,5);
});
test('a reconnect reclaims its seat only if no other guest took it',()=>{
 const {r,a,b}=setup();sit(r,a,0);r.leave(a);r.join('a',0,a.token,true);assert.equal(a.seat,0);
 r.leave(a);sit(r,b,0);r.join('a',0,a.token,true);assert.equal(a.seat,-1);assert.equal(b.seat,0);
});
test('an attack cannot hit through a wall or while seated or incapacitated',()=>{
 const {r,a}=setup();Object.assign(a,{x:floor.left-.5,z:0,stars:1,chaseEnd:99});
 Object.assign(r.npc,{x:floor.left+.5,z:0});
 act(r,a,'attack');assert.equal(a.stars,1);assert.notEqual(r.npc.state,'down');
 Object.assign(a,{x:r.npc.x,z:r.npc.z+.5,lastAct:-10,lastAttack:-10,seat:0});
 act(r,a,'attack');assert.equal(a.stars,1);
 Object.assign(a,{seat:-1,mode:'hit',lastAct:-10});
 act(r,a,'attack');assert.equal(a.stars,1);assert.equal(r.events.filter(e=>e.type==='ownerDown').length,0);
});
test('local movement starts, reverses and stops while snapshots are in flight',()=>{
  const m=new LocalMovement(),base={x:0,z:6,seat:-1,mode:'idle',yaw:0,step:0,moveSeq:0,moveAt:0};
  const right={x:1,z:0,run:false},left={x:-1,z:0,run:false},stop={x:0,z:0,run:false};
  m.accept(base,0,0);
  const first=m.record(right,10);
  assert.ok(m.sample(26).x>.04);
  m.record(left,210);m.record(stop,310);
  const stoppedX=m.sample(311).x;
  assert.ok(Math.abs(stoppedX-.275)<.001);
  m.accept({...base,x:.275,moveSeq:first,moveAt:2},2.1,500);
  assert.ok(Math.abs(m.sample(550).x-stoppedX)<.001);
  m.accept({...base,x:.275,moveSeq:3,moveAt:2.3},2.5,800);
  assert.ok(Math.abs(m.sample(1200).x-stoppedX)<.001);
});
test('predicted running respects solid scenery, seats and authoritative forced motion',()=>{
  const m=new LocalMovement(),table=tables[0],p={x:table.x,z:table.z+1.6,seat:-1,mode:'idle',moveSeq:0,moveAt:0};
  m.accept(p,0,0);m.record({x:0,z:-1,run:true},0);
  const blocked=m.sample(700);assert.ok(openAt(blocked.x,blocked.z));assert.ok(blocked.z>table.z+1);
  const sitting={...p,x:seats[0].x,z:seats[0].z,seat:0};m.accept(sitting,.2,710);
  assert.equal(m.sample(1100),sitting);
  const hit={...p,x:5,z:4,mode:'hit'};m.accept(hit,.4,1150);assert.equal(m.sample(1250),hit);
  m.accept({...p,x:5,z:4},2.1,1400);assert.equal(m.sample(1400).z,4);
});
test('server acknowledges processed movement and accepts older clients without a sequence',()=>{
  const {r,a}=setup();const x=a.x;
  r.input(a,{moveSeq:5,x:1,z:0});r.input(a,{moveSeq:4,x:-1,z:0});
  tick(r,.1);const p=r.snapshot().players.find(p=>p.id===a.id);
  assert.equal(p.moveSeq,5);assert.equal(p.moveAt,0);assert.ok(a.x>x);
  r.input(a,{x:0,z:0});tick(r,.05);assert.equal(a.step,0);
});
test('larger floor preserves four four-seat tables and walkable approaches',()=>{
 const area=(floor.right-floor.left)*(floor.front-floor.back);
 assert.ok(Math.abs(area/(9.15*7.70)-1.25)<.001);
 assert.equal(tables.length,4);assert.equal(seats.length,16);
 assert.ok(tables[1].x-tables[0].x>4.5&&tables[0].z-tables[2].z>3.9);
 const entry={x:0,z:floor.front+.9};
 for(const s of seats){
  const t=tables[s.t],goal={x:s.x+s.dx*.6,z:s.z+s.dz*.6};
  assert.ok(Math.abs(Math.hypot(s.x-t.x,s.z-t.z)-1.08)<1e-6);
  assert.ok(inside(s.x,s.z)&&openAt(goal.x,goal.z));
  const route=pathTo(entry,goal);assert.ok(route.length);
  assert.ok(Math.hypot(route.at(-1)[0]-goal.x,route.at(-1)[1]-goal.z)<.4);
 }
 assert.ok(inside(0,3.5)&&openAt(0,3.5));assert.ok(!inside(0,floor.front+.01));
 assert.ok(!openAt(floor.left,0)&&!openAt(floor.right,-1));
 const wcPath=pathTo(entry,{x:restroomX,z:-2.5});assert.ok(wc(...wcPath.at(-1)));
});
test('an occupied seat is exclusive, standing and disconnect release it',()=>{let {r,a,b}=setup();sit(r,a,0);sit(r,b,0);assert.equal(a.seat,0);assert.equal(b.seat,-1);
 tick(r,.25);act(r,a,'stand');assert.ok(openAt(a.x,a.z));tick(r,.25);sit(r,b,0);assert.equal(b.seat,0);r.leave(b);assert.equal(b.seat,-1);});
test('orders, caps, finite servings, shared glasses and replayed sequences',()=>{let {r,a,b}=setup();sit(r,a,0);sit(r,b,1);tick(r,.3);act(r,a,'order',{value:'dal'});tick(r,.25);act(r,a,'pour');assert.equal(a.glass,null);tick(r,.2);act(r,a,'open');tick(r,.6);
 let bt=r.tables[0].bottles[0];bt.left=1;act(r,a,'give',{value:b.id});act(r,b,'pour');assert.equal(bt.left,0);assert.equal(b.glass,'dal');
 tick(r,.8);let seq=b.seen+1;r.act(b,{seq,action:'drink'});r.act(b,{seq,action:'drink'});assert.equal(b.drunk,15);assert.equal(b.glass,null);assert.equal(r.events.filter(e=>e.type==='drink').length,1);
 tick(r,1);act(r,b,'drink');assert.equal(b.drunk,15);act(r,a,'order',{value:'egg'});assert.deepEqual(r.tables[0].food,['egg']);});
test('threshold produces a single event and independent shop, alley and WC triggers',()=>{for(const loc of [[0,0,true],[6.8,-2.7,false],[0,5,false]]){let {r,a}=setup();Object.assign(a,{x:loc[0],z:loc[1],drunk:96,glass:'gold'});act(r,a,'drink');tick(r,1.3);
 assert.equal(a.drunk,0);assert.equal(a.mode,'sick');assert.equal(a.stars,Number(loc[2]));tick(r,2);assert.equal(r.events.filter(e=>e.type==='sick').length,1);}});
test('toilet relief begins at 60, preserves existing anger and caps at five',()=>{let {r,a}=setup();Object.assign(a,{x:6.8,z:-2.5,drunk:59,stars:2,chaseEnd:50});act(r,a,'relief');assert.equal(a.drunk,59);tick(r,.25);a.drunk=60;act(r,a,'relief');assert.equal(a.stars,2);assert.equal(a.drunk,0);a.mode='idle';Object.assign(a,{x:0,z:0,stars:5});r.vomit(a);assert.equal(a.stars,5);});
test('grid path visits legal cells around tables and reaches the restroom door',()=>{let path=pathTo(kitchen,{x:6.75,z:-2.83});assert.ok(path.length>20);for(const [x,z] of path)assert.ok(openAt(x,z,.215));assert.ok(wc(...path.at(-1)));});
test('pursuit hits the right player, applies knockback, allows recovery and returns',()=>{let {r,a,b}=setup();Object.assign(a,{x:-.65,z:1.6,drunk:99,glass:'dal'});act(r,a,'drink');let hit=false,ret=false;
 for(let i=0;i<600;i++){r.tick(.05);assert.ok(openAt(r.npc.x,r.npc.z,.212));if(a.mode==='hit')hit=true;if(r.npc.state==='return')ret=true;}
 assert.ok(hit&&ret);assert.equal(a.mode,'idle');assert.equal(a.stars,0);assert.equal(r.npc.state,'idle');assert.ok(!r.events.some(e=>e.type==='hit'&&e.id===b.id));});
test('server movement is bounded by scenery and does not accept client status fields',()=>{let {r,a}=setup();Object.assign(a,{x:-2.85,z:3.05});for(let i=0;i<80;i++){r.input(a,{x:0,z:-10,run:true,drunk:99,stars:5});r.tick(.05);assert.ok(openAt(a.x,a.z));}assert.equal(a.stars+a.drunk,0);assert.ok(a.z>1.98);});
test('resume secrets restore state during grace; public snapshots hide secrets',()=>{let {r,a}=setup();a.drunk=45;sit(r,a,0);r.leave(a);let token=a.token,back=r.join('new',1,token);assert.equal(back.id,a.id);assert.equal(back.drunk,45);assert.equal(back.seat,-1);assert.ok(!JSON.stringify(r.snapshot()).includes(token));r.leave(back);tick(r,CFG.reconnect+1);assert.notEqual(r.join('new',1,token).id,a.id);});
test('sixteen places per room and isolated room state',()=>{const r=new Room('16');for(let i=0;i<16;i++)r.join('손님',i%4);assert.throws(()=>r.join('17',0));assert.equal(new Room('else').players.size,0);});

