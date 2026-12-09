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
  // Build the fixed architecture once per size and arena. Moving objects stay at display resolution.
  let lastVenue;
  Spin.arenaLayout=(w,h)=> {
    const rx=Math.min(w*.466,h*.69);
    return {x:w*.5,y:h*.51,rx,ry:rx*.66};
  };
  function stadium(w,h,arena,dpr){
    const key=[w,h,dpr,arena.gates,arena.rotation,arena.opening].join('|');
    if(lastVenue?.key===key)return lastVenue.canvas;
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const c=canvas.getContext('2d');c.scale(dpr,dpr);
    const {x,y,rx,ry}=Spin.arenaLayout(w,h);
    const trident=arena.gates===3;
    const neon=trident?'#73d9ee':'#c1a3ff';
    const ambient=c.createLinearGradient(0,0,0,h);
    ambient.addColorStop(0,'#080d19');ambient.addColorStop(.4,trident?'#182b40':'#282539');ambient.addColorStop(1,'#090e19');
    c.fillStyle=ambient;c.fillRect(0,0,w,h);
    function point(angle,radius,lift=0){
      return [x+Math.cos(angle)*rx*radius,y+Math.sin(angle)*ry*radius-lift*rx];
    }
    function face(points,color){
      c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fill();
    }
    function line(a,b,color,width){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
    }
    // Three banks of raked stands with discrete seat lights; all positions are deterministic.
    for(let row=0;row<3;row++){
      const radius=1.25+row*.13, lift=.09+row*.075;
      ellipse(c,x,y-lift*rx,rx*radius,ry*radius,'#131a29',rx*.07,Math.PI,tau);
      for(let seat=0;seat<86;seat++){
        const a=Math.PI+(seat+.5)*Math.PI/86;
        line(point(a,radius,lift),point(a+.017,radius,lift),(seat*7+row)%9<3?neon:'#64768b',rx*.009);
      }
    }
    for(const side of [-1,1]){
      const lx=x+side*w*.40, ly=y-ry*1.30;
      const beam=c.createLinearGradient(lx,ly,x+side*w*.14,y);
      beam.addColorStop(0,'#c1deff2f');beam.addColorStop(1,'#acdaff00');
      face([[lx-rx*.09,ly],[lx+rx*.09,ly],[x+side*w*.10+rx*.3,y],[x+side*w*.10-rx*.3,y]],beam);
      for(let i=0;i<6;i++)c.fillStyle='#e8f2ff',c.fillRect(lx+(i-3)*rx*.028,ly,rx*.021,rx*.012);
    }
    // Segmented outer chassis, its bevel and the visible vertical front faces.
    const count=48;
    for(let i=0;i<count;i++){
      const a=i*tau/count,b=(i+1)*tau/count;
      face([point(a,1.055),point(b,1.055),point(b,1.055,-.095),point(a,1.055,-.095)],i%3?'#252e42':'#344057');
      face([point(a,1),point(b,1),point(b,1.055),point(a,1.055)],i%4?'#68748a':'#8895a9');
      if(Math.sin((a+b)/2)>0){
        line(point(a+.024,1.058,-.037),point(b-.024,1.058,-.037),i%4?'#59647a':neon,rx*.009);
      }
    }
    c.save();c.translate(x,y);c.scale(rx,ry);
    const floor=c.createRadialGradient(-.21,-.37,.04,0,.04,1.07);
    floor.addColorStop(0,trident?'#4a7182':'#676782');floor.addColorStop(.55,trident?'#2e485c':'#41445d');
    floor.addColorStop(.84,'#253448');floor.addColorStop(.96,'#354155');floor.addColorStop(1,'#111b2a');
    c.beginPath();c.arc(0,0,1,0,tau);c.fillStyle=floor;c.fill();c.restore();
    // Spiral tooling and sloping panels converge on the depressed center.
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      face([point(a,.27),point(a+.17,.58),point(a+.30,.96),point(a+.63,.96),point(a+.43,.56)],i%2?'#d9eeff0a':'#0b17291f');
      line(point(a+.17,.58),point(a+.30,.96),'#caddeb29',1);
    }
    for(const r of [.23,.58,.84,.94])ellipse(c,x,y,rx*r,ry*r,'#d0dffb30',1);
    for(let i=0;i<72;i++){
      const a=i*tau/72;
      line(point(a,.89),point(a,i%6?.91:.93),i%6?'#95adc04b':'#d3e0ed99',i%6?1:2);
    }
    for(let i=0;i<arena.gates;i++){
      const a=arena.rotation+i*tau/arena.gates,lo=a+arena.opening,hi=a+tau/arena.gates-arena.opening;
      const railWidth=Math.max(4,rx*.024);
      ellipse(c,x,y,rx*.986,ry*.986,'#131c2e',railWidth+4,lo,hi);
      ellipse(c,x,y,rx*.987,ry*.987,neon,railWidth*.65,lo,hi);
      for(let j=0;j<5;j++){
        const k=a+(j-2)*arena.opening*.36;
        face([point(k-.032,.91),point(k+.032,.91),point(k,.98)],'#ff9478');
      }
      ellipse(c,x,y,rx*1.02,ry*1.02,'#fb936f',3,a-arena.opening,a+arena.opening);
    }
    lastVenue={key,canvas};return canvas;
  }
  Spin.arenaView=function(canvas,battle,arena,build,rival,hidePlayer=false){
    const {c,w,h}=surface(canvas);if(w<2||h<2)return;
    const {x,y,rx,ry}=Spin.arenaLayout(w,h);
    const cinematic=battle?.cinematic;
    const progress=cinematic?Math.min(1,cinematic.elapsed/cinematic.duration):0;
    const burstProgress=cinematic?Math.max(0,Math.min(1,(cinematic.elapsed-2.35)/2.3)):0;
    const zoom=cinematic?1+3.1*Math.min(1,progress*6)-1.25*burstProgress:1;
    if(cinematic){
      const loser=cinematic.result.winner==='player'?battle.cpu:battle.player;
      const focusX=x+loser.x*rx;
      const focusY=y+loser.y*ry;
      c.save();c.translate(w/2,h/2);c.scale(zoom,zoom);c.translate(-focusX,-focusY);
    }else if(battle){
      const shake=battle.flash>0?Math.sin(battle.time*155)*Math.min(5,battle.flash*22):0;
      c.save();c.translate(w/2+shake,h/2-shake*.5);c.scale(zoom,zoom);c.translate(-w/2,-h/2);
    }
    c.drawImage(stadium(w,h,arena,Math.min(window.devicePixelRatio||1,1.6)),0,0,w,h);
    const units=battle?[battle.player,battle.cpu]:[{x:-.50,y:0,build,angle:.45},{x:.50,y:0,build:rival,angle:2}];
    for(const t of [...units].sort((a,b)=>a.y-b.y)){
      if(hidePlayer && t===units[0])continue;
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
      c.textAlign='left';c.fillText('CÂMERA LENTA',16,Math.min(22,h*.065));
      c.restore();
    }
  };
})();
