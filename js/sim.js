/* OFFICE HOURS: the office simulation. All behaviour change comes from here. */
(function () {
  const OH = window.OH;
  const { clamp, rng, pick, shuffle, rand, chance, any, dist, fmtTime } = OH;
  const CFG = OH.CFG;

  const WALKABLE = new Set(['.', 's', 'c', 'm', 'S', 'B', 'L', 'G', 'E']);
  const BREAK_SEATS = new Set(['c', 'S', 'B']);

  // ---------------- Map ----------------
  function buildMap(def) {
    const rows = def.rows, h = rows.length, w = rows[0].length;
    const map = { w, h, rows, walk: new Uint8Array(w * h), zone: new Array(w * h), def };
    map.ch = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '#' : rows[y][x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x];
      map.walk[y * w + x] = WALKABLE.has(c) ? 1 : 0;
      let z = def.fallbackZone;
      for (const [name, x1, y1, x2, y2] of def.zones) if (x >= x1 && x <= x2 && y >= y1 && y <= y2) { z = name; break; }
      map.zone[y * w + x] = z;
    }
    map.zoneAt = (x, y) => map.zone[(clamp(Math.floor(y), 0, h - 1)) * w + clamp(Math.floor(x), 0, w - 1)];
    map.isWalk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && map.walk[y * w + x] === 1;

    // desks and their chairs
    map.desks = [];
    const usedSeat = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (rows[y][x] !== 'D') continue;
      for (const dy of [-1, 1]) {
        if (map.ch(x, y + dy) === 's' && !usedSeat.has(x + ',' + (y + dy))) {
          usedSeat.add(x + ',' + (y + dy));
          map.desks.push({ i: map.desks.length, x, y, sx: x, sy: y + dy, side: dy, owner: null, screen: 'off', unlockedAt: 0 });
          break;
        }
      }
    }
    // break spots by zone
    map.spots = {};
    map.lifts = []; map.doors = []; map.gates = []; map.meetSeats = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x];
      if (c === 'L') map.lifts.push({ x, y });
      if (c === 'E') map.doors.push({ x, y });
      if (c === 'G') map.gates.push({ x, y });
      if (c === 'm') map.meetSeats.push({ x, y });
      if (c === '.' || BREAK_SEATS.has(c)) {
        const z = map.zone[y * w + x];
        (map.spots[z] = map.spots[z] || []).push({ x, y, seat: BREAK_SEATS.has(c) });
      }
    }
    // spots beside printers and docking benches
    map.spots.printer = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (rows[y][x] !== '.') continue;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const c = map.ch(x + dx, y + dy);
        if (c === 'p' || c === 'd') { map.spots.printer.push({ x, y, seat: true }); break; }
      }
    }
    return map;
  }

  // ---------------- People ----------------
  function makePeople(L, map, r) {
    const n = L.staff;
    const names = shuffle(r, OH.FIRST);
    const archs = shuffle(r, L.arch.slice(0, n));
    // states: sceptics and new starters skew low
    let pool = [];
    L.states.forEach((c, s) => { for (let i = 0; i < c; i++) pool.push(s); });
    while (pool.length < n) pool.push(1);
    pool = shuffle(r, pool);
    const people = [];
    const desks = shuffle(r, map.desks.slice());
    for (let i = 0; i < n; i++) {
      const ak = archs[i];
      const A = OH.ARCH[ak];
      let st = pool[i];
      if (ak === 'newbie') st = Math.min(st, 0);
      const v = () => (r() - 0.5) * 0.24;
      const mood = pick(r, OH.MOODS);
      const sus = {};
      for (const k in A.sus) sus[k] = clamp(A.sus[k] * (1 + v()), 0.15, 2);
      const first = names[i % names.length];
      const e = {
        id: i, name: first + ' ' + String.fromCharCode(65 + Math.floor(r() * 26)) + '.', first,
        dept: pick(r, L.depts), ak, A, mood,
        look: {
          skin: pick(r, OH.LOOK.skin), hair: pick(r, OH.LOOK.hair), style: pick(r, OH.LOOK.style),
          top: pick(r, OH.LOOK.top), acc: pick(r, OH.LOOK.acc), legs: pick(r, ['#22305C', '#2A2A3A', '#5B4636', '#3B4A7A']),
        },
        attnBase: clamp(A.attn + v() + mood.attn, 0.15, 1),
        trust: clamp(A.trust + v() + mood.trust, 0.1, 1),
        busyBase: clamp(A.busy + v() * 0.6 + mood.busy, 0.2, 1),
        habit: clamp(A.habit * (1 + v()), 0.4, 1.6),
        infl: clamp(A.infl + v(), 0.1, 1),
        social: clamp(A.social + v(), 0.1, 1),
        sus,
        state: st, prog: r() * 0.4, startState: st,
        lastResult: null, lastMomentAt: -999, lastSuccessAt: -999, successes: 0, misses: 0, maxState: st,
        x: 0, y: 0, path: [], mode: 'out', act: null, present: false, rushing: false, fx: 1, fy: 1,
        walkPhase: r() * 6,
        desk: null, arriveAt: 0, leaveAt: 0, lunchAt: 0, hadLunch: false, gone: false, returnAt: 0, returnVia: 'lift',
        meetDone: {}, reminderUntil: -1, reminderBoost: 0, nudges: [], recognised: 0, advocateUntil: -1,
        seen: {}, bubble: null, say: null, phish: null, phishAlert: false, lastGateAt: -99,
        chatUntil: -1, attn: 0, busy: 0, advancedBy: {},
      };
      e.attn = e.attnBase;
      if (L.map === 'office') {
        e.desk = desks[i];
        e.desk.owner = e.id;
        const early = ak === 'stretched' || ak === 'focused';
        e.arriveAt = L.start + (early ? rand(0, 30) : rand(5, 70)) + (mood.busy > 0.1 ? 10 : 0);
        e.leaveAt = L.end - (ak === 'stretched' ? rand(5, 25) : rand(15, 55));
        e.lunchAt = rand(715, 790);
      } else {
        e.arriveAt = L.start + rand(0, 22);
        e.leaveAt = 9999;
        e.returnVia = 'door';
      }
      e.returnAt = e.arriveAt;
      people.push(e);
    }
    return people;
  }

  // ---------------- Game state ----------------
  const Sim = (OH.Sim = {});
  let G = null;

  Sim.start = function (levelIndex) {
    const L = OH.LEVELS[levelIndex];
    const map = buildMap(OH.MAPS[L.map]);
    const r = rng(L.seed);
    G = Sim.G = {
      li: levelIndex, L, map, t: L.start, rt: 0, speed: 1, paused: false, hold: false, over: false,
      budget: L.budget, trust: L.trust, fatigue: 0, attention: 70, fatiguePeak: 0,
      people: [], posters: [], champ: null, pending: [], fx: [], floats: [], events: [],
      cd: {}, occ: new Map(), log: [], meetings: [], waves: [], targetHit: false,
      stats: { moments: 0, ok: 0, miss: 0, ignored: 0, regress: 0, peerAdv: 0, peerSet: new Set(), clicks: 0, reports: 0,
               prompted: 0, phishSent: 0, broadcasts: 0, nudges: 0, posters: 0, recogs: 0, champs: 0, spent: 0, adoptHistory: [] },
      socialAcc: 0, nextPosterId: 1, seq: 1, nextTrickle: 0,
    };
    G.people = makePeople(L, map, r);
    // meetings
    (L.meetings || []).forEach((m, i) => {
      const candidates = shuffle(r, G.people.filter((p) => p.ak !== 'newbie' || r() < 0.4));
      G.meetings.push({ i, at: m.at, dur: m.dur, att: candidates.slice(0, m.n).map((p) => p.id), started: false });
    });
    (L.phishWaves || []).forEach((w) => G.waves.push({ at: w.at, share: w.share, warned: false, fired: false }));
    OH.CFG.TOOL_ORDER.forEach((k) => (G.cd[k] = -999));
    return G;
  };

  // --------------- helpers ---------------
  const key = (x, y) => x + ',' + y;
  function notify(kind, text, extra) { G.events.push(Object.assign({ kind, text }, extra || {})); }
  function float(text, x, y, col, big) { G.floats.push({ text, x, y, col: col || '#120E2A', t0: G.rt, dur: big ? 2.2 : 1.6, big: !!big }); }
  function fx(type, x, y, o) { G.fx.push(Object.assign({ type, x, y, t0: G.rt }, o || {})); }
  function bubble(e, icon, dur) { e.bubble = { icon, t0: G.rt, dur: dur || 1.8 }; }
  function say(e, text, force) {
    if (!text) return;
    const active = G.people.filter((p) => p.say && G.rt - p.say.t0 < p.say.dur).length;
    if (!force && active >= 3) return;
    e.say = { text, t0: G.rt, dur: 2.4 };
  }
  Sim.adopted = (e) => e.state >= 3 && e.successes > 0 && e.lastResult !== 'miss';
  Sim.adoptCount = () => G.people.filter(Sim.adopted).length;
  Sim.zoneName = (z) => (OH.ZONES[z] ? OH.ZONES[z].name : z);

  function recept(e, kind) {
    const att = 0.5 + 0.5 * e.attn;
    const tr = clamp(e.trust * (0.45 + (G.trust / 100) * 0.9), 0.05, 1.2);
    const fat = 1 - Math.min(0.55, G.fatigue / 150);
    return e.sus[kind] * att * (0.45 + 0.55 * tr) * fat;
  }
  Sim.recept = recept;

  // Move a person up the ladder. src is a log entry, or a string tag.
  function influence(e, amount, maxState, src) {
    if (amount <= 0 || e.state >= maxState) return false;
    amount *= G.L.ease || 1;
    const before = e.state;
    e.prog += amount;
    while (e.prog >= 1 && e.state < maxState) {
      e.state++; e.prog -= 1;
      if (e.state > e.maxState) e.maxState = e.state;
    }
    if (e.state >= maxState) e.prog = Math.min(e.prog, 0.92);
    if (src && typeof src === 'object') {
      if (amount > 0.05) src.touched.add(e.id);
      if (e.state > before) { src.advanced.add(e.id); }
    }
    if (e.state > before) {
      const tag = src && typeof src === 'object' ? src.tool : src;
      e.advancedBy[tag] = (e.advancedBy[tag] || 0) + 1;
      float(OH.STATES[e.state], e.x, e.y - 1.3, OH.STATE_COL[e.state], true);
      fx('levelup', e.x, e.y, { col: OH.STATE_COL[e.state] });
      return true;
    }
    return false;
  }

  function reserve(spot, e) { if (spot) G.occ.set(key(spot.x, spot.y), e.id); }
  function release(e) {
    for (const [k, v] of G.occ) if (v === e.id) G.occ.delete(k);
  }
  function freeSpot(list, e, preferSeat) {
    if (!list || !list.length) return null;
    const free = list.filter((s) => !G.occ.has(key(s.x, s.y)));
    if (!free.length) return any(list);
    const seats = free.filter((s) => s.seat);
    if (preferSeat && seats.length && chance(0.75)) return any(seats);
    return any(free);
  }

  function goTo(e, spot, act) {
    release(e);
    const p = OH.astar(G.map, Math.floor(e.x), Math.floor(e.y), spot.x, spot.y);
    if (!p) { // unreachable, try to stay put
      e.path = []; e.mode = 'do'; e.act = Object.assign({ until: G.t + 2 }, act); return;
    }
    e.path = p; e.mode = 'walk'; e.act = act; e.act.spot = spot;
    if (act.type !== 'desk' && act.type !== 'lockback') reserve(spot, e);
  }

  function dueMeeting(e) {
    for (const m of G.meetings) {
      if (e.meetDone[m.i]) continue;
      if (!m.att.includes(e.id)) continue;
      if (G.t >= m.at - 5 && G.t < m.at + m.dur - 8) return m;
    }
    return null;
  }

  function nextCommitment(e) {
    let c = e.leaveAt;
    if (!e.hadLunch && e.lunchAt > G.t) c = Math.min(c, e.lunchAt);
    for (const m of G.meetings) if (!e.meetDone[m.i] && m.att.includes(e.id) && m.at - 5 > G.t) c = Math.min(c, m.at - 5);
    return c;
  }

  function busyFactor(e) {
    const t = G.t;
    let b;
    const a = e.act ? e.act.type : '';
    if (e.mode === 'walk') b = e.rushing ? 0.85 : 0.35;
    else if (a === 'desk') {
      b = e.busyBase;
      if (t > 570 && t < 700) b += 0.1;
      if (t > 840 && t < 960) b += 0.08;
      if (t > 990) b -= 0.12;
      if (t - (e.act.startedAt || t) < 8) b -= 0.2; // just sat down
    } else if (a === 'meeting') b = 1;
    else if (a === 'lunch') b = 0.1;
    else b = 0.2;
    return clamp(b, 0, 1);
  }

  // ---------------- Planning (office) ----------------
  function planOffice(e) {
    const t = G.t;
    const was = e.act ? e.act.type : 'arrive';
    if (t >= e.leaveAt) {
      if (was === 'desk' || e.finalDesk) return exitVia(e, 'lift', null, 'home');
      e.finalDesk = true;
      return goDesk(e, 1.5, 'Packing up');
    }
    const m = dueMeeting(e);
    if (m) return goMeeting(e, m);
    if (!e.hadLunch && t >= e.lunchAt) {
      e.hadLunch = true;
      if (chance(0.55)) return goTo(e, freeSpot(G.map.spots.kitchen, e, true), { type: 'lunch', dur: rand(25, 40), label: 'Lunch in the kitchen' });
      return exitVia(e, 'lift', rand(35, 55), 'lunch');
    }
    if (was !== 'desk') {
      const left = nextCommitment(e) - t;
      const d = Math.min(rand(e.A.work[0], e.A.work[1]), Math.max(4, left));
      return goDesk(e, d, 'Working at desk');
    }
    // a break
    let wk = 2.4 + e.social * 2, wb = 0.8 + e.social * 3, wp = 1.4, wo = 0.6;
    if ((t > 600 && t < 660) || (t > 900 && t < 945)) wk *= 1.7;
    if (G.L.moments.includes('phish')) wo *= 0.7;
    const tot = wk + wb + wp + wo;
    let roll = Math.random() * tot;
    if ((roll -= wk) < 0) return goTo(e, freeSpot(G.map.spots.kitchen, e, true), { type: 'coffee', dur: rand(7, 15), label: 'Grabbing a coffee' });
    if ((roll -= wb) < 0) return goTo(e, freeSpot(G.map.spots.breakout, e, true), { type: 'breakout', dur: rand(9, 18), label: 'Chatting in the breakout' });
    if ((roll -= wp) < 0) return goTo(e, freeSpot(G.map.spots.printer, e, false), { type: 'printer', dur: rand(3, 6), label: 'At the printer' });
    return exitVia(e, 'lift', rand(8, 16), 'out');
  }

  function goDesk(e, dur, label) {
    goTo(e, { x: e.desk.sx, y: e.desk.sy }, { type: 'desk', dur, label });
  }
  function goMeeting(e, m) {
    e.meetDone[m.i] = true;
    const seats = G.map.meetSeats.filter((s) => !G.occ.has(key(s.x, s.y)));
    const spot = seats.length ? seats[0] : freeSpot(G.map.spots.meeting, e, false);
    e.rushing = G.t > m.at - 3;
    goTo(e, spot, { type: 'meeting', untilAbs: m.at + m.dur, label: e.rushing ? 'Late for a meeting!' : 'Heading to a meeting' });
  }
  function exitVia(e, via, outFor, why) {
    const list = via === 'lift' ? G.map.lifts : G.map.doors;
    const spot = any(list);
    const labels = { home: 'Heading home', lunch: 'Out for lunch', out: 'Popping out', up: 'Heading upstairs' };
    goTo(e, spot, { type: 'exit', outFor, why, via, label: labels[why] || 'Leaving' });
  }

  // ---------------- Planning (lobby) ----------------
  function planLobby(e) {
    const was = e.act ? e.act.type : 'arrive';
    const sp = G.map.spots;
    if (was === 'arrive' || was === 'cafe' || was === 'seat') {
      if (was === 'arrive' && chance(0.5)) return goTo(e, freeSpot(sp.cafe, e, true), { type: 'cafe', dur: rand(4, 9), label: 'Buying a coffee' });
      return exitVia(e, 'lift', rand(10, 22), 'up');
    }
    if (was === 'fromLift') {
      const r = Math.random();
      if (r < 0.45) return goTo(e, freeSpot(sp.cafe, e, true), { type: 'cafe', dur: rand(4, 9), label: 'Coffee run' });
      if (r < 0.65) return goTo(e, freeSpot(sp.seating, e, true), { type: 'seat', dur: rand(5, 10), label: 'Waiting for a visitor' });
      return exitVia(e, 'door', rand(6, 14), 'out');
    }
    return exitVia(e, 'lift', rand(10, 22), 'up');
  }

  function plan(e) { if (G.L.map === 'lobby') planLobby(e); else planOffice(e); }

  function spawn(e) {
    const via = e.returnVia;
    const spot = via === 'door' ? any(G.map.doors) : any(G.map.lifts);
    e.x = spot.x + 0.5; e.y = spot.y + 0.5;
    e.present = true; e.mode = 'do'; e.rushing = false;
    e.act = { type: e.lastExit === 'up' ? 'fromLift' : 'arrive' };
    if (G.L.map === 'office') e.act = { type: e.lastExit ? 'return' : 'arrive' };
    plan(e);
  }

  // ---------------- Moments ----------------
  function momentChance(e, wx, wy, rushing) {
    let p = CFG.BASE_DO[e.state];
    if (e.reminderUntil > G.t) p += e.reminderBoost;
    let pb = 0;
    for (const po of G.posters) {
      if (dist(wx, wy, po.x + 0.5, po.y + 0.5) <= po.radius + 0.6) {
        pb += 0.2 * po.novelty * Math.min(1.3, po.rel);
        po.log.reminded = (po.log.reminded || 0) + 1;
      }
    }
    p += Math.min(0.26, pb);
    if (G.champ && G.champ.mode === 'stay' && dist(wx, wy, G.champ.x, G.champ.y) < G.champ.radius) p += 0.12;
    if (rushing) p -= 0.22;
    if (e.busy > 0.8) p -= 0.06;
    if (G.fatigue > 60) p -= 0.05;
    return clamp(p, 0.02, 0.97);
  }

  function momentResult(e, kind, ok, neutral, prompted) {
    G.stats.moments++;
    e.lastMomentAt = G.t;
    if (neutral) {
      e.lastResult = 'ignored'; G.stats.ignored++;
      if (e.state === 3) e.prog = Math.max(0, e.prog - 0.12);
      return;
    }
    e.lastResult = ok ? 'ok' : 'miss';
    if (ok) {
      e.successes++; e.lastSuccessAt = G.t; G.stats.ok++;
      if (prompted) G.stats.prompted++;
      if (e.state < 3) influence(e, 0.45 * e.habit, 3, 'moment');
      else if (e.state === 3) influence(e, (prompted ? 0.3 : 0.5) * e.habit, 4, 'moment');
    } else {
      e.misses++; G.stats.miss++;
      if (e.state === 3) {
        e.prog -= 0.35;
        if (e.prog < 0) { e.state = 2; e.prog = 0.55; G.stats.regress++; float('Slipped back', e.x, e.y - 1.3, '#C2185B'); }
      } else if (e.state === 4) {
        e.prog -= 0.25;
        if (e.prog < 0) { e.state = 3; e.prog = 0.7; G.stats.regress++; float('Slipped back', e.x, e.y - 1.3, '#C2185B'); }
      }
    }
  }

  function leaveDeskMoment(e) {
    const d = e.desk;
    if (!G.L.moments.includes('leaveDesk')) { d.screen = 'locked'; return; }
    const rushing = e.rushing || !!dueMeeting(e) && G.t > (dueMeeting(e).at - 2);
    const p = momentChance(e, d.sx + 0.5, d.sy + 0.5, rushing || e.ak === 'stretched' && chance(0.3));
    const ok = Math.random() < p;
    d.screen = ok ? 'locked' : 'unlocked';
    d.unlockedAt = G.t;
    momentResult(e, 'leaveDesk', ok);
    if (ok) { fx('lock', d.x + 0.5, d.y + 0.5); if (chance(0.25)) say(e, any(OH.LINES.doYes.leaveDesk)); }
    else { fx('unlock', d.x + 0.5, d.y + 0.5); if (chance(0.3)) say(e, any(OH.LINES.doNo.leaveDesk)); }
  }

  function gateMoment(e, gx, gy) {
    if (G.t - e.lastGateAt < 2) return;
    e.lastGateAt = G.t;
    const p = momentChance(e, gx + 0.5, gy + 0.5, e.rushing);
    const ok = Math.random() < p;
    momentResult(e, 'gate', ok);
    fx(ok ? 'gateOk' : 'gateNo', gx + 0.5, gy + 0.5);
    if (ok) { bubble(e, 'pass', 1.4); if (chance(0.3)) say(e, any(OH.LINES.doYes.gate)); }
    else { bubble(e, 'nopass', 1.4); if (chance(0.3)) say(e, any(OH.LINES.doNo.gate)); }
  }

  function resolvePhish(e, nudged) {
    const ph = e.phish; e.phish = null;
    const d = e.desk;
    let p = momentChance(e, d.sx + 0.5, d.sy + 0.5, false);
    if (nudged || e.phishAlert) p += 0.45;
    p -= e.busy * 0.15;
    p = clamp(p, 0.02, 0.98);
    e.phishAlert = false;
    if (Math.random() < p) {
      G.stats.reports++;
      momentResult(e, 'phish', true, false, nudged);
      fx('report', d.x + 0.5, d.y + 0.5);
      if (chance(0.35)) say(e, any(OH.LINES.doYes.phish));
      return;
    }
    let pc = 0.62 + e.busy * 0.25 - e.state * 0.1 - (e.ak === 'sceptic' ? 0.35 : 0);
    if (Math.random() < pc) {
      G.stats.clicks++;
      momentResult(e, 'phish', false);
      fx('click', d.x + 0.5, d.y + 0.5);
      if (chance(0.35)) say(e, any(OH.LINES.doNo.phish));
    } else {
      momentResult(e, 'phish', false, true);
      float('Deleted it', d.x + 0.5, d.y - 0.4, '#3B3F6B');
    }
    void ph;
  }

  // ---------------- Per-person update ----------------
  function arrive(e) {
    const a = e.act;
    e.mode = 'do';
    a.startedAt = G.t;
    if (a.type === 'exit') {
      e.present = false; e.mode = 'out'; release(e);
      e.lastExit = a.why;
      if (a.why === 'home') { e.gone = true; return; }
      e.returnAt = G.t + a.outFor;
      e.returnVia = a.via;
      return;
    }
    if (a.type === 'lockback') {
      e.desk.screen = 'locked';
      fx('lock', e.desk.x + 0.5, e.desk.y + 0.5);
      momentResult(e, 'leaveDesk', true, false, true);
      resumeAct(e, a.resume || {});
      return;
    }
    if (a.type === 'meeting') a.until = a.untilAbs;
    else a.until = G.t + (a.dur || 5);
    if (a.type === 'desk') { e.desk.screen = 'active'; e.rushing = false; }
    if (a.type === 'meeting') e.rushing = false;
  }

  function resumeAct(e, r) {
    const spots = { coffee: 'kitchen', lunch: 'kitchen', breakout: 'breakout', printer: 'printer' };
    if (r.type === 'exit') return exitVia(e, r.via, r.outFor, r.why);
    if (spots[r.type]) return goTo(e, freeSpot(G.map.spots[spots[r.type]], e, true), { type: r.type, dur: r.dur, label: r.label });
    e.act = { type: 'return' };
    plan(e);
  }

  function finishAct(e) {
    const a = e.act;
    if (a && a.type === 'desk') leaveDeskMoment(e);
    plan(e);
  }

  function updatePerson(e, dt) {
    if (e.mode === 'out') {
      if (!e.gone && G.t >= e.returnAt && G.t < G.L.end - 2) spawn(e);
      return;
    }
    e.busy = busyFactor(e);
    const onBreak = e.act && ['coffee', 'breakout', 'lunch', 'cafe', 'seat'].includes(e.act.type);
    e.attn = clamp(e.attn + dt * (onBreak ? 0.012 : 0.005) * (e.attnBase + 0.3), 0, e.attnBase + 0.1);

    if (e.mode === 'walk') {
      let step = CFG.WALK * (e.rushing ? CFG.RUSH : 1) * dt;
      while (step > 0 && e.path.length) {
        const n = e.path[0];
        const tx = n.x + 0.5, ty = n.y + 0.5;
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
        if (d <= step) {
          e.x = tx; e.y = ty; step -= d; e.path.shift();
          if (G.map.ch(n.x, n.y) === 'G' && G.L.moments.includes('gate')) gateMoment(e, n.x, n.y);
        } else {
          e.x += (dx / d) * step; e.y += (dy / d) * step;
          if (Math.abs(dx) > 0.01) e.fx = dx > 0 ? 1 : -1;
          e.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : e.fy;
          step = 0;
        }
      }
      e.walkPhase += dt * 9;
      if (!e.path.length) arrive(e);
      return;
    }
    if (e.mode === 'do' && e.act) {
      const a = e.act;
      if (a.type === 'desk') {
        e.fy = e.desk.side > 0 ? -1 : 1; // face the desk
        if (e.phish && Math.random() < dt * 0.15) resolvePhish(e, false);
        const m = dueMeeting(e);
        const lunchDue = !e.hadLunch && G.t >= e.lunchAt;
        if (G.t >= a.until || m || lunchDue || (G.t >= e.leaveAt && !a.label.startsWith('Packing'))) {
          if (m) e.rushing = G.t > m.at - 2;
          finishAct(e);
        }
      } else if (a.until != null && G.t >= a.until) {
        finishAct(e);
      } else if (a.type !== 'meeting' && dueMeeting(e)) {
        finishAct(e);
      } else if (a.until == null) {
        plan(e);
      }
    }
  }

  // ---------------- Interventions ----------------
  Sim.canUse = function (tool) {
    if (!G || G.over) return { ok: false, why: '' };
    const T = CFG.TOOLS[tool];
    if (!G.L.tools.includes(tool)) return { ok: false, why: 'locked' };
    if (G.t < G.cd[tool]) return { ok: false, why: 'cooldown' };
    if (G.budget < T.cost) return { ok: false, why: 'budget' };
    return { ok: true };
  };
  Sim.cdLeft = (tool) => Math.max(0, G.cd[tool] - G.t);

  function newLog(tool, x, y, extra) {
    const l = Object.assign({ id: G.seq++, tool, t: G.t, x, y, zone: G.map.zoneAt(x, y), touched: new Set(), advanced: new Set(),
      fatigueAt: G.fatigue, trustAt: G.trust }, extra || {});
    G.log.push(l);
    return l;
  }
  function spend(tool) {
    const T = CFG.TOOLS[tool];
    G.budget -= T.cost; G.stats.spent += T.cost;
    G.cd[tool] = G.t + T.cd;
  }

  Sim.broadcast = function (wx, wy) {
    const c = Sim.canUse('broadcast'); if (!c.ok) return c;
    spend('broadcast');
    const log = newLog('broadcast', wx, wy, { reached: 0, read: 0, skimmed: 0, out: 0, lunch: G.t > 715 && G.t < 815 });
    G.stats.broadcasts++;
    const recent = G.log.filter((l) => l.tool === 'broadcast' && l !== log && G.t - l.t < 110).length;
    if (recent) { G.trust -= 5; log.spam = true; notify('warn', 'Two broadcasts close together. Trust dipped.'); }
    if (G.fatigue > 50) { G.trust -= 4; log.tired = true; }
    G.fatigue = Math.min(100, G.fatigue + 24);
    fx('ring', wx, wy, { dur: 2.6 });
    for (const e of G.people) {
      if (!e.present) { log.out++; continue; }
      const d = dist(wx, wy, e.x, e.y);
      G.pending.push({ at: G.t + d / CFG.RING_SPEED, fn: () => broadcastHit(e, log) });
    }
    return { ok: true };
  };
  function broadcastHit(e, log) {
    if (!e.present) { log.out++; return; }
    log.reached++;
    const rec = recept(e, 'broadcast');
    const inMeet = e.act && e.act.type === 'meeting';
    if (e.busy > 0.74 || inMeet) {
      log.skimmed++;
      bubble(e, 'skim', 1.6);
      influence(e, 0.12 * rec, 2, log);
      e.attn = Math.max(0, e.attn - 0.08);
      if (chance(0.25)) say(e, any(OH.LINES.bcSkim));
    } else {
      log.read++;
      bubble(e, 'mail', 1.6);
      if (e.state === 0 && rec > 0.18) { e.prog = 0.95; }
      influence(e, 0.62 * rec, 2, log);
      e.attn = Math.max(0, e.attn - 0.18);
      if (chance(0.25)) say(e, any(e.ak === 'sceptic' ? OH.LINES.bcSceptic : OH.LINES.bcRead));
    }
  }

  Sim.poster = function (wx, wy) {
    const c = Sim.canUse('poster'); if (!c.ok) return c;
    let tx = Math.floor(wx), ty = Math.floor(wy);
    if (!G.map.isWalk(tx, ty) || 'LGE'.includes(G.map.ch(tx, ty))) {
      // snap to nearest walkable tile
      let best = null, bd = 9;
      for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) {
        if (G.map.isWalk(x, y) && !'LGE'.includes(G.map.ch(x, y))) {
          const d = dist(x + 0.5, y + 0.5, wx, wy); if (d < bd) { bd = d; best = { x, y }; }
        }
      }
      if (!best) return { ok: false, why: 'spot' };
      tx = best.x; ty = best.y;
    }
    spend('poster');
    G.stats.posters++;
    const zone = G.map.zoneAt(tx, ty);
    const T = CFG.TOOLS.poster;
    const log = newLog('poster', tx + 0.5, ty + 0.5, { noticed: 0, reminded: 0 });
    const po = { id: G.nextPosterId++, x: tx, y: ty, zone, t0: G.t, radius: T.radius, rel: G.L.relevance[zone] || 0.8,
      vis: (OH.ZONES[zone] || {}).vis || 1, novelty: 1, clutter: 1, log, born: G.rt };
    G.posters.push(po);
    if (G.posters.length > T.max) {
      const old = G.posters.shift();
      fx('poof', old.x + 0.5, old.y + 0.5);
      notify('info', 'Oldest poster taken down. Only ' + T.max + ' fit before it gets cluttered.');
    }
    G.fatigue = Math.min(100, G.fatigue + 4 + (G.posters.length > 2 ? 5 : 0));
    if (G.posters.length > 3) G.trust -= 1;
    fx('drop', tx + 0.5, ty + 0.5);
    return { ok: true };
  };

  Sim.champion = function (wx, wy) {
    const c = Sim.canUse('champion'); if (!c.ok) return c;
    let tx = Math.floor(wx), ty = Math.floor(wy);
    if (!G.map.isWalk(tx, ty)) {
      let best = null, bd = 9;
      for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++)
        if (G.map.isWalk(x, y)) { const d = dist(x + 0.5, y + 0.5, wx, wy); if (d < bd) { bd = d; best = { x, y }; } }
      if (!best) return { ok: false, why: 'spot' };
      tx = best.x; ty = best.y;
    }
    spend('champion');
    G.stats.champs++;
    const T = CFG.TOOLS.champion;
    const lift = any(G.map.lifts);
    const path = OH.astar(G.map, lift.x, lift.y, tx, ty) || [];
    const log = newLog('champion', tx + 0.5, ty + 0.5, { secondary: new Set() });
    G.champ = { x: lift.x + 0.5, y: lift.y + 0.5, path, mode: 'walk', tx, ty, until: 0, dur: T.dur, radius: T.radius,
      zone: G.map.zoneAt(tx, ty), log, walkPhase: 0, fx: 1, fy: 1, sayT: 0 };
    G.trust = Math.min(100, G.trust + 1.5);
    fx('spark', lift.x + 0.5, lift.y + 0.5);
    return { ok: true };
  };

  Sim.nudge = function (e) {
    const c = Sim.canUse('nudge'); if (!c.ok) return c;
    if (!e || !e.present) return { ok: false, why: 'absent' };
    spend('nudge');
    G.stats.nudges++;
    const log = newLog('nudge', e.x, e.y, { who: e.name, result: '' });
    G.fatigue = Math.min(100, G.fatigue + 2.5);
    e.attn = Math.max(0, e.attn - 0.1);
    e.nudges = e.nudges.filter((t) => G.t - t < 90);
    const nag = e.nudges.length >= 2;
    e.nudges.push(G.t);
    const rec = recept(e, 'nudge') * (nag ? 0.3 : 1);
    bubble(e, 'phone', 1.6);
    fx('buzz', e.x, e.y);
    if (nag) { G.trust -= 2; log.nag = true; say(e, any(OH.LINES.nudgeNag), true); }
    const a = e.act || {};
    if (a.type === 'meeting' && e.mode === 'do') {
      G.trust -= 1.5; log.result = 'muted';
      float('Muted: in a meeting', e.x, e.y - 1.3, '#C2185B');
      return { ok: true };
    }
    const M = G.L.moments;
    // context: just walked away from an open screen
    if (M.includes('leaveDesk') && e.desk && e.desk.screen === 'unlocked' && !(a.type === 'desk' && e.mode === 'do') && G.t - e.desk.unlockedAt < 14) {
      const p = clamp(0.45 + rec * 0.9 - (e.rushing ? 0.25 : 0), 0.15, 0.96);
      if (Math.random() < p) {
        log.result = 'context';
        float('Going back to lock it', e.x, e.y - 1.3, '#0B7A55');
        say(e, any(OH.LINES.nudgeOk), true);
        influence(e, 0.3 * rec + 0.15, 3, log);
        const resume = Object.assign({}, a);
        if (resume.type === 'meeting') {
          for (const m of G.meetings) if (m.att.includes(e.id) && G.t < m.at + m.dur - 8) e.meetDone[m.i] = false;
        }
        e.rushing = resume.type === 'meeting';
        goTo(e, { x: e.desk.sx, y: e.desk.sy }, { type: 'lockback', label: 'Going back to lock screen', resume });
        return { ok: true };
      }
      log.result = 'bounced';
      say(e, e.rushing ? 'Too late, sorry!' : any(OH.LINES.nudgeNo), true);
      influence(e, 0.08 * rec, 3, log);
      return { ok: true };
    }
    // context: phishing email waiting
    if (M.includes('phish') && e.phish) {
      log.result = 'context';
      if (a.type === 'desk' && e.mode === 'do') { float('Checking it carefully', e.x, e.y - 1.3, '#0B7A55'); resolvePhish(e, true); }
      else { e.phishAlert = true; float('Will check it first', e.x, e.y - 1.3, '#0B7A55'); }
      influence(e, 0.45 * rec + 0.1, 3, log);
      return { ok: true };
    }
    // context: walking towards the gates
    if (M.includes('gate') && e.mode === 'walk' && e.path.slice(0, 7).some((n) => G.map.ch(n.x, n.y) === 'G')) {
      log.result = 'context';
      e.reminderUntil = G.t + 8; e.reminderBoost = 0.42;
      float('Pass ready', e.x, e.y - 1.3, '#0B7A55');
      say(e, any(OH.LINES.nudgeOk));
      influence(e, 0.6 * rec + 0.3, 3, log);
      return { ok: true };
    }
    if (e.busy > 0.78 && Math.random() < 0.7) {
      log.result = 'bounced';
      G.trust -= 0.6;
      float('Too busy', e.x, e.y - 1.3, '#C2185B');
      say(e, any(OH.LINES.nudgeNo));
      influence(e, 0.04 * rec, 3, log);
      return { ok: true };
    }
    log.result = 'landed';
    e.reminderUntil = G.t + 30; e.reminderBoost = 0.28;
    influence(e, 0.42 * rec, 3, log);
    float('Got it', e.x, e.y - 1.3, '#0B7A55');
    return { ok: true };
  };

  Sim.recognise = function (e) {
    const c = Sim.canUse('recognition'); if (!c.ok) return c;
    if (!e || !e.present) return { ok: false, why: 'absent' };
    if (!(e.lastResult === 'ok' && G.t - e.lastSuccessAt <= 75)) return { ok: false, why: 'notyet' };
    spend('recognition');
    G.stats.recogs++;
    const log = newLog('recognition', e.x, e.y, { who: e.name, near: 0 });
    const rec = recept(e, 'recognition');
    const rep = Math.pow(0.5, e.recognised);
    e.recognised++;
    influence(e, 0.75 * rec * rep + 0.1, 4, log);
    e.trust = Math.min(1, e.trust + 0.08);
    G.trust = Math.min(100, G.trust + (e.recognised === 1 ? 2.5 : 0.5));
    fx('confetti', e.x, e.y);
    bubble(e, 'star', 2);
    say(e, any(OH.LINES.recog), true);
    for (const o of G.people) {
      if (o === e || !o.present) continue;
      if (dist(o.x, o.y, e.x, e.y) <= 3.4) {
        log.near++;
        bubble(o, 'clap', 1.6);
        influence(o, 0.3 * recept(o, 'recognition') * (o.state < e.state ? 1 : 0.4), 3, log);
      }
    }
    return { ok: true };
  };

  // ---------------- Ambient systems ----------------
  function socialTick() {
    const ppl = G.people.filter((p) => p.present);
    // posters
    for (const po of G.posters) {
      const age = G.t - po.t0;
      po.novelty = 1 - 0.6 * Math.min(1, age / 200);
      po.clutter = G.posters.length > 2 ? Math.pow(0.75, G.posters.length - 2) : 1;
      for (const e of ppl) {
        if (e.act && e.act.type === 'meeting' && po.zone !== 'meeting') continue;
        if (dist(e.x, e.y, po.x + 0.5, po.y + 0.5) > po.radius) continue;
        if (G.t - (e.seen[po.id] || -999) < 45) continue;
        if (Math.random() > 0.45 * po.vis * (0.5 + e.attn)) continue;
        e.seen[po.id] = G.t;
        po.log.noticed++;
        const amt = 0.4 * recept(e, 'poster') * po.rel * po.novelty * po.clutter;
        const adv = influence(e, amt, po.rel >= 1.2 ? 3 : 2, po.log);
        bubble(e, 'eye', 1.4);
        e.attn = Math.max(0, e.attn - 0.02);
        if (adv && chance(0.4)) say(e, any(OH.LINES.poster));
      }
    }
    // champion
    const ch = G.champ;
    if (ch && ch.mode === 'stay') {
      const soc = (OH.ZONES[ch.zone] || {}).social || 1;
      let closest = null, cd = 99;
      for (const e of ppl) {
        if (e.act && e.act.type === 'meeting' && ch.zone !== 'meeting') continue;
        const d = dist(e.x, e.y, ch.x, ch.y);
        if (d > ch.radius) continue;
        if (d < cd) { cd = d; closest = e; }
        const adv = influence(e, 0.1 * recept(e, 'champion') * soc, 3, ch.log);
        if (adv && e.infl > 0.6) { e.advocateUntil = G.t + 60; ch.log.secondary.add(e.id); }
      }
      if (closest && G.rt - ch.sayT > 3.5) {
        ch.sayT = G.rt; ch.chatWith = closest.id;
        ch.say = { text: any(OH.LINES.champ), t0: G.rt, dur: 2 };
        bubble(closest, 'chat', 1.5);
      }
    }
    // colleagues
    for (const e of ppl) {
      if (e.mode !== 'do' || !e.act || e.act.type === 'meeting' || e.act.type === 'desk') continue;
      for (const o of ppl) {
        if (o === e || o.mode !== 'do') continue;
        const d = dist(e.x, e.y, o.x, o.y);
        if (d > 2.2) continue;
        if (G.rt > e.chatUntil && chance(0.25 * e.social)) { e.chatUntil = G.rt + 2.5; bubble(e, 'chat', 1.5); }
        const adv = o.advocateUntil > G.t;
        if (o.state >= 3 && (Sim.adopted(o) || adv) && e.state < o.state) {
          const zs = (OH.ZONES[G.map.zoneAt(e.x, e.y)] || {}).social || 1;
          const amt = 0.05 * o.infl * (adv ? 1.8 : 1) * recept(e, 'champion') * zs;
          const before = e.state;
          influence(e, amt, o.state >= 4 || adv ? 3 : 2, 'peer');
          if (e.state > before) { G.stats.peerAdv++; G.stats.peerSet.add(e.id); if (chance(0.5)) say(e, any(OH.LINES.peer)); }
        }
      }
    }
  }

  function updateChampion(dt) {
    const c = G.champ; if (!c) return;
    if (c.mode === 'walk' || c.mode === 'leave') {
      let step = 1.9 * dt;
      while (step > 0 && c.path.length) {
        const n = c.path[0]; const tx = n.x + 0.5, ty = n.y + 0.5;
        const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy);
        if (d <= step) { c.x = tx; c.y = ty; step -= d; c.path.shift(); }
        else { c.x += (dx / d) * step; c.y += (dy / d) * step; if (Math.abs(dx) > 0.01) c.fx = dx > 0 ? 1 : -1; c.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : c.fy; step = 0; }
      }
      c.walkPhase += dt * 9;
      if (!c.path.length) {
        if (c.mode === 'walk') { c.mode = 'stay'; c.until = G.t + c.dur; c.stayT0 = G.rt; fx('ripple', c.x, c.y); }
        else { G.champ = null; }
      }
    } else if (c.mode === 'stay') {
      if (G.t >= c.until || G.t >= G.L.end - 3) {
        const lift = any(G.map.lifts);
        c.path = OH.astar(G.map, Math.floor(c.x), Math.floor(c.y), lift.x, lift.y) || [];
        c.mode = 'leave';
      }
    }
  }

  function events() {
    const t = G.t;
    for (const w of G.waves) {
      if (!w.warned && t >= w.at - 14) { w.warned = true; notify('wave', 'IT alert: a phishing wave is expected at ' + fmtTime(w.at) + '.', { at: w.at }); }
      if (!w.fired && t >= w.at) {
        w.fired = true;
        let n = 0;
        for (const e of G.people) {
          if (!e.present || !e.desk || e.phish) continue;
          if (Math.random() < w.share) { e.phish = { at: t, exp: t + 60 }; n++; G.stats.phishSent++; fx('phishIn', e.desk.x + 0.5, e.desk.y + 0.5); }
        }
        notify('wave', 'Phishing wave landed in ' + n + ' inboxes.', { landed: true });
      }
    }
    if (G.L.phishTrickle && t >= G.nextTrickle) {
      G.nextTrickle = t + G.L.phishTrickle * (0.6 + Math.random() * 0.8);
      const cand = G.people.filter((e) => e.present && e.desk && !e.phish && e.act && e.act.type === 'desk');
      if (cand.length && G.waves.some((w) => w.warned) ) {
        const e = any(cand); e.phish = { at: t, exp: t + 60 }; G.stats.phishSent++; fx('phishIn', e.desk.x + 0.5, e.desk.y + 0.5);
      }
    }
    for (const e of G.people) {
      if (!e.phish) continue;
      if (e.gone) e.phish = null;
      else if (t > e.phish.exp) { e.phish = null; momentResult(e, 'phish', false, true); }
    }
    for (const m of G.meetings) if (!m.started && t >= m.at - 6) { m.started = true; }
  }

  function tick(dt) {
    G.t += dt;
    events();
    if (G.pending.length) {
      const due = G.pending.filter((p) => p.at <= G.t);
      if (due.length) { G.pending = G.pending.filter((p) => p.at > G.t); due.forEach((p) => p.fn()); }
    }
    for (const e of G.people) updatePerson(e, dt);
    updateChampion(dt);
    G.socialAcc += dt;
    while (G.socialAcc >= 1) { G.socialAcc -= 1; socialTick(); }
    G.fatigue = Math.max(0, G.fatigue - dt * 0.11);
    G.fatiguePeak = Math.max(G.fatiguePeak, G.fatigue);
    if (G.trust < G.L.trust) G.trust += dt * 0.008;
    G.trust = clamp(G.trust, 0, 100);
    const pres = G.people.filter((p) => p.present);
    if (pres.length) G.attention = (pres.reduce((s, p) => s + p.attn, 0) / pres.length) * 100;
    const ac = Sim.adoptCount();
    if (!G.targetHit && ac / G.people.length >= G.L.target) { G.targetHit = true; notify('target', 'Target reached! Keep it there until ' + fmtTime(G.L.end) + '.'); }
    if (Math.floor(G.t) % 15 === 0 && (!G.stats.adoptHistory.length || G.stats.adoptHistory[G.stats.adoptHistory.length - 1].t !== Math.floor(G.t)))
      G.stats.adoptHistory.push({ t: Math.floor(G.t), v: ac });
    if (G.t >= G.L.end) finish();
  }

  Sim.update = function (dtReal) {
    if (!G || G.over) return;
    if (G.paused || G.hold) return;
    G.rt += dtReal;
    let gm = (dtReal / G.L.secPerGmin) * G.speed;
    gm = Math.min(gm, 6);
    while (gm > 0 && !G.over) { const s = Math.min(0.25, gm); tick(s); gm -= s; }
  };
  Sim.realTick = function (dtReal) { if (G && (G.paused || G.hold)) { /* effects stay frozen */ } };

  // ---------------- End of day ----------------
  function finish() {
    if (G.over) return;
    G.over = true;
    G.t = G.L.end;
    const L = G.L, P = G.people, n = P.length;
    const adopted = P.filter(Sim.adopted).length;
    const pct = adopted / n;
    const influenced = P.filter((p) => p.maxState > p.startState).length;
    const aware = P.filter((p) => p.state >= 1).length / n;
    const dist5 = [0, 0, 0, 0, 0]; P.forEach((p) => dist5[p.state]++);
    let outcome = pct >= L.target ? 'win' : pct >= L.target - 0.2 ? 'partial' : 'lose';
    let stars = outcome === 'win' ? 2 : outcome === 'partial' ? 1 : 0;
    if (outcome === 'win' && pct >= L.target + 0.12 && G.trust >= 55) stars = 3;
    const R = { li: G.li, pct, adopted, n, influenced, aware, trust: G.trust, trustStart: L.trust, fatigue: G.fatigue, fatiguePeak: G.fatiguePeak,
      budget: G.budget, budgetStart: L.budget, outcome, stars, dist: dist5, lines: [], tip: '' };
    R.title = stars === 3 ? 'Culture shaper' : stars === 2 ? 'Behaviour shifter' : stars === 1 ? 'Making waves' : 'Lost in the inbox';
    R.lines = analyse(R);
    R.tip = suggest(R);
    G.report = R;
    notify('end', 'Day over');
  }

  function analyse(R) {
    const out = [];
    const S = G.stats;
    const add = (w, text, good) => out.push({ w, text, good });
    const logs = G.log;
    const by = (k) => logs.filter((l) => l.tool === k);
    by('broadcast').forEach((b) => {
      const time = fmtTime(b.t);
      if (b.reached === 0) add(5, `Your ${time} broadcast went out to an almost empty floor.`, false);
      else if (b.skimmed / b.reached > 0.4) add(6, `Your ${time} broadcast reached ${b.reached} people, but ${b.skimmed} were too busy to take it in.`, false);
      else add(4, `Your ${time} broadcast reached ${b.reached} people and moved ${b.advanced.size} of them on a step.`, b.advanced.size >= 3);
      if (b.tired) add(7, `Communication fatigue blunted your ${time} broadcast.`, false);
      if (b.lunch && b.out > 3) add(5, `Your ${time} broadcast landed over lunch, with ${b.out} people out of the office.`, false);
      if (b.spam) add(6, `Sending two broadcasts close together at ${time} cost you trust.`, false);
    });
    const posters = by('poster').sort((a, b) => b.touched.size - a.touched.size);
    if (posters.length) {
      const best = posters[0];
      const zn = Sim.zoneName(best.zone);
      const rel = G.L.relevance[best.zone] || 0.8;
      if (best.touched.size >= 3) add(8, `Your poster in the ${zn} caught ${best.touched.size} people${rel >= 1.3 ? ', right where the behaviour happens' : ''}.`, true);
      const worst = posters[posters.length - 1];
      if (posters.length > 1 && worst.touched.size <= 1) add(5, `Your poster in the ${Sim.zoneName(worst.zone)} was barely noticed.`, false);
      if (best.reminded > 4) add(6, `People near your ${zn} poster remembered ${best.reminded} times at the crucial moment.`, true);
    }
    by('champion').forEach((c) => {
      const sec = c.secondary.size;
      add(9, `Your champion in the ${Sim.zoneName(c.zone)} influenced ${c.touched.size} colleagues${sec ? `, and ${sec} of them passed it on` : ''}.`, c.touched.size >= 3);
    });
    const nudges = by('nudge');
    if (nudges.length) {
      const ctx = nudges.filter((x) => x.result === 'context').length;
      const landed = nudges.filter((x) => x.result === 'landed' || x.result === 'context').length;
      const wasted = nudges.filter((x) => x.result === 'bounced' || x.result === 'muted').length;
      add(6, `${landed} of your ${nudges.length} nudges landed.${wasted ? ` ${wasted} hit people who were busy or in meetings.` : ''}`, landed >= wasted);
      if (ctx >= 2) add(7, `${ctx} nudges arrived at exactly the right moment, when the behaviour was about to happen.`, true);
      if (nudges.some((x) => x.nag)) add(5, 'Nudging the same person again and again felt like nagging.', false);
    }
    by('recognition').forEach((r) => { if (r.near >= 2) add(7, `Recognising ${r.who} rubbed off on ${r.near} colleagues nearby.`, true); });
    if (!by('recognition').length && G.L.tools.includes('recognition')) add(4, 'Nobody was thanked for getting it right, so trying rarely became habit.', false);
    if (S.peerSet.size >= 2) add(7, `Word of mouth did some of the work: ${S.peerSet.size} people picked it up from colleagues.`, true);
    if (S.regress >= 2) add(6, `${S.regress} times someone slipped back after getting it wrong in a rush.`, false);
    if (G.L.moments.includes('phish')) add(8, `${S.reports} phishing emails were reported and ${S.clicks} were clicked.`, S.reports > S.clicks);
    if (R.trust < R.trustStart - 8) add(7, `Trust slipped from ${Math.round(R.trustStart)}% to ${Math.round(R.trust)}%. Too many messages at the wrong time.`, false);
    else if (R.trust > R.trustStart + 4) add(6, `Trust grew to ${Math.round(R.trust)}%. People felt supported by what you sent.`, true);
    if (!logs.length) add(10, 'You watched the whole day without stepping in. Behaviour rarely changes by itself.', false);
    out.sort((a, b) => b.w - a.w);
    const goods = out.filter((x) => x.good).slice(0, 3);
    const bads = out.filter((x) => !x.good).slice(0, 3);
    return goods.concat(bads).slice(0, 5);
  }

  function suggest(R) {
    const logs = G.log, L = G.L;
    const by = (k) => logs.filter((l) => l.tool === k);
    const bc = by('broadcast');
    const skimmy = bc.filter((b) => b.reached && b.skimmed / b.reached > 0.4).length;
    const posters = by('poster');
    const goodSpot = posters.some((p) => (L.relevance[p.zone] || 0) >= 1.3);
    const nudges = by('nudge');
    const wasted = nudges.filter((x) => x.result === 'bounced' || x.result === 'muted').length;
    const nextTip = {
      lobby: 'Next, Floor 4. Desks flash orange when someone walks off without locking. That is your moment.',
      f4: 'Next, Floor 9. Phishing arrives in waves. Get people ready before each one lands.',
      f9: 'Next, Floor 14. Trust is low, so lean on colleagues and reminders more than email.',
      f14: 'Try Floor 14 again for three stars: protect trust and keep most people at Habit.',
    }[L.id];
    let tip = null;
    if (!logs.length) tip = 'Start small: one well-timed broadcast early on, then watch who reacts.';
    else if (L.tools.includes('poster') && !goodSpot) tip = 'Put a reminder where the behaviour happens. A poster by the desks beats one in reception.';
    else if (skimmy) tip = 'Time broadcasts for quieter moments, like first thing or just after lunch. Mid-morning, everyone is heads-down.';
    else if (nudges.length >= 4 && wasted / nudges.length > 0.35) tip = 'Save nudges for the moment that matters, when someone is about to act. Busy people ignore them.';
    else if (L.tools.includes('recognition') && !by('recognition').length) tip = 'Thank people the moment they get it right. Reinforcement turns trying into habit.';
    else if (R.trust < R.trustStart - 8) tip = 'Send fewer, better-timed messages. Trust is a resource and it was running low.';
    else if (L.tools.includes('champion') && !by('champion').length) tip = 'Your champion is strongest where people gather, like the kitchen or the breakout area.';
    return { now: tip || 'Mix your tools: awareness first, then reminders in context, then thank people to make it stick.', next: R.outcome === 'win' ? nextTip : null };
  }

  Sim.forceEnd = function () { if (G && !G.over) { G.t = G.L.end; finish(); } };

  // contextual text for the person panel
  Sim.insight = function (e) {
    const M = G.L.moments;
    const a = e.act || {};
    if (!e.present) return e.gone ? 'Gone home for the day.' : e.mode === 'out' && G.t < e.arriveAt ? 'Not in yet.' : 'Out of the building for now.';
    if (a.type === 'meeting' && e.mode === 'do') return 'In a meeting. Anything you send now will be ignored.';
    if (M.includes('leaveDesk') && e.desk && e.desk.screen === 'unlocked' && !(a.type === 'desk' && e.mode === 'do')) return 'Left their screen unlocked. A quick nudge could send them back.';
    if (M.includes('phish') && e.phish) return 'A phishing email is sitting in their inbox. Nudge them before they open it.';
    if (e.lastResult === 'ok' && G.t - e.lastSuccessAt < 75 && e.state < 4) return 'Just got it right. Recognise it while it is fresh.';
    if (e.attn < 0.25) return 'Inbox overload. More messages will bounce off.';
    if (e.busy > 0.78 && a.type === 'desk') return 'Deep in work. A nudge now will probably bounce.';
    if (e.state === 0) return e.ak === 'sceptic' ? 'Has not clocked the issue. Trusts colleagues more than emails.' : 'Has no idea this matters yet.';
    if (e.state === 1) return 'Has heard of it, but does not see why it applies to them.';
    if (e.state === 2) return 'Gets why it matters but has not tried it. A timely nudge could tip them.';
    if (e.state === 3) return e.lastResult === 'miss' ? 'Trying, but slipped last time. Another reminder would help.' : 'Trying it out. Recognition would help it stick.';
    if (e.state === 4) return 'Second nature now. Their example rubs off on others.';
    return e.A.note;
  };
  Sim.activity = function (e) {
    if (!e.present) return e.gone ? 'Gone home' : G.t < e.arriveAt ? 'Not in yet' : 'Out of office';
    const a = e.act || {};
    if (e.mode === 'walk') {
      if (a.type === 'desk') return 'Heading back to desk';
      if (a.type === 'meeting') return a.label;
      return a.label || 'Walking';
    }
    if (a.type === 'meeting') return 'In a meeting';
    return a.label || 'Hanging around';
  };
})();
