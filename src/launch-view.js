(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));

  function polygon(ctx, points, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  // Geometry uses the socket's center as origin; the cord leaves on the right.
  function housing(ctx, launcher, color, tension) {
    const sides = launcher.shape;
    const footprint = Array.from({length:sides}, (_,i) => {
      const theta = (i + .5) * Math.PI * 2 / sides;
      return [34*Math.cos(theta), 18*Math.sin(theta)];
    });
    polygon(ctx, [[-16,-4],[-31,-35],[-24,-48],[-12,-48],[9,-9]], '#333d55', '#8d9db4');
    for (let i=0;i<4;i++) {
      const x=-22+i*3,y=-37+i*6;
      polygon(ctx, [[x,y],[x+11,y-3],[x+13,y],[x+1,y+4]], '#1b2131');
    }
    polygon(ctx, footprint.map(([x,y]) => [x,y+11]), '#171d2b', '#8090a7');
    const bevel = ctx.createLinearGradient(-25,-16,23,16);
    bevel.addColorStop(0,'#e4eff6'); bevel.addColorStop(.45,color); bevel.addColorStop(1,'#414962');
    polygon(ctx, footprint, bevel, '#ced9e9');
    ctx.save();
    ctx.scale(1,.57);
    ctx.rotate(tension*5.4);
    ctx.fillStyle='#25314b';ctx.beginPath();ctx.arc(0,0,19,0,2*Math.PI);ctx.fill();
    for(let i=0;i<6;i++){
      ctx.rotate(Math.PI/3);
      polygon(ctx, [[6,-2],[14,-3],[16,1],[7,2]], '#c7d9df');
    }
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,5,0,2*Math.PI);ctx.fill();
    ctx.restore();
  }

  function ripcord(ctx, cord, extension, recoil) {
    const length=20+(77+cord.duration*12)*extension;
    const start=25,end=start+length, endY=-8-extension*11;
    const bend=9*(1-extension) + recoil;
    ctx.beginPath();ctx.moveTo(start,1);
    ctx.quadraticCurveTo(start+length*.56,bend,end,endY);
    ctx.lineCap='round';ctx.strokeStyle='#192433';ctx.lineWidth=5.5;ctx.stroke();
    ctx.strokeStyle=cord.color;ctx.lineWidth=3;ctx.stroke();
    ctx.save();ctx.setLineDash([2,5]);ctx.lineWidth=1;ctx.strokeStyle='#ffffffb0';ctx.stroke();ctx.restore();
    ctx.save();ctx.translate(end,endY);ctx.rotate(-.16);
    ctx.strokeStyle='#202839';ctx.lineWidth=9;ctx.strokeRect(1,-6,19,12);
    ctx.strokeStyle=cord.color;ctx.lineWidth=4.5;ctx.strokeRect(1,-6,19,12);
    ctx.restore();
  }

  Spin.drawLaunch = function(canvas, build, mark, releaseProgress, angle) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    const {x,y,rx}=Spin.arenaLayout(w,h);
    const {launcher,cord}=Spin.rig(build);
    const ctx=canvas.getContext('2d');
    const targetX=x-.53*rx;
    const scale=Math.min(rx/159,w/290,h/177);
    const releasing=releaseProgress!=null;
    const release=releasing?clamp(releaseProgress):0;
    const reducedMotion=reduced.matches;
    const drop=reducedMotion?release:release*release;
    const offset=Math.sin(angle*Math.PI/180)*11*scale;
    const topX=targetX-offset*(1-drop), topY=y-52*scale*(1-drop);
    const size=rx*.10*Spin.stats(build).radius;
    // Widen the tabletop shadow as the tip approaches the arena floor.
    ctx.save();
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.fillStyle='rgba(8,12,24,'+(.18+.2*drop)+')';
    ctx.beginPath();ctx.ellipse(targetX,y+size*.36,size*(.7+.32*drop),size*.23,0,0,Math.PI*2);ctx.fill();
    const spin=reducedMotion?.6:mark*9+release*14;
    Spin.drawModel(ctx,build,topX,topY,size,spin,.78);
    const extension=clamp(mark)*(1-release)*(1-release);
    const kick=reducedMotion?0:Math.sin(release*Math.PI)*4;
    ctx.translate(targetX-offset,y-52*scale-size*.46-(reducedMotion?0:release*scale*54));
    ctx.scale(scale,scale);
    ctx.globalAlpha=1-clamp((release-.25)/.73);
    ctx.rotate((angle*Math.PI/180)*.15);
    ripcord(ctx,cord,extension,kick);
    housing(ctx,launcher,build.color,extension);
    ctx.restore();
  };
})();
