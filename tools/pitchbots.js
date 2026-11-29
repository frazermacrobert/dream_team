/* Board pitch bots: node tools/pitchbots.js
   idle stands still, chaser shoots the lowest objection, crater goes for evidence first,
   balanced takes crates only while no objection is close. */
global.window = global.window || {};
const el = () => ({ classList: { add() {}, remove() {} }, dataset: {}, innerHTML: '' });
global.document = { getElementById: el };
require('../js/util.js'); require('../js/data.js');
const OH = window.OH;
OH.R = { dims: () => ({ w: 1920, h: 1080, dpr: 1 }), rr() {}, drawFigure() {} };
require('../js/pitch.js');
const P = OH.Pitch;

const aim = (S, x) => { S.tx = Math.max(0.06, Math.min(0.94, x + (Math.random() - 0.5) * 0.04)); };
const policies = {
  idle: () => {},
  chaser: (S) => { const o = S.objs.filter((q) => q.kind === 'obj').sort((a, b) => b.y - a.y)[0]; if (o) aim(S, o.x); },
  crater: (S) => { const c = S.objs.find((q) => q.kind === 'crate'); const o = S.objs.filter((q) => q.kind === 'obj').sort((a, b) => b.y - a.y)[0]; if (c) aim(S, c.x); else if (o) aim(S, o.x); },
  balanced: (S) => {
    const o = S.objs.filter((q) => q.kind === 'obj').sort((a, b) => b.y - a.y)[0];
    const c = S.objs.find((q) => q.kind === 'crate');
    if (o && o.y > 0.45) aim(S, o.x); else if (c) aim(S, c.x); else if (o) aim(S, o.x);
  },
};
for (const mode of ['board', 'emergency']) {
  for (const k in policies) {
    const res = [];
    for (let i = 0; i < 30; i++) {
      Math.random = OH.rng(i + 1);
      res.push(P.simulate(mode, policies[k]));
    }
    const avg = (f) => (res.reduce((a, r) => a + f(r), 0) / res.length).toFixed(1);
    console.log(mode.padEnd(10), k.padEnd(9), 'payout', avg((r) => r.payout), 'min', Math.min(...res.map((r) => r.payout)), 'max', Math.max(...res.map((r) => r.payout)), 'room', avg((r) => r.support), 'cleared', avg((r) => r.cleared), 'crates', avg((r) => r.crates), 'frac', avg((r) => r.frac));
  }
}
