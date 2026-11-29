// How much each spot is worth: average points an intervention adds on its own, over many days
const B = require('./balance.js');
const OH = window.OH, S = OH.Sim, I = OH.INTERVENTIONS;
const res = {};
for (let i = 0; i < 40; i++) {
  const def = Object.assign({}, OH.LEVELS[0], { seed: 1000 + i * 37 });
  const L = S.newLevel(def);
  const d1 = S.evaluate(L, [], null).incidents.length;
  const base = S.score(L, S.evaluate(L, [], null), d1).pts;
  for (const sl of L.slots) for (const k of def.interventions) {
    if (I[k].slot !== sl.type) continue;
    const sc = S.score(L, S.evaluate(L, [{ k, slot: sl.id, round: 0 }], null), d1).pts;
    const key = (sl.type === 'desk' ? 'desk (any)' : sl.id) + ' ' + k;
    (res[key] = res[key] || []).push(sc - base);
  }
}
const rows = Object.entries(res).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => b[1] - a[1]);
for (const [k, v] of rows) console.log(k.padEnd(28), v.toFixed(0).padStart(5), (v / I[k.split(' ').pop()].cost).toFixed(1).padStart(5), 'per coin');
