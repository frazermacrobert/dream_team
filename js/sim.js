/* OFFICE HOURS: the plan-then-watch simulation.
   A level has a fixed itinerary and fixed dice rolls, so the same day replays exactly.
   Only the plan and your live nudges change what happens. */
(function () {
  const OH = window.OH;
  const { clamp, rng, shuffle, dist, fmtTime } = OH;
  const CFG = OH.CFG, FX = OH.FX;

  const WALKABLE = new Set(['.', 's', 'c', 'm', 'S', 'B', 'L', 'G', 'E']);
  const BREAK_SEATS = new Set(['c', 'S', 'B', 'm']);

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
          map.desks.push({ i: map.desks.length, x, y, sx: x, sy: y + dy, side: dy, owner: null, screen: 'off', pod: dy < 0 ? 'A' : 'B' });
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
        if (c === 'p') { map.spots.printer.push({ x, y, seat: true }); break; }
      }
    }
    return map;
  }
  OH.buildMap = buildMap;

  const Sim = (OH.Sim = {});
  const pathLen = (p, sx, sy) => {
    let l = 0, px = sx, py = sy;
    for (const n of p) { l += Math.hypot(n.x + 0.5 - px, n.y + 0.5 - py); px = n.x + 0.5; py = n.y + 0.5; }
    return l;
  };

  // ---------------- Level ----------------
  Sim.newLevel = function (def, opts) {
    opts = opts || {};
    const map = buildMap(OH.MAPS[def.map]);
    const r = rng(def.staffSeed);
    const names = shuffle(r, OH.FIRST);
    const people = def.people.map((ak, i) => {
      const A = OH.ARCH[ak];
      const pick = (arr) => arr[Math.floor(r() * arr.length)];
      const desk = map.desks[i];
      desk.owner = i;
      return {
        id: i, ak, A, first: names[i], dept: def.depts[i % def.depts.length], desk, pod: desk.pod,
        look: { skin: pick(OH.LOOK.skin), hair: pick(OH.LOOK.hair), style: pick(OH.LOOK.style), top: pick(OH.LOOK.top), acc: pick(OH.LOOK.acc), legs: pick(['#22305C', '#2A2A3A', '#5B4636', '#3B4A7A']) },
      };
    });
    const slots = def.slots.map((s) => Object.assign({}, s));
    for (const d of map.desks) if (d.owner != null) slots.push({ id: 'desk-' + d.i, type: 'desk', x: d.x + 0.5, y: d.y + 0.5, desk: d.i, label: people[d.owner].first + "'s desk" });
    const L = {
      def, map, people, slots, budget: opts.budget != null ? opts.budget : def.budget,
      plan: [], packs: 0, day: 0, history: [], habits: new Set(), influenced: new Set(), spent: 0,
    };
    L.itin = buildItinerary(L);
    return L;
  };

  function buildItinerary(L) {
    const { def, map, people } = L;
    const kitchen = map.spots.kitchen.filter((s) => s.seat).concat(map.spots.kitchen.filter((s) => !s.seat && s.y >= 2 && s.y <= 5));
    const out = [];
    const used = {};
    function spotFor(dest, e, k, t) {
      let list;
      if (dest === 'kitchen') list = kitchen;
      else if (dest === 'lift') list = map.lifts;
      else if (dest === 'printer') list = map.spots.printer;
      else list = map.meetSeats;
      // avoid two people in one spot at the same time
      for (let i = 0; i < list.length; i++) {
        const s = list[(e.id * 3 + k * 5 + i) % list.length];
        const kk = s.x + ',' + s.y;
        if (dest === 'lift' || !used[kk] || used[kk].every((u) => Math.abs(u - t) > 70)) { (used[kk] = used[kk] || []).push(t); return s; }
      }
      return list[0];
    }
    for (const e of people) {
      const r = rng(def.seed * 31 + e.id * 97);
      const A = e.A;
      const trips = [];
      const add = (dest, t, stay, extra) => trips.push(Object.assign({ dest, t: Math.round(t), stay: Math.round(stay) }, extra || {}));
      add('kitchen', 570 + r() * 70, 8 + r() * 6);
      if (A.printer) add('printer', 665 + r() * 25, 3);
      add(r() < 0.55 ? 'kitchen' : 'lift', 718 + r() * 70, 35 + r() * 10, { lunch: true });
      if (A.meeting) add('meeting', 868, 30, { rush: true });
      else if (A.coffee > 1) add('kitchen', 895 + r() * 60, 8 + r() * 5);
      else add(r() < 0.5 ? 'printer' : 'kitchen', 880 + r() * 70, 4 + r() * 6);
      trips.sort((a, b) => a.t - b.t);
      trips.forEach((tr, k) => {
        tr.id = e.id * 10 + k;
        tr.person = e.id;
        tr.k = k;
        tr.spot = spotFor(tr.dest, e, k, tr.t);
        tr.path = OH.astar(map, e.desk.sx, e.desk.sy, tr.spot.x, tr.spot.y) || [];
        tr.back = OH.astar(map, tr.spot.x, tr.spot.y, e.desk.sx, e.desk.sy) || [];
        tr.walk = pathLen(tr.path, e.desk.sx + 0.5, e.desk.sy + 0.5) / CFG.WALK;
        const rr = rng(def.seed * 7 + tr.id * 131);
        tr.u = rr(); tr.u2 = rr();
        out.push(tr);
      });
      e.arrive = 525 + e.id * 2 + r() * 4;
      e.home = 995 + r() * 15;
      e.trips = trips;
    }
    out.sort((a, b) => a.t - b.t);
    return out;
  }

  Sim.cost = (k) => OH.INTERVENTIONS[k].cost;
  Sim.slotById = (L, id) => L.slots.find((s) => s.id === id);

  // ---------------- The decision model ----------------
  // The same function decides each moment in the live day and in the balance harness.
  function newCtx(L, plan, dayIndex) {
    const placed = plan.map((p) => Object.assign({ slotObj: Sim.slotById(L, p.slot) }, p));
    const posters = placed.filter((p) => p.k === 'poster').map((p) => ({ p, x: p.slotObj.x, y: p.slotObj.y }));
    for (const a of posters) a.n = posters.filter((b) => dist(a.x, a.y, b.x, b.y) <= FX.clutterR).length;
    const champ = placed.find((p) => p.k === 'champion');
    // message fatigue: every extra poster, screen or note weakens the rest
    const msgs = placed.filter((p) => p.k === 'poster' || p.k === 'screen' || p.k === 'note').length;
    const fatigue = 1 / (1 + FX.fatigue * Math.max(0, msgs - 1));
    return {
      fatigue, msgs,
      dayIndex, plan: placed, posters, champ: champ ? { x: champ.slotObj.x, y: champ.slotObj.y } : null,
      has: (k) => placed.some((p) => p.k === k),
      novelty: dayIndex <= 2 ? 1 : Math.pow(CFG.NOVELTY, dayIndex - 2),
      habit: new Set(L.habits), influenced: new Set(L.influenced), habitLocks: {}, wallLocks: 0,
      outcomes: {}, incidents: [], saves: [], nudgesUsed: 0,
    };
  }
  Sim.newCtx = newCtx;

  function clutter(a) { return 1 / (1 + FX.clutter * (a.n - 1)); }

  function decide(L, ctx, tr) {
    const e = L.people[tr.person];
    const chair = { x: e.desk.sx + 0.5, y: e.desk.sy + 0.5 };
    const parts = [];
    let p = e.A.p;
    if (tr.lunch) p += FX.lunch;
    if (tr.rush) p += FX.rush;
    const habit = ctx.habit.has(e.id);
    if (habit) p = Math.max(p, CFG.HABIT_P);
    for (const a of ctx.posters) {
      if (dist(a.x, a.y, chair.x, chair.y) <= FX.posterDeskR) parts.push({ k: 'poster', ref: a.p, v: FX.posterDesk * clutter(a) * ctx.novelty * ctx.fatigue });
    }
    const seenWin = {};
    for (const pl of ctx.plan) {
      if (pl.k === 'screen') {
        const V = OH.INTERVENTIONS.screen.variants.find((v) => v.k === pl.v);
        if (V && tr.t >= V.from && tr.t < V.to && !seenWin[V.k]) { seenWin[V.k] = 1; parts.push({ k: 'screen', ref: pl, v: FX.screen * ctx.novelty * ctx.fatigue }); }
      }
      if (pl.k === 'note' && pl.slotObj.desk === e.desk.i) parts.push({ k: 'note', ref: pl, v: FX.note * ctx.novelty * ctx.fatigue });
      if (pl.k === 'huddle') {
        const f = clamp((FX.huddleFadeTo - tr.t) / (FX.huddleFadeTo - 540), 0, 1);
        if (f > 0) parts.push({ k: 'huddle', ref: pl, v: FX.huddle * f });
      }
      if (pl.k === 'wall' && ctx.wallLocks) parts.push({ k: 'wall', ref: pl, v: Math.min(FX.wallMax, FX.wallStep * ctx.wallLocks) });
    }
    if (ctx.champ && ctx.influenced.has(e.id)) parts.push({ k: 'champion', ref: ctx.plan.find((q) => q.k === 'champion'), v: FX.champion });
    const boost = parts.reduce((a, b) => a + b.v, 0);
    p = clamp(p + boost, 0.02, 0.97);
    let o;
    if (tr.u < p) {
      // which part tipped it? the strongest one, unless they would have done it anyway
      const baseP = habit ? CFG.HABIT_P : e.A.p + (tr.lunch ? FX.lunch : 0) + (tr.rush ? FX.rush : 0);
      const cause = habit ? { k: 'habit' } : tr.u < baseP || !parts.length ? { k: 'self' } : parts.sort((a, b) => b.v - a.v)[0];
      o = { kind: 'desk', cause: cause.k, ref: cause.ref, p };
    } else {
      let turn = null;
      for (const a of ctx.posters) {
        const chance = FX.posterRoute * clutter(a) * ctx.novelty * ctx.fatigue;
        let best = -1, bd = FX.posterRouteR;
        tr.path.forEach((n, i) => { const d = dist(n.x + 0.5, n.y + 0.5, a.x, a.y); if (d <= bd && i < tr.path.length - 1) { bd = d; best = i; } });
        if (best >= 0 && (!turn || best < turn.i)) turn = { i: best, a, chance };
      }
      if (turn && tr.u2 < turn.chance) o = { kind: 'route', cause: 'poster', ref: turn.a.p, at: turn.i, p };
      else if (ctx.plan.some((q) => q.k === 'autolock' && q.slotObj.pod === e.pod)) o = { kind: 'auto', cause: 'autolock', ref: ctx.plan.find((q) => q.k === 'autolock' && q.slotObj.pod === e.pod), p };
      else o = { kind: 'open', p };
    }
    if (o.kind === 'desk' || o.kind === 'route') credit(L, ctx, e);
    // a chat with the champion at the destination wins them round for later trips
    if (ctx.champ && !ctx.influenced.has(e.id) && dist(tr.spot.x + 0.5, tr.spot.y + 0.5, ctx.champ.x, ctx.champ.y) <= FX.championR) o.influence = true;
    ctx.outcomes[tr.id] = o;
    return o;
  }
  Sim.decide = decide;

  function credit(L, ctx, e) {
    ctx.wallLocks++;
    ctx.habitLocks[e.id] = (ctx.habitLocks[e.id] || 0) + 1;
    if (!ctx.habit.has(e.id) && ctx.habitLocks[e.id] >= CFG.HABIT_LOCKS) { ctx.habit.add(e.id); return true; }
    return false;
  }

  // After the walk: a champion chat lands
  function arriveInfluence(ctx, e, o) { if (o && o.influence) ctx.influenced.add(e.id); }

  // A live nudge turns an open screen round. Champion nudges count towards a habit.
  function nudge(L, ctx, tr, champ) {
    const o = ctx.outcomes[tr.id];
    if (!o || o.kind !== 'open' || o.nudged) return false;
    o.nudged = champ ? 'champ' : 'normal';
    ctx.nudgesUsed++;
    if (champ) o.habitNow = credit(L, ctx, L.people[tr.person]);
    return true;
  }

  // ---------------- Headless evaluation ----------------
  // policy(o, tr, left) -> 'champ' | 'normal' | null
  Sim.evaluate = function (L, plan, dayIndex, policy, extraNudges) {
    const ctx = newCtx(L, plan, dayIndex);
    const left = Sim.nudgeAllowance(L, plan, extraNudges);
    for (const tr of L.itin) {
      const o = decide(L, ctx, tr);
      if (o.kind === 'open' && policy) {
        const use = policy(o, tr, left, ctx);
        if (use === 'champ' && left.champ > 0) { left.champ--; nudge(L, ctx, tr, true); }
        else if (use && left.normal > 0) { left.normal--; nudge(L, ctx, tr, false); }
      }
      arriveInfluence(ctx, L.people[tr.person], o);
      if (o.kind === 'open' && !o.nudged) ctx.incidents.push(tr);
    }
    return ctx;
  };

  Sim.nudgeAllowance = function (L, plan, extra) {
    return { normal: L.def.nudges + (extra || 0), champ: plan.some((p) => p.k === 'champion') ? 1 : 0 };
  };

  // ---------------- Scoring ----------------
  Sim.score = function (L, ctx, day1) {
    const n = L.people.length;
    const incidents = ctx.incidents.length;
    const prevented = Math.max(0, day1 - incidents);
    const habits = ctx.habit.size;
    const pts = prevented * CFG.PTS_PREVENTED + habits * CFG.PTS_HABIT;
    const max = day1 * CFG.PTS_PREVENTED + n * CFG.PTS_HABIT;
    const frac = max ? pts / max : 0;
    let stars = 0;
    CFG.STARS.forEach((f, i) => { if (frac >= f - 1e-9) stars = i + 1; });
    const need = CFG.STARS.map((f) => Math.ceil(f * max));
    return { incidents, day1, prevented, habits, n, pts, max, frac, stars, pass: stars >= 1, need };
  };

  Sim.interest = function (left, pass) {
    if (!pass) return 0;
    return Math.min(CFG.INTEREST_MAX, Math.floor(Math.max(0, left) / CFG.INTEREST_PER) * CFG.INTEREST_GIVE);
  };

  // ---------------- The live day ----------------
  let G = null;
  Object.defineProperty(Sim, 'G', { get: () => G, set: (v) => { G = v; } });

  // mode: 'observe' (day one) or 'live' (day two onward)
  Sim.startDay = function (L, mode, opts) {
    opts = opts || {};
    const dayIndex = L.day + 1;
    const plan = mode === 'observe' ? [] : L.plan;
    const ctx = newCtx(L, plan, dayIndex);
    const huddle = plan.some((p) => p.k === 'huddle');
    G = {
      L, map: L.map, S: L.def, mode, dayIndex, ctx, plan, t: L.def.dayStart - 3, rt: 0, speed: 1, paused: false, hold: false, over: false,
      people: [], fx: [], floats: [], events: [], pins: [], live: [], queue: L.itin.slice(),
      nudges: Sim.nudgeAllowance(L, plan, mode === 'live' ? L.packs : 0),
      slowUntil: -1, slowKind: null, focus: null, warp: CFG.WARP_FAST, huddle,
      cam: { x: 8, y: 2, w: 11, h: 6 }, camT: { x: 8, y: 2, w: 11, h: 6 },
      tally: { open: 0, saved: 0, nudged: 0, auto: 0 }, presenter: !!opts.presenter,
      champ: ctx.champ ? { x: ctx.champ.x, y: ctx.champ.y, say: null, sayT: -9, walkPhase: 0, fx: 1 } : null,
      wallStars: 0, glow: {},
    };
    for (const d of L.map.desks) d.screen = 'off';
    for (const pp of L.people) {
      G.people.push({
        id: pp.id, P: pp, first: pp.first, look: pp.look, desk: pp.desk, x: 0, y: 0, path: [], mode: 'out', state: 'pre',
        present: false, fx: 1, fy: 1, walkPhase: pp.id, bubble: null, say: null, trip: null, o: null, hitFlash: -9,
        habit: ctx.habit.has(pp.id),
      });
    }
    return G;
  };

  const lift = () => G.map.lifts[0];
  function floatText(text, x, y, col, size) { G.floats.push({ text, x, y, col: col || '#FFFFFF', t0: G.rt, dur: size === 'xl' ? 1.8 : 1.3, size: size || 'm' }); }
  function fx(type, x, y, o) { G.fx.push(Object.assign({ type, x, y, t0: G.rt }, o || {})); }
  function bubble(e, icon, dur) { e.bubble = { icon, t0: G.rt, dur: dur || 1.6 }; }
  function say(e, text) { e.say = { text, t0: G.rt, dur: 2 }; }
  const any = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length];
  function notify(kind, data) { G.events.push(Object.assign({ kind }, data || {})); }
  function slow(kind, gm) { G.slowUntil = Math.max(G.slowUntil, G.t + gm); G.slowKind = kind; }
  function glow(ref) { if (ref) G.glow[ref.slot] = G.rt; }

  function walkTo(e, path, then) { e.path = path.slice(); e.mode = 'walk'; e.then = then; }
  function pathFrom(e, tx, ty) { return OH.astar(G.map, Math.floor(e.x), Math.floor(e.y), tx, ty) || []; }

  function spawn(e) {
    const l = G.map.lifts[e.id % G.map.lifts.length];
    e.x = l.x + 0.5; e.y = l.y + 0.5; e.present = true;
    if (G.huddle) {
      const seats = G.map.meetSeats.concat([{ x: 13, y: 8 }, { x: 16, y: 8 }]);
      const s = seats[e.id % seats.length];
      walkTo(e, pathFrom(e, s.x, s.y), () => { e.mode = 'do'; e.state = 'huddle'; e.fy = 1; });
    } else walkTo(e, pathFrom(e, e.desk.sx, e.desk.sy), () => sitDown(e));
  }
  function sitDown(e) {
    e.mode = 'do'; e.state = 'desk'; e.desk.screen = 'active'; e.fy = e.desk.side > 0 ? -1 : 1;
    e.x = e.desk.sx + 0.5; e.y = e.desk.sy + 0.5;
    if (e.pendingTrip) { const tr = e.pendingTrip; e.pendingTrip = null; leave(e, tr); }
  }

  // Someone gets up from their desk for a trip
  function leave(e, tr) {
    const o = decide(G.L, G.ctx, tr);
    e.trip = tr; e.o = o;
    const d = e.desk;
    const ex = d.x + 0.5, ey = d.y + 0.5;
    const capT = fmtTime(tr.t);
    const where = { kitchen: tr.lunch ? 'heads off for lunch' : 'pops out for a coffee', lift: 'heads out for lunch', printer: 'goes to the printer', meeting: 'rushes to a meeting' }[tr.dest];
    if (o.kind === 'desk') {
      d.screen = 'locked';
      fx('lock', ex, ey);
      if (o.cause !== 'self' && o.cause !== 'habit') {
        glow(o.ref); fx('beam', ex, ey, { from: o.ref && Sim.slotById(G.L, o.ref.slot), fam: OH.INTERVENTIONS[o.cause].fam });
        if (G.mode === 'live') { slow('save', 5); G.focus = e.id; G.tally.saved++; notify('save', { e, o }); }
      }
      if (o.cause === 'habit') bubble(e, 'star', 1.4);
      say(e, any(OH.LINES.locked, tr.id));
      checkHabit(e);
      walkTo(e, tr.path, () => arrive(e, tr));
    } else {
      d.screen = 'unlocked';
      fx('unlock', ex, ey);
      if (o.kind === 'open') {
        say(e, any(OH.LINES.open, tr.id + 3));
        G.live.push({ e, tr, t0: G.t, until: G.t + CFG.LIVE_WINDOW });
        G.focus = e.id;
        if (G.mode === 'observe') {
          slow('incident', 9);
          notify('caption', { text: `${capT}. ${e.first} ${where}. Screen left open.`, e });
        } else notify('open', { e, tr });
      }
      if (o.kind === 'auto') { e.autoAt = G.t + 2; }
      walkTo(e, tr.path, () => arrive(e, tr));
      if (o.kind === 'route') e.turnAt = o.at;
    }
  }

  function turnBack(e, why) {
    const tr = e.trip;
    const back = pathFrom(e, e.desk.sx, e.desk.sy);
    walkTo(e, back, () => {
      e.desk.screen = 'locked';
      e.x = e.desk.sx + 0.5; e.y = e.desk.sy + 0.5;
      fx('lock', e.desk.x + 0.5, e.desk.y + 0.5);
      say(e, any(OH.LINES.locked, tr.id + 1));
      checkHabit(e);
      walkTo(e, OH.astar(G.map, e.desk.sx, e.desk.sy, tr.spot.x, tr.spot.y) || [], () => arrive(e, tr));
    });
    say(e, any(why === 'nudge' ? OH.LINES.nudged : OH.LINES.turnback, tr.id + 2));
    bubble(e, why === 'nudge' ? 'phone' : 'alert', 1.4);
  }

  function checkHabit(e) {
    if (!e.habit && G.ctx.habit.has(e.id)) {
      e.habit = true;
      fx('habit', e.x, e.y);
      floatText('HABIT!', e.x, e.y - 1.5, '#3DF5B0', 'xl');
      notify('habit', { e });
      if (G.mode === 'live') slow('save', 4);
    }
    if (G.plan.some((p) => p.k === 'wall')) G.wallStars++;
  }

  function arrive(e, tr) {
    const o = e.o;
    arriveInfluence(G.ctx, G.L.people[e.id], o);
    if (o && o.influence && G.champ) {
      bubble(e, 'chat', 1.6);
      G.champ.say = { text: any(OH.LINES.champ, tr.id), t0: G.rt, dur: 2 };
      fx('ripple', G.champ.x, G.champ.y, { r: FX.championR, col: '255,79,139' });
    }
    const liveIdx = G.live.findIndex((l) => l.e === e);
    if (liveIdx >= 0) G.live.splice(liveIdx, 1);
    if (o && o.kind === 'open' && !o.nudged && !o.counted) {
      o.counted = true;
      {
        G.ctx.incidents.push(tr);
        G.tally.open++;
        G.pins.push({ x: e.desk.x + 0.5, y: e.desk.y + 0.5, t: tr.t, dest: tr.dest, lunch: !!tr.lunch, person: e.id, born: G.rt });
        fx('pin', e.desk.x + 0.5, e.desk.y + 0.5);
        notify('incident', { e, tr });
      }
    }
    if (tr.dest === 'lift') { e.present = false; e.mode = 'out'; e.state = 'away'; }
    else { e.mode = 'do'; e.state = 'away'; e.fy = 1; }
    e.backAt = G.t + tr.stay;
  }

  function goHome(e) {
    e.state = 'home';
    e.desk.screen = 'off';
    const l = G.map.lifts[e.id % G.map.lifts.length];
    walkTo(e, OH.astar(G.map, e.desk.sx, e.desk.sy, l.x, l.y) || [], () => { e.present = false; e.mode = 'out'; e.state = 'gone'; });
  }

  function stepWalk(e, dt) {
    let step = CFG.WALK * dt * (e.trip && e.trip.rush ? 1.3 : 1);
    while (step > 0 && e.path.length) {
      const n = e.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
      if (d <= step) {
        e.x = tx; e.y = ty; step -= d; e.path.shift();
        if (e.turnAt != null && e.trip && e.trip.path.length - e.path.length - 1 >= e.turnAt) {
          e.turnAt = null; glow(e.o.ref); fx('beam', e.x, e.y, { from: Sim.slotById(G.L, e.o.ref.slot), fam: 'path' });
          if (G.mode === 'live') { slow('save', 5); G.focus = e.id; G.tally.saved++; notify('save', { e, o: e.o }); }
          turnBack(e, 'poster'); return;
        }
      } else { e.x += (dx / d) * step; e.y += (dy / d) * step; if (Math.abs(dx) > 0.01) e.fx = dx > 0 ? 1 : -1; e.fy = dy > 0.05 ? 1 : dy < -0.05 ? -1 : e.fy; step = 0; }
    }
    e.walkPhase += dt * 4;
    if (!e.path.length) { const t = e.then; e.then = null; if (t) t(); else e.mode = 'do'; }
  }

  function tick(dt) {
    G.t += dt;
    const S = G.S;
    // decisions happen strictly in itinerary order
    while (G.queue.length && G.queue[0].t <= G.t) {
      const tr = G.queue.shift();
      const e = G.people[tr.person];
      if (e.state === 'desk' && e.mode === 'do') leave(e, tr);
      else e.pendingTrip = tr;
    }
    for (let i = G.live.length - 1; i >= 0; i--) {
      if (G.t < G.live[i].until) continue;
      const e = G.live[i].e;
      if (G.mode === 'live') floatText('Too late', e.x, e.y - 1.2, '#FFC48A', 'm');
      G.live.splice(i, 1);
    }
    for (const e of G.people) {
      if (e.state === 'pre' && G.t >= e.P.arrive) { e.state = 'arriving'; spawn(e); }
      if (e.state === 'huddle' && G.t >= 548) { e.state = 'arriving'; walkTo(e, pathFrom(e, e.desk.sx, e.desk.sy), () => sitDown(e)); }
      if (e.state === 'away' && G.t >= e.backAt) {
        e.state = 'returning';
        if (!e.present) { const l = G.map.lifts[e.id % G.map.lifts.length]; e.x = l.x + 0.5; e.y = l.y + 0.5; e.present = true; }
        walkTo(e, pathFrom(e, e.desk.sx, e.desk.sy), () => sitDown(e));
      }
      if (e.state === 'desk' && e.mode === 'do' && G.t >= e.P.home && !e.pendingTrip && !G.queue.some((q) => q.person === e.id)) goHome(e);
      if (e.autoAt && G.t >= e.autoAt) {
        e.autoAt = null; e.desk.screen = 'locked';
        fx('autolock', e.desk.x + 0.5, e.desk.y + 0.5); glow(e.o.ref);
        floatText('Auto-locked', e.desk.x + 0.5, e.desk.y - 0.2, '#FFD9A8', 's');
        G.tally.auto++;
      }
      if (e.mode === 'walk') stepWalk(e, dt);
    }
    if (G.t >= S.dayEnd || (G.t > S.dayStart + 60 && G.people.every((e) => e.state === 'gone'))) finish();
  }

  Sim.warpNow = function () {
    if (!G) return 0;
    if (G.mode === 'live' && G.live.length) return CFG.WARP_LIVE;
    if (G.t < G.slowUntil) return G.slowKind === 'incident' ? CFG.WARP_INCIDENT : CFG.WARP_SAVE;
    return CFG.WARP_FAST;
  };

  Sim.update = function (dtReal) {
    if (!G || G.over || G.paused || G.hold) return;
    G.rt += dtReal;
    const target = Sim.warpNow() * G.speed;
    // ease the clock so cuts feel like slow motion, not a jump
    G.warp += (target - G.warp) * Math.min(1, dtReal * (target < G.warp ? 9 : 3));
    let gm = Math.min(G.warp * dtReal, 4);
    while (gm > 0 && !G.over) { const s = Math.min(0.2, gm); tick(s); gm -= s; }
  };

  // Headless run of the visual day (used to check it matches evaluate())
  Sim.runDay = function (L, mode, tapPolicy) {
    Sim.startDay(L, mode);
    let guard = 0;
    while (!G.over && guard++ < 200000) {
      Sim.update(1 / 30);
      if (tapPolicy) for (const l of G.live.slice()) if (tapPolicy(l)) Sim.nudgePerson(l.e.id);
      G.events.length = 0;
    }
    return G;
  };

  Sim.nudgePerson = function (id) {
    const l = G.live.find((x) => x.e.id === id);
    if (!l) return null;
    const useChamp = G.nudges.champ > 0;
    if (!useChamp && G.nudges.normal <= 0) return { none: true };
    if (useChamp) G.nudges.champ--; else G.nudges.normal--;
    nudge(G.L, G.ctx, l.tr, useChamp);
    G.live.splice(G.live.indexOf(l), 1);
    G.tally.nudged++;
    const e = l.e;
    e.hitFlash = G.rt;
    fx('catch', e.x, e.y);
    turnBack(e, 'nudge');
    if (useChamp) floatText('Champion nudge', e.x, e.y - 1.3, '#FFB4C9', 'm');
    notify('nudged', { e, champ: useChamp });
    return { ok: true, champ: useChamp };
  };

  // What a tap at a world point would act on
  Sim.targetAt = function (wx, wy, radius) {
    if (!G || G.mode !== 'live') return null;
    let best = null, bd = radius;
    for (const l of G.live) {
      const e = l.e;
      const d = Math.min(dist(e.x, e.y - 0.15, wx, wy), dist(e.desk.x + 0.5, e.desk.y + 0.5, wx, wy));
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  };
  Sim.tap = function (wx, wy, radius) {
    if (!G || G.over || G.paused || G.hold) return null;
    const l = Sim.targetAt(wx, wy, radius);
    if (!l) return { kind: 'none' };
    const r = Sim.nudgePerson(l.e.id);
    if (r && r.none) { floatText('No nudges left', l.e.x, l.e.y - 1.2, '#FFFFFF', 'm'); return { kind: 'empty' }; }
    return { kind: 'nudge', champ: r && r.champ };
  };

  // Presenter: skip to the end of the day
  Sim.skip = function () {
    if (!G || G.over) return;
    let guard = 0;
    while (!G.over && guard++ < 20000) tick(0.5);
  };

  function finish() {
    if (G.over) return;
    G.over = true;
    // anyone still walking off with an open screen counts
    for (const e of G.people) if (e.o && e.o.kind === 'open' && !e.o.nudged && !e.o.counted) { e.o.counted = true; G.ctx.incidents.push(e.trip); }
    G.live = [];
    notify('end');
  }

  // Commit a finished day to the level
  Sim.commitDay = function (L, G) {
    L.day++;
    if (G.mode === 'live') { L.habits = new Set(G.ctx.habit); L.influenced = new Set(G.ctx.influenced); }
    if (G.mode === 'live') L.packs = 0;
    const rec = { day: L.day, mode: G.mode, incidents: G.ctx.incidents.map((t) => t.id), pins: G.pins.slice(), habits: G.ctx.habit.size, tally: Object.assign({}, G.tally) };
    L.history.push(rec);
    return rec;
  };

  // Day one summary: where and when it went wrong
  Sim.summary = function (L, incidents) {
    const its = incidents.map((id) => L.itin.find((t) => t.id === id));
    const byDest = {}, byPerson = {}, bands = { am: 0, lunch: 0, pm: 0 };
    for (const t of its) {
      const k = t.lunch ? 'lunch' : t.dest;
      byDest[k] = (byDest[k] || 0) + 1;
      byPerson[t.person] = (byPerson[t.person] || 0) + 1;
      if (t.t < 690) bands.am++; else if (t.t < 840) bands.lunch++; else bands.pm++;
    }
    const top = Object.entries(byPerson).sort((a, b) => b[1] - a[1]);
    const destName = { kitchen: 'on coffee runs', lunch: 'at lunchtime', printer: 'at the printer', meeting: 'rushing to meetings', lift: 'heading out' };
    const lines = Object.entries(byDest).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${n} ${destName[k]}`);
    return { n: its.length, byDest, byPerson, bands, top, lines, its };
  };

  // Hotspots for planning: desks and the doors people head for
  Sim.hotspots = function (L, incidents) {
    const its = incidents.map((id) => L.itin.find((t) => t.id === id));
    const desks = {}, dests = {};
    for (const t of its) {
      desks[t.person] = (desks[t.person] || 0) + 1;
      dests[t.dest] = (dests[t.dest] || 0) + 1;
    }
    return { desks, dests };
  };
})();
