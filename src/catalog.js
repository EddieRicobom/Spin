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
    {name:'Escama', shape:7, radius:.90, height:.20, mass:10, lock:2, note:'Sete escamas curtas protegem a trava e deixam o pião leve, com alcance menor.'},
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
Spin.colors = ['#9c68ff','#ff785d','#50ccda','#c5ef49','#f277b6'];
Spin.presets = [
  {name:'Véspera', parts:[0,0,0,1,0,0], color:Spin.colors[0]},
  {name:'Muralha', parts:[2,1,1,0,0,2], color:Spin.colors[1]},
  {name:'Órbita', parts:[1,2,0,2,2,1], color:Spin.colors[2]}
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
  {name:'Caldeira', gates:2, opening:.24, slope:.24, rotation:0, note:'Duas saídas opostas. O piso inclinado traz os piões para o centro.'},
  {name:'Tridente', gates:3, opening:.32, slope:.15, rotation:-.5, note:'Três saídas largas e piso mais plano. Cuidado com o recuo.'}
];
