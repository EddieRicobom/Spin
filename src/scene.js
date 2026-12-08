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
    const x=w/2,y=h*.51, rx=Math.min(w*.46,h*.53),ry=rx*.82;
    const floor=c.createRadialGradient(x,y,0,x,y,rx);
    floor.addColorStop(0,'#34394b');floor.addColorStop(.78,'#282c3c');floor.addColorStop(1,'#393751');
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=floor;c.fill();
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
      shadow(c,sx,sy+sz*.42,sz*1.35);
      ellipse(c,sx,sy+sz*.18,sz*1.12,sz*.87,t===units[0]?'#c8f16d':'#ff896e',2);
      if(t.guard>0)ellipse(c,sx,sy,sz*1.42,sz*1.16,'#a9f4ff',3);
      Spin.drawModel(c,t.build,sx,sy,sz,t.angle,1.00);
    }
    if(battle?.flash>0 && battle.impact){
      const f=battle.flash/.23,ix=x+battle.impact.x*rx,iy=y+battle.impact.y*ry;
      c.save();c.globalAlpha=f;for(let i=0;i<9;i++){
        const a=i*tau/9+battle.hits, d=rx*(.09+.12*(1-f));
        c.strokeStyle=i%2?'#f4eea3':'#fff';c.lineWidth=2;
        c.beginPath();c.moveTo(ix+Math.cos(a)*d*.5,iy+Math.sin(a)*d*.5);c.lineTo(ix+Math.cos(a)*d,iy+Math.sin(a)*d);c.stroke();
      }c.restore();
    }
  };
})();
