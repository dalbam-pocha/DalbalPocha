// Keep the current socket usable until the replacement has actually joined the room.
export class RoomLink {
  constructor({resume,joined,packet,waiting,failed}) {
    Object.assign(this,{resume,joined,packet,waiting,failed});
    this.retries=0;
    this.lastPacket=0;
    this.renewAt=Infinity;
  }
  connect(request){
    if(this.next||!request||this.stopped)return;
    const ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play');
    const restoring=request.via==='resume';
    this.next=ws;
    const timeout=setTimeout(()=>ws.close(),10000);
    ws.onopen=()=>ws.send(JSON.stringify(request));
    ws.onmessage=({data})=>{
      if(ws!==this.next&&ws!==this.current)return;
      const m=JSON.parse(data),now=Date.now();
      if(m.type==='ejected'){clearTimeout(timeout);this.stop();this.failed(m.code,'ejected');return;}
      if(m.type==='ping'){ws.send('{"type":"pong"}');return;}
      if(m.type==='error'&&ws===this.next){
        if(restoring){
          this.missingSince??=now;
          if(!this.healthy()&&now-this.missingSince>180000){this.stop();this.failed(m.text,'expired');return;}
        }else{this.next=null;this.failed(m.text,request.via);}
        clearTimeout(timeout);ws.close();return;
      }
      if(m.type==='joined'&&ws===this.next){
        const old=this.current;
        clearTimeout(timeout);clearTimeout(this.retry);
        this.next=null;this.current=ws;this.lastPacket=now;this.retries=0;this.missingSince=null;
        this.renewAt=m.renewAfterMs?now+m.renewAfterMs:Infinity;
        this.joined(m,!!old&&restoring);
        old?.close();return;
      }
      if(ws===this.current){this.lastPacket=now;this.packet(m,data.length);}
    };
    ws.onclose=({code})=>{
      clearTimeout(timeout);
      if(this.stopped||ws!==this.current&&ws!==this.next)return;
      if(code===4003){this.stop();this.failed(request.code,'ejected');return;}
      if(ws===this.current){
        this.current=null;
        if(code===4001&&!this.next){this.stop();this.failed('다른 창에서 이 방에 접속했어요.','expired');return;}
      }
      if(ws===this.next)this.next=null;
      if(!restoring&&!this.resume()){this.failed('서버에 연결할 수 없어요. 다시 시도해 주세요.',request.via);return;}
      if(!this.healthy())this.waiting();
      this.retrySoon();
    };
  }
  healthy(){return this.current?.readyState===1&&Date.now()-this.lastPacket<12000;}
  retrySoon(){
    if(this.next||this.stopped)return;
    clearTimeout(this.retry);
    const delay=Math.min(5000,250*2**Math.min(5,this.retries++))+Math.random()*200;
    this.retry=setTimeout(()=>{this.retry=null;this.connect(this.resume());},delay);
  }
  check(){
    if(this.next||this.retry||this.stopped||!navigator.onLine)return;
    if(this.resume()&&(!this.healthy()||Date.now()>=this.renewAt)){
      if(!this.healthy())this.waiting();
      this.connect(this.resume());
    }
  }
  send(m){if(this.current?.readyState===1)this.current.send(JSON.stringify(m));}
  stop(){
    this.stopped=true;clearTimeout(this.retry);this.current?.close();this.next?.close();
    this.current=this.next=null;
  }
}
