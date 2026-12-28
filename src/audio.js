// Short, original mechanical sounds. The context is created by a player gesture.
(() => {
  let audio, output, noiseBuffer;
  let muted = false;
  const volume = .28;

  const samples = new Map();
  const limit = x => Math.max(0,Math.min(1,x));
  let voices = [], current, liveTime = -1, replayTime, split = false, landed = false;

  async function loadSound(name) {
    try {
      const response = await fetch('art/audio/'+name+'.wav');
      if (response.ok) samples.set(name,await audio.decodeAudioData(await response.arrayBuffer()));
    } catch { /* Local files and offline play keep the synthesized effects. */ }
  }

  function spatial(gain,x) {
    if (!audio.createStereoPanner) {
      gain.connect(output);
      return null;
    }
    const pan=audio.createStereoPanner();
    pan.pan.value=Math.max(-.8,Math.min(.8,x));
    gain.connect(pan);
    pan.connect(output);
    return pan;
  }

  function sample(name,at,level,rate,x=0) {
    const buffer=samples.get(name);
    if (!buffer) return;
    const source=audio.createBufferSource(), gain=audio.createGain();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    gain.gain.value=level;
    source.connect(gain);
    const pan=spatial(gain,x);
    source.onended=()=>{source.disconnect();gain.disconnect();pan?.disconnect();};
    source.start(at);
  }

  // Two quiet bearing sounds. Pitch follows remaining spin, air noise follows travel.
  function rotor() {
    const motor=audio.createOscillator(), air=audio.createBufferSource();
    const band=audio.createBiquadFilter(), body=audio.createGain(), wind=audio.createGain();
    const bus=audio.createGain(), pan=spatial(bus,0);
    motor.type='triangle';
    air.buffer=noiseBuffer;air.loop=true;
    band.type='bandpass';band.Q.value=3.8;
    body.gain.value=wind.gain.value=0;
    motor.connect(body);body.connect(bus);
    air.connect(band);band.connect(wind);wind.connect(bus);
    motor.start();air.start();
    return {
      update(t,at,index) {
        const spin=Math.sqrt(limit(t.spin/t.launchSpin)), speed=limit(Math.hypot(t.vx,t.vy)/1.6);
        motor.frequency.setTargetAtTime(126+spin*(index?137:162)+speed*38,at,.05);
        band.frequency.setTargetAtTime(760+spin*1050+speed*1800,at,.06);
        body.gain.setTargetAtTime((.017+.023*speed)*(.6+.4*spin),at,.04);
        const rub=limit((Math.hypot(t.leanX,t.leanY)-.27)*3)*limit(1-t.spin/40);
        wind.gain.setTargetAtTime(.026*spin+.15*speed*speed+.19*rub,at,.04);
        if(pan)pan.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,t.x)),at,.05);
      },
      stop(at) {
        bus.gain.setTargetAtTime(0,at,.018);
        motor.stop(at+.1);air.stop(at+.1);
        air.onended=()=>{bus.disconnect();pan?.disconnect();};
      }
    };
  }

  function stopRotors() {
    for(const voice of voices)voice.stop(audio.currentTime);
    voices=[];
  }

  function collision(e,slow) {
    const at=audio.currentTime+.005, strength=limit(e.intensity/2);
    const guarded=e.guarded?.player||e.guarded?.cpu;
    const rate=(guarded?1.46:1.1-.31*strength)*(slow?.56:1);
    sample('clash',at,.32+.63*strength,rate,e.x);
    if(slow){
      tone(at,.42,105,32,.35);
      scrape(at,.35,1400,140,.39);
    }else play('impact',e.intensity);
    if(guarded){
      tone(at,.28,1410,1380,.16);
      tone(at+.012,.21,2120,2080,.08);
    }
  }

  // Track simulation and replay separately. Online snapshots resend recent events.
  function sync(match,view) {
    if(current!==match){
      stopRotors();
      current=match;liveTime=-1;replayTime=undefined;split=false;landed=false;
    }
    if(!audio||!match||muted||document.hidden){
      stopRotors();
      if(match){liveTime=match.time;replayTime=view?.viewTime;}
      return;
    }
    const at=audio.currentTime;
    if(!match.result||(view?.viewTime!=null&&match.cinematic.elapsed<match.cinematic.lead)){
      if(!voices.length)voices=[rotor(),rotor()];
      voices[0].update(view.player,at,0);
      voices[1].update(view.cpu,at,1);
    }else stopRotors();
    if(match.time>liveTime){
      for(let i=match.events.length-1;i>=0;i--){
        const e=match.events[i];
        if(e.time<=liveTime||match.time-e.time>.25)break;
        if(e.time>match.time)continue;
        if(e.type==='impact')collision(e,false);
        if(e.type==='engage'){
          sample('clash',at,.24,1.48,e.x);
          scrape(at,.26,980,5600,.31);
          for(let j=0;j<8;j++)tone(at+.038*j-.0019*j*j,.024,480+80*j,160,.085,'triangle');
        }
        if(e.type==='sling'){
          scrape(at,.24,6200,420,.42);
          tone(at,.18,390,62,.23);
        }
        if(e.type==='rail'){
          sample('clash',at,.32,.64,e.x);
          scrape(at,.14,3700,740,.32);
          tone(at,.11,180,73,.25);
        }
        if(e.actor==='cpu'&&['boost','dodge','guard','beast'].includes(e.type))play(e.type);
      }
      liveTime=match.time;
    }
    if(view?.viewTime!=null){
      const time=view.viewTime;
      const clip=match.cinematic;
      if(!landed&&match.result.reason==='Fim de giro'&&clip.elapsed>=clip.landing){
        landed=true;
        sample('clash',at,.34,.71,match[match.finalEvent.loser]?.x||0);
        tone(at,.09,146,64,.22);
      }
      for(const e of match.events){
        if(e.type==='impact'&&e.time>(replayTime??time-.04)&&e.time<=time)collision(e,true);
      }
      replayTime=time;
      if(!split&&clip.elapsed>=clip.lead&&match.result.reason==='Desmonte'){
        split=true;
        for(let i=0;i<6;i++)sample('clash',at+i*.088,.28, .7+i*.14,(i%2?1:-1)*.55);
      }
    }
  }


  function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (muted || !Context) return;
    try {
      if (!audio) {
        audio = new Context();
        output = audio.createGain();
        output.gain.value = volume;
        const compressor=audio.createDynamicsCompressor();
        compressor.threshold.value=-12;
        compressor.ratio.value=5;
        output.connect(compressor);
        compressor.connect(audio.destination);
        ['clash','rip','beast'].forEach(loadSound);
        noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .6), audio.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (audio.state === 'suspended' || audio.state === 'interrupted') {
        audio.resume().catch(() => {});
      }
    } catch {
      // Audio can be unavailable on embedded browsers. Controls still work.
      audio = null;
    }
  }

  function envelope(source, at, duration, peak, filter) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + .004);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    if (filter) {
      source.connect(filter);
      filter.connect(gain);
    } else source.connect(gain);
    gain.connect(output);
    source.onended = () => {
      source.disconnect();
      if (filter) filter.disconnect();
      gain.disconnect();
    };
    source.start(at);
    source.stop(at + duration);
  }

  function tone(at, duration, startHz, endHz, peak, type = 'sine') {
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    envelope(osc, at, duration, peak);
  }

  function scrape(at, duration, startHz, endHz, peak) {
    const source = audio.createBufferSource();
    source.buffer = noiseBuffer;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(startHz, at);
    band.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    envelope(source, at, duration, peak, band);
  }

  function finish(at, reason) {
    if (reason === 'Desmonte') {
      scrape(at, .17, 3600, 540, .7);
      [693, 1039, 540, 810, 1440, 1110].forEach((hz, i) => {
        tone(at + i * .074, .18, hz, hz * .93, .18 - i * .016, 'triangle');
      });
    } else if (reason === 'Fim de giro') {
      tone(at, .46, 340, 51, .38, 'triangle');
      scrape(at + .24, .22, 860, 190, .36);
    } else if (reason === 'Saída da arena') {
      scrape(at, .32, 2300, 280, .65);
      tone(at + .26, .15, 126, 52, .42);
    } else if (reason === 'Tempo esgotado') {
      tone(at, .22, 392, 294, .24, 'triangle');
      tone(at + .18, .3, 294, 196, .2, 'triangle');
    } else {
      tone(at, .18, 185, 125, .29);
      tone(at + .14, .24, 146, 94, .29);
    }
  }

  function play(name, value) {
    if (!audio || !output || muted || audio.state === 'closed') return;
    const at = audio.currentTime + .008;
    const strength = Number.isFinite(value) ? Math.max(0, Math.min(2, value)) : 1;
    switch (name) {
      case 'pull':
        for (let i = 0; i < 6; i++) scrape(at + i * .026, .034, 890 + 190 * i, 480, .43);
        break;
      case 'perfect':
        tone(at,.19,980,1480,.2);
        tone(at+.055,.26,1960,2220,.12);
        break;
      case 'beast':
        sample('beast',at,.66,1);
        scrape(at,.42,440,3800,.63);
        tone(at+.22,.56,130,45,.46);
        break;
      case 'release':
        sample('rip',at,1.55,.88+strength*.17,-.44);
        scrape(at, .22, 2600 + strength * 450, 320, .73);
        tone(at, .26, 460 + strength * 100, 94, .32, 'triangle');
        break;
      case 'impact':
        tone(at, .115, 135 + 45 * strength, 49, .18 + strength * .19);
        tone(at, .085, 1170, 810, .035 + strength * .065, 'triangle');
        scrape(at, .08, 1500 + strength * 900, 700, .14 + strength * .23);
        break;
      case 'guard':
        tone(at, .15, 470, 391, .24);
        tone(at + .025, .14, 705, 588, .12);
        break;
      case 'dodge':
        scrape(at,.14,2900,680,.36);
        break;
      case 'boost':
        scrape(at, .19, 520, 2650, .62);
        tone(at, .14, 105, 280, .23, 'triangle');
        break;
      case 'telegraph':
        tone(at, .1, 520, 760, .15, 'triangle');
        scrape(at + .02, .07, 1400, 620, .08);
        break;
      case 'finish': finish(at, value); break;
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    if(muted)stopRotors();
    if (audio && output) output.gain.setTargetAtTime(muted ? 0 : volume, audio.currentTime, .008);
  }

  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRotors();});
  Spin.audio = { unlock, play, setMuted, sync };
})();
