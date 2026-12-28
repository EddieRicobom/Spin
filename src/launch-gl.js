// The launcher lives in the same z-up world as the bowl and both tops.
// The socket lifts clear as the cord recoils and the top drops to its spawn.
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0,Math.min(1,value));
  const spawnX = -.53;

  Spin.launchGL = function(renderer,build,mark,releaseProgress,angle) {
    const {launcher,cord} = Spin.rig(build);
    const topRadius=.10;
    const restingZ=Spin.floorZ(renderer.arena,spawnX,0)+Spin.mesh(build).height*topRadius*.5;
    const release=releaseProgress==null?0:clamp(releaseProgress);
    const fraction=clamp(mark);
    const extension=fraction*(1-release)**2;
    const drop=reduced.matches?release:release*release;
    const offset=Math.sin(angle*Math.PI/180)*.085;
    const center=[spawnX+offset*(1-drop),0,restingZ+.22*(1-drop)];
    renderer.top(build,center,topRadius,reduced.matches?.6:fraction*9+release*(30+release*19));
    // Aim ticks follow the chosen launch angle. Their spacing opens on release.
    const heading=angle*Math.PI/180,dx=Math.cos(heading),dy=Math.sin(heading);
    for(let tick=0;tick<5;tick++){
      const along=.14+tick*(.045+.025*release);
      const x=spawnX+dx*along,y=dy*along,z=Spin.floorZ(renderer.arena,x,y)+.009;
      const tip=[x+dx*.016,y+dy*.016,z];
      const tint=tick/5<fraction?cord.color:'#526578';
      for(const sign of [-1,1])renderer.segment(tip,[x-sign*dy*.013,y+sign*dx*.013,z],.0025,tint);
    }
    // Retract vertically, above the lip, then remove the hardware from the shot.
    if(release>=.97)return;
    const lift=reduced.matches?0:release*release*.44;
    const socketZ=restingZ+.22+Spin.mesh(build).height*topRadius*.5+lift;
    const originX=spawnX+offset;
    function local(x,y,z) {return [originX+x,y-.015,socketZ+z];}

    // Stacked flanges and a spindle make the by-model housing readable from the stands.
    renderer.cylinder(local(0,0,.017),.078,.033,launcher.shape,'#263145');
    renderer.cylinder(local(0,0,.047),.106,.046,launcher.shape,build.color);
    renderer.cylinder(local(0,0,.076),.097,.014,launcher.shape,'#cad8e6');
    renderer.cylinder(local(0,0,.089),.062,.017,12,'#354257');
    renderer.cylinder(local(0,0,.103),.024,.013,6,build.color);
    for(let i=0;i<3;i++) {
      const theta=extension*6+i*2*Math.PI/3;
      renderer.segment(local(.033*Math.cos(theta),.033*Math.sin(theta),.10),
        local(.055*Math.cos(theta),.055*Math.sin(theta),.10),.005,'#e7f2f8');
    }

    renderer.segment(local(-.018,-.037,.061),local(-.12,-.13,.088),.035,'#48556c');
    renderer.segment(local(-.058,-.07,.069),local(-.115,-.125,.083),.029,'#212e43');
    renderer.cylinder(local(.082,0,.06),.018,.027,8,'#63728b');

    const color=cord.color;
    const reach=.065+(.23+cord.duration*.052)*extension;
    const endX=.097+reach,endY=.015+.028*extension;
    // Sample the braid on a sagging curve so slack forms as the handle returns.
    let previous=local(.089,0,.06);
    for(let i=1;i<=9;i++){
      const t=i/9;
      const sag=Math.sin(t*Math.PI)*.025*(1-extension);
      const next=local(.089+(endX-.089)*t,endY*t,.06+.024*t-sag);
      renderer.segment(previous,next,.0055,color);
      previous=next;
    }
    // Hollow handle with a contrasting crossbar; the opening stays visible in 3D.
    const near=local(endX,endY,.084),left=local(endX+.020,endY-.041,.088),
      right=local(endX+.020,endY+.041,.088),farLeft=local(endX+.055,endY-.039,.093),
      farRight=local(endX+.055,endY+.039,.093);
    renderer.segment(near,left,.0085,color);
    renderer.segment(near,right,.0085,color);
    renderer.segment(left,farLeft,.0095,'#45556d');
    renderer.segment(right,farRight,.0095,'#45556d');
    renderer.segment(farLeft,farRight,.014,color);
  };
})();
