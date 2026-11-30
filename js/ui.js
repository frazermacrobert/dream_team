/* OFFICE HOURS: the flow of a level, the board and panel layout, building, rounds and screens */
(function () {
  const OH = window.OH;
  const { fmtTime, clamp, dist, lerp } = OH;
  const CFG = OH.CFG, I = OH.INTERVENTIONS;
  const $ = (id) => document.getElementById(id);

  const SVG = (inner, sw) => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${sw || 2.2}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const ICON = {
    pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/></svg>',
    star: (on) => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 16.9l-5.6 3 1.1-6.3L2.9 9.2l6.3-.9z" fill="${on ? '#FFB800' : 'none'}" stroke="${on ? '#C98A00' : '#3B3F6B'}" stroke-width="1.6"/></svg>`,
    lock: SVG('<path d="M7 10V7.5a5 5 0 0110 0V10"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#fff"/>'),
    poster: SVG('<rect x="5" y="3" width="14" height="11" rx="2" fill="#fff"/><path d="M12 14v7M8 21h8"/>'),
    screen: SVG('<rect x="2.5" y="4" width="19" height="12" rx="2"/><path d="M8 20h8M12 16v4M6.5 8.5h6M6.5 11.5h4"/>'),
    note: SVG('<path d="M5 4h14v11l-5 5H5z" fill="#fff"/><path d="M14 20v-5h5"/>'),
    champ: SVG('<circle cx="11" cy="7.5" r="3.6" fill="#fff"/><path d="M3.5 21.5c0-4.4 3.3-7.5 7.5-7.5s7.5 3.1 7.5 7.5z" fill="#fff"/><path d="M19 2.5l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1L16 4.7l2.1-.3z" fill="#fff" stroke-width="1"/>'),
    wall: SVG('<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21l2-4M16 21l-2-4"/><path d="M8 8.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7L5.5 10.3l1.7-.2z" fill="#fff" stroke-width="1"/><path d="M13 9h4M13 12h3"/>'),
    huddle: SVG('<circle cx="6" cy="9" r="2.6" fill="#fff"/><circle cx="12" cy="7" r="2.6" fill="#fff"/><circle cx="18" cy="9" r="2.6" fill="#fff"/><path d="M2 19c0-3 2-5 4-5s4 2 4 5M8 17c0-3 2-5 4-5s4 2 4 5M14 19c0-3 2-5 4-5s4 2 4 5"/>'),
    soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="#120E2A"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="#120E2A" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="#120E2A"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="#E8434F" stroke-width="2.4" stroke-linecap="round"/></svg>',
    alert: SVG('<path d="M12 3.5l9.5 16.5h-19z" fill="#fff"/><path d="M12 10v4.5M12 17.4v.1" stroke="#120E2A"/>'),
    fine: SVG('<circle cx="12" cy="12" r="9.5" fill="#fff"/><path d="M14.8 8.6a2.8 2.8 0 00-4.8 2V16M8.2 12.6h4.6M8.2 16h7.4" stroke="#120E2A"/>'),
    shame: SVG('<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21l2-4M16 21l-2-4M8.5 7.5l7 6M15.5 7.5l-7 6"/>'),
    learn: SVG('<rect x="2.5" y="4" width="19" height="12" rx="2"/><path d="M10 7.5l4.5 2.5L10 12.5z" fill="#fff"/><path d="M8 20h8M12 16v4"/>'),
    turtle: '<svg viewBox="0 0 24 24"><ellipse cx="11" cy="13" rx="7" ry="5" fill="#33CC8C" stroke="#120E2A" stroke-width="1.6"/><path d="M6.5 12.5l2.2-3.2h4.6l2.2 3.2-2.2 3.2H8.7z" fill="none" stroke="#120E2A" stroke-width="1.2"/><circle cx="19.5" cy="11.5" r="2.6" fill="#33CC8C" stroke="#120E2A" stroke-width="1.6"/><circle cx="20.2" cy="11" r=".6" fill="#120E2A"/><path d="M6 17.5v2M15 17.5v2" stroke="#120E2A" stroke-width="2" stroke-linecap="round"/></svg>',
    zoomout: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="#120E2A" stroke-width="2.2"/><path d="M15.5 15.5l5 5M7.5 10.5h6" stroke="#120E2A" stroke-width="2.2" stroke-linecap="round"/></svg>',
    nudge: SVG('<path d="M3 10v4h3l8 5V5L6 10z" fill="#fff"/><path d="M17 9a4 4 0 010 6M19.5 6.5a8 8 0 010 11"/>'),
    coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#FFB800" stroke="#C98A00" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#FFE08A" stroke-width="2"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 22s-7-7.2-7-12.2A7 7 0 0119 9.8C19 14.8 12 22 12 22z" fill="#E8434F" stroke="#120E2A" stroke-width="1.6"/><circle cx="12" cy="9.8" r="2.8" fill="#fff"/></svg>',
    x: SVG('<path d="M7 7l10 10M17 7L7 17"/>', 3),
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const iconFor = (k) => ICON[I[k].icon] || ICON.lock;
  const FAMCOL = OH.R.FAMCOL;

  const UI = (OH.UI = { hover: null, hoverLabel: null });
  let phase = 'start';
  let L = null, W = null, P = null, day1 = null, G = null;
  let round = 0;
  let progress = OH.store.get('oh.v4', null) || { stars: 0, best: 0, plays: 0, seenDay1: false, bank: 0 };
  const save = () => OH.store.set('oh.v4', progress);
  let presenter = OH.store.get('oh.presenter', false);
  let rotateDismissed = false;
  let dockMode = 'bottom';
  let sel = null; // selected build option (touch: first tap selects, second places)
  UI.phase = () => phase;
  UI.world = () => W;
  UI.level = () => L;

  // ---------- init ----------
  UI.init = function () {
    $('btnPause').innerHTML = ICON.pause;
    $('hudBudget').querySelector('.pi').innerHTML = ICON.coin;
    $('btnPause').onclick = openPause;
    $('btnResume').onclick = closePause;
    $('btnRestart').onclick = () => { closePause(); startLevel(); };
    $('btnQuit').onclick = () => { closePause(); UI.showStart(); };
    $('btnSpeed').onclick = cycleSpeed;
    $('btnSlow').innerHTML = ICON.turtle; $('btnSlow').onclick = toggleSlow;
    $('btnZoomReset').innerHTML = ICON.zoomout; $('btnZoomReset').onclick = () => UI.resetZoom && UI.resetZoom();
    $('btnReset').onclick = () => {
      const b = $('btnReset');
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to wipe your stars'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset progress'; }, 3000); return; }
      delete b.dataset.armed; b.textContent = 'Reset progress';
      progress = { stars: 0, best: 0, plays: 0, seenDay1: false, bank: 0 }; save(); UI.showStart();
    };
    $('btnRotateOk').onclick = () => { rotateDismissed = true; checkRotate(); };
    $('howto').innerHTML = `
      <div><b>Watch day one</b>See where screens get left open. Each one drops a pin.</div>
      <div><b>Build</b>Before each round, tap a + spot to place something. Coins come from things that work.</div>
      <div><b>Nudge</b>Once a round, tap someone who walks off with an orange screen. Your plan does the rest.</div>
      <div><b>Stars</b>Fewer open screens and more habits than day one. Unspent coins earn a bonus if you pass.</div>`;
    bindInput();
    const sIcon = () => { const i = OH.Audio.enabled() ? ICON.soundOn : ICON.soundOff; $('btnSound').innerHTML = i; $('btnSoundStart').innerHTML = i; };
    sIcon();
    $('btnSound').onclick = $('btnSoundStart').onclick = (ev) => { ev.stopPropagation(); OH.Audio.toggle(); sIcon(); soundForPhase(); };
    UI.sIcon = sIcon;
    const wake = () => { OH.Audio.unlock(); soundForPhase(); };
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('keydown', (e) => { wake(); if ((e.key === 'm' || e.key === 'M') && phase !== 'pitch') { OH.Audio.toggle(); sIcon(); soundForPhase(); } }, true);
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.btn, .flr, .packbtn')) OH.Audio.click(); }, true);
    window.addEventListener('resize', () => { UI.layout(); checkRotate(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { UI.layout(); checkRotate(); }, 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden && (phase === 'observe' || phase === 'live')) openPause(); });
    UI.showStart();
    checkRotate();
  };

  const compact = () => window.innerHeight <= 560;

  // The board always shows the whole office. A panel sits beside or below it, never over it.
  UI.layout = function () {
    const w = window.innerWidth, h = window.innerHeight;
    const hudH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 64;
    let area = { x: 0, y: 0, w, h };
    const dock = $('dock');
    if (L && phase !== 'start' && phase !== 'pitch') {
      const sz = OH.Scene.size(L.map), mw = sz.w, mh = sz.h;
      const dockB = compact() ? 110 : 150, dockR = compact() ? 232 : Math.min(400, w * 0.3);
      const sB = Math.min((w - 16) / mw, (h - hudH - dockB - 16) / mh);
      const sR = Math.min((w - 24 - dockR) / mw, (h - hudH - 12) / mh);
      dockMode = sB >= sR ? 'bottom' : 'right';
      if (dockMode === 'bottom') {
        const bh = Math.max(dockB, h - hudH - 16 - sB * mh);
        area = { x: 8, y: hudH + 4, w: w - 16, h: h - hudH - bh - 12 };
        Object.assign(dock.style, { left: '8px', right: '8px', top: 'auto', bottom: '8px', width: 'auto', height: Math.min(bh, compact() ? 120 : 190) + 'px' });
      } else {
        area = { x: 8, y: hudH + 4, w: w - dockR - 24, h: h - hudH - 12 };
        Object.assign(dock.style, { left: 'auto', right: '8px', top: hudH + 4 + 'px', bottom: '8px', width: dockR + 'px', height: 'auto' });
      }
      document.body.dataset.dock = dockMode;
    }
    OH.R.resize(w, h, area);
    if ($('ring') && !$('ring').classList.contains('hidden') && P && P.ringSlot) placeRing(P.ringSlot);
  };
  function wholeMap(Wd) {
    const a = OH.R.area || { w: window.innerWidth, h: window.innerHeight };
    // frame the room itself: the outer bottom wall is cropped away
    const map = Wd.map, asp = a.h / Math.max(1, a.w);
    const fx = -0.1, fy = 0, fw = map.w + 0.2, fh = map.h - 0.62;
    let w = fw, h = fh;
    if (h / w < asp) h = w * asp; else w = h / asp;
    return { x: fx + fw / 2 - w / 2, y: fy + fh / 2 - h / 2, w, h };
  }
  function checkRotate() {
    const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 760;
    $('rotate').classList.toggle('hidden', !portrait || rotateDismissed);
  }

  // ---------- start ----------
  UI.showStart = function () {
    if (OH.Pitch) OH.Pitch.stop();
    ['scrPause', 'scrScore', 'scrPitch'].forEach((id) => $(id).classList.add('hidden'));
    L = null; W = null; P = null; G = null; OH.Sim.G = null;
    setPhase('start');
    startAttract();
    $('scrStart').classList.remove('hidden');
    const t = $('tower');
    t.innerHTML = '<div class="roof">The Meridian</div>' + OH.FLOORS.map((F) => {
      const stars = [0, 1, 2].map((k) => ICON.star(k < progress.stars)).join('');
      return `<button class="flr ${F.soon ? 'locked' : ''}" data-id="${F.id}">
        ${!F.soon && !progress.plays ? '<span class="new">Play this</span>' : ''}
        <span class="fn">${F.floor}</span>
        <span class="fx"><b>${F.title}</b><span>${F.soon ? 'Coming soon. ' + F.line : 'Level 1. ' + F.line}</span></span>
        ${F.soon ? `<span class="ti">${ICON.lock}</span>` : `<span class="stars">${stars}</span>`}
      </button>`;
    }).join('') + `<label class="pres"><input type="checkbox" id="presToggle" ${presenter ? 'checked' : ''}/> <span><b>Presenter mode</b> Same day every time. N moves on, Space pauses, F changes speed.</span></label><div class="base"></div>`;
    t.querySelectorAll('.flr').forEach((b) => b.addEventListener('click', () => {
      if (b.classList.contains('locked')) { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; }
      startLevel();
    }));
    $('presToggle').onchange = (e) => { presenter = e.target.checked; OH.store.set('oh.presenter', presenter); };
  };

  function soundForPhase() {
    if (!OH.Audio) return;
    OH.Audio.room(['intro', 'observe', 'live'].includes(phase));
    OH.Audio.music(['start', 'summary', 'build', 'score', 'reveal'].includes(phase));
  }
  // the start screen: day one plays quietly behind the title
  function startAttract() {
    const La = OH.Sim.newLevel(Object.assign({}, OH.LEVELS[0]));
    W = OH.Sim.startDay(La, 'observe');
    W.attract = true;
    W.t = 600; // start mid-morning, when people are about
  }
  function setPhase(p) {
    phase = p;
    setTimeout(soundForPhase, 0);
    document.body.dataset.phase = p;
    const playing = p !== 'start' && p !== 'pitch';
    $('hud').classList.toggle('hidden', !playing);
    $('dock').classList.toggle('hidden', !playing || p === 'score');
    $('presHint').classList.toggle('hidden', !presenter || !playing);
    closeRing();
    hudShow();
    UI.layout();
  }
  function hudShow() {
    const on = (id, v) => $(id).classList.toggle('on', !!v);
    on('hudClock', phase === 'observe' || phase === 'live');
    on('hudBudget', phase === 'build' || phase === 'live' || phase === 'summary');
    on('btnSpeed', phase === 'observe' || phase === 'live');
    on('btnSlow', phase === 'observe' || phase === 'live');
    if (G) speedUI();
    const R = CFG.ROUNDS;
    const names = { intro: ['Floor 4', 'Meet the team'], observe: ['Day one', 'Just watch'], summary: ['Day one', 'What happened'], build: ['Day two', 'Build for ' + R[round].name.toLowerCase()], live: ['Day two', R[round].name], score: ['Day two', 'Results'], reveal: ['Day two', 'Results'] };
    const n = names[phase];
    if (n) { $('hudPhase').textContent = n[0]; $('hudSub').textContent = n[1]; }
  }

  // ---------- the level ----------
  function seedFor() {
    const pool = OH.LEVELS[0].seeds || [OH.LEVELS[0].seed];
    if (presenter) return pool[0];
    return pool[(progress.plays - 1 + pool.length) % pool.length];
  }
  function startLevel() {
    { const cb = document.getElementById('cmp'); if (cb) cb.remove(); }
    if (UI.resetZoom) UI.resetZoom();
    $('scrStart').classList.add('hidden');
    ['scrScore', 'scrPitch'].forEach((id) => $(id).classList.add('hidden'));
    if (OH.Pitch) OH.Pitch.stop();
    progress.plays++; save();
    L = OH.Sim.newLevel(Object.assign({}, OH.LEVELS[0], { seed: seedFor() }));
    day1 = null; round = 0; UI.shown = {}; UI.insights = [];
    L.carried = (progress.habits || []).slice();
    if (presenter || !progress.seenDay1) beginIntro(); else beginObserve(false);
  }

  // tools you can use in a round
  function available(r) {
    const tier = presenter ? 0 : Math.min(2, progress.stars | 0);
    return [].concat(...CFG.UNLOCK.slice(0, Math.max(r, tier) + 1));
  }
  function habitBoard() {
    const carried = new Set(L.carried || []);
    return { x: 7.3, w: 3.55, people: L.people.map((p) => ({ name: p.first, look: p.look, on: carried.has(p.id) || (G && G.mode === 'live' && G.ctx.habit.has(p.id)) })) };
  }

  // ---------- cold open: one person, one nudge ----------
  let intro = null;
  function beginIntro() {
    const pp = L.people.find((p) => p.desk.side > 0 && p.desk.x === 8) || L.people[0];
    for (const d of L.map.desks) d.screen = d === pp.desk ? 'active' : 'off';
    const e = { id: pp.id, P: pp, first: pp.first, look: pp.look, desk: pp.desk, x: pp.desk.sx + 0.5, y: pp.desk.sy + 0.5, mode: 'do', state: 'desk', present: true, fx: 1, fy: -1, walkPhase: 0, hitFlash: -9, path: [] };
    W = { L, map: L.map, S: L.def, t: 560, rt: 0, mode: 'intro', people: [e], plan: [], fx: [], floats: [], glow: {}, live: [], pins: [], focus: { x: e.x, y: e.y - 0.6, k: 1 } };
    intro = { t: 0, stage: 'sit', e };
    setPhase('intro');
    dock(`<div class="dk-main"><div class="dk-k">Floor 4, Product and Design</div><h3>This is ${e.first}</h3><p>Busy morning. Keep an eye on the screen.</p></div>`);
    UI.primary = () => { if (intro.stage === 'walk') introNudge(); else if (intro.stage === 'done') $('dkGo').click(); };
  }
  function introFrame(dt) {
    if (!intro) return;
    W.rt += dt; intro.t += dt;
    const e = intro.e;
    if (intro.stage === 'sit' && intro.t > 1.8) {
      intro.stage = 'walk';
      e.desk.screen = 'unlocked'; OH.Audio.unlock2();
      W.fx.push({ type: 'unlock', x: e.desk.x + 0.5, y: e.desk.y + 0.5, t0: W.rt });
      e.path = (OH.astar(L.map, e.desk.sx, e.desk.sy, 5, 3) || []).slice(0, 3);
      e.mode = 'walk'; e.hint = true;
      e.say = { text: 'Back in two.', t0: W.rt, dur: 1.6 };
      W.live = [{ e, t0: 0, until: 1e9 }];
      dock(`<div class="dk-main"><div class="dk-k">The moment</div><h3>${e.first} left the screen unlocked</h3><p>Anyone walking past could read it. <b>Tap ${e.first}</b> to send a nudge.</p></div>`);
    }
    if (e.path.length) {
      let step = (intro.stage === 'back' ? 2.2 : 0.9) * dt;
      while (step > 0 && e.path.length) {
        const n = e.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
        if (d <= step) { e.x = tx; e.y = ty; step -= d; e.path.shift(); } else { e.x += (dx / d) * step; e.y += (dy / d) * step; if (Math.abs(dx) > 0.01) e.fx = dx > 0 ? 1 : -1; e.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : e.fy; step = 0; }
      }
      e.walkPhase += dt * 9; e.mode = 'walk';
    } else if (e.mode === 'walk') {
      e.mode = 'do';
      if (intro.stage === 'back') {
        intro.stage = 'done';
        e.x = e.desk.sx + 0.5; e.y = e.desk.sy + 0.5; e.fy = -1;
        e.desk.screen = 'locked'; OH.Audio.lock();
        W.fx.push({ type: 'lock', x: e.desk.x + 0.5, y: e.desk.y + 0.5, t0: W.rt });
        e.say = { text: 'Locked. Thanks!', t0: W.rt, dur: 2 }; e.mood = 'happy'; e.moodUntil = W.rt + 3;
        dock(`<div class="dk-main"><div class="dk-k">That's a nudge</div><h3>The right prompt, at the right moment</h3><p>Now watch a whole day on this floor and see where it goes wrong.</p></div>
          <div class="dk-act"><button class="btn hot" id="dkGo"><kbd>N</kbd> Watch day one</button></div>`);
        $('dkGo').onclick = () => beginObserve(true);
      }
    }
  }
  function introNudge() {
    if (!intro || intro.stage !== 'walk') return false;
    const e = intro.e;
    intro.stage = 'back';
    W.live = []; e.hint = false; e.hitFlash = W.rt;
    W.fx.push({ type: 'catch', x: e.x, y: e.y, t0: W.rt });
    W.fx.push({ type: 'coin', x: e.x, y: e.y - 0.6, t0: W.rt, n: 3 }); OH.Audio.nudge(); setTimeout(OH.Audio.coin, 120);
    e.say = { text: 'Oops! Going back.', t0: W.rt, dur: 1.6 }; e.mood = 'worried'; e.moodUntil = W.rt + 1.3;
    e.path = OH.astar(L.map, Math.floor(e.x), Math.floor(e.y), e.desk.sx, e.desk.sy) || [];
    e.mode = 'walk';
    dock(`<div class="dk-main"><div class="dk-k">Nice</div><h3>${e.first} heads back to lock up</h3><p>Coins come from things that work.</p></div>`);
    return true;
  }
  function introTap(sx, sy) {
    if (!intro || intro.stage !== 'walk') return false;
    const e = intro.e;
    const p = OH.R.screenOf(e.x, e.y, 0.7);
    if (Math.hypot(p.x - sx, p.y - sy) > Math.max(80, OH.R.view().s * 1.2)) return false;
    return introNudge();
  }

  // ---------- day one ----------
  function beginObserve(fromIntro) {
    const focus = W && W.focus ? Object.assign({}, W.focus) : null;
    intro = null;
    G = W = OH.Sim.startDay(L, 'observe', { presenter });
    W.hold = true;
    setPhase('observe');
    if (fromIntro) { W.focus = focus; W.hold = false; observeDock(); return; }
    const again = progress.seenDay1 && !presenter;
    dock(`<div class="dk-main">
        <div class="dk-k">Floor 4, Level 1</div>
        <h3>Day one: just watch</h3>
        <p>Six people should <b>lock their screens</b> when they leave their desks. Watch a normal day and see where it goes wrong.</p>
      </div>
      <div class="dk-act">
        ${again ? '<button class="btn ghost-d" id="dkSkip">Skip to the results</button>' : ''}
        <button class="btn hot" id="dkGo"><kbd>N</kbd> Start the day</button>
      </div>`);
    $('dkGo').onclick = () => { W.hold = false; observeDock(); };
    UI.shown.replay = true;
    if ($('dkSkip')) $('dkSkip').onclick = () => { W.hold = false; OH.Sim.skip(); };
    UI.primary = () => $('dkGo') && $('dkGo').click();
  }
  function observeDock() {
    dock(`${tracker('observe')}<div class="dk-main"><div class="feed" id="dkFeed"></div></div>`);
    feedReset();
    feed('Watching. A pin drops wherever a screen is left open.', 'info');
    if (OH.Scene.is3d && !UI.shown.zoomTip) { UI.shown.zoomTip = 1; feed('Pinch or scroll to look closer. The turtle slows everyone down.', 'tip'); }
    UI.primary = () => OH.Sim.skip();
  }
  function endObserve() {
    day1 = OH.Sim.commitDay(L, W);
    progress.seenDay1 = true; save();
    beginSummary();
  }
  function beginSummary() {
    setPhase('summary');
    const sum = OH.Sim.summary(L, day1.incidents);
    W.hot = OH.Sim.hotspots(L, day1.incidents);
    W.people = [];
    // effects from a skipped day would freeze in place once the clock stops
    W.fx = []; W.floats = [];
    const names = sum.top.slice(0, 2).map(([id, n]) => `${L.people[+id].first} (${n})`);
    dock(`<div class="dk-main">
        <div class="dk-k">End of day one</div>
        <div class="dk-big"><b>${sum.n}</b><span>screens left open</span></div>
        <p>${cap(sum.lines.join(', '))}. Most often: ${names.join(' and ')}.</p>
        ${OH.Scene.is3d ? '<p class="shape-key">The lines are today\'s walks. <b>Coral</b> ones left a screen open.</p>' : ''}
      </div>
      ${tracker('summary')}
      <div class="dk-act"><button class="btn hot" id="dkGo"><kbd>N</kbd> Plan day two</button></div>`);
    $('dkGo').onclick = () => startDayTwo();
    UI.primary = () => $('dkGo').click();
    hud();
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- day two: build, then play, three times ----------
  function startDayTwo() {
    G = OH.Sim.startDay(L, 'live', { presenter });
    G.hold = true;
    round = 0;
    beginBuild();
  }

  function beginBuild() {
    const r = round;
    P = {
      L, map: L.map, S: L.def, t: r === 0 ? 505 : OH.Sim.roundStart(r), rt: G.rt, mode: 'build', plan: L.plan, slots: L.slots,
      hot: OH.Sim.hotspots(L, day1.incidents, r), ghostPins: pinsFor(r), fx: G.fx, floats: G.floats, glow: G.glow,
      people: r === 0 ? [] : G.people, champ: G.champ, wallStars: G.wallStars, traits: true, round: r,
      zoe: P && P.zoe ? P.zoe : { x: 8.5, y: 5.5, path: [], fx: 1, fy: 1, walkPhase: 0, moving: false },
    };
    W = P;
    setPhase('build');
    buildDock();
    hud();
  }
  function pinsFor(r) {
    const by = {};
    for (const p of day1.pins) { if (p.round !== r) continue; const k = p.x + ',' + p.y; by[k] = by[k] || { x: p.x, y: p.y, n: 0 }; by[k].n++; }
    return Object.values(by);
  }
  function buildDock() {
    const r = round, R = CFG.ROUNDS[r];
    const hot = OH.Sim.hotspots(L, day1.incidents, r);
    const topDest = Object.entries(hot.dests).sort((a, b) => b[1] - a[1])[0];
    const destName = { kitchen: 'the kitchen', lift: 'the lifts', printer: 'the printer', meeting: 'the meeting room' };
    const prev = r > 0 ? G.ctx.open[r - 1] : null;
    const prevDay1 = r > 0 ? day1.open[r - 1] : null;
    const first = r === 0;
    const tw = [['Fresh start', 'people are a little more careful'], ['Pizza at 12:30', 'everyone gets up at once'], ['4pm deadline', 'everyone rushes']][r];
    dock(`${tracker('build')}
      <div class="dk-main" id="dkInfo">
        ${r > 0 && UI.insights && UI.insights.length ? insightHTML(UI.insights[UI.insights.length - 1], true) : ''}
        <div class="dk-line"><span class="chip twist c${r}">${tw[0]}</span><span>${tw[1]}.</span>
          ${hot.n ? `<span class="chip pinc">${ICON.pin}${hot.n} last time${topDest ? `, ${destName[topDest[0]].replace('the ', '')}` : ''}</span>` : ''}</div>
        ${whoList(r)}
        ${newTools(r)}
        ${first && !UI.shown.buildHint ? '<div class="dk-hint">Tap a <b>+</b> or a desk to build</div>' : ''}
      </div>
      <div class="dk-act">
        <button class="btn hot" id="dkGo"><kbd>N</kbd> Start ${R.name.toLowerCase()}</button>
      </div>`);
    if (first) UI.shown.buildHint = 1;
    // tap a name to go straight to their desk
    document.querySelectorAll('#dkInfo .who-c').forEach((b) => { b.onclick = () => { const sl = L.slots.find((q) => q.id === 'desk-' + L.people[+b.dataset.p].desk.i); if (sl) openRing(sl); }; });
    $('dkGo').onclick = () => beginRound();
    UI.primary = () => $('dkGo').click();
  }
  // who left screens open at this time of day last time, so a desk note goes to the right person
  function openCounts(r) {
    const by = {};
    for (const p of day1.pins) { if (p.person == null) continue; const q = (by[p.person] = by[p.person] || { id: p.person, now: 0, all: 0 }); q.all++; if (p.round === r) q.now++; }
    return Object.values(by).sort((a, b) => b.now - a.now || b.all - a.all);
  }
  function whoList(r) {
    const list = openCounts(r).filter((q) => q.all > 0).slice(0, compact() ? 3 : 5);
    if (!list.length) return '';
    const when = ['this morning', 'at lunch', 'this afternoon'][r];
    return `<div class="who"><span class="who-l">Left open ${when} last time</span>${list.map((q) => {
      const pp = L.people[q.id], noted = L.plan.some((p) => p.k === 'note' && p.slot === 'desk-' + pp.desk.i);
      return `<button class="who-c ${q.now ? '' : 'quiet'} ${noted ? 'noted' : ''}" data-p="${q.id}" title="${pp.first}, ${pp.A.label.toLowerCase()}: ${q.all} on day one, ${q.now} ${when}">${pp.first}<b>${q.now}</b>${noted ? ICON.check : ''}</button>`;
    }).join('')}</div>`;
  }
  function personCard(pp) {
    const q = openCounts(round).find((x) => x.id === pp.id) || { now: 0, all: 0 };
    const when = ['this morning', 'at lunch', 'this afternoon'][round];
    return `<div class="dk-k">${pp.first}'s desk</div><h3>${pp.first} <em class="arch">${pp.A.label}</em></h3><p>${pp.A.note} Left their screen open <b>${q.all} time${q.all === 1 ? '' : 's'}</b> on day one, <b>${q.now}</b> ${when}.</p>`;
  }
  function newTools(r) {
    const now = available(r), before = r > 0 ? available(r - 1) : [];
    const fresh = now.filter((k) => !before.includes(k) && k !== 'nudges');
    if (!fresh.length || (r === 0 && !presenter && (progress.stars | 0) > 0)) return '';
    return `<div class="dk-new"><span>New</span>${fresh.map((k) => `<em><span class="fdot" style="--fc:${FAMCOL[I[k].fam]}">${iconFor(k)}</span>${I[k].name}</em>`).join('')}</div>`;
  }
  function infoDock(opt, slot) {
    if (P) P.preview = opt && !opt.remove && !opt.locked ? { k: opt.k, slot: slot.id } : null;
    const box = $('dkInfo'); if (!box) return;
    if (!opt) { buildDock(); return; }
    const D = I[opt.k];
    const placed = opt.remove;
    box.innerHTML = placed
      ? `<div class="dk-k">${slot.label}</div><h3><span class="fdot" style="--fc:${FAMCOL[D.fam]}">${iconFor(opt.k)}</span>${D.name}</h3><p>${D.d}</p><p class="dk-small">${opt.locked ? 'Placed in an earlier round. It stays.' : `Tap again to remove it and get ${D.cost} back.`}</p>`
      : (slot.type === 'desk' ? (() => { const pp = L.people.find((q) => q.desk.i === slot.desk); return pp ? personCard(pp) : ''; })() : '') + `<div class="dk-k">${OH.FAMILIES[D.fam].name}</div><h3><span class="fdot" style="--fc:${FAMCOL[D.fam]}">${iconFor(opt.k)}</span>${D.name} <em class="cost">${ICON.coin}${D.cost}</em></h3><p>${D.d}</p>${D.cost > L.budget ? '<p class="dk-small warn">Not enough coins yet.</p>' : '<p class="dk-small">Tap again to place it.</p>'}`;
  }

  function beginRound() {
    closeRing();
    for (const p of L.plan) delete p.born;
    if (round > 0) OH.Sim.nextRound();
    else { OH.Sim.refreshPlan(); G.hold = false; }
    G.ghostPins = pinsFor(round);
    W = G;
    setPhase('live');
    const R = CFG.ROUNDS[round];
    holdFor(1100);
    stamp(R.name, ['Fresh start', 'Pizza at 12:30', 'The 4pm deadline'][round], ['#2F6BFF', '#FF8A1A', '#E8434F'][round], 1100);
    OH.Audio.round();
    liveDock();
    hud();
  }
  function liveDock() {
    dock(`${tracker('live')}<div class="dk-main live"><div class="dk-nudge" id="dkNudge"></div><div class="feed" id="dkFeed"></div></div>`);
    feedReset();
    if (!UI.shown.liveTip) feed('You have <b>one nudge</b> this round. Tap someone who walks off with an <b>orange</b> screen.', 'tip');
    UI.shown.liveTip = 1;
    UI.primary = () => OH.Sim.skip();
    nudgeWidget(true);
  }

  // round tracker: morning, lunch, afternoon against day one
  function tracker(mode) {
    return `<div class="trk">${CFG.ROUNDS.map((R, i) => {
      const d1 = day1 ? day1.open[i] : (G && G.mode === 'observe' ? G.ctx.open[i] : 0);
      let state = '', now = '';
      if (mode === 'observe') { state = G && G.round === i ? 'cur' : ''; now = ''; }
      else if (mode === 'build' || mode === 'live') {
        if (i < round) { const o = G.ctx.open[i]; state = o < d1 ? 'won' : 'done'; now = String(o); }
        else if (i === round) { state = 'cur'; now = mode === 'live' ? String(G.ctx.open[i]) : ''; }
      }
      return `<div class="trk-r ${state}" data-i="${i}"><span class="trk-n">${R.name}</span><span class="trk-v"><b class="trk-now">${now}</b><small>${mode === 'observe' ? '' : 'vs '}<i class="trk-d1">${mode === 'observe' ? (G ? G.ctx.open[i] : 0) : d1}</i></small></span></div>`;
    }).join('')}</div>`;
  }
  function refreshTracker() {
    const t = document.querySelector('#dock .trk'); if (!t || !G) return;
    t.querySelectorAll('.trk-r').forEach((el, i) => {
      if (phase === 'observe') { el.querySelector('.trk-d1').textContent = G.ctx.open[i]; el.classList.toggle('cur', OH.Sim.roundOf(G.t) === i); }
      if (phase === 'live' && i === round) el.querySelector('.trk-now').textContent = G.ctx.open[i];
    });
  }
  let nudgeKey = '';
  function nudgeWidget(force) {
    const box = $('dkNudge'); if (!box || !G) return;
    const N = G.ctx.nudge;
    const champ = L.plan.some((p) => p.k === 'champion' && p.round <= round);
    const key = N.n + '|' + N.max + champ;
    if (!force && key === nudgeKey) return;
    nudgeKey = key;
    let html = '';
    for (let i = 0; i < N.max; i++) {
      const full = i < N.n;
      html += `<span class="nc ${full ? 'full' : ''} ${champ ? 'champ' : ''}" style="--f:${full ? 1 : 0}">${ICON.nudge}</span>`;
    }
    box.innerHTML = `<span class="nc-l">${N.n ? 'Your nudge' : 'Nudge used'}</span>${html}<span class="nc-t">${N.n ? 'One a round. Pick your moment.' : 'Back next round.'}</span>`;
  }

  // the feed: the last few things that happened, newest first, so nothing scrolls past unread
  let feedItems = [];
  function feedReset() { feedItems = []; }
  function feed(html, kind) {
    const box = $('dkFeed'); if (!box) return;
    const t = G && (phase === 'observe' || phase === 'live') ? fmtClock(G.t) : '';
    feedItems.unshift({ html, kind: kind || 'info', t, id: Math.random() });
    const max = compact() ? 2 : 3;
    feedItems = feedItems.slice(0, max);
    box.innerHTML = feedItems.map((f, i) => `<div class="fd ${f.kind} ${i === 0 ? 'new' : ''}" style="--age:${i}">${f.t && f.kind !== 'tip' ? `<span class="fd-t">${f.t}</span>` : ''}<span class="fd-x">${f.html}</span></div>`).join('');
  }
  const fmtClock = (t) => { const h = Math.floor(t / 60), m = Math.floor(t % 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  function dock(html) {
    const d = $('dock');
    d.innerHTML = html;
    d.classList.remove('hidden');
    d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
  }

  // ---------- building ----------
  function buyPack() {
    if (phase !== 'build') return;
    const packs = L.plan.filter((p) => p.k === 'nudges').length;
    if (L.budget < I.nudges.cost || packs >= 2) { $('dkPack').classList.add('shake'); setTimeout(() => $('dkPack') && $('dkPack').classList.remove('shake'), 400); return; }
    L.budget -= I.nudges.cost; OH.Audio.spend();
    L.plan.push({ k: 'nudges', slot: null, round });
    G.fx.push({ type: 'coinSpend', x: P.zoe.x, y: P.zoe.y - 1, t0: G.rt, n: I.nudges.cost });
    hud(); renderOwned(); buildDock();
  }

  function openRing(slot) {
    if (phase !== 'build') return;
    P.ringSlot = slot;
    sel = null;
    // Zoë walks over: a bit of character, never something you wait for
    const z = P.zoe;
    const tgt = nearestWalk(slot.x, slot.y);
    if (tgt) { const p = OH.astar(L.map, Math.floor(z.x), Math.floor(z.y), tgt.x, tgt.y); if (p) z.path = p; }
    const placed = L.plan.find((p) => p.slot === slot.id);
    let opts;
    if (placed && placed.k === 'screen' && placed.round !== round) opts = [{ k: 'screen', renew: placed }];
    else if (placed) opts = [{ k: placed.k, remove: true, locked: placed.round !== round }];
    else {
      const av = available(round);
      opts = L.def.interventions.filter((k) => I[k].slot === slot.type && av.includes(k)).map((k) => ({ k }));
      if (!opts.length) { const b = $('dkInfo'); if (b) b.innerHTML = `<div class="dk-k">${slot.label}</div><p>Nothing to place here yet. New tools arrive each round.</p>`; return; }
      opts = opts.filter((o) => !(o.k === 'champion' && L.plan.some((p) => p.k === 'champion')));
    }
    P.ringOpts = opts;
    if (slot.type === 'desk' && $('dkInfo')) { const pp = L.people.find((q) => q.desk.i === slot.desk); if (pp) $('dkInfo').innerHTML = personCard(pp); }
    const ring = $('ring');
    ring.innerHTML = `<div class="rg-label">${slot.label}</div>` + opts.map((o, i) => {
      const D = I[o.k];
      const poor = !o.remove && D.cost > L.budget;
      return `<button class="ro ${poor ? 'poor' : ''} ${o.remove ? 'rem' : ''} ${o.locked ? 'locked' : ''}" data-i="${i}" style="--fc:${FAMCOL[D.fam]}" aria-label="${D.name}">
        <span class="ro-i">${o.remove ? (o.locked ? iconFor(o.k) : ICON.x) : iconFor(o.k)}</span>
        <span class="ro-c">${o.remove ? (o.locked ? 'Placed' : '+' + D.cost) : ICON.coin + D.cost}</span>
        <span class="ro-k">${i + 1}</span>
      </button>`;
    }).join('');
    ring.classList.remove('hidden');
    placeRing(slot);
    ring.querySelectorAll('.ro').forEach((b) => {
      b.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') infoDock(opts[+b.dataset.i], slot); });
      b.addEventListener('click', () => pickOpt(+b.dataset.i));
    });
    if (opts.length === 1 && opts[0].locked) infoDock(opts[0], slot);
  }
  function placeRing(slot) {
    const ring = $('ring');
    const q = OH.R.screenOf(slot.x, slot.y, slot.h != null ? slot.h : 0.5);
    const cx = q.x, cy = q.y;
    const btns = ring.querySelectorAll('.ro');
    const n = btns.length;
    const size = compact() ? 44 : window.innerWidth >= 1600 ? 68 : 58;
    const rad = n === 1 ? 0 : Math.max(size * 0.95, (size * 1.25 * n) / (2 * Math.PI));
    const a = OH.R.area;
    const x = clamp(cx, a.x + rad + size * 0.6, a.x + a.w - rad - size * 0.6);
    const y = clamp(cy, a.y + rad + size * 0.6, a.y + a.h - rad - size * 0.9);
    ring.style.left = x + 'px'; ring.style.top = y + 'px';
    ring.style.setProperty('--sz', size + 'px');
    btns.forEach((b, i) => {
      const ang = -Math.PI / 2 + (i / n) * Math.PI * 2;
      b.style.transform = `translate(${Math.cos(ang) * rad - size / 2}px, ${Math.sin(ang) * rad - size / 2 - (n === 1 ? size * 0.9 : 0)}px)`;
    });
  }
  function closeRing() { const r = $('ring'); if (r) r.classList.add('hidden'); if (P) { P.ringSlot = null; P.preview = null; } sel = null; }
  function pickOpt(i) {
    const slot = P && P.ringSlot; if (!slot) return;
    const o = P.ringOpts[i]; if (!o) return;
    if (o.locked) { infoDock(o, slot); return; }
    // first tap explains, second tap commits (a mouse hover already explained)
    if (sel !== i && !UI.mouseInfo) { sel = i; infoDock(o, slot); $('ring').querySelectorAll('.ro').forEach((b, j) => b.classList.toggle('sel', j === i)); return; }
    if (o.remove) {
      const p = L.plan.find((q) => q.slot === slot.id);
      L.plan.splice(L.plan.indexOf(p), 1); L.budget += I[p.k].cost;
      closeRing(); hud(); renderOwned(); buildDock(); OH.Sim.refreshPlan(); P.champ = G.champ;
      return;
    }
    const D = I[o.k];
    if (o.renew) {
      // a fresh message on the same screen, for this round
      if (D.cost > L.budget) return;
      L.budget -= D.cost; OH.Audio.place();
      o.renew.round = round; o.renew.born = G.rt;
      G.fx.push({ type: 'coinSpend', x: slot.x, y: slot.y - 0.8, t0: G.rt, n: D.cost });
      OH.Sim.refreshPlan(); closeRing(); hud(); renderOwned(); buildDock();
      return;
    }
    if (D.cost > L.budget) { const b = $('ring').querySelectorAll('.ro')[i]; b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; }
    L.budget -= D.cost;
    OH.Audio.place();
    L.plan.push({ k: o.k, slot: slot.id, round, born: G.rt });
    G.fx.push({ type: 'drop', x: slot.x, y: slot.y, t0: G.rt });
    G.fx.push({ type: 'coinSpend', x: slot.x, y: slot.y - 0.8, t0: G.rt, n: D.cost });
    OH.Sim.refreshPlan(); P.champ = G.champ;
    closeRing(); hud(); renderOwned(); buildDock();
  }
  function nearestWalk(x, y) {
    let best = null, bd = 9;
    for (let ty = Math.floor(y) - 2; ty <= Math.floor(y) + 2; ty++) for (let tx = Math.floor(x) - 2; tx <= Math.floor(x) + 2; tx++) {
      if (!L.map.isWalk(tx, ty)) continue;
      const d = dist(tx + 0.5, ty + 0.5, x, y + 0.4);
      if (d < bd) { bd = d; best = { x: tx, y: ty }; }
    }
    return best;
  }
  function buildFrame(dt) {
    if (!P) return;
    G.rt += dt; P.rt = G.rt;
    const z = P.zoe;
    z.moving = false;
    if (z.path.length) {
      let step = 4.2 * dt;
      while (step > 0 && z.path.length) {
        const n = z.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - z.x, dy = ty - z.y, d = Math.hypot(dx, dy);
        if (d <= step) { z.x = tx; z.y = ty; step -= d; z.path.shift(); }
        else { z.x += (dx / d) * step; z.y += (dy / d) * step; if (Math.abs(dx) > 0.01) z.fx = dx > 0 ? 1 : -1; z.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : z.fy; step = 0; }
      }
      z.moving = true; z.walkPhase += dt * 9;
    }
    P.near = P.ringSlot;
    hoverLabelFor();
  }

  // ---------- results ----------
  // First the two shapes side by side (day one, day two), then the numbers.
  function showScore() {
    OH.Sim.commitDay(L, G);
    if (OH.Scene.is3d && OH.Scene.canCompare && OH.Scene.canCompare(L, G)) reveal();
    else scoreCard();
  }
  function reveal() {
    if (UI.resetZoom) UI.resetZoom();
    const n1 = day1.incidents.length, n2 = G.ctx.incidents.length;
    G.compare = { t0: performance.now() };
    G.people = []; G.fx = []; G.floats = []; G.live = [];
    setPhase('reveal');
    hud();
    const box = document.createElement('div'); box.id = 'cmp'; box.className = 'cmp';
    box.innerHTML = `<div class="cmp-l one"><span>Day one</span><b>${n1}</b><i>left open</i></div>
      <div class="cmp-l two"><span>Day two</span><b>${n2}</b><i>left open</i></div><div class="cmp-split"></div>`;
    $('app').appendChild(box);
    dock(`<div class="dk-main">
        <div class="dk-k">The shape of the change</div>
        <p>It's the same office, the same people and the same day. The only difference is what you changed. <b>Coral</b> lines are walks away from an open screen.</p>
      </div>
      <div class="dk-act"><button class="btn hot" id="dkGo"><kbd>N</kbd> See your score</button></div>`);
    OH.Audio.round && OH.Audio.round();
    const go = () => { const b = $('cmp'); if (b) b.remove(); scoreCard(); };
    $('dkGo').onclick = go;
    UI.primary = go;
  }
  function placeCompare() {
    const box = $('cmp'), A = OH.Scene.compareAreas && OH.Scene.compareAreas();
    if (!box || !A) return;
    const [a, b] = A.areas;
    const put = (el, r) => { el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = r.w + 'px'; };
    put(box.querySelector('.one'), a); put(box.querySelector('.two'), b);
    const sp = box.querySelector('.cmp-split');
    if (A.side) Object.assign(sp.style, { left: (a.x + a.w + b.x) / 2 + 'px', top: a.y + 'px', width: '2px', height: a.h + 'px' });
    else Object.assign(sp.style, { left: a.x + 'px', top: (a.y + a.h + b.y) / 2 + 'px', width: a.w + 'px', height: '2px' });
    const k = OH.Scene.compareProgress ? OH.Scene.compareProgress() : 1;
    box.classList.toggle('done', k >= 1);
  }
  function scoreCard() {
    const sc = OH.Sim.score(L, G.ctx, day1.incidents.length);
    setPhase('score');
    hud();
    progress.stars = Math.max(progress.stars, sc.stars); progress.best = Math.max(progress.best, sc.pts);
    progress.habits = [...new Set((progress.habits || []).concat([...G.ctx.habit]))];
    save();
    const head = sc.stars === 3 ? 'Floor 4 locks up' : sc.stars === 2 ? 'Real change' : sc.stars === 1 ? 'Passed' : 'Not yet';
    const stars = [0, 1, 2].map((k) => `<span class="st" style="animation-delay:${0.25 + k * 0.22}s">${ICON.star(k < sc.stars)}</span>`).join('');
    const bonus = OH.Sim.interest(L.budget, sc.pass);
    const reward = CFG.REWARD[sc.stars];
    const total = L.budget + bonus + reward;
    const nextStar = sc.stars < 3 ? sc.need[sc.stars] - sc.pts : 0;
    const tip = adviceFor(sc);
    $('scoreCard').innerHTML = `
      <div class="sc2-stars">${stars}</div>
      <h2 class="display sc2-h">${head}</h2>
      <div class="sc2-row">
        <div class="sc2-vs"><b class="was">${day1.incidents.length}</b><i>to</i><b class="now">${sc.incidents}</b><span>screens left open</span></div>
        <div class="sc2-hab"><b>${sc.habits}<small>/${sc.n}</small></b><span>made it a habit</span></div>
      </div>
      <div class="sc2-rounds">${CFG.ROUNDS.map((R, i) => `<div class="${G.ctx.open[i] < day1.open[i] ? 'good' : ''}"><span>${R.name}</span><b>${G.ctx.open[i]}</b><small>day one ${day1.open[i]}</small></div>`).join('')}</div>
      <div class="sc2-wallet">
        <span>${ICON.coin}<b>${L.budget}</b> left</span>
        <span class="${bonus ? 'plus' : 'zero'}">+${bonus} <small>saved bonus</small></span>
        <span class="plus">+${reward} <small>${sc.stars ? sc.stars + '-star reward' : 'reward'}</small></span>
        <span class="tot">= ${ICON.coin}<b>${total}</b></span>
      </div>
      ${(UI.insights || []).length ? `<div class="learned"><div class="kick">What you learned</div>${UI.insights.map((i) => insightHTML(i)).join('')}</div>` : ''}
      ${backfired()}
      <p class="sc2-tip">${tip}${sc.stars < 3 ? ` <span>${nextStar} points to the next star.</span>` : ''}</p>
      <details class="more"><summary>How the score works</summary>
        <ul class="sc-lines">
          <li><span>Incidents prevented</span><em>${sc.prevented} × ${CFG.PTS_PREVENTED}</em><b>${sc.prevented * CFG.PTS_PREVENTED}</b></li>
          <li><span>Habits formed</span><em>${sc.habits} × ${CFG.PTS_HABIT}</em><b>${sc.habits * CFG.PTS_HABIT}</b></li>
          <li class="tot"><span>Score</span><em>stars at ${sc.need.join(', ')}</em><b>${sc.pts}</b></li>
        </ul>
        <p class="dk-small">Unspent coins earn +${CFG.INTEREST_GIVE} per ${CFG.INTEREST_PER}, up to ${CFG.INTEREST_MAX}, if you pass.</p>
      </details>
      <div class="btnrow">
        <button class="btn" id="scAgain"><kbd>1</kbd> Play a new day</button>
        ${sc.pass ? `<button class="btn hot" id="scPitch"><kbd>2</kbd> Pitch to the board</button>` : ''}
        ${!sc.pass && total < 20 ? `<button class="btn" id="scEmergency"><kbd>2</kbd> Emergency pitch</button>` : ''}
      </div>`;
    $('scrScore').classList.remove('hidden');
    $('scrScore').scrollTop = 0;
    for (let k = 0; k < sc.stars; k++) setTimeout(() => OH.Audio.star(k), 250 + k * 220);
    if (!sc.stars) setTimeout(OH.Audio.fail, 300);
    if (sc.stars === 3) setTimeout(confetti, 700);
    const tot = $('scoreCard').querySelector('.sc2-wallet .tot b');
    if (tot) { const end = +tot.textContent; let v0 = 0; const t0 = performance.now() + 700; const tick = (now) => { const k = clamp((now - t0) / 700, 0, 1); tot.textContent = Math.round(lerp(v0, end, k)); if (k < 1) requestAnimationFrame(tick); else OH.Audio.coin(); }; tot.textContent = '0'; requestAnimationFrame(tick); }
    $('scAgain').onclick = () => { $('scrScore').classList.add('hidden'); startLevel(); };
    if ($('scPitch')) $('scPitch').onclick = () => { $('scrScore').classList.add('hidden'); L.carry = total; pitchIntro('board'); };
    if ($('scEmergency')) $('scEmergency').onclick = () => { $('scrScore').classList.add('hidden'); L.carry = total; pitchIntro('emergency'); };
    UI.scoreKeys = [$('scAgain'), $('scPitch') || $('scEmergency')].filter(Boolean);
    UI.primary = () => (UI.scoreKeys[1] || UI.scoreKeys[0]).click();
  }
  // the red herrings: what each one cost, and why an expert would have known
  function backfired() {
    const used = [...new Set(L.plan.filter((p) => I[p.k] && I[p.k].herring).map((p) => p.k))];
    const offered = available(CFG.ROUNDS.length - 1).some((k) => I[k] && I[k].herring);
    if (!used.length) return offered ? `<div class="bf-ok">${ICON.check}<span>You steered clear of every idea that sounds good and backfires. Plenty of real plans include them.</span></div>` : '';
    const rows = used.map((k) => {
      const n = G.ctx.harm[k] || 0, D = I[k];
      let what = n ? `left <b>${n} more screen${n === 1 ? '' : 's'} open</b>` : 'changed almost nothing';
      const bh = G.ctx.blockedHabit ? G.ctx.blockedHabit.size : 0;
      if (k === 'fine' && bh) what += `, and <b>${bh} ${bh === 1 ? 'person' : 'people'}</b> never got the habit`;
      if (k === 'training') what += `, for ${D.cost} coins`;
      return `<div class="bf-row"><span class="bf-i">${iconFor(k)}</span><span><b class="bf-n">${D.name}</b> ${what}. ${D.why}</span></div>`;
    }).join('');
    const total = used.reduce((a, k) => a + (G.ctx.harm[k] || 0), 0);
    return `<div class="backfired"><div class="kick">What backfired${total ? ` (${total} screen${total === 1 ? '' : 's'})` : ''}</div>${rows}<p class="bf-foot">These ideas sound sensible and get approved all the time. Knowing which ones backfire is the expertise.</p></div>`;
  }
  function adviceFor(sc) {
    const out = {};
    for (const id in G.ctx.outcomes) {
      const o = G.ctx.outcomes[id];
      if (o.coins && o.cause && I[o.cause]) out[o.cause] = (out[o.cause] || 0) + 1;
    }
    const top = Object.entries(out).sort((a, b) => b[1] - a[1])[0];
    const worst = CFG.ROUNDS.map((R, i) => ({ R, o: G.ctx.open[i] })).sort((a, b) => b.o - a.o)[0];
    let s = top ? `Your ${I[top[0]].name.toLowerCase()} did the most work (${top[1]} save${top[1] === 1 ? '' : 's'}).` : 'Nothing you placed got a chance to work.';
    if (worst.o > 0) s += ` ${worst.R.name} is where to look next time.`;
    return s;
  }

  // ---------- board pitch ----------
  function pitchIntro(mode) {
    setPhase('pitch');
    const em = mode === 'emergency';
    $('pitchCard').innerHTML = `<div class="kick">${em ? 'Out of coins' : 'Between levels'}</div>
      <h2 class="display">${em ? 'Emergency pitch' : 'Pitch to the board'}</h2>
      <p>${em ? 'A quick, tough slot at the end of the agenda. It earns a little back, never as much as a good day.' : 'Win the room and they fund what comes next. Knock down <b>objections</b> before they reach you. Break <b>evidence</b> crates for upgrades.'}</p>
      <div class="howrow"><div><b>Move</b>Drag, or the arrow keys</div><div><b>Speak</b>Automatic</div><div><b>Choose</b>Objections, or evidence for upgrades?</div></div>
      <div class="btnrow"><button class="btn hot" id="ptGo"><kbd>1</kbd> Start the pitch</button></div>`;
    $('scrPitch').classList.remove('hidden');
    $('ptGo').onclick = () => { $('scrPitch').classList.add('hidden'); OH.Pitch.start({ mode, presenter, result: day1 && G ? `${day1.incidents.length} → ${G.ctx.incidents.length}` : null, onEnd: (r) => pitchResult(mode, r) }); UI.layout(); };
    UI.scoreKeys = [$('ptGo')];
    UI.primary = () => $('ptGo') && $('ptGo').click();
  }
  function pitchResult(mode, r) {
    const em = mode === 'emergency';
    progress.bank = (L.carry || 0) + r.payout; save();
    $('pitchCard').innerHTML = `<div class="kick">${em ? 'Emergency pitch' : 'The board'}</div>
      <h2 class="display">${r.payout >= (em ? 18 : 45) ? 'Approved' : r.payout >= (em ? 10 : 30) ? 'Approved, with notes' : 'A small yes'}</h2>
      <div class="pres-res"><div><b>${r.cleared}</b><span>objections answered</span></div><div><b>${r.crates}</b><span>evidence used</span></div><div class="pay"><b>+${r.payout}</b><span>coins</span></div></div>
      <p>You carry <b>${progress.bank}</b> coins forward.</p>
      <div class="btnrow"><button class="btn hot" id="ptEnd"><kbd>1</kbd> Finish</button><button class="btn" id="ptAgain"><kbd>2</kbd> Play level 1 again</button></div>`;
    $('scrPitch').classList.remove('hidden');
    $('ptEnd').onclick = () => closingCard(r);
    $('ptAgain').onclick = () => { $('scrPitch').classList.add('hidden'); startLevel(); };
    UI.scoreKeys = [$('ptEnd'), $('ptAgain')];
    UI.primary = () => $('ptEnd').click();
  }

  // ---------- the ending: what you did, what it taught, and a question for the room ----------
  function closingCard(pr) {
    const d1 = day1 ? day1.incidents.length : 0, now = G && G.ctx ? G.ctx.incidents.length : 0;
    const hab = G && G.ctx ? G.ctx.habit.size : 0;
    const fams = ['rider', 'elephant', 'path'].map((f) => `<div class="fam" style="--fc:${FAMCOL[f]}"><b>${OH.FAMILIES[f].name}</b><span>${OH.FAMILIES[f].blurb}</span></div>`).join('');
    const card = $('pitchCard');
    card.classList.add('endcard');
    card.innerHTML = `<div class="kick">Floor 4, Product and Design</div>
      <div class="end-row">
        <div><b>${d1} → ${now}</b><span>screens left open</span></div>
        <div><b>${hab} of 6</b><span>made it a habit</span></div>
        <div><b>+${pr ? pr.payout : 0}</b><span>from the board</span></div>
      </div>
      <p class="end-p">You watched before you acted, changed the office around people instead of lecturing them, tested it, and adjusted round by round.</p>
      <div class="fams">${fams}</div>
      <h2 class="end-q">${CFG.CLOSING_Q}</h2>
      <div class="btnrow"><button class="btn" id="enAgain"><kbd>1</kbd> Play again</button><button class="btn" id="enTower"><kbd>2</kbd> Back to the tower</button></div>`;
    $('enAgain').onclick = () => { card.classList.remove('endcard'); $('scrPitch').classList.add('hidden'); startLevel(); };
    $('enTower').onclick = () => { card.classList.remove('endcard'); UI.showStart(); };
    UI.scoreKeys = [$('enAgain'), $('enTower')];
    UI.primary = null;
    OH.Audio.star(2);
  }

  // ---------- input ----------
  function bindInput() {
    const cv = $('game');
    let down = null;
    // ---- zoom: pinch, wheel or trackpad, drag to look around, double-tap to reset ----
    OH.userZoom = { k: 1, x: null, y: null };
    const Z = OH.userZoom;
    const zoomable = () => OH.Scene.is3d && W && W.map && !(W.focus && W.focus.k > 0) && ['observe', 'summary', 'build', 'live', 'start'].includes(phase) && phase !== 'start';
    const clampZ = () => {
      if (!W || !W.map) return;
      Z.k = clamp(Z.k, 1, 3.2);
      if (Z.k <= 1.001) { Z.k = 1; Z.x = null; Z.y = null; return; }
      Z.x = clamp(Z.x, 1.2, W.map.w - 1.6); Z.y = clamp(Z.y, 1.3, W.map.h - 1.4);
    };
    const centre = () => { const a = OH.R.area || { x: 0, y: 0, w: innerWidth, h: innerHeight }; return OH.Scene.toWorld(a.x + a.w / 2, a.y + a.h / 2); };
    // zoom by f, keeping the floor under (sx, sy) where it is
    const zoomAt = (sx, sy, f) => {
      if (!zoomable()) return;
      const before = OH.Scene.toWorld(sx, sy);
      if (Z.x == null) { const c = centre(); Z.x = c.x; Z.y = c.y; }
      const k0 = Z.k; Z.k = clamp(Z.k * f, 1, 3.2);
      if (Z.k === k0) return;
      Z.x = before.x + (Z.x - before.x) * (k0 / Z.k); Z.y = before.y + (Z.y - before.y) * (k0 / Z.k);
      clampZ();
    };
    const panBy = (ax, ay, bx, by) => {
      if (!zoomable() || Z.k <= 1) return;
      const a = OH.Scene.toWorld(ax, ay), b = OH.Scene.toWorld(bx, by);
      Z.x += a.x - b.x; Z.y += a.y - b.y; clampZ();
    };
    UI.resetZoom = () => { Z.k = 1; Z.x = null; Z.y = null; };
    cv.addEventListener('wheel', (ev) => {
      if (!zoomable()) return;
      ev.preventDefault();
      const d = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
      zoomAt(ev.clientX, ev.clientY, Math.exp(-d * (ev.ctrlKey ? 0.01 : 0.0018)));
    }, { passive: false });
    cv.addEventListener('dblclick', () => { if (zoomable()) UI.resetZoom(); });
    const touches = new Map();
    let pinch = null, lastTap = 0;
    cv.addEventListener('pointerdown', (ev) => { touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; if (down) down.used = true; } }, true);
    cv.addEventListener('pointermove', (ev) => {
      const prev = touches.get(ev.pointerId); if (!prev) return;
      const cur = { x: ev.clientX, y: ev.clientY };
      touches.set(ev.pointerId, cur);
      if (touches.size >= 2 && pinch) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        zoomAt(mx, my, d / Math.max(1, pinch.d)); panBy(pinch.mx, pinch.my, mx, my);
        pinch = { d, mx, my };
      } else if (down && Z.k > 1 && phase !== 'pitch') {
        // one finger or the mouse drags the view once you are zoomed in
        if (down.panning || Math.hypot(cur.x - down.x, cur.y - down.y) > 10) { down.panning = true; down.used = true; panBy(prev.x, prev.y, cur.x, cur.y); }
      }
    }, true);
    const lift = (ev) => {
      touches.delete(ev.pointerId); if (touches.size < 2) pinch = null;
      if (ev.type === 'pointerup' && ev.pointerType === 'touch' && down && !down.used) { const now = performance.now(); if (now - lastTap < 300 && zoomable() && Z.k > 1) { UI.resetZoom(); down.used = true; } lastTap = now; }
    };
    cv.addEventListener('pointerup', lift, true); cv.addEventListener('pointercancel', lift, true);
    cv.addEventListener('pointerdown', (ev) => {
      down = { x: ev.clientX, y: ev.clientY, t: performance.now() };
      if (touches.size >= 2) { down.used = true; return; }
      if (phase === 'pitch' && OH.Pitch.active()) OH.Pitch.pointer(ev.clientX, true);
      // nudges fire on press, for the fastest response
      if (phase === 'live' && tapLive(ev.clientX, ev.clientY)) down.used = true;
      if (phase === 'intro' && introTap(ev.clientX, ev.clientY)) down.used = true;
    });
    cv.addEventListener('pointermove', (ev) => {
      if (phase === 'pitch' && OH.Pitch.active()) { if (down || ev.pointerType === 'mouse') OH.Pitch.pointer(ev.clientX, !!down); return; }
      UI.mouseInfo = ev.pointerType === 'mouse';
      if (ev.pointerType !== 'mouse' || !W || !W.map) return;
      UI.pointer = { x: ev.clientX, y: ev.clientY };
      const best = personAt(W.people || [], ev.clientX, ev.clientY, Math.max(30, OH.R.view().s * 0.5));
      UI.hover = best ? best.id : null;
      let pointer = false;
      if (phase === 'live') pointer = !!(G && G.live.length && personAt(G.live.map((l) => l.e), ev.clientX, ev.clientY, Math.max(50, OH.R.view().s * 0.9)));
      if (phase === 'build') pointer = !!slotAt(ev.clientX, ev.clientY);
      cv.style.cursor = pointer ? 'pointer' : 'default';
    });
    cv.addEventListener('pointerup', (ev) => {
      if (phase === 'pitch' && OH.Pitch.active()) { OH.Pitch.pointer(ev.clientX, false); down = null; return; }
      if (!down) return;
      const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      const used = down.used;
      down = null;
      UI.mouseInfo = ev.pointerType === 'mouse';
      if (moved < 18 && !used) tap(ev.clientX, ev.clientY);
    });
    cv.addEventListener('pointerleave', () => { UI.hover = null; UI.pointer = null; });
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', (e) => { if (OH.Pitch.active()) OH.Pitch.key(e.key, false); });
  }
  // everything is hit-tested on screen, where it is drawn
  function slotAt(sx, sy) {
    const s = OH.R.view().s;
    let slot = null, bd = Math.max(26, s * 0.5);
    for (const q of L.slots) {
      let p = OH.R.screenOf(q.x, q.y, q.h != null ? q.h : 0.5);
      if (q.type === 'desk') { const d = L.map.desks[q.desk]; p = OH.R.screenOf(d.x + 0.5, d.y + 0.5, 0.5); }
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bd) { bd = d; slot = q; }
    }
    return slot;
  }
  function personAt(list, sx, sy, r) {
    let best = null, bd = r;
    for (const e of list) {
      if (!e.present) continue;
      const a = OH.R.screenOf(e.x, e.y + 0.15, 0.7), b = e.desk ? OH.R.screenOf(e.desk.x + 0.5, e.desk.y + 0.5, 0.6) : a;
      const d = Math.min(Math.hypot(a.x - sx, a.y - sy), e.live ? Math.hypot(b.x - sx, b.y - sy) : 1e9);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function tapLive(sx, sy) {
    if (!G || G.hold || G.paused || phase !== 'live') return false;
    const live = G.live.map((l) => Object.assign(l.e, { live: true }));
    const e = personAt(live, sx, sy, Math.max(50, OH.R.view().s * 0.9));
    G.people.forEach((p) => { p.live = false; });
    if (!e) return false;
    const r = OH.Sim.nudgePerson(e.id);
    return !!r;
  }
  function tap(px, py) {
    if (!W || !W.map) return;
    if (phase === 'build') {
      const slot = slotAt(px, py);
      if (slot) { if (P.ringSlot && P.ringSlot.id === slot.id) { closeRing(); buildDock(); } else openRing(slot); }
      else if (P.ringSlot) { closeRing(); buildDock(); }
    }
  }
  function onKey(ev) {
    const k = ev.key;
    if (phase === 'pitch') {
      if (OH.Pitch.active()) { OH.Pitch.key(k, true); if (k === 'n' || k === 'N') OH.Pitch.finish(); if (k === ' ') { ev.preventDefault(); OH.Pitch.togglePause(); } return; }
      if (/^[1-9]$/.test(k) && UI.scoreKeys && UI.scoreKeys[+k - 1]) UI.scoreKeys[+k - 1].click();
      if ((k === 'n' || k === 'N' || k === 'Enter') && UI.primary) UI.primary();
      else if ((k === 'n' || k === 'N' || k === 'Enter') && UI.scoreKeys && UI.scoreKeys[0] && UI.scoreKeys[0].id === 'ptGo') UI.scoreKeys[0].click();
      return;
    }
    if (phase === 'start') return;
    if (phase === 'score') {
      if (/^[1-9]$/.test(k) && UI.scoreKeys && UI.scoreKeys[+k - 1]) UI.scoreKeys[+k - 1].click();
      if (k === 'n' || k === 'N' || k === 'Enter') UI.primary && UI.primary();
      return;
    }
    // presenter: R restarts the level cleanly, S skips the cold open
    if (presenter && (k === 'r' || k === 'R')) { $('scrPause').classList.add('hidden'); startLevel(); return; }
    if (phase === 'intro' && (k === 's' || k === 'S')) { beginObserve(true); return; }
    const paused = !$('scrPause').classList.contains('hidden');
    if (k === ' ') { ev.preventDefault(); if (paused) closePause(); else openPause(); return; }
    if (paused) { if (k === 'Escape') closePause(); return; }
    if (k === 'f' || k === 'F') { cycleSpeed(); return; }
    if (k === 't' || k === 'T') { toggleSlow(); return; }
    if (phase === 'build' && P && P.ringSlot) {
      if (/^[1-9]$/.test(k)) { const i = +k - 1; if (P.ringOpts[i]) { sel = i; UI.mouseInfo = true; pickOpt(i); } return; }
      if (k === 'Escape') { closeRing(); buildDock(); return; }
    }
    if (k === 'n' || k === 'N' || k === 'Enter') { ev.preventDefault(); UI.primary && UI.primary(); }
  }

  // ---------- pause & speed ----------
  function openPause() {
    if (phase === 'start' || phase === 'pitch' || phase === 'score' || phase === 'reveal') return;
    if (G) G.paused = true;
    $('scrPause').classList.remove('hidden');
  }
  function closePause() { $('scrPause').classList.add('hidden'); if (G) G.paused = false; }
  function cycleSpeed() {
    if (!G || (phase !== 'observe' && phase !== 'live')) return;
    const sp = [1, 2, 3];
    G.speed = sp[(sp.indexOf(G.speed) + 1) % sp.length];
    speedUI();
  }
  // slow motion: everyone moves at a stroll, so you can follow who goes where
  const SLOW = 0.3;
  function toggleSlow() {
    if (!G || (phase !== 'observe' && phase !== 'live')) return;
    G.speed = G.speed < 1 ? 1 : SLOW;
    speedUI();
  }
  function speedUI() {
    const slow = G && G.speed < 1;
    $('btnSpeed').textContent = slow ? '1×' : (G ? G.speed : 1) + '×';
    $('btnSpeed').classList.toggle('dim', slow);
    $('btnSlow').classList.toggle('active', slow);
  }

  // ---------- per-frame ----------
  let last = 0;
  OH.R.onCoinLand = () => { const b = $('hudBudget'); if (!b) return; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); };
  // the clock stops while a stamp is on screen, so nothing happens under it
  function holdFor(ms) {
    if (!G) return;
    const g = G; g.hold = true; g.stampHold = true;
    setTimeout(() => { if (g.stampHold) { g.stampHold = false; if (!g.over && (phase === 'live' || phase === 'observe')) g.hold = false; } }, ms);
  }
  function stamp(title, sub, col, ms) {
    const el = $('stamp');
    el.innerHTML = `<div class="st-t" style="--bc:${col || '#FF4F8B'}">${title}</div>${sub ? `<div class="st-s">${sub}</div>` : ''}`;
    el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.add('hidden'), ms || 1500);
  }
  UI.stamp = stamp;
  function confetti() {
    const box = $('confetti'); box.innerHTML = '';
    const cols = ['#FF4F8B', '#FF8A1A', '#FFE14D', '#2F6BFF', '#10B27C', '#8E5CF7'];
    for (let i = 0; i < 70; i++) {
      const sp = document.createElement('i');
      sp.style.left = Math.random() * 100 + '%'; sp.style.background = cols[i % cols.length];
      sp.style.animationDelay = Math.random() * 0.6 + 's'; sp.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
      sp.style.setProperty('--dx', (Math.random() * 2 - 1) * 120 + 'px'); sp.style.setProperty('--r', Math.random() * 720 + 'deg');
      box.appendChild(sp);
    }
    setTimeout(() => { box.innerHTML = ''; }, 3800);
  }
  UI.frame = function (dt) {
    if (phase === 'start') {
      if (W && W.attract) { W.events.length = 0; if (W.over) startAttract(); }
      return;
    }
    const bp = $('hudBudget');
    if (bp && bp.classList.contains('on') && !$('hud').classList.contains('hidden')) { const r = bp.getBoundingClientRect(); OH.R.coinTarget = { x: r.left + 22, y: r.top + r.height / 2 }; } else OH.R.coinTarget = null;
    if (phase === 'intro') { introFrame(dt); }
    if (W && W.map && L) W.habitBoard = habitBoard();
    if (W && W.focus && W.focus.k > 0 && phase !== 'intro') { W.focus.k = Math.max(0, W.focus.k - dt / 1.3); if (W.focus.k === 0) W.focus = null; }
    if (phase === 'build') { buildFrame(dt); }
    if (G && G.events) {
      for (const ev of G.events) handle(ev);
      G.events.length = 0;
    }
    if (phase === 'live') nudgeWidget(false);
    if (phase === 'reveal') placeCompare();
    { const zb = $('btnZoomReset'); if (zb) zb.classList.toggle('hidden', !(OH.userZoom && OH.userZoom.k > 1.001 && ['observe', 'summary', 'build', 'live'].includes(phase))); }
    const now = performance.now();
    if (now - last > 100) { last = now; hud(); refreshTracker(); }
  };

  // one thing each round teaches, drawn from what actually happened
  function insightFor(r) {
    const taught = new Set((UI.insights || []).map((i) => i.id));
    const outs = L.itin.filter((t) => t.round === r).map((t) => ({ t, o: G.ctx.outcomes[t.id], p: L.people[t.person] })).filter((x) => x.o && !taught.has(x.p.id));
    const fam = (o) => (o.cause && I[o.cause] ? I[o.cause].fam : null);
    const mk = (x, good, how) => ({ id: x.p.id, fam: x.p.A.best, good, name: x.p.first, text: `${x.p.first} ${x.p.A.lesson}`, how });
    // a red herring backfiring is the first thing to learn from
    const bad = L.itin.filter((t) => t.round === r).map((t) => ({ t, o: G.ctx.outcomes[t.id], p: L.people[t.person] })).find((x) => x.o && x.o.harm && !taught.has('h-' + x.o.harm));
    if (bad) { const D = I[bad.o.harm]; return { id: 'h-' + bad.o.harm, fam: D.fam, good: false, bad: true, name: bad.p.first, text: `Your ${D.name.toLowerCase()} backfired on ${bad.p.first}.`, how: D.lesson }; }
    const win = outs.find((x) => (x.o.kind === 'desk' || x.o.kind === 'route') && fam(x.o) === x.p.A.best);
    if (win) return mk(win, true, `Your ${I[win.o.cause].name.toLowerCase()} worked on ${win.p.first}.`);
    const gap = outs.find((x) => x.o.kind === 'open' && !x.o.nudged);
    const missed = { rider: (n) => `No clear prompt reached ${n} this round.`, elephant: (n) => `Nobody ${n} listens to was involved this round.`, path: (n) => `Nothing made it easier for ${n} this round.` };
    if (gap) return mk(gap, false, missed[gap.p.A.best](gap.p.first));
    const any = outs.find((x) => fam(x.o));
    if (any) return mk(any, fam(any.o) === any.p.A.best, `${any.p.first} responded to your ${I[any.o.cause].name.toLowerCase()}.`);
    return null;
  }
  function insightHTML(ins, small) {
    if (!ins) return '';
    const F = OH.FAMILIES[ins.fam];
    return `<div class="insight ${small ? 'small' : ''} ${ins.bad ? 'bad' : ''}" style="--fc:${ins.bad ? '#E8434F' : FAMCOL[ins.fam]}"><span class="in-f">${ins.bad ? 'Backfired' : F.short}</span><span class="in-t"><b>${ins.text}</b><em>${ins.how}</em></span></div>`;
  }
  function handle(ev) {
    const Au = OH.Audio;
    if (ev.kind === 'lock') Au.lock();
    if (ev.kind === 'unlock') Au.unlock2();
    if (ev.kind === 'incident') Au.pin();
    if (ev.kind === 'coin') Au.coin();
    if (ev.kind === 'habit') Au.habit();
    if (ev.kind === 'nudged') Au.nudge();
    if (ev.kind === 'harm') Au.fail();
    if (ev.kind === 'caption') { const parts = ev.text.split('. '); feed(`${parts.slice(1).join('. ')} <b>Screen left open.</b>`, 'bad'); }
    if (phase === 'live') {
      const e = ev.e, nm = e && e.first ? `<b>${e.first}</b>` : '';
      if (ev.kind === 'open') feed(`${nm} walked off with their screen open.${G.ctx.nudge.n ? ' Nudge them?' : ''}`, 'bad');
      if (ev.kind === 'nudged') feed(`${nm} went back and locked it.`, 'good');
      if (ev.kind === 'lock' && e && e.o && e.o.cause && I[e.o.cause]) feed(`Your ${I[e.o.cause].name.toLowerCase()} worked on ${nm}.`, 'good');
      if (ev.kind === 'habit' && e) feed(`${nm} has made it a habit.`, 'habit');
      if (ev.kind === 'harm') feed(`Your ${I[ev.k].name.toLowerCase()} backfired on ${nm}.`, 'harm');
    }
    if (ev.kind === 'coin' && !OH.R.coinTarget) { const b = $('hudBudget'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    if (ev.kind === 'pizza') { holdFor(1300); stamp('Pizza is here!', 'Everyone heads for the kitchen', '#FF8A1A', 1300); OH.Audio.pizza(); }
    if (ev.kind === 'deadline') { holdFor(1300); stamp('4pm deadline', 'Everyone is rushing', '#E8434F', 1300); }
    if (ev.kind === 'roundEnd') {
      const r = ev.round;
      const ins = insightFor(r); if (ins) (UI.insights = UI.insights || []).push(ins);
      if (r < CFG.ROUNDS.length - 1) setTimeout(() => { round = r + 1; beginBuild(); }, 500);
    }
    if (ev.kind === 'end') { if (G.mode === 'live') { const ins = insightFor(CFG.ROUNDS.length - 1); if (ins) (UI.insights = UI.insights || []).push(ins); } setTimeout(() => { if (G.mode === 'observe') endObserve(); else showScore(); }, 700); }
  }

  function hud() {
    if (!L) return;
    if ((phase === 'observe' || phase === 'live') && G) {
      $('hudTime').textContent = fmtTime(Math.max(G.S.dayStart, G.t));
      $('hudDay').style.width = clamp((G.t - G.S.dayStart) / (G.S.dayEnd - G.S.dayStart), 0, 1) * 100 + '%';
      $('hudClock').classList.toggle('ff', OH.Sim.warpNow() >= CFG.WARP_FAST && !G.hold);
    }
    $('hudBudgetV').textContent = L.budget;
    renderOwnedOnce();
  }
  let ownedKey = '';
  function renderOwnedOnce() { const k = L ? L.plan.length + '|' + phase : ''; if (k !== ownedKey) { ownedKey = k; renderOwned(); } }
  function renderOwned() {
    const box = $('hudOwned');
    if (!L) return;
    const items = L.plan.filter((p) => p.k !== 'nudges');
    box.innerHTML = items.map((p, i) => `<span class="own" style="--fc:${FAMCOL[I[p.k].fam]}" title="${I[p.k].name}">${iconFor(p.k)}</span>`).join('');
    box.classList.toggle('on', items.length > 0 && (phase === 'build' || phase === 'live'));
  }
  function hoverLabelFor() {
    UI.hoverLabel = null;
    if (!UI.pointer || !P) return;
    const q = slotAt(UI.pointer.x, UI.pointer.y);
    const p = q && L.plan.find((x) => x.slot === q.id);
    if (p) UI.hoverLabel = { x: q.x, y: q.y, h: (q.h || 0.5) + 0.5, text: I[p.k].name, col: FAMCOL[I[p.k].fam] };
  }

  UI.presText = () => '<b>N</b> next &nbsp; <b>S</b> skip intro &nbsp; <b>R</b> restart &nbsp; <b>Space</b> pause &nbsp; <b>F</b> speed &nbsp; <b>T</b> slow motion &nbsp; <b>M</b> sound';
})();
