const B = require('./balance.js');
const OH = window.OH, S = OH.Sim;
const out = [];
for (let seed = 4000; seed < 4400; seed += 1) {
  const def = Object.assign({}, OH.LEVELS[0], { seed });
  const L = S.newLevel(def);
  const d1 = S.evaluate(L, [], 1, null);
  const n = d1.incidents.length;
  if (n < 9 || n > 11) continue;
  const per = {}; d1.incidents.forEach(t => per[t.person] = (per[t.person] || 0) + 1);
  const clean = L.people.filter(p => !per[p.id]).length;
  const sens = B.run(L, B.sensiblePlan(L, 100));
  const spam = B.run(L, B.spamPlan(L, 100));
  const none = B.run(L, []);
  if (sens.stars !== 2 || spam.pass || none.pass) continue;
  const sum = S.summary(L, d1.incidents.map(t => t.id));
  const G = S.runDay(L, 'observe');
  out.push({ seed, n, clean, secs: G.rt.toFixed(1), lines: sum.lines.join(', '), sens: sens.frac.toFixed(2), d1habits: d1.habit.size });
}
out.sort((a, b) => a.secs - b.secs);
console.log(out.slice(0, 15));
