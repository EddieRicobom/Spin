(() => {
  const TAU = Math.PI * 2;
  const instances = new WeakMap();
  const colors = new Map();
  const identity = [1,0,0, 0,1,0, 0,0,1];
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const mix = (a,b,t) => a+(b-a)*t;
  const sub = (a,b) => a.map((n,i)=>n-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = v => { const length=Math.hypot(...v)||1; return v.map(n=>n/length); };
  function rgb(color) {
    if(!colors.has(color)){
      const value=parseInt(color.slice(1),16);
      colors.set(color,[(value>>16)/255,((value>>8)&255)/255,(value&255)/255]);
    }
    return colors.get(color);
  }

  // Interleaved position, normal, albedo and emission. Most geometry is uploaded only once.
  function face(out,points,color,glow=0,normal=null) {
    const n=normal||unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    const col=rgb(color);
    for(let j=1;j<points.length-1;j++){
      for(const p of [points[0],points[j],points[j+1]])out.push(...p,...n,...col,glow);
    }
  }
  // Flat segmented ribbons hug the bowl, including near its raised lip.
  function floorWave(out,arena,x,y,r,width,turn,color,segments=36){
    function point(angle,radius){
      const px=x+radius*Math.cos(angle),py=y+radius*Math.sin(angle);
      return [px,py,floorHeight(arena,px,py)+.005];
    }
    for(let i=0;i<segments;i++){
      const a=turn+TAU*i/segments,b=a+TAU*.86/segments;
      face(out,[point(a,r),point(b,r),point(b,r+width),point(a,r+width)],color,.92);
    }
  }
  function tube(out,a,b,radius,sides,color,glow=0) {
    const axis=unit(sub(b,a));
    const right=unit(cross(axis,Math.abs(axis[2])>.8?[1,0,0]:[0,0,1]));
    const up=cross(axis,right);
    const ring=(center,theta)=>center.map((v,i)=>v+radius*(right[i]*Math.cos(theta)+up[i]*Math.sin(theta)));
    let prevA=ring(a,0),prevB=ring(b,0);
    const cap=[];
    for(let j=1;j<=sides;j++){
      const theta=TAU*j/sides, nextA=ring(a,theta), nextB=ring(b,theta);
      face(out,[prevA,nextA,nextB,prevB],color,glow);
      cap.push(prevB);
      prevA=nextA;prevB=nextB;
    }
    face(out,cap,color,glow,axis);
    face(out,cap.map(p=>p.map((v,i)=>v-b[i]+a[i])).reverse(),color,glow,axis.map(v=>-v));
  }
  function box(out,center,dimensions,color,glow=0) {
    const corners=[];
    for(let i=0;i<8;i++)corners.push(center.map((v,k)=>v+dimensions[k]*((i>>k)&1? .5:-.5)));
    for(const ids of [[4,5,7,6],[0,2,3,1],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])
      face(out,ids.map(i=>corners[i]),color,glow);
  }

  const vertexSource=`
    attribute vec3 position, normal, color;
    attribute float emission;
    uniform mat3 basis;
    uniform float scale;
    uniform vec3 origin, eye, forward, right, up;
    uniform vec2 lens;
    varying vec3 vColor,vNormal,vEye,vWorld;
    varying float vDepth,vEmission;
    void main(){
      vec3 world=origin+basis*position*scale;
      vec3 delta=world-eye;
      float depth=dot(delta,forward);
      gl_Position=vec4(dot(delta,right)*lens.x,dot(delta,up)*lens.y,depth*1.004-0.04008,depth);
      vWorld=world;vColor=color;vNormal=basis*normal;vEye=-delta;vDepth=depth;vEmission=emission;
    }`;
  const fragmentSource=`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec3 hitLight, hitColor, shadowA, shadowB;
    uniform float hitPower;
    uniform float clock;
    uniform vec3 spiritLight, spiritTint;
    varying vec3 vColor,vNormal,vEye,vWorld;
    varying float vDepth,vEmission;
    ${Spin.printGL}
    vec3 flood(vec3 source,vec3 aim,vec3 tint,vec3 n,vec3 view){
      vec3 delta=source-vWorld;
      vec3 L=normalize(delta);
      float cone=smoothstep(.77,.97,dot(-L,normalize(aim-source)));
      float diffuse=max(0.,dot(n,L));
      float specular=pow(max(0.,dot(n,normalize(view+L))),38.);
      return tint*cone*(vColor*diffuse*.61+specular*.65)/(1.+.48*dot(delta,delta));
    }
    void main(){
      if(vEmission>1.5){gl_FragColor=vec4(vColor,1.);return;}
      vec3 n=normalize(vNormal),v=normalize(vEye);
      if(dot(n,v)<0.0)n=-n;
      vec3 key=normalize(vec3(-0.4,0.45,0.82));
      float sun=max(dot(n,key),0.0);
      float gloss=pow(max(dot(n,normalize(key+v)),0.0),23.0);
      float rim=pow(1.0-max(dot(n,v),0.0),3.0);
      vec3 lit=vColor*(vec3(.32,.26,.48)+sun*.73)+vec3(.26,.26,.31)*gloss+rim*vec3(.12,.32,.46);
      // Long stadium light banks form distinct highlights on beveled metal.
      vec3 reflection=reflect(-v,n);
      float bank=pow(max(0.,1.-abs(reflection.z-.57)),15.)*smoothstep(.12,.86,abs(reflection.x));
      lit+=bank*vec3(.25,.35,.45)*smoothstep(.20,.74,max(vColor.g,vColor.b));

      vec3 hit=hitLight-vWorld;
      float hitDist=length(hit);
      float lambert=max(dot(n,hit/max(hitDist,0.001)),0.0);
      float side=max(dot(n,normalize(vec3(.85,-.33,.28))),0.0);
      lit+=vColor*vec3(.11,.19,.28)*side;
      lit+=flood(vec3(-1.17,-1.25,.91),vec3(-.4,0.,0.),vec3(.16,.88,1.),n,v);
      lit+=flood(vec3(1.17,-1.25,.91),vec3(.4,0.,0.),vec3(1.,.21,.68),n,v);
      lit=mix(printShade(lit,sun,rim),vColor*1.22,vEmission);
      vec2 sha=vWorld.xy-shadowA.xy, shb=vWorld.xy-shadowB.xy;
      float shade=max((1.-smoothstep(.012,.133,length(sha)))*step(vWorld.z,shadowA.z),
                      (1.-smoothstep(.012,.133,length(shb)))*step(vWorld.z,shadowB.z));
      lit*=1.-.46*shade;
      float specHit=pow(max(0.,dot(n,normalize(v+hit/max(hitDist,.001)))),16.);
      lit+=hitColor*min(hitPower,1.65)*(vColor*(.28+lambert)+.28*lambert+.60*specHit)/(1.+34.*hitDist*hitDist);
      if(vEmission>1.05){
        float chase=fract(vWorld.x*.36+clock*.53+vWorld.z*2.);
        lit=vColor*(.65+.7*smoothstep(.68,.98,chase))+hitColor*min(hitPower,.85)*.35;
      }
      vec3 ray=spiritLight-vWorld;
      float dist2=dot(ray,ray);
      vec3 dir=ray*inversesqrt(max(.0001,dist2));
      float diffuse=max(dot(n,dir),0.);
      float glint=pow(max(dot(n,normalize(v+dir)),0.),20.);
      vec3 aura=spiritTint*(.1+vColor*(.45+.9*diffuse)+.45*glint)/(1.+9.*dist2);
      lit+=aura*max(vec3(0.),1.-lit)*.72;
      gl_FragColor=vec4(mix(lit,vec3(.087,.066,.18),smoothstep(3.1,6.4,vDepth)*.82),1.0);
    }`;
  function shader(gl,type,source){
    const result=gl.createShader(type);
    gl.shaderSource(result,source);gl.compileShader(result);
    if(!gl.getShaderParameter(result,gl.COMPILE_STATUS)){
      const message=gl.getShaderInfoLog(result);gl.deleteShader(result);throw new Error(message);
    }
    return result;
  }
  function init(canvas) {
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
    if(!gl)return null;
    const program=gl.createProgram();
    const vert=shader(gl,gl.VERTEX_SHADER,vertexSource),frag=shader(gl,gl.FRAGMENT_SHADER,fragmentSource);
    gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
    gl.deleteShader(vert);gl.deleteShader(frag);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    const uniforms={}, attributes={};
    for(const name of ['basis','scale','origin','eye','forward','right','up','lens','hitLight','hitPower','clock','hitColor','spiritLight','spiritTint','shadowA','shadowB'])uniforms[name]=gl.getUniformLocation(program,name);
    for(const name of ['position','normal','color','emission'])attributes[name]=gl.getAttribLocation(program,name);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.clearColor(.054,.041,.12,1);
    return {gl,program,uniforms,attributes,dynamic:gl.createBuffer(),meshes:new Map(),venue:null};
  }
  function upload(gl,data){
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return buffer;
  }
  function bind(state,buffer) {
    const {gl,attributes}=state;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [name,size,offset] of [['position',3,0],['normal',3,12],['color',3,24],['emission',1,36]]){
      const loc=attributes[name];gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);
    }
  }
  function pose(state,origin,scale,basis=identity) {
    const {gl,uniforms}=state;gl.uniform3fv(uniforms.origin,origin);gl.uniform1f(uniforms.scale,scale);gl.uniformMatrix3fv(uniforms.basis,false,basis);
  }
  const polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
  function band(out,r1,z1,r2,z2,color,glow=0,segments=96,start=0,end=TAU) {
    for(let j=0;j<segments;j++){
      const a=mix(start,end,j/segments),b=mix(start,end,(j+1)/segments);
      face(out,[polar(r1,a,z1),polar(r2,a,z2),polar(r2,b,z2),polar(r1,b,z1)],color,glow);
    }
  }
  function floorHeight(arena,x,y){return Spin.floorZ?Spin.floorZ(arena,x,y):.12*(x*x+y*y);}
  function gearTrack(out,arena,axis){
    const t=arena.track,end=Spin.trackEnd(t),teeth=Math.ceil(2*end/.046);
    const point=(i,offset,h)=>{
      const p=Spin.trackPoint(t,axis,end*(2*i/teeth-1));
      const x=p.x+p.nx*offset,y=p.y+p.ny*offset;
      return [x,y,floorHeight(arena,x,y)+h];
    };
    for(let i=0;i<teeth;i++){
      const strip=(a,b,z,w,color,glow=0,length=1)=>{
        face(out,[point(i,a,z),point(i,b,w),point(i+length,b,w),point(i+length,a,z)],color,glow);
      };
      strip(.018,.018,0,.023,'#194268');
      strip(.018,.079,.023,.023,'#10273c');
      strip(.079,.079,.023,0,'#153858');
      strip(.064,.077,.024,.024,'#45ffdf',1);
      strip(.002,.002,.003,.027,'#159baf',.42,.54);
      strip(.002,.047,.027,.027,i%4?'#32e4cb':'#c1fff4',.9,.54);
      for(const j of [i,i+.54]){
        face(out,[point(j,.002,.003),point(j,.018,.003),point(j,.018,.027),point(j,.002,.027)],'#198ba6');
      }
    }
    for(const j of [0,teeth]){
      face(out,[point(j,.018,0),point(j,.079,0),point(j,.079,.023),point(j,.018,.023)],'#52ffe0',1);
    }
  }
  function makeVenue(state,arena) {
    const data=[], cool=arena.gates===3, accent=cool?'#6be7ef':'#bfa6ff';
    const ground=r=>floorHeight(arena,r,0);
    const trim=(r,w,color,emit=0)=>band(data,r,ground(r)+.0015,r+w,ground(r+w)+.0015,color,emit);
    const radii=[.001,.20,.35,.55,.72,.81,.89,1,1.065];
    for(let i=1;i<radii.length;i++){
      const r=radii[i-1],s=radii[i];
      for(let j=0;j<72;j++){
        const a=TAU*j/72,b=TAU*(j+1)/72;
        const panels=cool?['#516677','#475f70','#526d7d']:['#686a81','#5f637c','#707388'];
        const color=i%3===0?'#535e72':panels[Math.floor(j/6)%3];
        face(data,[polar(r,a,ground(r)),polar(s,a,ground(s)),polar(s,b,ground(s)),polar(r,b,ground(r))],color);
      }
    }
    for(const r of [.21,.48,.78,.94])trim(r,.005,'#a8bbc9');
    trim(.228,.015,cool?'#608796':'#827e99');
    for(let j=0;j<72;j++){
      const a=j*TAU/72,r=j%6?.905:.86;
      face(data,[polar(r,a,ground(r)+.002),polar(.93,a,ground(.93)+.002),polar(.93,a+.009,ground(.93)+.002),polar(r,a+.005,ground(r)+.002)],'#c3d0d4');
    }
    const rim=ground(1);
    // The gaps in the raised perimeter line up with the actual ring-out sectors.
    for(let j=0;j<arena.gates;j++){
      const a=arena.rotation+j*TAU/arena.gates,start=a+arena.opening,end=a+TAU/arena.gates-arena.opening;
      if(arena.track)gearTrack(data,arena,(start+end)/2);
      const seg=Math.ceil((end-start)*18);
      band(data,1,rim,1.07,rim+.10,'#26384b',0,seg,start,end);
      band(data,1.07,rim+.10,1.15,rim+.10,'#acb5c5',0,seg,start,end);
      band(data,1.015,rim+.02,1.028,rim+.04,accent,.8,seg,start,end);
      band(data,1.15,rim+.10,1.17,-.12,'#30374d',0,seg,start,end);
      for(const edge of [start,end])face(data,[polar(1,edge,rim),polar(1.07,edge,rim+.10),polar(1.15,edge,rim+.10),polar(1.17,edge,-.12)],'#596676');
      for(let k=-2;k<=2;k++){
        const g=a+k*arena.opening*.36;
        face(data,[polar(.91,g-.037,ground(.91)+.004),polar(.91,g+.037,ground(.91)+.004),polar(.98,g,ground(.98)+.004)],'#ff926e',.65);
      }
    }
    // The front apron sits below the playing surface. The rear grandstand frames the bowl.
    band(data,1.06,-.12,1.29,-.15,'#394057');
    band(data,1.29,-.15,1.29,-.28,'#192637');
    band(data,1.29,-.22,1.295,-.205,accent,.85);
    box(data,[0,0,-.33],[8,8,.08],'#131c2d');
    for(let tier=0;tier<4;tier++){
      const r=1.52+tier*.17,z=.03+tier*.105;
      band(data,r,z-.13,r,z,'#201c39',0,58,Math.PI-.17,TAU+.17);
      band(data,r-.004,z-.048,r-.004,z-.023,tier%2?'#ec358e':'#26caed',1.1,58,Math.PI-.17,TAU+.17);
      band(data,r,z,r+.17,z,'#4a536b',0,58,Math.PI-.17,TAU+.17);
      for(let i=0;i<70;i++){
        const a=Math.PI+(i+.5)*Math.PI/70;
        const p=polar(r+.065,a,z+.024);
        box(data,p,[.046,.043,.041],(i*11+tier*3)%8<2?accent:'#667894',i%7===0?.6:0);
      }
    }
    for(const side of [-1,1]){
      const bx=side*1.17,by=-1.25;
      tube(data,[bx,by,.18],[bx,by,.91],.023,5,'#71839b');
      box(data,[bx,by,.91],[.52,.09,.13],'#313f56');
      for(let i=0;i<7;i++)box(data,[bx+(i-3)*.068,by+.052,.91],[.053,.018,.081],side<0?'#8be5ff':'#ff81bf',1);
    }
    if(state.venue)state.gl.deleteBuffer(state.venue.buffer);
    state.venue={arena,buffer:upload(state.gl,data),count:data.length/10};return state.venue;
  }
  function topMesh(state,build){
    const key=build.parts.join(',')+build.color+':'+Spin.beastOf(build).key;
    if(state.meshes.has(key))return state.meshes.get(key);
    const {faces,height}=Spin.mesh(build),data=[],slots=[];
    for(let slot=0;slot<6;slot++){
      const start=data.length/10;
      let bottom=Infinity,top=-Infinity;
      for(const f of faces)if(f.slot===slot){
        for(const p of f.vertices){bottom=Math.min(bottom,p[2]);top=Math.max(top,p[2]);}
        face(data,f.vertices.map(p=>[p[0],p[1],p[2]-height*.5]),f.color,0,f.normal);
      }
      slots.push({start,count:data.length/10-start,pivot:(bottom+top-height)*.5,thickness:top-bottom});
    }
    if(state.meshes.size>=16){
      const oldest=state.meshes.keys().next().value;
      state.gl.deleteBuffer(state.meshes.get(oldest).buffer);state.meshes.delete(oldest);
    }
    const mesh={buffer:upload(state.gl,data),count:data.length/10,slots,height};
    state.meshes.set(key,mesh);return mesh;
  }
  const rotation=Spin.rotation;
  function drawTop(state,build,center,size,yaw,ax=0,ay=0,burst=0) {
    const mesh=topMesh(state,build);bind(state,mesh.buffer);
    if(!burst){
      pose(state,center,size,rotation(yaw,ax,ay));state.gl.drawArrays(state.gl.TRIANGLES,0,mesh.count);return;
    }
    mesh.slots.forEach(({start,count,pivot,thickness},slot)=>{
      // Rotate around the individual part. Its height settles onto the local bowl.
      const t=clamp((burst-slot*.023)/(1-slot*.023),0,1);
      const a=slot*2.399, reach=(1.55+slot*.34)*(1-(1-t)**2)*size;
      const x=center[0]+Math.cos(a)*reach,y=center[1]+Math.sin(a)*reach;
      const spin=rotation(yaw+(1-(1-t)**2)*(10+slot*1.7),ax*(1-t)+Math.sin(Math.PI*t)*(slot%2?2.1:-2.6),ay*(1-t));
      const landing=floorHeight(state.venue.arena,x,y)+thickness*size*.5+.002;
      const z=mix(center[2]+size*pivot,landing,t)+size*(3.1-slot*.22)*4*t*(1-t);
      const pos=[x-spin[6]*size*pivot,y-spin[7]*size*pivot,z-spin[8]*size*pivot];
      pose(state,pos,size,spin);
      state.gl.drawArrays(state.gl.TRIANGLES,start,count);
    });
  }
  // Open streaks along the tangent of the two contacting rims. Let the tops
  // occlude the trails and keep their silhouette visible during the replay.
  function contactStreaks(out,hit,phase,force,guarded,up){
    const {x,y,z,bearing}=hit;
    const count=3+Math.round(5*force);
    const tint=guarded?'#4eeaff':'#ffae49';
    for(const sign of [-1,1]){
      for(let i=0;i<count;i++){
        const offset=Math.sin(i*5.74+sign*2.3);
        const a=bearing+sign*Math.PI*.5+offset*.47;
        const travel=(.12+.29*force)*(.8+.32*Math.cos(i*2.3+sign));
        const start=.016+travel*phase, end=start+(.04+.38*travel)*(1-phase);
        const rise=.18+.58*Math.sin(i*4.7+sign);
        const width=(.002+.0035*force)*(1-phase);
        const point=(d,w)=>[x+d*Math.cos(a)+up[0]*w,y+d*Math.sin(a)+up[1]*w,
          z+d*rise-.11*phase*phase+up[2]*w];
        face(out,[point(start,-width),point(start,width),point(end,0)],i%3?tint:'#fffbee',1);
      }
    }
  }

  // Tapered streaks split into small groups at the outside of the spinning rim.
  function rushInk(out,t,arena,baseZ,speed,clock,strength,col){
    const dx=t.vx/speed,dy=t.vy/speed,frame=Math.floor(clock*12);
    const point=(back,side,h)=>{
      const x=t.x-dx*back-dy*side,y=t.y-dy*back+dx*side;
      return [x,y,Math.max(baseZ,floorHeight(arena,x,y))+h];
    };
    for(const sign of [-1,1]){
      for(let j=0;j<4;j++){
        const pulse=.5+.5*Math.sin(frame*1.7+j*4+sign);
        const start=.01+.09*pulse, side=sign*(.068+j*.018);
        const length=(.10+.26*strength)*(.5+.55*pulse);
        const h=.035+.013*(j%3),width=(.002+.005*strength)*(j===1?1.6:1);
        const tip=point(start+length,side*1.12,h);
        face(out,[point(start,side-width,h),point(start,side+width,h),tip],j===1?'#fff8ea':col,1);
      }
    }
  }

  // Short graphic speed lines at the frame edges. Using the camera basis keeps
  // the center clear in portrait and landscape, without moving the camera.
  function edgeRush(out,focus,right,up,span,aspect,gain,tint,seed){
    const at=(x,y)=>focus.map((n,i)=>n+span*(right[i]*x*aspect+up[i]*y));
    for(let side=0;side<4;side++){
      for(let j=0;j<6;j++){
        const v=(j-2.5)*.37+.08*Math.sin(j*7+side+seed);
        const reach=gain*(.09+.25*Math.abs(Math.sin(j*19+side*4+seed)));
        const point=(u,t)=>side<2?at(side?-u:u,t):at(t,side===2?u:-u);
        for(let k=0;k<3;k++){
          const depth=reach*(k===0?1:k===1?.68:.38);
          const y=v+k*.029;
          const width=(k===0?.018:.006)*gain;
          face(out,[point(1,y-width),point(1,y+width),point(1-depth,y*(1-depth))],
            k===0?'#15112c':k===1?tint:'#fff5dc',2);
        }
      }
    }
  }

  // Sparks rebound inward from the actual wall normal, then fall back to the bowl.
  function railSpray(out,arena,event,age){
    const {x,y,intensity}=event, base=floorHeight(arena,x,y)+.055;
    const power=clamp(intensity,.3,1.4);
    for(let j=0;j<8+power*8;j++){
      const tangent=Math.sin(j*2.4)*1.22;
      const inward=.22+.75*Math.abs(Math.cos(j*3.7));
      const rise=.32+.81*Math.abs(Math.sin(j*1.73));
      function pos(t){
        return [x-(x*inward+y*tangent)*t*power,y-(y*inward-x*tangent)*t*power,
          base+rise*t-3.7*t*t];
      }
      const head=pos(age);
      if(head[2]<floorHeight(arena,head[0],head[1]))continue;
      tube(out,pos(Math.max(0,age-.048)),head,.004*(1-age/.4),3,j%3?'#ff9f33':'#fffbd3',1);
    }
  }

  function spiral(out,center,radius,height,time,tint){
    for(let arm=0;arm<3;arm++){
      const angle=arm*TAU/3+time*9;
      const point=(s,w)=>{
        const a=angle+s*2.8,r=radius*(1+s*.36)+w;
        return [center[0]+Math.cos(a)*r,center[1]+Math.sin(a)*r,center[2]+height*s];
      };
      for(let n=0;n<12;n++){
        const s=n/12,t=(n+1)/12;
        face(out,[point(s,0),point(t,0),point(t,.016*(1-t)),point(s,.016*(1-s))],
          arm===1?'#efffff':tint,1);
      }
    }
  }

  // Unequal, tapered arcs avoid the strobing of evenly spaced spokes. Tilt the
  // entire wake with the shaft so a wobbling top still reads as spinning.
  function spinWake(out,center,top,motion,col){
    const {strength,phase}=motion;
    const R=rotation(phase,top.leanX,top.leanY);
    for(let j=0;j<4;j++){
      const start=[0,1.78,3.03,5.24][j], radius=top.radius*(1.04+j*.051);
      const length=[2.1,1.16,1.74,.87][j]*strength;
      const z=[.016,-.006,.012,.002][j];
      function point(u,w){
        const a=start-u*length;
        const r=radius+w*(1-u)*strength;
        const x=r*Math.cos(a),y=r*Math.sin(a);
        return center.map((v,i)=>v+R[i]*x+R[i+3]*y+R[i+6]*z);
      }
      let inner=point(0,0),outer=point(0,.009);
      for(let n=1;n<=12;n++){
        const a=point(n/12,0),b=point(n/12,.009);
        face(out,[inner,outer,b,a],j===1||n<3?'#efffff':col,1);
        inner=a;outer=b;
      }
    }
  }

  function render(state,canvas,battle,arena,build,rival,hidePlayer,launch) {
    const {gl,program,uniforms}=state;
    const ratio=Math.min(devicePixelRatio||1,1.65);
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.useProgram(program);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const units=battle?[battle.player,battle.cpu]:[{x:-.53,y:0,build,angle:.6},{x:.53,y:0,build:rival,angle:1.3}];
    const cinema=battle?.cinematic, defeated=cinema?.result.winner==='player'?1:0;
    const burst=cinema?clamp((cinema.elapsed-cinema.lead)/cinema.tail,0,1):0;
    const blend=cinema?clamp(cinema.elapsed*3.4,0,1):0;
    const cut=blend*blend*(3-2*blend);
    const target=units[defeated], burstHeight=target.lock<=0 ? .12*Math.sin(Math.PI*burst):0, mid=[(units[0].x+units[1].x)*.48,(units[0].y+units[1].y)*.48];
    const focus=[mix(mid[0],target.x,cut),mix(mid[1],target.y,cut),mix(.09,(target.z||0)+.085+burstHeight,cut)];
    const aspect=w/h, lens=1/Math.tan(Math.PI/7.8);
    const separation=Math.hypot(units[0].x-units[1].x,units[0].y-units[1].y);
    const baseDistance=battle?Math.max(1.55+.28*separation,(.57+1.34*separation)/aspect):Math.max(2.14,2.72/aspect);
    const distance=mix(baseDistance,Math.max(.70,.90/aspect)+burst*.47,cut);
    const elevation=mix(battle ? .64 : .68,.35+burst*.14,cut), azimuth=mix(.12,.36,cut);
    const eye=[focus[0]+Math.sin(azimuth)*Math.cos(elevation)*distance,focus[1]+Math.cos(azimuth)*Math.cos(elevation)*distance,focus[2]+Math.sin(elevation)*distance];
    const forward=unit(sub(focus,eye)),right=unit(cross([0,0,1],forward)),up=cross(forward,right);
    gl.uniform3fv(uniforms.eye,eye);gl.uniform3fv(uniforms.forward,forward);gl.uniform3fv(uniforms.right,right);gl.uniform3fv(uniforms.up,up);
    gl.uniform2f(uniforms.lens,lens/aspect,lens);
    const clock=battle?.viewTime??((battle?.time??0)+(battle?.result&&!cinema?1:0));
    const summon=battle?.events.findLast(e=>e.type==='beast'&&e.time<=clock);
    const elapsed=summon?clock-summon.time:Infinity;
    const aura=elapsed<9 && (!battle.result||cinema)
      ? Math.min(1,elapsed/.25,(9-elapsed)/1.6) : 0;
    const caster=units[summon?.actor==='cpu'?1:0], beast=Spin.beastOf(caster.build);
    const rgb=parseInt(beast.color.slice(1),16);
    gl.uniform3fv(uniforms.spiritTint,[16,8,0].map(shift=>((rgb>>shift)&255)/255*aura*1.28));
    gl.uniform3fv(uniforms.spiritLight,[caster.x,caster.y,(caster.z||0)+.24]);
    const hit=battle?.events.findLast(e=>e.type==='impact'&&e.time<=clock+.00001);
    const age=hit?Math.max(0,clock-hit.time):1;
    const force=hit?clamp((hit.intensity-.25)/1.55,0,1):0;
    const phase=clamp(age/(.15+.25*force),0,1);
    const power=hit?(1-phase)**2*clamp(.65+hit.intensity,.72,2.35):0;
    const guarded=hit&&(hit.guarded.player||hit.guarded.cpu);
    gl.uniform3fv(uniforms.hitLight,hit?[hit.x,hit.y,hit.z]:[0,0,0]);
    gl.uniform3fv(uniforms.hitColor,guarded?[.26,.88,1]:[1,.46,.12]);
    const calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gl.uniform1f(uniforms.hitPower,power);
    gl.uniform1f(uniforms.clock,calm?0:clock);
    units.forEach((t,i)=>gl.uniform3fv(i?uniforms.shadowB:uniforms.shadowA,[t.x,t.y,floorHeight(arena,t.x,t.y)+.005]));
    const venue=state.venue?.arena===arena?state.venue:makeVenue(state,arena);
    bind(state,venue.buffer);pose(state,[0,0,0],1);gl.drawArrays(gl.TRIANGLES,0,venue.count);
    const graphics=[],topDraws=[];
    const release=launch?.releaseProgress??0;
    if(!calm&&release>0&&release<1){
      const z=floorHeight(arena,-.53,0)+.02;
      spiral(graphics,[-.53,0,z],.11+.045*release,.28*(1-release),release,
        launch.perfect?'#ffe05c':'#48dfff');
    }
    if(!calm&&battle){
      if(clock<.38&&!hit){
        for(const side of [-1,1])floorWave(graphics,arena,side*.53,0,
          .085+clock*.87,.024*(1-clock/.38),clock,side<0?'#77ffdd':'#ff5092',26);
      }
      for(let k=battle.events.length-1;k>=0;k--){
        const event=battle.events[k],age=clock-event.time;
        if(age>.38)break;
        if(event.type==='rail'&&age>=0)railSpray(graphics,arena,event,age);
      }
      if(elapsed>=0&&elapsed<1.15){
        const level=Math.sin(Math.PI*elapsed/1.15);
        spiral(graphics,[caster.x,caster.y,caster.z+.04],.13+.13*level,.49*level,elapsed,beast.color);
      }
    }
    const renderer={arena,
      box:(center,dim,color)=>box(graphics,center,dim,color),
      segment:(a,b,r,color)=>tube(graphics,a,b,r,8,color),
      cylinder:(p,r,height,sides,color)=>tube(graphics,[p[0],p[1],p[2]-height/2],[p[0],p[1],p[2]+height/2],r,sides,color),
      top:(...args)=>topDraws.push(args)
    };
    units.forEach((t,i)=>{
      if(i===0&&(hidePlayer||launch))return;
      const eliminated=battle?.result && (battle.finalEvent.loser==='both'||battle.finalEvent.loser===(i?'cpu':'player'));
      const motion=battle&&!calm?Spin.visualSpin(battle,t,eliminated):{yaw:t.angle,strength:0};
      const foot=floorHeight(arena,t.x,t.y), size=.10;
      const baseZ=t.z??foot, center=[t.x,t.y,baseZ+topMesh(state,t.build).height*size*.5];
      const col=t.dodgeTime>0?'#c7a1ff':i?'#ff846b':'#d0fc63';
      for(let j=0;j<28;j++){
        const a=TAU*j/28,b=TAU*(j+1)/28;
        function shadowPoint(r,angle){
          const x=t.x+r*Math.cos(angle),y=t.y+r*Math.sin(angle);
          return [x,y,floorHeight(arena,x,y)+.003];
        }
        if(j%7!==0)face(graphics,[shadowPoint(.110,a),shadowPoint(.116,a),shadowPoint(.116,b),shadowPoint(.110,b)],t.guard>0?'#72f4ff':col,.8);
      }
      // A raised cyan shield makes the short defensive window readable in the arena.
      if(t.guard>0){
        const radius=(t.radius||.10)*1.18;
        const height=baseZ+.065;
        for(let j=0;j<20;j++){
          const a=TAU*j/20, b=TAU*(j+.68)/20;
          tube(graphics,[t.x+radius*Math.cos(a),t.y+radius*Math.sin(a),height],
            [t.x+radius*Math.cos(b),t.y+radius*Math.sin(b),height],.0025,4,'#72f4ff',1);
        }
        for(let j=0;j<4;j++){
          const a=TAU*j/4+t.angle*.2;
          tube(graphics,[t.x+radius*Math.cos(a),t.y+radius*Math.sin(a),height-.025],
            [t.x+radius*Math.cos(a),t.y+radius*Math.sin(a),height+.025],.002,4,'#a8faff',1);
        }
      }
      if(motion.strength>.05)spinWake(graphics,center,t,motion,col);
      const speed=Math.hypot(t.vx||0,t.vy||0);
      const actor=i?'cpu':'player';
      const move=battle?.events.findLast(e=>e.time<=clock&&e.actor===actor&&(e.type==='boost'||e.type==='dodge'||e.type==='sling'||e.type==='engage'));
      const surge=move?clamp(1-(clock-move.time)/.38,0,1):0;
      const deflection=hit?.kick?clamp(Math.abs(hit.kick)*2/t.body.mass,0,1)*clamp(1-age/.46,0,1):0;
      const strength=Math.max(surge,deflection,clamp((speed-.45)/1.15,0,1));
      if(!calm&&strength>.04&&speed>.14&&(!cinema||clock<=battle.time)){
        rushInk(graphics,t,arena,baseZ,speed,clock,strength,surge>0&&move.type==='sling'?'#5dffe5':col);
      }
      // Follow the recorded path, never future positions during slow motion.
      if(battle&&!calm&&speed>.14&&(!cinema||clock<=battle.time)){
        let head=[t.x,t.y,baseZ+.045];
        for(let k=battle.history.length-1;k>=0&&clock-battle.history[k].time<.48;k-=3){
          if(battle.history[k].time>=clock)continue;
          const past=battle.history[k][actor],tail=[past.x,past.y,past.z+.045];
          const side=unit([tail[1]-head[1],head[0]-tail[0],0]);
          const width=(.012+.024*strength)*(1-(clock-battle.history[k].time)/.48);
          const edge=(p,sign)=>[p[0]+side[0]*width*sign,p[1]+side[1]*width*sign,p[2]];
          face(graphics,[edge(head,1),edge(head,-1),edge(tail,-1),edge(tail,1)],col,.82);
          if(strength>.18){
            const strip=(p,f)=>{const v=edge(p,f);v[2]+=.001;return v;};
            face(graphics,[strip(head,-.68),strip(head,-.34),strip(tail,-.34),strip(tail,-.68)],'#f1fcff',1);
            face(graphics,[edge(head,1.2),edge(head,1.55),edge(tail,1.55),edge(tail,1.2)],i?'#ff328c':'#32dfff',1);
          }
          head=tail;
        }
      }
      if(t.guard>0){
        for(let k=0;k<6;k++){
          const a=TAU*k/6+(calm?0:clock*.6),r=.125;
          const shield=(angle,z)=>[t.x+r*Math.cos(angle),t.y+r*Math.sin(angle),baseZ+z];
          face(graphics,[shield(a-.21,.065),shield(a,.042),shield(a+.21,.065),shield(a,.105)],'#4395a9',.48);
        }
      }
      // A warm pulsing ring warns that the CPU is winding up a boost.
      if(t.windup>0 && !cinema){
        const radius=(t.radius||.10)*1.45,height=baseZ+.095;
        const pulse=.45+.55*Math.max(0,Math.sin(clock*20));
        for(let k=0;k<12;k++){
          const a=TAU*k/12+(calm?0:clock*1.4),b=a+.16;
          tube(graphics,[t.x+radius*Math.cos(a),t.y+radius*Math.sin(a),height],
            [t.x+radius*Math.cos(b),t.y+radius*Math.sin(b),height],.0025,4,'#ffb36b',pulse);
        }
      }
      const broken=eliminated && t.lock<=0;
      const settle=eliminated?(cinema?burst:1):0;
      const fall=cinema?clamp((cinema.elapsed-cinema.lead)/(cinema.landing-cinema.lead),0,1):1;
      // Continue falling toward the low side of the rim, even when the last
      // contact left the axis pointing away from the camera.
      let ax=t.leanX||0,ay=t.leanY||0;
      if(eliminated&&!broken&&t.spin<=0&&fall>0&&t.body){
        const inclination=Math.hypot(ax,ay);
        const direction=inclination>.04?Math.atan2(ay,ax):Math.atan2(t.vy,t.vx);
        const tipAngle=mix(inclination,1.18,fall*fall);
        ax=tipAngle*Math.cos(direction);
        ay=tipAngle*Math.sin(direction);
        // Let the rim take the weight as the top falls onto its side.
        const support=Spin.floorSupport({...t,angle:motion.yaw,leanX:ax,leanY:ay},arena);
        center[2]+=Math.max(0,support.height-baseZ);
      }
      topDraws.push([t.build,center,size,motion.yaw,ax,ay,broken?settle:0,motion.strength]);
    });
    if(!calm&&hit&&phase<1)contactStreaks(graphics,hit,phase,force,guarded,up);
    if(aura>0){
      const reduced=calm;
      const t=reduced?.5:elapsed;
      // Project the engraved beast above its own top throughout the invocation.
      const radius=.18*aura, carrier=caster.z+.34;
      const project=([x,y])=>[caster.x+(x-16)*radius/16,caster.y,carrier+(16-y)*radius/16];
      for(let k=1;k<beast.points.length;k++){
        const a=project(beast.points[k-1]), b=project(beast.points[k]);
        // A broad colored trace and a bright core give the projection depth.
        tube(graphics,a,b,.006*aura,5,beast.color,1);
        tube(graphics,[a[0],a[1]-.002,a[2]],[b[0],b[1]-.002,b[2]],.0018*aura,4,'#e8ffff',1);
      }
      // A broken holographic frame follows the beast, without obscuring the fight.
      const frameRadius=.225*aura, rotation=reduced?0:t*.35;
      for(let i=0;i<24;i++){
        if(i%6===5)continue;
        const a=rotation+TAU*i/24,b=rotation+TAU*(i+.72)/24;
        tube(graphics,[caster.x+Math.cos(a)*frameRadius,caster.y,carrier+Math.sin(a)*frameRadius],
          [caster.x+Math.cos(b)*frameRadius,caster.y,carrier+Math.sin(b)*frameRadius],.0018*aura,4,beast.color,1);
      }
      if(!reduced){
        for(let i=0;i<8;i++){
          const a=t*.7+TAU*i/8, r=.20+.025*Math.sin(t*2+i);
          const x=caster.x+Math.cos(a)*r,z=carrier+Math.sin(a)*r;
          tube(graphics,[x,caster.y-.004,z],[x,caster.y-.004,z+.012],.0025*aura,4,'#e8ffff',1);
        }
      }
      floorWave(graphics,arena,caster.x,caster.y,.19+.06*(reduced?0:(t*.65)%1),.008*aura,t*.3,beast.color,24);
      for(let i=0;i<(reduced?8:32);i++){
        const phase=(t*.7+i*.618)%1;
        const angle=i*2.4+t*.8;
        let r=.14+phase*.13, h=.02, length=.035;
        switch(beast.element){
          case 'Água': r=.13+phase*.32; h=.015+.018*Math.sin(phase*Math.PI); break;
          case 'Fogo': r=.16+.04*Math.sin(angle*3); h=.28*phase; length=.085; break;
          case 'Madeira': h=.19*phase; r=.13+.09*Math.sin(phase*Math.PI); break;
          case 'Terra': h=.13*Math.sin(phase*Math.PI); r=.17+phase*.15; break;
          case 'Metal': h=.06+.07*Math.sin(angle); length=.09; break;
        }
        const x=caster.x+Math.cos(angle)*r,y=caster.y+Math.sin(angle)*r;
        const z=Math.max(caster.z,floorHeight(arena,x,y))+.013+h;
        const lift=beast.element==='Fogo'?length:.012;
        tube(graphics,[x,y,z],[x-length*Math.sin(angle),y+length*Math.cos(angle),z+lift],
          (.004+.006*Math.sin(phase*Math.PI))*aura,4,beast.color,1);
      }
    }
    if(launch&&Spin.launchGL)Spin.launchGL(renderer,build,launch.mark,launch.releaseProgress,launch.angle);
    if(graphics.length){
      bind(state,state.dynamic);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(graphics),gl.DYNAMIC_DRAW);
      pose(state,[0,0,0],1);gl.drawArrays(gl.TRIANGLES,0,graphics.length/10);
    }
    for(const args of topDraws)drawTop(state,...args);
    // Short angular exposure. Depth-test against the solid tops so only exposed
    // bevels and teeth leave a blur. Reuse the uploaded geometry at each angle.
    if(battle&&!calm&&(!battle.result||cinema)){
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE);
      gl.frontFace(gl.CW);
      for(const [model,center,size,yaw,ax,ay,split,strength] of topDraws){
        if(split||!(strength>.1))continue;
        const mesh=topMesh(state,model);
        bind(state,mesh.buffer);
        for(let k=3;k>0;k--){
          gl.blendColor(0,0,0,(.32-.052*k)*strength);
          pose(state,center,size,rotation(yaw-k*.18*strength,ax,ay));
          gl.drawArrays(gl.TRIANGLES,0,mesh.count);
        }
      }
      gl.frontFace(gl.CCW);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    const ink=[];
    if(!calm){
      const dash=battle?.events.findLast(e=>e.time<=clock&&(e.type==='sling'||(e.actor==='player'&&e.type==='boost')));
      const rush=dash?clamp(1-(clock-dash.time)/.32,0,1):0;
      const strike=force>.55?.62*force*(1-phase)**2:0;
      const gain=Math.max(strike,rush,.86*Math.sin(Math.PI*clamp(release,0,1)));
      if(gain>.08)edgeRush(ink,focus,right,up,distance/lens,aspect,gain,
        guarded&&strike>rush?'#50faff':strike>rush?'#ff5187':'#52ebff',Math.floor(clock*12));
    }
    if(ink.length){
      bind(state,state.dynamic);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(ink),gl.DYNAMIC_DRAW);
      pose(state,[0,0,0],1);
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES,0,ink.length/10);
      gl.enable(gl.DEPTH_TEST);
    }
  }
  Spin.drawArenaGL=function(canvas,battle,arena,build,rival,hidePlayer=false,launch=null){
    if(!instances.has(canvas)){
      try{
        const state=init(canvas);instances.set(canvas,state);
        if(state){
          canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();instances.set(canvas,null);});
          canvas.addEventListener('webglcontextrestored',()=>instances.delete(canvas),{once:true});
        }
      }catch(error){console.warn('Arena WebGL:',error);instances.set(canvas,null);}
    }
    const state=instances.get(canvas);
    if(!state)return false;
    render(state,canvas,battle,arena,build,rival,hidePlayer,launch);return true;
  };
})();
