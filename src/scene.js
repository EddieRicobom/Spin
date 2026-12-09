(() => {
  const tau=Math.PI*2;
  function surface(canvas){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const dpr=Math.min(window.devicePixelRatio||1,1.6);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    const c=canvas.getContext('2d');
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    return {c,w,h};
  }
  function ellipse(c,x,y,rx,ry,color,line=1,start=0,end=tau){
    c.beginPath();c.ellipse(x,y,rx,ry,0,start,end);c.strokeStyle=color;c.lineWidth=line;c.stroke();
  }
  function shadow(c,x,y,r){
    c.save();c.translate(x,y);c.scale(1,.33);
    const grad=c.createRadialGradient(0,0,1,0,0,Math.max(2,r));grad.addColorStop(0,'#080817cc');grad.addColorStop(1,'#08081700');
    c.fillStyle=grad;c.fillRect(-r,-r,r*2,r*2);c.restore();
  }
  Spin.preview=function(canvas,build,time,spread,pitch){
    const {c,w,h}=surface(canvas);if(w<2||h<2)return;
    const x=w*.50,y=h*.49, scale=Math.min(w*.39,h*(spread?.29:.48));
    c.save();c.strokeStyle='#aaa2cf15';c.lineWidth=1;
    for(let i=-h;i<w+h;i+=30){c.beginPath();c.moveTo(i,0);c.lineTo(i-h*.24,h);c.stroke();}
    for(let i=0;i<h;i+=30){c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke();}c.restore();
    for(let i=0;i<3;i++)ellipse(c,x,y+h*.12,scale*(1.08+i*.13),scale*(.47+i*.055),'#c7b4ea30');
    shadow(c,x,y+scale*(spread?.92:.55),scale*1.18);
    Spin.drawModel(c,build,x,y,scale,time,pitch,spread);
  };
  Spin.arenaView=function(canvas,battle,arena,build,rival){
    const {c,w,h}=surface(canvas);if(w<2||h<2)return;
    const x=w/2,y=h*.50, rx=Math.min(w*.46,h*.60),ry=rx*.63;
    const cinematic=battle?.cinematic;
    const progress=cinematic?Math.min(1,cinematic.elapsed/cinematic.duration):0;
    const burstProgress=cinematic?Math.max(0,Math.min(1,(cinematic.elapsed-2.35)/2.3)):0;
    const zoom=cinematic?1+3.1*Math.min(1,progress*6)-1.25*burstProgress:battle?1.18:1;
    if(cinematic){
      const loser=cinematic.result.winner==='player'?battle.cpu:battle.player;
      const focusX=x+loser.x*rx;
      const focusY=y+loser.y*ry;
      c.save();c.translate(w/2,h/2);c.scale(zoom,zoom);c.translate(-focusX,-focusY);
    }else if(battle){
      const shake=battle.flash>0?Math.sin(battle.time*155)*Math.min(5,battle.flash*22):0;
      c.save();c.translate(w/2+shake,h/2-shake*.5);c.scale(zoom,zoom);c.translate(-w/2,-h/2);
    }
    // Layered ellipses give the stadium a solid rim and depth without extra meshes.
    const base=c.createLinearGradient(0,y-ry,0,y+ry+24);
    base.addColorStop(0,'#6f7396');base.addColorStop(.48,'#24283e');base.addColorStop(1,'#111426');
    c.beginPath();c.ellipse(x,y+15,rx*1.045,ry*1.045,0,0,tau);c.fillStyle=base;c.fill();
    ellipse(c,x,y+15,rx*1.045,ry*1.045,'#8e91ad',2);
    ellipse(c,x,y,rx*1.04,ry*1.04,'#68698f',8);
    const floor=c.createRadialGradient(x,y,0,x,y,rx);
    floor.addColorStop(0,'#545568');floor.addColorStop(.32,'#393d50');floor.addColorStop(.78,'#252c40');floor.addColorStop(1,'#424366');
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=floor;c.fill();
    ellipse(c,x,y,rx*.94,ry*.94,'#b8aaff25',8);
    ellipse(c,x,y,rx*.70,ry*.70,'#8a96bf19',18);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      c.beginPath();c.moveTo(x+Math.cos(a)*rx*.38,y+Math.sin(a)*ry*.38);
      c.lineTo(x+Math.cos(a)*rx*.93,y+Math.sin(a)*ry*.93);
      c.strokeStyle=i%2?'#80d4ff19':'#fce8b918';c.lineWidth=2;c.stroke();
    }
    for(let i=1;i<=4;i++)ellipse(c,x,y,rx*i/5,ry*i/5,'#9dabc42b');
    for(let i=0;i<24;i++){
      const a=i*tau/24,cx=Math.cos(a),sy=Math.sin(a);
      c.beginPath();c.moveTo(x+rx*.84*cx,y+ry*.84*sy);c.lineTo(x+rx*.96*cx,y+ry*.96*sy);c.strokeStyle='#aeb6c359';c.lineWidth=1;c.stroke();
    }
    for(let i=0;i<arena.gates;i++){
      const a=arena.rotation+i*tau/arena.gates;
      ellipse(c,x,y,rx,ry,'#ac99e0',7,a+arena.opening,a+tau/arena.gates-arena.opening);
      ellipse(c,x,y,rx*1.02,ry*1.02,'#ff866b',2,a-arena.opening,a+arena.opening);
    }
    const units=battle?[battle.player,battle.cpu]:[{x:-.50,y:0,build,angle:.45},{x:.50,y:0,build:rival,angle:2}];
    for(const t of [...units].sort((a,b)=>a.y-b.y)){
      const sx=x+t.x*rx,sy=y+t.y*ry,sz=rx*(t.radius||.105);
      const speed=Math.hypot(t.vx||0,t.vy||0);
      if(t.spin>0){
        c.save();c.globalAlpha=Math.min(.7,t.spin/160);
        ellipse(c,sx,sy,sz*1.26,sz*.73,t===units[0]?'#d2fa65':'#ff896e',1.5,t.angle,t.angle+Math.PI*1.4);
        ellipse(c,sx,sy,sz*1.43,sz*.85,t===units[0]?'#a48bff':'#ffca76',1,-t.angle,-t.angle+Math.PI*.8);
        c.restore();
      }
      if(speed>.2){
        const len=Math.min(rx*.26,speed*rx*.15), dx=(t.vx||0)/(speed||1),dy=(t.vy||0)/(speed||1);
        c.save();c.globalAlpha=Math.min(.65,speed*.35);
        for(let i=-2;i<=2;i++){
          const side=i*sz*.25, alpha=1-Math.abs(i)*.14;
          c.strokeStyle=t===units[0]?'#d2fa65':'#ff896e';c.lineWidth=2*alpha;
          c.beginPath();c.moveTo(sx-dy*side,sy+dx*side);c.lineTo(sx-dx*len-dy*side,sy-dy*len+dx*side);c.stroke();
        }
        c.restore();
      }
      shadow(c,sx,sy+sz*.42,sz*1.35);
      ellipse(c,sx,sy+sz*.18,sz*1.12,sz*.87,t===units[0]?'#c8f16d':'#ff896e',2);
      if(t.guard>0)ellipse(c,sx,sy,sz*1.42,sz*1.16,'#a9f4ff',3);
      const defeated=cinematic && (cinematic.result.winner==='draw'||(cinematic.result.winner==='player'&&t===battle.cpu)||(cinematic.result.winner==='cpu'&&t===battle.player));
      const explosion=defeated && cinematic.result.reason==='Desmonte'?burstProgress:0;
      Spin.drawModel(c,t.build,sx,sy,sz,t.angle,1.00,0,{explosion});
    }
    if(battle?.flash>0 && battle.impact){
      const f=battle.flash/.23,ix=x+battle.impact.x*rx,iy=y+battle.impact.y*ry;
      c.save();c.globalAlpha=f;ellipse(c,ix,iy,rx*(.025+.12*(1-f)),ry*(.025+.12*(1-f)),'#fff3bc',3);
      const glow=c.createRadialGradient(ix,iy,0,ix,iy,rx*.14);glow.addColorStop(0,'#fffde0');glow.addColorStop(.25,'#ffce7388');glow.addColorStop(1,'#ff785000');
      c.fillStyle=glow;c.beginPath();c.arc(ix,iy,rx*.14,0,tau);c.fill();
      for(let i=0;i<9;i++){
        const a=i*tau/9+battle.hits, d=rx*(.09+.12*(1-f));
        c.strokeStyle=i%2?'#f4eea3':'#fff';c.lineWidth=2;
        c.beginPath();c.moveTo(ix+Math.cos(a)*d*.5,iy+Math.sin(a)*d*.5);c.lineTo(ix+Math.cos(a)*d,iy+Math.sin(a)*d);c.stroke();
      }c.restore();
    }
    if(cinematic||battle)c.restore();
    if(cinematic){
      c.save();
      const fade=Math.min(1,progress*6);
      c.fillStyle='rgba(6,8,20,'+(.75*fade)+')';
      c.fillRect(0,0,w,Math.min(32,h*.09));c.fillRect(0,h-Math.min(32,h*.09),w,Math.min(32,h*.09));
      c.fillStyle='#ffffff';c.font='bold '+Math.max(12,Math.min(18,w*.025))+'px sans-serif';
      c.textAlign='left';c.fillText('SLOW MOTION',16,Math.min(22,h*.065));
      c.restore();
    }
  };
})();
