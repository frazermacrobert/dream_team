/* Balance harness: node tools/balance.js [seeds]
   Bots plan before each round with the budget they have (start budget plus coins earned),
   then the day is scored. Reports score, stars and pass rate per play style. */
global.window = global.window || {};
require('../js/util.js'); require('../js/data.js'); require('../js/sim.js');
const OH = window.OH, S = OH.Sim, I = OH.INTERVENTIONS, CFG = OH.CFG;
const BASE = OH.LEVELS[0];

function slotsFor(L, k) { const t = I[k].slot; return t ? L.slots.filter((s) => s.type === t) : [null]; }
function options(L, allowed) {
  const out = [];
  for (const k of allowed || BASE.interventions) for (const s of slotsFor(L, k)) out.push({ k, slot: s && s.id });
  return out;
}
const valid = (plan, p) => (p.slot == null ? plan.filter((q) => q.k === 'nudges').length < 2 : !plan.some((q) => q.slot === p.slot)) && !(p.k === 'champion' && plan.some((q) => q.k === 'champion'));

// chooser(L, plan, budget, r, day1) -> items to add this round
function playDay(L, chooser, tap) {
  const day1 = S.evaluate(L, [], null);
  const plan = [];
  let spent = 0;
  for (let r = 0; r < 3; r++) {
    const sofar = r ? S.evaluate(L, plan, tap ? () => true : null, r) : null;
    const earned = sofar ? sofar.coins.reduce((a, b) => a + b, 0) : 0;
    let budget = L.def.budget + earned - spent;
    const av = [].concat(...CFG.UNLOCK.slice(0, r + 1));
    for (const p of chooser(L, plan, budget, r, day1) || []) {
      if (!p || !av.includes(p.k) || I[p.k].cost > budget || !valid(plan, p)) continue;
      plan.push(Object.assign({ round: r }, p)); budget -= I[p.k].cost; spent += I[p.k].cost;
    }
  }
  const ctx = S.evaluate(L, plan, tap ? () => true : null);
  const sc = S.score(L, ctx, day1.incidents.length);
  sc.left = L.def.budget + ctx.coins.reduce((a, b) => a + b, 0) - spent;
  sc.plan = plan;
  sc.coins = ctx.coins.reduce((a, b) => a + b, 0);
  return sc;
}

const choosers = {
  none: () => [],
  spam: (L, plan, budget) => options(L).filter((p) => p.k === 'poster' || p.k === 'note' || p.k === 'screen').sort((a, b) => I[a.k].cost - I[b.k].cost),
  random: (r) => (L, plan, budget) => { const o = options(L); const out = []; for (let i = 0; i < 6; i++) out.push(o[Math.floor(r() * o.length)]); return out; },
  sensible: (L, plan, budget, r, d1) => {
    // read day one's pins for the coming round and use the tools that have just arrived
    const ids = d1.incidents.map((t) => t.id);
    const hot = S.hotspots(L, ids, r);
    const dests = Object.entries(hot.dests).sort((a, b) => b[1] - a[1]);
    const desks = Object.entries(hot.desks).sort((a, b) => b[1] - a[1]);
    const posterFor = { kitchen: 'w-door', lift: 'w-gap', printer: 'w-kitchen', meeting: 'w-gap' };
    const out = [];
    if (r === 1) out.push({ k: 'champion', slot: 'soc-coffee' }, { k: 'screen', slot: 's-desk' });
    if (r === 2) out.push({ k: 'huddle', slot: 'meet' });
    if (dests[0]) out.push({ k: 'poster', slot: posterFor[dests[0][0]] });
    for (const [pid] of desks.slice(0, 1)) out.push({ k: 'note', slot: 'desk-' + L.people[+pid].desk.i });
    return out;
  },
  family: (fam, rr) => (L, plan, budget) => { const o = options(L, BASE.interventions.filter((k) => I[k].fam === fam || k === 'nudges')); const out = []; for (let i = 0; i < 6; i++) out.push(o[Math.floor(rr() * o.length)]); return out; },
  // the ideas that sound tough and get approved in real organisations
  rookie: (L, plan, budget, r) => (r === 0 ? [{ k: 'fine', slot: 's-desk' }, { k: 'scary', slot: 'w-door' }, { k: 'scary', slot: 'w-pod' }] : r === 1 ? [{ k: 'shame', slot: 'soc-coffee' }] : [{ k: 'training', slot: 'meet' }]),
  // a half-good plan with one red herring in each round
  mixed: (L, plan, budget, r) => (r === 0 ? [{ k: 'poster', slot: 'w-door' }, { k: 'fine', slot: 's-desk' }] : r === 1 ? [{ k: 'champion', slot: 'soc-coffee' }, { k: 'shame', slot: 'soc-corr' }] : [{ k: 'training', slot: 'meet' }]),
  autolock: (L, plan, budget, r) => (r === 0 ? [{ k: 'autolock', slot: 'pod-A' }] : r === 1 ? [{ k: 'autolock', slot: 'pod-B' }] : []),
};

function best(L, gen, n, tap) {
  let b = null;
  for (let i = 0; i < n; i++) { const sc = playDay(L, gen(), tap); if (!b || sc.pts > b.pts) b = sc; }
  return b;
}

function stats(list) {
  const n = list.length;
  const avg = (f) => list.reduce((a, x) => a + f(x), 0) / n;
  const st = [0, 0, 0, 0]; list.forEach((x) => st[x.stars]++);
  return `pts ${avg((x) => x.pts).toFixed(0).padStart(5)}  frac ${avg((x) => x.frac).toFixed(2)}  pass ${(avg((x) => (x.pass ? 1 : 0)) * 100).toFixed(0).padStart(3)}%  stars0-3 ${st.join('/')}  open ${avg((x) => x.incidents).toFixed(1)}/${avg((x) => x.day1).toFixed(1)}  habits ${avg((x) => x.habits).toFixed(1)}  coins ${avg((x) => x.coins).toFixed(0)}  left ${avg((x) => x.left).toFixed(0)}`;
}

function main(seeds) {
  const rows = {};
  const add = (k, v) => (rows[k] = rows[k] || []).push(v);
  const d1s = [];
  for (let i = 0; i < seeds; i++) {
    const def = Object.assign({}, BASE, { seed: 1000 + i * 37 });
    const L = S.newLevel(def);
    d1s.push(S.evaluate(L, [], null).incidents.length);
    add('none', playDay(L, choosers.none, false));
    add('none+taps', playDay(L, choosers.none, true));
    add('spam', playDay(L, choosers.spam, true));
    const r = OH.rng(i + 5);
    for (let j = 0; j < 10; j++) add('random', playDay(L, choosers.random(r), true));
    add('sensible', playDay(L, choosers.sensible, true));
    add('sensible-notap', playDay(L, choosers.sensible, false));
    add('autolock', playDay(L, choosers.autolock, true));
    add('rookie', playDay(L, choosers.rookie, true));
    add('rookie-notap', playDay(L, choosers.rookie, false));
    add('mixed', playDay(L, choosers.mixed, true));
    if (i < 20) {
      add('best', best(L, () => choosers.random(r), 400, true));
      add('best-notap', best(L, () => choosers.random(r), 400, false));
      for (const f of ['rider', 'elephant', 'path']) add('best-' + f, best(L, () => choosers.family(f, r), 200, true));
    }
  }
  console.log(`Day one incidents: min ${Math.min(...d1s)} max ${Math.max(...d1s)} avg ${(d1s.reduce((a, b) => a + b, 0) / d1s.length).toFixed(1)}`);
  for (const k in rows) console.log(k.padEnd(15), stats(rows[k]));
}
if (require.main === module) main(+(process.argv[2] || 40));
module.exports = { playDay, choosers, options, best, stats };
