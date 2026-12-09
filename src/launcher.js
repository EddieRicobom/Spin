// Launcher and pull cord are external to the six pieces of the top.
Spin.launchers=[
  {name:'Vetorial', power:1, spread:9, shape:6, note:'Corpo equilibrado. Boa força com desvio moderado.'},
  {name:'Torque', power:1.18, spread:21, shape:8, note:'Transmissão forte. Solte no alvo para evitar desvio.'},
  {name:'Mira', power:.90, spread:3, shape:4, note:'Guia de precisão mantém a direção mesmo fora do alvo.'},
  {name:'Engrenado', power:1.09, spread:13, shape:10, note:'Dez dentes aumentam a potência com desvio intermediário.'}
];
Spin.cords=[
  {name:'Trançada', duration:1.50, window:.13, force:1, color:'#d8f577', note:'Puxada média com janela confortável.'},
  {name:'Chicote', duration:1.05, window:.085, force:1.13, color:'#ff987d', note:'Puxada rápida e potente, com janela estreita.'},
  {name:'Longa', duration:2.20, window:.18, force:.96, color:'#75d7df', note:'Percurso longo dá mais tempo para acertar a soltura.'},
  {name:'Serrilha', duration:1.75, window:.10, force:1.08, color:'#ebacf5', note:'Puxada cadenciada com janela estreita e força acima da média.'}
];
Spin.launchers.forEach(item=>{item.id='launcher-'+Spin.slug(item.name);});
Spin.cords.forEach(item=>{item.id='cord-'+Spin.slug(item.name);});
Spin.rig = (build)=>({launcher:Spin.launchers[build.launcher],cord:Spin.cords[build.cord]});
Spin.pull = function(build,elapsed,angle){
  const {launcher,cord}=Spin.rig(build);
  const phase=(Math.max(0,elapsed)/cord.duration)%2;
  const mark=phase<=1?phase:2-phase;
  const delta=mark-.77, miss=Math.max(0,Math.abs(delta)-cord.window);
  const accuracy=Math.max(0,1-miss*1.8);
  return {mark,perfect:miss===0, power:(.32+.68*accuracy)*launcher.power*cord.force,
    angle:angle+Math.sign(delta)*launcher.spread*(1-accuracy)};
};
Spin.presets.forEach((b,i)=>{b.launcher=i;b.cord=i;});
Spin.copy = b => ({name:b.name,profile:b.profile,parts:[...b.parts],beast:Spin.beastOf(b).key,color:b.color,launcher:b.launcher,cord:b.cord});
Spin.exportBuild = b => ({
  name:String(b?.name||'Spin'),
  parts:Spin.slots.map((slot,i)=>slot.options[b?.parts?.[i]]?.id||slot.options[0].id),
  launcher:Spin.launchers[b?.launcher]?.id||Spin.launchers[0].id,
  cord:Spin.cords[b?.cord]?.id||Spin.cords[0].id,
  beast:Spin.beastOf(b).key,
  color:Spin.colors.includes(b?.color)?b.color:Spin.colors[0]
});
Spin.importBuild = data => {
  if(!data||!Array.isArray(data.parts)||data.parts.length!==Spin.slots.length)return null;
  const parts=[];
  for(let i=0;i<Spin.slots.length;i++){
    const index=Spin.indexOfId(Spin.slots[i].options,data.parts[i]);
    if(index<0)return null;
    parts.push(index);
  }
  const launcher=Spin.indexOfId(Spin.launchers,data.launcher),cord=Spin.indexOfId(Spin.cords,data.cord);
  const beast=Spin.beastByKey(data.beast);
  if(launcher<0||cord<0||!beast||!Spin.colors.includes(data.color))return null;
  return {name:String(data.name||'Spin').slice(0,24),parts,beast:beast.key,color:data.color,launcher,cord};
};
Spin.buildFromLegacy = (data,fallback) => {
  const out=Spin.copy(fallback);
  if(!data)return out;
  if(Array.isArray(data.parts))data.parts.forEach((value,i)=>{
    const slot=Spin.slots[i];if(!slot)return;
    const index=typeof value==='string'?Spin.indexOfId(slot.options,value):value;
    if(Number.isInteger(index)&&index>=0&&index<slot.options.length)out.parts[i]=index;
  });
  if(typeof data.beast==='string'){
    const beast=Spin.beastByKey(data.beast);if(beast)out.beast=beast.key;
  }else if(Number.isInteger(data.beast)&&Spin.beasts[data.beast])out.beast=Spin.beasts[data.beast].key;
  if(Spin.colors.includes(data.color))out.color=data.color;
  const launcher=typeof data.launcher==='string'?Spin.indexOfId(Spin.launchers,data.launcher):data.launcher;
  const cord=typeof data.cord==='string'?Spin.indexOfId(Spin.cords,data.cord):data.cord;
  if(Number.isInteger(launcher)&&launcher>=0&&launcher<Spin.launchers.length)out.launcher=launcher;
  if(Number.isInteger(cord)&&cord>=0&&cord<Spin.cords.length)out.cord=cord;
  if(typeof data.name==='string'&&data.name.trim())out.name=data.name.trim().slice(0,24);
  return out;
};
