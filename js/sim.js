/* OFFICE HOURS: the Floor 4 slice. People, moments, upgrades and threats. */
(function () {
  const OH = window.OH;
  const { clamp, rng, shuffle, dist, fmtTime } = OH;
  const CFG = OH.CFG;

  const WALKABLE = new Set(['.', 's', 'c', 'm', 'S', 'B', 'L', 'G', 'E']);
  const BREAK_SEATS = new Set(['c', 'S', 'B']);
  const ELEPHANT_SRC = new Set(['champion', 'shoutout', 'peers', 'challenge']);
  const PODS = [
    { id: 'A', x1: 10, x2: 12, y1: 1, y2: 4, poster: { x: 13, y: 2 } },
    { id: 'B', x1: 15, x2: 17, y1: 1, y2: 4, poster: { x: 18, y: 2 } },
    { id: 'C', x1: 10, x2: 12, y1: 6, y2: 9, poster: { x: 13, y: 7 } },
    { id: 'D', x1: 15, x2: 17, y1: 6, y2: 9, poster: { x: 18, y: 7 } },
  ];
  const CAMS = [
    { x: 7.5, y: 0, w: 8, h: 6.5 },
    { x: 0, y: 0, w: 21, h: 10.5 },
    { x: 0, y: 0, w: 28, h: 15 },
  ];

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
    map.zoneAt = (x, y) => map.zone[clamp(Math.floor(y), 0, h - 1) * w + clamp(Math.floor(x), 0, w - 1)];
    map.isWalk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && map.walk[y * w + x] === 1;
    map.desks = [];
    const used = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (rows[y][x] !== 'D') continue;
      for (const dy of [-1, 1]) {
        if (map.ch(x, y + dy) === 's' && !used.has(x + ',' + (y + dy))) {
          used.add(x + ',' + (y + dy));
          map.desks.push({ i: map.desks.length, x, y, sx: x, sy: y + dy, side: dy, owner: null, screen: 'off', ring: 0 });
          break;
        }
      }
    }
    map.spots = {}; map.lifts = []; map.meetSeats = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x];
      if (c === 'L') map.lifts.push({ x, y });
      if (c === 'm') map.meetSeats.push({ x, y });
      if (c === '.' || BREAK_SEATS.has(c)) {
        const z = map.zone[y * w + x];
        (map.spots[z] = map.spots[z] || []).push({ x, y, seat: BREAK_SEATS.has(c) });
      }
    }
    map.spots.printer = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (rows[y][x] !== '.') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = map.ch(x + dx, y + dy);
        if (c === 'p' || c === 'd') { map.spots.printer.push({ x, y, seat: true }); break; }
      }
    }
    return map;
  }

  // ---------------- State ----------------
  const Sim = (OH.Sim = {});
  let G = null;
  let R = Math.random;
  const rand = (a, b) => a + R() * (b - a);
  const chance = (p) => R() < p;
  const any = (arr) => arr[Math.floor(R() * arr.length)];

  function makePerson(id, ak, res, r, S, name) {
    const A = OH.ARCH[ak];
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const first = name ? name.split(' ')[0] : null;
    return {
      id, ak, A, name: name || null, first, dept: pick(S.depts),
      look: { skin: pick(OH.LOOK.skin), hair: pick(OH.LOOK.hair), style: pick(OH.LOOK.style), top: pick(OH.LOOK.top), acc: pick(OH.LOOK.acc), legs: pick(['#22305C', '#2A2A3A', '#5B4636', '#3B4A7A']) },
      res, resMax: res, habit: false, social: A.social,
      x: 0, y: 0, path: [], mode: 'out', act: null, present: false, rushing: false, fx: 1, fy: 1, walkPhase: r() * 6,
      desk: null, arriveAt: 0, leaveAt: 0, lunchAt: 0, hadLunch: false, gone: false, returnAt: 9999, lastExit: null,
      meetDone: {}, moment: null, phish: null, ringing: null, bubble: null, say: null, chatUntil: -1, hitFlash: -9, finalDesk: false,
    };
  }

  Sim.start = function (opts) {
    opts = opts || {};
    const S = OH.SLICE;
    const map = buildMap(OH.MAPS[S.map]);
    const r = rng(S.seed);
    R = opts.presenter ? rng(4242) : Math.random;
    G = Sim.G = {
      S, map, t: 510, rt: 0, speed: 1, paused: false, hold: false, over: false, presenter: !!opts.presenter,
      phase: 0, beat: 'intro', cam: Object.assign({}, CAMS[0]), camT: CAMS[0],
      trust: 80, security: 100, meter: 0, picks: 0, pendingPick: false, cards: {}, deck: [],
      streak: 0, bestStreak: 0, people: [], posters: [], champ: null, strangers: [], boss: null,
      fx: [], floats: [], events: [], occ: new Map(), meetings: [], slowUntil: -1, lastSlow: -9, lastIdle: -9,
      socialAcc: 0, nextCall: S.callsFrom, waves: S.phishWaves.map((at) => ({ at, warned: false, fired: false })),
      strangerTimes: S.strangers.map((at) => ({ at, fired: false })), bossFired: false, bossBeaten: false,
      stats: { caught: 0, missed: 0, self: 0, reports: 0, clicks: 0, challenged: 0, breaches: 0, calls: 0, blocked: 0, habits: [], dmg: {} },
    };
    // pod A first, then everyone else
    const podDesks = map.desks.filter((d) => d.x >= 10 && d.x <= 12 && d.y >= 2 && d.y <= 3);
    const samDesk = podDesks.find((d) => d.x === 11 && d.y === 3);
    const podOrder = [samDesk].concat(podDesks.filter((d) => d !== samDesk));
    const names = shuffle(r, OH.FIRST.filter((n) => n !== 'Sam'));
    let ni = 0;
    S.podA.forEach((p, i) => {
      const e = makePerson(i, p.ak, p.res, r, S, p.name || names[ni++] + ' ' + String.fromCharCode(65 + Math.floor(r() * 26)) + '.');
      e.desk = podOrder[i]; e.desk.owner = e.id; e.pod = 'A';
      G.people.push(e);
    });
    const others = shuffle(r, map.desks.filter((d) => d.owner == null));
    S.rest.forEach((ak, i) => {
      const base = OH.RES[ak];
      const e = makePerson(G.people.length, ak, Math.round(base + (r() - 0.5) * 24), r, S, names[ni++] + ' ' + String.fromCharCode(65 + Math.floor(r() * 26)) + '.');
      e.desk = others[i]; e.desk.owner = e.id;
      e.arriveAt = S.dayStart + i * 4 + r() * 6;
      G.people.push(e);
    });
    for (const e of G.people) {
      e.pod = (PODS.find((p) => e.desk.sx >= p.x1 && e.desk.sx <= p.x2 && e.desk.sy >= p.y1 && e.desk.sy <= p.y2) || {}).id;
      e.leaveAt = rand(1008, 1044);
      e.lunchAt = rand(715, 790);
    }
    G.spareDesks = map.desks.filter((d) => d.owner == null);
    // meetings
    S.meetings.forEach((m, i) => {
      const cands = shuffle(r, G.people.slice(1));
      G.meetings.push({ i, at: m.at, dur: m.dur, att: cands.slice(0, m.n).map((p) => p.id) });
    });
    // Sam is at their desk already
    const sam = G.people[0];
    sam.present = true; sam.x = sam.desk.sx + 0.5; sam.y = sam.desk.sy + 0.5;
    sam.mode = 'do'; sam.act = { type: 'desk', until: G.t + 4, label: 'Working', startedAt: G.t }; sam.desk.screen = 'active';
    return G;
  };

  // ---------------- helpers ----------------
  const key = (x, y) => x + ',' + y;
  function notify(kind, text, extra) { G.events.push(Object.assign({ kind, text }, extra || {})); }
  function float(text, x, y, col, size) { G.floats.push({ text, x, y, col: col || '#FFFFFF', t0: G.rt, dur: size === 'xl' ? 1.8 : 1.2, size: size || 'm' }); }
  function fx(type, x, y, o) { G.fx.push(Object.assign({ type, x, y, t0: G.rt }, o || {})); }
  function bubble(e, icon, dur) { e.bubble = { icon, t0: G.rt, dur: dur || 1.6 }; }
  function say(e, text, force) {
    const active = G.people.filter((p) => p.say && G.rt - p.say.t0 < p.say.dur).length;
    if (!force && active >= 2) return;
    e.say = { text, t0: G.rt, dur: 2.2 };
  }
  const lvl = (k) => G.cards[k] || 0;
  Sim.lvl = lvl;
  Sim.staff = () => G.people.filter((p) => !p.isBoss);
  Sim.habitCount = () => G.people.filter((p) => !p.isBoss && p.habit).length;
  Sim.zoneName = (z) => (OH.ZONES[z] ? OH.ZONES[z].name : z);
  Sim.threshold = () => CFG.THRESHOLDS[Math.min(G.picks, CFG.THRESHOLDS.length - 1)] + (G.picks >= CFG.THRESHOLDS.length ? (G.picks - CFG.THRESHOLDS.length + 1) * 500 : 0);
  Sim.prevThreshold = () => (G.picks === 0 ? 0 : CFG.THRESHOLDS[Math.min(G.picks - 1, CFG.THRESHOLDS.length - 1)]);
  const trustMult = () => (G.trust >= 70 ? 1 : 0.5 + 0.5 * (G.trust / 70));
  const streakMult = () => {
    const l = lvl('streak'); if (!l) return 1;
    return 1 + Math.min(5, G.streak) * (l === 1 ? 0.15 : 0.25);
  };
  Sim.streakMult = streakMult;

  function hit(e, amt, src) {
    if (!e || e.habit || amt <= 0) return 0;
    let m = trustMult();
    if (src === 'catch' || src === 'phish' || src === 'challenge' || src === 'ripple') m *= streakMult();
    if (e.isBoss && ELEPHANT_SRC.has(src)) m *= 1.6;
    const raw = amt * m;
    const d = raw >= 1 ? Math.round(raw) : raw;
    e.res = Math.max(0, e.res - d);
    G.meter += d;
    G.stats.dmg[src] = (G.stats.dmg[src] || 0) + d;
    if (d >= 1) {
      const big = d >= 15;
      float('-' + Math.round(d), e.x + (R() - 0.5) * 0.3, e.y - 1.25, big ? '#FFFFFF' : '#FFE7F0', big ? 'l' : 's');
      e.hitFlash = G.rt;
    }
    if (e.res <= 0.001) e.isBoss ? beatBoss(e, src) : becomeHabit(e, src);
    checkPick();
    return d;
  }

  function becomeHabit(e, src) {
    e.res = 0; e.habit = true; e.moment = null; e.ringing = null;
    if (e.desk.screen === 'unlocked') e.desk.screen = 'locked';
    G.stats.habits.push({ id: e.id, t: G.t, src });
    fx('habit', e.x, e.y);
    float('HABIT!', e.x, e.y - 1.6, '#3DF5B0', 'xl');
    bubble(e, 'star', 2);
    if (G.phase > 0 || e.id !== 0) say(e, any(['Win + L, every time.', 'Got it now.', 'Locked. Always.']), true);
    const l = lvl('shoutout');
    if (l && src !== 'shoutout') {
      for (const o of G.people) if (o !== e && o.present && !o.habit && dist(o.x, o.y, e.x, e.y) <= 3.5) { bubble(o, 'clap', 1.4); hit(o, l === 1 ? 9 : 15, 'shoutout'); }
    }
    notify('habit', e.first + ' has made it a habit', { id: e.id });
  }

  function beatBoss(e) {
    e.res = 0; e.habit = true; e.moment = null; G.bossBeaten = true;
    fx('habit', e.x, e.y, { big: true });
    float('CONVERTED!', e.x, e.y - 1.8, '#FFE14D', 'xl');
    say(e, 'Fine. You win. I lock it now.', true);
    notify('banner', 'Gavin is converted!', { sub: 'Everyone on the floor is inspired', col: '#10B27C' });
    for (const o of G.people) if (o !== e && o.present && !o.habit) hit(o, 15, 'boss');
  }

  function checkPick() {
    if (!G.pendingPick && G.meter >= Sim.threshold() && G.phase >= 1) {
      G.pendingPick = true;
      G.deck = dealCards();
      notify('pick', 'Pick an upgrade');
    }
  }

  function dealCards() {
    const out = [];
    for (const fam of ['rider', 'elephant', 'path']) {
      const opts = Object.keys(OH.CARDS).filter((k) => OH.CARDS[k].fam === fam && lvl(k) < 2);
      if (opts.length) out.push(any(opts));
    }
    while (out.length < 3) {
      const opts = Object.keys(OH.CARDS).filter((k) => lvl(k) < 2 && !out.includes(k));
      if (!opts.length) break;
      out.push(any(opts));
    }
    return out;
  }

  Sim.pickCard = function (k) {
    if (!G.pendingPick) return;
    G.cards[k] = (G.cards[k] || 0) + 1;
    G.picks++;
    G.pendingPick = false;
    applyCard(k, G.cards[k]);
    notify('card', OH.CARDS[k].name, { card: k });
    checkPick();
  };

  function applyCard(k, l) {
    if (k === 'briefing') {
      fx('ring', 14, 7, { dur: 2.4 });
      for (const e of G.people) if (e.present && !e.habit) Sim.pending.push({ at: G.t + dist(14, 7, e.x, e.y) / 11, fn: () => { bubble(e, 'mail', 1.4); hit(e, l === 1 ? 15 : 25, 'briefing'); } });
    }
    if (k === 'champion') {
      if (!G.champ) {
        const lift = G.map.lifts[0];
        G.champ = { x: lift.x + 0.5, y: lift.y + 0.5, path: OH.astar(G.map, lift.x, lift.y, 4, 2) || [], mode: 'walk', walkPhase: 0, fx: 1, fy: 1, sayT: 0 };
      }
      G.champ.radius = l === 1 ? 3.5 : 4.6;
      G.champ.rate = l === 1 ? 0.9 : 1.5;
    }
    if (k === 'poster') {
      const used = new Set(G.posters.map((p) => p.pod));
      const scored = PODS.filter((p) => !used.has(p.id)).map((p) => ({ p, s: G.people.filter((e) => e.pod === p.id && !e.habit).reduce((a, e) => a + e.res, 0) }))
        .sort((a, b) => b.s - a.s);
      if (scored.length) {
        const p = scored[0].p;
        G.posters.push({ pod: p.id, x: p.poster.x, y: p.poster.y, radius: 2.9, born: G.rt });
        fx('drop', p.poster.x + 0.5, p.poster.y + 0.5);
      }
    }
  }
  // ---------------- routines ----------------
  function reserve(spot, e) { if (spot) G.occ.set(key(spot.x, spot.y), e.id); }
  function release(e) { for (const [k, v] of G.occ) if (v === e.id) G.occ.delete(k); }
  function freeSpot(list, preferSeat) {
    if (!list || !list.length) return null;
    const free = list.filter((s) => !G.occ.has(key(s.x, s.y)));
    if (!free.length) return any(list);
    const seats = free.filter((s) => s.seat);
    if (preferSeat && seats.length && chance(0.75)) return any(seats);
    return any(free);
  }
  function goTo(e, spot, act) {
    release(e);
    if (!spot) { e.mode = 'do'; e.act = Object.assign({ until: G.t + 2 }, act); return; }
    const p = OH.astar(G.map, Math.floor(e.x), Math.floor(e.y), spot.x, spot.y);
    if (!p) { e.path = []; e.mode = 'do'; e.act = Object.assign({ until: G.t + 2 }, act); return; }
    e.path = p; e.mode = 'walk'; e.act = act; act.spot = spot;
    if (act.type !== 'desk' && act.type !== 'lockback') reserve(spot, e);
  }
  function dueMeeting(e) {
    if (e.isBoss) return null;
    for (const m of G.meetings) {
      if (e.meetDone[m.i] || !m.att.includes(e.id) || m.cancelled) continue;
      if (G.t >= m.at - 5 && G.t < m.at + m.dur - 8) return m;
    }
    return null;
  }
  function nextCommit(e) {
    let c = e.leaveAt;
    if (!e.hadLunch && e.lunchAt > G.t) c = Math.min(c, e.lunchAt);
    for (const m of G.meetings) if (!m.cancelled && !e.meetDone[m.i] && m.att.includes(e.id) && m.at - 5 > G.t) c = Math.min(c, m.at - 5);
    return c;
  }
  function goDesk(e, dur, label) { goTo(e, { x: e.desk.sx, y: e.desk.sy }, { type: 'desk', dur, label: label || 'Working at desk' }); }
  function exitVia(e, outFor, why) {
    const labels = { home: 'Heading home', lunch: 'Out for lunch', out: 'Popping out' };
    goTo(e, any(G.map.lifts), { type: 'exit', outFor, why, label: labels[why] });
  }

  function plan(e) {
    const t = G.t;
    const was = e.act ? e.act.type : 'arrive';
    if (G.phase < 2) {
      if (was !== 'desk') return goDesk(e, rand(5, 11));
      return goTo(e, freeSpot(G.map.spots.kitchen, true), { type: 'coffee', dur: rand(4, 8), label: 'Grabbing a coffee' });
    }
    if (t >= e.leaveAt) {
      if (was === 'desk' || e.finalDesk) return exitVia(e, 0, 'home');
      e.finalDesk = true; return goDesk(e, 1.5, 'Packing up');
    }
    const m = dueMeeting(e);
    if (m) {
      e.meetDone[m.i] = true;
      const seats = G.map.meetSeats.filter((s) => !G.occ.has(key(s.x, s.y)));
      e.rushing = t > m.at - 3 && lvl('nomeet') < 2 && !(lvl('nomeet') && t < 780);
      return goTo(e, seats.length ? seats[0] : freeSpot(G.map.spots.meeting), { type: 'meeting', untilAbs: m.at + m.dur, label: e.rushing ? 'Late for a meeting!' : 'Heading to a meeting' });
    }
    if (!e.isBoss && !e.hadLunch && t >= e.lunchAt) {
      e.hadLunch = true;
      if (chance(0.55)) return goTo(e, freeSpot(G.map.spots.kitchen, true), { type: 'lunch', dur: rand(22, 35), label: 'Lunch in the kitchen' });
      return exitVia(e, rand(30, 45), 'lunch');
    }
    if (was !== 'desk') {
      const w = e.isBoss ? [9, 15] : e.A.work.map((v) => v * 0.55);
      return goDesk(e, Math.min(rand(w[0], w[1]), Math.max(4, nextCommit(e) - t)));
    }
    let wk = 2.4 + e.social * 2, wb = 0.8 + e.social * 3, wp = 1.4, wo = 0.5;
    if ((t > 600 && t < 660) || (t > 900 && t < 945)) wk *= 1.6;
    let roll = R() * (wk + wb + wp + wo);
    if ((roll -= wk) < 0) return goTo(e, freeSpot(G.map.spots.kitchen, true), { type: 'coffee', dur: rand(6, 12), label: 'Grabbing a coffee' });
    if ((roll -= wb) < 0) return goTo(e, freeSpot(G.map.spots.breakout, true), { type: 'breakout', dur: rand(8, 14), label: 'Chatting in the breakout' });
    if ((roll -= wp) < 0) return goTo(e, freeSpot(G.map.spots.printer), { type: 'printer', dur: rand(3, 5), label: 'At the printer' });
    return exitVia(e, rand(8, 14), 'out');
  }

  function resumeAct(e, r) {
    const spots = { coffee: 'kitchen', lunch: 'kitchen', breakout: 'breakout', printer: 'printer' };
    if (r.type === 'exit') return exitVia(e, r.outFor, r.why);
    if (spots[r.type]) return goTo(e, freeSpot(G.map.spots[spots[r.type]], true), { type: r.type, dur: r.dur, label: r.label });
    e.act = { type: 'return' };
    plan(e);
  }

  function spawn(e, at) {
    const spot = at || any(G.map.lifts);
    e.x = spot.x + 0.5; e.y = spot.y + 0.5;
    e.present = true; e.mode = 'do'; e.rushing = false;
    e.act = { type: e.lastExit ? 'return' : 'arrive' };
    plan(e);
  }

  // ---------------- moments ----------------
  function windowLen(e) {
    let w = CFG.WINDOW;
    if (e.rushing) w *= 0.6;
    if (e.ringing) w *= 0.5;
    const l = lvl('warning');
    if (l) w *= l === 1 ? 1.6 : 2;
    return w;
  }
  function posterNear(x, y) { return G.posters.some((p) => dist(x, y, p.x + 0.5, p.y + 0.5) <= p.radius); }

  function leaveDesk(e) {
    const d = e.desk;
    if (e.habit) { d.screen = 'locked'; fx('lock', d.x + 0.5, d.y + 0.5, { small: true }); return; }
    let p = clamp(0.7 - e.res / 140, 0.05, 0.6);
    if (posterNear(d.sx + 0.5, d.sy + 0.5)) p += lvl('poster') >= 1 ? 0.5 : 0;
    if (e.rushing) p -= 0.15;
    p += lvl('nomeet') * 0.08 + lvl('filter') * 0.06 + lvl('autolock') * 0.05;
    if (G.phase === 0) p = 0;
    if (G.phase === 1) p *= 0.4;
    if (chance(p)) {
      d.screen = 'locked';
      G.stats.self++;
      fx('lock', d.x + 0.5, d.y + 0.5, { small: true });
      hit(e, CFG.DMG_SELF, 'self');
      return;
    }
    d.screen = 'unlocked';
    e.moment = { t0: G.t, until: G.t + windowLen(e), len: windowLen(e) };
    if (G.phase === 0) { e.moment.until = 1e9; G.beat = 'samLeft'; notify('beat', 'samLeft'); }
    if (G.rt - G.lastSlow > 3.5 || lvl('warning')) { G.slowUntil = G.rt + 0.7; G.lastSlow = G.rt; }
    fx('unlock', d.x + 0.5, d.y + 0.5);
  }

  function missMoment(e) {
    e.moment = null;
    G.stats.missed++;
    G.streak = 0;
    const al = lvl('autolock');
    const d = e.desk;
    if (al) {
      d.screen = 'locked';
      fx('lock', d.x + 0.5, d.y + 0.5, { small: true });
      float('Auto-locked', d.x + 0.5, d.y - 0.3, '#FFD9A8', 's');
      if (al >= 2) hit(e, 5, 'autolock');
      return;
    }
    e.res = Math.min(e.resMax, e.res + CFG.MISS_PEN);
    if (G.phase >= 2) G.security = Math.max(0, G.security - 3);
    d.screen = 'exposed';
    float('Missed', d.x + 0.5, d.y - 0.3, '#FFB0C0', 'm');
    fx('miss', d.x + 0.5, d.y + 0.5);
  }

  function catchMoment(e) {
    const m = e.moment; if (!m) return false;
    e.moment = null;
    G.stats.caught++;
    G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
    e.desk.screen = 'locked';
    fx('lock', e.desk.x + 0.5, e.desk.y + 0.5);
    fx('catch', e.x, e.y);
    bubble(e, 'phone', 1.2);
    say(e, any(['Oops! Going back.', 'Good shout.', 'Ah, yes!', 'On it.']), G.phase < 2);
    hit(e, CFG.DMG_MOMENT, 'catch');
    ripple(e);
    if (e.present && e.mode === 'walk' && e.act && e.act.type !== 'lockback') {
      const resume = Object.assign({}, e.act);
      if (resume.type === 'meeting') for (const mm of G.meetings) if (mm.att.includes(e.id) && G.t < mm.at + mm.dur - 8) e.meetDone[mm.i] = false;
      goTo(e, { x: e.desk.sx, y: e.desk.sy }, { type: 'lockback', label: 'Going back to lock up', resume });
    }
    return true;
  }

  function ripple(e) {
    const l = lvl('ripple'); if (!l) return;
    const r = l === 1 ? 2.2 : 3;
    fx('ripple', e.x, e.y, { r });
    for (const o of G.people) if (o !== e && o.present && !o.habit && dist(o.x, o.y, e.x, e.y) <= r) hit(o, CFG.DMG_MOMENT * (l === 1 ? 0.5 : 0.8), 'ripple');
  }

  function reportPhish(e, src) {
    if (!e.phish) return;
    e.phish = null;
    G.stats.reports++;
    fx('report', e.desk.x + 0.5, e.desk.y + 0.5);
    if (src === 'tap') {
      G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
      say(e, any(['Nice try. Reported.', 'That looks phishy.']), false);
      hit(e, CFG.DMG_PHISH * (lvl('radar') ? 1.5 : 1), 'phish');
      ripple(e);
    } else {
      float('Reported it', e.desk.x + 0.5, e.desk.y - 0.3, '#A8FFD9', 's');
      if (!e.habit) hit(e, 10, 'phishSelf');
    }
  }
  function clickPhish(e) {
    e.phish = null;
    G.stats.clicks++; G.streak = 0;
    G.security = Math.max(0, G.security - 8);
    if (!e.habit) e.res = Math.min(e.resMax, e.res + 10);
    fx('click', e.desk.x + 0.5, e.desk.y + 0.5);
    float('Clicked it!', e.desk.x + 0.5, e.desk.y - 0.3, '#FF8FA3', 'm');
  }

  // ---------------- threats ----------------
  function phishWave() {
    let n = 0;
    const W = CFG.PHISH_WINDOW * (lvl('radar') ? 2 : 1);
    for (const e of G.people) {
      if (!e.present || !e.desk || e.phish) continue;
      if (!(e.act && (e.act.type === 'desk' || e.mode === 'walk'))) continue;
      if (!e.habit && n >= 8) continue;
      e.phish = { t0: G.t, until: G.t + W + R() * 3, len: W, selfAt: e.habit ? G.t + rand(1, 3) : null };
      if (!e.habit) n++;
      fx('phishIn', e.desk.x + 0.5, e.desk.y + 0.5, { delay: R() * 0.6 });
    }
    G.slowUntil = G.rt + 1; G.lastSlow = G.rt;
    notify('banner', 'Phishing wave!', { sub: 'Tap the red envelopes before anyone clicks', col: '#E8434F' });
  }

  function spawnStranger() {
    const lift = any(G.map.lifts);
    const s = { id: 's' + G.t, x: lift.x + 0.5, y: lift.y + 0.5, path: [], mode: 'walk', t0: G.t, walkPhase: 0, fx: 1, fy: 1, target: null };
    G.strangers.push(s);
    retarget(s);
    notify('banner', 'A stranger is on the floor', { sub: 'Tap them when a confident colleague is nearby', col: '#FFB800' });
  }
  function retarget(s) {
    const exposed = G.map.desks.filter((d) => d.screen === 'exposed' || (d.screen === 'unlocked' && d.owner != null));
    let tgt;
    if (exposed.length) { const d = exposed.sort((a, b) => dist(a.sx, a.sy, s.x, s.y) - dist(b.sx, b.sy, s.x, s.y))[0]; tgt = { x: d.sx, y: d.sy, desk: d }; }
    else { const sp = any(G.map.spots.desks || G.map.spots.corridor); tgt = { x: sp.x, y: sp.y }; }
    s.target = tgt;
    s.path = OH.astar(G.map, Math.floor(s.x), Math.floor(s.y), tgt.x, tgt.y) || [];
  }
  function strangerLeave(s, why) {
    s.mode = 'leave'; s.why = why;
    const lift = any(G.map.lifts);
    s.path = OH.astar(G.map, Math.floor(s.x), Math.floor(s.y), lift.x, lift.y) || [];
  }
  function challengers(s) {
    const out = G.people.filter((p) => p.present && (p.habit || p.res <= 50) && dist(p.x, p.y, s.x, s.y) <= 4.5);
    return out;
  }
  function challenge(s, by) {
    G.stats.challenged++;
    G.streak++;
    fx('challenge', s.x, s.y);
    float('Challenged!', s.x, s.y - 1.4, '#FFE14D', 'xl');
    if (by) say(by, any(['Can I see your pass?', 'Who are you here to see?', 'Sorry, you need to sign in.']), true);
    for (const o of G.people) if (o.present && !o.habit && dist(o.x, o.y, s.x, s.y) <= 4.5) hit(o, 12, 'challenge');
    strangerLeave(s, 'challenged');
    notify('banner', 'Stranger challenged', { sub: 'Confidence spreads', col: '#10B27C' });
  }
  function updateStrangers(dt) {
    for (const s of G.strangers) {
      let step = CFG.WALK * (s.mode === 'leave' ? 1.6 : 0.85) * dt;
      while (step > 0 && s.path.length) {
        const n = s.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
        if (d <= step) { s.x = tx; s.y = ty; step -= d; s.path.shift(); }
        else { s.x += (dx / d) * step; s.y += (dy / d) * step; if (Math.abs(dx) > 0.01) s.fx = dx > 0 ? 1 : -1; s.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : s.fy; step = 0; }
      }
      s.walkPhase += dt * 9;
      if (s.mode === 'leave') { if (!s.path.length) s.gone = true; continue; }
      // a colleague at Habit right beside them speaks up on their own
      const brave = G.people.find((p) => p.present && p.habit && !p.isBoss && dist(p.x, p.y, s.x, s.y) < 1.4);
      if (brave) { challenge(s, brave); continue; }
      if (G.champ && G.champ.mode === 'stay' && dist(G.champ.x, G.champ.y, s.x, s.y) < 1.6) { challenge(s, null); continue; }
      if (!s.path.length) {
        if (s.target && s.target.desk && (s.target.desk.screen === 'exposed' || s.target.desk.screen === 'unlocked')) {
          G.stats.breaches++; G.streak = 0;
          G.security = Math.max(0, G.security - 20);
          fx('click', s.x, s.y);
          float('BREACH!', s.x, s.y - 1.4, '#FF5E7A', 'xl');
          notify('banner', 'Breach!', { sub: 'A stranger got into an unlocked machine', col: '#E8434F' });
          strangerLeave(s, 'breach');
        } else if (G.t - s.t0 > 32) {
          float('Gave up', s.x, s.y - 1.2, '#FFFFFF', 'm');
          strangerLeave(s, 'gaveup');
        } else retarget(s);
      } else if (Math.floor(G.t) % 4 === 0 && s.target && !s.target.desk) {
        const ex = G.map.desks.some((d) => d.screen === 'exposed');
        if (ex) retarget(s);
      }
    }
    G.strangers = G.strangers.filter((s) => !s.gone);
  }

  function spawnBoss() {
    const S = OH.SLICE;
    const desk = G.spareDesks.sort((a, b) => dist(a.sx, a.sy, 11, 5) - dist(b.sx, b.sy, 11, 5))[0];
    const b = makePerson(G.people.length, 'sceptic', S.boss.res, rng(77), S, S.boss.name + ' (' + S.boss.role + ')');
    b.first = S.boss.name; b.isBoss = true; b.dept = 'Sales'; b.desk = desk; desk.owner = b.id;
    b.look = { skin: '#E8B896', hair: '#B8B2A6', style: 'short', top: '#1A1442', acc: 'glasses', legs: '#1A1442', tie: '#FFB800' };
    b.leaveAt = 1046; b.hadLunch = true;
    G.people.push(b); G.boss = b;
    spawn(b);
    notify('banner', 'The boss has arrived', { sub: S.boss.name + ', ' + S.boss.role + ', has never locked a screen', col: '#8C4BFF' });
  }

  function events() {
    const t = G.t, S = G.S;
    for (const w of G.waves) {
      if (!w.warned && t >= w.at - 15) { w.warned = true; notify('warn', 'IT alert: a phishing wave is expected at ' + fmtTime(w.at) + '.'); }
      if (!w.fired && t >= w.at) { w.fired = true; phishWave(); }
    }
    for (const s of G.strangerTimes) if (!s.fired && t >= s.at) { s.fired = true; spawnStranger(); }
    if (!G.bossFired && t >= S.boss.at) { G.bossFired = true; spawnBoss(); }
    if (t >= G.nextCall && t < S.end - 30) {
      G.nextCall = t + rand(16, 28);
      const cand = G.people.filter((e) => e.present && !e.habit && !e.ringing && e.act && e.act.type === 'desk' && e.mode === 'do');
      if (cand.length) {
        const e = any(cand);
        const block = lvl('filter') === 1 ? 0.7 : lvl('filter') >= 2 ? 1 : 0;
        if (chance(block)) { G.stats.blocked++; float('Call blocked', e.desk.x + 0.5, e.desk.y - 0.3, '#FFD9A8', 's'); }
        else { e.ringing = { until: t + 10 }; G.stats.calls++; }
      }
    }
    if (lvl('nomeet')) for (const m of G.meetings) if (m.at < 780 && t < m.at - 5) m.cancelled = true;
  }

  // ---------------- per-person ----------------
  function arrive(e) {
    const a = e.act;
    e.mode = 'do'; a.startedAt = G.t;
    if (a.type === 'exit') {
      e.present = false; e.mode = 'out'; release(e); e.lastExit = a.why;
      if (a.why === 'home') { e.gone = true; return; }
      e.returnAt = G.t + a.outFor; return;
    }
    if (a.type === 'lockback') { resumeAct(e, a.resume || {}); return; }
    a.until = a.type === 'meeting' ? a.untilAbs : G.t + (a.dur || 5);
    if (a.type === 'desk') {
      e.rushing = false;
      e.desk.screen = 'active';
      e.moment = null;
    }
    if (a.type === 'meeting') e.rushing = false;
  }

  function updatePerson(e, dt) {
    if (e.mode === 'out') { if (!e.gone && G.t >= e.returnAt && G.t < G.S.end - 2) spawn(e); return; }
    if (e.moment && G.t > e.moment.until) missMoment(e);
    if (e.phish) {
      if (e.phish.selfAt && G.t >= e.phish.selfAt) reportPhish(e, 'self');
      else if (G.t > e.phish.until) clickPhish(e);
      else if (!e.habit) {
        const thr = lvl('radar') >= 2 ? 70 : 35, p = (lvl('radar') >= 2 ? 0.3 : 0.1) * dt;
        if (e.res < thr && chance(p)) reportPhish(e, 'self');
      }
    }
    if (e.ringing && G.t > e.ringing.until) { e.ringing = null; e.rushing = true; e.res = Math.min(e.resMax, e.res + 5); float('Took the call', e.x, e.y - 1.2, '#FFD9A8', 's'); }
    if (e.mode === 'walk') {
      let step = CFG.WALK * (e.rushing ? CFG.RUSH : 1) * dt;
      while (step > 0 && e.path.length) {
        const n = e.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
        if (d <= step) { e.x = tx; e.y = ty; step -= d; e.path.shift(); }
        else { e.x += (dx / d) * step; e.y += (dy / d) * step; if (Math.abs(dx) > 0.01) e.fx = dx > 0 ? 1 : -1; e.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : e.fy; step = 0; }
      }
      e.walkPhase += dt * 9;
      if (!e.path.length) arrive(e);
      return;
    }
    if (e.mode === 'do' && e.act) {
      const a = e.act;
      if (a.type === 'desk') {
        e.fy = e.desk.side > 0 ? -1 : 1;
        if (G.phase === 0) { if (G.t >= a.until) finishAct(e); return; }
        const m = dueMeeting(e), lunch = !e.isBoss && !e.hadLunch && G.t >= e.lunchAt && G.phase >= 2;
        if (G.t >= a.until || m || lunch || (G.phase >= 2 && G.t >= e.leaveAt && !String(a.label).startsWith('Packing'))) {
          if (m) e.rushing = G.t > m.at - 2 && !(lvl('nomeet') >= 2);
          finishAct(e);
        }
      } else if (a.until != null && G.t >= a.until) finishAct(e);
      else if (a.type !== 'meeting' && dueMeeting(e)) finishAct(e);
      else if (a.until == null) plan(e);
    }
  }
  function finishAct(e) {
    if (e.act && e.act.type === 'desk') leaveDesk(e);
    plan(e);
  }

  // ---------------- ambient influence ----------------
  function socialTick() {
    const ppl = G.people.filter((p) => p.present);
    const c = G.champ;
    if (c && c.mode === 'stay') {
      let near = null, nd = 99;
      for (const e of ppl) {
        if (e.habit) continue;
        const d = dist(e.x, e.y, c.x, c.y);
        if (d <= c.radius) { hit(e, c.rate, 'champion'); if (d < nd) { nd = d; near = e; } }
      }
      if (near && G.rt - c.sayT > 3) { c.sayT = G.rt; c.say = { text: any(['Got a sec?', 'Quick tip...', 'Here is a trick.', 'Win + L. Easy.']), t0: G.rt, dur: 2 }; bubble(near, 'chat', 1.4); }
    }
    const pl = lvl('peers');
    if (pl) for (const h of ppl) {
      if (!h.habit || h.isBoss) continue;
      for (const e of ppl) if (!e.habit && e !== h && dist(e.x, e.y, h.x, h.y) <= 2.2) hit(e, pl === 1 ? 0.35 : 0.7, 'peers');
    }
    for (const p of G.posters) for (const e of ppl) if (!e.habit && dist(e.x, e.y, p.x + 0.5, p.y + 0.5) <= p.radius) hit(e, 0.7, 'poster');
    const b = G.boss;
    if (b && b.present && !b.habit) for (const e of ppl) if (e !== b && !e.habit && dist(e.x, e.y, b.x, b.y) <= 3) e.res = Math.min(e.resMax, e.res + 0.4);
    // chatter
    for (const e of ppl) {
      if (e.mode !== 'do' || !e.act || e.act.type === 'desk' || e.act.type === 'meeting') continue;
      if (G.rt > e.chatUntil && chance(0.2 * e.social)) { e.chatUntil = G.rt + 2.5; bubble(e, 'chat', 1.4); }
    }
  }
  function updateChampion(dt) {
    const c = G.champ; if (!c || c.mode !== 'walk') return;
    let step = 1.6 * dt;
    while (step > 0 && c.path.length) {
      const n = c.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy);
      if (d <= step) { c.x = tx; c.y = ty; step -= d; c.path.shift(); }
      else { c.x += (dx / d) * step; c.y += (dy / d) * step; if (Math.abs(dx) > 0.01) c.fx = dx > 0 ? 1 : -1; c.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : c.fy; step = 0; }
    }
    c.walkPhase += dt * 9;
    if (!c.path.length) { c.mode = 'stay'; fx('ripple', c.x, c.y, { r: c.radius }); }
  }

  // ---------------- tick ----------------
  function tick(dt) {
    G.t += dt;
    if (G.phase >= 2) events();
    if (Sim.pending.length) {
      const due = Sim.pending.filter((p) => p.at <= G.t);
      if (due.length) { Sim.pending = Sim.pending.filter((p) => p.at > G.t); due.forEach((p) => p.fn()); }
    }
    for (const e of G.people) updatePerson(e, dt);
    updateChampion(dt);
    updateStrangers(dt);
    G.socialAcc += dt;
    while (G.socialAcc >= 1) { G.socialAcc -= 1; socialTick(); }
    G.trust = Math.min(100, G.trust + dt * 0.05);
    if (G.phase >= 2 && G.security <= 0) return finish('breach');
    if (G.phase >= 2 && G.t >= G.S.end) return finish('time');
  }

  Sim.update = function (dtReal) {
    if (!G || G.over) return;
    if (G.paused || G.hold || G.pendingPick) return;
    G.rt += dtReal;
    let slow = G.rt < G.slowUntil ? 0.3 : 1;
    if (G.phase === 0 && G.people[0].moment) slow = 0.2;
    let gm = (dtReal / CFG.SEC_PER_GMIN) * G.speed * slow;
    gm = Math.min(gm, 6);
    while (gm > 0 && !G.over && !G.pendingPick) { const s = Math.min(0.25, gm); tick(s); gm -= s; }
  };
  Sim.frame = function (dtReal) {
    if (!G) return;
    const k = Math.min(1, dtReal * 2.2);
    for (const p of ['x', 'y', 'w', 'h']) G.cam[p] += (G.camT[p] - G.cam[p]) * k;
  };

  // ---------------- phases ----------------
  Sim.beginPhase1 = function () {
    G.phase = 1; G.beat = 'pod'; G.camT = CAMS[1];
    G.people.slice(1, 6).forEach((e, i) => { e.returnAt = G.t + 1 + i * 2.5; e.mode = 'out'; });
  };
  Sim.beginPhase2 = function () {
    G.phase = 2; G.beat = 'day'; G.camT = CAMS[2];
    G.t = Math.max(G.t, G.S.dayStart);
    G.people.slice(6).forEach((e) => { e.returnAt = Math.max(G.t + 0.5, e.arriveAt - G.S.dayStart + G.t); e.mode = 'out'; });
    for (const e of G.people.slice(0, 6)) if (e.leaveAt < G.t + 400) e.leaveAt = Math.max(e.leaveAt, 1008);
  };

  // ---------------- taps ----------------
  // What a tap at a world point would act on, most useful first
  Sim.targetAt = function (wx, wy, radius) {
    const cands = [];
    for (const s of G.strangers) if (s.mode === 'walk') cands.push({ kind: 'stranger', s, d: dist(s.x, s.y - 0.15, wx, wy) });
    for (const e of G.people) {
      if (e.habit) continue;
      if (e.moment) {
        if (e.present) cands.push({ kind: 'moment', e, d: dist(e.x, e.y - 0.15, wx, wy) });
        cands.push({ kind: 'moment', e, d: dist(e.desk.x + 0.5, e.desk.y + 0.5, wx, wy) });
      }
      if (e.phish) {
        cands.push({ kind: 'phish', e, d: dist(e.desk.x + 0.8, e.desk.y + 0.1, wx, wy) });
        if (e.present) cands.push({ kind: 'phish', e, d: dist(e.x, e.y - 0.15, wx, wy) });
      }
      if (e.ringing && e.present) cands.push({ kind: 'call', e, d: Math.min(dist(e.x, e.y - 0.15, wx, wy), dist(e.desk.x + 0.5, e.desk.y + 0.5, wx, wy)) });
    }
    const act = cands.filter((c) => c.d <= radius).sort((a, b) => a.d - b.d);
    if (act.length) return act[0];
    let best = null, bd = 0.75;
    for (const e of G.people) if (e.present) { const d = dist(e.x, e.y - 0.15, wx, wy); if (d < bd) { bd = d; best = e; } }
    return best ? { kind: 'person', e: best } : null;
  };

  Sim.tap = function (wx, wy, radius) {
    if (!G || G.over || G.paused || G.hold || G.pendingPick) return null;
    const tg = Sim.targetAt(wx, wy, radius);
    if (!tg) return { kind: 'none' };
    if (tg.kind === 'moment') { catchMoment(tg.e); return tg; }
    if (tg.kind === 'phish') { reportPhish(tg.e, 'tap'); return tg; }
    if (tg.kind === 'call') {
      tg.e.ringing = null; G.stats.blocked++;
      float('Call blocked', tg.e.x, tg.e.y - 1.2, '#FFD9A8', 'm');
      hit(tg.e, 5, 'call');
      return tg;
    }
    if (tg.kind === 'stranger') {
      const ch = challengers(tg.s);
      const champNear = G.champ && G.champ.mode === 'stay' && dist(G.champ.x, G.champ.y, tg.s.x, tg.s.y) <= 4.5;
      if (ch.length || champNear) { challenge(tg.s, ch.sort((a, b) => dist(a.x, a.y, tg.s.x, tg.s.y) - dist(b.x, b.y, tg.s.x, tg.s.y))[0]); tg.ok = true; }
      else { float('Nobody nearby feels confident', tg.s.x, tg.s.y - 1.3, '#FFE14D', 'm'); fx('ring', tg.s.x, tg.s.y, { dur: 0.6, col: '255,225,77', small: true }); tg.ok = false; }
      return tg;
    }
    // a person with nothing to catch
    const e = tg.e;
    if (e.act && e.act.type === 'meeting' && e.mode === 'do') {
      G.trust = Math.max(0, G.trust - 5);
      float('In a meeting!', e.x, e.y - 1.2, '#FFB0C0', 'm');
      tg.kind = 'annoy';
    } else if (G.rt - G.lastIdle < 2.5) {
      G.trust = Math.max(0, G.trust - 3);
      float('Too many pings', e.x, e.y - 1.2, '#FFB0C0', 'm');
      tg.kind = 'annoy';
    } else {
      float(e.habit ? 'Already locking up' : 'Nothing to catch yet', e.x, e.y - 1.2, '#FFFFFF', 's');
    }
    G.lastIdle = G.rt;
    return tg;
  };

  // Presenter skip: move the story on
  Sim.skip = function () {
    if (!G || G.over) return;
    if (G.phase === 0) { const s = G.people[0]; if (!s.moment) { s.act.until = G.t; tick(0.25); } if (s.moment) catchMoment(s); return; }
    if (G.phase === 1) { if (!G.pendingPick) { G.meter = Math.max(G.meter, Sim.threshold()); checkPick(); } return; }
    const times = [];
    G.waves.forEach((w) => !w.fired && times.push(w.at));
    G.strangerTimes.forEach((s) => !s.fired && times.push(s.at));
    if (!G.bossFired) times.push(G.S.boss.at);
    times.push(G.S.end);
    const to = Math.min(...times) - 1;
    while (G.t < to && !G.over && !G.pendingPick) tick(0.25);
  };

  // ---------------- end ----------------
  function finish(why) {
    if (G.over) return;
    G.over = true; G.why = why;
    const staff = Sim.staff();
    const habits = Sim.habitCount();
    const goal = CFG.GOAL;
    let outcome = why === 'breach' ? 'lose' : habits >= goal ? 'win' : habits >= goal - 3 ? 'partial' : 'lose';
    let stars = outcome === 'win' ? 2 : outcome === 'partial' ? 1 : 0;
    if (outcome === 'win' && G.bossBeaten) stars = 3;
    const fams = { rider: 0, elephant: 0, path: 0 };
    for (const k in G.cards) fams[OH.CARDS[k].fam] += G.cards[k];
    const top = Object.keys(fams).sort((a, b) => fams[b] - fams[a]);
    let build = 'No build yet';
    if (fams[top[0]] > 0) build = fams[top[0]] === fams[top[1]] ? 'Balanced build' : OH.FAMILIES[top[0]].short + ' build';
    const S = G.stats;
    const lines = [];
    const dmgTop = Object.entries(S.dmg).filter(([k]) => OH.CARDS[k] || ['champion', 'shoutout', 'peers', 'poster', 'ripple', 'briefing'].includes(k)).sort((a, b) => b[1] - a[1])[0];
    const label = { champion: 'Jordan, your Cyber Champion', shoutout: 'Shout-outs', peers: 'Good peer pressure', poster: 'Your desk poster', ripple: 'Ripple nudge', briefing: 'The morning briefing' };
    if (dmgTop && dmgTop[1] >= 20) lines.push({ good: true, text: `${label[dmgTop[0]] || dmgTop[0]} wore down ${Math.round(dmgTop[1])} points of resistance.` });
    lines.push({ good: S.caught >= S.missed, text: `You caught ${S.caught} people at the moment they walked away, and missed ${S.missed}.` });
    if (S.self) lines.push({ good: true, text: `${S.self} times, people locked up without any help. That is a habit forming.` });
    if (S.reports + S.clicks) lines.push({ good: S.reports > S.clicks, text: `${S.reports} phishing emails were reported and ${S.clicks} were clicked.` });
    if (S.challenged || S.breaches) lines.push({ good: S.breaches === 0, text: `${S.challenged} strangers were challenged${S.breaches ? ` and ${S.breaches} got into an unlocked machine` : ''}.` });
    if (G.boss) lines.push({ good: G.bossBeaten, text: G.bossBeaten ? 'You converted Gavin. The floor saw the boss change.' : `Gavin still had ${Math.round(G.boss.res)} resistance left. Elephant cards hit bosses twice as hard.` });
    if (G.bestStreak >= 5) lines.push({ good: true, text: `Your best streak was ${G.bestStreak} catches in a row.` });
    let tip;
    if (why === 'breach') tip = 'Security ran out. Auto-lock and Call filter protect you while habits are still forming.';
    else if (S.missed > S.caught) tip = 'Too many moments slipped away. Longer warning or Auto-lock make each one easier to catch.';
    else if (S.clicks > S.reports) tip = 'Phishing hurt. Phish radar gives you twice as long, and people start spotting it themselves.';
    else if (G.boss && !G.bossBeaten) tip = 'Bosses resist information but not people. Champions, shout-outs and peers hit them twice as hard.';
    else if (G.trust < 60) tip = 'Tapping people with nothing to catch felt like nagging. Wait for the moment.';
    else tip = `Try a different build next time. You leaned on ${fams[top[0]] ? OH.FAMILIES[top[0]].short : 'nothing'}, so see what the others can do.`;
    G.report = { outcome, stars, habits, goal, n: staff.length, why, build, fams, lines: lines.slice(0, 5), tip, trust: G.trust, security: G.security, cards: Object.assign({}, G.cards), bestStreak: G.bestStreak };
    notify('end', 'Day over');
  }
  Sim.forceEnd = function () { if (G && !G.over) finish('time'); };

  Sim.activity = function (e) {
    if (!e.present) return e.gone ? 'Gone home' : 'Out of the office';
    const a = e.act || {};
    if (e.mode === 'walk') return a.type === 'desk' ? 'Heading back to desk' : a.label || 'Walking';
    return a.type === 'meeting' ? 'In a meeting' : a.label || 'Around';
  };

  Object.defineProperty(Sim, 'pending', { get() { return G ? (G.pending = G.pending || []) : []; }, set(v) { if (G) G.pending = v; } });
})();
