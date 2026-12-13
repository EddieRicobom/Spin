// The preview uploads the equipped mesh once and changes the orbit and exploded
// offsets on the GPU. World coordinates are z-up as in the battle renderer.
(() => {
  const galleries=new WeakMap();
  const vertex=`
    attribute vec3 position, normal, albedo;
    attribute float slot;
    uniform vec2 orbit, tilt;
    uniform float spread, aspect, distanceToEye;
    varying vec3 vNormal, vColor, vPoint;
    varying float platform;
    void main() {
      platform=step(slot,-0.5);
      vec2 turn=mix(orbit,vec2(1.,0.),platform);
      mat2 rotation=mat2(turn.x,turn.y,-turn.y,turn.x);
      vec3 p=vec3(rotation*position.xy,position.z);
      p.z+=mix((2.5-slot)*spread,-2.5*spread,platform);
      vec3 n=vec3(rotation*normal.xy,normal.z);
      vNormal=vec3(n.x,n.y*tilt.y+n.z*tilt.x,-n.y*tilt.x+n.z*tilt.y);
      vPoint=vec3(p.x,p.y*tilt.y+p.z*tilt.x,-p.y*tilt.x+p.z*tilt.y-distanceToEye);
      vColor=albedo;
      gl_Position=vec4(vPoint.x*2.75/aspect,vPoint.y*2.75,-1.02*vPoint.z-.404,-vPoint.z);
    }`;
  const fragment=`
    precision mediump float;
    varying vec3 vNormal, vColor, vPoint;
    varying float platform;
    ${Spin.printGL}
    void main(){
      vec3 n=normalize(vNormal),view=normalize(-vPoint);
      vec3 key=normalize(vec3(-.55,.8,.7));
      vec3 strip=normalize(vec3(.85,.35,.32));
      float diffuse=max(dot(n,key),0.);
      float spec=pow(max(dot(n,normalize(key+view)),0.),26.);
      float bevel=pow(max(dot(n,normalize(strip+view)),0.),34.);
      float rim=pow(1.-max(0.,dot(n,view)),3.);
      vec3 lit=vColor*(.43+.61*diffuse+.24*max(dot(n,strip),0.))+
               (vec3(.92,.94,1.)*spec*.65+vec3(1.,.29,.73)*bevel*.74+vec3(.12,.48,.65)*rim)*(1.-platform);
      gl_FragColor=vec4(printShade(lit,diffuse,rim),1.);
    }`;

  function shader(gl,type,source) {
    const handle=gl.createShader(type);
    gl.shaderSource(handle,source);gl.compileShader(handle);
    if(gl.getShaderParameter(handle,gl.COMPILE_STATUS))return handle;
    gl.deleteShader(handle);return null;
  }

  function studio(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
    if(!gl)return null;
    const vert=shader(gl,gl.VERTEX_SHADER,vertex),frag=shader(gl,gl.FRAGMENT_SHADER,fragment);
    if(!vert||!frag)return null;
    const program=gl.createProgram();
    gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
    gl.deleteShader(vert);gl.deleteShader(frag);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
    const buffer=gl.createBuffer(),uniforms={};
    gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [name,size,offset] of [['position',3,0],['normal',3,12],['albedo',3,24],['slot',1,36]]){
      const attrib=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(attrib);
      gl.vertexAttribPointer(attrib,size,gl.FLOAT,false,40,offset);
    }
    for(const name of ['orbit','tilt','aspect','spread','distanceToEye'])uniforms[name]=gl.getUniformLocation(program,name);
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    return {gl,uniforms,buffer,mesh:null,count:0};
  }

  function pack(mesh, onlySlot=null) {
    const data=[];
    function push(xyz,normal,rgb,slot){data.push(...xyz,...normal,...rgb,slot);}
    const selected=onlySlot===null?mesh.faces:mesh.faces.filter(face=>face.slot===onlySlot);
    const zValues=selected.flatMap(face=>face.vertices.map(v=>v[2]));
    const center=onlySlot===null?mesh.height*.52:(Math.min(...zValues)+Math.max(...zValues))/2;
    for(const face of selected) {
      const color=parseInt(face.color.slice(1),16);
      const rgb=[(color>>16)&255,(color>>8)&255,color&255].map(value=>value/255);
      for(const index of [0,1,2,0,2,3]){
        const [x,y,z]=face.vertices[index];
        push([x,y,z-center],face.normal,rgb,face.slot);
      }
    }
    // A stepped turntable catches the silhouette and provides a fixed horizon.
    if(onlySlot!==null)return new Float32Array(data);
    const floor=-mesh.height*.52-.03;
    const rings=[[0,floor,[.16,.17,.24]],[1.05,floor,[.16,.17,.24]],
      [1.067,floor,[.26,.88,1.]],[1.13,floor,[.22,.24,.34]],[1.16,floor-.035,[.93,.23,.58]],
      [1.16,floor-.10,[.10,.12,.17]]];
    for(let layer=1;layer<rings.length;layer++)for(let i=0;i<72;i++){
      const a=i*Math.PI/36,b=(i+1)*Math.PI/36;
      const [r0,z0]=rings[layer-1],[r1,z1,rgb]=rings[layer];
      for(const [r,z,t] of [[r0,z0,a],[r1,z1,a],[r1,z1,b],[r0,z0,a],[r1,z1,b],[r0,z0,b]]){
        push([r*Math.cos(t),r*Math.sin(t),z],z0===z1?[0,0,1]:[Math.cos(t),Math.sin(t),.15],rgb,-1);
      }
    }
    return new Float32Array(data);
  }

  Spin.previewGL=function(canvas,build,rotation,explosion=0,pitch=.65,onlySlot=null){
    if(!galleries.has(canvas)){
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();galleries.set(canvas,null);});
      canvas.addEventListener('webglcontextrestored',()=>galleries.set(canvas,studio(canvas)));
      galleries.set(canvas,studio(canvas));
    }
    const state=galleries.get(canvas);
    if(!state)return false;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(width<=0||height<=0)return true;
    const dpr=Math.min(1.75,devicePixelRatio||1);
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
    const {gl,uniforms}=state;
    const mesh=Spin.mesh(build);
    if(state.mesh!==mesh||state.onlySlot!==onlySlot){
      const vertices=pack(mesh,onlySlot);
      gl.bindBuffer(gl.ARRAY_BUFFER,state.buffer);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      state.mesh=mesh;state.onlySlot=onlySlot;state.count=vertices.length/10;
    }
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uniforms.aspect,w/h);
    gl.uniform1f(uniforms.distanceToEye,(onlySlot===null?3.82+explosion*5.2:2.8)*Math.max(1,h/w));
    gl.uniform1f(uniforms.spread,explosion);
    gl.uniform2f(uniforms.orbit,Math.cos(rotation),Math.sin(rotation));
    gl.uniform2f(uniforms.tilt,Math.cos(pitch),Math.sin(pitch));
    gl.drawArrays(gl.TRIANGLES,0,state.count);
    return true;
  };
  Spin.releasePreview=canvas=>{
    const state=galleries.get(canvas);
    if(state)state.gl.getExtension('WEBGL_lose_context')?.loseContext();
    galleries.delete(canvas);
  };
})();
