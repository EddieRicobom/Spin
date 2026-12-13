const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const catalog=fs.readFileSync('src/catalog.js','utf8'), launcher=fs.readFileSync('src/launcher.js','utf8');
const source=fs.readFileSync('src/app.js','utf8').split("  let page='',slot=")[0]+';globalThis.testApi={persist,saveData,backupPanel,recordResult,setCircuit:value=>{circuit=value}};})();';
function run(initial={}, opts={}){
 const data={...initial}, listeners={}, status={}, original={}, downloads=[];
 const panel={setAttribute(){},querySelector(s){return s==='[role=status]'?status:original},addEventListener(n,f){listeners[n]=f}};
 const sandbox={console, Blob, setTimeout:()=>{}, URL:{createObjectURL:b=>(downloads.push(b),'blob:test'),revokeObjectURL(){}}, location:{reload(){sandbox.reloaded=true}}, localStorage:{getItem:k=>{if(opts.readFail)throw Error();return data[k]??null},setItem:(k,v)=>{if(opts.writeFail)throw Error();data[k]=v}},document:{querySelector:s=>s==='#app'?{before(){},after(){}}:null,createElement:s=>s==='section'?panel:{click(){}}}};
 sandbox.window=sandbox; vm.createContext(sandbox);vm.runInContext(catalog,sandbox);vm.runInContext(launcher,sandbox);sandbox.Spin.audio={setMuted(){}};vm.runInContext(source,sandbox);sandbox.testApi.persist();return {data,listeners,status,original,downloads,sandbox};
}
(async()=>{
 const broken=run({'spin.garage.v2':'{broken'});assert.equal(broken.data['spin.garage.v2'],'{broken');assert.match(broken.status.textContent,/inválido/);assert.equal(broken.original.hidden,false);
 broken.listeners.click({target:{dataset:{backup:'original'}}});assert.equal(await broken.downloads[0].text(),'{broken');
 const unavailable=run({}, {writeFail:true});assert.match(unavailable.status.textContent,/indisponível/);unavailable.listeners.click({target:{dataset:{backup:'export'}}});const exported=await unavailable.downloads[0].text();assert.equal(JSON.parse(exported).version,2);
 const unreadable=run({}, {readFail:true});assert.match(unreadable.status.textContent,/indisponível/);assert.equal(Object.keys(unreadable.data).length,0);
 const dest=run({'spin.garage.v2':'{broken'});await dest.listeners.change({target:{dataset:{backup:'import'},files:[{text:async()=>exported}],value:'x'}});assert.equal(dest.data['spin.garage.v2'],exported);assert.equal(dest.sandbox.reloaded,true);
 const bad=run({'spin.garage.v2':'{broken'});await bad.listeners.change({target:{dataset:{backup:'import'},files:[{text:async()=>'{"version":2}'}],value:'x'}});assert.equal(bad.data['spin.garage.v2'],'{broken');assert.match(bad.status.textContent,/Não foi possível importar/);
 const progress=run();progress.sandbox.testApi.setCircuit({active:true,stage:2});progress.sandbox.testApi.persist();const resumed=run(progress.data);assert.equal(resumed.sandbox.testApi.saveData().circuit.stage,2);assert.equal(resumed.sandbox.testApi.saveData().circuit.active,true);
 const circuitRun=run();circuitRun.sandbox.testApi.setCircuit({active:true,stage:0});const result={result:{winner:'player'}};circuitRun.sandbox.testApi.recordResult(result);const first=JSON.parse(circuitRun.data['spin.garage.v2']);assert.equal(first.circuit.stage,1);assert.equal(first.wins,1);assert.equal(first.total,1);assert.ok(first.prizes.length>0);circuitRun.sandbox.testApi.recordResult(result);assert.deepEqual(JSON.parse(circuitRun.data['spin.garage.v2']),first);const resumedCircuit=run(circuitRun.data);assert.equal(resumedCircuit.sandbox.testApi.saveData().circuit.stage,1);assert.equal(resumedCircuit.sandbox.testApi.saveData().wins,1);assert.deepEqual(Array.from(resumedCircuit.sandbox.Spin.presets,p=>p.profile),['equilibrado','defensivo','agressivo']);
 console.log('save corruption, unavailable storage, export and import passed');
})().catch(e=>{console.error(e);process.exitCode=1});
