// The drawn day and the fast evaluator must agree for any plan (without nudges)
const B = require('./balance.js');
const OH = window.OH, S = OH.Sim;
let bad = 0, n = 0;
for (let seed = 4100; seed < 4160; seed++) {
  const def = Object.assign({}, OH.LEVELS[0], { seed });
  const r = OH.rng(seed);
  for (let k = 0; k < 4; k++) {
    const L = S.newLevel(def);
    const sc = B.playDay(L, k === 0 ? B.choosers.none : k === 1 ? B.choosers.sensible : B.choosers.random(r), false);
    const ev = S.evaluate(L, sc.plan, null);
    L.plan = sc.plan.map((p) => Object.assign({}, p));
    const G = S.runDay(L, 'live');
    n++;
    const coinsV = L.budget - L.def.budget;
    const coinsE = ev.coins.reduce((a, b) => a + b, 0);
    if (G.ctx.incidents.length !== ev.incidents.length || coinsV !== coinsE) { bad++; if (bad < 5) console.log('mismatch seed', seed, 'plan', k, 'eval', ev.incidents.length, coinsE, 'visual', G.ctx.incidents.length, coinsV); }
  }
}
console.log(`${n - bad}/${n} days match`);
