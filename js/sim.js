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
      // morning: a fresh start, people are a little more careful
      add('kitchen', 570 + r() * 70, 8 + r() * 6, { fresh: true });
      if (A.printer) add('printer', 655 + r() * 25, 3, { fresh: true });
      // lunch: pizza arrives in the kitchen and almost everyone gets up at once
      if (r() < 0.84) add('kitchen', 742 + r() * 10, 25 + r() * 10, { lunch: true, pizza: true });
      else add('lift', 720 + r() * 30, 35 + r() * 10, { lunch: true });
      // afternoon: a 4pm deadline, so everyone rushes
      if (A.meeting) add('meeting', 868, 30, { rush: true, deadline: true });
      else if (A.coffee > 1) add('kitchen', 890 + r() * 50, 6 + r() * 5, { deadline: true });
      else add(r() < 0.5 ? 'printer' : 'kitchen', 880 + r() * 60, 4 + r() * 5, { deadline: true });
      trips.sort((a, b) => a.t - b.t);
      trips.forEach((tr, k) => {
        tr.id = e.id * 10 + k;
        tr.person = e.id;
        tr.round = Sim.roundOf(tr.t);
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
  Sim.roundOf = (t) => { const R = CFG.ROUNDS; for (let i = 0; i < R.length; i++) if (t < R[i].to) return i; return R.length - 1; };
  Sim.roundStart = (r) => (r === 0 ? 525 : CFG.ROUNDS[r - 1].to);

  // ---------------- The decision model ----------------
  // The same functions decide each moment in the live day and in the balance harness.
  // A plan item { k, slot, round } works from its round onward. A screen message works in its round only.
  function newCtx(L, plan) {
    return {
      plan, habit: new Set(), influenced: new Set(), habitLocks: {}, wallLocks: 0,
      outcomes: {}, incidents: [], coins: [0, 0, 0], open: [0, 0, 0], saves: [0, 0, 0], nudgesUsed: 0, harm: {}, harmByRound: {}, blockedHabit: new Set(),
      head: new Set(L.carried || []),
      nudge: { n: CFG.NUDGE_MAX, max: CFG.NUDGE_MAX, next: 0, packs: 0 },
    };
  }
  Sim.newCtx = newCtx;

  // what is in force for a given round
  function view(L, ctx, r) {
    const placed = ctx.plan.filter((p) => p.round <= r && p.k !== 'nudges').map((p) => Object.assign({ slotObj: Sim.slotById(L, p.slot) }, p));
    const posters = placed.filter((p) => p.k === 'poster').map((p) => ({ p, x: p.slotObj.x, y: p.slotObj.y }));
    // a scary poster crowds the wall like any other
    const scary = placed.filter((p) => p.k === 'scary').map((p) => ({ p, x: p.slotObj.x, y: p.slotObj.y }));
    for (const a of posters.concat(scary)) a.n = posters.concat(scary).filter((b) => dist(a.x, a.y, b.x, b.y) <= FX.clutterR).length;
    const msgs = placed.filter((p) => p.k === 'poster' || p.k === 'note' || (p.k === 'screen' && p.round === r)).length;
    const champ = placed.find((p) => p.k === 'champion');
    return { placed, posters, scary, fine: placed.find((p) => p.k === 'fine'), shame: placed.find((p) => p.k === 'shame'), fatigue: 1 / (1 + FX.fatigue * Math.max(0, msgs - 1)), champ: champ ? { x: champ.slotObj.x, y: champ.slotObj.y, ref: champ } : null };
  }
  Sim.view = view;
  function clutter(a) { return 1 / (1 + FX.clutter * (a.n - 1)); }

  function decide(L, ctx, tr) {
    const e = L.people[tr.person];
    const r = tr.round;
    const V = view(L, ctx, r);
    const chair = { x: e.desk.sx + 0.5, y: e.desk.sy + 0.5 };
    const parts = [];
    let p = e.A.p + (tr.lunch ? FX.lunch : 0) + (tr.rush ? FX.rush : 0) + (tr.fresh ? FX.fresh : 0) + (tr.deadline ? FX.deadline : 0);
    const baseP = p;
    const habit = ctx.habit.has(e.id);
    if (habit) p = Math.max(p, CFG.HABIT_P);
    for (const a of V.posters) if (dist(a.x, a.y, chair.x, chair.y) <= FX.posterDeskR) parts.push({ k: 'poster', ref: a.p, v: FX.posterDesk * clutter(a) * V.fatigue });
    let screenDone = false;
    for (const pl of V.placed) {
      if (pl.k === 'screen' && pl.round === r && !screenDone) { screenDone = true; parts.push({ k: 'screen', ref: pl, v: FX.screen * V.fatigue }); }
      if (pl.k === 'note' && pl.slotObj.desk === e.desk.i) parts.push({ k: 'note', ref: pl, v: FX.note * V.fatigue });
      if (pl.k === 'huddle') {
        const st = Sim.roundStart(pl.round);
        const f = clamp((st + FX.huddleFade - tr.t) / FX.huddleFade, 0, 1);
        if (f > 0) parts.push({ k: 'huddle', ref: pl, v: FX.huddle * f });
      }
      if (pl.k === 'wall' && ctx.wallLocks) parts.push({ k: 'wall', ref: pl, v: Math.min(FX.wallMax, FX.wallStep * ctx.wallLocks) * (V.shame ? FX.shameDrain : 1) });
    }
    if (V.champ && ctx.influenced.has(e.id)) parts.push({ k: 'champion', ref: V.champ.ref, v: FX.champion * (V.shame ? FX.shameDrain : 1) });
    // each personality responds differently to each family
    for (const q of parts) { const D = OH.INTERVENTIONS[q.k]; if (D) q.v *= e.A.sus[D.fam] || 1; }
    // red herrings: plausible, popular, and quietly harmful for some people
    for (const a of V.scary) if (dist(a.x, a.y, chair.x, chair.y) <= FX.posterDeskR) parts.push({ k: 'scary', ref: a.p, v: (FX.scaryRider * (e.A.sus.rider || 1) - FX.scaryFear * (e.A.fear || 0)) * clutter(a) });
    if (V.fine) parts.push({ k: 'fine', ref: V.fine, v: V.fine.round === r ? FX.fineFirst * (e.A.sus.path || 1) : FX.fineAfter * (e.A.sus.elephant || 1) });
    if (V.shame) parts.push({ k: 'shame', ref: V.shame, v: FX.shameBase - FX.shameElephant * (e.A.sus.elephant || 1) });
    const tr0 = V.placed.find((q) => q.k === 'training');
    if (tr0) parts.push({ k: 'training', ref: tr0, v: FX.training * (e.A.sus.rider || 1) - (e.ak === 'stretched' ? FX.trainingLoad : 0) });
    const neg = parts.filter((q) => q.v < 0);
    const negSum = neg.reduce((a, b) => a + b.v, 0);
    const pUp = clamp(p + parts.reduce((a, b) => a + Math.max(0, b.v), 0), 0.02, 0.97);
    p = clamp(p + parts.reduce((a, b) => a + b.v, 0), 0.02, 0.97);
    let o;
    const good = parts.filter((q) => q.v > 0);
    if (tr.u < p) {
      const cause = habit ? { k: 'habit' } : tr.u < baseP || !good.length ? { k: 'self' } : good.sort((a, b) => b.v - a.v)[0];
      o = { kind: 'desk', cause: cause.k, ref: cause.ref, p };
    } else {
      let turn = null;
      for (const a of V.posters) {
        let best = -1, bd = FX.posterRouteR;
        tr.path.forEach((n, i) => { const d = dist(n.x + 0.5, n.y + 0.5, a.x, a.y); if (d <= bd && i < tr.path.length - 1) { bd = d; best = i; } });
        if (best >= 0 && (!turn || best < turn.i)) turn = { i: best, a, chance: FX.posterRoute * clutter(a) * V.fatigue * (e.A.sus.path || 1) };
      }
      const auto = V.placed.find((q) => q.k === 'autolock' && q.slotObj.pod === e.pod);
      if (turn && tr.u2 < turn.chance) o = { kind: 'route', cause: 'poster', ref: turn.a.p, at: turn.i, p };
      else if (auto) o = { kind: 'auto', cause: 'autolock', ref: auto, p };
      else o = { kind: 'open', p };
    }
    // a red herring did this: they would have locked up without it
    const fineStoleHabit = V.fine && ctx.blockedHabit.has(e.id) && tr.u < Math.max(pUp, CFG.HABIT_P);
    if (o.kind === 'open' && !habit && ((negSum < 0 && tr.u < pUp) || fineStoleHabit)) {
      const worst = neg.sort((a, b) => a.v - b.v)[0];
      o.harm = fineStoleHabit && !(negSum < 0 && tr.u < pUp) ? 'fine' : worst.k;
      o.harmRef = o.harm === 'fine' ? V.fine : worst.ref;
      ctx.harm[o.harm] = (ctx.harm[o.harm] || 0) + 1;
      ctx.harmByRound[r] = (ctx.harmByRound[r] || 0) + 1;
    }
    o.coins = 0;
    if (o.kind === 'desk' || o.kind === 'route') {
      if (o.cause !== 'self' && o.cause !== 'habit') { o.coins += CFG.COIN_SAVE; ctx.saves[r]++; }
      if (credit(L, ctx, e, r)) { o.habitNow = true; o.coins += CFG.COIN_HABIT; }
    }
    if (o.kind === 'auto') { o.coins += CFG.COIN_AUTO; ctx.saves[r]++; }
    ctx.coins[r] += o.coins;
    if (V.champ && !ctx.influenced.has(e.id) && dist(tr.spot.x + 0.5, tr.spot.y + 0.5, V.champ.x, V.champ.y) <= FX.championR) o.influence = true;
    ctx.outcomes[tr.id] = o;
    return o;
  }
  Sim.decide = decide;

  function credit(L, ctx, e, r) {
    ctx.wallLocks++;
    ctx.habitLocks[e.id] = (ctx.habitLocks[e.id] || (ctx.head.has(e.id) ? 1 : 0)) + 1;
    // nobody builds a habit while they are just dodging a fine
    if (ctx.plan.some((p) => p.k === 'fine' && p.round <= r)) {
      if (!ctx.habit.has(e.id) && ctx.habitLocks[e.id] >= CFG.HABIT_LOCKS) ctx.blockedHabit.add(e.id);
      return false;
    }
    if (!ctx.habit.has(e.id) && ctx.habitLocks[e.id] >= CFG.HABIT_LOCKS) { ctx.habit.add(e.id); return true; }
    return false;
  }
  function arriveInfluence(ctx, e, o) { if (o && o.influence) ctx.influenced.add(e.id); }

  // live nudges: one word in someone's ear per round, topped up at the start of each round
  function nudgeTick(ctx, t, r) {
    const N = ctx.nudge;
    const packs = ctx.plan.filter((p) => p.k === 'nudges' && p.round <= r).length;
    while (N.packs < packs) { N.packs++; N.max++; N.n++; }
    if (N.round !== r) { N.round = r; N.n = N.max; }
  }
  Sim.nudgeTick = nudgeTick;
  function nudge(L, ctx, tr) {
    const o = ctx.outcomes[tr.id];
    if (!o || o.kind !== 'open' || o.nudged || ctx.nudge.n <= 0) return false;
    ctx.nudge.n--;
    o.nudged = true;
    ctx.nudgesUsed++;
    o.coins = CFG.COIN_NUDGE;
    // with a champion on the floor, a nudge counts towards the habit
    if (ctx.plan.some((p) => p.k === 'champion' && p.round <= tr.round)) { o.champ = true; if (credit(L, ctx, L.people[tr.person], tr.round)) { o.habitNow = true; o.coins += CFG.COIN_HABIT; } }
    ctx.coins[tr.round] += o.coins;
    ctx.saves[tr.round]++;
    return true;
  }

  // ---------------- Headless evaluation ----------------
  // policy(o, tr, ctx) -> true to nudge. upTo: stop before this round (for bots that plan round by round)
  Sim.evaluate = function (L, plan, policy, upTo) {
    const ctx = newCtx(L, plan);
    for (const tr of L.itin) {
      if (upTo != null && tr.round >= upTo) break;
      nudgeTick(ctx, tr.t, tr.round);
      const o = decide(L, ctx, tr);
      if (o.kind === 'open' && policy && ctx.nudge.n > 0 && policy(o, tr, ctx)) nudge(L, ctx, tr);
      arriveInfluence(ctx, L.people[tr.person], o);
      if (o.kind === 'open' && !o.nudged) { ctx.incidents.push(tr); ctx.open[tr.round]++; }
    }
    return ctx;
  };

  // Who an intervention would reach, for the preview while you choose it
  Sim.affects = function (L, k, slotId) {
    const sl = Sim.slotById(L, slotId) || {};
    const all = L.people.map((p) => p.id);
    if (k === 'screen' || k === 'wall' || k === 'huddle' || k === 'nudges' || k === 'fine' || k === 'shame' || k === 'training') return { people: all };
    if (k === 'note') return { people: [L.map.desks[sl.desk].owner] };
    if (k === 'autolock') return { people: L.people.filter((p) => p.pod === sl.pod).map((p) => p.id) };
    if (k === 'champion') {
      const ids = new Set();
      for (const t of L.itin) if (dist(t.spot.x + 0.5, t.spot.y + 0.5, sl.x, sl.y) <= FX.championR) ids.add(t.person);
      return { people: [...ids], radius: FX.championR, x: sl.x, y: sl.y };
    }
    if (k === 'scary') {
      const ids = new Set();
      for (const p of L.people) if (dist(sl.x, sl.y, p.desk.sx + 0.5, p.desk.sy + 0.5) <= FX.posterDeskR) ids.add(p.id);
      return { people: [...ids], radius: FX.posterDeskR, x: sl.x, y: sl.y };
    }
    if (k === 'poster') {
      const ids = new Set();
      for (const p of L.people) if (dist(sl.x, sl.y, p.desk.sx + 0.5, p.desk.sy + 0.5) <= FX.posterDeskR) ids.add(p.id);
      for (const t of L.itin) if (t.path.some((n) => dist(n.x + 0.5, n.y + 0.5, sl.x, sl.y) <= FX.posterRouteR)) ids.add(t.person);
      return { people: [...ids], radius: FX.posterRouteR, x: sl.x, y: sl.y };
    }
    return { people: [] };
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

  // mode: 'observe' (day one, runs straight through) or 'live' (stops after each round)
  Sim.startDay = function (L, mode, opts) {
    opts = opts || {};
    const plan = mode === 'observe' ? [] : L.plan;
    const ctx = newCtx(mode === 'observe' ? Object.assign({}, L, { carried: [] }) : L, plan);
    G = {
      L, map: L.map, S: L.def, mode, ctx, plan, t: L.def.dayStart - 3, rt: 0, speed: 1, paused: false, hold: false, over: false,
      people: [], fx: [], floats: [], events: [], pins: [], live: [], queue: L.itin.slice(),
      slowUntil: -1, slowKind: null, warp: CFG.WARP_FAST, round: 0, stopAt: mode === 'live' ? CFG.ROUNDS[0].to : 1e9,
      cam: null, camT: null, tally: { open: 0, saved: 0, nudged: 0 }, presenter: !!opts.presenter,
      champ: null, wallStars: 0, glow: {}, hints: mode === 'live' ? 2 : 0,
    };
    Sim.refreshPlan();
    for (const d of L.map.desks) d.screen = 'off';
    for (const pp of L.people) {
      G.people.push({
        id: pp.id, P: pp, first: pp.first, look: pp.look, desk: pp.desk, x: 0, y: 0, path: [], mode: 'out', state: 'pre',
        present: false, fx: 1, fy: 1, walkPhase: pp.id, bubble: null, say: null, trip: null, o: null, hitFlash: -9, habit: false,
      });
    }
    return G;
  };

  // after building between rounds
  Sim.refreshPlan = function () {
    if (!G) return;
    const V = view(G.L, G.ctx, G.round);
    G.champ = V.champ ? Object.assign(G.champ || { say: null, walkPhase: 0, fx: 1 }, { x: V.champ.x, y: V.champ.y }) : null;
    G.huddle = G.mode === 'live' && G.round === 0 && G.plan.some((p) => p.k === 'huddle' && p.round === 0);
    nudgeTick(G.ctx, G.t, G.round);
  };

  function floatText(text, x, y, col, size) { G.floats.push({ text, x, y, col: col || '#FFFFFF', t0: G.rt, dur: size === 'xl' ? 1.6 : 1.2, size: size || 'm' }); }
  function fx(type, x, y, o) {
    // one badge at a time, so a rush stays readable
    if (type === 'badge' && G.fx.some((f) => f.type === 'badge' && G.rt - f.t0 < 0.5)) return;
    G.fx.push(Object.assign({ type, x, y, t0: G.rt }, o || {}));
  }
  function bubble(e, icon, dur) { e.bubble = { icon, t0: G.rt, dur: dur || 1.4 }; }
  function mood(e, m, dur) { e.mood = m; e.moodUntil = G.rt + (dur || 1.6); }
  function say(e, text) {
    // one speech bubble on screen at a time keeps the board readable
    if (G.people.some((p) => p !== e && p.say && G.rt - p.say.t0 < p.say.dur)) return;
    e.say = { text, t0: G.rt, dur: 1.6 };
  }
  const any = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length];
  function notify(kind, data) { G.events.push(Object.assign({ kind }, data || {})); }
  function slow(kind, gm) { G.slowUntil = Math.max(G.slowUntil, G.t + gm); G.slowKind = kind; }
  function glow(ref) { if (ref) G.glow[ref.slot] = G.rt; }
  function coin(n, x, y) {
    if (!n || G.mode !== 'live') return;
    G.L.budget += n;
    // coins that land together merge into one
    const near = G.fx.find((f) => f.type === 'coin' && G.rt - f.t0 < 0.25 && Math.hypot(f.x - x, f.y - y) < 2);
    if (near) near.n += n; else fx('coin', x, y, { n });
    notify('coin', { n });
  }

  function walkTo(e, path, then) { e.path = path.slice(); e.mode = 'walk'; e.then = then; }
  function pathFrom(e, tx, ty) { return OH.astar(G.map, Math.floor(e.x), Math.floor(e.y), tx, ty) || []; }
  const liftFor = (e) => G.map.lifts[e.id % G.map.lifts.length];

  function spawn(e) {
    const l = liftFor(e);
    e.x = l.x + 0.5; e.y = l.y + 0.5; e.present = true;
    if (G.huddle) {
      const seats = G.map.meetSeats.concat([{ x: 13, y: 2 }, { x: 13, y: 3 }]);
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
    nudgeTick(G.ctx, G.t, tr.round);
    const o = decide(G.L, G.ctx, tr);
    e.trip = tr; e.o = o;
    const d = e.desk;
    const ex = d.x + 0.5, ey = d.y + 0.5;
    const where = { kitchen: tr.lunch ? 'heads off for lunch' : 'pops out for a coffee', lift: 'heads out for lunch', printer: 'goes to the printer', meeting: 'rushes to a meeting' }[tr.dest];
    if (o.kind === 'desk') {
      d.screen = 'locked';
      fx('lock', ex, ey); notify('lock', { e }); mood(e, 'happy', 1.2);
      if (o.cause !== 'self' && o.cause !== 'habit') {
        glow(o.ref); fx('beam', ex, ey, { from: o.ref && Sim.slotById(G.L, o.ref.slot), fam: OH.INTERVENTIONS[o.cause].fam });
        if (G.mode === 'live') { slow('save', 3); G.tally.saved++; fx('badge', e.x, e.y, { k: o.cause }); }
      }
      say(e, any(OH.LINES.locked, tr.id));
      coin(o.coins, e.x, e.y - 0.6);
      checkHabit(e);
      walkTo(e, tr.path, () => arrive(e, tr));
    } else {
      d.screen = 'unlocked';
      fx('unlock', ex, ey);
      if (o.kind === 'open') notify('unlock', { e });
      if (o.kind === 'open') {
        G.live.push({ e, tr, t0: G.t, until: G.t + CFG.LIVE_WINDOW });
        if (G.mode === 'observe') {
          slow('incident', CFG.INCIDENT_SLOW);
          notify('caption', { text: `${fmtTime(tr.t)}. ${e.first} ${where}.`, e });
        } else {
          notify('open', { e, tr });
          if (G.hints > 0) { G.hints--; e.hint = true; }
        }
        // a red herring tipped them over: they say why, and the thing that did it glows red
        if (o.harm && G.mode === 'live') {
          say(e, any(OH.LINES.harm[o.harm], tr.id));
          mood(e, 'rush', 1.5);
          floatText(OH.INTERVENTIONS[o.harm].name + ' backfired', e.x, e.y - 1.2, '#FF6F8A', 'm');
          if (o.harmRef) G.glowBad = Object.assign(G.glowBad || {}, { [o.harmRef.slot]: G.rt });
          notify('harm', { e, k: o.harm });
        }
      }
      if (o.kind === 'auto') e.autoAt = G.t + 2;
      if (o.kind === 'route') e.turnAt = o.at;
      walkTo(e, tr.path, () => arrive(e, tr));
    }
  }

  function turnBack(e, why) {
    const tr = e.trip;
    walkTo(e, pathFrom(e, e.desk.sx, e.desk.sy), () => {
      e.desk.screen = 'locked';
      e.x = e.desk.sx + 0.5; e.y = e.desk.sy + 0.5;
      fx('lock', e.desk.x + 0.5, e.desk.y + 0.5); notify('lock', { e }); mood(e, 'happy', 1.4);
      say(e, any(OH.LINES.locked, tr.id + 1));
      checkHabit(e);
      walkTo(e, OH.astar(G.map, e.desk.sx, e.desk.sy, tr.spot.x, tr.spot.y) || [], () => arrive(e, tr));
    });
    bubble(e, why === 'nudge' ? 'phone' : 'alert', 1.2);
    mood(e, 'worried', 1.3);
  }

  function checkHabit(e) {
    if (!e.habit && G.ctx.habit.has(e.id) && G.mode === 'live') {
      e.habit = true;
      fx('habit', e.x, e.y);
      // stagger labels so two habits at once never print over each other
      const recent = G.floats.filter((f) => f.text === 'HABIT!' && G.rt - f.t0 < 0.9).length;
      floatText('HABIT!', e.x, e.y - 1.3 - recent * 0.55, '#3DF5B0', 'l');
      mood(e, 'happy', 2.2);
      notify('habit', { e });
    }
    if (G.plan.some((p) => p.k === 'wall' && p.round <= G.round)) G.wallStars++;
  }

  function arrive(e, tr) {
    const o = e.o;
    arriveInfluence(G.ctx, G.L.people[e.id], o);
    if (o && o.influence && G.champ) {
      bubble(e, 'chat', 1.4);
      G.champ.say = { text: any(OH.LINES.champ, tr.id), t0: G.rt, dur: 1.6 };
      fx('ripple', G.champ.x, G.champ.y, { r: FX.championR, col: '255,79,139' });
    }
    const liveIdx = G.live.findIndex((l) => l.e === e);
    if (liveIdx >= 0) G.live.splice(liveIdx, 1);
    if (o && o.kind === 'open' && !o.nudged && !o.counted) {
      o.counted = true;
      G.ctx.incidents.push(tr);
      G.ctx.open[tr.round]++;
      G.tally.open++;
      G.pins.push({ x: e.desk.x + 0.5, y: e.desk.y + 0.5, t: tr.t, dest: tr.dest, lunch: !!tr.lunch, person: e.id, round: tr.round, born: G.rt });
      fx('pin', e.desk.x + 0.5, e.desk.y + 0.5);
      notify('incident', { e, tr });
    }
    if (tr.dest === 'lift') { e.present = false; e.mode = 'out'; e.state = 'away'; }
    else { e.mode = 'do'; e.state = 'away'; e.fy = 1; }
    e.backAt = G.t + tr.stay;
  }

  function goHome(e) {
    e.state = 'home';
    e.desk.screen = 'off';
    const l = liftFor(e);
    walkTo(e, OH.astar(G.map, e.desk.sx, e.desk.sy, l.x, l.y) || [], () => { e.present = false; e.mode = 'out'; e.state = 'gone'; });
  }

  function stepWalk(e, dt) {
    let step = CFG.WALK * dt * (e.trip && (e.trip.rush || e.trip.deadline) ? 1.3 : 1);
    while (step > 0 && e.path.length) {
      const n = e.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
      if (d <= step) {
        e.x = tx; e.y = ty; step -= d; e.path.shift();
        if (e.turnAt != null && e.trip && e.trip.path.length - e.path.length - 1 >= e.turnAt) {
          e.turnAt = null; glow(e.o.ref); fx('beam', e.x, e.y, { from: Sim.slotById(G.L, e.o.ref.slot), fam: 'path' });
          if (G.mode === 'live') { slow('save', 3); G.tally.saved++; fx('badge', e.x, e.y, { k: 'poster' }); }
          coin(e.o.coins, e.x, e.y - 0.6);
          e.o.coins = 0;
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
    while (G.queue.length && G.queue[0].t <= G.t) {
      const tr = G.queue.shift();
      const e = G.people[tr.person];
      if (e.state === 'desk' && e.mode === 'do') leave(e, tr);
      else e.pendingTrip = tr;
    }
    nudgeTick(G.ctx, G.t, G.round);
    if (!G.pizzaSaid && G.t >= 742) { G.pizzaSaid = true; notify('pizza'); }
    if (!G.deadlineSaid && G.t >= 870) { G.deadlineSaid = true; notify('deadline'); }
    for (let i = G.live.length - 1; i >= 0; i--) {
      if (G.t < G.live[i].until) continue;
      const e = G.live[i].e;
      if (G.mode === 'live') floatText('Too late', e.x, e.y - 1.1, '#FFC48A', 's');
      e.hint = false;
      G.live.splice(i, 1);
    }
    for (const e of G.people) {
      if (e.state === 'pre' && G.t >= e.P.arrive) { e.state = 'arriving'; spawn(e); }
      if (e.state === 'huddle' && G.t >= 548) { e.state = 'arriving'; walkTo(e, pathFrom(e, e.desk.sx, e.desk.sy), () => sitDown(e)); }
      if (e.state === 'away' && G.t >= e.backAt) {
        e.state = 'returning';
        if (!e.present) { const l = liftFor(e); e.x = l.x + 0.5; e.y = l.y + 0.5; e.present = true; }
        walkTo(e, pathFrom(e, e.desk.sx, e.desk.sy), () => sitDown(e));
      }
      if (e.state === 'desk' && e.mode === 'do' && G.t >= e.P.home && !e.pendingTrip && !G.queue.some((q) => q.person === e.id)) goHome(e);
      if (e.autoAt && G.t >= e.autoAt) {
        e.autoAt = null; e.desk.screen = 'locked';
        fx('autolock', e.desk.x + 0.5, e.desk.y + 0.5); glow(e.o.ref); notify('lock', { e });
        coin(e.o.coins, e.desk.x + 0.5, e.desk.y);
      }
      if (e.mode === 'walk') stepWalk(e, dt);
    }
    if (G.t >= S.dayEnd || (G.t > S.dayStart + 60 && G.people.every((e) => e.state === 'gone'))) { finish(); return; }
    if (G.t >= G.stopAt && !G.live.length) endRound();
  }

  function endRound() {
    const r = G.round;
    G.hold = true;
    G.stopAt = 1e9;
    notify('roundEnd', { round: r, open: G.ctx.open[r], coins: G.ctx.coins[r], saves: G.ctx.saves[r] });
  }
  Sim.nextRound = function () {
    if (!G || G.over) return;
    G.round++;
    G.stopAt = G.round < CFG.ROUNDS.length - 1 ? CFG.ROUNDS[G.round].to : 1e9;
    Sim.refreshPlan();
    G.hold = false;
  };

  Sim.warpNow = function () {
    if (!G) return 0;
    if (G.mode === 'live' && G.live.length) return CFG.WARP_LIVE;
    if (G.t < G.slowUntil) return G.slowKind === 'incident' ? CFG.WARP_INCIDENT : CFG.WARP_SAVE;
    return G.mode === 'observe' ? CFG.WARP_DAY1 : CFG.WARP_FAST;
  };

  Sim.update = function (dtReal) {
    if (!G || G.over || G.paused || G.hold) return;
    G.rt += dtReal;
    const target = Sim.warpNow() * G.speed;
    G.warp += (target - G.warp) * Math.min(1, dtReal * (target < G.warp ? 9 : 3));
    let gm = Math.min(G.warp * dtReal, 4);
    while (gm > 0 && !G.over && !G.hold) { const s = Math.min(0.2, gm); tick(s); gm -= s; }
  };

  // Headless run of the visual day (used to check it matches evaluate())
  Sim.runDay = function (L, mode, tapPolicy, onRound) {
    Sim.startDay(L, mode);
    let guard = 0;
    while (!G.over && guard++ < 200000) {
      Sim.update(1 / 30);
      if (tapPolicy) for (const l of G.live.slice()) if (tapPolicy(l)) Sim.nudgePerson(l.e.id);
      for (const ev of G.events) if (ev.kind === 'roundEnd') { if (onRound) onRound(G.round); Sim.nextRound(); }
      G.events.length = 0;
    }
    return G;
  };

  Sim.nudgePerson = function (id) {
    const l = G.live.find((x) => x.e.id === id);
    if (!l) return null;
    if (G.ctx.nudge.n <= 0) return { none: true };
    nudge(G.L, G.ctx, l.tr);
    G.live.splice(G.live.indexOf(l), 1);
    G.tally.nudged++;
    const e = l.e;
    e.hitFlash = G.rt; e.hint = false;
    fx('catch', e.x, e.y);
    fx('badge', e.x, e.y, { k: 'nudges' });
    coin(l.tr && G.ctx.outcomes[l.tr.id].coins, e.x, e.y - 0.6);
    if (G.ctx.outcomes[l.tr.id].habitNow) checkHabit(e);
    turnBack(e, 'nudge');
    notify('nudged', { e });
    return { ok: true };
  };

  Sim.targetAt = function (wx, wy, radius) {
    if (!G || G.mode !== 'live') return null;
    let best = null, bd = radius;
    for (const l of G.live) {
      const e = l.e;
      const d = Math.min(dist(e.x, e.y - 0.3, wx, wy), dist(e.desk.x + 0.5, e.desk.y + 0.5, wx, wy));
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  };
  Sim.tap = function (wx, wy, radius) {
    if (!G || G.over || G.paused || G.hold) return null;
    const l = Sim.targetAt(wx, wy, radius);
    if (!l) return { kind: 'none' };
    const r = Sim.nudgePerson(l.e.id);
    if (r && r.none) { floatText('Recharging', l.e.x, l.e.y - 1.1, '#FFFFFF', 's'); return { kind: 'empty' }; }
    return { kind: 'nudge' };
  };

  // Presenter: skip to the next stop (end of round, or end of day)
  Sim.skip = function () {
    if (!G || G.over || G.hold) return;
    let guard = 0;
    while (!G.over && !G.hold && guard++ < 20000) { tick(0.5); if (Sim.onSkipTick) Sim.onSkipTick(G); }
  };

  function finish() {
    if (G.over) return;
    G.over = true;
    for (const e of G.people) if (e.o && e.o.kind === 'open' && !e.o.nudged && !e.o.counted) { e.o.counted = true; G.ctx.incidents.push(e.trip); G.ctx.open[e.trip.round]++; }
    G.live = [];
    notify('end');
  }

  Sim.commitDay = function (L, G) {
    L.day++;
    const rec = { day: L.day, mode: G.mode, incidents: G.ctx.incidents.map((t) => t.id), open: G.ctx.open.slice(), pins: G.pins.slice(), habits: G.ctx.habit.size, tally: Object.assign({}, G.tally) };
    L.history.push(rec);
    return rec;
  };

  // Day one summary: where and when it went wrong
  Sim.summary = function (L, incidents) {
    const its = incidents.map((id) => L.itin.find((t) => t.id === id));
    const byDest = {}, byPerson = {}, rounds = [0, 0, 0];
    for (const t of its) {
      const k = t.lunch ? 'lunch' : t.dest;
      byDest[k] = (byDest[k] || 0) + 1;
      byPerson[t.person] = (byPerson[t.person] || 0) + 1;
      rounds[t.round]++;
    }
    const top = Object.entries(byPerson).sort((a, b) => b[1] - a[1]);
    const destName = { kitchen: 'on coffee runs', lunch: 'at lunchtime', printer: 'at the printer', meeting: 'rushing to meetings', lift: 'heading out' };
    const lines = Object.entries(byDest).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${n} ${destName[k]}`);
    return { n: its.length, byDest, byPerson, rounds, top, lines, its };
  };

  // Hotspots: desks, and the places people were heading. Optionally for one round only.
  Sim.hotspots = function (L, incidents, round) {
    const its = incidents.map((id) => L.itin.find((t) => t.id === id)).filter((t) => round == null || t.round === round);
    const desks = {}, dests = {};
    for (const t of its) {
      desks[t.person] = (desks[t.person] || 0) + 1;
      dests[t.dest] = (dests[t.dest] || 0) + 1;
    }
    return { desks, dests, n: its.length };
  };
})();
