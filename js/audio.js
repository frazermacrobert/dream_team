/* OFFICE HOURS: sound, synthesised with Web Audio. No files.
   Effects confirm what you did, a quiet room tone makes the office feel lived in,
   and a soft chord bed sits underneath. One toggle mutes everything. */
(function () {
  const OH = window.OH;
  const A = (OH.Audio = {});
  let ctx = null, master = null, fxBus = null, musicBus = null, roomBus = null;
  let on = OH.store.get('oh.sound', true);
  let musicOn = false, roomOn = false, musicTimer = null;
  let lastCoin = 0, coinStep = 0;
  const rate = {};

  A.enabled = () => on;
  A.toggle = function () {
    on = !on; OH.store.set('oh.sound', on);
    if (master) master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.05);
    if (on) A.unlock();
    return on;
  };
  // browsers only allow sound after a tap or click
  A.unlock = function () {
    if (!window.AudioContext && !window.webkitAudioContext) return;
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = on ? 0.7 : 0;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      fxBus = ctx.createGain(); fxBus.gain.value = 0.9; fxBus.connect(master);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      roomBus = ctx.createGain(); roomBus.gain.value = 0; roomBus.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  const ok = () => ctx && on && ctx.state === 'running';
  // do not machine-gun the same sound
  const limit = (k, ms) => { const n = performance.now(); if (rate[k] && n - rate[k] < ms) return false; rate[k] = n; return true; };

  function tone(freq, t0, dur, o) {
    o = o || {};
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
    const peak = o.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = g;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); out = f; }
    osc.connect(g); out.connect(o.bus || fxBus);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(t0, dur, o) {
    o = o || {};
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t0);
    if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t0 + dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || fxBus);
    src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
  }
  const N = (semis) => 440 * Math.pow(2, semis / 12); // semitones from A4

  // ---------- effects ----------
  A.click = () => { if (!ok() || !limit('click', 40)) return; const t = ctx.currentTime; tone(1800, t, 0.04, { type: 'triangle', vol: 0.06 }); };
  A.coin = function () {
    if (!ok() || !limit('coin', 60)) return;
    const n = performance.now();
    coinStep = n - lastCoin < 1600 ? Math.min(coinStep + 1, 7) : 0; // a run of coins climbs the scale
    lastCoin = n;
    const t = ctx.currentTime, b = 7 + [0, 2, 4, 5, 7, 9, 11, 12][coinStep];
    tone(N(b + 12), t, 0.09, { type: 'square', vol: 0.05, lp: 5000 });
    tone(N(b + 19), t + 0.07, 0.28, { type: 'square', vol: 0.05, lp: 5000 });
    tone(N(b + 31), t + 0.07, 0.2, { type: 'sine', vol: 0.05 });
  };
  A.spend = () => { if (!ok()) return; const t = ctx.currentTime; tone(N(5), t, 0.08, { type: 'triangle', vol: 0.12 }); tone(N(0), t + 0.06, 0.12, { type: 'triangle', vol: 0.1 }); };
  A.lock = function () {
    if (!ok() || !limit('lock', 90)) return;
    const t = ctx.currentTime;
    noise(t, 0.05, { f: 2400, q: 3, vol: 0.18 });
    tone(220, t, 0.09, { type: 'triangle', vol: 0.14, slide: 160 });
  };
  A.unlock2 = function () { // someone walked off with the screen open
    if (!ok() || !limit('unlock', 250)) return;
    const t = ctx.currentTime;
    tone(N(3), t, 0.14, { type: 'triangle', vol: 0.12 });
    tone(N(-2), t + 0.12, 0.22, { type: 'triangle', vol: 0.12 });
  };
  A.nudge = function () {
    if (!ok()) return;
    const t = ctx.currentTime;
    tone(N(7), t, 0.12, { type: 'sine', vol: 0.22, slide: N(12) });
    tone(N(14), t + 0.09, 0.18, { type: 'sine', vol: 0.16 });
    noise(t, 0.12, { f: 900, sweep: 3000, q: 0.8, vol: 0.06 });
  };
  A.pin = () => { if (!ok() || !limit('pin', 150)) return; const t = ctx.currentTime; tone(N(-12), t, 0.25, { type: 'sine', vol: 0.18, slide: N(-17) }); };
  A.place = function () {
    if (!ok()) return;
    const t = ctx.currentTime;
    tone(130, t, 0.12, { type: 'sine', vol: 0.3, slide: 70 });
    noise(t, 0.06, { f: 600, q: 1, vol: 0.12 });
    [12, 16, 19].forEach((s, i) => tone(N(s), t + 0.06 + i * 0.05, 0.22, { type: 'triangle', vol: 0.06 }));
  };
  A.habit = function () {
    if (!ok() || !limit('habit', 400)) return;
    const t = ctx.currentTime;
    [3, 7, 10, 15, 19].forEach((s, i) => tone(N(s), t + i * 0.07, 0.35, { type: 'triangle', vol: 0.09 }));
    tone(N(27), t + 0.35, 0.5, { type: 'sine', vol: 0.06 });
  };
  A.round = function () {
    if (!ok()) return;
    const t = ctx.currentTime;
    noise(t, 0.5, { f: 300, sweep: 4000, q: 0.7, vol: 0.08 });
    [0, 4, 7, 12].forEach((s, i) => tone(N(s + 3), t + 0.2 + i * 0.03, 0.6, { type: 'triangle', vol: 0.06 }));
  };
  A.star = function (i) {
    if (!ok()) return;
    const t = ctx.currentTime;
    const base = [7, 11, 14][i] || 14;
    tone(N(base + 12), t, 0.5, { type: 'triangle', vol: 0.12 });
    tone(N(base + 19), t + 0.04, 0.6, { type: 'sine', vol: 0.07 });
  };
  A.fail = () => { if (!ok()) return; const t = ctx.currentTime; tone(N(-5), t, 0.3, { type: 'triangle', vol: 0.12 }); tone(N(-9), t + 0.22, 0.45, { type: 'triangle', vol: 0.1 }); };
  A.pizza = function () {
    if (!ok()) return;
    const t = ctx.currentTime;
    [0, 4, 7, 4, 12].forEach((s, i) => tone(N(s + 3), t + i * 0.09, 0.14, { type: 'square', vol: 0.04, lp: 2500 }));
  };
  A.tick = () => { if (!ok() || !limit('tick', 200)) return; const t = ctx.currentTime; noise(t, 0.03, { f: 3500, q: 4, vol: 0.05 }); };
  // board pitch
  A.shoot = () => { if (!ok() || !limit('shoot', 110)) return; const t = ctx.currentTime; tone(N(12 + Math.random() * 3), t, 0.05, { type: 'sine', vol: 0.035 }); };
  A.hit = () => { if (!ok() || !limit('hit', 50)) return; const t = ctx.currentTime; noise(t, 0.03, { f: 1800, q: 2, vol: 0.06 }); };
  A.pop = () => { if (!ok()) return; const t = ctx.currentTime; tone(N(10), t, 0.12, { type: 'triangle', vol: 0.14, slide: N(17) }); noise(t, 0.08, { f: 2500, q: 1, vol: 0.08 }); };
  A.thud = () => { if (!ok()) return; const t = ctx.currentTime; tone(90, t, 0.3, { type: 'sine', vol: 0.35, slide: 45 }); };

  // ---------- room tone: a soft hum with the odd keyboard tap ----------
  let roomSrc = null, keyTimer = null;
  A.room = function (want) {
    if (!ctx) return;
    if (want && !roomOn) {
      roomOn = true;
      const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      roomSrc = ctx.createBufferSource(); roomSrc.buffer = buf; roomSrc.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      roomSrc.connect(f); f.connect(roomBus); roomSrc.start();
      roomBus.gain.setTargetAtTime(0.16, ctx.currentTime, 0.8);
      keyTimer = setInterval(() => { if (ok() && Math.random() < 0.55) { const t = ctx.currentTime; for (let i = 0; i < 1 + Math.floor(Math.random() * 4); i++) noise(t + i * (0.06 + Math.random() * 0.06), 0.02, { f: 2600 + Math.random() * 1500, q: 5, vol: 0.025, bus: roomBus }); } }, 420);
    } else if (!want && roomOn) {
      roomOn = false;
      roomBus.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
      clearInterval(keyTimer);
      const src = roomSrc; setTimeout(() => { try { src.stop(); } catch (e) { /* already stopped */ } }, 1500);
    }
  };

  // ---------- music bed: slow, warm chords ----------
  const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]]; // Cmaj7, Am7, Fmaj7, G6 (from C)
  let bar = 0;
  A.music = function (want) {
    if (!ctx) return;
    if (want && !musicOn) {
      musicOn = true;
      musicBus.gain.setTargetAtTime(0.2, ctx.currentTime, 1.5);
      const play = () => {
        if (!musicOn) return;
        const t = ctx.currentTime + 0.05, ch = CHORDS[bar % 4];
        for (const s of ch) tone(N(s - 9 - 12), t, 3.8, { type: 'triangle', vol: 0.05, attack: 0.6, lp: 1400, bus: musicBus });
        tone(N(ch[0] - 9 - 24), t, 3.8, { type: 'sine', vol: 0.09, attack: 0.3, bus: musicBus });
        // a light pluck on top
        [0, 1, 2, 3].forEach((i) => { if (Math.random() < 0.6) tone(N(ch[(i + bar) % 4] - 9 + 12), t + i * 0.9 + 0.45, 0.6, { type: 'sine', vol: 0.035, bus: musicBus }); });
        bar++;
      };
      play();
      musicTimer = setInterval(play, 3600);
    } else if (!want && musicOn) {
      musicOn = false;
      musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      clearInterval(musicTimer);
    }
  };
})();
