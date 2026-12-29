// Each part specifies its own profile. Heights and radii are model units.
window.Spin = window.Spin || {};
Spin.slots = [
  { id:'core', name:'Núcleo', options:[
    {name:'Aster', shape:6, radius:.31, height:.11, mass:4, grip:1, note:'Seis faces e massa equilibrada.'},
    {name:'Íon', shape:3, radius:.34, height:.12, mass:3, speed:2, note:'Triangular e leve. Responde rápido ao impulso.'},
    {name:'Cofre', shape:8, radius:.33, height:.15, mass:6, lock:2, note:'Oito travas reforçam o conjunto.'},
    {name:'Quasar', shape:5, radius:.36, height:.12, mass:5, strike:1, note:'O núcleo pentagonal reforça o golpe, com mais peso que o Aster.'},
    {name:'Halo', shape:12, radius:.38, height:.08, mass:3, lock:1, note:'Coroa larga e leve reforça a trava sem carregar o centro.'}]},
  { id:'ring', name:'Anel de contato', options:[
    {name:'Garra', shape:3, radius:1, height:.22, mass:13, strike:4, note:'Três garras projetadas transferem impacto.'},
    {name:'Bastião', shape:8, radius:.98, height:.24, mass:16, lock:3, note:'Oito ombros largos absorvem golpes.'},
    {name:'Foice', shape:5, radius:1.06, height:.18, mass:11, strike:2, speed:2, note:'Cinco pás longas alcançam o rival mais cedo.'},
    {name:'Martelo', shape:2, radius:1.08, height:.25, mass:17, strike:5, note:'Dois ressaltos pesados têm alcance e impacto altos. A massa atrasa a arrancada.'},
    {name:'Escama', shape:7, radius:.90, height:.20, mass:10, lock:2, note:'Sete escamas curtas protegem a trava e deixam o Spin leve, com alcance menor.'},
    {name:'Liso', shape:32, smooth:true, radius:1, height:.22, mass:13, strike:4, note:'Aro contínuo com a mesma massa e alcance da Garra. A borda arredondada desliza no contato.'}]},
  { id:'disc', name:'Disco de peso', options:[
    {name:'Órbita', shape:12, radius:.88, height:.13, mass:12, note:'Peso na borda prolonga o giro.'},
    {name:'Lastro', shape:8, radius:.76, height:.19, mass:16, lock:1, note:'Metal espesso resiste ao recuo.'},
    {name:'Pluma', shape:6, radius:.70, height:.10, mass:7, speed:3, note:'Pouco peso facilita mudanças de direção.'},
    {name:'Volante', shape:16, radius:.96, height:.12, mass:14, note:'Um aro largo leva o peso à periferia e prolonga o giro ao custo de agilidade.'},
    {name:'Trevo', shape:3, radius:.72, height:.14, mass:9, speed:1, lock:1, note:'Três contrapesos compactos apoiam o encaixe e agilizam o impulso.'}]},
  { id:'lock', name:'Mecanismo', options:[
    {name:'Trinco', shape:6, radius:.64, height:.14, mass:5, lock:4, note:'A trava rígida suporta impactos sucessivos.'},
    {name:'Mola', shape:4, radius:.58, height:.18, mass:4, spring:1, note:'Devolve mais velocidade após a colisão.'},
    {name:'Amortecedor', shape:8, radius:.66, height:.16, mass:6, damp:1, note:'O amortecedor reduz a perda de giro nos impactos.'},
    {name:'Catraca', shape:9, radius:.59, height:.13, mass:4, strike:1, lock:1, note:'Um encaixe dentado leve combina ataque e retenção moderada.'},
    {name:'Fole', shape:5, radius:.55, height:.21, mass:7, spring:1.5, note:'O fole pesado rebate com mais força. Perto de uma saída, o recuo também cobra seu preço.'}]},
  { id:'axle', name:'Eixo', options:[
    {name:'Rente', shape:6, radius:.33, height:.16, mass:4, note:'Centro baixo protege o encaixe.'},
    {name:'Torre', shape:8, radius:.28, height:.34, mass:5, strike:2, note:'Maior altura favorece golpes e expõe a trava.'},
    {name:'Sprint', shape:4, radius:.31, height:.22, mass:3, speed:2, note:'Eixo leve favorece arrancadas.'},
    {name:'Bigorna', shape:5, radius:.39, height:.12, mass:7, lock:1, note:'O eixo curto e pesado abaixa o centro e firma a trava, mas pesa na aceleração.'},
    {name:'Lança', shape:3, radius:.23, height:.38, mass:3, strike:1, speed:1, note:'Um eixo alto e estreito dá alcance vertical ao golpe e deixa o encaixe exposto.'}]},
  { id:'tip', name:'Ponta', options:[
    {name:'Plana', shape:10, radius:.25, height:.16, mass:3, grip:4, note:'Base larga acelera no piso e consome mais giro.'},
    {name:'Agulha', shape:12, radius:.065, height:.24, mass:2, grip:1, note:'Contato mínimo economiza giro no centro.'},
    {name:'Esfera', shape:12, radius:.16, height:.20, mass:3, grip:2, lock:1, note:'Contato arredondado equilibra tração e duração.'},
    {name:'Patim', shape:6, radius:.21, height:.14, mass:3, grip:3, speed:1, note:'Seis faces e tração média-alta mantêm órbitas rápidas com gasto de giro moderado.'},
    {name:'Pivô', shape:8, radius:.10, height:.22, mass:4, grip:1.4, lock:2, note:'A ponta estreita conserva giro e reforça a trava. O peso extra reduz a arrancada.'}]}
];

const newNames=[
 ['Nexo','Prisma','Vórtice','Titã','Fagulha','Coroa','Ónix','Pulso','Íris','Baluarte'],
 ['Falcão','Vendaval','Impacto','Serra','Escudo','Raio','Cometa','Maré','Turbina','Colosso'],
 ['Aro','Âncora','Meteoro','Radial','Satélite','Gravidade','Dínamo','Eclipse','Roda','Núcleo de Ferro'],
 ['Engate','Mola Dupla','Trava X','Colchão','Ressalto','Gatilho','Firmeza','Pistão','Absorvedor','Ferrolho'],
 ['Baixo','Pináculo','Flecha','Coluna','Pilar','Veloz','Peso','Haste','Dardo','Forte'],
 ['Ponta Fina','Turbo','Disco','Rolante','Ferro','Sola','Orbe','Espinho','Patinador','Estável']
];
Spin.slots.forEach((slot,category)=>{
  newNames[category].forEach((name,i)=>{
    const base=slot.options[i%slot.options.length];
    const variation=(i%5)-2;
    const part={...base,name,shape:category===1?2+(i%9):3+(i%12),
      radius:+(base.radius*(1+variation*.035)).toFixed(3),
      height:+(base.height*(1+((i*3)%5-2)*.045)).toFixed(3),
      mass:Math.max(1,base.mass+((i*7)%5)-2)};
    if(category===0||category===4){part.lock=(i%4);part.speed=(i+1)%3;part.strike=i%3;}
    if(category===1){part.strike=1+i%5;part.lock=i%3;part.smooth=false;}
    if(category===2){part.speed=i%3;part.lock=(i+1)%3;}
    if(category===3){part.spring=i%3===0?1:0;part.damp=i%3===1?1:0;part.lock=i%4;}
    if(category===5){part.grip=1+(i%7)*.5;part.speed=i%3;part.lock=(i+1)%3;}
    part.note='Massa '+part.mass+' g · perfil '+part.shape+' faces · '+(part.speed?'mobilidade '+part.speed+' · ':'')+(part.lock?'trava '+part.lock+' · ':'')+(part.strike?'ataque '+part.strike+' · ':'')+(part.grip?'tração '+part.grip:'');
    slot.options.push(part);
  });
});
Spin.colors = ['#9c68ff','#ff785d','#50ccda','#c5ef49','#f277b6'];
Spin.presets = [
  {name:'Véspera', profile:'equilibrado', parts:[0,0,0,1,0,0], color:Spin.colors[0]},
  {name:'Muralha', profile:'defensivo', parts:[2,1,1,0,0,2], color:Spin.colors[1]},
  {name:'Órbita', profile:'agressivo', parts:[1,2,0,2,2,1], color:Spin.colors[2]}
];
Spin.stats = function(build) {
  const parts = Spin.slots.map((s,i)=>s.options[build.parts[i]]);
  const sum = k => parts.reduce((v,p)=>v+(p[k]||0),0);
  const mass=sum('mass'), inertia=parts.reduce((v,p)=>v+p.mass*p.radius*p.radius,0);
  return {mass, inertia, attack:36+sum('strike')*8+mass*.35,
    defense:mass*.85+sum('lock')*3, speed:28+sum('speed')*4+parts[5].grip*8+(54-mass)*.65,
    stamina:42+inertia*1.3-parts[5].grip*6, stability:52+(0.25-parts[4].height)*80+sum('lock')*3,
    grip:parts[5].grip, spring:sum('spring'), damp:sum('damp'), radius:parts[1].radius};
};
Spin.arenas = [
  {name:'Caldeira', gates:2, opening:.24, slope:.24, rotation:0, note:'Duas saídas opostas. O piso inclinado traz os Spins para o centro.'},
  {name:'Tridente', gates:3, opening:.32, slope:.15, rotation:-.5, note:'Três saídas largas e piso mais plano. Cuidado com o recuo.'},
  {name:'Turbina', gates:2, opening:.20, slope:.18, rotation:Math.PI/2,
    track:{radius:.79,halfArc:1.02,bend:.18,turn:1.72},
    note:'Raspe a ponta no trilho turquesa para trocar giro por velocidade. A curva dispara o Spin pelo centro. Experimente a ponta Plana a 35°.'}
];
// Angular line engravings in a shared 32-unit die.
Spin.beasts=[
 ['Rato','Água','Maré furtiva','2,20 7,12 7,5 13,7 15,12 24,15 30,22 21,24 12,21 6,25 2,20'],
 ['Boi','Terra','Muralha de barro','2,3 6,12 13,10 19,10 26,12 30,3 29,16 23,19 21,27 16,30 11,27 9,19 3,16 2,3'],
 ['Tigre','Madeira','Garra de espinhos','3,6 10,8 16,6 22,8 29,6 26,20 20,26 16,29 9,25 5,20 3,6 11,14 7,16 13,20'],
 ['Coelho','Madeira','Salto do bosque','8,18 4,3 8,2 15,15 20,2 24,3 20,18 25,23 19,29 11,28 6,23 8,18'],
 ['Dragão','Terra','Crista sísmica','2,26 9,16 6,12 13,12 10,4 17,9 22,2 21,12 30,16 26,22 18,19 12,23 7,29 2,26'],
 ['Serpente','Fogo','Espiral de brasa','2,27 14,28 21,23 19,18 9,16 6,10 12,4 23,4 29,9 23,13 16,9 13,11 24,16 27,23 19,30'],
 ['Cavalo','Fogo','Galope solar','5,29 10,20 5,19 11,12 8,12 18,4 19,9 25,3 24,12 30,21 26,25 18,20 16,28 5,29'],
 ['Cabra','Terra','Chifre de basalto','14,14 9,4 4,5 2,13 6,17 5,10 9,11 12,21 16,29 20,21 23,11 27,10 26,17 30,13 28,5 23,4 18,14'],
 ['Macaco','Metal','Salto de prata','3,13 8,14 10,8 16,4 23,8 25,14 30,13 29,20 24,21 21,27 12,27 8,21 3,20 3,13 11,17 16,14 21,17'],
 ['Galo','Metal','Espora de aço','5,28 11,20 7,15 5,8 12,12 11,4 17,9 20,2 22,11 28,10 25,16 31,18 24,20 20,28 15,23 5,28'],
 ['Cão','Terra','Sentinela de pedra','3,4 13,11 20,10 29,4 26,18 21,23 18,29 13,27 9,21 5,18 3,4'],
 ['Porco','Água','Onda de retorno','2,12 5,4 13,10 22,10 29,4 30,14 26,22 22,27 10,27 5,23 2,12 10,17 12,22 21,22 23,17 10,17']
].map(([name,element,skill,path],i)=>({name,element,skill,path,points:path.split(' ').map(p=>p.split(',').map(Number)),color:({'Água':'#68ddff','Terra':'#ffc675','Madeira':'#8cf299','Metal':'#d6caff','Fogo':'#ff7957'})[element],id:i}));
Spin.beastOf=b=>{
  if(b&&typeof b.beast==='string')return Spin.beastByKey(b.beast)||Spin.beasts[0];
  if(b&&Number.isInteger(b.beast))return Spin.beasts[b.beast]||Spin.beasts[0];
  return Spin.beasts[0];
};
Spin.sigil=f=>'<svg viewBox="0 0 32 32" aria-hidden="true"><polyline points="'+f.path+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="bevel"/></svg>';

Spin.awakeningGoals={
  combo:'3 impactos em 5 s',block:'2 impactos defendidos',
  comeback:'35% de giro ou 35 de trava',speed:'Atinja velocidade 3,2'
};
Spin.beasts.forEach((f,i)=>{
  f.goal=['comeback','block','combo','speed','combo','comeback','speed','block','speed','combo','block','comeback'][i];
});
Spin.beastEffects=['Recupera 9 de giro e libera a esquiva.','Ativa a guarda por 3 segundos.','Avança e libera outro impulso.','Salta e libera a esquiva.','Ergue e desequilibra o rival.','Drena até 8 de giro do rival.','Dispara em direção ao adversário.','Repara até 25 de trava e avança.','Salta de lado para mudar a trajetória.','Remove até 18 da trava rival.','Repara até 15 de trava e protege por 1,7 s.','Recupera 7 de giro e acelera rumo ao centro.'];

// Stable identifiers keep saves and online builds valid when the catalog grows.
const slug=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
Spin.slug=slug;
Spin.slots.forEach(slot=>{
  const used=new Set();
  slot.options.forEach(part=>{
    let id=slot.id+'-'+slug(part.name);
    if(used.has(id)){let n=2;while(used.has(id+'-'+n))n++;id+='-'+n;}
    used.add(id);part.id=id;
  });
});
Spin.beasts.forEach(beast=>{beast.key='beast-'+slug(beast.name);});
Spin.presets.forEach((preset,i)=>{preset.beast=Spin.beasts[[2,4,5][i]].key;});
Spin.protocol=3;
Spin.saveVersion=2;
Spin.byId=(list,id)=>list.find(item=>item.id===id)||null;
Spin.indexOfId=(list,id)=>list.findIndex(item=>item.id===id);
Spin.beastByKey=key=>Spin.beasts.find(beast=>beast.key===key)||null;
