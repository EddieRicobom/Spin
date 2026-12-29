// Arena units use a bowl radius of 1. Simulation runs at a fixed timestep.
(() => {

  Spin.physicsStep=1/60;
  Spin.costs={boost:3,guard:2,dodge:4};
  Spin.rules={
    boost:{cost:Spin.costs.boost,cooldown:2.0,impulse:.58},
    guard:{cost:Spin.costs.guard,duration:.62,cooldown:1.9,factor:.30,perfect:.16,counter:.85},
    dodge:{cost:Spin.costs.dodge,cooldown:2.4},
    deflection:{glanceSpeed:1.05,rimSpeed:2.8,maxSpeed:1.35,recovery:.55,maxShare:.14,gripScale:2.2},
    bowl:{gravity:5.2,bank:13,shoulder:.64,settling:9,drive:1.85},
    track:{minSpin:42,minSpeed:.35,accel:6.2,maxSpeed:3.9,cost:5,recovery:.85,repeatCost:8,window:.24},
    spin:{base:1.35,stamina:.007,speed:.20},
    lock:{base:8.8,attack:.15,mass:.03,stability:.009},
    beast:{ready:3,multiplier:1.5},timeLimit:75
  };
  Spin.profiles={
    equilibrado:{label:'Equilibrado',reserve:.30,range:.34,guardDistance:.34,guardClosing:.40,edge:.76,windup:.20},
    defensivo:{label:'Defensivo',reserve:.42,range:.50,guardDistance:.42,guardClosing:.30,edge:.70,windup:.26},
    agressivo:{label:'Agressivo',reserve:.22,range:.27,guardDistance:.28,guardClosing:.55,edge:.82,windup:.16}
  };
  Spin.profileOf=build=>Spin.profiles[build?.profile]||Spin.profiles.equilibrado;
  Spin.atGate=(angle,arena)=>Math.cos((angle-arena.rotation)*arena.gates)>Math.cos(arena.opening*arena.gates);
  Spin.floorZ=(arena,x,y)=>arena.slope*.5*(x*x+y*y);
  function top(build,x,vx,vy,charge) {
    const stats=Spin.stats(build);
    const launchSpin=2.4*(74+26*charge);
    return {railMode:0,chain:0,perfect:0,counter:0,blocks:0,combo:[],peak:0,awake:0,build,stats,body:Spin.contactBody(build),x,y:0,vx,vy,launchSpin,spin:launchSpin,lock:100,radius:.10*stats.radius,
      z:0,vz:0,leanX:0,leanY:0,leanVX:0,leanVY:0,grounded:true,angle:0,cooldown:0,guard:0,guardCooldown:0,dodgeCooldown:0,dodgeTime:0,knockback:0,slide:0,windup:0,precession:0,entry:Math.abs(vy)/(Math.hypot(vx,vy)||1),
      orbit:Math.abs(vy)>.001?Math.sign(x*vy):(x<0?1:-1)};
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
  Spin.newBattle=function(build,rival,arena,power,angle,remotePull){
    const rad=angle*Math.PI/180, v=.53+power*.52;
    const cord=Spin.cords[rival.cord]||Spin.cords[0];
    const bankLaunch=arena.track&&!remotePull&&Spin.stats(rival).grip>=3;
    const cpuAim=180+(bankLaunch?30:rival.profile==='agressivo'?-7:rival.profile==='defensivo'?5:0);
    const cpuPull=remotePull?{angle:180+remotePull.angle,power:remotePull.power}:Spin.pull(rival,.77*cord.duration,cpuAim);
    const cpuRad=cpuPull.angle*Math.PI/180, cpuV=.53+cpuPull.power*.52;
    const match={arena,player:top(build,-.53,v*Math.cos(rad),v*Math.sin(rad),power),
      cpu:top(rival,.53,cpuV*Math.cos(cpuRad),cpuV*Math.sin(cpuRad),cpuPull.power),time:0,contact:0,hits:0,flash:0,impact:null,result:null,
      aiTimer:1.8,events:[],history:[],finalEvent:null,summary:null,
      moves:{player:{boost:0,guard:0,dodge:0,beast:0,spin:0},cpu:{boost:0,guard:0,dodge:0,beast:0,spin:0}}};
    for(const t of [match.player,match.cpu]) t.z=Spin.floorZ(arena,t.x,t.y);
    return match;
  };
  function awaken(m,t,actor){
    if(t.awake||(actor==='player'?m.beastUsed:m.cpuBeastUsed))return;
    t.peak=Math.max(t.peak,Math.hypot(t.vx,t.vy));
    while(t.combo.length&&m.time-t.combo[0]>5)t.combo.shift();
    t.chain=t.combo.length;
    const goal=Spin.beastOf(t.build).goal;
    if(({combo:t.chain>=3,block:t.blocks>=2,speed:t.peak>=3.2,comeback:t.spin<=t.launchSpin*.35||t.lock<=35})[goal]){
      t.awake=1;
      record(m,'awaken',{actor});
    }
  }
  function boost(a,b) {
    const cost=a.counter>0?0:Spin.rules.boost.cost;
    if(a.cooldown>0||a.spin<cost)return false;
    const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy)||1;
    const impulse=(Spin.rules.boost.impulse+a.stats.speed*.009)*(a.counter>0?2:1);
    if(a.railMode===2){
      const speed=a.ride.speed+impulse;
      a.vx=dx/d*speed;a.vy=dy/d*speed;
    }else{
      a.vx+=dx/d*impulse;a.vy+=dy/d*impulse;
    }
    a.counter=0;
    a.spin-=cost;a.cooldown=Spin.rules.boost.cooldown;
    return true;
  }
  function guard(a){
    if(a.guardCooldown>0||a.spin<Spin.rules.guard.cost)return false;
    a.perfect=Spin.rules.guard.perfect;a.guard=Spin.rules.guard.duration;a.guardCooldown=Spin.rules.guard.cooldown;a.spin-=Spin.rules.guard.cost;return true;
  }
  Spin.dodgeCost=Spin.rules.dodge.cost;
  function dodge(a,b){
    if(a.dodgeCooldown>0 || a.spin<=Spin.dodgeCost)return false;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    const tx=d?-dy/d:0,ty=d?dx/d:1;
    // Pick the lateral lane that leads inward. At the center follow the orbit.
    const outward=a.x*tx+a.y*ty;
    const side=Math.abs(outward)<.02?a.orbit:-Math.sign(outward);
    a.vx=a.vx*.48+side*tx*1.2;
    a.vy=a.vy*.48+side*ty*1.2;
    a.spin-=Spin.rules.dodge.cost;a.dodgeTime=.32;a.dodgeCooldown=Spin.rules.dodge.cooldown;
    return true;
  }
  Spin.action=function(b,action,actor='player'){
    if(!b||b.result)return false;
    if(action==='beast'){
      if((actor==='player'?b.beastUsed:b.cpuBeastUsed)||b.time<Spin.rules.beast.ready)return false;
      const a=b[actor],r=b[actor==='player'?'cpu':'player'],f=Spin.beastOf(a.build);
      if(actor==='player')b.beastUsed=true;else b.cpuBeastUsed=true;
      const dx=r.x-a.x,dy=r.y-a.y,d=Math.hypot(dx,dy)||1;
      const power=a.awake?Spin.rules.beast.multiplier:1;
      const charge=force=>{detach(a);a.vx+=dx/d*force*power;a.vy+=dy/d*force*power;};
      switch(f.id){
        case 0:a.spin+=9*power;a.dodgeCooldown=0;break;
        case 1:a.guard=3*power;break;
        case 2:charge(.8);a.cooldown=0;break;
        case 3:detach(a);a.vz=.8*power;a.dodgeCooldown=0;break;
        case 4:detach(r);r.vz=.85*power;r.leanVX+=power;break;
        case 5:r.spin=Math.max(1,r.spin-8*power);break;
        case 6:charge(1.4);break;
        case 7:a.lock=Math.min(100,a.lock+25*power);charge(.6);break;
        case 8:detach(a);a.vz=.55*power;a.vx-=dy/d*.85*power;a.vy+=dx/d*.85*power;break;
        case 9:r.lock=Math.max(1,r.lock-18*power);break;
        case 10:a.guard=1.7*power;a.lock=Math.min(100,a.lock+15*power);break;
        case 11:detach(a);a.spin+=7*power;a.vx-=a.x*power;a.vy-=a.y*power;break;
      }
      b.moves[actor].beast++;
      record(b,'beast',{actor,awake:a.awake,id:f.id,x:a.x,y:a.y});
      return true;
    }
    const self=b[actor],opponent=b[actor==='player'?'cpu':'player'];
    const counter=action==='boost'&&self.counter>0;
    const ok=action==='boost'?boost(self,opponent):action==='dodge'?dodge(self,opponent):action==='guard'&&guard(self);
    if(ok){
      let cost=counter?0:Spin.rules[action].cost;
      if(action==='guard'&&self.railMode===1&&self.spin>=Spin.rules.track.minSpin+Spin.rules.track.repeatCost){
        self.ride.repeat=true;
        self.spin-=Spin.rules.track.repeatCost;
        cost+=Spin.rules.track.repeatCost;
        self.railMode=3;
        record(b,'repeat',{actor});
      }
      if(action==='boost'&&self.railMode===2)record(b,'intercept',{actor});
      if(action!=='guard')detach(self);
      b.moves[actor][action]++;b.moves[actor].spin+=cost;
      record(b,action,{actor,cost});
    }
    return ok;
  };
  // Signed distance from the middle of each rack. The smaller end arcs
  // join the bank tangentially. Rendering samples this same path.
  Spin.trackEnd=t=>t.radius*t.halfArc+t.bend*t.turn;
  Spin.trackPoint=function(t,axis,s){
    const sign=Math.sign(s),arc=Math.min(t.halfArc,Math.abs(s)/t.radius);
    const base=axis+sign*arc,angle=base+sign*Math.max(0,Math.abs(s)-t.radius*t.halfArc)/t.bend;
    const nx=Math.cos(angle),ny=Math.sin(angle);
    return {x:(t.radius-t.bend)*Math.cos(base)+t.bend*nx,
      y:(t.radius-t.bend)*Math.sin(base)+t.bend*ny,nx,ny};
  };
  function detach(a){
    if(!a.ride)return;
    a.ride=null;a.railMode=0;
    a.trackDelay=Spin.rules.track.recovery;
  }
  function followTrack(a,m,dt,dist,tangent){
    const arena=m.arena,t=arena.track,rule=Spin.rules.track;
    a.trackDelay=Math.max(0,(a.trackDelay||0)-dt);
    if(a.spin<rule.minSpin){detach(a);return false;}
    if(!a.ride){
      if(a.trackDelay||!a.grounded||a.vz>0||a.dodgeTime>0||Math.abs(dist-t.radius)>.024||
        Math.abs(tangent)<rule.minSpeed||Math.abs(a.x*a.vx+a.y*a.vy)>dist*Math.abs(tangent)*1.6)return false;
      const angle=Math.atan2(a.y,a.x),sector=2*Math.PI/arena.gates;
      const axis=arena.rotation+(Math.floor((angle-arena.rotation)/sector)+.5)*sector;
      if(Math.abs(angle-axis)>t.halfArc)return false;
      a.ride={axis,s:(angle-axis)*t.radius,dir:Math.sign(tangent),speed:Math.abs(tangent)};
      record(m,'engage',{actor:a===m.player?'player':'cpu',x:a.x,y:a.y,speed:a.ride.speed});
    }
    const ride=a.ride,end=Spin.trackEnd(t);
    const gain=Math.max(0,Math.min(rule.maxSpeed-ride.speed,rule.accel*dt*Math.min(1,a.spin/150)));
    ride.speed+=gain;
    a.spin-=gain*rule.cost;
    ride.s+=ride.dir*ride.speed*dt;
    // Cross the gap on a straight chord, exposed to contact before the second rail.
    const arc=t.radius*t.halfArc;
    if(ride.repeat&&ride.dir*ride.s>=arc){
      const start=Spin.trackPoint(t,ride.axis,ride.dir*arc);
      const next=ride.axis+ride.dir*2*Math.PI/arena.gates;
      const stop=Spin.trackPoint(t,next,-ride.dir*arc);
      const dx=stop.x-start.x,dy=stop.y-start.y,len=Math.hypot(dx,dy);
      const offset=ride.dir*ride.s-arc;
      if(offset<len){
        a.vx=dx/len*ride.speed;a.vy=dy/len*ride.speed;
        a.x=start.x+dx*offset/len;a.y=start.y+dy*offset/len;
        return true;
      }
      ride.axis=next;ride.s=ride.dir*(-arc+offset-len);
      ride.repeat=false;ride.second=true;
    }
    const remaining=end-ride.dir*ride.s;
    a.railMode=ride.repeat?3:ride.dir*ride.s>=arc||remaining<=ride.speed*rule.window?2:ride.second?4:1;
    const p=Spin.trackPoint(t,ride.axis,Math.max(-end,Math.min(end,ride.s)));
    a.vx=-p.ny*ride.dir*ride.speed;a.vy=p.nx*ride.dir*ride.speed;
    a.x=p.x;a.y=p.y;
    if(Math.abs(ride.s)>=end){
      record(m,'sling',{actor:a===m.player?'player':'cpu',x:a.x,y:a.y,vx:a.vx,vy:a.vy,speed:ride.speed});
      const remaining=(Math.abs(ride.s)-end)/ride.speed;
      a.x+=a.vx*remaining;a.y+=a.vy*remaining;
      detach(a);
    }
    return true;
  }
  function move(a,match,dt) {
    const arena=match.arena;
    const dist=Math.hypot(a.x,a.y), grip=a.stats.grip;
    const nx=dist>0.001?a.x/dist:0, ny=dist>0.001?a.y/dist:0;
    const bowl=Spin.rules.bowl;
    const activity=Math.min(1,a.spin/35);
    const energy=Math.min(1,a.spin/a.launchSpin);
    const flat=(grip-1)/3;
    const tangent=nx*a.vy-ny*a.vx;
    // Broad tips drive the outer bank at launch. As the initial traction
    // fades, the same slope brings the orbit back through the center.
    const banked=Math.min(1,a.entry*1.8);
    const opening=banked*Math.max(0,1-match.time/bowl.settling);
    const drive=bowl.drive*flat*opening*energy;
    const roll=(.09+.10*flat+drive)*activity;
    const recovery=(1-a.slide)*(1-Math.min(.92,a.knockback*5));
    const orbitForce=(roll*a.orbit-tangent)*(1.05+flat)*activity*recovery*Math.min(1,dist*4);
    const bank=Math.max(0,dist-bowl.shoulder);
    // The raised rim cannot catch a top heading straight through a gate.
    const open=bank>0&&Spin.atGate(Math.atan2(a.y,a.x),arena);
    const inward=bowl.gravity*arena.slope*dist*(.34+.66*recovery)+(open?0:bank*bowl.bank*recovery);
    const traction=a.grounded?1:0;
    const fx=(-nx*inward-ny*orbitForce)*traction;
    const fy=(-ny*inward+nx*orbitForce)*traction;
    const drag=Math.exp(-(.24+traction*recovery*.68*(1-flat))*dt);
    const riding=arena.track&&followTrack(a,match,dt,dist,tangent);
    if(!riding){
      a.vx=(a.vx+fx*dt)*drag;a.vy=(a.vy+fy*dt)*drag;
      a.x+=a.vx*dt;a.y+=a.vy*dt;
    }
    const support=Spin.floorSupport(a,arena),floor=support.height;
    a.vz-=2.8*dt;
    a.z+=a.vz*dt;
    if(riding||a.z<=floor){
      const down=a.vz;
      a.z=floor;
      a.vz=0;
      a.grounded=true;
      if(support.scrape)a.spin=Math.max(0,a.spin-(.9+6*Math.hypot(a.leanX,a.leanY))*dt);
      if(down<-.25){a.leanVX+=a.vx*.35;a.leanVY+=a.vy*.35;}
    }else a.grounded=false;
    // The axis sweeps a widening cone as the top loses balance. Its phase
    // is independent of the fast rotation of the shell.
    const wobble=Math.max(0,1-a.spin/40);
    a.precession+=(2.4+3.4*wobble)*dt;
    const cone=wobble*wobble*Math.min(.70,43/a.stats.stability);
    const targetX=Math.sin(a.precession)*cone;
    const targetY=Math.cos(a.precession)*cone;
    const stiffness=14+42*wobble;
    a.leanVX+=(targetX-a.leanX)*stiffness*dt;
    a.leanVY+=(targetY-a.leanY)*stiffness*dt;
    const damping=Math.exp(-(3.8+3.2*wobble)*dt);
    a.leanVX*=damping;a.leanVY*=damping;
    a.leanX=Math.max(-.7,Math.min(.7,a.leanX+a.leanVX*dt));
    a.leanY=Math.max(-.7,Math.min(.7,a.leanY+a.leanVY*dt));
    a.spin=Math.max(0,a.spin-(drive*traction+Spin.rules.spin.base-a.stats.stamina*Spin.rules.spin.stamina+Math.hypot(a.vx,a.vy)*Spin.rules.spin.speed)*dt);
    a.angle+=a.spin*Spin.angularSpeedPerSpin*dt;
    a.perfect=Math.max(0,a.perfect-dt);a.counter=Math.max(0,a.counter-dt);
    a.cooldown=Math.max(0,a.cooldown-dt);a.guard=Math.max(0,a.guard-dt);a.guardCooldown=Math.max(0,a.guardCooldown-dt);
    a.dodgeTime=Math.max(0,a.dodgeTime-dt);a.dodgeCooldown=Math.max(0,a.dodgeCooldown-dt);
    a.knockback=Math.max(0,a.knockback-dt);
    a.slide=Math.max(0,a.slide-dt*2);
    const r=Math.hypot(a.x,a.y);
    if(r>1-a.radius && !Spin.atGate(Math.atan2(a.y,a.x),arena)){
      const nx=a.x/r,ny=a.y/r, vn=a.vx*nx+a.vy*ny;
      if(vn>.28)record(match,'rail',{actor:a===match.player?'player':'cpu',x:nx,y:ny,intensity:vn});
      if(vn>0){a.vx-=1.65*vn*nx;a.vy-=1.65*vn*ny;a.spin=Math.max(0,a.spin-vn*.65);}
      a.x=nx*(1-a.radius);a.y=ny*(1-a.radius);
    }
  }
  function hit(a,b,speed,drive){
    const factor=a.guard>0?Spin.rules.guard.factor:1;
    // Glancing contact scrubs spin. A committed approach can break a lock.
    const closingBlow=Math.max(0,speed-.55)*(.20+1.65*drive);
    // Only the top receiving the stronger approach risks losing lock.
    const incoming=Math.max(0,2*drive-1);
    const force=b.stats.attack+b.stats.mass*Spin.rules.lock.mass;
    a.lock-=closingBlow*(Spin.rules.lock.base+force*Spin.rules.lock.attack)*(1.45-a.stats.stability*Spin.rules.lock.stability)*factor*incoming;
    a.spin=Math.max(0,a.spin-speed*(.15+1.45*drive)*(a.stats.damp?.54:1)*factor);
  }
  function loss(t){
    if(Math.hypot(t.x,t.y)>1.05)return 'Saída da arena';
    if(t.lock<=0)return 'Desmonte';
    if(t.spin<=0)return 'Fim de giro';
    return '';
  }
  // Rivals adapt their choices to their equipped parts and the current threat.
  function rivalAction(m) {
    const player=m.player, rival=m.cpu;
    if(rival.ride){m.aiTimer=.15;return;}
    const profile=Spin.profileOf(rival.build);
    const dx=player.x-rival.x,dy=player.y-rival.y;
    const distance=Math.hypot(dx,dy)||1;
    const closing=((player.vx-rival.vx)*dx+(player.vy-rival.vy)*dy)/distance;
    const edge=Math.hypot(rival.x,rival.y);
    const outward=edge?(rival.x*rival.vx+rival.y*rival.vy)/edge:0;
    const spinRatio=rival.launchSpin?rival.spin/rival.launchSpin:0;
    const lowSpin=spinRatio<.18;
    const boostOutward=(player.x-rival.x)*rival.x+(player.y-rival.y)*rival.y;
    let action='';
    if(!m.cpuBeastUsed && m.time>6 && (spinRatio<.38 || rival.lock<50) && Spin.action(m,'beast','cpu')) action='beast';
    else if(!lowSpin && edge>profile.edge && outward>.30 && Spin.action(m,'dodge','cpu')) action='dodge';
    else if(!lowSpin && distance<profile.guardDistance && closing>profile.guardClosing && Spin.action(m,'guard','cpu')) action='guard';
    else if(rival.cooldown<=0 && spinRatio>profile.reserve && distance>profile.range &&
      !(edge>profile.edge*.85 && boostOutward>0)){
      rival.windup=profile.windup;
      record(m,'telegraph',{actor:'cpu',kind:'boost',duration:profile.windup});
      action='telegraph';
    }
    m.aiTimer=action==='guard'?.45:action==='dodge'?.8:.55;
  }
  function finish(m,reason,winner){
    m.result={winner,reason};
    m.history.push(snapshot(m));
    const loser=winner==='draw'?'both':winner==='player'?'cpu':'player';
    const latestImpact=[...m.events].reverse().find(e=>e.type==='impact');
    const impact=latestImpact && m.time-latestImpact.time<.5 ? latestImpact : null;
    m.summary={reason,winner,loser,time:+m.time.toFixed(2),
      impactTime:impact?+impact.time.toFixed(2):null,damage:impact?.damage?.[loser]||0,
      spinDamage:impact?.spinDamage?.[loser]||0,guarded:Boolean(impact?.guarded?.[loser]),
      moves:{player:{...m.moves.player},cpu:{...m.moves.cpu}}};
    m.finalEvent=record(m,'finish',{...m.result,loser,impact,summary:m.summary,positions:snapshot(m)});
  }
  Spin.step=function(m,dt){
    if(m.result)return;
    const a=m.player,b=m.cpu;
    m.history.push(snapshot(m));
    while(m.history.length>1&&m.time-m.history[0].time>1)m.history.shift();
    m.time+=dt;m.aiTimer-=dt;m.contact=Math.max(0,m.contact-dt);m.flash=Math.max(0,m.flash-dt);
    if(b.windup>0){
      b.windup=Math.max(0,b.windup-dt);
      if(b.windup===0)Spin.action(m,'boost','cpu');
    }
    if(!m.online&&m.aiTimer<=0&&b.windup<=0)rivalAction(m);
    const distance=Math.hypot(a.x-b.x,a.y-b.y);
    const travel=Math.hypot(a.vx-b.vx,a.vy-b.vy);
    const near=distance<a.body.bound+b.body.bound+travel*dt+.01;
    const sweep=travel+Math.abs(a.vz-b.vz)+Spin.angularSpeedPerSpin*(a.spin*a.body.bound+b.spin*b.body.bound);
    const steps=near?Math.min(24,Math.max(1,Math.ceil(sweep*dt/.006))):1;
    for(let sub=0;sub<steps;sub++){
      move(a,m,dt/steps);move(b,m,dt/steps);
      const c=Spin.findContact(a,b);
      if(!c)continue;
      detach(a);detach(b);
      const priorA=a.spin,priorB=b.spin;
      const response=Spin.resolveContact(a,b,c,m.contact<=0);
      for(const t of [a,b]){
        const floor=Spin.floorSupport(t,m.arena).height;
        if(t.z<floor){t.z=floor;t.vz=Math.max(0,t.vz);}
        t.grounded=t.z<=floor+.00001 && t.vz<=0;
      }
      if(!response)continue;
      const {speed,drive,slip,impulse,kick}=response;
      if(speed>.35){
        const flight=Math.min(.88,.32+.18*speed);
        a.knockback=flight;b.knockback=flight;
      }
      if(m.contact>0||speed<=.11)continue;
      const guarded={player:a.guard>0,cpu:b.guard>0},before={player:a.lock,cpu:b.lock};
      if(kick){
        for(const t of [a,b])t.slide=Math.min(1,Math.abs(kick)/t.body.mass*2);
      }
      hit(a,b,speed,1-drive);hit(b,a,speed,drive);
      const clash=a.perfect>0&&b.perfect>0;
      for(const [defender,other,actor] of [[a,b,'player'],[b,a,'cpu']]){
        defender.combo.push(m.time);
        if(defender.guard>0)defender.blocks++;
        if(defender.perfect<=0||speed<.35)continue;
        defender.perfect=0;
        defender.spin+=Spin.rules.guard.cost;
        m.moves[actor].spin-=Spin.rules.guard.cost;
        defender.counter=Spin.rules.guard.counter;
        defender.cooldown=0;
        const dx=other.x-defender.x,dy=other.y-defender.y;
        const push=Math.min(1.5,.5+speed*.4)/(Math.hypot(dx,dy)||1);
        if(!clash){defender.vx*=.55;defender.vy*=.55;}
        other.vx+=dx*push;other.vy+=dy*push;
        record(m,'parry',{actor});
      }
      m.hits++;m.contact=.16;m.flash=.23;
      m.impact={x:c.x,y:c.y,z:c.z};
      record(m,'impact',{...m.impact,intensity:speed,bearing:Math.atan2(c.ny,c.nx),guarded,
        normal:[c.nx,c.ny,c.nz],playerSlot:c.playerSlot,cpuSlot:c.cpuSlot,slip,impulse,kick,
        damage:{player:before.player-a.lock,cpu:before.cpu-b.lock},
        spinDamage:{player:Math.max(0,priorA-a.spin),cpu:Math.max(0,priorB-b.spin)}});
    }
    awaken(m,a,'player');awaken(m,b,'cpu');
    let la=loss(a),lb=loss(b);
    if(la||lb)finish(m,la&&lb?'Queda simultânea':la||lb,la&&lb?'draw':la?'cpu':'player');
    else if(m.time>=Spin.rules.timeLimit){
      const playerScore=a.spin/(a.launchSpin||1)*.7+a.lock/100*.3;
      const cpuScore=b.spin/(b.launchSpin||1)*.7+b.lock/100*.3;
      finish(m,'Tempo esgotado',Math.abs(playerScore-cpuScore)<.01?'draw':playerScore>cpuScore?'player':'cpu');
    }
  };
})();
