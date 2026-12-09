// Lathed and fluted polygon profiles. Geometry is cached in object space.
(() => {
  const tau = Math.PI*2, cache = new Map();
  function tint(hex, light) {
    const n=parseInt(hex.slice(1),16);
    const channel = shift => Math.max(0,Math.min(255,Math.round(((n>>shift)&255)*light)));
    return 'rgb('+channel(16)+','+channel(8)+','+channel(0)+')';
  }
  function mesh(build) {
    const key = build.parts.join(',')+build.color;
    if(cache.has(key)) return cache.get(key);
    const faces=[], parts=Spin.slots.map((s,i)=>s.options[build.parts[i]]);
    let floor=0;
    for(let slot=5;slot>=0;slot--) {
      const p=parts[slot], bottom=floor;
      const shell = (layers,n,profile=()=>1) => {
        const rows=layers.map(([radius,z,mat,twist=0,amp=1])=>Array.from({length:n},(_,i)=>{
          const a=tau*i/n, r=radius*(1+(profile(i/n)-1)*amp);
          return [r*Math.cos(a+twist),r*Math.sin(a+twist),bottom+z];
        }));
        for(let k=1;k<rows.length;k++) for(let i=0;i<n;i++){
          const next=(i+1)%n;
          const vertices=[rows[k-1][i],rows[k-1][next],rows[k][next],rows[k][i]];
          const [a,b,c]=vertices;
          const u=b.map((x,j)=>x-a[j]), v=c.map((x,j)=>x-a[j]);
          let normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
          const len=Math.hypot(...normal)||1; normal=normal.map(x=>x/len);
          faces.push({vertices,normal,slot,color:layers[k][2]});
        }
      };
      const metal='#abb8d0', edge='#edefef', dark='#34425c', accent=build.color, h=p.height;
      if(slot===1){
        // Swept teeth and a separate inset armor band create a readable attack profile.
        const sweep=t=>{const u=(t*p.shape)%1;return .73+.27*Math.min(1,u/.58,(1-u)/.18)};
        shell([[.50,0,dark],[p.radius*.96,.02,dark],[p.radius,h*.70,metal,.06],[p.radius*.94,h,edge,.09],[.65,h+.04,metal,.12,.55],[.53,h+.02,dark,.14,0]],p.shape*8,sweep);
        shell([[.72,h+.032,dark,.12],[.68,h+.065,accent,.14],[.55,h+.073,accent,.16],[.43,h+.05,dark,.17,0]],p.shape*8,sweep);
      } else if(slot===0){
        shell([[.5,0,dark],[.47,.06,metal],[.39,.10,dark],[p.radius,.11,accent],[p.radius*.88,h+.08,accent],[.14,h+.085,edge],[.105,h+.10,dark],[.001,h+.102,'#d7f690']],p.shape);
      } else if(slot===5){
        shell([[.001,0,dark],[p.radius*.8,.02,metal],[.25,h*.7,dark],[.24,h,accent]],p.shape);
      } else {
        const palette=slot===2?[dark,metal,edge,dark]:slot===3?[dark,accent,metal,dark]:[dark,metal,accent,dark];
        shell([[p.radius*.75,0,dark],[p.radius*.94,.012,palette[0]],[p.radius,h*.68,palette[1]],[p.radius*.94,h,palette[2]],[.01,h,palette[3]]],p.shape*2,t=>Math.cos(t*tau*p.shape)>.5?.94:1);
      }
      floor+=h;
    }
    const result={faces,height:floor};
    if(cache.size>32)cache.clear();
    cache.set(key,result);return result;
  }
  Spin.drawModel=function(ctx,build,x,y,scale,angle,pitch=.66,spread=0,options={}){
    const {faces,height}=mesh(build), ca=Math.cos(angle),sa=Math.sin(angle), cp=Math.cos(pitch),sp=Math.sin(pitch);
    const polys=[];
    for(const f of faces){
      const burst=Math.max(0,Math.min(1,options.explosion||0));
      const tilt=burst*(f.slot%2?1:-1)*(.65+f.slot*.18);
      const ct=Math.cos(tilt),st=Math.sin(tilt);
      const [nx,ny,nz]=f.normal, ty=ny*ct-nz*st, tz=ny*st+nz*ct;
      const rx=nx*ca-ty*sa, ry=nx*sa+ty*ca;
      if(-ry*cp+tz*sp<-.025)continue;
      const light=.65+.32*Math.max(0,-rx*.6-ry*.55+tz*.65)+.22*Math.max(0,rx*.75+ry*.4+tz*.5)**6;
      let depth=0;
      const points=f.vertices.map(([a,b,z])=>{
        const direction=f.slot*2.399;
        const center=height*(5.5-f.slot)/6;
        const tiltedY=b*ct-(z-center)*st;
        const tiltedZ=b*st+(z-center)*ct+center;
        const px=a*ca-tiltedY*sa+Math.cos(direction)*burst*(1.35+f.slot*.26);
        const py=a*sa+tiltedY*ca+Math.sin(direction)*burst*(1.35+f.slot*.26);
        const zz=tiltedZ-height*.52+(2.5-f.slot)*spread+burst*(1.8-f.slot*.28)-burst*burst*.65;
        depth+=-py*cp+zz*sp;
        return [x+px*scale,y+(-py*sp-zz*cp)*scale];
      });
      polys.push({points,depth,fill:tint(f.color,light)});
    }
    polys.sort((a,b)=>a.depth-b.depth);
    for(const p of polys){
      ctx.beginPath();p.points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=p.fill;ctx.lineWidth=.65;ctx.fill();ctx.stroke();
    }
  };
})();
