// How long each day takes in real seconds, for a few plans
const B = require('./balance.js');
const OH = window.OH, S = OH.Sim;
const def = OH.LEVELS[0];
for (const [name, planF, tap] of [['none', () => [], false], ['sensible', (L) => B.sensiblePlan(L, 100), true], ['sensible-notap', (L) => B.sensiblePlan(L, 100), false]]) {
  const L = S.newLevel(def);
  const G1 = S.runDay(L, 'observe'); S.commitDay(L, G1);
  L.plan = planF(L).map((p) => Object.assign({ day: 2 }, p));
  let firstSeen = {};
  const G2 = S.runDay(L, 'live', (l) => { if (!tap) return false; firstSeen[l.e.id] = (firstSeen[l.e.id] || 0) + 1; return firstSeen[l.e.id] > 30; });
  console.log(name.padEnd(16), 'day1', G1.rt.toFixed(1) + 's', 'day2', G2.rt.toFixed(1) + 's', 'incidents', G2.ctx.incidents.length, 'saves', G2.tally.saved, 'habits', G2.ctx.habit.size);
}
