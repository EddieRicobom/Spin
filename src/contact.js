// Rounded contact samples follow the exposed rims. Distances are arena radii.
(() => {
  const scale=.1;
  Spin.angularSpeedPerSpin=.16*2/3;
  const friction=[.32,.38,.25,.42,.30,.55];
  Spin.contactBody=function(build){
    const mesh=Spin.mesh(build), groups=[];
    const parts=Spin.slots.map((s,i)=>s.options[build.parts[i]]);
    let bottom=0,mass=0,moment=0,axial=0,transverse=0;
    for(const p of [...parts].reverse()){
      const z=(bottom+p.height/2)*scale, r=p.radius*scale, h=p.height*scale;
      mass+=p.mass; moment+=p.mass*z;
      axial+=p.mass*r*r/2;
      transverse+=p.mass*((3*r*r+h*h)/12+z*z);
      bottom+=p.height;
    }
    const com=moment/mass, pivot=mesh.height*scale/2;
    let bound=0;
    for(const {slot,rim} of mesh.rims){
      const radius=Math.min(.014,parts[slot].height*scale*.48);
      const points=[];
      rim.forEach((a,i)=>{
        const b=rim[(i+1)%rim.length];
        const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*scale/(radius*1.3));
        for(let k=0;k<steps;k++){
          const t=k/steps,x=(a[0]+(b[0]-a[0])*t)*scale,y=(a[1]+(b[1]-a[1])*t)*scale;
          const inset=1-radius/Math.hypot(x,y);
          const z=(a[2]+(b[2]-a[2])*t)*scale-pivot;
          points.push([x*inset,y*inset,z]);
          bound=Math.max(bound,Math.hypot(x*inset,y*inset,z)+radius);
        }
      });
      const reach=Math.max(...points.map(p=>Math.hypot(p[0],p[1])));
      const low=Math.min(...points.map(p=>p[2]));
      groups.push({slot,radius,reach,low,points,world:new Float64Array(points.length*3)});
    }
    return {mass,com,pivot,axial,transverse:transverse-mass*com*com,groups,bound};
  };
  // Support on the local bowl tangent. Iterate actual rim samples only when a
  // tilted rim can reach below the tip; ordinary upright motion stays cheap.
  Spin.floorSupport=function(t,arena){
    const base=Spin.floorZ(arena,t.x,t.y),body=t.body;
    const R=Spin.rotation(t.angle,t.leanX,t.leanY),sx=arena.slope*t.x,sy=arena.slope*t.y;
    const n=[2,5,8].map(i=>R[i]-sx*R[i-2]-sy*R[i-1]);
    const lateral=Math.hypot(n[0],n[1]),norm=Math.hypot(...n);
    let support=base+body.pivot*(n[2]-1),scrape=false;
    for(const g of body.groups){
      const pad=g.radius*norm;
      if(base-body.pivot+g.reach*lateral-g.low*n[2]+pad<=support)continue;
      for(const p of g.points){
        const height=base-body.pivot-dot(p,n)+pad;
        if(height>support){support=height;scrape=g.slot!==5;}
      }
    }
    return {height:support,scrape};
  };
  function transform(t){
    const body=t.body,R=Spin.rotation(t.angle,t.leanX,t.leanY);
    for(const g of body.groups){
      const w=g.world;
      g.worldLow=Infinity;g.worldHigh=-Infinity;
      for(let i=0;i<g.points.length;i++){
        const [x,y,z]=g.points[i],k=i*3;
        w[k]=t.x+R[0]*x+R[3]*y+R[6]*z;
        w[k+1]=t.y+R[1]*x+R[4]*y+R[7]*z;
        w[k+2]=t.z+body.pivot+R[2]*x+R[5]*y+R[8]*z;
        g.worldLow=Math.min(g.worldLow,w[k+2]-g.radius);g.worldHigh=Math.max(g.worldHigh,w[k+2]+g.radius);
      }
    }
  }
  Spin.findContact=function(a,b){
    const dx=b.x-a.x,dy=b.y-a.y,bound=a.body.bound+b.body.bound;
    if(dx*dx+dy*dy>bound*bound)return null;
    transform(a);transform(b);
    let best=null,depth=0;
    for(const p of a.body.groups)for(const q of b.body.groups){
      if(p.worldLow>q.worldHigh||q.worldLow>p.worldHigh)continue;
      const r=p.radius+q.radius,u=p.world,v=q.world;
      for(let i=0;i<u.length;i+=3){
        const bx=u[i]-b.x,by=u[i+1]-b.y,reach=b.body.bound+p.radius;
        if(bx*bx+by*by>reach*reach)continue;
        for(let j=0;j<v.length;j+=3){
          const dx=v[j]-u[i],dy=v[j+1]-u[i+1],dz=v[j+2]-u[i+2],limit=r-depth;
          if(Math.abs(dx)>=limit||Math.abs(dy)>=limit||Math.abs(dz)>=limit)continue;
          const d2=dx*dx+dy*dy+dz*dz;
          if(d2>=limit*limit||d2<1e-16)continue;
          const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,nz=dz/d;
          depth=r-d;
          const offset=p.radius-depth/2;
          best={x:u[i]+nx*offset,y:u[i+1]+ny*offset,z:u[i+2]+nz*offset,nx,ny,nz,depth,playerSlot:p.slot,cpuSlot:q.slot};
        }
      }
    }
    return best;
  };
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
  function motion(t,c){
    const body=t.body,R=Spin.rotation(t.angle,t.leanX,t.leanY),axis=R.slice(6),offset=body.com-body.pivot;
    const arm=[c.x-t.x-axis[0]*offset,c.y-t.y-axis[1]*offset,c.z-t.z-body.pivot-axis[2]*offset];
    const omega=axis.map((x,i)=>x*t.spin*Spin.angularSpeedPerSpin+[t.leanVX,t.leanVY,0][i]);
    const velocity=cross(omega,arm).map((x,i)=>x+[t.vx,t.vy,t.vz][i]);
    return {t,body,axis,arm,velocity};
  }
  function inverseInertia(m,v){
    const proj=dot(v,m.axis)*(1/m.body.axial-1/m.body.transverse);
    return v.map((x,i)=>x/m.body.transverse+m.axis[i]*proj);
  }
  function resistance(m,dir){
    const torque=cross(m.arm,dir);
    return 1/m.body.mass+dot(torque,inverseInertia(m,torque));
  }
  function apply(m,j){
    const {t,body,axis}=m,angular=inverseInertia(m,cross(m.arm,j)),twist=dot(angular,axis);
    t.vx+=j[0]/body.mass;t.vy+=j[1]/body.mass;t.vz+=j[2]/body.mass;
    t.leanVX+=angular[0]-axis[0]*twist;t.leanVY+=angular[1]-axis[1]*twist;
    // The spin meter absorbs only part of the instantaneous shell twist.
    t.spin=Math.max(0,t.spin+twist*.09/Spin.angularSpeedPerSpin);
  }
  // One lateral impulse per hit, beyond the ordinary friction of sustained
  // contact. Positive impulse acts on B, with the opposite reaction on A.
  function rimKick(a,b,c,rel,j,vx,vy){
    const horizontal=Math.hypot(c.nx,c.ny);
    if(horizontal<.25)return 0;
    const tx=-c.ny/horizontal,ty=c.nx/horizontal;
    const approach=vx*tx+vy*ty;
    const slip=rel[0]*tx+rel[1]*ty;
    const surface=slip-approach;
    if(slip*surface<=0)return 0;
    const side=Math.sign(surface);
    const rules=Spin.rules.deflection;
    const mass=1/(1/a.body.mass+1/b.body.mass);
    const graze=Math.min(1,Math.abs(approach)/rules.glanceSpeed);
    const grip=Math.sqrt(friction[c.playerSlot]*friction[c.cpuSlot]);
    const transfer=horizontal*graze*Math.min(1,Math.abs(surface)/rules.rimSpeed);
    if(transfer===0)return 0;

    // Redirect some of the energy lost in the normal bounce before spending
    // spin. Use relative velocities so a shared drift cannot power the kick.
    const closing=Math.max(0,vx*ty-vy*tx);
    const rebound=(b.vx-a.vx)*ty-(b.vy-a.vy)*tx;
    const available=.5*mass*Math.max(0,closing**2-rebound**2)*rules.recovery;
    const energy=.5*Spin.angularSpeedPerSpin**2*(a.body.axial*a.spin**2+b.body.axial*b.spin**2);
    if(energy<=0)return 0;
    const along=side*((b.vx-a.vx)*tx+(b.vy-a.vy)*ty);
    const limit=Math.sqrt(along*along+2*(available+energy*rules.maxShare)/mass)-along;
    const delta=Math.min(limit,transfer*rules.maxSpeed,transfer*j*grip*rules.gripScale/mass,
      Math.abs(slip)*.55)*(a.guard>0||b.guard>0?Spin.rules.guard.factor:1);
    const impulse=side*mass*delta;
    const retained=Math.sqrt(1-Math.max(0,mass*delta*(along+.5*delta)-available)/energy);
    a.spin*=retained;b.spin*=retained;
    a.vx-=impulse*tx/a.body.mass;a.vy-=impulse*ty/a.body.mass;
    b.vx+=impulse*tx/b.body.mass;b.vy+=impulse*ty/b.body.mass;
    return impulse;
  }
  Spin.resolveContact=function(a,b,c,allowKick=true){
    const n=[c.nx,c.ny,c.nz],ma=motion(a,c),mb=motion(b,c);
    const rel=ma.velocity.map((x,i)=>x-mb.velocity[i]),speed=dot(rel,n);
    const fraction=b.body.mass/(a.body.mass+b.body.mass);
    for(const [t,f] of [[a,-fraction],[b,1-fraction]]){
      t.x+=c.nx*c.depth*f;t.y+=c.ny*c.depth*f;t.z+=c.nz*c.depth*f;
    }
    if(speed<=0)return null;
    const rebound=Math.min(.88,.46+.1*(a.stats.spring+b.stats.spring)-.06*(a.stats.damp+b.stats.damp));
    const j=(1+rebound)*speed/(resistance(ma,n)+resistance(mb,n));
    const tangent=rel.map((x,i)=>x-speed*n[i]),slip=Math.hypot(...tangent);
    const dir=slip?tangent.map(x=>x/slip):[0,0,0];
    const frictionJ=Math.min(j*Math.sqrt(friction[c.playerSlot]*friction[c.cpuSlot]),slip/(resistance(ma,dir)+resistance(mb,dir)));
    const impulse=n.map((x,i)=>x*j+dir[i]*frictionJ);
    const vx=a.vx-b.vx,vy=a.vy-b.vy;
    apply(ma,impulse.map(x=>-x));apply(mb,impulse);
    const driveA=Math.max(0,dot(ma.velocity,n))*ma.body.mass,driveB=Math.max(0,-dot(mb.velocity,n))*mb.body.mass;
    const kick=allowKick&&speed>.11?rimKick(a,b,c,rel,j,vx,vy):0;
    return {speed,slip,kick,impulse:j,drive:driveA/(driveA+driveB)};
  };
})();
