/* OFFICE HOURS: interface, input, screens and the lobby tutorial */
(function () {
  const OH = window.OH;
  const { fmtTime, clamp } = OH;
  const CFG = OH.CFG;
  const $ = (id) => document.getElementById(id);

  const ICON = {
    broadcast: '<svg viewBox="0 0 24 24"><path d="M3 9.5v5h3l7.5 4.5V5L6 9.5H3z" fill="#fff"/><path d="M16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    poster: '<svg viewBox="0 0 24 24"><rect x="4.5" y="2.5" width="15" height="11.5" rx="2.5" fill="#fff"/><path d="M12 14v7M8 21h8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M9 8.5l2 2 4-4" stroke="#FF4F8B" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    champion: '<svg viewBox="0 0 24 24"><circle cx="11" cy="7.5" r="3.6" fill="#fff"/><path d="M3.5 21.5c0-4.4 3.3-7.5 7.5-7.5s7.5 3.1 7.5 7.5z" fill="#fff"/><path d="M19.5 1.5l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="#FFE14D"/></svg>',
    nudge: '<svg viewBox="0 0 24 24"><rect x="7.5" y="2.5" width="9" height="19" rx="2.5" fill="#fff"/><rect x="9.5" y="5" width="5" height="11" rx="1" fill="#FF7A1A"/><path d="M4 8.5c-1.3 2-1.3 5 0 7M20 8.5c1.3 2 1.3 5 0 7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    recognition: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 16.9l-5.6 3 1.1-6.3L2.9 9.2l6.3-.9z" fill="#fff"/></svg>',
    budget: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#FFB800"/><path d="M14.5 8.5c-.5-1-1.5-1.5-2.6-1.5-1.6 0-2.4 1-2.4 2.4V14H8m1.5-2.5H13M8 16.5h7.5" stroke="#120E2A" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    attn: '<svg viewBox="0 0 24 24"><path d="M1.5 12s4-7 10.5-7 10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z" fill="#8C4BFF"/><circle cx="12" cy="12" r="3.5" fill="#fff"/></svg>',
    trust: '<svg viewBox="0 0 24 24"><path d="M12 21s-8.5-5.3-8.5-11.3A4.8 4.8 0 0112 6.6a4.8 4.8 0 018.5 3.1C20.5 15.7 12 21 12 21z" fill="#FF4F8B"/></svg>',
    fat: '<svg viewBox="0 0 24 24"><rect x="2" y="6.5" width="17" height="11" rx="2.5" fill="none" stroke="#FF7A1A" stroke-width="2.4"/><rect x="20" y="10" width="2.5" height="4" rx="1" fill="#FF7A1A"/><rect x="4.5" y="9" width="5" height="6" rx="1" fill="#FF7A1A"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M7 10V7.5a5 5 0 0110 0V10" stroke="#fff" stroke-width="2.4" fill="none"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#fff"/></svg>',
    star: (on) => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 16.9l-5.6 3 1.1-6.3L2.9 9.2l6.3-.9z" fill="${on ? '#FFB800' : 'none'}" stroke="${on ? '#C98A00' : '#3B3F6B'}" stroke-width="1.6"/></svg>`,
    tick: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#10B27C" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="#FF7A1A" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  };
  const TOOL_COL = { broadcast: '#2F6BFF', poster: '#FF4F8B', champion: '#14B8A6', nudge: '#FF7A1A', recognition: '#10B27C' };

  const UI = (OH.UI = { tool: null, selected: null, hover: null });
  let G = null;
  let progress = OH.store.get('oh.progress', null) || { unlocked: 1, stars: {}, seen: {} };
  if (progress.unlocked < 1) progress.unlocked = 1;
  const saveProgress = () => OH.store.set('oh.progress', progress);
  let tut = null; // tutorial state
  const hintsShown = {};
  let rotateDismissed = false;

  // ---------- build ----------
  UI.init = function () {
    $('btnPause').innerHTML = ICON.pause;
    $('resBudget').querySelector('.ri').innerHTML = ICON.budget;
    $('resAttn').querySelector('.ri').innerHTML = ICON.attn;
    $('resTrust').querySelector('.ri').innerHTML = ICON.trust;
    $('resFat').querySelector('.ri').innerHTML = ICON.fat;
    buildToolbar();
    $('btnPause').onclick = () => openPause();
    $('btnResume').onclick = () => closePause();
    $('btnRestart').onclick = () => { closePause(); UI.showBrief(G.li); };
    $('btnQuit').onclick = () => { closePause(); UI.showStart(); };
    $('btnSpeed').onclick = cycleSpeed;
    $('btnReset').onclick = () => {
      const b = $('btnReset');
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to wipe all stars'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset progress'; }, 3000); return; }
      delete b.dataset.armed; b.textContent = 'Reset progress';
      progress = { unlocked: 1, stars: {}, seen: {} }; saveProgress(); UI.showStart(); toast('Progress reset.', 'info');
    };
    $('btnRotateOk').onclick = () => { rotateDismissed = true; checkRotate(); };
    $('howto').innerHTML = howToHTML();
    bindCanvas();
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', () => { UI.layout(); checkRotate(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { UI.layout(); checkRotate(); }, 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over && !G.paused && $('scrStart').classList.contains('hidden')) openPause(); });
    UI.showStart();
    checkRotate();
  };

  function howToHTML() {
    const leg = OH.STATES.map((s, i) => `<span><i style="border-color:${OH.STATE_COL[i]}"></i>${s}</span>`).join('');
    return `
      <div><b>Watch</b>Rings under people show how far along they are.<div class="legend">${leg}</div></div>
      <div><b>Act</b>Pick a tool at the bottom, then tap the office or a person. Each tool costs budget and needs time to recharge.</div>
      <div><b>Time it</b>Busy people ignore messages. Catch them at the moment the behaviour happens.</div>
      <div><b>Mind trust</b>Too many messages wear people out. Fatigue and low trust make everything weaker.</div>`;
  }

  function buildToolbar() {
    const tb = $('toolbar');
    tb.innerHTML = '';
    CFG.TOOL_ORDER.forEach((k, i) => {
      const T = CFG.TOOLS[k];
      const b = document.createElement('button');
      b.className = 'tool'; b.id = 'tool-' + k; b.dataset.tool = k;
      b.innerHTML = `<span class="key">${i + 1}</span><span class="ti" style="background:${TOOL_COL[k]}">${ICON[k]}</span><span class="tn">${T.name}</span><span class="tc">£${T.cost}</span><span class="cdv"></span><span class="cdt"></span>`;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); onToolClick(k); });
      tb.appendChild(b);
    });
  }

  // ---------- layout ----------
  UI.layout = function () {
    const w = window.innerWidth, h = window.innerHeight;
    let area = { x: 8, y: 8, w: w - 16, h: h - 16 };
    if (G && !$('hud').classList.contains('hidden')) {
      const hud = $('hud').getBoundingClientRect();
      const tb = $('toolbar').getBoundingClientRect();
      const rail = getComputedStyle($('toolbar')).flexDirection === 'column';
      const top = hud.bottom + 2;
      if (rail) area = { x: 6, y: top, w: tb.left - 12, h: h - top - 6 };
      else area = { x: 8, y: top, w: w - 16, h: tb.top - top - 8 };
    }
    OH.R.resize(w, h, area);
  };

  function checkRotate() {
    const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 760;
    $('rotate').classList.toggle('hidden', !portrait || rotateDismissed);
  }

  // ---------- screens ----------
  function hideAll() {
    ['scrStart', 'scrBrief', 'scrPause', 'scrReport'].forEach((id) => $(id).classList.add('hidden'));
  }
  function setPlaying(on) {
    $('hud').classList.toggle('hidden', !on);
    $('toolbar').classList.toggle('hidden', !on);
    if (!on) { $('panel').classList.add('hidden'); $('hint').classList.add('hidden'); $('coach').classList.add('hidden'); }
    UI.layout();
  }

  UI.showStart = function () {
    hideAll();
    G = null; OH.Sim.G = null; UI.tool = null; UI.selected = null; tut = null;
    setPlaying(false);
    $('scrStart').classList.remove('hidden');
    const t = $('tower');
    const floors = OH.LEVELS.map((L, i) => ({ L, i })).reverse();
    t.innerHTML = '<div class="roof">The Meridian</div>' + floors.map(({ L, i }) => {
      const locked = i > progress.unlocked;
      const st = progress.stars[L.id] || 0;
      const isNew = !locked && !(L.id in progress.stars) && i === nextFloor();
      const stars = [0, 1, 2].map((k) => ICON.star(k < st)).join('');
      return `<button class="flr ${locked ? 'locked' : ''}" data-i="${i}" ${locked ? 'aria-disabled="true"' : ''}>
        ${isNew ? `<span class="new">${i === 0 ? 'Start here' : 'Next'}</span>` : ''}
        <span class="fn">${L.floor}</span>
        <span class="fx"><b>${L.title}</b><span>${locked ? 'Clear the floor below to unlock' : L.behaviour}</span></span>
        ${locked ? `<span class="ti" style="width:22px">${ICON.lock}</span>` : `<span class="stars">${stars}</span>`}
      </button>`;
    }).join('') + '<div class="base"></div>';
    t.querySelectorAll('.flr').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.i;
      if (i > progress.unlocked) { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; }
      UI.showBrief(i);
    }));
  };
  function nextFloor() {
    for (let i = 0; i <= progress.unlocked; i++) if (!(OH.LEVELS[i].id in progress.stars)) return i;
    return -1;
  }

  UI.showBrief = function (li) {
    hideAll();
    G = OH.Sim.start(li);
    G.paused = true;
    setPlaying(true);
    UI.tool = null; UI.selected = null;
    const L = G.L;
    const firstUse = (k) => OH.LEVELS.findIndex((x) => x.tools.includes(k));
    const tools = CFG.TOOL_ORDER.map((k) => {
      const has = L.tools.includes(k);
      const isNew = has && firstUse(k) === li && li > 0;
      return `<span class="tchip ${has ? '' : 'lock'} ${isNew ? 'new' : ''}"><span class="ti" style="background:${has ? TOOL_COL[k] : '#3B3170'}">${has ? ICON[k] : ICON.lock}</span>${CFG.TOOLS[k].name}${isNew ? '<em>New</em>' : ''}</span>`;
    }).join('');
    const n = L.staff, need = Math.ceil(L.target * n - 1e-9);
    $('briefCard').innerHTML = `
      <div class="bcol">
      <div class="bhead"><div class="bfl">${L.floor}</div><div><div class="bsub">${L.floor === 'G' ? 'Ground floor / Induction day' : 'Floor ' + L.floor + ' / The Meridian'}</div><h2 class="display">${L.title}</h2></div></div>
      <div class="goal"><small>Today's goal</small><b>${L.behaviour}</b><span>Get at least ${need} of ${n} people (${Math.round(L.target * 100)}%) to ${L.verbShort} by ${fmtTime(L.end)}.</span></div>
      <p class="intro">${L.intro}</p>
      </div><div class="bcol">
      <div class="tools-row">${tools}</div>
      <div class="tipbox"><b>Tip.</b> ${L.tip}</div>
      <div class="btnrow"><button class="btn hot" id="btnGo">${L.tutorial ? 'Start induction' : 'Start the day'}</button><button class="btn" id="btnBack">Back</button></div></div>`;
    $('scrBrief').classList.remove('hidden');
    $('btnGo').onclick = () => { $('scrBrief').classList.add('hidden'); begin(); };
    $('btnBack').onclick = () => UI.showStart();
  };

  function begin() {
    G.paused = false;
    G.speed = 1; $('btnSpeed').textContent = '1×';
    if (G.L.tutorial) startTutorial();
    UI.layout();
  }

  function openPause() {
    if (!G || G.over) return;
    G.paused = true;
    $('scrPause').classList.remove('hidden');
  }
  function closePause() {
    $('scrPause').classList.add('hidden');
    if (G) G.paused = false;
  }
  function cycleSpeed() {
    if (!G) return;
    const sp = CFG.SPEEDS;
    G.speed = sp[(sp.indexOf(G.speed) + 1) % sp.length];
    $('btnSpeed').textContent = G.speed + '×';
  }

  // ---------- tools ----------
  function onToolClick(k) {
    if (!G || G.over || G.paused) return;
    const c = OH.Sim.canUse(k);
    const el = $('tool-' + k);
    if (!c.ok && !(c.why === 'cooldown' && k === 'nudge')) {
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      if (c.why === 'locked') {
        const i = OH.LEVELS.findIndex((x) => x.tools.includes(k));
        toast(`${CFG.TOOLS[k].name} unlocks on ${OH.LEVELS[i].floor === 'G' ? 'the ground floor' : 'Floor ' + OH.LEVELS[i].floor}.`, 'info');
      } else if (c.why === 'cooldown') toast(`${CFG.TOOLS[k].name} is recharging for another ${Math.ceil(OH.Sim.cdLeft(k))} minutes.`, 'info');
      else if (c.why === 'budget') toast('Not enough budget left for that.', 'bad');
      return;
    }
    UI.tool = UI.tool === k ? null : k;
    updateHint();
  }
  function updateHint() {
    const h = $('hint');
    if (!UI.tool) { h.classList.add('hidden'); return; }
    h.innerHTML = `<span>${CFG.TOOLS[UI.tool].verb}</span><button id="hintX">Cancel</button>`;
    h.classList.remove('hidden');
    $('hintX').onclick = (e) => { e.stopPropagation(); UI.tool = null; updateHint(); };
  }

  function personAt(wx, wy) {
    if (!G) return null;
    const s = OH.R.view().s;
    const rad = Math.max(0.7, 22 / s);
    let best = null, bd = 99;
    for (const e of G.people) {
      if (!e.present) continue;
      const d = Math.hypot(e.x - wx, (e.y - 0.15) - wy);
      if (d < rad && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function tap(px, py) {
    if (!G || G.over || G.paused) return;
    const w = OH.R.toWorld(px, py);
    const inMap = w.x >= 0 && w.y >= 0 && w.x < G.map.w && w.y < G.map.h;
    const S = OH.Sim;
    const k = UI.tool;
    const resFail = (r) => {
      if (!r || r.ok) return false;
      if (r.why === 'notyet') toast('Recognise someone who just did it. Look for a green glow.', 'info');
      else if (r.why === 'absent') toast('They are not in the office right now.', 'info');
      else if (r.why === 'spot') toast('Pick an open floor spot.', 'info');
      else if (r.why === 'cooldown') toast('Still recharging.', 'info');
      else if (r.why === 'budget') toast('Not enough budget left for that.', 'bad');
      return true;
    };
    if (k === 'broadcast' || k === 'poster' || k === 'champion') {
      if (!inMap) return;
      const r = k === 'broadcast' ? S.broadcast(w.x, w.y) : k === 'poster' ? S.poster(w.x, w.y) : S.champion(w.x, w.y);
      if (!resFail(r)) { bumpRes('resBudget'); UI.tool = null; updateHint(); }
      return;
    }
    const e = personAt(w.x, w.y);
    if (k === 'nudge' || k === 'recognition') {
      if (!e) { toast(k === 'nudge' ? 'Tap a person to nudge them.' : 'Tap a person to recognise them.', 'info'); return; }
      const r = k === 'nudge' ? S.nudge(e) : S.recognise(e);
      if (!resFail(r)) { bumpRes('resBudget'); UI.selected = e.id; if (k === 'recognition' || S.canUse('nudge').why === 'budget') { UI.tool = null; updateHint(); } }
      return;
    }
    UI.selected = e ? e.id : null;
    renderPanel(true);
  }

  function bindCanvas() {
    const cv = $('game');
    let down = null;
    cv.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, y: ev.clientY, t: performance.now() }; });
    cv.addEventListener('pointerup', (ev) => {
      if (!down) return;
      const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      down = null;
      if (moved < 14) tap(ev.clientX, ev.clientY);
    });
    cv.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'mouse' && G) {
        const w = OH.R.toWorld(ev.clientX, ev.clientY);
        OH.R.pointer = (w.x >= 0 && w.y >= 0 && w.x < G.map.w && w.y < G.map.h) ? w : null;
        const e = personAt(w.x, w.y);
        UI.hover = e ? e.id : null;
        cv.style.cursor = e || UI.tool ? 'pointer' : 'default';
      }
    });
    cv.addEventListener('pointerleave', () => { OH.R.pointer = null; UI.hover = null; });
  }

  function onKey(ev) {
    if (!G || G.over) return;
    if (!$('scrBrief').classList.contains('hidden') || !$('scrReport').classList.contains('hidden')) return;
    if (ev.key === ' ') { ev.preventDefault(); if (G.paused) closePause(); else openPause(); return; }
    if (ev.key === 'Escape') { if (UI.tool) { UI.tool = null; updateHint(); } else { UI.selected = null; renderPanel(true); } return; }
    if (G.paused) return;
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 5) onToolClick(CFG.TOOL_ORDER[n - 1]);
    if (ev.key === 'f' || ev.key === 'F') cycleSpeed();
  }

  // ---------- toasts ----------
  function toast(text, kind, ms) {
    const box = $('toasts');
    while (box.children.length > 2) box.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.innerHTML = `<span class="dot"></span><span>${text}</span>`;
    box.appendChild(d);
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 320); }, ms || 3200);
  }
  UI.toast = toast;
  function bumpRes(id) { const el = $(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  // ---------- coach / tutorial ----------
  function showCoach(o) {
    const c = $('coach');
    c.innerHTML = `${o.step ? `<div class="cstep">${o.step}</div>` : ''}<h3>${o.title}</h3><p>${o.text}</p>
      <div class="crow">${o.skip ? '<button class="skip" id="coachSkip">Skip induction</button>' : '<span></span>'}${o.btn ? `<button class="btn hot" id="coachBtn">${o.btn}</button>` : ''}</div>`;
    c.classList.remove('hidden');
    if (o.btn) $('coachBtn').onclick = o.onBtn;
    if (o.skip) $('coachSkip').onclick = () => { endTutorial(); };
    document.querySelectorAll('.tool.pulse').forEach((t) => t.classList.remove('pulse'));
    if (o.pulse) $('tool-' + o.pulse).classList.add('pulse');
  }
  function hideCoach() {
    $('coach').classList.add('hidden');
    document.querySelectorAll('.tool.pulse').forEach((t) => t.classList.remove('pulse'));
  }

  const TUT = [
    { title: 'Welcome to the Meridian', text: "You run employee experience for the whole tower. You can't order anyone to do anything. You can only shape what happens around them.", btn: 'Next', hold: true },
    { title: 'Read the rings', text: 'The ring under each person shows how far along they are, from <b style="color:#9EA2FF">Unaware</b> to <b style="color:#3DE3A8">Habit</b>. A filled ring means they are doing it.', btn: 'Next', hold: true },
    { title: 'Meet someone', text: 'Tap a person as they walk in to see what they are thinking.', cond: () => UI.selected != null },
    { title: 'Send a broadcast', text: 'Tap <b>Broadcast</b>, then tap anywhere in the lobby. Watch the message ripple out.', cond: () => G.stats.broadcasts > 0, pulse: 'broadcast' },
    { title: 'Now get the timing right', text: 'A broadcast makes people aware. Changing what they do takes a nudge at the right moment. Tap <b>Nudge</b>, then tap someone glowing orange: they are about to reach the gates.', cond: () => G.log.some((l) => l.tool === 'nudge' && l.result === 'context'), pulse: 'nudge' },
    { title: "That's the game", text: 'Keep catching people on their way to the gates. Get half the lobby showing passes by 10:45. Speed things up with the blue button.', btn: "Let's go", hold: true },
  ];
  function startTutorial() { tut = { i: 0 }; tutStep(); }
  function tutStep() {
    const s = TUT[tut.i];
    if (!s) { endTutorial(); return; }
    G.hold = !!s.hold;
    if (s.pulse && s.pulse !== UI.tool) { /* nothing */ }
    showCoach({ step: `Induction ${tut.i + 1} of ${TUT.length}`, title: s.title, text: s.text, btn: s.btn, pulse: s.pulse, skip: tut.i < TUT.length - 1,
      onBtn: () => { tut.i++; tutStep(); } });
  }
  function endTutorial() { tut = null; G.hold = false; hideCoach(); }
  function tutUpdate() {
    if (!tut) return;
    const s = TUT[tut.i];
    if (s && s.cond && s.cond()) { tut.i++; tutStep(); }
  }

  function contextHints() {
    if (!G || tut || G.over) return;
    const L = G.L;
    const hint = (id, title, text, pulse) => {
      if (hintsShown[id] || progress.seen[id]) return;
      hintsShown[id] = true; progress.seen[id] = true; saveProgress();
      showCoach({ title, text, pulse, btn: 'Got it', onBtn: hideCoach });
      setTimeout(() => { if (!$('coach').classList.contains('hidden') && $('coach').querySelector('h3').textContent === title) hideCoach(); }, 11000);
    };
    if (L.moments.includes('leaveDesk') && G.map.desks.some((d) => d.screen === 'unlocked' && d.owner != null && G.people[d.owner].mode === 'walk'))
      hint('unlockedDesk', 'A desk is flashing orange', 'Its owner just walked off without locking. Tap <b>Nudge</b> and catch them before they get far. They will go back and lock it.', 'nudge');
    else if (L.tools.includes('recognition') && G.people.some((e) => e.present && e.lastResult === 'ok' && G.t - e.lastSuccessAt < 20 && e.state >= 2) && G.t > L.start + 40)
      hint('recog', 'Someone just got it right', 'Tap <b>Recognise</b>, then the person glowing green. Thanks given in the moment helps a habit stick, and colleagues nearby notice.', 'recognition');
    else if (L.tools.includes('poster') && G.t > L.start + 25 && !G.posters.length && L.id === 'f4')
      hint('poster', 'Try a poster', 'Posters keep working all day. Put one where the behaviour happens, like right by the desks. A busy spot that is far from the action does far less.', 'poster');
    else if (L.tools.includes('champion') && G.t > L.start + 50 && !G.champ && L.id === 'f9')
      hint('champ', 'Meet Jordan, your Cyber Champion', 'People trust colleagues more than emails. Send Jordan somewhere sociable, like the kitchen at coffee time.', 'champion');
  }

  // ---------- per-frame UI ----------
  let lastHud = 0;
  UI.frame = function () {
    if (!G) return;
    for (const ev of G.events) handleEvent(ev);
    G.events.length = 0;
    tutUpdate();
    const now = performance.now();
    if (now - lastHud > 100) { lastHud = now; updateHud(); renderPanel(false); contextHints(); }
  };

  function handleEvent(ev) {
    if (ev.kind === 'end') { setTimeout(showReport, 700); return; }
    if (ev.kind === 'wave' && !ev.landed && !hintsShown.wave && !progress.seen.wave) {
      hintsShown.wave = true; progress.seen.wave = true; saveProgress();
      showCoach({ title: 'Phishing incoming', text: ev.text + ' Waves are predictable: get people ready before it lands, then nudge anyone with a red envelope.', btn: 'Got it', onBtn: hideCoach, pulse: 'broadcast' });
    }
    toast(ev.text, ev.kind, ev.kind === 'wave' ? 5000 : 3400);
  }

  function updateHud() {
    const L = G.L;
    $('hudFloor').textContent = L.floor;
    $('hudTitle').textContent = L.title;
    $('hudBeh').textContent = L.behaviour;
    $('hudTime').textContent = fmtTime(G.t);
    $('hudDay').style.width = clamp((G.t - L.start) / (L.end - L.start), 0, 1) * 100 + '%';
    const ac = OH.Sim.adoptCount(), n = G.people.length, pct = ac / n;
    $('hudPct').textContent = Math.round(pct * 100) + '%';
    $('hudTarget').textContent = `${ac} of ${n} ${L.metric} (goal ${Math.round(L.target * 100)}%)`;
    const bar = $('hudBar'); bar.style.width = pct * 100 + '%'; bar.classList.toggle('hit', pct >= L.target);
    $('hudMark').style.left = `calc(${L.target * 100}% - 1px)`;
    $('resBudget').querySelector('b').textContent = '£' + Math.round(G.budget);
    $('resAttn').querySelector('b').textContent = Math.round(G.attention) + '%';
    $('resTrust').querySelector('b').textContent = Math.round(G.trust) + '%';
    $('resFat').querySelector('b').textContent = Math.round(G.fatigue) + '%';
    $('resAttn').classList.toggle('warn', G.attention < 45);
    $('resTrust').classList.toggle('warn', G.trust < 45 && G.trust >= 30);
    $('resTrust').classList.toggle('bad', G.trust < 30);
    $('resFat').classList.toggle('warn', G.fatigue > 40 && G.fatigue <= 65);
    $('resFat').classList.toggle('bad', G.fatigue > 65);
    for (const k of CFG.TOOL_ORDER) {
      const el = $('tool-' + k), T = CFG.TOOLS[k];
      const locked = !L.tools.includes(k);
      el.classList.toggle('locked', locked);
      el.classList.toggle('sel', UI.tool === k);
      if (locked) {
        const i = OH.LEVELS.findIndex((x) => x.tools.includes(k));
        el.querySelector('.ti').innerHTML = ICON.lock;
        el.querySelector('.tc').textContent = 'Floor ' + OH.LEVELS[i].floor;
        el.classList.remove('cool');
        el.querySelector('.cdv').style.width = '0';
        continue;
      }
      el.querySelector('.ti').innerHTML = ICON[k];
      el.querySelector('.tc').textContent = '£' + T.cost;
      el.classList.toggle('poor', G.budget < T.cost);
      const left = OH.Sim.cdLeft(k);
      el.classList.toggle('cool', left > 0);
      el.querySelector('.cdv').style.width = (left > 0 ? (left / T.cd) * 100 : 0) + '%';
      el.querySelector('.cdt').textContent = left > 0 ? Math.ceil(left) + 'm' : '';
    }
    if (UI.tool) { const c = OH.Sim.canUse(UI.tool); if (!c.ok && c.why !== 'cooldown') { UI.tool = null; updateHint(); } }
  }

  let panelFor = null;
  function renderPanel(force) {
    const p = $('panel');
    if (UI.selected == null || !G) { p.classList.add('hidden'); panelFor = null; return; }
    const e = G.people[UI.selected];
    if (!e) return;
    if (!e.present && !force && panelFor === e.id && e.gone) { /* keep showing */ }
    const S = OH.Sim;
    const ladder = OH.STATES.map((s, i) => {
      const fill = i < e.state ? 100 : i === e.state ? Math.max(12, e.prog * 100) : 0;
      return `<div class="${i <= e.state ? 'on' : ''}"><div class="seg"><i style="width:${fill}%;background:${OH.STATE_COL[i]}"></i></div><span>${s}</span></div>`;
    }).join('');
    const nCan = S.canUse('nudge').ok && e.present;
    const rCan = S.canUse('recognition').ok && e.present && e.lastResult === 'ok' && G.t - e.lastSuccessAt <= 75;
    const hasN = G.L.tools.includes('nudge'), hasR = G.L.tools.includes('recognition');
    const html = `<button class="p-x" id="pX" aria-label="Close">×</button>
      <div class="p-top"><canvas id="pPic"></canvas><div><div class="p-name">${e.name}</div><div class="p-dept">${e.dept}</div><span class="p-tag" style="background:${OH.STATE_COL[e.state]}">${e.A.label}</span></div></div>
      <div class="p-act">${S.activity(e)}</div>
      <div class="ladder">${ladder}</div>
      <div class="p-ins">${S.insight(e)}</div>
      ${e.mood.label ? `<div class="p-mood">${e.mood.label}.</div>` : ''}
      <div class="p-btns">${hasN ? `<button id="pN" ${nCan ? '' : 'disabled'}>Nudge £${CFG.TOOLS.nudge.cost}</button>` : ''}${hasR ? `<button class="rec" id="pR" ${rCan ? '' : 'disabled'}>Recognise £${CFG.TOOLS.recognition.cost}</button>` : ''}</div>`;
    if (p.dataset.html === html && !force) return;
    p.dataset.html = html;
    p.innerHTML = html;
    p.classList.remove('hidden');
    if (panelFor !== e.id) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
    panelFor = e.id;
    OH.R.portrait($('pPic'), e);
    $('pX').onclick = (ev) => { ev.stopPropagation(); UI.selected = null; renderPanel(true); };
    if ($('pN')) $('pN').onclick = (ev) => { ev.stopPropagation(); const r = S.nudge(e); if (r.ok) bumpRes('resBudget'); renderPanel(true); };
    if ($('pR')) $('pR').onclick = (ev) => { ev.stopPropagation(); const r = S.recognise(e); if (r.ok) bumpRes('resBudget'); else if (r.why === 'notyet') toast('Recognise someone who just did it.', 'info'); renderPanel(true); };
  }

  // ---------- report ----------
  function showReport() {
    if (!G || !G.report) return;
    const R = G.report, L = G.L;
    hideCoach(); UI.tool = null; updateHint(); UI.selected = null; renderPanel(true);
    const prev = progress.stars[L.id] || 0;
    progress.stars[L.id] = Math.max(prev, R.stars);
    let unlockHTML = '';
    if (R.outcome === 'win' && G.li + 1 < OH.LEVELS.length && progress.unlocked < G.li + 1) {
      progress.unlocked = G.li + 1;
      const NL = OH.LEVELS[G.li + 1];
      const newTools = NL.tools.filter((k) => !OH.LEVELS.slice(0, G.li + 1).some((x) => x.tools.includes(k)));
      unlockHTML = `<div class="unlock"><span class="ti">${newTools.length ? ICON[newTools[0]] : ICON.lock.replace(/#fff/g, '#fff')}</span><span>Unlocked: Floor ${NL.floor}, ${NL.title}${newTools.length ? ` and a new tool, the ${CFG.TOOLS[newTools[0]].name}` : ''}.</span></div>`;
    }
    if (R.outcome === 'win' && G.li === 0 && progress.unlocked < 1) progress.unlocked = 1;
    saveProgress();
    const pct = Math.round(R.pct * 100);
    const C = 2 * Math.PI * 52;
    const col = R.outcome === 'win' ? '#10B27C' : R.outcome === 'partial' ? '#FF7A1A' : '#E8434F';
    const head = R.outcome === 'win' ? 'Goal reached' : R.outcome === 'partial' ? 'Nearly there' : 'Not this time';
    const sum = R.outcome === 'win'
      ? `${R.adopted} of ${R.n} people were ${L.metric} by ${fmtTime(L.end)}.`
      : `${R.adopted} of ${R.n} people were ${L.metric}. You needed ${Math.ceil(L.target * R.n - 1e-9)}.`;
    const stars = [0, 1, 2].map((k) => `<span style="animation-delay:${0.2 + k * 0.15}s;display:inline-flex">${ICON.star(k < R.stars)}</span>`).join('');
    const dist = R.dist.map((c, i) => c ? `<div style="flex:${c};background:${OH.STATE_COL[i]}">${c}</div>` : '').join('');
    const distlab = OH.STATES.map((s, i) => `<span><i style="background:${OH.STATE_COL[i]}"></i>${s}</span>`).join('');
    const lines = R.lines.map((l) => `<li class="${l.good ? 'good' : 'bad'}"><i>${l.good ? ICON.tick : ICON.cross}</i><span>${l.text}</span></li>`).join('');
    const hasNext = G.li + 1 < OH.LEVELS.length && progress.unlocked >= G.li + 1;
    $('reportCard').innerHTML = `
      <div class="r-top">
        <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke="#E4E0F2" stroke-width="14" fill="none"/>
          <circle cx="60" cy="60" r="52" stroke="${col}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - R.pct)}" style="transition:stroke-dashoffset 1s ease"/>
          <circle cx="${60 + 52 * Math.cos(L.target * 2 * Math.PI)}" cy="${60 + 52 * Math.sin(L.target * 2 * Math.PI)}" r="6" fill="#120E2A" stroke="#fff" stroke-width="2.5"/></svg>
          <div class="rv"><b>${pct}%</b><span>${L.metric}</span></div></div>
        <div class="r-head"><div class="kick">${L.floor === 'G' ? 'Lobby' : 'Floor ' + L.floor} / End of day</div><h2 class="display">${head}</h2>
          <div class="bigstars">${stars}</div><p><b>${R.title}.</b> ${sum}</p></div>
      </div>
      <div class="metrics">
        <div class="metric"><b>${R.influenced}</b><span>People influenced</span></div>
        <div class="metric"><b>${Math.round(R.aware * 100)}%</b><span>Awareness</span></div>
        <div class="metric"><b>${Math.round(R.trust)}%</b><span>Trust (from ${Math.round(R.trustStart)}%)</span></div>
        <div class="metric"><b>${Math.round(R.fatiguePeak)}%</b><span>Peak fatigue</span></div>
        <div class="metric"><b>£${Math.round(R.budget)}</b><span>Budget left of £${R.budgetStart}</span></div>
        <div class="metric"><b>${G.stats.ok}</b><span>Times done right</span></div>
        <div class="metric"><b>${G.stats.miss}</b><span>Times missed</span></div>
        <div class="metric"><b>${G.log.length}</b><span>Interventions</span></div>
      </div>
      <div class="distbar">${dist}</div><div class="distlab">${distlab}</div>
      <ul class="r-lines">${lines}</ul>
      <div class="r-tip"><small>Try this next time</small>${R.tip.now}</div>
      ${R.tip.next ? `<div class="r-tip"><small>Coming up</small>${R.tip.next}</div>` : ''}
      ${unlockHTML}
      <div class="btnrow">
        ${R.outcome === 'win' && hasNext ? '<button class="btn hot" id="rNext">Next floor</button>' : ''}
        <button class="btn ${R.outcome === 'win' && hasNext ? '' : 'primary'}" id="rRetry">Replay this floor</button>
        <button class="btn" id="rTower">Back to the tower</button>
      </div>`;
    $('scrReport').classList.remove('hidden');
    $('scrReport').scrollTop = 0;
    if ($('rNext')) $('rNext').onclick = () => UI.showBrief(G.li + 1);
    $('rRetry').onclick = () => UI.showBrief(G.li);
    $('rTower').onclick = () => UI.showStart();
  }
  UI.showReport = showReport;
  UI.getG = () => G;
})();
