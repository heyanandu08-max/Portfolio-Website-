/* ============================================================
   A.S.A — shared behaviour
   - typewriter role rotation
   - original, generative ambient pad (no external audio files,
     no copyrighted tracks — synthesised in-browser)
   ============================================================ */

// ---------- typewriter ----------
(function typewriter(){
  const el = document.querySelector('[data-typewriter]');
  if(!el) return;
  const words = JSON.parse(el.getAttribute('data-words') || '[]');
  let wi = 0, ci = 0, deleting = false;

  function tick(){
    const word = words[wi];
    if(!deleting){
      ci++;
      el.textContent = word.slice(0, ci);
      if(ci === word.length){ deleting = true; setTimeout(tick, 1400); return; }
    } else {
      ci--;
      el.textContent = word.slice(0, ci);
      if(ci === 0){ deleting = false; wi = (wi + 1) % words.length; }
    }
    setTimeout(tick, deleting ? 40 : 85);
  }
  tick();
})();

// ---------- nav active link ----------
(function navActive(){
  const path = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a[data-page]').forEach(a=>{
    if(a.getAttribute('data-page') === path) a.classList.add('active');
  });
})();

// ---------- generative ambient pad ----------
// A small original soundscape built from a handful of detuned
// sine/triangle oscillators over a slow chord loop, plus a soft
// filtered noise bed. Nothing sampled or copied — all synthesised
// live in the browser, so there's no licensing concern.
const AmbientEngine = (function(){
  let ctx, master, running = false, nodes = [], chordTimer;

  const CHORDS = [
    [220.00, 277.18, 329.63],   // A minor-ish
    [196.00, 246.94, 293.66],   // G
    [174.61, 220.00, 261.63],   // F
    [196.00, 246.94, 311.13],   // G aug feel
  ];
  let chordIdx = 0;

  function makeNoiseBuffer(){
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for(let i=0;i<bufferSize;i++) data[i] = (Math.random()*2-1)*0.15;
    return buffer;
  }

  function startChord(freqs){
    freqs.forEach((f, i)=>{
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const detune = ctx.createOscillator();
      detune.type = 'sine';
      detune.frequency.value = f * 1.003;

      const gain = ctx.createGain();
      gain.gain.value = 0;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;

      osc.connect(filt); detune.connect(filt);
      filt.connect(gain); gain.connect(master);

      const now = ctx.currentTime;
      gain.gain.linearRampToValueAtTime(0.05, now + 3.5);
      gain.gain.linearRampToValueAtTime(0.0, now + 7.5);

      osc.start(now); detune.start(now);
      osc.stop(now + 8); detune.stop(now + 8);
      nodes.push(osc, detune);
    });
  }

  function loop(){
    startChord(CHORDS[chordIdx % CHORDS.length]);
    chordIdx++;
    chordTimer = setTimeout(loop, 4200);
  }

  return {
    async start(){
      if(running) return;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);

      // soft noise bed for texture
      const noise = ctx.createBufferSource();
      noise.buffer = makeNoiseBuffer();
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.value = 500;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.02;
      noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(master);
      noise.start();
      nodes.push(noise);

      await ctx.resume();
      running = true;
      loop();
    },
    stop(){
      if(!running) return;
      running = false;
      clearTimeout(chordTimer);
      nodes.forEach(n=>{ try{ n.stop(); }catch(e){} });
      nodes = [];
      if(ctx){ ctx.close(); ctx = null; }
    },
    toggle(){ running ? this.stop() : this.start(); return running; }
  };
})();

(function soundToggleWire(){
  const btn = document.querySelector('[data-sound-toggle]');
  if(!btn) return;
  btn.addEventListener('click', async ()=>{
    const isOn = await AmbientEngine.toggle();
    btn.classList.toggle('on', isOn);
    btn.setAttribute('aria-pressed', String(isOn));
  });
})();
