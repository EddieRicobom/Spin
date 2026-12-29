(() => {
  const $=s=>document.querySelector(s), app=$('#app'), key='spin.garage.v2', legacyKey='spin.garage.v1';
  const validIndex=(n,list)=>Number.isInteger(n)&&n>=0&&n<list.length;
  let storageProblem='', protectedRaw=null;
  const readJSON=k=>{
    let raw;
    try{raw=localStorage.getItem(k);}catch{storageProblem='Armazenamento indisponível. Seu progresso não está sendo salvo.';return null;}
    if(raw===null)return null;
    try{const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid');return value;}catch{storageProblem='Save inválido preservado. Exporte o arquivo original ou importe um backup.';protectedRaw=raw;return null;}
  };
  const slotIndex=id=>Spin.slots.findIndex(slot=>slot.id===id);
  function normalizeBuilds(value){
    if(!Array.isArray(value))return null;
    return Spin.presets.map((preset,i)=>Spin.exportBuild(Spin.buildFromLegacy(value[i],preset)));
  }
  function normalizeUnlocked(value,legacy){
    if(!value)return null;
    const result={};
    Spin.slots.forEach((slot,i)=>{
      const list=Array.isArray(value)?value[i]:value[slot.id];
      if(!Array.isArray(list))return;
      const ids=legacy?list.map(index=>validIndex(index,slot.options)?slot.options[index].id:null):list;
      result[slot.id]=[...new Set(ids.filter(id=>Spin.indexOfId(slot.options,id)>=0))];
    });
    return Object.keys(result).length?result:null;
  }
  function normalizePrizes(value,legacy){
    if(!Array.isArray(value))return null;
    return value.map(prize=>{
      if(!prize)return null;
      if(legacy){
        if(!validIndex(prize.slot,Spin.slots)||!validIndex(prize.index,Spin.slots[prize.slot].options))return null;
        return {slot:Spin.slots[prize.slot].id,id:Spin.slots[prize.slot].options[prize.index].id};
      }
      return typeof prize.slot==='string'&&typeof prize.id==='string'?{slot:prize.slot,id:prize.id}:null;
    }).filter(Boolean);
  }
  function loadSave(){
    const stored=readJSON(key);
    if(storageProblem)return {};
    if(stored&&stored.version===Spin.saveVersion&&Array.isArray(stored.builds)){
      return {version:Spin.saveVersion,active:stored.active,wins:stored.wins,total:stored.total,muted:stored.muted,
        builds:normalizeBuilds(stored.builds),unlocked:normalizeUnlocked(stored.unlocked,false),
        prizes:normalizePrizes(stored.prizes,false),circuit:stored.circuit};
    }
    if(stored!==null){storageProblem='Save incompatível preservado. Exporte o arquivo original ou importe um backup.';try{protectedRaw=localStorage.getItem(key);}catch{}return {};}
    const legacy=readJSON(legacyKey);
    if(storageProblem)return {};
    if(legacy){
      return {version:Spin.saveVersion,active:legacy.active,wins:legacy.wins,total:legacy.total,muted:legacy.muted,
        builds:normalizeBuilds(legacy.builds),unlocked:normalizeUnlocked(legacy.unlocked,true),
        prizes:normalizePrizes(legacy.prizes,true)};
    }
    return {};
  }
  const save=loadSave();
  const builds=Spin.presets.map((p,i)=>{
    const stored=Array.isArray(save.builds)?save.builds[i]:null;
    return (stored&&Spin.importBuild(stored))||Spin.copy(p);
  });
  const shuffled=items=>{
    const result=[...items];
    for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
    return result;
  };
  const unlocked=Spin.slots.map((entry,i)=>{
    const saved=save.unlocked?.[entry.id];
    if(Array.isArray(saved)){
      const values=[...new Set(saved.map(id=>Spin.indexOfId(entry.options,id)).filter(index=>index>=0))];
      for(const build of builds)if(!values.includes(build.parts[i]))values.push(build.parts[i]);
      return values;
    }
    // Existing equipped parts remain usable; fill the initial collection to three.
    const equipped=save.builds?Array.from(new Set(builds.map(b=>b.parts[i]))):[];
    const pool=shuffled(entry.options.map((_,index)=>index).filter(index=>!equipped.includes(index)));
    const initial=equipped.concat(pool.slice(0,Math.max(0,3-equipped.length)));
    if(!save.builds)for(const build of builds)build.parts[i]=initial[Math.floor(Math.random()*initial.length)];
    return initial;
  });
  const toPrize=prize=>{
    if(!prize||typeof prize.slot!=='string'||typeof prize.id!=='string')return null;
    const category=slotIndex(prize.slot);
    if(category<0)return null;
    const index=Spin.indexOfId(Spin.slots[category].options,prize.id);
    return index<0?null:{slot:category,index};
  };
  const validPrize=p=>p&&validIndex(p.slot,Spin.slots)&&validIndex(p.index,Spin.slots[p.slot].options)&&!unlocked[p.slot].includes(p.index);
  let prizes=Array.isArray(save.prizes)?save.prizes.map(toPrize).filter(validPrize).slice(0,3):[];
  function makePrizes(){
    const remaining=Spin.slots.flatMap((slot,category)=>slot.options.map((_,index)=>({slot:category,index})).filter(p=>!unlocked[category].includes(p.index)));
    prizes=shuffled(remaining).slice(0,3);
  }
  function prizeMarkup(){
    if(!prizes.length)return '';
    return '<section class="prize-panel"><h2>Escolha sua recompensa</h2><p>Uma vitória, uma peça nova para sua coleção.</p><div class="prize-list">'+prizes.map((p,i)=>{
      const part=Spin.slots[p.slot].options[p.index];
      return '<button class="prize-card" data-prize="'+i+'"><canvas data-prize-preview="'+i+'" aria-hidden="true"></canvas><span><small>'+Spin.slots[p.slot].name+'</small><strong>'+part.name+'</strong><small>'+part.note+'</small></span></button>';
    }).join('')+'</div></section>';
  }
  let active=validIndex(save.active,builds)?save.active:0;
  let wins=Number.isSafeInteger(save.wins)&&save.wins>=0?save.wins:0;
  let total=Number.isSafeInteger(save.total)&&save.total>=wins?save.total:wins;
  const build=()=>builds[active];
  let muted=save.muted===true, release=null;
  let circuit=save.circuit&&typeof save.circuit.active==='boolean'&&Number.isInteger(save.circuit.stage)&&save.circuit.stage>=0&&save.circuit.stage<=3?{active:save.circuit.active,stage:save.circuit.stage}:{active:false,stage:0};
  Spin.audio.setMuted(muted);
  function saveData(){return {
    version:Spin.saveVersion,builds:builds.map(Spin.exportBuild),active,wins,total,muted,circuit,
    unlocked:Object.fromEntries(Spin.slots.map((slot,i)=>[slot.id,unlocked[i].map(index=>slot.options[index]?.id).filter(Boolean)])),
    prizes:prizes.map(p=>{const part=Spin.slots[p.slot]?.options[p.index];return part?{slot:Spin.slots[p.slot].id,id:part.id}:null;}).filter(Boolean)
  };}
  const backupPanel=document.createElement('section');
  backupPanel.className='panel backup';backupPanel.setAttribute('aria-label','Backup do progresso');
  backupPanel.innerHTML='<p role="status"></p><button type="button" data-backup="export">Exportar progresso</button> <button type="button" data-backup="original" hidden>Exportar save original</button> <label>Importar backup <input type="file" accept="application/json,.json" data-backup="import"></label>';
  app.after(backupPanel);
  function backupStatus(){
    if(storageProblem)app.before(backupPanel);
    backupPanel.querySelector('[role=status]').textContent=storageProblem;
    backupPanel.querySelector('[data-backup=original]').hidden=protectedRaw===null;
  }
  function downloadBackup(data,name){const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  backupPanel.addEventListener('click',e=>{if(e.target.dataset.backup==='export')downloadBackup(JSON.stringify(saveData(),null,2),'spin-backup.json');if(e.target.dataset.backup==='original'&&protectedRaw!==null)downloadBackup(protectedRaw,'spin-save-original.json');});
  backupPanel.addEventListener('change',async e=>{
    if(e.target.dataset.backup!=='import'||!e.target.files[0])return;
    try{
      const raw=await e.target.files[0].text(), data=JSON.parse(raw);
      if(!data||data.version!==Spin.saveVersion||!Array.isArray(data.builds)||data.builds.length!==Spin.presets.length||!data.builds.every(b=>b&&Spin.importBuild(b))||!data.unlocked||typeof data.unlocked!=='object')throw new Error('invalid');
      localStorage.setItem(key,raw);location.reload();
    }catch{backupPanel.querySelector('[role=status]').textContent='Não foi possível importar o backup. Verifique o arquivo e o armazenamento.';}
    e.target.value='';
  });
  function persist(){
    if(!storageProblem)try{localStorage.setItem(key,JSON.stringify(saveData()));}
    catch{storageProblem='Armazenamento indisponível. Seu progresso não está sendo salvo; exporte um backup.';}
    backupStatus();
    const record=$('#record');
    if(record){
      record.textContent=wins+' V / '+(total-wins)+' D/E';
      record.title=wins+' vitórias em '+total+' duelos';
    }
  }
  function recordResult(match){
    if(!match?.result||match.recorded)return;
    match.recorded=true;total++;
    if(match.result.winner==='player'){wins++;if(!prizes.length)makePrizes();if(circuit.active&&circuit.stage<3)circuit.stage++;}
    persist();
  }
  let page='',slot=1,exploded=false,rot=.8,pitch=.65,drag=null,previewOption=null,cueOn=false;
  let arenaId=2,rivalId=1,aim=8,battle=null,pullStart=null,launchText='',last=0,acc=0,settingsOpen=false,lobbyOpen=false;
  function rollRival(){
    const rival=Spin.copy(Spin.presets[circuit.active&&circuit.stage<3?circuit.stage:rivalId]);
    rival.parts=Spin.slots.map(slot=>Math.floor(Math.random()*slot.options.length));
    return rival;
  }
  let cpuBuild=rollRival();
  let online=null, onlineStatus='', localReady=null, remoteReady=null, lastSync=0;
  const rivals=()=>cpuBuild, arena=()=>Spin.arenas[arenaId];
  function closeOnline(){
    if(online)online.close();
    online=null;localReady=null;remoteReady=null;onlineStatus='';
  }
  function onlineBuild(data){
    const build=Spin.importBuild(data);
    return build?{...build,name:'Adversário'}:null;
  }
  const flipSide=side=>side==='player'?'cpu':side==='cpu'?'player':side;
  function snapshotOnline(m){
    const clean=t=>Object.fromEntries(['x','y','z','vx','vy','vz','leanX','leanY','spin','lock','angle','guard','dodgeTime','radius','launchSpin','cooldown','guardCooldown','dodgeCooldown','railMode','counter','blocks','chain','peak','awake'].map(k=>[k,t[k]]));
    return {time:m.time,player:clean(m.player),cpu:clean(m.cpu),hits:m.hits,events:m.events.slice(-16),result:m.result,finalEvent:m.finalEvent,summary:m.summary,moves:m.moves,beastUsed:m.beastUsed,cpuBeastUsed:m.cpuBeastUsed};
  }
  function startOnline(){
    if(!online?.host||!localReady||!remoteReady||battle)return;
    const m=Spin.newBattle(localReady.build,remoteReady.build,arena(),localReady.power,localReady.angle,remoteReady);
    m.online=true;
    battle=m;acc=0;last=performance.now();
    online.send({type:'start',version:Spin.protocol,host:Spin.exportBuild(localReady.build),guest:Spin.exportBuild(remoteReady.build),arena:arenaId});
    arenaPage();
  }
  function onlineMessage(msg){
    if(!online||!msg||typeof msg.type!=='string')return;
    if(msg.type==='disconnected'){battle=null;localReady=null;remoteReady=null;arenaPage();return;}
    if(msg.type==='connected'){onlineStatus='Conectado! Sala '+online.code+'. Prepare sua puxada.';arenaPage();return;}
    if(msg.type==='ready'){
      const build=onlineBuild(msg.build);
      if(msg.version!==Spin.protocol||!build||!Number.isFinite(msg.power)||msg.power<0||msg.power>2||!Number.isFinite(msg.angle)||Math.abs(msg.angle)>90){
        onlineStatus='Versão ou montagem incompatível. Atualizem a página.';arenaPage();return;
      }
      remoteReady={build,power:msg.power,angle:msg.angle};cpuBuild=Spin.copy(build);
      onlineStatus='Adversário pronto. '+(localReady?'Iniciando duelo.':'Prepare sua puxada.');
      if(online.host)startOnline();if(!battle)arenaPage();
    }else if(msg.type==='start'&&!online.host&&localReady){
      const host=msg.version===Spin.protocol?onlineBuild(msg.host?.build):null;
      if(host&&validIndex(msg.arena,Spin.arenas)){
        arenaId=msg.arena;cpuBuild=host;
        battle=Spin.newBattle(localReady.build,cpuBuild,arena(),localReady.power,localReady.angle);battle.online=true;acc=0;arenaPage();
      }else{onlineStatus='Versão ou montagem incompatível. Atualizem a página.';arenaPage();}
    }else if(msg.type==='action'&&online.host&&battle&&!battle.result&&['boost','guard','dodge','beast'].includes(msg.action)){
      Spin.action(battle,msg.action,'cpu');
    }else if(msg.type==='state'&&!online.host&&battle&&msg.state){
      const state=msg.state;
      if(!Number.isFinite(state.time)||!state.player||!state.cpu)return;
      const copy=(to,from)=>{for(const k of ['x','y','z','vx','vy','vz','leanX','leanY','spin','lock','angle','guard','dodgeTime','radius','launchSpin','cooldown','guardCooldown','dodgeCooldown','railMode','counter','blocks','chain','peak','awake'])if(Number.isFinite(from[k]))to[k]=from[k];};
      if(state.time<battle.time)return;
      copy(battle.player,state.cpu);copy(battle.cpu,state.player);
      battle.history.push({time:state.time,player:{x:battle.player.x,y:battle.player.y,z:battle.player.z},cpu:{x:battle.cpu.x,y:battle.cpu.y,z:battle.cpu.z}});
      while(battle.history.length>1&&state.time-battle.history[0].time>1)battle.history.shift();
      battle.time=state.time;battle.hits=state.hits;battle.beastUsed=state.cpuBeastUsed;battle.cpuBeastUsed=state.beastUsed;
      battle.moves=state.moves?{player:{...state.moves.cpu},cpu:{...state.moves.player}}:battle.moves;
      battle.events=Array.isArray(state.events)?state.events.map(e=>({...e,actor:flipSide(e.actor)})):[];
      if(state.result&&!battle.result){
        battle.result={...state.result,winner:flipSide(state.result.winner)};
        const impact=state.finalEvent?.impact;
        battle.finalEvent={...state.finalEvent,loser:flipSide(state.finalEvent?.loser),
          impact:impact?{...impact,playerSlot:impact.cpuSlot,cpuSlot:impact.playerSlot,
            damage:{player:impact.damage?.cpu||0,cpu:impact.damage?.player||0},
            guarded:{player:Boolean(impact.guarded?.cpu),cpu:Boolean(impact.guarded?.player)}}:null};
        battle.summary=state.summary?{...state.summary,winner:flipSide(state.summary.winner),loser:flipSide(state.summary.loser),
          moves:{player:{...state.summary.moves.cpu},cpu:{...state.summary.moves.player}}}:null;
        total++;if(battle.result.winner==='player'){wins++;if(!prizes.length)makePrizes();}persist();
        Spin.audio.play('finish',battle.result.reason);
        arenaPage();
      }
    }
  }
  function createOnline(host){
    closeOnline();
    const code=host?Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join(''):($('#room-code')?.value||'').trim().toUpperCase();
    if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code)){onlineStatus='Digite um código válido de seis caracteres.';arenaPage();return;}
    online=new Spin.OnlineSession(status=>{onlineStatus=status;if(page==='arena'&&!battle)arenaPage();},onlineMessage);
    online.open(code,host);
    arenaPage();
  }
  function battleAction(action){
    if(online&&!online.host){online.send({type:'action',action});return true;}
    return Spin.action(battle,action);
  }
  function summonBeast(){
    if(!battle||battle.beastUsed||battle.time<Spin.rules.beast.ready)return false;
    if(!battleAction('beast'))return false;
    if(online&&!online.host)battle.beastUsed=true;
    const f=Spin.beastOf(build()),fx=document.createElement('div');
    fx.className=battle.player.awake?'summoning awakened':'summoning';fx.style.setProperty('--aura',f.color);
    fx.innerHTML='<div class="spirit">'+Spin.sigil(f)+'<span class="beast-art" aria-hidden="true" style="--bx:'+(f.id%4*100/3)+'%;--by:'+Math.floor(f.id/4)*50+'%"></span></div><strong>'+(battle.player.awake?'DESPERTAR · ':'')+f.skill+'</strong>';
    fx.dataset.element=f.element;
    for(let i=0;i<24;i++){
      const shard=document.createElement('i');
      shard.style.setProperty('--angle',(i*15)+'deg');
      shard.style.setProperty('--reach',(80+(i%5)*15)+'px');
      fx.append(shard);
    }
    $('.board').append(fx);Spin.audio.play('beast');hud();
    setTimeout(()=>fx.remove(),3200);
    return true;
  }
  const nr=(v)=>Math.round(Math.max(0,Math.min(100,v)));
  const labels=[['attack','Ataque'],['defense','Defesa'],['speed','Mobilidade'],['stamina','Fôlego'],['stability','Trava']];
  const rigSlots=[{name:'Lançador',options:Spin.launchers},{name:'Corda',options:Spin.cords}];
  const slots=[...Spin.slots,...rigSlots];
  const button=(id,label,primary=false,attrs='')=>'<button data-do="'+id+'" class="'+(primary?'primary':'')+'" '+attrs+'>'+label+'</button>';
  function stats(b){
    const values=Spin.stats(b);
    return '<div class="stats">'+labels.map(([k,n])=>'<div class="stat"><small>'+n+' <b>'+nr(values[k])+'</b></small><span class="track"><i style="width:'+nr(values[k])+'%"></i></span></div>').join('')+'</div>';
  }
  function rigCard(b){
    const {launcher,cord}=Spin.rig(b);
    return '<div class="rig"><div><strong>'+launcher.name+' × '+cord.name+'</strong><small>Força máxima '+Math.round(100*launcher.power*cord.force)+'% · puxada '+cord.duration.toFixed(2).replace('.',',')+' s</small></div></div>';
  }
  function gallery(){
    return '<div class="section-title"><h2>Minha garagem</h2><small>Escolha seu conjunto</small></div><div class="squad">'+builds.map((b,i)=>'<button class="preset" data-build="'+i+'" aria-pressed="'+(i===active)+'"><span class="gem" style="--c:'+b.color+'">'+['✦','⬢','✧'][i]+'</span><span>'+b.name+'<small>'+Spin.slots[1].options[b.parts[1]].name+' / '+Spin.slots[5].options[b.parts[5]].name+'</small></span></button>').join('')+'</div>';
  }
  function releasePreviews(){
    document.querySelectorAll('[data-prize-preview]').forEach(canvas=>Spin.releasePreview?.(canvas));
  }
  function home(){
    releasePreviews();
    const current=build(), beast=Spin.beastOf(current), stats=Spin.stats(current);
    app.innerHTML='<section class="hero hangar"><div class="lead"><p class="hangar-kicker">SISTEMA DE COMBATE <span>●</span> ATIVO</p><h1>SPIN <span>ARENA</span></h1><p>Monte seu Spin, acerte a puxada e dispute o centro da arena.</p><div class="actions"><a class="btn primary" href="#arena">Entrar na arena ↗</a><a class="btn" href="#oficina">Abrir oficina</a></div><div class="hangar-meta"><span>FERA BIT <b>'+beast.name+'</b></span><span>MASSA <b>'+stats.mass+' g</b></span></div></div><div class="stage hangar-stage"><div class="hangar-stage-head" aria-hidden="true"><span>VISUALIZAÇÃO 3D</span><span>◈ SISTEMA ATIVO</span></div><span class="tag">'+current.name.toUpperCase()+' / '+stats.mass+' g</span></div></section><section class="panel hangar-circuit"><div><p class="hangar-kicker">MISSÃO LOCAL</p><h2>Circuito local</h2><p>'+ (circuit.active?(circuit.stage===3?'Circuito concluído!':'Etapa '+(circuit.stage+1)+' de 3. Ajuste sua montagem entre duelos.'):'Enfrente três rivais em sequência.') +'</p></div><div class="actions">'+button('circuit-start',circuit.active&&circuit.stage<3?'Continuar circuito':'Iniciar circuito',true)+(circuit.active?button('circuit-stop','Voltar ao duelo livre'):'')+'</div></section>'+gallery();
  }
  function drawPartThumbnail(canvas,b,index){
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const size=96;canvas.width=size;canvas.height=size;
    ctx.clearRect(0,0,size,size);
    if(slot>=6){
      const accessory=slots[slot].options[index];
      ctx.strokeStyle=slot===6?'#9bd4e2':accessory.color;ctx.lineWidth=4;
      ctx.beginPath();
      if(slot===6){ctx.roundRect(20,28,56,34,9);ctx.moveTo(30,62);ctx.lineTo(24,75);ctx.lineTo(39,75);ctx.lineTo(44,62);ctx.moveTo(28,45);ctx.lineTo(68,45);for(let tooth=0;tooth<accessory.shape;tooth++){const angle=tooth*Math.PI*2/accessory.shape;ctx.moveTo(48+11*Math.cos(angle),45+11*Math.sin(angle));ctx.lineTo(48+16*Math.cos(angle),45+16*Math.sin(angle));}}
      else {ctx.arc(47,48,21,0,Math.PI*2);ctx.moveTo(47,34);ctx.arc(47,48,14,0,Math.PI*2);ctx.moveTo(68,48);ctx.lineTo(80,48);ctx.lineTo(80,38);}
      ctx.stroke();return;
    }
    const candidate=Spin.copy(b);candidate.parts[slot]=index;
    const faces=Spin.mesh(candidate).faces.filter(face=>face.slot===slot);
    const points=faces.flatMap(face=>face.vertices);
    const zmin=Math.min(...points.map(p=>p[2])),zmax=Math.max(...points.map(p=>p[2]));
    const part=Spin.slots[slot].options[index],scale=34/Math.max(part.radius,(zmax-zmin)*.7,.15);
    const project=([x,y,z])=>[48+(x-y)*.72*scale,49+((x+y)*.27-(z-(zmin+zmax)/2)*.85)*scale];
    faces.map(face=>({face,depth:face.vertices.reduce((n,p)=>n+p[0]+p[1],0)/4}))
      .sort((a,b)=>a.depth-b.depth).forEach(({face})=>{
        ctx.beginPath();face.vertices.forEach((p,i)=>{const [x,y]=project(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
        ctx.closePath();ctx.fillStyle=face.color;ctx.fill();ctx.strokeStyle='rgba(10,17,27,.32)';ctx.lineWidth=.55;ctx.stroke();
      });
  }
  function candidateBuild(index){
    const candidate=Spin.copy(build());
    if(slot<6)candidate.parts[slot]=index;
    else candidate[slot===6?'launcher':'cord']=index;
    return candidate;
  }
  let touchOption=null, touchChoice=false;
  function compareOption(index){
    if(page!=='oficina')return;
    previewOption=index;
    const base=build(), candidate=index===null?base:candidateBuild(index);
    const statsHost=app.querySelector('.workshop-specs .stats');
    if(statsHost){
      const current=Spin.stats(base), values=Spin.stats(candidate);
      statsHost.innerHTML=labels.map(([key,name])=>{
        const change=nr(values[key])-nr(current[key]);
        const delta=change?'<em class="stat-delta '+(change>0?'up':'down')+'">'+(change>0?'+':'')+change+'</em>':'';
        return '<div class="stat"><small>'+name+' <b>'+nr(values[key])+' '+delta+'</b></small><span class="track"><i style="width:'+nr(values[key])+'%"></i></span></div>';
      }).join('');
    }
    const mobileStats=app.querySelector('.mobile-workshop-stats');
    if(mobileStats&&statsHost)mobileStats.innerHTML=statsHost.innerHTML;
    const message=app.querySelector('.comparison-note');
    if(message){
      if(index===null)message.textContent='Aponte para uma opção para comparar.';
      else {
        const selected=slot<6?base.parts[slot]:slot===6?base.launcher:base.cord;
        const current=Spin.stats(base), values=Spin.stats(candidate);
        const changes=labels.map(([key,name])=>({name,delta:nr(values[key])-nr(current[key])})).filter(x=>x.delta);
        const summary=changes.length?changes.map(x=>x.name+' '+(x.delta>0?'+':'')+x.delta).join(', '):'mesmos atributos do pião';
        const effects=[['stamina','consumo de giro ao longo da rodada'],['speed','força do impulso'],['attack','dano de trava causado'],['stability','resistência da trava aos impactos']];
        const effect=effects.find(([key])=>nr(values[key])!==nr(current[key]));
        const consequence=effect?' Alteração no '+effect[1]+'.':'';
        message.textContent='Equipada: '+slots[slot].options[selected].name+'. Prévia: '+slots[slot].options[index].name+'. '+summary+'.'+consequence+' Selecione para equipar; no toque, toque novamente.';
      }
    }
    const rig=app.querySelector('.workshop-specs .rig');
    if(rig){const replacement=document.createElement('div');replacement.innerHTML=rigCard(candidate);rig.replaceWith(replacement.firstElementChild);}
  }
  function workshop(){
    previewOption=null;
    touchOption=null;
    releasePreviews();
    const b=build(), options=slots[slot].options, sel=slot<6?b.parts[slot]:slot===6?b.launcher:b.cord;
    const selected=options[sel], part=slot<6;
    const details=part?'<span>'+selected.mass+' g</span><span>'+selected.shape+' faces</span><span>Altura '+selected.height.toFixed(2)+'</span>':'<span>Equipado no lançamento</span>';
    app.innerHTML='<div class="titlebar workshop-title"><div><p class="workshop-eyebrow">ESTAÇÃO DE MONTAGEM</p><h1>Oficina</h1><p class="sub">Monte seu conjunto e ajuste o lançamento.</p></div><a class="btn primary" href="#arena">Testar na arena ↗</a></div><div class="split workshop-layout"><section class="bench workshop-bench"><div class="stage inspect"><div class="diagram-header"><span>VISTA DO CONJUNTO</span><span>3D / '+(exploded?'EXPLODIDA':'MONTADA')+'</span></div><div class="diagram-cross" aria-hidden="true"></div><div class="diagram-caption"><strong>'+b.name+'</strong><span>'+Spin.stats(b).mass+' g · '+(exploded?'Peças separadas':'Conjunto montado')+'</span></div><span class="tag">Arraste para girar</span></div><div class="panel workshop-specs"><div class="pair"><h2>'+b.name+' <small class="readout">'+Spin.stats(b).mass+' g</small></h2>'+button('explode',exploded?'Juntar peças':'Separar peças')+'</div>'+stats(b)+'<p class="comparison-note" aria-live="polite">Aponte para uma opção para comparar.</p>'+rigCard(b)+'</div></section><section class="panel workshop-components"><div class="components-header"><div><p class="workshop-eyebrow">MONTAGEM</p><h2>Componentes</h2></div><span class="component-count">'+(slot+1)+' / '+slots.length+'</span></div><div class="slots">'+slots.map((s,i)=>'<button data-slot="'+i+'" aria-pressed="'+(i===slot)+'">'+s.name+'</button>').join('')+'</div><div class="selected-detail"><div><small>'+slots[slot].name.toUpperCase()+' EQUIPADO</small><strong>'+selected.name+'</strong></div><div class="part-measures">'+details+'</div></div><div class="choices">'+options.map((o,i)=>({o,i})).sort((a,b)=>slot<6?Number(unlocked[slot].includes(b.i))-Number(unlocked[slot].includes(a.i)):0).map(({o,i})=>'<button class="choice" '+(slot<6&&!unlocked[slot].includes(i)?'disabled ':'')+'data-option="'+i+'" aria-pressed="'+(sel===i)+'"><span class="part-thumb"><canvas data-thumbnail="'+i+'" aria-hidden="true"></canvas></span><span class="choice-copy"><strong>'+o.name+'</strong><small>'+(slot<6&&!unlocked[slot].includes(i)?'Bloqueada · ganhe duelos para desbloquear':'Disponível · '+o.note)+'</small></span><span class="choice-indicator" aria-hidden="true">'+(sel===i?'✓':'↗')+'</span></button>').join('')+'</div><div class="row separate"><strong>Cor da carenagem</strong><div class="colors">'+Spin.colors.map((c,i)=>'<button data-color="'+i+'" style="--c:'+c+'" aria-label="'+['Violeta','Coral','Ciano','Lima','Rosa'][i]+'" aria-pressed="'+(c===b.color)+'"></button>').join('')+'</div></div></section></div>'+gallery();
    const stage=app.querySelector('.workshop-bench .stage');
    stage.insertAdjacentHTML('beforeend','<div class="mobile-workshop-stats stats">'+app.querySelector('.workshop-specs .stats').innerHTML+'</div>');
    const f=Spin.beastOf(b);
    app.querySelector('.workshop-specs').insertAdjacentHTML('beforeend','<section class="beast-select"><label for="beast">Fera Bit</label><select id="beast">'+Spin.beasts.map(v=>'<option value="'+v.key+'" '+(v.key===f.key?'selected':'')+'>'+v.name+' · '+v.element+'</option>').join('')+'</select><div style="color:'+f.color+'"><span class="beast-portrait"><span class="beast-art" aria-hidden="true" style="--bx:'+(f.id%4*100/3)+'%;--by:'+Math.floor(f.id/4)*50+'%"></span>'+Spin.sigil(f)+'</span><strong>'+f.skill+'</strong></div><small>'+Spin.beastEffects[f.id]+' Despertar (+50%): '+Spin.awakeningGoals[f.goal]+'.</small></section>');
    app.querySelectorAll('[data-thumbnail]').forEach(canvas=>drawPartThumbnail(canvas,b,+canvas.dataset.thumbnail));
  }
  function selector(label,id,items,current){
    return '<label class="field">'+label+'<select id="'+id+'">'+items.map((o,i)=>'<option value="'+i+'" '+(i===current?'selected':'')+'>'+o.name+'</option>').join('')+'</select></label>';
  }
  function meter(name,id,color){
    return '<div class="meter"><small><b>'+name+'</b><span id="'+id+'Text"></span></small><span class="meter-label">GIRO</span><span class="track"><i id="'+id+'" style="background:'+color+'"></i></span><span class="meter-label">TRAVA</span><span class="track lock-track"><i id="'+id+'Lock"></i></span></div>';
  }
  function resultDetail(b){
    const s=b?.summary||{};
    const loser=s.loser;
    const loserText=loser==='player'?'seu pião':loser==='cpu'?'o rival':'os dois piões';
    const seconds=value=>Number.isFinite(value)?value.toFixed(1).replace('.',','):'';
    let decisive='';
    if(s.reason==='Desmonte'){
      decisive='O último choque quebrou a trava '+(loser==='player'?'do seu pião':'do rival')+(s.guarded?' e a guarda absorveu parte do impacto':'')+'.';
    }else if(s.reason==='Saída da arena'){
      decisive=(Number.isFinite(s.impactTime)?'O último choque aos '+seconds(s.impactTime)+' s empurrou ':'A arena expulsou ')+loserText+' pela abertura.';
    }else if(s.reason==='Fim de giro'){
      decisive=(loser==='player'?'Seu pião':'O rival')+' ficou sem giro'+(Number.isFinite(s.impactTime)?' após o choque aos '+seconds(s.impactTime)+' s':'')+'.';
    }else if(s.reason==='Queda simultânea'){
      decisive='Os dois piões caíram no mesmo passo.';
    }else if(s.reason==='Tempo esgotado'){
      decisive=s.winner==='draw'?'O tempo acabou com os dois piões em condição equivalente.':'O limite de '+Spin.rules.timeLimit+' s chegou; venceu quem conservou mais giro e trava.';
    }
    const moves=s.moves||b?.moves||{player:{},cpu:{}};
    const spent=side=>Math.round(moves[side]?.spin||0);
    const chips=[
      ['Seu giro em comandos',spent('player')],
      ['Giro do rival',spent('cpu')],
      ['Seus impulsos',moves.player?.boost||0],
      ['Suas guardas',moves.player?.guard||0],
      ['Impactos',b?.hits||0]
    ];
    return '<div class="result-breakdown"><p class="result-decisive">'+decisive+'</p><div class="result-spend">'+
      chips.map(([label,value])=>'<span>'+label+' <b>'+value+'</b></span>').join('')+'</div></div>';
  }
  function arenaPage(){
    releasePreviews();
    const b=build(),r=rivals(), rig=Spin.rig(b), profile=Spin.profileOf(r), fighting=battle&&!battle.result;
    const opponent=online?'Jogador conectado':r.name+' · '+profile.label;
    const circuitInfo=circuit.active?'<p class="note">'+(circuit.stage===3?'Circuito concluído! Volte ao início para recomeçar.':'Circuito: etapa '+(circuit.stage+1)+' de 3')+'</p>':'';
    const settings='<details class="launch-settings" '+(settingsOpen?'open':'')+'><summary><span><small>CONFRONTO</small><strong>'+arena().name+' · '+opponent+'</strong></span><span class="settings-edit">Alterar</span></summary><div class="settings-content">'+selector('Estádio','map',Spin.arenas,arenaId)+'<p class="note">'+arena().note+'</p>'+(online||circuit.active?'':'<p class="note">'+r.name+' · perfil '+profile.label+' · '+Spin.rig(r).launcher.name+' × '+Spin.rig(r).cord.name+'</p>'+selector('Adversário','rival',Spin.presets,rivalId)+'<p class="note">As peças do rival são sorteadas a cada duelo.</p>')+'</div></details>';
    const setup='<div class="launch-setup">'+circuitInfo+
      '<label class="launch-aim" for="aim"><span>Direção de entrada</span><output id="degrees">'+aim+'°</output></label><input id="aim" aria-label="Ângulo de entrada" type="range" min="-55" max="55" value="'+aim+'">'+
      '<div class="aim-labels"><span>ESQUERDA</span><span>CENTRO</span><span>DIREITA</span></div>'+
      '<div class="launch-meter"><div class="launch-meter-label"><strong>'+(pullStart===null?'Prepare sua puxada':'Escolha o momento de soltar')+'</strong><small id="pull-status" aria-live="polite">Segure e solte, ou clique duas vezes. Solte na faixa verde.</small></div><div class="pull" aria-label="Janela da puxada"><i style="left:'+((.77-rig.cord.window)*100)+'%;width:'+rig.cord.window*200+'%"></i><b id="marker"></b></div></div>'+
      button('pull',pullStart===null?'Preparar puxada':'Soltar corda',true)+
      '<p class="launch-rig">'+rig.launcher.name+' · '+rig.cord.name+'</p>'+settings+'</div>';
    const controls='<p class="note">O impulso mira o adversário e custa '+Spin.costs.boost+' de giro. A guarda absorve parte do próximo impacto por '+Spin.rules.guard.duration.toFixed(2).replace('.',',')+' s e custa '+Spin.costs.guard+'. A esquiva custa '+Spin.costs.dodge+' de giro e recarrega em '+Spin.rules.dodge.cooldown.toFixed(1).replace('.',',')+' s. Defenda no último instante para devolver o golpe e recuperar o custo da guarda. O próximo impulso sai grátis com força dobrada por 0,85 s. Na Turbina, use Guarda no início do trilho para repetir a passagem (+8 de giro) ou Impulso na curva para interceptar. Nenhum comando gasta trava: ela só cai com impactos e Feras Bit.</p><div class="actions arena-controls">'+button('boost','Impulso · Espaço',true,'aria-keyshortcuts="Space"')+button('guard','Guarda · G',false,'aria-keyshortcuts="G"')+button('dodge','Esquiva · E',false,'aria-keyshortcuts="E"')+button('beast','Fera · F',false,'aria-keyshortcuts="F"')+'</div><p class="note info">Choques de raspão gastam giro. Acerte de frente para quebrar a trava ou empurre o rival por uma abertura coral.</p>';
    const result=battle?.cinematic ? null : battle?.result;
    const end=battle?.cinematic?'<div class="result" role="status"><strong>Jogada final</strong><p>Replay</p>'+button('skip','Ver resultado')+'</div>':result?'<div class="result" tabindex="-1"><strong>'+({player:'Vitória!',cpu:'Derrota',draw:'Empate'})[result.winner]+'</strong><p>'+result.reason+' · '+battle.hits+' impactos · '+battle.time.toFixed(1)+' s</p>'+resultDetail(battle)+'</div><div class="actions">'+button('retry','Jogar de novo',true)+'<a class="btn" href="#oficina">Ajustar peças</a></div>'+prizeMarkup():'';
    const lobby=circuit.active?'': '<details class="online-lobby" '+(lobbyOpen||online?'open':'')+'><summary>Duelo online</summary>'+(online?'<p role="status">'+onlineStatus+'</p><button data-do="online-close">Sair da sala</button>':'<p>Crie uma sala e compartilhe o código com um amigo.</p><div class="actions"><button data-do="online-host">Criar sala</button><input id="room-code" maxlength="6" placeholder="Código da sala" aria-label="Código da sala"><button data-do="online-join">Entrar</button></div><p role="status">'+onlineStatus+'</p>')+'</details>';
    app.innerHTML='<div class="titlebar"><div><h1>Arena</h1><p class="sub">'+arena().name+' / '+b.name+' × '+r.name+'</p></div><button data-do="sound" aria-pressed="'+(!muted)+'">'+(muted?'Som desligado':'Som ligado')+'</button></div><div class="split arena-layout '+(fighting?'battle-active':'')+'"><section><div class="hud">'+meter(b.name,'pBar','#d2fa65')+meter(r.name,'cBar','#ff8d78')+'</div><div class="board"></div><p id="roundInfo" class="readout info" aria-live="off"></p><p id="rivalCue" class="rival-cue" role="status" aria-live="polite"></p></section><section class="panel"><h2>'+(battle?(result?'Resultado':'Em combate'):'Lançamento')+'</h2>'+(battle?(fighting?'<p class="info launch-feedback">'+launchText+'</p>'+controls:end):release?'<p class="info">Spin lançado!</p>':online?(online.connected?(localReady?'<p>Aguardando o lançamento do adversário…</p>':setup):''):setup)+(!battle?lobby:'')+'</section></div>';
    if(fighting){
      const board=app.querySelector('.board');
      board.append(app.querySelector('.hud'),app.querySelector('.arena-controls'));
      board.insertAdjacentHTML('beforeend','<div class="technique"><span class="goal"></span><strong role="status"></strong></div>');
    }
    if(!battle&&prizes.length)app.insertAdjacentHTML('beforeend',prizeMarkup());
    hud();
    const resultPanel=app.querySelector('.result[tabindex]');
    if(resultPanel)requestAnimationFrame(()=>resultPanel.focus({preventScroll:true}));
  }
  function hud(){
    if(page!=='arena')return;
    for(const [id,t] of [['pBar',battle?.player],['cBar',battle?.cpu]]){
      $('#'+id).style.width=(t?nr(100*t.spin/t.launchSpin):100)+'%';
      $('#'+id+'Lock').style.width=(t?nr(t.lock):100)+'%';
      $('#'+id+'Text').textContent=t?Math.round(t.spin)+' giro · '+nr(t.lock)+' trava':'Pronto';
    }
    $('#roundInfo').textContent=battle?'Tempo '+battle.time.toFixed(1)+' / '+Spin.rules.timeLimit+' s  ·  Impactos '+battle.hits:'Seu Spin tem o contorno verde.';
    const charging=Boolean(battle&&!battle.result&&battle.cpu.windup>0);
    const cue=$('#rivalCue');
    if(cue){
      cue.textContent=charging?'Rival preparando impulso — guarda ou esquiva!':'';
      cue.classList.toggle('on',charging);
    }
    if(charging&&!cueOn)Spin.audio.play('telegraph');
    cueOn=charging;
    const summon=$('[data-do="beast"]');
    if(summon&&battle){
      const t=battle.player,f=Spin.beastOf(t.build);
      const progress={combo:t.chain+'/3 · impactos em 5 s',block:t.blocks+'/2 · defesas',speed:t.peak.toFixed(1).replace('.',',')+'/3,2 · velocidade',comeback:'35% de giro ou 35 de trava'};
      const goal=$('.technique .goal');
      goal.textContent=battle.beastUsed?'':f.name+' · '+(t.awake?'Despertou! +50%':progress[f.goal]);
      goal.classList.toggle('ready',!!t.awake);
      const signal=$('.technique strong');
      const recent=battle.events.findLast(e=>battle.time-e.time<.85&&
        (e.type==='intercept'||e.type==='parry'||e.type==='beast'&&e.awake));
      const label=recent&&({intercept:'Interceptação',parry:'Guarda perfeita',beast:'Fera desperta'})[recent.type];
      const message=t.counter>0?'Guarda perfeita · Impulso 2× grátis':
        t.railMode===2?'Curva · Impulso agora!':
        t.railMode===1&&t.guardCooldown<=0&&t.spin>=Spin.rules.track.minSpin+Spin.rules.track.repeatCost+Spin.costs.guard?'Guarda · segunda passagem (+8)':
        t.railMode===3?'Segunda passagem!':t.railMode===4?'Prepare o impulso':
        charging?'Ataque rival · defenda!':recent?(recent.actor==='cpu'?'Rival · ':'')+label:'';
      if(signal.textContent!==message)signal.textContent=message;
      summon.classList.toggle('empowered',!!t.awake&&!battle.beastUsed);
      summon.disabled=battle.beastUsed||battle.time<Spin.rules.beast.ready;
      summon.textContent=battle.beastUsed?'Fera invocada':battle.time<Spin.rules.beast.ready?'Despertando · '+Math.ceil(Spin.rules.beast.ready-battle.time)+' s':(t.awake?'Despertar · ':'Invocar ')+f.name;
    }
    if(battle&&!battle.result)for(const [id,cd,cost] of [['boost','cooldown',Spin.costs.boost],['guard','guardCooldown',Spin.costs.guard],['dodge','dodgeCooldown',Spin.costs.dodge]]){
      const btn=$('[data-do="'+id+'"]');
      if(btn){
        btn.disabled=battle.player[cd]>0||!(id==='boost'&&battle.player.counter>0)&&(id==='dodge'?battle.player.spin<=cost:battle.player.spin<cost);
        const names={boost:['Impulso','Espaço'],guard:['Guarda','G'],dodge:['Esquiva','E']};
        const [name,shortcut]=names[id];
        const special=!btn.disabled&&id==='boost'&&(battle.player.railMode===2||battle.player.counter>0);
        btn.classList.toggle('empowered',special);
        btn.textContent=special?(battle.player.railMode===2?'Interceptar':'Contra-atacar'):battle.player[cd]>0?name+' · '+battle.player[cd].toFixed(1)+' s':btn.disabled?name+' · giro insuficiente':name+' · '+shortcut;
      }
    }
  }
  function launch(){
    if(page!=='arena'||battle||release||!arenaReady||(circuit.active&&circuit.stage===3))return;
    if(prizes.length){document.querySelector('.prize-panel')?.scrollIntoView({behavior:'smooth'});return;}
    Spin.audio.unlock();
    if(pullStart===null){Spin.audio.play('pull');pullStart=performance.now();arenaPage();app.querySelector('[data-do="pull"]')?.focus({preventScroll:true});return;}
    const p=Spin.pull(build(),(performance.now()-pullStart)/1000,aim);
    if(online){
      if(!online.connected||localReady)return;
      Spin.audio.play('release',p.power);
      if(p.perfect)Spin.audio.play('perfect');
      localReady={build:Spin.copy(build()),power:p.power,angle:p.angle};
      online.send({type:'ready',version:Spin.protocol,build:Spin.exportBuild(localReady.build),power:localReady.power,angle:localReady.angle});
      pullStart=null;onlineStatus='Aguardando o lançamento do adversário…';
      if(online.host)startOnline();if(!battle)arenaPage();return;
    }
    release={pull:p,start:performance.now(),duration:reduced.matches?140:760};
    Spin.audio.play('release',p.power);
    if(p.perfect)Spin.audio.play('perfect');
    launchText=(p.perfect?'Puxada perfeita!':'Lançado!')+' Força '+Math.round(p.power*100)+'% · entrada '+Math.round(p.angle)+'°.';
    pullStart=null;acc=0;last=performance.now();arenaPage();
  }
  function render(){if(page==='inicio')home();else if(page==='oficina')workshop();else arenaPage();}
  function route(){
    const dest=location.hash.slice(1);
    page=['inicio','oficina','arena'].includes(dest)?dest:'inicio';
    closeOnline();
    if(page==='arena')cpuBuild=rollRival();
    battle=null;release=null;pullStart=null;acc=0;drag=null;
    Spin.audio.sync(null);
    for(const a of document.querySelectorAll('nav a')){if(a.hash==='#'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
    render();window.scrollTo(0,0);
  }
  app.addEventListener('pointerover',e=>{
    const choice=e.target.closest('[data-option]');
    if(choice&&!choice.contains(e.relatedTarget))compareOption(+choice.dataset.option);
  });
  app.addEventListener('pointerout',e=>{
    const choice=e.target.closest('[data-option]');
    if(choice&&!choice.contains(e.relatedTarget))compareOption(null);
  });
  app.addEventListener('focusin',e=>{
    const choice=e.target.closest('[data-option]');
    if(choice)compareOption(+choice.dataset.option);
  });
  app.addEventListener('focusout',e=>{
    if(e.target.closest('[data-option]'))compareOption(null);
  });
  app.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el)return;
    const d=el.dataset;
    if(d.do==='sound'){muted=!muted;Spin.audio.setMuted(muted);if(!muted){Spin.audio.unlock();Spin.audio.play('pull');}persist();el.textContent=muted?'Som desligado':'Som ligado';el.setAttribute('aria-pressed',String(!muted));}
    else if(d.build!==undefined){active=+d.build;persist();render();}
    else if(d.slot!==undefined){slot=+d.slot;workshop();$('[data-slot="'+slot+'"]').focus();}
    else if(d.option!==undefined){if(e.detail!==0&&touchChoice&&touchOption!==+d.option){touchOption=+d.option;compareOption(touchOption);return;}const b=build();if(slot<6){if(!unlocked[slot].includes(+d.option))return;b.parts[slot]=+d.option;}else b[slot===6?'launcher':'cord']=+d.option;persist();workshop();$('[data-option="'+d.option+'"]').focus();}
    else if(d.color!==undefined){build().color=Spin.colors[+d.color];persist();workshop();$('[data-color="'+d.color+'"]').focus();}
    else if(d.do==='explode'){exploded=!exploded;workshop();$('[data-do="explode"]').focus();}
    else if(d.prize!==undefined){
      const prize=prizes[+d.prize];if(!validPrize(prize))return;
      unlocked[prize.slot].push(prize.index);prizes=[];persist();render();
    }
    else if(d.do==='circuit-start'){if(!circuit.active||circuit.stage===3)circuit={active:true,stage:0};persist();if(location.hash==='#arena')route();else location.hash='#arena';}
    else if(d.do==='circuit-stop'){circuit.active=false;persist();render();}
    else if(d.do==='online-host')createOnline(true);
    else if(d.do==='online-join')createOnline(false);
    else if(d.do==='online-close'){closeOnline();arenaPage();}
    else if(d.do==='pull')launch();
    else if(d.do==='retry'){closeOnline();if(circuit.active&&circuit.stage===3){location.hash='#inicio';return;}cpuBuild=rollRival();battle=null;pullStart=null;arenaPage();}
    else if(d.do==='skip'){battle.cinematic=null;arenaPage();}
    else if(d.do==='beast')summonBeast();
    else if(d.do){if(battleAction(d.do))Spin.audio.play(d.do);hud();}
  });
  app.addEventListener('toggle',e=>{
    if(e.target.matches('.launch-settings'))settingsOpen=e.target.open;
    if(e.target.matches('.online-lobby'))lobbyOpen=e.target.open;
  },true);
  app.addEventListener('input',e=>{
    if(e.target.id==='aim'){aim=+e.target.value;$('#degrees').textContent=aim+'°';}
  });
  app.addEventListener('change',e=>{
    if(e.target.id==='beast'){const beast=Spin.beastByKey(e.target.value);if(!beast)return;build().beast=beast.key;persist();workshop();$('#beast').focus();return;}
    if(e.target.id==='map'||e.target.id==='rival'){
      if(e.target.id==='map')arenaId=+e.target.value;else {rivalId=+e.target.value;cpuBuild=rollRival();}
      const id=e.target.id;pullStart=null;arenaPage();$('#'+id).focus();
    }
  });
  let pullGesture=null;
  app.addEventListener('pointerdown',e=>{
    touchChoice=e.pointerType==='touch'&&!!e.target.closest('[data-option]');
    if(e.target.closest('[data-do="pull"]') && pullStart===null && e.isPrimary && e.button===0){
      const started=performance.now(), id=e.pointerId;
      pullGesture={id,started,active:false,timer:setTimeout(()=>{
        if(!pullGesture||pullGesture.id!==id||page!=='arena'||pullStart!==null||battle||release||!arenaReady||prizes.length||(circuit.active&&circuit.stage===3))return;
        pullGesture.active=true;pullStart=started;Spin.audio.unlock();Spin.audio.play('pull');
        const btn=app.querySelector('[data-do="pull"]');if(btn)btn.textContent='Solte para lançar';
      },200)};
      return;
    }
    if(!e.target.matches('.inspect canvas'))return;
    drag=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId);
  });
  window.addEventListener('pointerup',e=>{
    if(!pullGesture||e.pointerId!==pullGesture.id)return;
    const gesture=pullGesture;pullGesture=null;clearTimeout(gesture.timer);
    if(gesture.active){e.preventDefault();launch();}
  });
  window.addEventListener('pointercancel',e=>{
    if(!pullGesture||e.pointerId!==pullGesture.id)return;
    const gesture=pullGesture;pullGesture=null;clearTimeout(gesture.timer);
    if(gesture.active){pullStart=null;arenaPage();app.querySelector('[data-do="pull"]')?.focus({preventScroll:true});}
  });
  app.addEventListener('pointermove',e=>{
    if(!drag)return;
    rot+=(e.clientX-drag[0])*.012;pitch=Math.max(.15,Math.min(1.35,pitch+(drag[1]-e.clientY)*.008));drag=[e.clientX,e.clientY];
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])app.addEventListener(event,()=>{drag=null;});
  window.addEventListener('keydown',e=>{
    if(page!=='arena'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,a'))return;
    if(battle&&!battle.result&&(e.code==='Space'||e.code==='KeyG'||e.code==='KeyE'||e.code==='KeyF')){
      e.preventDefault();
      if(e.code==='KeyF'){summonBeast();return;}
      const action=e.code==='Space'?'boost':e.code==='KeyE'?'dodge':'guard';if(battleAction(action))Spin.audio.play(action);hud();
    }else if(!battle&&e.code==='Space'&&!e.target.matches('button')){e.preventDefault();launch();}
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stadiumCanvas=document.createElement('canvas');
  const previewCanvas=document.createElement('canvas');
  previewCanvas.setAttribute('aria-label','Modelo 3D do Spin equipado');
  let arenaReady=false;
  function mountCanvas(host,canvas){
    if(canvas.parentNode!==host)host.prepend(canvas);
  }
  function graphicsStatus(host,ready){
    let note=host.querySelector('.graphics-status');
    if(ready){if(note)note.remove();return;}
    if(!note){
      note=document.createElement('p');note.className='graphics-status';note.setAttribute('role','status');
      note.textContent='WebGL indisponível. Ative a aceleração gráfica do navegador e recarregue para ver o modelo 3D.';
      host.append(note);
    }
  }
  stadiumCanvas.setAttribute('aria-label','Arena de duelo em 3D');
  let hudAt=0;
  function frame(now){
    const dt=Math.min(.08,Math.max(0,(now-(last||now))/1000));last=now;

    if(page==='arena'){
      if(arenaReady && release && now-release.start>=release.duration){
        const {power,angle}=release.pull;
        battle=Spin.newBattle(Spin.copy(build()),Spin.copy(rivals()),arena(),power,angle);
        release=null;acc=0;arenaPage();
      }
      if(arenaReady&&battle&&!battle.result&&(!online||online.host)){
        const slow=!online&&!reduced.matches&&battle.player.counter>Spin.rules.guard.counter-.12;
        acc+=dt*(slow ? .4 : 1);
        while(acc>=Spin.physicsStep&&!battle.result){Spin.step(battle,Spin.physicsStep);acc-=Spin.physicsStep;}
        if(online&&online.host&&(now-lastSync>50||battle.result)){online.send({type:'state',state:snapshotOnline(battle)});lastSync=now;}
        if(battle.result){
          Spin.audio.play('finish',battle.result.reason);
          recordResult(battle);
          if(!reduced.matches && battle.history?.length>1){
            battle.cinematic=Spin.startReplay(battle);
          }
          arenaPage();
        }
        else if(now-hudAt>32){hud();hudAt=now;}
      }
      if(online&&!online.host&&battle&&!battle.result&&now-hudAt>32){hud();hudAt=now;}
      if(pullStart!==null){const p=Spin.pull(build(),(now-pullStart)/1000,aim);const marker=$('#marker');if(marker)marker.style.left=(100*p.mark)+'%';const status=$('#pull-status');const message=p.perfect?'Janela ideal: solte agora.':'Fora da janela ideal.';if(status&&status.textContent!==message)status.textContent=message;}
      let view=battle;
      if(arenaReady&&battle?.cinematic){
        const cinema=battle.cinematic;cinema.elapsed+=dt;
        if(cinema.elapsed>=cinema.duration){battle.cinematic=null;arenaPage();}
        else view=Spin.replayView(battle);
      }
      Spin.audio.sync(battle,view);
      const board=app.querySelector('.board');
      mountCanvas(board,stadiumCanvas);
      const launchPose=release
        ? {mark:release.pull.mark,perfect:release.pull.perfect,releaseProgress:Math.max(0,(now-release.start)/release.duration),angle:release.pull.angle}
        : battle ? null : {mark:pullStart===null?0:Spin.pull(build(),(now-pullStart)/1000,aim).mark,releaseProgress:null,angle:aim};
      arenaReady=Spin.drawArenaGL(stadiumCanvas,view,arena(),build(),rivals(),!!launchPose,launchPose);
      graphicsStatus(board,arenaReady);
      const pullButton=$('[data-do="pull"]');
      if(pullButton){pullButton.disabled=!arenaReady||prizes.length>0;if(prizes.length)pullButton.textContent='Escolha sua recompensa primeiro';}
    }else{
      const stage=app.querySelector('.stage');
      mountCanvas(stage,previewCanvas);
      if(!drag&&!reduced.matches)rot+=dt*.43;
      const ready=Spin.previewGL(previewCanvas,page==='oficina'&&previewOption!==null?candidateBuild(previewOption):build(),rot,page==='oficina'&&exploded?.23:0,page==='oficina'?pitch:.64);
      graphicsStatus(stage,ready);
    }
    if(prizes.length){
      document.querySelectorAll('[data-prize-preview]').forEach(canvas=>{
        const prize=prizes[+canvas.dataset.prizePreview];if(!prize)return;
        const candidate=Spin.copy(build());candidate.parts[prize.slot]=prize.index;
        Spin.previewGL(canvas,candidate,reduced.matches?.6:now*.0004,0,.68,prize.slot);
      });
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('hashchange',route);persist();route();requestAnimationFrame(frame);
})();
