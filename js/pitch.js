/* OFFICE HOURS: the board pitch. A lane shooter. Answer objections, break evidence for upgrades. */
(function () {
  const OH = window.OH;
  const { clamp, rng, easeOut, easeOutBack } = OH;
  const Pitch = (OH.Pitch = {});
  const INK = '#120E2A';

  const OBJECTIONS = ['Not in this budget', 'Can it wait till Q3?', 'Who asked for this?', "Where's the ROI?", 'Send me a deck first', "Let's park it", 'Is this a priority?', 'Who owns this?', 'What does IT think?', 'Circle back next month', 'Sounds expensive'];
  const BIG = ['We tried that in 2019', 'Not this financial year'];
  const EVIDENCE = [
    { label: 'Case study', up: 'rate', msg: 'Faster answers' },
    { label: 'Data', up: 'dmg', msg: 'Stronger answers' },
    { label: 'Employee quote', up: 'spread', msg: 'Wider answers' },
  ];

  const MODES = {
    board: { dur: 50, every: 1.5, speed: 0.15, hp: (t) => 2 + t * 0.3 + Math.max(0, t - 24) * 0.45, crateEvery: 6, crateHp: (t) => 8 + t * 0.2, big: [30, 43], pay: [10, 50], cap: 60, fire: 5 },
    emergency: { dur: 30, every: 1.3, speed: 0.17, hp: (t) => 3 + t * 0.45, crateEvery: 5, crateHp: (t) => 7 + t * 0.25, big: [21], pay: [4, 21], cap: 25, fire: 5 },
  };

  let S = null;
  Pitch.active = () => !!(S && !S.done);
  Pitch.state = () => S;

  Pitch.start = function (opts) {
    const M = MODES[opts.mode] || MODES.board;
    const r = rng(opts.presenter ? 2025 : (Date.now() & 0xffff));
    S = {
      M, mode: opts.mode, r, onEnd: opts.onEnd, t: 0, rt: 0, paused: false, done: false, started: false,
      px: 0.5, tx: 0.5, keys: {}, shots: [], objs: [], pops: [], fire: 0, nextSpawn: 0.6, nextCrate: 3.5,
      up: { rate: 1, dmg: 1, spread: 1 }, support: 3, score: 0, cleared: 0, crates: 0, spawnedHp: 0, bigI: 0, oi: 0, ei: 0, shake: 0, flash: -9,
      countdown: 2.2, target: 0,
    };
    for (let t = 0.6; t < M.dur - 3; t += M.every * (t > M.dur * 0.6 ? 0.85 : 1)) S.target += M.hp(t) * (t > M.dur * 0.45 ? 1.35 : 1);
    for (const b of M.big) S.target += M.hp(b) * 2.6;
    document.getElementById('pitchHud').classList.remove('hidden');
    hud();
  };
  Pitch.stop = function () { S = null; const h = document.getElementById('pitchHud'); if (h) h.classList.add('hidden'); };
  Pitch.togglePause = function () { if (S) S.paused = !S.paused; hud(); };
  Pitch.finish = function () { if (S && !S.done) end(); };
  Pitch.key = function (k, down) { if (S) S.keys[k] = down; };
  Pitch.pointer = function (clientX) {
    if (!S) return;
    const lane = layout();
    S.tx = clamp((clientX - lane.x) / lane.w, 0.06, 0.94);
    S.usePointer = true;
  };

  function layout() {
    const d = OH.R.dims();
    const top = d.h <= 560 ? 44 : 70;
    const h = d.h - top - 8;
    const w = Math.min(d.w - 16, Math.max(320, Math.min(720, h * 0.95)));
    return { x: (d.w - w) / 2, y: top, w, h, W: d.w, H: d.h };
  }

  function spawnObj(kind) {
    const M = S.M, r = S.r;
    const cols = [0.2, 0.5, 0.8];
    const busy = S.objs.filter((o) => o.y < 0.18).map((o) => o.col);
    const free = cols.map((c, i) => i).filter((i) => !busy.includes(i));
    const col = free.length ? free[Math.floor(r() * free.length)] : Math.floor(r() * 3);
    if (kind === 'crate') {
      const E = EVIDENCE[S.ei++ % EVIDENCE.length];
      const hp = Math.round(M.crateHp(S.t));
      S.objs.push({ kind, E, col, x: cols[col], y: -0.08, hp, max: hp, born: S.rt, hit: -9 });
      return;
    }
    let text, hp, big = false;
    if (kind === 'big') { text = BIG[S.bigI++ % BIG.length]; hp = Math.round(M.hp(S.t) * 2.6); big = true; }
    else { text = OBJECTIONS[S.oi++ % OBJECTIONS.length]; hp = Math.max(2, Math.round(M.hp(S.t) * (0.8 + r() * 0.4))); }
    S.spawnedHp += hp;
    S.objs.push({ kind: 'obj', text, col, x: big ? 0.5 : cols[col], y: -0.08, hp, max: hp, big, born: S.rt, hit: -9 });
  }

  Pitch.update = function (dt) {
    if (!S || S.done || S.paused) return;
    S.rt += dt;
    if (S.countdown > 0) { S.countdown -= dt; hud(); return; }
    const M = S.M;
    S.t += dt;
    // movement
    let v = 0;
    if (S.keys.ArrowLeft || S.keys.a || S.keys.A) v -= 1;
    if (S.keys.ArrowRight || S.keys.d || S.keys.D) v += 1;
    if (v) { S.usePointer = false; S.tx = clamp(S.px + v * 0.08, 0.06, 0.94); }
    S.px += (S.tx - S.px) * Math.min(1, dt * (v ? 14 : 10));
    // spawning
    S.nextSpawn -= dt; S.nextCrate -= dt;
    if (S.t < M.dur - 3) {
      if (S.nextSpawn <= 0) { spawnObj('obj'); if (S.t > M.dur * 0.45 && S.r() < 0.35) spawnObj('obj'); S.nextSpawn = M.every * (S.t > M.dur * 0.6 ? 0.85 : 1); }
      if (S.nextCrate <= 0) { spawnObj('crate'); S.nextCrate = M.crateEvery; }
      for (const b of M.big) if (S.t >= b && S.t - dt < b) spawnObj('big');
    }
    // firing
    const rate = M.fire * S.up.rate;
    S.fire -= dt;
    if (S.fire <= 0) {
      S.fire = 1 / rate;
      const n = S.up.spread;
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? 0 : (i / (n - 1) - 0.5) * 0.34 * (n > 3 ? 1.3 : 1);
        S.shots.push({ x: S.px, y: 0.86, vx: Math.sin(a) * 1.1, vy: -1.25, born: S.rt });
      }
      if (OH.Audio) OH.Audio.shoot();
    }
    // shots
    const lane = layout();
    const ar = lane.w / lane.h; // to keep x and y distances comparable
    for (const s of S.shots) { s.x += s.vx * dt / ar * 0.9; s.y += s.vy * dt; }
    // objects fall
    const speed = M.speed * (1 + S.t / M.dur * 0.35);
    for (const o of S.objs) {
      o.y += speed * dt * (o.big ? 0.7 : o.kind === 'crate' ? 0.9 : 1);
      if (o.y > 0.84 && !o.gone) {
        o.gone = true;
        if (o.kind === 'obj') { S.support--; S.shake = 0.4; S.flash = S.rt; if (OH.Audio) OH.Audio.thud(); pop(o.x, 0.84, o.text + ' got through', '#FF8FA3'); }
      }
    }
    // collisions
    for (const s of S.shots) {
      if (s.dead) continue;
      for (const o of S.objs) {
        if (o.gone || o.hp <= 0) continue;
        const hw = (o.big ? 0.36 : o.kind === 'crate' ? 0.11 : 0.15), hh = o.big ? 0.05 : 0.04;
        if (Math.abs(s.x - o.x) < hw && Math.abs(s.y - o.y) < hh) {
          s.dead = true;
          o.hp -= S.up.dmg; o.hit = S.rt; if (OH.Audio) OH.Audio.hit();
          if (o.hp <= 0) {
            o.gone = true;
            if (o.kind === 'crate') {
              S.crates++;
              const u = o.E.up;
              if (u === 'rate') S.up.rate = Math.min(2.4, S.up.rate + 0.35);
              if (u === 'dmg') S.up.dmg += 1;
              if (u === 'spread') S.up.spread = Math.min(5, S.up.spread + 2);
              pop(o.x, o.y, o.E.msg + '!', '#FFE14D', true); if (OH.Audio) OH.Audio.place();
            } else {
              S.cleared++; S.score += o.max;
              pop(o.x, o.y, o.big ? 'Answered!' : '+' + o.max, '#FFFFFF', o.big); if (OH.Audio) OH.Audio.pop();
            }
          }
          break;
        }
      }
    }
    S.shots = S.shots.filter((s) => !s.dead && s.y > -0.1 && s.x > -0.05 && s.x < 1.05);
    S.objs = S.objs.filter((o) => !o.gone);
    S.pops = S.pops.filter((p) => S.rt - p.t0 < 1.2);
    S.shake = Math.max(0, S.shake - dt);
    if (S.t >= M.dur || S.support <= 0) end();
    hud();
  };

  function pop(x, y, text, col, big) { S.pops.push({ x, y, text, col, big, t0: S.rt }); }

  function end() {
    S.done = true;
    const M = S.M;
    const frac = clamp(S.score / Math.max(1, S.target), 0, 1) * (0.7 + 0.1 * Math.max(0, S.support));
    const payout = Math.min(M.cap, Math.round(M.pay[0] + M.pay[1] * frac));
    const res = { payout, cleared: S.cleared, crates: S.crates, score: S.score, support: S.support, frac };
    S.result = res;
    const cb = S.onEnd;
    setTimeout(() => { document.getElementById('pitchHud').classList.add('hidden'); if (cb) cb(res); }, 900);
  }
  Pitch.simulate = function (mode, policy) {
    // headless run for the balance harness
    Pitch.start({ mode, presenter: true, onEnd: null });
    let guard = 0;
    while (!S.done && guard++ < 100000) { if (policy) policy(S); Pitch.update(1 / 60); }
    return S.result;
  };

  function hud() {
    const h = document.getElementById('pitchHud');
    if (!h || !S) return;
    const M = S.M;
    const left = Math.max(0, Math.ceil(M.dur - S.t));
    const hearts = [0, 1, 2].map((i) => `<i class="${i < S.support ? 'on' : ''}"></i>`).join('');
    const ups = `<span class="up" title="Speed">${'▲'.repeat(0)}<b>Speed</b> ${S.up.rate.toFixed(1)}×</span><span class="up"><b>Power</b> ${S.up.dmg}</span><span class="up"><b>Width</b> ${S.up.spread}</span>`;
    const key = left + '|' + S.support + '|' + S.score + '|' + S.up.rate + S.up.dmg + S.up.spread + '|' + S.paused + '|' + Math.ceil(S.countdown);
    if (h.dataset.key === key) return;
    h.dataset.key = key;
    h.innerHTML = `<div class="ph-l"><b>${S.mode === 'emergency' ? 'Emergency pitch' : 'Board pitch'}</b><span class="room">${hearts}<em>Room</em></span></div>
      <div class="ph-m"><div class="ph-time"><i style="width:${(1 - S.t / M.dur) * 100}%"></i></div><span>${left}s</span></div>
      <div class="ph-r">${ups}<span class="sc"><b>${S.score}</b> answered</span></div>
      ${S.paused ? '<div class="ph-pause">Paused</div>' : ''}`;
  }

  // ---------- drawing ----------
  function rr(c, x, y, w, h, r) { OH.R.rr(c, x, y, w, h, r); }
  Pitch.draw = function () {
    const c = OH.R.ctx2d(); if (!c || !S) return;
    const d = OH.R.dims();
    c.setTransform(d.dpr, 0, 0, d.dpr, 0, 0);
    const L = layout();
    // boardroom: sunset window wall
    const g = c.createLinearGradient(0, 0, 0, d.h);
    g.addColorStop(0, '#2A1650'); g.addColorStop(0.45, '#7A2D8C'); g.addColorStop(0.75, '#FF4F8B'); g.addColorStop(1, '#FF9A3C');
    c.fillStyle = g; c.fillRect(0, 0, d.w, d.h);
    // window frames and skyline
    c.fillStyle = 'rgba(26,15,58,0.55)';
    for (let i = 0; i < 14; i++) { const bx = (i / 14) * d.w, bh = d.h * (0.18 + ((i * 37) % 9) / 30); c.fillRect(bx, d.h - bh, d.w / 16, bh); }
    c.fillStyle = 'rgba(18,14,42,0.5)';
    for (let i = 0; i <= 6; i++) c.fillRect((i / 6) * d.w - 4, 0, 8, d.h);
    const shake = S.shake > 0 ? (Math.random() - 0.5) * 14 * S.shake : 0;
    c.save(); c.translate(shake, 0);
    // the table
    const tg = c.createLinearGradient(L.x, 0, L.x + L.w, 0);
    tg.addColorStop(0, '#5A3A2A'); tg.addColorStop(0.5, '#7B5237'); tg.addColorStop(1, '#5A3A2A');
    c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, L.x - 6, L.y + 6, L.w + 12, L.h, 22); c.fill();
    c.fillStyle = tg; rr(c, L.x, L.y, L.w, L.h, 22); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2;
    for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(L.x + (L.w * i) / 3, L.y + 14); c.lineTo(L.x + (L.w * i) / 3, L.y + L.h - 14); c.stroke(); }
    // danger line
    const dy = L.y + L.h * 0.84;
    c.strokeStyle = S.rt - S.flash < 0.4 ? '#FF5E7A' : 'rgba(255,225,77,0.55)'; c.setLineDash([10, 10]); c.lineWidth = 3;
    c.beginPath(); c.moveTo(L.x + 10, dy); c.lineTo(L.x + L.w - 10, dy); c.stroke(); c.setLineDash([]);
    const X = (x) => L.x + x * L.w, Y = (y) => L.y + y * L.h;
    const fs = clamp(L.w / 30, 11, 20);
    // objects
    for (const o of S.objs) {
      const k = easeOutBack(clamp((S.rt - o.born) / 0.3, 0, 1));
      const hitK = S.rt - o.hit < 0.08 ? 1.06 : 1;
      c.save(); c.translate(X(o.x), Y(o.y)); c.scale(k * hitK, k * hitK);
      if (o.kind === 'crate') {
        const w = L.w * 0.2, h = L.h * 0.085;
        c.fillStyle = INK; rr(c, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 10); c.fill();
        c.fillStyle = '#E3A04B'; rr(c, -w / 2, -h / 2, w, h, 8); c.fill();
        c.strokeStyle = '#B5651D'; c.lineWidth = 3; c.beginPath(); c.moveTo(-w / 2 + 6, -h / 2 + 6); c.lineTo(w / 2 - 6, h / 2 - 6); c.moveTo(w / 2 - 6, -h / 2 + 6); c.lineTo(-w / 2 + 6, h / 2 - 6); c.stroke();
        c.fillStyle = '#FFFFFF'; rr(c, -w / 2 + 4, -fs * 0.7, w - 8, fs * 1.4, 6); c.fill();
        c.fillStyle = INK; c.font = `800 ${fs * 0.85}px "DM Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(o.E.label, 0, 1);
        badge(c, w / 2 - 2, -h / 2 - 2, o.hp, '#FF8A1A', fs);
      } else {
        c.font = `800 ${fs * (o.big ? 1.15 : 1)}px "DM Sans", sans-serif`;
        const tw = c.measureText(o.text).width;
        const w = Math.max(L.w * (o.big ? 0.66 : 0.28), tw + fs * 2.4), h = fs * (o.big ? 3 : 2.4);
        c.fillStyle = INK; rr(c, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, h / 2); c.fill();
        c.fillStyle = o.big ? '#FFE14D' : '#FFFFFF'; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill();
        c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(o.text, fs * 0.6, 1);
        badge(c, -w / 2 + fs * 0.9, 0, o.hp, o.big ? '#E8434F' : '#FF4F8B', fs * (o.big ? 1.1 : 1));
      }
      c.restore();
    }
    // shots: little speech bubbles
    for (const s of S.shots) {
      const x = X(s.x), y = Y(s.y), r = clamp(L.w / 70, 5, 10);
      c.fillStyle = '#FFFFFF'; c.strokeStyle = INK; c.lineWidth = 2;
      rr(c, x - r * 1.3, y - r, r * 2.6, r * 2, r); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x - r * 0.3, y + r - 1); c.lineTo(x - r * 0.8, y + r * 1.7); c.lineTo(x + r * 0.3, y + r - 1); c.fill();
      c.fillStyle = '#FF4F8B'; c.fillRect(x - r * 0.7, y - r * 0.15, r * 1.4, r * 0.3);
    }
    // Zoë, from behind
    const zs = clamp(L.h / 7, 40, 110);
    OH.R.drawFigure(c, OH.ZOE.look, X(S.px), Y(0.93), zs, { walk: Math.abs(S.tx - S.px) > 0.01, phase: S.rt * 10, fy: -1, fx: 1, t: S.rt, id: 42 });
    // pops
    for (const p of S.pops) {
      const a = (S.rt - p.t0) / 1.2;
      c.save(); c.globalAlpha = a > 0.7 ? (1 - a) / 0.3 : 1;
      const f = fs * (p.big ? 1.8 : 1.2) * (p.big ? easeOutBack(clamp(a * 5, 0, 1)) : 1);
      c.font = `italic 900 ${f}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = Math.max(3, f * 0.2); c.strokeStyle = INK;
      const y = Y(p.y) - easeOut(Math.min(1, a * 1.5)) * L.h * 0.06;
      c.strokeText(p.text, X(p.x), y); c.fillStyle = p.col; c.fillText(p.text, X(p.x), y);
      c.restore();
    }
    c.restore();
    if (S.countdown > 0) {
      const n = Math.ceil(S.countdown / 0.75);
      c.font = `italic 900 ${clamp(L.h / 6, 40, 130)}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 10; c.strokeStyle = INK; c.fillStyle = '#FFE14D';
      const txt = n > 2 ? 'Ready' : n === 2 ? 'Set' : 'Pitch!';
      c.strokeText(txt, d.w / 2, L.y + L.h * 0.45); c.fillText(txt, d.w / 2, L.y + L.h * 0.45);
    }
  };
  function badge(c, x, y, n, col, fs) {
    const r = fs * 0.95;
    c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + 2.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#FFFFFF'; c.font = `italic 900 ${fs * 1.05}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(Math.max(0, Math.ceil(n))), x, y + 1);
  }
})();
