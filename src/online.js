// Short-lived MQTT signaling followed by an encrypted WebRTC data channel.
(() => {
  const brokers=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const str=s=>{const b=encoder.encode(s);return [b.length>>8,b.length&255,...b];};
  function packet(type,body){
    let n=body.length,tail=[];
    do{let b=n%128;n=Math.floor(n/128);if(n)b|=128;tail.push(b);}while(n);
    return new Uint8Array([type,...tail,...body]);
  }
  class Session {
    constructor(onStatus,onMessage){
      this.onStatus=onStatus;this.onMessage=onMessage;this.sockets=[];this.seen=new Set();
      this.id=crypto.randomUUID();this.seq=0;this.closed=false;this.connected=false;this.brokerCount=brokers.length;
    }
    async open(code,host){
      this.host=host;this.code=code;this.topic='spin-arena/v1/room/'+code;
      this.pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]});
      this.pc.onconnectionstatechange=()=>{
        if(this.pc.connectionState==='failed'||this.pc.connectionState==='disconnected')this.onStatus('Conexão perdida. Crie ou entre novamente.');
      };
      if(host)this.attach(this.pc.createDataChannel('spin'));
      else this.pc.ondatachannel=e=>this.attach(e.channel);
      for(const url of brokers)this.connectBroker(url);
      if(this.closed)return;
      if(!host)this.searchTimeout=setTimeout(()=>{if(!this.closed&&!this.connected)this.fail('Sala não encontrada ou conexão não concluída. Confira o código, saia da sala e tente novamente.');},30000);
      this.timer=setInterval(()=>{
        if(this.closed||this.connected)return;
        if(!host)this.signal({type:'join'});
        else if(this.offer&&this.peerId)this.signal({type:'offer',target:this.peerId,sdp:this.offer});
      },2000);
      this.ping=setInterval(()=>this.sockets.forEach(s=>{if(s.ready)s.ws.send(new Uint8Array([0xc0,0]));}),20000);
      this.onStatus(host?'Sala '+code+' criada. Aguardando adversário.':'Procurando sala '+code+'…');
    }
    connectBroker(url){
      let ws;
      try{ws=new WebSocket(url,'mqtt');}catch{this.brokerFailed();return;}
      const link={ws,ready:false,failed:false};this.sockets.push(link);
      const failed=()=>{if(link.failed)return;link.failed=true;link.ready=false;this.brokerFailed();};
      link.ws.binaryType='arraybuffer';
      link.ws.onopen=()=>link.ws.send(packet(0x10,[...str('MQTT'),4,2,0,30,...str('spin'+this.id.slice(0,18))]));
      link.ws.onmessage=e=>{
        const data=new Uint8Array(e.data);if(data[0]===0x20&&data[3]===0){
          link.ws.send(packet(0x82,[0,1,...str(this.topic),0]));link.ready=true;
          if(!this.host)this.signal({type:'join'});return;
        }
        if((data[0]&0xf0)!==0x30)return;
        let pos=1,mult=1,length=0,b;
        do{if(pos>=data.length)return;b=data[pos++];length+=(b&127)*mult;mult*=128;}while(b&128);
        if(pos+length>data.length||pos+2>data.length)return;
        const topicLength=data[pos]*256+data[pos+1];pos+=2+topicLength;
        if(pos>data.length)return;
        try{this.receive(JSON.parse(decoder.decode(data.slice(pos))));}catch{}
      };
      link.ws.onerror=failed;
      link.ws.onclose=failed;
    }
    brokerFailed(){if(--this.brokerCount===0&&!this.closed&&!this.connected)this.fail('Serviços de conexão indisponíveis. Saia da sala e tente novamente.');}
    fail(message){if(this.closed)return;this.close();this.onStatus(message);}
    signal(body){
      const msg=JSON.stringify({sender:this.id,id:this.id+':'+(++this.seq),...body});
      const bytes=packet(0x30,[...str(this.topic),...encoder.encode(msg)]);
      for(const s of this.sockets)if(s.ready)s.ws.send(bytes);
    }
    async receive(msg){
      if(this.closed||!msg||msg.sender===this.id||typeof msg.id!=='string'||this.seen.has(msg.id))return;
      this.seen.add(msg.id);if(this.seen.size>500)this.seen.delete(this.seen.values().next().value);
      if(msg.target&&msg.target!==this.id)return;
      try{
        if(this.host&&msg.type==='join'&&!this.peerId){
          this.peerId=msg.sender;
          await this.pc.setLocalDescription(await this.pc.createOffer());
          await this.gather();
          this.offer=this.pc.localDescription.sdp;
          if(!this.closed)this.signal({type:'offer',target:this.peerId,sdp:this.offer});
          this.wait=setTimeout(()=>{if(!this.connected)this.fail('Conexão não concluída. Saia da sala e tente novamente.');},30000);
        }else if(!this.host&&msg.type==='offer'&&!this.peerId&&typeof msg.sdp==='string'&&msg.sdp.length<30000){
          this.peerId=msg.sender;await this.pc.setRemoteDescription({type:'offer',sdp:msg.sdp});
          await this.pc.setLocalDescription(await this.pc.createAnswer());await this.gather();
          if(!this.closed){const answer=this.pc.localDescription.sdp;this.signal({type:'answer',target:this.peerId,sdp:answer});setTimeout(()=>{if(!this.closed)this.signal({type:'answer',target:this.peerId,sdp:answer});},1500);}
        }else if(this.host&&msg.type==='answer'&&msg.sender===this.peerId&&!this.pc.currentRemoteDescription&&typeof msg.sdp==='string'&&msg.sdp.length<30000){
          await this.pc.setRemoteDescription({type:'answer',sdp:msg.sdp});
        }
      }catch{this.onStatus('Falha ao conectar. Saia e tente novamente.');}
    }
    gather(){
      if(this.pc.iceGatheringState==='complete')return Promise.resolve();
      return new Promise(resolve=>{
        const done=()=>{if(this.pc.iceGatheringState==='complete'){clearTimeout(timer);this.pc.removeEventListener('icegatheringstatechange',done);resolve();}};
        const timer=setTimeout(()=>{this.pc.removeEventListener('icegatheringstatechange',done);resolve();},8000);
        this.pc.addEventListener('icegatheringstatechange',done);
      });
    }
    attach(channel){
      this.channel=channel;
      channel.onopen=()=>{if(this.closed)return;this.connected=true;clearTimeout(this.wait);clearTimeout(this.searchTimeout);this.onStatus('Conectado! Escolham o lançamento.');this.onMessage({type:'connected'});};
      channel.onclose=()=>{this.connected=false;if(!this.closed){this.onStatus('Adversário desconectado.');this.onMessage({type:'disconnected'});}};
      channel.onmessage=e=>{if(typeof e.data!=='string'||e.data.length>100000)return;try{this.onMessage(JSON.parse(e.data));}catch{}};
    }
    send(data){if(this.channel?.readyState==='open')this.channel.send(JSON.stringify(data));}
    close(){this.closed=true;this.connected=false;clearInterval(this.timer);clearInterval(this.ping);clearTimeout(this.wait);clearTimeout(this.searchTimeout);this.channel?.close();this.pc?.close();this.sockets.forEach(s=>s.ws.close());}
  }
  Spin.OnlineSession=Session;
})();
