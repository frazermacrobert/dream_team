// Pick days for the replay pool: a readable day one, sensible play earns two stars, no plan and spam fail
const B = require('./balance.js');
const OH = window.OH, S = OH.Sim;
const out = [];
for (let seed = 4000; seed < 4800; seed++) {
  const def = Object.assign({}, OH.LEVELS[0], { seed });
  const L = S.newLevel(def);
  const d1 = S.evaluate(L, [], null);
  const n = d1.incidents.length;
  if (n < 9 || n > 12 || !(d1.open[0] <= d1.open[1] && d1.open[1] <= d1.open[2] && d1.open[0] < d1.open[2]) || d1.open[0] < 2) continue;
  const sens = B.playDay(S.newLevel(def), B.choosers.sensible, true);
  const spam = B.playDay(S.newLevel(def), B.choosers.spam, true);
  const none = B.playDay(S.newLevel(def), B.choosers.none, true);
  if (sens.stars < 2 || spam.pass || none.pass) continue;
  const G = S.runDay(S.newLevel(def), 'observe');
  const L2 = S.newLevel(def); L2.plan = sens.plan.map((p) => Object.assign({}, p));
  const G2 = S.runDay(L2, 'live');
  out.push({ seed, sens: sens.stars, n, open: d1.open.join('/'), day1s: +G.rt.toFixed(1), day2s: +G2.rt.toFixed(1), lines: S.summary(L, d1.incidents.map((t) => t.id)).lines.join(', ') });
}
out.sort((a, b) => a.day1s - b.day1s);
console.log(out.slice(0, 12));
