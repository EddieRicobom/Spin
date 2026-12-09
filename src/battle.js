// Arena units use a bowl radius of 1. Simulation runs at a fixed timestep.
(() => {
  const tau=Math.PI*2;
  Spin.atGate=(angle,arena)=>Math.cos((angle-arena.rotation)*arena.gates)>Math.cos(arena.opening*arena.gates);
  Spin.floorZ=(arena,x,y)=>arena.slope*.5*(x*x+y*y);
  function top(build,x,vx,vy,charge) {
    const stats=Spin.stats(build);
    return {build,stats,x,y:0,vx,vy,spin:74+26*charge,lock:100,radius:.10*stats.radius,
      z:0,vz:0,leanX:0,leanY:0,leanVX:0,leanVY:0,grounded:true,angle:0,cooldown:0,guard:0,guardCooldown:0,dodgeCooldown:0,dodgeTime:0,knockback:0,orbit:x<0?1:-1};
  }
  function snapshot(m) {
    const copy = t => ({x:t.x,y:t.y,vx:t.vx,vy:t.vy,z:t.z,vz:t.vz,leanX:t.leanX,leanY:t.leanY,spin:t.spin,lock:t.lock,angle:t.angle,guard:t.guard,dodgeTime:t.dodgeTime,radius:t.radius});
    return {time:m.time,player:copy(m.player),cpu:copy(m.cpu)};
  }
  function record(m,type,details={}) {
    const event={type,time:m.time,...details};
    m.events.push(event);
    if(m.events.length>120)m.events.shift();
    return event;
  }
  Spin.newBattle=function(build,rival,arena,power,angle){
    const rad=angle*Math.PI/180, v=.53+power*.52;
    const match={arena,player:top(build,-.53,v*Math.cos(rad),v*Math.sin(rad),power),
      cpu:top(rival,.53,-.67,.29,.83),time:0,contact:0,hits:0,flash:0,impact:null,result:null,aiTimer:1.8,events:[],history:[],finalEvent:null};
    for(const t of [match.player,match.cpu]) t.z=Spin.floorZ(arena,t.x,t.y);
    return match;
  };
  function boost(a,b) {
    if(a.cooldown>0||a.spin<9)return false;
    const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy)||1;
    const impulse=.58+a.stats.speed*.009;
    a.vx+=dx/d*impulse;a.vy+=dy/d*impulse;a.spin-=5;a.cooldown=2.1;
    return true;
  }
  function guard(a){
    if(a.guardCooldown>0||a.spin<5)return false;
    a.guard=.62;a.guardCooldown=1.9;a.spin-=2;return true;
  }
  Spin.dodgeCost=4;
  function dodge(a,b){
    if(a.dodgeCooldown>0 || a.spin<=Spin.dodgeCost)return false;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    const tx=d?-dy/d:0,ty=d?dx/d:1;
    // Pick the lateral lane that leads inward. At the center follow the orbit.
    const outward=a.x*tx+a.y*ty;
    const side=Math.abs(outward)<.02?a.orbit:-Math.sign(outward);
    a.vx=a.vx*.48+side*tx*1.2;
    a.vy=a.vy*.48+side*ty*1.2;
    a.spin-=Spin.dodgeCost;a.dodgeTime=.32;a.dodgeCooldown=2.4;
    return true;
  }
  Spin.action=function(b,action){
    if(!b||b.result)return false;
    const ok=action==='boost'?boost(b.player,b.cpu):action==='dodge'?dodge(b.player,b.cpu):action==='guard'&&guard(b.player);
    if(ok)record(b,action,{actor:'player'});
    return ok;
  };
  function move(a,b,arena,dt) {
    const dist=Math.hypot(a.x,a.y), grip=a.stats.grip;
    const nx=dist>0.001?a.x/dist:0, ny=dist>0.001?a.y/dist:0;
    const activity=Math.min(1,a.spin/35);
    const orbitSpeed=(.22+grip*.11)*activity;
    const tangent=a.vx*(-ny)+a.vy*nx;
    const orbitForce=(orbitSpeed*a.orbit-tangent)*(.60+grip*.09)*activity;
    const chase=.055+grip*.018;
    const edge=Math.max(0,dist-.55);
    const recovering=a.knockback>0?.25:1;
    const inward=2.8*arena.slope*dist+edge*2.7*activity*recovering;
    const traction=a.grounded?1:.12;
    const fx=((b.x-a.x)*chase-nx*inward-ny*orbitForce)*traction;
    const fy=((b.y-a.y)*chase-ny*inward+nx*orbitForce)*traction;
    const drag=Math.exp(-(.25+grip*.022)*dt);
    a.vx=(a.vx+fx*dt)*drag;a.vy=(a.vy+fy*dt)*drag;
    a.x+=a.vx*dt;a.y+=a.vy*dt;
    const floor=Spin.floorZ(arena,a.x,a.y);
    a.vz-=2.8*dt;
    a.z+=a.vz*dt;
    if(a.z<=floor){
      const down=a.vz;
      a.z=floor;
      a.vz=0;
      a.grounded=true;
      if(down<-.25){a.leanVX+=a.vx*.35;a.leanVY+=a.vy*.35;}
    }else a.grounded=false;
    const wobble=Math.max(0,1-a.spin/35);
    const targetX=Math.sin(a.angle*.33)*wobble*.32;
    const targetY=Math.cos(a.angle*.33)*wobble*.32;
    a.leanVX+=(targetX-a.leanX)*14*dt;
    a.leanVY+=(targetY-a.leanY)*14*dt;
    const damping=Math.exp(-3.8*dt);
    a.leanVX*=damping;a.leanVY*=damping;
    a.leanX=Math.max(-.7,Math.min(.7,a.leanX+a.leanVX*dt));
    a.leanY=Math.max(-.7,Math.min(.7,a.leanY+a.leanVY*dt));
    a.spin=Math.max(0,a.spin-(3.6-a.stats.stamina*.024+Math.hypot(a.vx,a.vy)*.28)*dt);
    a.angle+=(4+a.spin*.18)*dt;
    a.cooldown=Math.max(0,a.cooldown-dt);a.guard=Math.max(0,a.guard-dt);a.guardCooldown=Math.max(0,a.guardCooldown-dt);
    a.dodgeTime=Math.max(0,a.dodgeTime-dt);a.dodgeCooldown=Math.max(0,a.dodgeCooldown-dt);
    a.knockback=Math.max(0,a.knockback-dt);
    const r=Math.hypot(a.x,a.y);
    if(r>1-a.radius && !Spin.atGate(Math.atan2(a.y,a.x),arena)){
      const nx=a.x/r,ny=a.y/r, vn=a.vx*nx+a.vy*ny;
      if(vn>0){a.vx-=1.65*vn*nx;a.vy-=1.65*vn*ny;a.spin=Math.max(0,a.spin-vn*.65);}
      a.x=nx*(1-a.radius);a.y=ny*(1-a.radius);
    }
  }
  function hit(a,b,speed,drive){
    const factor=a.guard>0?.30:1;
    // Glancing contact scrubs spin. A committed approach can break a lock.
    const closingBlow=Math.max(0,speed-.55)*(.20+1.65*drive);
    a.lock-=closingBlow*(10+b.stats.attack*.23)*(1.45-a.stats.stability*.009)*factor;
    a.spin=Math.max(0,a.spin-speed*(3.4+1.8*drive)*(a.stats.damp?.54:1)*factor);
  }
  function loss(t){
    if(Math.hypot(t.x,t.y)>1.05)return 'Saída da arena';
    if(t.lock<=0)return 'Desmonte';
    if(t.spin<=0)return 'Fim de giro';
    return '';
  }
  Spin.step=function(m,dt){
    if(m.result)return;
    const a=m.player,b=m.cpu;
    m.history.push(snapshot(m));
    if(m.history.length>120)m.history.shift();
    m.time+=dt;m.aiTimer-=dt;m.contact=Math.max(0,m.contact-dt);m.flash=Math.max(0,m.flash-dt);
    if(m.aiTimer<=0){
      if(Math.hypot(a.x-b.x,a.y-b.y)<.36 && a.cooldown>1)guard(b);
      else boost(b,a);
      m.aiTimer=2.7+Math.sin(m.time*4)*.5;
    }
    move(a,b,m.arena,dt);move(b,a,m.arena,dt);
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=a.radius+b.radius;
    if(d<min && Math.abs((a.z+.06)-(b.z+.06))<.10){
      const nx=d?dx/d:1,ny=d?dy/d:0,push=(min-d)/2;
      a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;
      const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(speed>0){
        const ma=a.stats.mass*(1+a.stats.defense/200)*(a.guard>0?1.7:1);
        const mb=b.stats.mass*(1+b.stats.defense/200)*(b.guard>0?1.7:1);
        const approachA=Math.max(0,a.vx*nx+a.vy*ny)*ma;
        const approachB=Math.max(0,-b.vx*nx-b.vy*ny)*mb;
        const driveA=approachA/(approachA+approachB);
        const restitution=1.58+.15*(a.stats.spring+b.stats.spring)+.30*Math.abs(2*driveA-1);
        const j=restitution*speed/(1/ma+1/mb);
        a.vx-=nx*j/ma;a.vy-=ny*j/ma;b.vx+=nx*j/mb;b.vy+=ny*j/mb;
        if(speed>.35){
          a.knockback=.45;b.knockback=.45;
          const hop=Math.min(.7,(speed-.35)*.28);
          a.vz=Math.max(a.vz,hop);b.vz=Math.max(b.vz,hop*.8);
          a.z+=.001;b.z+=.001;a.grounded=false;b.grounded=false;
          a.leanVX-=nx*speed*1.1;a.leanVY-=ny*speed*1.1;
          b.leanVX+=nx*speed*1.1;b.leanVY+=ny*speed*1.1;
        }
        if(m.contact===0 && speed>.11){
          const guarded={player:a.guard>0,cpu:b.guard>0};
          const before={player:a.lock,cpu:b.lock};
          hit(a,b,speed,1-driveA);hit(b,a,speed,driveA);m.hits++;m.contact=.16;m.flash=.23;
          m.impact={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2+.06};
          record(m,'impact',{x:m.impact.x,y:m.impact.y,z:m.impact.z,intensity:speed,bearing:Math.atan2(ny,nx),guarded,
            damage:{player:before.player-a.lock,cpu:before.cpu-b.lock}});
        }
      }
    }
    let la=loss(a),lb=loss(b);
    if(la||lb){
      m.result={winner:la&&lb?'draw':la?'cpu':'player',reason:la&&lb?'Queda simultânea':la||lb};
      m.history.push(snapshot(m));
      const loser=la&&lb?'both':la?'player':'cpu';
      const latestImpact=[...m.events].reverse().find(e=>e.type==='impact');
      const impact=latestImpact && m.time-latestImpact.time<.5 ? latestImpact : null;
      m.finalEvent=record(m,'finish',{...m.result,loser,impact,positions:snapshot(m)});
    }
  };
})();
