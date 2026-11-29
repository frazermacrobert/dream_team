/* OFFICE HOURS: the flow of a level, the HUD, planning on foot and the screens */
(function () {
  const OH = window.OH;
  const { fmtTime, clamp, dist } = OH;
  const CFG = OH.CFG, I = OH.INTERVENTIONS;
  const $ = (id) => document.getElementById(id);

  const SVG = (inner, sw) => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${sw || 2.2}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const ICON = {
    pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#120E2A"/></svg>',
    star: (on) => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 16.9l-5.6 3 1.1-6.3L2.9 9.2l6.3-.9z" fill="${on ? '#FFB800' : 'none'}" stroke="${on ? '#C98A00' : '#3B3F6B'}" stroke-width="1.6"/></svg>`,
    tick: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#10B27C" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="#FF7A1A" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    lock: SVG('<path d="M7 10V7.5a5 5 0 0110 0V10"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#fff"/>'),
    poster: SVG('<rect x="5" y="3" width="14" height="11" rx="2" fill="#fff"/><path d="M12 14v7M8 21h8"/>'),
    screen: SVG('<rect x="2.5" y="4" width="19" height="12" rx="2"/><path d="M8 20h8M12 16v4M6.5 8.5h6M6.5 11.5h4"/>'),
    note: SVG('<path d="M5 4h14v11l-5 5H5z" fill="#fff"/><path d="M14 20v-5h5"/>'),
    champ: SVG('<circle cx="11" cy="7.5" r="3.6" fill="#fff"/><path d="M3.5 21.5c0-4.4 3.3-7.5 7.5-7.5s7.5 3.1 7.5 7.5z" fill="#fff"/><path d="M19 2.5l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1L16 4.7l2.1-.3z" fill="#fff" stroke-width="1"/>'),
    wall: SVG('<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21l2-4M16 21l-2-4"/><path d="M8 8.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7L5.5 10.3l1.7-.2z" fill="#fff" stroke-width="1"/><path d="M13 9h4M13 12h3"/>'),
    huddle: SVG('<circle cx="6" cy="9" r="2.6" fill="#fff"/><circle cx="12" cy="7" r="2.6" fill="#fff"/><circle cx="18" cy="9" r="2.6" fill="#fff"/><path d="M2 19c0-3 2-5 4-5s4 2 4 5M8 17c0-3 2-5 4-5s4 2 4 5M14 19c0-3 2-5 4-5s4 2 4 5"/>'),
    nudge: SVG('<path d="M3 10v4h3l8 5V5L6 10z" fill="#fff"/><path d="M17 9a4 4 0 010 6M19.5 6.5a8 8 0 010 11"/>'),
    coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#FFB800" stroke="#C98A00" stroke-width="2"/><path d="M12 7v10M9 9.5c0-1.2 1.3-2 3-2s3 .8 3 2-1.3 1.8-3 2.3-3 1.1-3 2.3 1.3 2 3 2 3-.8 3-2" stroke="#7A4A00" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    clk: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8.5" fill="#fff" stroke="#120E2A" stroke-width="2"/><path d="M12 8.5V13l3 2" stroke="#120E2A" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 22s-7-7.2-7-12.2A7 7 0 0119 9.8C19 14.8 12 22 12 22z" fill="#E8434F" stroke="#120E2A" stroke-width="1.6"/><circle cx="12" cy="9.8" r="2.8" fill="#fff"/></svg>',
    plus: SVG('<path d="M12 5v14M5 12h14"/>', 3),
  };
  const iconFor = (k) => ICON[I[k].icon] || ICON.lock;
  const FAMCOL = OH.R ? OH.R.FAMCOL : { rider: '#2F6BFF', elephant: '#FF4F8B', path: '#FF8A1A' };

  const UI = (OH.UI = { hover: null, hoverLabel: null });
  let phase = 'start';
  let L = null;     // the level being played
  let W = null;     // the world on screen (a day, or the planning office)
  let P = null;     // planning state
  let day1 = null;  // day one record
  let lastDay = null;
  let progress = OH.store.get('oh.v3', null) || { stars: 0, best: 0, plays: 0, seenDay1: false, bank: 0 };
  const save = () => OH.store.set('oh.v3', progress);
  let presenter = OH.store.get('oh.presenter', false);
  let rotateDismissed = false;
  const shown = {};
  UI.phase = () => phase;
  UI.world = () => W;
  UI.level = () => L;

  // ---------- init ----------
  UI.init = function () {
    $('btnPause').innerHTML = ICON.pause;
    $('hudTally').querySelector('.pi').innerHTML = ICON.pin;
    $('hudTimer').querySelector('.pi').innerHTML = ICON.clk;
    $('hudBudget').querySelector('.pi').innerHTML = ICON.coin;
    $('btnPack').innerHTML = `<span class="pk-i">${ICON.nudge}</span><b>+2</b><span class="pk-c">${ICON.coin}${I.nudges.cost}</span>`;
    $('btnPause').onclick = openPause;
    $('btnResume').onclick = closePause;
    $('btnRestart').onclick = () => { closePause(); startLevel(); };
    $('btnQuit').onclick = () => { closePause(); UI.showStart(); };
    $('btnSpeed').onclick = cycleSpeed;
    $('btnReady').onclick = () => { if (phase === 'plan') finishPlanning(); };
    $('btnPack').onclick = buyPack;
    $('ctxBtn').onclick = () => { if (P && P.near) openPicker(P.near); };
    $('btnReset').onclick = () => {
      const b = $('btnReset');
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to wipe your stars'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset progress'; }, 3000); return; }
      delete b.dataset.armed; b.textContent = 'Reset progress';
      progress = { stars: 0, best: 0, plays: 0, seenDay1: false, bank: 0 }; save(); UI.showStart();
    };
    $('btnRotateOk').onclick = () => { rotateDismissed = true; checkRotate(); };
    $('howto').innerHTML = `
      <div><b>1. Watch day one</b>Every orange screen is someone walking off without locking it. Each one drops a pin.</div>
      <div><b>2. Plan on foot</b>Walk Zoë round the office with the arrow keys, or tap where to go. Place interventions where the pins are.</div>
      <div><b>3. Day two</b>Watch your plan work. Tap anyone who walks off with an open screen to use a live nudge.</div>
      <div><b>4. Score and budget</b>Fewer incidents and more habits score higher. Spend well: what's left earns interest if you pass.</div>`;
    bindInput();
    window.addEventListener('resize', () => { UI.layout(); checkRotate(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { UI.layout(); checkRotate(); }, 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden && (phase === 'observe' || phase === 'live')) openPause(); });
    UI.showStart();
    checkRotate();
  };

  const compact = () => window.innerHeight <= 560;
  UI.layout = function () {
    const w = window.innerWidth, h = window.innerHeight;
    const hudH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 64;
    let area = { x: 0, y: 0, w, h };
    if (phase !== 'start' && phase !== 'pitch') {
      area = { x: 8, y: hudH + 4, w: w - 16, h: h - hudH - 10 };
      if (phase === 'summary') { const cw = compact() ? 300 : Math.min(460, w * 0.34); area.w -= cw + 16; }
      if (phase === 'plan' && !$('picker').classList.contains('hidden')) area.h -= $('picker').offsetHeight - 10;
    }
    OH.R.resize(w, h, area);
  };
  function checkRotate() {
    const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 760;
    $('rotate').classList.toggle('hidden', !portrait || rotateDismissed);
  }

  // ---------- start ----------
  UI.showStart = function () {
    if (OH.Pitch) OH.Pitch.stop();
    ['scrPause', 'scrScore', 'scrPitch'].forEach((id) => $(id).classList.add('hidden'));
    setPhase('start');
    W = null; P = null; L = null; OH.Sim.G = null;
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
    }).join('') + `<label class="pres"><input type="checkbox" id="presToggle" ${presenter ? 'checked' : ''}/> <span><b>Presenter mode</b> Same run every time. N skips ahead, Space pauses, F changes speed.</span></label><div class="base"></div>`;
    t.querySelectorAll('.flr').forEach((b) => b.addEventListener('click', () => {
      if (b.classList.contains('locked')) { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; }
      startLevel();
    }));
    $('presToggle').onchange = (e) => { presenter = e.target.checked; OH.store.set('oh.presenter', presenter); };
  };

  function setPhase(p) {
    phase = p;
    document.body.dataset.phase = p;
    const playing = p !== 'start' && p !== 'pitch';
    $('hud').classList.toggle('hidden', !playing);
    ['caption', 'banner', 'coach', 'summary', 'ctxBtn', 'picker', 'tip'].forEach((id) => $(id).classList.add('hidden'));
    $('presHint').classList.toggle('hidden', !presenter || !playing);
    hudShow();
    UI.layout();
  }

  function hudShow() {
    const on = (id, v) => $(id).classList.toggle('on', !!v);
    on('hudClock', phase === 'observe' || phase === 'live');
    on('hudTally', phase === 'observe' || phase === 'live' || phase === 'summary');
    on('hudTimer', phase === 'plan');
    on('hudBudget', phase === 'plan' || phase === 'live' || phase === 'summary');
    on('hudOwned', (phase === 'plan' || phase === 'live') && L && (L.plan.length || L.packs));
    on('hudNudges', phase === 'plan' || phase === 'live');
    on('btnPack', phase === 'plan');
    on('btnSpeed', phase === 'observe' || phase === 'live');
    on('btnReady', phase === 'plan');
    const names = { observe: ['Day one', 'Just watch'], summary: ['Day one', 'What happened'], plan: ['Plan', 'Place your interventions'], live: ['Day ' + (L ? L.day + 1 : 2), 'Your plan, live'] };
    const n = names[phase];
    if (n) { $('hudPhase').textContent = n[0]; $('hudSub').textContent = n[1]; }
  }

  // ---------- the level ----------
  function startLevel() {
    $('scrStart').classList.add('hidden');
    ['scrScore', 'scrPitch'].forEach((id) => $(id).classList.add('hidden'));
    if (OH.Pitch) OH.Pitch.stop();
    L = OH.Sim.newLevel(OH.LEVELS[0]);
    day1 = null; lastDay = null;
    for (const k in shown) delete shown[k];
    progress.plays++; save();
    if (progress.seenDay1 && !presenter) {
      beginObserve(true);
      coach({
        step: 'Floor 4, Level 1', title: 'Back again',
        text: "You've seen how day one goes. Watch it again, or skip straight to planning with day one's pins on the map.",
        btn: 'Skip to planning', onBtn: () => { hideCoach(); skipObserve(); },
        btn2: 'Watch day one', onBtn2: () => { hideCoach(); W.hold = false; },
      });
    } else beginObserve(false);
  }

  function beginObserve(quiet) {
    W = OH.Sim.startDay(L, 'observe', { presenter });
    W.hold = true;
    setPhase('observe');
    W.cam = Object.assign({}, camFor(W, 11.5, 4.2, true)); W.camT = Object.assign({}, W.cam);
    if (!quiet) coach({
      step: 'Floor 4, Level 1', title: 'Day one: just watch',
      text: `Six people in Product and Design. They should <b>lock their screens</b> when they leave their desks. Watch how a normal day goes, and where it goes wrong.`,
      btn: 'Start the day', onBtn: () => { hideCoach(); W.hold = false; },
    });
  }
  function skipObserve() {
    OH.Sim.runDay(L, 'observe');
    W = OH.Sim.G;
    endObserve();
  }

  function endObserve() {
    day1 = OH.Sim.commitDay(L, W);
    lastDay = day1;
    progress.seenDay1 = true; save();
    beginSummary();
  }

  function beginSummary() {
    setPhase('summary');
    const sum = OH.Sim.summary(L, day1.incidents);
    W.hot = OH.Sim.hotspots(L, day1.incidents);
    W.people = [];
    W.camT = wholeMap(W);
    const names = sum.top.slice(0, 2).map(([id, n]) => `${L.people[+id].first} (${n})`);
    const box = $('summary');
    box.innerHTML = `<div class="sm-k">End of day one</div>
      <div class="sm-big"><b>${sum.n}</b><span>screens left open</span></div>
      <ul class="sm-lines">
        ${sum.lines.map((l) => `<li>${ICON.pin}<span>${cap(l)}</span></li>`).join('')}
        ${names.length ? `<li>${ICON.pin}<span>Most often: ${names.join(' and ')}</span></li>` : ''}
      </ul>
      <p class="sm-p">The orange glows show where it happened and where people were heading. Plan around them.</p>
      <button class="btn hot" id="btnToPlan">Plan the fix</button>`;
    box.classList.remove('hidden');
    $('btnToPlan').onclick = () => beginPlan();
    hud();
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- planning on foot ----------
  function beginPlan() {
    const roundDay = L.day + 1;
    const src = lastDay || day1;
    P = {
      L, map: L.map, S: L.def, t: 505, rt: 0, mode: 'plan', people: [], plan: L.plan, slots: L.slots,
      hot: OH.Sim.hotspots(L, src.incidents), ghostPins: groupPins(src.pins), fx: [], floats: [], glow: {},
      zoe: { x: 9.5, y: 6.5, path: [], fx: 1, fy: 1, walkPhase: 0, moving: false }, near: null,
      timer: CFG.PLAN_SECONDS, running: false, roundDay, cam: null, camT: null, keys: {},
    };
    P.cam = camFor(P, P.zoe.x, P.zoe.y); P.camT = Object.assign({}, P.cam);
    W = P;
    setPhase('plan');
    const first = !shown.plan;
    shown.plan = 1;
    coach({
      step: roundDay === 2 ? 'Plan' : 'Adjust the plan', title: roundDay === 2 ? 'Plan the fix' : 'Adjust for day ' + roundDay,
      text: roundDay === 2
        ? `Walk Zoë round the office: <b>arrow keys or WASD</b>, or <b>tap where to go</b>. Stand on a <b>+</b> spot to place an intervention. Pins show day one. You have <b>${L.budget}</b> to spend and two minutes.`
        : `Habits from yesterday stick. Posters, notes and screens lose some punch when they're old news. Spend what's left where the pins still are.`,
      btn: 'Start planning', onBtn: () => { hideCoach(); P.running = true; },
    });
    hud();
  }
  function groupPins(pins) {
    const by = {};
    for (const p of pins || []) { const k = p.x + ',' + p.y; by[k] = by[k] || { x: p.x, y: p.y, n: 0 }; by[k].n++; }
    return Object.values(by);
  }

  function nearSlot() {
    const z = P.zoe;
    let best = null, bd = 1.55;
    for (const s of L.slots) {
      const d = dist(s.x, s.y, z.x, z.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function planFrame(dt) {
    if (!P) return;
    P.rt += dt;
    const z = P.zoe;
    const pickerOpen = !$('picker').classList.contains('hidden');
    if (P.running && !pickerOpen && !P.paused) {
      P.timer -= dt;
      if (P.timer <= 0) { P.timer = 0; finishPlanning(); return; }
    }
    // keyboard walking
    let vx = 0, vy = 0;
    const k = P.keys;
    if (k.ArrowLeft || k.a || k.A) vx -= 1;
    if (k.ArrowRight || k.d || k.D) vx += 1;
    if (k.ArrowUp || k.w || k.W) vy -= 1;
    if (k.ArrowDown || k.s || k.S) vy += 1;
    const sp = 3.4 * dt;
    z.moving = false;
    if ((vx || vy) && !pickerOpen) {
      z.path = []; z.goSlot = null;
      const n = Math.hypot(vx, vy);
      tryMove(z, (vx / n) * sp, (vy / n) * sp);
      z.moving = true;
    } else if (z.path.length) {
      let step = sp;
      while (step > 0 && z.path.length) {
        const n = z.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - z.x, dy = ty - z.y, d = Math.hypot(dx, dy);
        if (d <= step) { z.x = tx; z.y = ty; step -= d; z.path.shift(); }
        else { z.x += (dx / d) * step; z.y += (dy / d) * step; if (Math.abs(dx) > 0.01) z.fx = dx > 0 ? 1 : -1; z.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : z.fy; step = 0; }
      }
      z.moving = true;
      if (!z.path.length && z.goSlot) { const s = z.goSlot; z.goSlot = null; P.near = s; openPicker(s); }
    }
    if (z.moving) z.walkPhase += dt * 9;
    P.near = nearSlot();
    const cb = $('ctxBtn');
    if (P.near && !pickerOpen && P.running) {
      const s = P.near;
      const placed = L.plan.find((p) => p.slot === s.id);
      const label = placed ? I[placed.k].name : placeVerb(s);
      const key = cb.dataset.key;
      const nk = s.id + '|' + label;
      if (key !== nk) {
        cb.dataset.key = nk;
        cb.innerHTML = placed ? `<span class="cb-i" style="--fc:${FAMCOL[I[placed.k].fam]}">${iconFor(placed.k)}</span><span><b>${I[placed.k].name}</b><small>${s.label}</small></span>`
          : `<span class="cb-i plus">${ICON.plus}</span><span><b>${label}</b><small>${s.label}</small></span><kbd>E</kbd>`;
      }
      cb.classList.remove('hidden');
    } else cb.classList.add('hidden');
    // camera follows Zoë
    P.camT = camFor(P, z.x, z.y);
    easeCam(P, dt);
    hoverLabelFor();
  }
  function placeVerb(s) {
    return { wall: 'Put up a poster', screen: 'Use this screen', desk: 'Leave a note', pod: 'Fit auto-lock', social: 'Set up here', meeting: 'Book a huddle' }[s.type] || 'Place';
  }
  function tryMove(z, dx, dy) {
    const r = 0.22, map = L.map;
    const ok = (x, y) => map.isWalk(Math.floor(x - r), Math.floor(y - r)) && map.isWalk(Math.floor(x + r), Math.floor(y - r)) && map.isWalk(Math.floor(x - r), Math.floor(y + r)) && map.isWalk(Math.floor(x + r), Math.floor(y + r));
    if (ok(z.x + dx, z.y)) z.x += dx;
    if (ok(z.x, z.y + dy)) z.y += dy;
    if (Math.abs(dx) > 0.001) z.fx = dx > 0 ? 1 : -1;
    if (Math.abs(dy) > 0.001) z.fy = dy > 0 ? 1 : -1;
  }
  function walkZoeTo(wx, wy, slot) {
    const map = L.map, z = P.zoe;
    let tx = Math.floor(wx), ty = Math.floor(wy);
    if (!map.isWalk(tx, ty)) {
      let best = null, bd = 9;
      for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (map.isWalk(x, y)) { const d = dist(x + 0.5, y + 0.5, wx, wy); if (d < bd) { bd = d; best = { x, y }; } }
      if (!best) return;
      tx = best.x; ty = best.y;
    }
    const p = OH.astar(map, Math.floor(z.x), Math.floor(z.y), tx, ty);
    if (p) { z.path = p; z.goSlot = slot || null; if (!p.length && slot) { P.near = slot; openPicker(slot); } }
  }

  // picker: what can go on this spot
  function openPicker(slot) {
    if (!P || !P.running) return;
    P.zoe.path = [];
    const placed = L.plan.find((p) => p.slot === slot.id);
    const pk = $('picker');
    let cards = [];
    const allowed = L.def.interventions.filter((k) => I[k].slot === slot.type);
    for (const k of allowed) {
      const D = I[k];
      if (D.variants) D.variants.forEach((v) => cards.push({ k, v: v.k, name: D.name, sub: v.name }));
      else cards.push({ k, name: D.name });
    }
    const champTaken = L.plan.some((p) => p.k === 'champion' && p.slot !== slot.id);
    let head;
    if (placed) {
      const fresh = placed.day === P.roundDay;
      head = `<div class="pk-top"><b>${slot.label}</b><span>${fresh ? `${I[placed.k].name} is here. Remove it for a full refund, or swap it.` : `${I[placed.k].name} has been here since day ${placed.day}. It stays.`}</span>
        ${fresh ? `<button class="btn small" id="pkRemove">Remove (+${I[placed.k].cost})</button>` : ''}<button class="pk-x" id="pkClose" aria-label="Close">×</button></div>`;
      if (!fresh) cards = [];
    } else head = `<div class="pk-top"><b>${slot.label}</b><span>Pick one. Budget left: <em>${L.budget}</em></span><button class="pk-x" id="pkClose" aria-label="Close">×</button></div>`;
    const refund = placed && placed.day === P.roundDay ? I[placed.k].cost : 0;
    pk.innerHTML = head + `<div class="pk-row">${cards.map((c, i) => {
      const D = I[c.k];
      const poor = D.cost > L.budget + refund;
      const taken = c.k === 'champion' && champTaken;
      const same = placed && placed.k === c.k && (placed.v || null) === (c.v || null);
      return `<button class="pk-card ${poor || taken ? 'poor' : ''} ${same ? 'same' : ''}" data-i="${i}" style="--fc:${FAMCOL[D.fam]}" ${poor || taken || same ? 'disabled' : ''}>
        <span class="pk-fam">${OH.FAMILIES[D.fam].short}</span>
        <span class="pk-ic">${iconFor(c.k)}</span>
        <span class="pk-name">${c.name}${c.sub ? `<em>${c.sub}</em>` : ''}</span>
        <span class="pk-d">${taken ? 'Jordan is already set up somewhere else.' : D.d}</span>
        <span class="pk-cost">${ICON.coin}${D.cost}</span>
        <span class="pk-key">${i + 1}</span>
      </button>`;
    }).join('')}</div>`;
    pk.classList.remove('hidden');
    P.pickerSlot = slot; P.pickerCards = cards;
    pk.querySelectorAll('.pk-card').forEach((b) => b.addEventListener('click', () => choose(+b.dataset.i)));
    $('pkClose').onclick = closePicker;
    if ($('pkRemove')) $('pkRemove').onclick = () => { removePlaced(placed); closePicker(); };
    $('ctxBtn').classList.add('hidden');
    UI.layout();
  }
  function closePicker() { $('picker').classList.add('hidden'); if (P) P.pickerSlot = null; UI.layout(); }
  function choose(i) {
    if (!P || !P.pickerSlot) return;
    const c = P.pickerCards[i]; if (!c) return;
    const slot = P.pickerSlot;
    const placed = L.plan.find((p) => p.slot === slot.id);
    if (placed && placed.day !== P.roundDay) return;
    const refund = placed ? I[placed.k].cost : 0;
    if (I[c.k].cost > L.budget + refund) return;
    if (c.k === 'champion' && L.plan.some((p) => p.k === 'champion' && p.slot !== slot.id)) return;
    if (placed) removePlaced(placed, true);
    L.budget -= I[c.k].cost;
    L.plan.push({ k: c.k, slot: slot.id, v: c.v, day: P.roundDay, born: P.rt });
    P.fx.push({ type: 'drop', x: slot.x, y: slot.y, t0: P.rt });
    closePicker();
    hud(); renderOwned();
    if (!shown.firstPlace) { shown.firstPlace = 1; tip(`${I[c.k].name} placed. Its icon sits in the top bar. Keep going, or press Ready.`, 3200); }
  }
  function removePlaced(p, quiet) {
    const i = L.plan.indexOf(p); if (i < 0) return;
    L.plan.splice(i, 1);
    L.budget += I[p.k].cost;
    if (!quiet) { hud(); renderOwned(); }
  }
  function buyPack() {
    if (phase !== 'plan' || !P || !P.running) return;
    if (L.budget < I.nudges.cost) { $('btnPack').classList.add('shake'); setTimeout(() => $('btnPack').classList.remove('shake'), 400); return; }
    L.budget -= I.nudges.cost; L.packs++;
    hud(); renderOwned();
  }
  function finishPlanning() {
    if (phase !== 'plan') return;
    closePicker();
    beginLive();
  }

  // ---------- day two (and later) ----------
  function beginLive() {
    for (const p of L.plan) delete p.born;
    W = OH.Sim.startDay(L, 'live', { presenter });
    W.ghostPins = groupPins((lastDay || day1).pins);
    W.hold = true;
    W.cam = camFor(W, 11.5, 4.2, true); W.camT = Object.assign({}, W.cam);
    setPhase('live');
    renderOwned();
    const n = W.nudges.normal + W.nudges.champ;
    if (!shown.live) {
      shown.live = 1;
      coach({
        step: 'Day ' + W.dayIndex, title: 'Your plan goes live',
        text: `Same day, your changes. Watch each one work. If someone still walks off with an <b>orange</b> screen, <b>tap them</b> to send a live nudge. You have <b>${n}</b>.${W.nudges.champ ? ' Jordan\'s Champion nudge goes first, and it builds a habit.' : ''}`,
        btn: 'Start the day', onBtn: () => { hideCoach(); W.hold = false; },
      });
    } else {
      banner('Day ' + W.dayIndex, 'Same day, adjusted plan', '#2F6BFF');
      setTimeout(() => { if (W && W.mode === 'live') W.hold = false; }, 900);
    }
    hud();
  }

  // ---------- score ----------
  function showScore() {
    const rec = OH.Sim.commitDay(L, W);
    lastDay = rec;
    const sc = OH.Sim.score(L, W.ctx, day1.incidents.length);
    L.lastScore = sc;
    setPhase('score');
    hud();
    progress.stars = Math.max(progress.stars, sc.stars); progress.best = Math.max(progress.best, sc.pts); save();
    const head = sc.stars === 3 ? 'Floor 4 locks up' : sc.stars === 2 ? 'Real change' : sc.stars === 1 ? 'Passed' : 'Not yet';
    const col = sc.pass ? '#10B27C' : '#E8434F';
    const stars = [0, 1, 2].map((k) => `<span style="animation-delay:${0.25 + k * 0.18}s;display:inline-flex">${ICON.star(k < sc.stars)}</span>`).join('');
    const interest = OH.Sim.interest(L.budget, sc.pass);
    const reward = CFG.REWARD[sc.stars];
    const canAdjust = L.day < CFG.MAX_DAYS && sc.stars < 3;
    const famUsed = {};
    for (const p of L.plan) famUsed[I[p.k].fam] = (famUsed[I[p.k].fam] || 0) + 1;
    const worked = topWorker(W);
    const nextStar = sc.stars < 3 ? sc.need[sc.stars] - sc.pts : 0;
    const bar = (v) => clamp(v / sc.max, 0, 1) * 100;
    const card = $('scoreCard');
    card.innerHTML = `
      <div class="sc-head"><div><div class="kick">Floor 4, end of day ${W.dayIndex}</div><h2 class="display" style="color:${col}">${head}</h2></div><div class="bigstars">${stars}</div></div>
      <div class="sc-grid">
        <div class="sc-left">
          <div class="vs"><div><b>${day1.incidents.length}</b><span>Day one</span></div><i>to</i><div class="now"><b>${sc.incidents}</b><span>Day ${W.dayIndex}</span></div><p>screens left open</p></div>
          <ul class="sc-lines">
            <li><span>Incidents prevented</span><em>${sc.prevented} × ${CFG.PTS_PREVENTED}</em><b>${sc.prevented * CFG.PTS_PREVENTED}</b></li>
            <li><span>Habits formed <small>people who did it right without a nudge</small></span><em>${sc.habits} × ${CFG.PTS_HABIT}</em><b>${sc.habits * CFG.PTS_HABIT}</b></li>
            <li class="tot"><span>Score</span><em></em><b>${sc.pts}</b></li>
          </ul>
          <div class="sbar"><i style="width:${bar(sc.pts)}%"></i>${sc.need.map((n, i) => `<em style="left:${bar(n)}%" class="${sc.pts >= n ? 'got' : ''}">${ICON.star(sc.pts >= n)}</em>`).join('')}</div>
          <p class="sc-note">${sc.stars < 3 ? `${nextStar} more for the next star.` : 'Top marks.'} ${worked ? worked : ''}</p>
        </div>
        <div class="sc-right">
          <div class="bud-k">Budget</div>
          <ul class="bud">
            <li><span>Left over</span><b>${L.budget}</b></li>
            <li class="${interest ? 'plus' : 'zero'}"><span>Interest <small>${sc.pass ? `+${CFG.INTEREST_GIVE} per ${CFG.INTEREST_PER} unspent, up to ${CFG.INTEREST_MAX}` : 'only when you pass'}</small></span><b>+${interest}</b></li>
            <li class="${reward ? 'plus' : 'zero'}"><span>Reward <small>${sc.stars} star${sc.stars === 1 ? '' : 's'}</small></span><b>+${reward}</b></li>
            <li class="tot"><span>Carried forward</span><b>${L.budget + interest + reward}</b></li>
          </ul>
          <p class="bud-p">Then pitch to the board for more.</p>
        </div>
      </div>
      <div class="btnrow">
        ${canAdjust ? `<button class="btn ${sc.pass ? '' : 'hot'}" id="scAdjust"><kbd>1</kbd> Adjust plan for day ${L.day + 1}</button>` : ''}
        ${sc.pass ? `<button class="btn hot" id="scPitch"><kbd>${canAdjust ? 2 : 1}</kbd> Pitch to the board</button>` : ''}
        ${!sc.pass && L.budget < 10 ? `<button class="btn" id="scEmergency">Emergency pitch for budget</button>` : ''}
        ${!sc.pass && !canAdjust ? `<button class="btn hot" id="scRetry">Try the level again</button>` : ''}
      </div>`;
    $('scrScore').classList.remove('hidden');
    $('scrScore').scrollTop = 0;
    if ($('scAdjust')) $('scAdjust').onclick = () => { $('scrScore').classList.add('hidden'); beginPlan(); };
    if ($('scPitch')) $('scPitch').onclick = () => { $('scrScore').classList.add('hidden'); L.carry = L.budget + interest + reward; pitchIntro('board'); };
    if ($('scEmergency')) $('scEmergency').onclick = () => { $('scrScore').classList.add('hidden'); pitchIntro('emergency'); };
    if ($('scRetry')) $('scRetry').onclick = () => { $('scrScore').classList.add('hidden'); startLevel(); };
    UI.scoreKeys = [$('scAdjust'), $('scPitch')].filter(Boolean);
  }
  function topWorker(G) {
    const counts = {};
    for (const id in G.ctx.outcomes) {
      const o = G.ctx.outcomes[id];
      if ((o.kind === 'desk' || o.kind === 'route' || o.kind === 'auto') && o.cause && I[o.cause]) counts[o.cause] = (counts[o.cause] || 0) + 1;
    }
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!top) return '';
    return `Your ${I[top[0]].name.toLowerCase()} did the most work: ${top[1]} save${top[1] === 1 ? '' : 's'}.`;
  }

  // ---------- board pitch ----------
  function pitchIntro(mode) {
    setPhase('pitch');
    const em = mode === 'emergency';
    const card = $('pitchCard');
    card.innerHTML = `<div class="kick">${em ? 'Out of budget' : 'Between levels'}</div>
      <h2 class="display">${em ? 'Emergency pitch' : 'Pitch to the board'}</h2>
      <p>${em ? 'A quick, tough slot at the end of the agenda. It earns a little back, never as much as a good plan.' : 'Win the room and they fund what comes next. Knock down <b>objections</b> before they reach you. Break <b>evidence</b> crates for upgrades.'}</p>
      <div class="howrow"><div><b>Move</b>Drag, or the arrow keys</div><div><b>Speak</b>Automatic</div><div><b>Choose</b>Objections, or evidence for upgrades?</div></div>
      <div class="btnrow"><button class="btn hot" id="ptGo"><kbd>1</kbd> Start the pitch</button></div>`;
    $('scrPitch').classList.remove('hidden');
    $('ptGo').onclick = () => { $('scrPitch').classList.add('hidden'); OH.Pitch.start({ mode, presenter, onEnd: (r) => pitchResult(mode, r) }); UI.layout(); };
    UI.scoreKeys = [$('ptGo')];
  }
  function pitchResult(mode, r) {
    const em = mode === 'emergency';
    if (em) L.budget += r.payout;
    else { progress.bank = (L.carry || 0) + r.payout; save(); }
    const card = $('pitchCard');
    card.innerHTML = `<div class="kick">${em ? 'Emergency pitch' : 'The board'}</div>
      <h2 class="display">${r.payout >= (em ? 18 : 45) ? 'Approved' : r.payout >= (em ? 10 : 30) ? 'Approved, with notes' : 'A small yes'}</h2>
      <div class="pres-res"><div><b>${r.cleared}</b><span>objections answered</span></div><div><b>${r.crates}</b><span>evidence used</span></div><div class="pay"><b>+${r.payout}</b><span>budget</span></div></div>
      ${em ? `<p>Budget now <b>${L.budget}</b>. Back to the plan.</p>` : `<p>You carry <b>${progress.bank}</b> into the next level.</p>
      <div class="next"><b>Level 2: Reception</b><span>Tailgating at the door, a tighter budget, and the secure gate. Coming soon.</span></div>`}
      <div class="btnrow">${em ? `<button class="btn hot" id="ptBack"><kbd>1</kbd> Back to planning</button>` : `<button class="btn hot" id="ptAgain"><kbd>1</kbd> Play level 1 again</button><button class="btn" id="ptTower"><kbd>2</kbd> Back to the tower</button>`}</div>`;
    $('scrPitch').classList.remove('hidden');
    if ($('ptBack')) $('ptBack').onclick = () => { $('scrPitch').classList.add('hidden'); beginPlan(); };
    if ($('ptAgain')) $('ptAgain').onclick = () => { $('scrPitch').classList.add('hidden'); startLevel(); };
    if ($('ptTower')) $('ptTower').onclick = () => UI.showStart();
    UI.scoreKeys = [$('ptBack') || $('ptAgain'), $('ptTower')].filter(Boolean);
  }

  // ---------- camera ----------
  function areaAspect() { const a = OH.R.area || { w: window.innerWidth, h: window.innerHeight }; return a.h / Math.max(1, a.w); }
  function camFor(Wd, cx, cy) {
    const map = Wd.map;
    const wTiles = compact() ? 10 : window.innerWidth < 1100 ? 10 : 11;
    const w = wTiles, h = w * areaAspect();
    let x = cx - w / 2, y = cy - h / 2;
    x = w >= map.w ? (map.w - w) / 2 : clamp(x, -0.3, map.w - w + 0.3);
    y = h >= map.h ? (map.h - h) / 2 : clamp(y, -0.3, map.h - h + 0.3);
    return { x, y, w, h };
  }
  function wholeMap(Wd) {
    const map = Wd.map, asp = areaAspect();
    let w = map.w + 1, h = map.h + 1;
    if (h / w < asp) h = w * asp; else w = h / asp;
    return { x: map.w / 2 - w / 2, y: map.h / 2 - h / 2, w, h };
  }
  function easeCam(Wd, dt) {
    const k = Math.min(1, dt * 2.6);
    for (const p of ['x', 'y', 'w', 'h']) Wd.cam[p] += (Wd.camT[p] - Wd.cam[p]) * k;
  }
  function dayCamera(G, dt) {
    if (phase === 'summary') { easeCam(G, dt * 0.6); return; }
    let fx = null, fy = null;
    const live = G.live[G.live.length - 1];
    const f = live ? live.e : G.focus != null ? G.people[G.focus] : null;
    if (f && f.present && (live || G.t < G.slowUntil + 6)) { fx = f.x; fy = f.y; }
    else {
      const walkers = G.people.filter((e) => e.present && e.mode === 'walk');
      if (walkers.length) { fx = walkers.reduce((a, e) => a + e.x, 0) / walkers.length; fy = walkers.reduce((a, e) => a + e.y, 0) / walkers.length; }
      else { fx = 11.5; fy = 4.5; }
      // drift gently
      fx = (G.cam.x + G.cam.w / 2) * 0.96 + fx * 0.04; fy = (G.cam.y + G.cam.h / 2) * 0.96 + fy * 0.04;
    }
    G.camT = camFor(G, fx, fy);
    easeCam(G, dt);
  }

  // ---------- input ----------
  function bindInput() {
    const cv = $('game');
    let down = null;
    cv.addEventListener('pointerdown', (ev) => {
      down = { x: ev.clientX, y: ev.clientY, t: performance.now() };
      if (phase === 'pitch' && OH.Pitch.active()) OH.Pitch.pointer(ev.clientX, true);
    });
    cv.addEventListener('pointermove', (ev) => {
      if (phase === 'pitch' && OH.Pitch.active()) { if (down || ev.pointerType === 'mouse') OH.Pitch.pointer(ev.clientX, !!down); return; }
      if (ev.pointerType !== 'mouse' || !W || !W.map) return;
      const w = OH.R.toWorld(ev.clientX, ev.clientY);
      UI.pointer = w;
      if (phase === 'observe' || phase === 'live' || phase === 'summary') {
        let best = null, bd = 0.75;
        for (const e of W.people || []) if (e.present) { const d = Math.hypot(e.x - w.x, e.y - 0.15 - w.y); if (d < bd) { bd = d; best = e; } }
        UI.hover = best ? best.id : null;
        const tg = phase === 'live' && OH.Sim.targetAt(w.x, w.y, radius());
        cv.style.cursor = tg ? 'pointer' : 'default';
      } else cv.style.cursor = phase === 'plan' ? 'pointer' : 'default';
    });
    cv.addEventListener('pointerup', (ev) => {
      if (phase === 'pitch' && OH.Pitch.active()) { OH.Pitch.pointer(ev.clientX, false); down = null; return; }
      if (!down) return;
      const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      const held = performance.now() - down.t;
      down = null;
      if (moved < 18) tap(ev.clientX, ev.clientY, held > 450);
    });
    cv.addEventListener('pointerleave', () => { UI.hover = null; UI.pointer = null; });
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', (ev) => { if (P) P.keys[ev.key] = false; });
    window.addEventListener('blur', () => { if (P) P.keys = {}; });
  }
  const radius = () => Math.max(1.1, 46 / OH.R.view().s);
  function tap(px, py, long) {
    if (!W || !W.map) return;
    const w = OH.R.toWorld(px, py);
    if (phase === 'live') {
      if (W.hold || W.paused) return;
      const r = OH.Sim.tap(w.x, w.y, radius());
      if (r && r.kind === 'none' && !shown.missTap && W.live.length === 0) { shown.missTap = 1; tip('Save your nudges for someone walking off with an orange screen.', 2600); }
      return;
    }
    if (phase === 'plan' && P && P.running) {
      if (!$('picker').classList.contains('hidden')) { closePicker(); return; }
      // tapped a placed item: say what it is
      const pl = L.plan.map((p) => ({ p, s: L.slots.find((s) => s.id === p.slot) })).find((q) => q.s && dist(q.s.x, q.s.y, w.x, w.y) < 0.6);
      if (long && pl) { tip(I[pl.p.k].name + ': ' + I[pl.p.k].d, 2600); return; }
      let slot = null, bd = 0.75;
      for (const s of L.slots) { const d = dist(s.x, s.y, w.x, w.y); if (d < bd) { bd = d; slot = s; } }
      if (slot && dist(slot.x, slot.y, P.zoe.x, P.zoe.y) < 1.55) { openPicker(slot); return; }
      walkZoeTo(slot ? slot.x : w.x, slot ? slot.y : w.y, slot);
    }
  }
  function onKey(ev) {
    const k = ev.key;
    if (phase === 'pitch') {
      if (OH.Pitch.active()) { OH.Pitch.key(k, true); if (k === 'n' || k === 'N') OH.Pitch.finish(); if (k === ' ') { ev.preventDefault(); OH.Pitch.togglePause(); } window.onkeyup = (e) => OH.Pitch.key(e.key, false); return; }
      if (/^[1-9]$/.test(k) && UI.scoreKeys && UI.scoreKeys[+k - 1]) UI.scoreKeys[+k - 1].click();
      if ((k === 'n' || k === 'N' || k === 'Enter') && UI.scoreKeys && UI.scoreKeys[0]) UI.scoreKeys[0].click();
      return;
    }
    if (phase === 'score') {
      if (/^[1-9]$/.test(k) && UI.scoreKeys && UI.scoreKeys[+k - 1]) UI.scoreKeys[+k - 1].click();
      if ((k === 'n' || k === 'N') && UI.scoreKeys && UI.scoreKeys.length) UI.scoreKeys[UI.scoreKeys.length - 1].click();
      return;
    }
    if (phase === 'start') return;
    const coachBtn = $('coachBtn');
    const coachOpen = !$('coach').classList.contains('hidden') && coachBtn;
    if (k === ' ' && phase !== 'plan') { ev.preventDefault(); if (!$('scrPause').classList.contains('hidden')) closePause(); else if (coachOpen) coachBtn.click(); else openPause(); return; }
    if (!$('scrPause').classList.contains('hidden')) { if (k === 'Escape') closePause(); return; }
    if (coachOpen && (k === 'Enter' || k === 'n' || k === 'N' || (k === ' ' && phase === 'plan'))) { ev.preventDefault(); coachBtn.click(); return; }
    if (coachOpen && k === '2' && $('coachBtn2')) { $('coachBtn2').click(); return; }
    if (coachOpen && k === '1') { coachBtn.click(); return; }
    if (k === 'f' || k === 'F') cycleSpeed();
    if (phase === 'observe' && (k === 'n' || k === 'N')) { OH.Sim.skip(); return; }
    if (phase === 'live' && (k === 'n' || k === 'N')) { OH.Sim.skip(); return; }
    if (phase === 'summary' && (k === 'n' || k === 'N' || k === 'Enter')) { beginPlan(); return; }
    if (phase === 'plan' && P) {
      const pickerOpen = !$('picker').classList.contains('hidden');
      if (pickerOpen) {
        if (/^[1-9]$/.test(k)) choose(+k - 1);
        if (k === 'Escape' || k === 'e' || k === 'E') closePicker();
        return;
      }
      if (!P.running) return;
      if (k === 'n' || k === 'N') { finishPlanning(); return; }
      if ((k === 'e' || k === 'E' || k === 'Enter' || k === ' ') && P.near) { ev.preventDefault(); openPicker(P.near); return; }
      if (k === 'p' || k === 'P') { buyPack(); return; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) ev.preventDefault();
      P.keys[k] = true;
    }
  }

  // ---------- pause & speed ----------
  function openPause() {
    if (phase === 'start' || phase === 'pitch' || phase === 'score') return;
    if (W && W.mode !== 'plan') W.paused = true;
    if (P) P.paused = true;
    $('scrPause').classList.remove('hidden');
  }
  function closePause() { $('scrPause').classList.add('hidden'); if (W) W.paused = false; if (P) P.paused = false; }
  function cycleSpeed() {
    if (!W || (phase !== 'observe' && phase !== 'live')) return;
    const sp = [1, 2, 3];
    W.speed = sp[(sp.indexOf(W.speed) + 1) % sp.length];
    $('btnSpeed').textContent = W.speed + '×';
  }

  // ---------- coach, captions, banners, tips ----------
  function coach(o) {
    const c = $('coach');
    c.innerHTML = `${o.step ? `<div class="cstep">${o.step}</div>` : ''}<h3>${o.title}</h3><p>${o.text}</p>${o.btn ? `<div class="crow">${o.btn2 ? `<button class="btn ghost" id="coachBtn2">${o.btn2}</button>` : '<span></span>'}<button class="btn hot" id="coachBtn">${o.btn}</button></div>` : ''}`;
    c.classList.remove('hidden');
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    if (o.btn) $('coachBtn').onclick = o.onBtn;
    if (o.btn2) $('coachBtn2').onclick = o.onBtn2;
    clearTimeout(c._t);
    if (o.auto) c._t = setTimeout(() => c.classList.add('hidden'), o.auto);
  }
  const hideCoach = () => $('coach').classList.add('hidden');
  function caption(html, kind, ms) {
    const c = $('caption');
    c.className = kind || '';
    c.innerHTML = html;
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    clearTimeout(c._t);
    c._t = setTimeout(() => c.classList.add('hidden'), ms || 2600);
  }
  function banner(text, sub, col) {
    const b = $('banner');
    b.innerHTML = `<div class="bn-t" style="--bc:${col || '#FF4F8B'}">${text}</div>${sub ? `<div class="bn-s">${sub}</div>` : ''}`;
    b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.add('hidden'), 2600);
  }
  function tip(text, ms) {
    const t = $('tip');
    t.textContent = text;
    t.classList.remove('hidden');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.add('hidden'), ms || 2400);
  }

  // ---------- per-frame ----------
  let last = 0;
  UI.frame = function (dt) {
    if (phase === 'plan') { planFrame(dt); tickHud(); return; }
    const G = W;
    if (!G || !G.events) return;
    for (const ev of G.events) handle(ev);
    G.events.length = 0;
    if (phase === 'observe' || phase === 'live' || phase === 'summary') dayCamera(G, dt);
    tickHud();
  };
  function tickHud() { const now = performance.now(); if (now - last > 90) { last = now; hud(); } }

  function handle(ev) {
    const G = W;
    if (ev.kind === 'caption') caption(`<b>${ev.text.split('. ')[0]}.</b> ${ev.text.split('. ').slice(1).join('. ')}`, 'inc', 2400);
    if (ev.kind === 'open') {
      caption(`<b>${ev.e.first}</b> left the screen open. <span class="act">Tap ${ev.e.first} to nudge</span>`, 'live', 2600);
      if (!shown.firstOpen) {
        shown.firstOpen = 1;
        if (G.nudges.normal + G.nudges.champ > 0) { G.hold = true; coach({ title: 'Nudge now', text: `${ev.e.first} is walking off with the screen open. <b>Tap ${ev.e.first}</b>, or the orange desk, to send them back.`, btn: 'Got it', onBtn: () => { hideCoach(); G.hold = false; } }); }
      }
    }
    if (ev.kind === 'save') {
      const o = ev.o, D = I[o.cause];
      if (D) { G.floats.push({ text: D.name + '!', x: ev.e.x, y: ev.e.y - 1.3, col: FAMCOL[D.fam] === '#2F6BFF' ? '#9DBBFF' : FAMCOL[D.fam] === '#FF4F8B' ? '#FFB4CE' : '#FFC48A', t0: G.rt, dur: 1.4, size: 'l' }); }
      if (!shown['save' + o.cause] && D) { shown['save' + o.cause] = 1; caption(`<b>${D.name}</b> worked. ${ev.e.first} locked up.`, 'save', 2400); }
    }
    if (ev.kind === 'nudged') caption(`<b>Nudged.</b> ${ev.e.first} heads back to lock up.${ev.champ ? ' Jordan made it stick.' : ''}`, 'save', 2000);
    if (ev.kind === 'habit' && G.mode === 'live' && !shown.habitCap) { shown.habitCap = 1; caption(`<b>${ev.e.first}</b> has made it a habit.`, 'save', 2400); }
    if (ev.kind === 'end') {
      setTimeout(() => {
        if (G.mode === 'observe') endObserve();
        else showScore();
      }, 700);
    }
  }

  function hud() {
    if (!L) return;
    const G = W;
    if ((phase === 'observe' || phase === 'live') && G && G.t != null) {
      $('hudTime').textContent = fmtTime(Math.max(G.S.dayStart, G.t));
      $('hudDay').style.width = clamp((G.t - G.S.dayStart) / (G.S.dayEnd - G.S.dayStart), 0, 1) * 100 + '%';
      $('hudClock').classList.toggle('ff', OH.Sim.warpNow() >= CFG.WARP_FAST && !G.hold);
    }
    if (phase === 'observe' || phase === 'summary') {
      $('hudOpen').textContent = G && G.tally ? G.tally.open : 0;
      $('hudOpenTxt').textContent = 'screens left open';
    }
    if (phase === 'live') {
      $('hudOpen').innerHTML = `${G.tally.open}<small>vs ${day1.incidents.length}</small>`;
      $('hudOpenTxt').textContent = 'screens left open';
    }
    if (phase === 'plan' && P) {
      const t = Math.ceil(P.timer);
      $('hudTimerV').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
      $('hudTimer').classList.toggle('low', t <= 15 && P.running);
    }
    $('hudBudgetV').textContent = L.budget;
    // nudges
    let n;
    if (phase === 'live' && G.nudges) n = G.nudges;
    else n = OH.Sim.nudgeAllowance(L, L.plan, L.packs);
    const key = n.normal + '|' + n.champ;
    const box = $('hudNudges');
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      box.innerHTML = Array.from({ length: n.champ }, () => `<span class="ng champ" title="Champion nudge: builds a habit">${ICON.champ}</span>`).join('') +
        Array.from({ length: n.normal }, () => `<span class="ng" title="Live nudge">${ICON.nudge}</span>`).join('') + (n.normal + n.champ === 0 ? '<span class="ng none" title="No nudges left">0</span>' : '');
    }
    $('btnPack').classList.toggle('poor', L.budget < I.nudges.cost);
  }

  function renderOwned() {
    const box = $('hudOwned');
    if (!L) return;
    box.innerHTML = L.plan.map((p, i) => `<span class="own" data-i="${i}" style="--fc:${FAMCOL[I[p.k].fam]}" title="${I[p.k].name}${p.v ? ': ' + I[p.k].variants.find((v) => v.k === p.v).name : ''}">${iconFor(p.k)}</span>`).join('');
    box.querySelectorAll('.own').forEach((el) => el.addEventListener('click', () => { const p = L.plan[+el.dataset.i]; if (p) tip(el.title + '. ' + I[p.k].d, 2600); }));
    hudShow();
  }

  function hoverLabelFor() {
    UI.hoverLabel = null;
    if (!UI.pointer || !P) return;
    const w = UI.pointer;
    for (const p of L.plan) {
      const s = L.slots.find((q) => q.id === p.slot);
      if (s && dist(s.x, s.y, w.x, w.y) < 0.55) { UI.hoverLabel = { x: s.x, y: s.y, text: I[p.k].name, col: FAMCOL[I[p.k].fam] }; return; }
    }
  }

  // presenter hint
  UI.presText = () => '<b>N</b> next &nbsp; <b>Space</b> pause &nbsp; <b>1-9</b> choose &nbsp; <b>F</b> speed';
  document.addEventListener('DOMContentLoaded', () => { const h = $('presHint'); if (h) h.innerHTML = UI.presText(); });
})();
