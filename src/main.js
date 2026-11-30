import {loadLettering} from './geometry.js';
import {View,loadEnvironment} from './scene.js';
import {outfits,drinks,food,seats,wc,nearestSeat,stage,CFG} from '../shared/world.mjs';
import {toggle,volume,volumes,effect} from './audio.js';
import {LocalMovement} from './local-movement.mjs';
import {RoomLink} from './room-link.mjs';
const $=id=>document.getElementById(id),el=(tag,text)=>{let n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const icon={sound:'<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>',mute:'<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16 9 5 6m0-6-5 6"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4 2c-1.1.8-1.6 1.3-1.6 2.7m0 2.7v.1"/>',copy:'<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'};
function setIcon(n,k){n.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icon[k]+'</svg>';}
setIcon($('sound'),'mute');setIcon($('help'),'help');setIcon($('invite'),'copy');
let view,game,id,code='',seq=0,lobbyMode='create',bottleIndex=0,lastEvents=0,ready=false,pending=false,context=null;
let shareLink='',roomVisibility='private',prefilledInvite=false;
let listTimer,listRequest,listKey;
let joined=false,lastMotion=null,lastSent=0;
let pendingInteraction=null;
let look=Math.max(0,Math.min(3,Number(localStorage.getItem('pocha.look'))||0)),keys=new Set(),bytes=0,since=performance.now(),noticeTimer;
let saved=JSON.parse(sessionStorage.getItem('pocha.session')||'null');
const reentry=sessionStorage.getItem('pocha.reentry');
function notice(msg){$('notice').textContent=msg;$('notice').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.remove('show'),3200);}
function me(){return game?.players.find(p=>p.id===id);}
function textLog(msg){const n=el('div',msg);$('log').append(n);while($('log').children.length>24)$('log').firstChild.remove();$('log').scrollTop=$('log').scrollHeight;}
function stopListing(){clearInterval(listTimer);listRequest?.abort();listRequest=null;}
async function refreshRooms(){
 if(lobbyMode!=='directory'||game||listRequest)return;
 const request=new AbortController();listRequest=request;
 try{
  const response=await fetch('./api/rooms',{cache:'no-store',signal:request.signal});
  if(!response.ok)throw Error('directory');
  const rooms=await response.json();if(request.signal.aborted)return;
  const key=JSON.stringify(rooms);
  if(key!==listKey){
   const rows=rooms.map(room=>{
    const b=el('button');b.className='room-entry';b.disabled=room.count>=room.cap;
    b.append(el('span',room.title),el('small',room.count+' / '+room.cap+(b.disabled?' · 만석':' · 입장 →')));
    b.onclick=()=>enter('directory',room.code);return b;
   });
   $('roomRows').replaceChildren(...rows);listKey=key;
  }
  $('roomStatus').textContent=rooms.length?'':'아직 영업 중인 공개방이 없어요.';
 }catch{if(!request.signal.aborted){listKey=null;$('roomRows').replaceChildren();$('roomStatus').textContent='목록을 불러오지 못했어요. 새로고침해 주세요.';}}
 finally{if(listRequest===request)listRequest=null;}
}
function mode(next){
 stopListing();lobbyMode=next;
 for(const [tab,key] of [['createTab','create'],['browseTab','directory'],['joinTab','code']]){
  $(tab).classList.toggle('active',key===next);$(tab).setAttribute('aria-pressed',String(key===next));
 }
 $('codeRow').hidden=next!=='code';$('visibility').hidden=next!=='create';$('directory').hidden=next!=='directory';
 $('enter').hidden=next==='directory';$('enter').firstElementChild.textContent=next==='code'?(reentry&&$('roomCode').value===reentry?'같은 방에 다시 입장':'포차에 합류하기'):'포차 열기';
 if(next==='directory'){if(listKey==null)$('roomStatus').textContent='공개방을 찾는 중…';refreshRooms();listTimer=setInterval(refreshRooms,4000);}
}
$('createTab').onclick=()=>mode('create');$('browseTab').onclick=()=>mode('directory');$('joinTab').onclick=()=>mode('code');
$('refreshRooms').onclick=refreshRooms;$('roomCode').oninput=()=>{prefilledInvite=false;};
$('nickname').value=localStorage.getItem('pocha.name')||'';
const inviteCode=new URL(location.href).searchParams.get('room');if(inviteCode){mode('code');$('roomCode').value=inviteCode.toUpperCase();prefilledInvite=true;}else if(reentry){$('roomCode').value=reentry;$('exitReason').hidden=false;mode('code');}else mode('create');
outfits.forEach((name,i)=>{const b=el('button');b.className='look'+(i===look?' selected':'');b.setAttribute('aria-pressed',String(i===look));
 let img=el('img');img.alt='';img.src='./assets/look'+i+'.png';b.append(img,el('span',name));b.onclick=()=>{look=i;localStorage.setItem('pocha.look',i);view?.select(i);
 [...$('looks').children].forEach((v,j)=>{v.classList.toggle('selected',i===j);v.setAttribute('aria-pressed',String(i===j));});};$('looks').append(b);});
function resumeRequest(){return saved&&(game||!inviteCode||saved.code===inviteCode)?{type:'join',via:'resume',code:saved.code,token:saved.token,cursor:game?lastEvents:undefined}:null;}
const link=new RoomLink({resume:resumeRequest,joined:onJoined,packet:onPacket,waiting(){
 if(joined||!pending){notice('연결을 복구하고 있어요.');keys.clear();}
 joined=false;pending=true;$('cancelReconnect').hidden=false;
},failed(text,via){
 if(via==='ejected'){
   const lastCode=text||saved?.code||code;
   if(lastCode)sessionStorage.setItem('pocha.reentry',lastCode);
   saved=null;sessionStorage.removeItem('pocha.session');location.replace(location.pathname);return;
 }
 pending=false;$('enter').disabled=false;notice(text);
 if(via==='expired'){saved=null;sessionStorage.removeItem('pocha.session');setTimeout(()=>location.replace(location.pathname),1600);return;}
 if(via==='invite'){prefilledInvite=false;$('roomCode').value='';$('roomCode').focus();}
 if(via==='directory')refreshRooms();
}});
function send(m){if(joined)link.send(m);}
const act=(action,extra={})=>send({type:'action',action,seq:++seq,...extra});
function enter(via=lobbyMode,selectedCode=''){
 if(pending||!ready)return;let name=$('nickname').value.trim()||'밤손님';
 const resume=via==='resume';
 let room=resume?saved?.code:via==='directory'?selectedCode:via==='code'?$('roomCode').value.trim().toUpperCase():'';
 if(via==='directory'&&!room)return;
 if(via==='code'&&!/^[A-Z2-9]{5}$/.test(room)){notice('초대받은 5자리 방 코드를 입력해 주세요.');$('roomCode').focus();return;}
 pending=true;$('enter').disabled=true;localStorage.setItem('pocha.name',name);
 link.connect(resume?resumeRequest():{type:'join',name,look,code:room,via:via==='code'&&prefilledInvite?'invite':via,
  visibility:via==='create'?document.querySelector('input[name="visibility"]:checked').value:undefined});
}
function onJoined(m,seamless){
   if(id!==m.id)lastEvents=0;
   seq=id===m.id?Math.max(seq,m.seen||0):m.seen||0;id=m.id;code=m.code;pending=false;
   saved={code,token:m.token};sessionStorage.setItem('pocha.session',JSON.stringify(saved));sessionStorage.removeItem('pocha.reentry');$('exitReason').hidden=true;$('cancelReconnect').hidden=true;
   stopListing();roomVisibility=m.visibility||'private';const isPublic=roomVisibility==='public';
   document.body.classList.add('play');$('lobby').hidden=$('location').hidden=true;$('game').hidden=false;history.replaceState({},'',location.pathname+(isPublic?'?room='+code:''));
   const share=new URL(location.href);if(m.lanHost&&['localhost','127.0.0.1'].includes(share.hostname))share.host=m.lanHost;shareLink=share.href;
   $('invite').title=isPublic?'초대 링크 복사':'비밀방 코드 복사';$('invite').setAttribute('aria-label',$('invite').title);
   joined=true;pendingInteraction=null;view.movement=new LocalMovement();lastMotion=null;
   if(seamless)syncMovement();else{clearMovement();document.activeElement?.blur();}
}
function onPacket(m,size){
 bytes+=size;
 if(m.type==='notice'){pendingInteraction=null;notice(m.text);return;}
 if(m.type==='state'){game=m;view.updateState(m,id);hud();return;}
 if(m.type==='events')for(const ev of m.events){if(ev.n<=lastEvents)continue;lastEvents=ev.n;view.event(ev);
   if(ev.type!=='sick'||ev.id===id||ev.shop)effect(ev.type);
   if(ev.type==='chat'||ev.type==='emote')textLog(ev.name+'  '+ev.value);if(ev.type==='join'||ev.type==='leave')textLog(ev.name+(ev.type==='join'?' 님이 들어왔어요.':' 님이 나갔어요.'));
   if(ev.type==='ownerDown')notice(ev.name+' 님이 사장님을 넘어뜨렸어요! ★ '+ev.stars);
   if(ev.type==='tased')notice(ev.name+' 님이 테이저건에 맞았어요.');
   if(ev.type==='shot')textLog(ev.name+' 님이 실탄에 맞아 퇴장했어요.');
   if(ev.type==='sick'&&ev.shop)notice(ev.name+' 님, 사장님이 빗자루를 들었어요!');
   if(ev.type==='sick'&&!ev.shop&&ev.id===id)notice('한결 속이 편해졌어요.');
   if(ev.type==='hit')notice(ev.name+' 님, 빗자루에 데굴데굴!');if(ev.type==='escape'&&ev.id===id)notice('사장님이 놓쳤어요.');}
}
function checkLink(){if(ready)link.check();}
setInterval(checkLink,1000);addEventListener('online',checkLink);addEventListener('pageshow',checkLink);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkLink();});
$('enter').onclick=()=>enter();for(const n of [$('nickname'),$('roomCode')])n.onkeydown=e=>{if(e.key==='Enter')enter();};
function hud(){const p=me();if(!p)return;const seated=p.seat>=0,t=seated?game.tables[seats[p.seat].t]:null,b=t?.bottles[bottleIndex];
 $('miniLook').style.backgroundImage='url("./assets/look'+p.look+'.png")';$('myName').textContent=p.name;$('roomLabel').textContent=code+'  ·  '+(roomVisibility==='public'?'공개방':'비밀방')+'  ·  '+game.players.length+' / 16';
 const stars=$('stars');if(stars.dataset.n!==String(p.stars)){stars.dataset.n=p.stars;stars.innerHTML='<span class="on">'+'★'.repeat(p.stars)+'</span>'+'☆'.repeat(5-p.stars);stars.setAttribute('aria-label',p.stars+' / 5');}
 const pursuit=$('pursuit');pursuit.hidden=!p.stars;const squads=['','사장님','사장님 · 직원 1','사장님 · 직원 2','직원 2 · 사장님 · 경찰 1 (테이저)','직원 2 · 사장님 · 경찰 2 (실탄)'];
 pursuit.textContent=p.mode==='stunned'?'기절 · '+p.stunLeft+'초 후 깨어나요':squads[p.stars];
 const meter=$('meter');
 if(meter.dataset.player!==p.id||meter.dataset.drunk!==String(p.drunk)){
   meter.dataset.player=p.id;meter.dataset.drunk=String(p.drunk);
   const color=p.drunk>=80?'#e97b69':p.drunk>=60?'#eda16d':p.drunk>=30?'#e5c96d':'#a5c68b';
   $('stage').textContent=stage(p.drunk);$('percent').textContent=p.drunk+'%';$('stage').style.color=color;
   meter.classList.toggle('risk',p.drunk>=80);const bar=meter.querySelector('i');
   bar.style.width=p.drunk+'%';bar.style.background=color;
 }
 $('tableTools').hidden=!seated;$('drink').hidden=!p.glass||p.mode==='stunned';$('useBottle').textContent=!b?'술 주문':!b.open?'병 열기':b.left===0?'빈 병':'잔 채우기 · '+b.left;
 $('give').hidden=!seated||!b?.open||!b.left||!game.players.some(q=>q.id!==id&&q.seat>=0&&seats[q.seat].t===seats[p.seat].t&&!q.glass);
 $('attack').hidden=p.stars<1||seated;$('attack').disabled=p.mode!=='idle'||['down','gettingUp'].includes(game.npc.state);
 showInteraction();
 if(!seated&&$('modal').dataset.type==='order'&&$('modal').open)$('modal').close();}
function showInteraction(){
 const p=view.movement.sample(performance.now())||me();if(!p)return;
 const s=nearestSeat(p,game.players);
 context=p.mode==='stunned'?null:p.seat>=0?'stand':wc(p.x,p.z)&&p.drunk>=60?'relief':s&&Math.hypot(p.x-s.x,p.z-s.z)<1.85?'sit':null;
 if(pendingInteraction&&(pendingInteraction.action!==context||performance.now()>=pendingInteraction.until))pendingInteraction=null;
 const labels=pendingInteraction?{sit:'앉는 중…',stand:'일어나는 중…',relief:'속 비우는 중…'}:{sit:'빈자리 앉기',stand:'일어나기',relief:'속 비우기'};
 $('context').hidden=!context;$('context').lastElementChild.textContent=labels[context]||'';
}
function interact(){
 if(!joined||!me())return;
 showInteraction();
 if(!context||pendingInteraction)return;
 pendingInteraction={action:context,until:performance.now()+1800};
 act(context);showInteraction();
}
$('context').onclick=interact;$('drink').onclick=()=>act('drink');$('cheers').onclick=()=>act('cheers');
$('attack').onclick=()=>act('attack');
$('useBottle').onclick=()=>{const p=me();if(!p||p.seat<0)return;const b=game.tables[seats[p.seat].t].bottles[bottleIndex];if(!b||!b.left){menu();return;}act(b.open?'pour':'open',{bottle:bottleIndex});};
function modal(kind,title,kicker){let d=$('modal');d.dataset.type=kind;$('modalTitle').textContent=title;$('modalKicker').textContent=kicker;$('modalBody').replaceChildren();clearMovement();if(!d.open)d.showModal();return $('modalBody');}
$('modal').querySelector('.close').onclick=()=>$('modal').close();$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close();};
function row(parent,txt,after,fn){const b=el('button');b.className='row';b.append(el('span',txt),el('b',after));b.onclick=fn;parent.append(b);}
function menu(){const p=me();if(!p||p.seat<0)return;const t=seats[p.seat].t,tab=game.tables[t],body=modal('order','오늘의 차림표',(t+1)+'번 테이블 · 달밤포차');
 if(tab.bottles.length){body.append(el('h3','테이블 위의 술병'));tab.bottles.forEach((b,j)=>row(body,drinks.find(d=>d[0]===b.type)[1]+'  ·  '+b.left+'잔',j===bottleIndex?'선택됨':'선택',()=>{bottleIndex=j;$('modal').close();hud();}));}
 for(const [heading,items] of [['소주 · 한 잔 +15',drinks.filter(d=>d[2]==='soju')],['맥주 · 한 잔 +8',drinks.filter(d=>d[2]==='beer')],['안주',food]]){body.append(el('h3',heading));for(const [key,name] of items)row(body,name,'주문 ＋',()=>{
   if(drinks.some(d=>d[0]===key)){let empty=tab.bottles.findIndex(b=>b.left===0);if(empty>=0||tab.bottles.length<4)bottleIndex=empty>=0?empty:tab.bottles.length;}
   act('order',{value:key});$('modal').close();});}}
$('menuBtn').onclick=menu;
$('give').onclick=()=>{const p=me(),b=modal('give','누구 잔에 따를까요?','같은 테이블');for(const q of game.players)if(q.id!==id&&q.seat>=0&&seats[q.seat].t===seats[p.seat].t&&!q.glass)row(b,q.name,'따라주기',()=>{act('give',{bottle:bottleIndex,value:q.id});$('modal').close();});};
$('invite').onclick=async()=>{const isPublic=roomVisibility==='public',value=isPublic?shareLink:code;
 try{await navigator.clipboard.writeText(value);notice(isPublic?'초대 링크를 복사했어요.':'비밀방 코드 '+code+'를 복사했어요.');}
 catch{const b=modal('invite','친구 초대',isPublic?'공개방 초대 링크':'비밀방 코드'),inp=el('input');inp.value=value;inp.readOnly=true;b.append(inp);inp.select();}};
$('say').onsubmit=e=>{e.preventDefault();if($('message').value.trim())act('chat',{value:$('message').value});$('message').value='';$('message').blur();};
$('emoji').onclick=()=>$('emotes').hidden=!$('emotes').hidden;for(let v of ['🍻','💛','😵','👏']){const b=el('button',v);b.onclick=()=>{act('emote',{value:v});$('emotes').hidden=true;};$('emotes').append(b);}
$('sound').onclick=()=>{const on=toggle();setIcon($('sound'),on?'sound':'mute');$('sound').setAttribute('aria-label',$('sound').title=on?'소리 끄기':'소리 켜기');};
$('help').onclick=()=>{const b=modal('help','조작과 설정','달밤포차');for(const [what,key] of [['이동 / 달리기','WASD · 방향키 / Shift'],['의자 앉기 · 화장실 이용','E'],['별 1개 이상일 때 가까운 사장님 밀치기','F'],['일어나기 · 창 닫기','Esc'],['카메라 좌우·상하 회전 / 거리','드래그 / 휠'],['메시지 보내기','Enter']]){let r=el('p',what+'　 '+key);b.append(r);}
 b.append(el('p','빈 의자 옆에서 E를 누르세요. 메뉴판에서 주문한 병을 열고 잔을 채울 수 있어요. 취기 60%부터 화장실에서 속을 비울 수 있어요.'));
 for(const [k,title] of [['master','전체 음량'],['bg','환경음'],['sfx','효과음']]){let l=el('label',title),i=el('input');l.className='range';i.type='range';i.min=0;i.max=1;i.step=.01;i.value=volumes[k];i.oninput=()=>volume(k,Number(i.value));l.append(i);b.append(l);}
 if(game)row(b,'포차 나가기','→',leaveRoom);};
function leaveRoom(){saved=null;sessionStorage.removeItem('pocha.session');link.stop();location.assign(location.pathname);}
$('cancelReconnect').onclick=leaveRoom;
addEventListener('keydown',e=>{if(!game||e.isComposing||$('modal').open)return;
 if(document.activeElement?.tagName==='INPUT'){if(e.key==='Escape')document.activeElement.blur();return;}if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))e.preventDefault();
 if(e.repeat)return;keys.add(e.code);syncMovement();if(e.code==='KeyF'&&!$('attack').hidden)$('attack').click();if(e.code==='KeyE')interact();if(e.code==='Escape'){if(me()?.seat>=0)interact();else $('help').click();}if(e.code==='Enter')$('message').focus();});
addEventListener('keyup',e=>{if(keys.delete(e.code))syncMovement();});addEventListener('blur',clearMovement);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMovement();});
$('message').addEventListener('focus',clearMovement);
for(const b of $('pad').querySelectorAll('button')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);syncMovement();};
 b.onlostpointercapture=()=>{keys.delete(b.dataset.key);syncMovement();};
}
function clearMovement(){keys.clear();syncMovement();}
function syncMovement(){
 if(!joined||link.current?.readyState!==1)return;
 const k=(a,b)=>Number(keys.has(a)||keys.has(b));
 const x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),z=k('KeyS','ArrowDown')-k('KeyW','ArrowUp'),a=view.orbit;
 const input={x:x*Math.cos(a)+z*Math.sin(a),z:z*Math.cos(a)-x*Math.sin(a),run:keys.has('ShiftLeft')||keys.has('ShiftRight')};
 const now=performance.now();
 if(lastMotion&&lastMotion.x===input.x&&lastMotion.z===input.z&&lastMotion.run===input.run&&now-lastSent<380)return;
 const moveSeq=view.movement.record(input,now);
 send({type:'input',...input,moveSeq});lastMotion=input;lastSent=now;
}
setInterval(syncMovement,50);
async function init(){try{const [env]=await Promise.all([loadEnvironment(),loadLettering()]);view=new View($('world'),env);await view.init();view.select(look);ready=true;mode(lobbyMode);$('enter').disabled=false;
 window.pochaMetrics=()=>({...view.stats(),receivedBytes:bytes,networkSeconds:+((performance.now()-since)/1000).toFixed(2)});
 if(saved&&(!inviteCode||saved.code===inviteCode))enter('resume');
 }catch(e){console.error(e);$('enter').firstElementChild.textContent='3D 화면을 열 수 없어요';notice('WebGL 2를 지원하는 브라우저에서 새로 열어 주세요.');}}
init();

