// Short, original mechanical sounds. The context is created by a player gesture.
(() => {
  let audio, output, noiseBuffer;
  let muted = false;
  const volume = .28;

  function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (muted || !Context) return;
    try {
      if (!audio) {
        audio = new Context();
        output = audio.createGain();
        output.gain.value = volume;
        output.connect(audio.destination);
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
      case 'release':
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
    if (audio && output) output.gain.setTargetAtTime(muted ? 0 : volume, audio.currentTime, .008);
  }

  Spin.audio = { unlock, play, setMuted };
})();
