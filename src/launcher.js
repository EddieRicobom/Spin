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
Spin.rigGraphic=function(build){
  const {launcher,cord}=Spin.rig(build), n=launcher.shape, reach=62+build.cord*17;
  const cog=Array.from({length:n*4},(_,i)=>{
    const a=i*Math.PI*2/(n*4),r=i%4===0||i%4===3?23:28;
    return (52+r*Math.cos(a)).toFixed(1)+','+(34+r*Math.sin(a)).toFixed(1);
  }).join(' ');
  return '<svg viewBox="0 0 215 76" role="img" aria-label="Lançador '+launcher.name+' e corda '+cord.name+'"><path d="M30 38 L58 27 L48 69 L30 69 Z" fill="#6d7489" stroke="#a6afc6"/><path d="M64 35 Q100 18 '+(74+reach)+' 36" fill="none" stroke="'+cord.color+'" stroke-width="4" stroke-dasharray="5 1"/><rect x="'+(73+reach)+'" y="26" rx="4" width="17" height="24" fill="none" stroke="'+cord.color+'" stroke-width="4"/><polygon points="'+cog+'" fill="'+build.color+'" stroke="#cdcbe0" stroke-width="2"/><circle cx="52" cy="34" r="15" fill="#282b3a"/><circle cx="52" cy="34" r="7" fill="#c0c7d7"/></svg>';
};
Spin.presets.forEach((b,i)=>{b.launcher=i;b.cord=i;});
Spin.copy = b => ({name:b.name,parts:[...b.parts],color:b.color,launcher:b.launcher,cord:b.cord});
