/* OFFICE HOURS: interface, beats, upgrade picker and screens */
(function () {
  const OH = window.OH;
  const { fmtTime, clamp } = OH;
  const CFG = OH.CFG;
  const $ = (id) => document.getElementById(id);

  const SVG = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const ICON = {
    pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/></svg>',
    trust: '<svg viewBox="0 0 24 24"><path d="M12 21s-8.5-5.3-8.5-11.3A4.8 4.8 0 0112 6.6a4.8 4.8 0 018.5 3.1C20.5 15.7 12 21 12 21z" fill="#FF4F8B"/></svg>',
    sec: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#10B27C"/></svg>',
    lock: SVG('<path d="M7 10V7.5a5 5 0 0110 0V10"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#fff"/>'),
    star: (on) => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 16.9l-5.6 3 1.1-6.3L2.9 9.2l6.3-.9z" fill="${on ? '#FFB800' : 'none'}" stroke="${on ? '#C98A00' : '#3B3F6B'}" stroke-width="1.6"/></svg>`,
    tick: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#10B27C" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="#FF7A1A" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    // card icons
    clock: SVG('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'),
    ripple: SVG('<circle cx="12" cy="12" r="2.5" fill="#fff"/><circle cx="12" cy="12" r="6"/><path d="M3.5 12a8.5 8.5 0 0117 0"/>'),
    mega: SVG('<path d="M3 10v4h3l8 5V5L6 10z" fill="#fff"/><path d="M17 9a4 4 0 010 6M19.5 6.5a8 8 0 010 11"/>'),
    radar: SVG('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/><circle cx="19" cy="5" r="3" fill="#fff"/>'),
    flame: SVG('<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-2 4-2 5-1-1-2-2-2-4-3 3-6 6-6 9 0 4 3 7 7 7z" fill="#fff"/>'),
    people: SVG('<circle cx="8" cy="8" r="3" fill="#fff"/><circle cx="16" cy="8" r="3" fill="#fff"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M10 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/>'),
    poster: SVG('<rect x="5" y="3" width="14" height="11" rx="2" fill="#fff"/><path d="M12 14v7M8 21h8"/>'),
    phone: SVG('<rect x="7.5" y="2.5" width="9" height="19" rx="2.5"/><path d="M4 8.5c-1.3 2-1.3 5 0 7M20 8.5c1.3 2 1.3 5 0 7"/>'),
    cal: SVG('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
    clap: SVG('<path d="M12 2.5l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 16.9l-5.6 3 1.1-6.3L2.9 9.2l6.3-.9z" fill="#fff"/>'),
  };
  ICON.starc = SVG('<circle cx="11" cy="7.5" r="3.6" fill="#fff"/><path d="M3.5 21.5c0-4.4 3.3-7.5 7.5-7.5s7.5 3.1 7.5 7.5z" fill="#fff"/>');
  const cardIcon = (k) => (k === 'star' ? ICON.starc : ICON[k] || ICON.lock);

  const UI = (OH.UI = { hover: null });
  let G = null;
  let progress = OH.store.get('oh.slice', null) || { stars: 0, best: 0, plays: 0 };
  const save = () => OH.store.set('oh.slice', progress);
  let presenter = OH.store.get('oh.presenter', false);
  let rotateDismissed = false;
  const shown = {};

  // ---------- init ----------
  UI.init = function () {
    $('btnPause').innerHTML = ICON.pause;
    $('resTrust').querySelector('.ri').innerHTML = ICON.trust;
    $('resSec').querySelector('.ri').innerHTML = ICON.sec;
    $('btnPause').onclick = openPause;
    $('btnResume').onclick = closePause;
    $('btnRestart').onclick = () => { closePause(); startGame(); };
    $('btnQuit').onclick = () => { closePause(); UI.showStart(); };
    $('btnSpeed').onclick = cycleSpeed;
    $('btnReset').onclick = () => {
      const b = $('btnReset');
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to wipe your stars'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset progress'; }, 3000); return; }
      delete b.dataset.armed; b.textContent = 'Reset progress';
      progress = { stars: 0, best: 0, plays: 0 }; save(); UI.showStart();
    };
    $('btnRotateOk').onclick = () => { rotateDismissed = true; checkRotate(); };
    $('howto').innerHTML = `
      <div><b>Catch the moment</b>When someone walks off and their desk flashes orange, tap them or the desk. Their resistance drops.</div>
      <div><b>Make it a habit</b>At zero resistance they lock up for good, and start helping others.</div>
      <div><b>Pick upgrades</b>Fill the bar to choose an upgrade from Rider, Elephant or Path. Mix them to find your build.</div>
      <div><b>Survive the day</b>Tap red envelopes, ringing phones and strangers. Tapping people with nothing to catch costs trust.</div>`;
    bindCanvas();
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', () => { UI.layout(); checkRotate(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { UI.layout(); checkRotate(); }, 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over && !G.paused) openPause(); });
    UI.showStart();
    checkRotate();
  };

  UI.layout = function () {
    const w = window.innerWidth, h = window.innerHeight;
    const hudH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 64;
    const area = G ? { x: 10, y: hudH + 6, w: w - 20, h: h - hudH - 16 } : { x: 0, y: 0, w, h };
    OH.R.resize(w, h, area);
  };
  function checkRotate() {
    const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 760;
    $('rotate').classList.toggle('hidden', !portrait || rotateDismissed);
  }

  // ---------- start ----------
  UI.showStart = function () {
    ['scrPause', 'scrReport'].forEach((id) => $(id).classList.add('hidden'));
    G = null; OH.Sim.G = null;
    setPlaying(false);
    $('scrStart').classList.remove('hidden');
    const t = $('tower');
    t.innerHTML = '<div class="roof">The Meridian</div>' + OH.FLOORS.map((F) => {
      const stars = [0, 1, 2].map((k) => ICON.star(k < progress.stars)).join('');
      return `<button class="flr ${F.soon ? 'locked' : ''}" data-id="${F.id}">
        ${!F.soon && !progress.plays ? '<span class="new">Play this</span>' : ''}
        <span class="fn">${F.floor}</span>
        <span class="fx"><b>${F.title}</b><span>${F.soon ? 'Coming soon. ' + F.line : F.line}</span></span>
        ${F.soon ? `<span class="ti" style="width:22px">${ICON.lock}</span>` : `<span class="stars">${stars}</span>`}
      </button>`;
    }).join('') + `<label class="pres"><input type="checkbox" id="presToggle" ${presenter ? 'checked' : ''}/> <span><b>Presenter mode</b> Same run every time. Press N to skip to the next moment.</span></label><div class="base"></div>`;
    t.querySelectorAll('.flr').forEach((b) => b.addEventListener('click', () => {
      if (b.classList.contains('locked')) { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; }
      startGame();
    }));
    $('presToggle').onchange = (e) => { presenter = e.target.checked; OH.store.set('oh.presenter', presenter); };
  };

  function setPlaying(on) {
    $('hud').classList.toggle('hidden', !on);
    ['build', 'banner', 'picker', 'presHint', 'coach'].forEach((id) => $(id).classList.add('hidden'));
    $('toasts').innerHTML = '';
    UI.layout();
  }

  function startGame() {
    $('scrStart').classList.add('hidden');
    $('scrReport').classList.add('hidden');
    G = OH.Sim.start({ presenter });
    for (const k in shown) delete shown[k];
    setPlaying(true);
    $('btnSpeed').textContent = '1×';
    $('presHint').innerHTML = '<b>N</b> next moment &nbsp; <b>Space</b> pause &nbsp; <b>1 2 3</b> pick a card &nbsp; <b>F</b> speed';
    $('presHint').classList.toggle('hidden', !presenter);
    coach({ title: 'Meet Sam', text: 'Sam works in Product on Floor 4. Keep an eye on their screen.' });
    revealHud();
  }

  function revealHud() {
    const p = G ? G.phase : 0;
    const show = (id, on) => $(id).classList.toggle('on', on);
    show('hudHabits', p >= 1); show('hudMeter', p >= 1);
    show('hudClock', p >= 2); show('resTrust', p >= 2); show('resSec', p >= 2); show('btnSpeed', p >= 2);
  }

  // ---------- pause & speed ----------
  function openPause() { if (!G || G.over) return; G.paused = true; $('scrPause').classList.remove('hidden'); }
  function closePause() { $('scrPause').classList.add('hidden'); if (G) G.paused = false; }
  function cycleSpeed() {
    if (!G || G.phase < 2) return;
    const sp = CFG.SPEEDS;
    G.speed = sp[(sp.indexOf(G.speed) + 1) % sp.length];
    $('btnSpeed').textContent = G.speed + '×';
  }

  // ---------- input ----------
  function bindCanvas() {
    const cv = $('game');
    let down = null;
    cv.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, y: ev.clientY }; });
    cv.addEventListener('pointerup', (ev) => {
      if (!down) return;
      const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      down = null;
      if (moved < 16) tap(ev.clientX, ev.clientY);
    });
    cv.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse' || !G) return;
      const w = OH.R.toWorld(ev.clientX, ev.clientY);
      let best = null, bd = 0.75;
      for (const e of G.people) if (e.present) { const d = Math.hypot(e.x - w.x, e.y - 0.15 - w.y); if (d < bd) { bd = d; best = e; } }
      UI.hover = best ? best.id : null;
      const tg = OH.Sim.targetAt(w.x, w.y, radius());
      cv.style.cursor = tg && tg.kind !== 'person' ? 'pointer' : 'default';
    });
    cv.addEventListener('pointerleave', () => { UI.hover = null; });
  }
  const radius = () => Math.max(0.95, 40 / OH.R.view().s);
  function tap(px, py) {
    if (!G || G.over || G.paused || G.hold || G.pendingPick) return;
    const w = OH.R.toWorld(px, py);
    const r = OH.Sim.tap(w.x, w.y, radius());
    if (!r) return;
    if (r.kind === 'stranger' && !r.ok && !shown.strangerFail) { shown.strangerFail = 1; toast('Nobody near the stranger is confident yet. Wait until someone at Habit, or under 50, is inside the yellow circle.', 'warn', 5000); }
    if (r.kind === 'annoy' && !shown.annoy) { shown.annoy = 1; toast('Tapping people with nothing to catch feels like nagging. Trust drops.', 'warn', 4500); }
  }
  function onKey(ev) {
    if (!G || G.over) return;
    if (G.pendingPick && ['1', '2', '3'].includes(ev.key)) { const k = G.deck[+ev.key - 1]; if (k) choose(k); return; }
    if (ev.key === ' ') { ev.preventDefault(); if (G.paused) closePause(); else openPause(); return; }
    if (G.paused) return;
    if (ev.key === 'n' || ev.key === 'N') { OH.Sim.skip(); }
    if (ev.key === 'f' || ev.key === 'F') cycleSpeed();
  }

  // ---------- coach, toasts, banners ----------
  function coach(o) {
    const c = $('coach');
    c.innerHTML = `${o.step ? `<div class="cstep">${o.step}</div>` : ''}<h3>${o.title}</h3><p>${o.text}</p>${o.btn ? `<div class="crow"><span></span><button class="btn hot" id="coachBtn">${o.btn}</button></div>` : ''}`;
    c.classList.remove('hidden');
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    if (o.btn) $('coachBtn').onclick = o.onBtn;
    clearTimeout(c._t);
    if (o.auto) c._t = setTimeout(() => c.classList.add('hidden'), o.auto);
  }
  const hideCoach = () => $('coach').classList.add('hidden');
  function toast(text, kind, ms) {
    const box = $('toasts');
    while (box.children.length > 2) box.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.innerHTML = `<span class="dot"></span><span>${text}</span>`;
    box.appendChild(d);
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 320); }, ms || 3200);
  }
  function banner(text, sub, col) {
    const b = $('banner');
    b.innerHTML = `<div class="bn-t" style="--bc:${col || '#FF4F8B'}">${text}</div>${sub ? `<div class="bn-s">${sub}</div>` : ''}`;
    b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.add('hidden'), 2600);
  }

  // ---------- upgrade picker ----------
  function openPicker() {
    const p = $('picker');
    const first = G.picks === 0;
    const fams = OH.FAMILIES;
    p.innerHTML = `<div class="pk-in">
      <div class="pk-head"><div class="pk-kick">${first ? 'Your first upgrade' : 'Upgrade ' + (G.picks + 1)}</div>
      <h2>Pick one</h2>
      ${first ? '<p>Every upgrade is one way to change behaviour. <b style="color:#7FA8FF">Direct the Rider</b> with clear, timely information. <b style="color:#FF8FB8">Motivate the Elephant</b> through feelings and belonging. <b style="color:#FFB46B">Shape the Path</b> so the right thing is the easy thing.</p>' : ''}</div>
      <div class="pk-cards">${G.deck.map((k, i) => {
        const C = OH.CARDS[k], F = fams[C.fam], l = OH.Sim.lvl(k);
        return `<button class="pk-card" data-k="${k}" style="--fc:${F.col}">
          <span class="pk-fam">${F.name}</span>
          <span class="pk-ic">${cardIcon(C.icon)}</span>
          <span class="pk-name">${C.name}${l ? ' <em>Level 2</em>' : ''}</span>
          <span class="pk-d">${C.d[Math.min(l, 1)]}</span>
          <span class="pk-key">${i + 1}</span>
        </button>`;
      }).join('')}</div></div>`;
    p.classList.remove('hidden');
    p.querySelectorAll('.pk-card').forEach((b) => b.addEventListener('click', () => choose(b.dataset.k)));
  }
  function choose(k) {
    if (!G || !G.pendingPick) return;
    const el = document.querySelector(`.pk-card[data-k="${k}"]`);
    if (el) el.classList.add('chosen');
    setTimeout(() => {
      $('picker').classList.add('hidden');
      const wasPhase1 = G.phase === 1;
      OH.Sim.pickCard(k);
      renderBuild();
      if (wasPhase1) {
        G.hold = true;
        coach({
          step: 'Floor 4 opens', title: 'Now the whole floor',
          text: `It's 09:30. Sixteen people, one day. Get <b>${CFG.GOAL}</b> of them to Habit by 17:30. Phishing, strangers, sales calls and the boss are on their way. Keep picking upgrades as the bar fills.`,
          btn: 'Open the floor', onBtn: () => { hideCoach(); G.hold = false; OH.Sim.beginPhase2(); revealHud(); },
        });
      }
    }, 260);
  }
  function renderBuild() {
    const b = $('build');
    const ks = Object.keys(G.cards);
    if (!ks.length) { b.classList.add('hidden'); return; }
    b.innerHTML = ks.map((k) => {
      const C = OH.CARDS[k];
      return `<span class="bchip" style="--fc:${OH.FAMILIES[C.fam].col}" title="${C.name}"><span class="bi">${cardIcon(C.icon)}</span>${C.name}${G.cards[k] > 1 ? ' <em>2</em>' : ''}</span>`;
    }).join('');
    b.classList.remove('hidden');
  }

  // ---------- per-frame ----------
  let last = 0;
  UI.frame = function (dt) {
    if (!G) return;
    OH.Sim.frame(dt);
    for (const ev of G.events) handle(ev);
    G.events.length = 0;
    beats();
    const now = performance.now();
    if (now - last > 90) { last = now; hud(); }
  };

  function beats() {
    if (G.phase === 0 && G.beat === 'samLeft' && !shown.samLeft) {
      shown.samLeft = 1;
      coach({ title: 'Sam walked off', text: 'Their screen is unlocked and anyone could see it. <b>Tap Sam</b> (or the flashing desk) to catch the moment.' });
    }
    if (G.phase === 0 && G.people[0].habit && !shown.samDone) {
      shown.samDone = 1;
      setTimeout(() => {
        G.hold = true;
        coach({
          title: "That's the game", text: 'Catch people at the moment and their <b>resistance</b> drops. At zero, it becomes a habit and they lock up by themselves. Now for the rest of Sam\'s team.',
          btn: 'Bring in the team', onBtn: () => {
            G.hold = false; OH.Sim.beginPhase1(); revealHud();
            coach({ title: "Sam's pod", text: 'Five more people are arriving. Catch them when they walk off. Fill the <b>Next upgrade</b> bar to earn your first upgrade.' });
          },
        });
      }, 900);
    }
    if (G.pendingPick && $('picker').classList.contains('hidden')) { hideCoach(); openPicker(); }
  }

  function handle(ev) {
    if (ev.kind === 'end') { setTimeout(showReport, 900); return; }
    if (ev.kind === 'banner') {
      banner(ev.text, ev.sub, ev.col);
      if (ev.text.startsWith('Phishing') && !shown.phish) { shown.phish = 1; coach({ title: 'Phishing wave', text: 'Red envelopes have landed on desks. <b>Tap them</b> before the timer runs out, or people click.', auto: 7000 }); }
      if (ev.text.startsWith('A stranger') && !shown.stranger) { shown.stranger = 1; coach({ title: 'Who is that?', text: 'A stranger is looking for an unlocked screen. Tap them when a confident colleague (at Habit, or under 50) is inside the yellow circle. People at Habit will challenge them if they get close.', auto: 9000 }); }
      if (ev.text.startsWith('The boss') && !shown.boss) { shown.boss = 1; coach({ title: 'Gavin has arrived', text: 'Gavin has a lot of resistance and drags his neighbours back. Catch his moments, and use Elephant upgrades: they hit him harder.', auto: 9000 }); }
      return;
    }
    if (ev.kind === 'warn') { toast(ev.text, 'wave', 4500); return; }

  }

  function hud() {
    const S = OH.Sim;
    $('hudTime').textContent = fmtTime(G.t);
    $('hudDay').style.width = clamp((G.t - G.S.dayStart) / (G.S.end - G.S.dayStart), 0, 1) * 100 + '%';
    const hc = S.habitCount(), n = S.staff().length, goal = G.phase < 2 ? 6 : CFG.GOAL;
    $('hudHab').textContent = hc;
    $('hudHabTxt').textContent = G.phase < 2 ? 'of Sam\'s pod at Habit' : `of ${n} at Habit (goal ${goal})`;
    const base = G.phase < 2 ? 6 : n;
    $('hudBar').style.width = Math.min(100, (hc / base) * 100) + '%';
    $('hudBar').classList.toggle('hit', G.phase >= 2 && hc >= goal);
    $('hudMark').style.display = G.phase < 2 ? 'none' : '';
    $('hudMark').style.left = `calc(${(goal / n) * 100}% - 1px)`;
    const lo = S.prevThreshold(), hi = S.threshold();
    $('hudMeterBar').style.width = clamp((G.meter - lo) / (hi - lo), 0, 1) * 100 + '%';
    const sm = S.streakMult();
    $('hudStreak').textContent = G.streak >= 2 ? `${G.streak} in a row${sm > 1 ? ' (+' + Math.round((sm - 1) * 100) + '%)' : ''}` : '';
    const tr = $('resTrust'), sc = $('resSec');
    tr.querySelector('b').textContent = Math.round(G.trust) + '%';
    sc.querySelector('b').textContent = Math.round(G.security) + '%';
    tr.classList.toggle('warn', G.trust < 70 && G.trust >= 40); tr.classList.toggle('bad', G.trust < 40);
    sc.classList.toggle('warn', G.security < 60 && G.security >= 30); sc.classList.toggle('bad', G.security < 30);
  }

  // ---------- report ----------
  function showReport() {
    if (!G || !G.report) return;
    const R = G.report;
    hideCoach(); $('banner').classList.add('hidden'); $('picker').classList.add('hidden');
    progress.plays++; progress.stars = Math.max(progress.stars, R.stars); progress.best = Math.max(progress.best, R.habits); save();
    const head = R.why === 'breach' ? 'Security breached' : R.outcome === 'win' ? 'Floor 4 is secure' : R.outcome === 'partial' ? 'Nearly there' : 'Not this time';
    const col = R.outcome === 'win' ? '#10B27C' : R.outcome === 'partial' ? '#FF7A1A' : '#E8434F';
    const stars = [0, 1, 2].map((k) => `<span style="animation-delay:${0.2 + k * 0.15}s;display:inline-flex">${ICON.star(k < R.stars)}</span>`).join('');
    const fam = R.fams;
    const tot = Math.max(1, fam.rider + fam.elephant + fam.path);
    const famBar = ['rider', 'elephant', 'path'].map((k) => fam[k] ? `<div style="flex:${fam[k]};background:${OH.FAMILIES[k].col}">${OH.FAMILIES[k].short} ${fam[k]}</div>` : '').join('');
    const best = R.lines.find((l) => l.good) || R.lines[0];
    const rest = R.lines.filter((l) => l !== best);
    const li = (l) => `<li class="${l.good ? 'good' : 'bad'}"><i>${l.good ? ICON.tick : ICON.cross}</i><span>${l.text}</span></li>`;
    const C = 2 * Math.PI * 52;
    $('reportCard').innerHTML = `
      <div class="r-top">
        <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke="#E4E0F2" stroke-width="14" fill="none"/>
          <circle cx="60" cy="60" r="52" stroke="${col}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - R.habits / R.n)}"/></svg>
          <div class="rv"><b>${R.habits}/${R.n}</b><span>at Habit</span></div></div>
        <div class="r-head"><div class="kick">Floor 4 / End of day</div><h2 class="display">${head}</h2>
          <div class="bigstars">${stars}</div>
          <p>${R.why === 'breach' ? 'Security hit zero before 17:30.' : `You needed ${R.goal}. ${R.stars < 3 && R.outcome === 'win' ? 'Convert Gavin for the third star.' : ''}`}</p></div>
      </div>
      <div class="r-build"><div class="rb-l"><small>Your build</small><b>${R.build}</b></div>${tot ? `<div class="distbar">${famBar}</div>` : ''}</div>
      ${best ? `<ul class="r-lines">${li(best)}</ul>` : ''}
      <div class="r-tip"><small>Try this next time</small>${R.tip}</div>
      <div class="quest"><div class="q-k">Real-world quest <em>Concept</em></div><b>Thank a colleague for something they did this week.</b><span>When they react, your floor's kudos wall grows in the tower. Real actions power the game.</span></div>
      <details class="more"><summary>See the full day</summary>
        <ul class="r-lines">${rest.map(li).join('')}</ul>
        <div class="metrics">
          <div class="metric"><b>${G.stats.caught}</b><span>Moments caught</span></div>
          <div class="metric"><b>${G.stats.missed}</b><span>Moments missed</span></div>
          <div class="metric"><b>${Math.round(R.trust)}%</b><span>Trust</span></div>
          <div class="metric"><b>${Math.round(R.security)}%</b><span>Security</span></div>
        </div>
      </details>
      <div class="btnrow"><button class="btn hot" id="rRetry">Play again</button><button class="btn" id="rTower">Back to the tower</button></div>`;
    $('scrReport').classList.remove('hidden');
    $('scrReport').scrollTop = 0;
    $('rRetry').onclick = startGame;
    $('rTower').onclick = () => UI.showStart();
  }
  UI.getG = () => G;
})();
