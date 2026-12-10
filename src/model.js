// Lathed and fluted polygon profiles. Geometry is cached in object space.
(() => {
  const tau = Math.PI*2, cache = new Map();
  function mesh(build) {
    const key = build.parts.join(',')+build.color+':'+Spin.beastOf(build).key;
    if(cache.has(key)){
      const cached=cache.get(key);
      cache.delete(key);cache.set(key,cached);
      return cached;
    }
    const faces=[], rims=[], parts=Spin.slots.map((s,i)=>s.options[build.parts[i]]);
    let floor=0;
    for(let slot=5;slot>=0;slot--) {
      const p=parts[slot], bottom=floor;
      const shell = (layers,n,profile=()=>1) => {
        const rows=layers.map(([radius,z,mat,twist=0,amp=1],layer)=>Array.from({length:n},(_,i)=>{
          const a=tau*i/n, r=radius*(1+(profile(i/n)-1)*amp);
          // Raised teeth vary by ring and stay within the part's own height.
          let raised=z;
          if(slot===1 && !p.smooth && layer===2){
            const wave=(Math.cos(a*p.shape)+1)/2;
            raised=h*(.40+.48*wave);
          }
          return [r*Math.cos(a+twist),r*Math.sin(a+twist),bottom+raised];
        }));
        // The widest vertex in each column follows the visible flutes and their twist.
        const rim=rows[0].map((_,i)=>rows.reduce((outer,row)=>
          Math.hypot(row[i][0],row[i][1])>Math.hypot(outer[0],outer[1])?row[i]:outer,rows[0][i]));
        rims.push({slot,rim});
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
        const sweep=t=>{if(p.smooth)return 1;const u=(t*p.shape)%1;return .73+.27*Math.min(1,u/.58,(1-u)/.18)};
        shell([[.50,0,dark],[p.radius*.96,.02,dark],[p.radius,h*.70,metal,.06],[p.radius*.94,h,edge,.09],[.65,h+.04,metal,.12,.55],[.53,h+.02,dark,.14,0]],p.smooth?p.shape:p.shape*8,sweep);
        shell([[.72,h+.032,dark,.12],[.68,h+.065,accent,.14],[.55,h+.073,accent,.16],[.43,h+.05,dark,.17,0]],p.smooth?p.shape:p.shape*8,sweep);
      } else if(slot===0){
        shell([[.5,0,dark],[.47,.06,metal],[.39,.10,dark],[p.radius,.11,accent],[p.radius*.88,h+.08,accent],[.14,h+.085,edge],[.105,h+.10,dark],[.001,h+.102,'#d7f690']],p.shape);
      } else if(slot===5){
        shell([[.001,0,dark],[p.radius*.8,.02,metal],[p.radius,h*.7,dark],[.24,h,accent]],p.shape);
      } else {
        const palette=slot===2?[dark,metal,edge,dark]:slot===3?[dark,accent,metal,dark]:[dark,metal,accent,dark];
        const profile=build.parts[slot]%3;
        const shoulder=profile===0?.45:profile===1?.72:.88;
        const upper=profile===0?.74:profile===1?.98:.57;
        shell([[p.radius*.75,0,dark],[p.radius*.94,.012,palette[0]],[p.radius,h*shoulder,palette[1]],[p.radius*upper,h,palette[2]],[.01,h,palette[3]]],p.shape*2,t=>Math.cos(t*tau*p.shape)>.5?.94:1);
      }
      if(slot===0){
        const beast=Spin.beastOf(build),z=bottom+h+.105;
        shell([[.28,h+.085,dark],[.26,h+.103,beast.color],[.235,h+.104,dark],[.001,h+.104,dark]],32);
        for(let i=1;i<beast.points.length;i++){
          const [a,b]=beast.points.slice(i-1,i+1).map(([x,y])=>[(x-16)*.013,(16-y)*.013]);
          const dx=b[0]-a[0],dy=b[1]-a[1],scale=.012/(Math.hypot(dx,dy)||1);
          const vertices=[[a,-1],[b,-1],[b,1],[a,1]].map(([p,k])=>[p[0]-dy*k*scale,p[1]+dx*k*scale,z]);
          faces.push({vertices,normal:[0,0,1],slot,color:beast.color});
        }
      }
      floor+=h;
    }
    const result={faces,rims,height:floor};
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,result);return result;
  }
  function rotation(yaw,leanX,leanY){
    const c=Math.cos(yaw),s=Math.sin(yaw),cx=Math.cos(leanX),sx=Math.sin(leanX),cy=Math.cos(leanY),sy=Math.sin(leanY);
    return [c*cy+s*sx*sy,s*cx,-c*sy+s*sx*cy,
      -s*cy+c*sx*sy,c*cx,s*sy+c*sx*cy, cx*sy,-sx,cx*cy];
  }
  Spin.rotation=rotation;
  Spin.mesh=mesh;
})();
