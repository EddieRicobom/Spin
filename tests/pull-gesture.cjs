const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/app.js','utf8');
const snippet=source.slice(source.indexOf('  let pullGesture=null;'),source.indexOf("  app.addEventListener('pointermove'"));
function setup(finished=false){
 let timer,now=100, launches=0, redraws=0; const handlers={},win={},button={textContent:'',focus(){}};
 const ctx={app:{addEventListener:(e,f)=>handlers[e]=f,querySelector:()=>button},window:{addEventListener:(e,f)=>win[e]=f},setTimeout:f=>(timer=f,1),clearTimeout:()=>{timer=null},performance:{now:()=>now},page:'arena',pullStart:null,battle:null,release:null,arenaReady:true,prizes:[],circuit:{active:finished,stage:3},Spin:{audio:{unlock(){},play(){}}},arenaPage(){redraws++},launch(){launches++;ctx.pullStart=null},drag:null};
 vm.createContext(ctx);vm.runInContext(snippet,ctx);
 const down=()=>handlers.pointerdown({target:{closest:()=>true},isPrimary:true,button:0,pointerId:1});
 return {ctx,down,fire:()=>timer&&timer(),up:()=>win.pointerup({pointerId:1,preventDefault(){}}),cancel:()=>win.pointercancel({pointerId:1}),get launches(){return launches},get redraws(){return redraws}};
}
let s=setup();s.down();s.fire();assert.equal(s.ctx.pullStart,100);s.up();assert.equal(s.launches,1);
s=setup();s.down();s.fire();s.cancel();assert.equal(s.ctx.pullStart,null);assert.equal(s.launches,0);assert.equal(s.redraws,1);
s=setup();s.down();s.up();assert.equal(s.launches,0);assert.equal(s.ctx.pullStart,null);
s=setup(true);s.down();s.fire();s.up();assert.equal(s.ctx.pullStart,null);assert.equal(s.launches,0);
console.log('hold release, cancellation, short click handoff, completed circuit passed');
