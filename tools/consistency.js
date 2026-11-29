// The visual day and the fast evaluator must agree for any plan (without nudges)
const B = require('./balance.js');
const OH = window.OH, S = OH.Sim;
let bad = 0, n = 0;
for (let seed = 4100; seed < 4160; seed++) {
  const def = Object.assign({}, OH.LEVELS[0], { seed });
  const r = OH.rng(seed);
  for (let k = 0; k < 4; k++) {
    const L = S.newLevel(def);
    const plan = (k === 0 ? [] : k === 1 ? B.sensiblePlan(L, 100) : B.randomPlan(L, r, 100)).filter((p) => p.k !== 'nudges');
    const ev = S.evaluate(L, plan, 2, null).incidents.length;
    L.plan = plan.map((p) => Object.assign({ day: 2 }, p));
    const G = S.runDay(L, 'live');
    n++;
    if (G.ctx.incidents.length !== ev) { bad++; if (bad < 5) console.log('mismatch seed', seed, 'plan', k, 'eval', ev, 'visual', G.ctx.incidents.length); }
  }
}
console.log(`${n - bad}/${n} days match`);
