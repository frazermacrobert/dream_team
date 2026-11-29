const B = require('./balance.js');
const OH = window.OH, S = OH.Sim;
for (let i = 0; i < 6; i++) {
  const def = Object.assign({}, OH.LEVELS[0], { seed: 1000 + i * 37 });
  const L = S.newLevel(def);
  const b = B.bestPlan(L, def.budget, null, 800);
  console.log(i, b.s.day1, b.s.incidents, b.s.habits, b.s.frac.toFixed(2), b.plan.map(p => p.k + '@' + p.slot + (p.v ? ':' + p.v : '')).join(', '));
}
