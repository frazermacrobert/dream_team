/* Balance harness: node tools/balance.js [seeds]
   Runs no plan, spam, random, sensible, single-family and searched-best plans
   over many level seeds and reports score, stars and pass rate. */
global.window = global.window || {};
require('../js/util.js'); require('../js/data.js'); require('../js/sim.js');
const OH = window.OH, S = OH.Sim, I = OH.INTERVENTIONS;

const SEEDS = +(process.argv[2] || 60);
const BASE = OH.LEVELS[0];

function slotsFor(L, k) { const t = I[k].slot; return t ? L.slots.filter((s) => s.type === t) : [null]; }
function options(L, allowed) {
  const out = [];
  for (const k of allowed || BASE.interventions) {
    for (const s of slotsFor(L, k)) {
      if (I[k].variants) for (const v of I[k].variants) out.push({ k, slot: s && s.id, v: v.k });
      else out.push({ k, slot: s && s.id });
    }
  }
  return out;
}
const costOf = (plan) => plan.reduce((a, p) => a + I[p.k].cost, 0);
const valid = (plan, p) => !plan.some((q) => q.slot && q.slot === p.slot) && !(p.k === 'champion' && plan.some((q) => q.k === 'champion'));

const policies = {
  none: () => null,
  first: (o, tr, left) => (left.champ ? 'champ' : 'normal'),
};

function run(L, plan, policy) {
  const packs = plan.filter((p) => p.k === 'nudges').length * 2;
  const real = plan.filter((p) => p.k !== 'nudges');
  const d1 = S.evaluate(L, [], 1, null).incidents.length;
  const ctx = S.evaluate(L, real, 2, policies[policy || 'first'], packs);
  return S.score(L, ctx, d1);
}

function randomPlan(L, r, budget, allowed) {
  const opts = options(L, allowed);
  const plan = [];
  for (let tries = 0; tries < 60; tries++) {
    const p = opts[Math.floor(r() * opts.length)];
    if (costOf(plan) + I[p.k].cost > budget || !valid(plan, p)) continue;
    plan.push(p);
  }
  return plan;
}
function spamPlan(L, budget) {
  // cheapest things everywhere, the scattergun approach
  const opts = options(L).sort((a, b) => I[a.k].cost - I[b.k].cost);
  const plan = [];
  for (const p of opts) if (costOf(plan) + I[p.k].cost <= budget && valid(plan, p)) plan.push(p);
  return plan;
}
function sensiblePlan(L, budget) {
  // what a person does after reading the day one summary:
  // a poster on the busiest route, the champion where the incidents cluster,
  // notes for the worst offenders, then a huddle or a screen if money is left
  const d1 = S.evaluate(L, [], 1, null);
  const ids = d1.incidents.map((t) => t.id);
  const sum = S.summary(L, ids);
  const dests = Object.entries(S.hotspots(L, ids).dests).sort((a, b) => b[1] - a[1]);
  const posterFor = { kitchen: 'w-door', lift: 'w-lift', printer: 'w-lift', meeting: 'w-meet' };
  const plan = [];
  const add = (p) => { if (costOf(plan) + I[p.k].cost <= budget && valid(plan, p)) plan.push(p); };
  if (dests[0]) add({ k: 'poster', slot: posterFor[dests[0][0]] });
  if (dests[0] && dests[0][0] === 'kitchen') add({ k: 'champion', slot: 'soc-coffee' });
  else add({ k: 'champion', slot: 'soc-corr' });
  for (const [pid] of sum.top.slice(0, 2)) add({ k: 'note', slot: 'desk-' + L.people[+pid].desk.i });
  add({ k: 'huddle', slot: 'meet' });
  const band = Object.entries(sum.bands).sort((a, b) => b[1] - a[1])[0][0];
  add({ k: 'screen', slot: 's-corr', v: band });
  return plan;
}
function bestPlan(L, budget, allowed, iters) {
  const r = OH.rng(99);
  let best = [], bestS = run(L, []);
  for (let i = 0; i < (iters || 3000); i++) {
    const p = randomPlan(L, r, budget, allowed);
    const sc = run(L, p);
    if (sc.pts > bestS.pts) { best = p; bestS = sc; }
  }
  // hill climb: swap one item at a time
  const opts = options(L, allowed);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i <= best.length; i++) for (const o of opts) {
      const cand = best.slice(); if (i < best.length) cand.splice(i, 1);
      if (!valid(cand, o) || costOf(cand) + I[o.k].cost > budget) continue;
      cand.push(o);
      const sc = run(L, cand);
      if (sc.pts > bestS.pts) { best = cand; bestS = sc; improved = true; }
    }
  }
  return { plan: best, s: bestS };
}

function stats(list) {
  const n = list.length;
  const avg = (f) => list.reduce((a, x) => a + f(x), 0) / n;
  const st = [0, 0, 0, 0]; list.forEach((x) => st[x.stars]++);
  return `pts ${avg((x) => x.pts).toFixed(0).padStart(5)}  frac ${avg((x) => x.frac).toFixed(2)}  pass ${(avg((x) => (x.pass ? 1 : 0)) * 100).toFixed(0).padStart(3)}%  stars0-3 ${st.join('/')}  inc ${avg((x) => x.incidents).toFixed(1)}/${avg((x) => x.day1).toFixed(1)}  habits ${avg((x) => x.habits).toFixed(1)}`;
}

function main() {
const rows = { none: [], noneNudge: [], spam: [], random: [], sensible: [], best: [], rider: [], elephant: [], path: [], autolockOnly: [] };
const d1s = [];
const fam = (f) => BASE.interventions.filter((k) => I[k].fam === f);
for (let i = 0; i < SEEDS; i++) {
  const def = Object.assign({}, BASE, { seed: 1000 + i * 37 });
  const L = S.newLevel(def);
  const d1 = S.evaluate(L, [], 1, null).incidents.length;
  d1s.push(d1);
  rows.none.push(run(L, [], 'none'));
  rows.noneNudge.push(run(L, []));
  rows.spam.push(run(L, spamPlan(L, def.budget)));
  const r = OH.rng(i + 5);
  for (let j = 0; j < 20; j++) rows.random.push(run(L, randomPlan(L, r, def.budget)));
  rows.sensible.push(run(L, sensiblePlan(L, def.budget)));
  rows.autolockOnly.push(run(L, [{ k: 'autolock', slot: 'pod-A' }, { k: 'nudges', slot: null }, { k: 'nudges', slot: null }]));
  if (i < Math.min(SEEDS, 25)) {
    rows.best.push(bestPlan(L, def.budget, null, 600).s);
    for (const f of ['rider', 'elephant', 'path']) rows[f].push(bestPlan(L, def.budget, fam(f).concat(f === 'rider' ? [] : ['nudges']), 300).s);
  }
}
console.log(`Day one incidents: min ${Math.min(...d1s)} max ${Math.max(...d1s)} avg ${(d1s.reduce((a, b) => a + b, 0) / d1s.length).toFixed(1)}`);
for (const k in rows) if (rows[k].length) console.log(k.padEnd(13), stats(rows[k]));

if (process.argv[3] === 'show') {
  const L = S.newLevel(BASE);
  const b = bestPlan(L, BASE.budget, null, 2000);
  console.log('Shipped seed best:', JSON.stringify(b.plan), b.s);
  console.log('Shipped seed sensible:', JSON.stringify(sensiblePlan(L, BASE.budget)), run(L, sensiblePlan(L, BASE.budget)));
}
}
if (require.main === module) main();
module.exports = { run, bestPlan, sensiblePlan, spamPlan, randomPlan, options };
