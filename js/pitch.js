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
      countdown: 2.2, target: 0, resultText: opts.result,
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
    const w = Math.min(d.w - 16, Math.max(340, Math.min(860, h * 1.15)));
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
  // ---------- the boardroom, drawn in perspective ----------
  // The lane is the boardroom table. Far end at the top, Zoë presenting at the near end.
  function persp(L) {
    const Yf = L.y + L.h * 0.27, Yn = L.y + L.h * 0.86, cx = L.x + L.w / 2;
    const f = (y) => { const q = clamp(y, -0.15, 1.05); return q * (0.5 + 0.5 * q); };
    return {
      Yf, Yn, cx,
      y: (y) => Yf + (Yn - Yf) * f(y),
      w: (y) => L.w * (0.5 + 0.5 * clamp(y, -0.15, 1.05)),
      x: (x, y) => cx + (x - 0.5) * L.w * (0.5 + 0.5 * clamp(y, -0.15, 1.05)),
      k: (y) => 0.55 + 0.45 * clamp(y, -0.15, 1.05),
    };
  }
  function chair(c, x, y, k, side) {
    const w = 46 * k, h = 52 * k;
    c.fillStyle = 'rgba(18,14,42,0.35)'; c.beginPath(); c.ellipse(x, y + h * 0.5, w * 0.55, h * 0.16, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2B2560'; rr(c, x - w / 2, y - h * 0.55, w, h * 0.75, 10 * k); c.fill();
    c.fillStyle = '#3B3170'; rr(c, x - w * 0.4, y - h * 0.48, w * 0.8, h * 0.55, 8 * k); c.fill();
    c.fillStyle = '#4B3F8C'; rr(c, x - w * 0.5, y + h * 0.05, w, h * 0.22, 8 * k); c.fill();
  }
  function cup(c, x, y, k, col) {
    c.fillStyle = col; rr(c, x - 7 * k, y - 14 * k, 14 * k, 14 * k, 3 * k); c.fill();
    c.fillStyle = '#5A3A2A'; c.fillRect(x - 6 * k, y - 14 * k, 12 * k, 3 * k);
  }
  function pad(c, x, y, k) {
    c.fillStyle = '#FFFFFF'; c.save(); c.translate(x, y); c.rotate(-0.1);
    c.fillRect(-14 * k, -10 * k, 28 * k, 20 * k);
    c.fillStyle = '#9DBBFF'; for (let i = 0; i < 3; i++) c.fillRect(-10 * k, (-5 + i * 5) * k, 20 * k, 1.5 * k);
    c.restore();
  }
  Pitch.draw = function () {
    const c = OH.R.ctx2d(); if (!c || !S) return;
    const d = OH.R.dims();
    c.setTransform(d.dpr, 0, 0, d.dpr, 0, 0);
    const L = layout();
    // the boardroom in 3D when it can be; the game layer is drawn on top either way
    const P3 = OH.Scene.drawPitch ? OH.Scene.drawPitch(S, L, d) : null;
    const P = P3 || persp(L);
    if (P3) c.clearRect(0, 0, d.w, d.h);
    if (!P3) {
    // the back wall: a big window onto the sunset
    const g = c.createLinearGradient(0, 0, 0, P.Yf + 20);
    g.addColorStop(0, '#3A1F78'); g.addColorStop(0.6, '#C2408F'); g.addColorStop(1, '#FF8A5C');
    c.fillStyle = g; c.fillRect(0, 0, d.w, P.Yf + 30);
    c.fillStyle = 'rgba(42,22,80,0.75)';
    for (let i = 0; i < 18; i++) { const bx = (i / 18) * d.w, bh = (P.Yf + 30) * (0.25 + ((i * 37) % 9) / 22); c.fillRect(bx, P.Yf + 30 - bh, d.w / 20, bh); }
    c.fillStyle = 'rgba(255,214,120,0.85)'; c.beginPath(); c.arc(d.w * 0.78, P.Yf * 0.55, Math.min(60, P.Yf * 0.35), 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1A1442'; for (let i = 0; i <= 8; i++) c.fillRect((i / 8) * d.w - 5, 0, 10, P.Yf + 30);
    // the floor: deep carpet with a lighter path down the middle
    const fg = c.createLinearGradient(0, P.Yf, 0, d.h);
    fg.addColorStop(0, '#3B2D7A'); fg.addColorStop(1, '#5A47A8');
    c.fillStyle = fg; c.fillRect(0, P.Yf + 20, d.w, d.h - P.Yf);
    // the presentation screen above the far end shows how Floor 4 went
    const room = P.Yf - L.y - 16, sh = Math.min(room, Math.min(L.w * 0.7, 420) * 0.36), sw = sh / 0.36, sx = P.cx - sw / 2, sy = L.y + 4 + (room - sh) / 2;
    c.fillStyle = INK; rr(c, sx - 6, sy - 6, sw + 12, sh + 12, 10); c.fill();
    c.fillStyle = '#FFFFFF'; rr(c, sx, sy, sw, sh, 6); c.fill();
    c.fillStyle = '#10B27C'; c.fillRect(sx, sy, sw, sh * 0.24);
    const fs0 = sh * 0.17;
    c.fillStyle = '#FFFFFF'; c.font = `900 ${fs0}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(S.mode === 'emergency' ? 'A QUICK ASK' : 'FLOOR 4: WHAT CHANGED', P.cx, sy + sh * 0.12);
    c.fillStyle = INK; c.font = `italic 900 ${sh * 0.34}px "Barlow Condensed", sans-serif`;
    c.fillText(S.resultText || 'Fewer open screens', P.cx, sy + sh * 0.58);
    if (sh > 70) { c.fillStyle = '#2F6BFF'; c.font = `800 ${sh * 0.13}px "DM Sans", sans-serif`; c.fillText('screens left open, before and after', P.cx, sy + sh * 0.86); }
    }

    const shake = S.shake > 0 ? (Math.random() - 0.5) * 14 * S.shake : 0;
    c.save(); c.translate(shake, 0);
    // chairs along both sides (the board is out of shot; the room is theirs)
    const seats = [0.12, 0.3, 0.48, 0.66];
    if (!P3) {
    for (const yy of seats) for (const side of [-1, 1]) {
      const k = P.k(yy), x = P.x(side < 0 ? -0.08 : 1.08, yy), y = P.y(yy);
      chair(c, x, y, k * Math.min(1.6, L.w / 500), side);
    }
    // the table
    const tl = P.x(0, -0.12), tr = P.x(1, -0.12), bl = P.x(0, 1.04), br = P.x(1, 1.04), ty = P.y(-0.12), by = P.y(1.04);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.moveTo(tl - 8, ty + 10); c.lineTo(tr + 8, ty + 10); c.lineTo(br + 14, by + 14); c.lineTo(bl - 14, by + 14); c.closePath(); c.fill();
    const tg = c.createLinearGradient(0, ty, 0, by);
    tg.addColorStop(0, '#6B4630'); tg.addColorStop(1, '#93613F');
    c.fillStyle = tg; c.beginPath(); c.moveTo(tl, ty); c.lineTo(tr, ty); c.lineTo(br, by); c.lineTo(bl, by); c.closePath(); c.fill();
    // grain and a runner down the middle
    c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 2;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(P.x(i / 6, -0.12), ty); c.lineTo(P.x(i / 6, 1.04), by); c.stroke(); }
    c.fillStyle = 'rgba(255,79,139,0.16)'; c.beginPath(); c.moveTo(P.x(0.38, -0.12), ty); c.lineTo(P.x(0.62, -0.12), ty); c.lineTo(P.x(0.62, 1.04), by); c.lineTo(P.x(0.38, 1.04), by); c.closePath(); c.fill();
    c.fillStyle = '#4A2F20'; c.beginPath(); c.moveTo(bl, by); c.lineTo(br, by); c.lineTo(br, by + 14); c.lineTo(bl, by + 14); c.closePath(); c.fill();
    // each absent board member's things
    seats.forEach((yy, i) => {
      const k = P.k(yy) * Math.min(1.6, L.w / 500);
      cup(c, P.x(0.06, yy), P.y(yy), k, ['#FFFFFF', '#FF4F8B', '#2F6BFF', '#FFB800'][i]);
      pad(c, P.x(0.1, yy + 0.04), P.y(yy + 0.04), k);
      cup(c, P.x(0.94, yy), P.y(yy), k, ['#14B8A6', '#FFFFFF', '#FF8A1A', '#8E5CF7'][i]);
      pad(c, P.x(0.9, yy + 0.04), P.y(yy + 0.04), k);
    });
    }
    // the line they must not cross
    const dy = P.y(0.84);
    c.strokeStyle = S.rt - S.flash < 0.4 ? '#FF5E7A' : 'rgba(255,225,77,0.6)'; c.setLineDash([10, 10]); c.lineWidth = 3;
    c.beginPath(); c.moveTo(P.x(0.02, 0.84), dy); c.lineTo(P.x(0.98, 0.84), dy); c.stroke(); c.setLineDash([]);

    const base = clamp(L.w / 30, 11, 20);
    // objections and evidence slide down the table
    const items = S.objs.slice().sort((a, b) => a.y - b.y);
    for (const o of items) {
      const k = P.k(o.y), fs = base * k;
      const pop = easeOutBack(clamp((S.rt - o.born) / 0.3, 0, 1)) * (S.rt - o.hit < 0.08 ? 1.06 : 1);
      c.save(); c.translate(P.x(o.x, o.y), P.y(o.y)); c.scale(pop, pop);
      if (o.kind === 'crate') {
        // an evidence folder
        const w = L.w * 0.2 * k, h = L.w * 0.12 * k;
        c.fillStyle = 'rgba(18,14,42,0.35)'; c.beginPath(); c.ellipse(0, h * 0.55, w * 0.55, h * 0.18, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = INK; rr(c, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 8 * k); c.fill();
        c.fillStyle = '#E3A04B'; rr(c, -w / 2, -h / 2, w, h, 6 * k); c.fill();
        c.fillStyle = '#F2C14E'; rr(c, -w / 2, -h / 2 - h * 0.22, w * 0.4, h * 0.3, 4 * k); c.fill();
        c.fillStyle = '#FFFFFF'; rr(c, -w / 2 + 6 * k, -h * 0.2, w - 12 * k, h * 0.5, 4 * k); c.fill();
        c.fillStyle = INK; c.font = `800 ${fs * 0.82}px "DM Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(o.E.label, 0, h * 0.05);
        const ic = { rate: 'clock', dmg: 'star', spread: 'chat' }[o.E.up];
        c.fillStyle = '#FF8A1A'; c.beginPath(); c.arc(-w / 2 + 2, -h / 2 - 2, fs * 0.8, 0, Math.PI * 2); c.fill();
        OH.R.icon(c, ic === 'clock' ? 'alert' : ic, -w / 2 + 2, -h / 2 - 2, fs * 0.45, '#FFFFFF');
        badge(c, w / 2 - 2, -h / 2 - 2, o.hp, '#FF8A1A', fs);
      } else {
        // an objection: a speech card with a tail, redder when it is tougher
        c.font = `800 ${fs * (o.big ? 1.15 : 1)}px "DM Sans", sans-serif`;
        const tw = c.measureText(o.text).width;
        const w = Math.max(L.w * (o.big ? 0.6 : 0.26) * k, tw + fs * 2.6), h = fs * (o.big ? 3 : 2.4);
        const tough = clamp(o.max / 30, 0, 1);
        c.fillStyle = 'rgba(18,14,42,0.3)'; c.beginPath(); c.ellipse(0, h * 0.75, w * 0.45, h * 0.18, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = INK; rr(c, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, h / 2); c.fill();
        c.beginPath(); c.moveTo(-w * 0.1, h / 2); c.lineTo(-w * 0.18, h / 2 + h * 0.4); c.lineTo(w * 0.02, h / 2); c.fill();
        c.fillStyle = o.big ? '#FFE14D' : `rgb(255,${Math.round(255 - tough * 50)},${Math.round(255 - tough * 60)})`; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill();
        c.beginPath(); c.moveTo(-w * 0.1 + 3, h / 2 - 2); c.lineTo(-w * 0.16, h / 2 + h * 0.3); c.lineTo(w * 0.0, h / 2 - 2); c.fill();
        c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(o.text, fs * 0.6, 1);
        badge(c, -w / 2 + fs * 0.9, 0, o.hp, o.big ? '#E8434F' : '#FF4F8B', fs * (o.big ? 1.1 : 1));
      }
      c.restore();
    }
    // her answers: little speech bubbles flying up the table
    for (const sh of S.shots) {
      const k = P.k(sh.y), x = P.x(sh.x, sh.y), y = P.y(sh.y), r = clamp(L.w / 70, 5, 10) * k;
      c.fillStyle = '#FFFFFF'; c.strokeStyle = INK; c.lineWidth = 2;
      rr(c, x - r * 1.3, y - r, r * 2.6, r * 2, r); c.fill(); c.stroke();
      c.fillStyle = '#FF4F8B'; c.fillRect(x - r * 0.7, y - r * 0.15, r * 1.4, r * 0.3);
    }
    // Zoë, presenting from the near end
    if (!P3) {
      const zs = clamp(L.h / 6.2, 44, 120);
      const zx = P.x(S.px, 0.95), zy = P.y(0.95) + zs * 0.12;
      c.fillStyle = 'rgba(18,14,42,0.35)'; c.beginPath(); c.ellipse(zx, zy + zs * 0.3, zs * 0.3, zs * 0.08, 0, 0, Math.PI * 2); c.fill();
      OH.R.drawFigure(c, OH.ZOE.look, zx, zy, zs, { walk: Math.abs(S.tx - S.px) > 0.01, phase: S.rt * 10, fy: -1, fx: 1, t: S.rt, id: 42 });
    }
    // pops
    for (const p of S.pops) {
      const a = (S.rt - p.t0) / 1.2;
      c.save(); c.globalAlpha = a > 0.7 ? (1 - a) / 0.3 : 1;
      const f = base * P.k(p.y) * (p.big ? 1.8 : 1.2) * (p.big ? easeOutBack(clamp(a * 5, 0, 1)) : 1);
      c.font = `italic 900 ${f}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = Math.max(3, f * 0.2); c.strokeStyle = INK;
      const y = P.y(p.y) - easeOut(Math.min(1, a * 1.5)) * L.h * 0.06;
      c.strokeText(p.text, P.x(p.x, p.y), y); c.fillStyle = p.col; c.fillText(p.text, P.x(p.x, p.y), y);
      c.restore();
    }
    c.restore();
    if (S.countdown > 0) {
      const n = Math.ceil(S.countdown / 0.75);
      c.font = `italic 900 ${clamp(L.h / 6, 40, 130)}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 10; c.strokeStyle = INK; c.fillStyle = '#FFE14D';
      const txt = n > 2 ? 'Ready' : n === 2 ? 'Set' : 'Pitch!';
      c.strokeText(txt, d.w / 2, L.y + L.h * 0.5); c.fillText(txt, d.w / 2, L.y + L.h * 0.5);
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
