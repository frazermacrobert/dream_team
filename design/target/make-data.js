// Records day one of the presenter's day: where everyone walked, and where screens were left open.
global.window = {};
require('../../js/util.js'); require('../../js/data.js'); require('../../js/sim.js');
const OH = window.OH, S = OH.Sim;
const L = S.newLevel(OH.LEVELS[0]);
const G = S.startDay(L, 'observe');
const trails = L.people.map(() => []);
let last = -1;
while (!G.over) {
  S.update(1 / 30); G.events.length = 0;
  if (G.t - last >= 0.6) {
    last = G.t;
    G.people.forEach((e, i) => {
      if (!e.present) { if (trails[i].length && trails[i][trails[i].length - 1] !== null) trails[i].push(null); return; }
      const open = !!(e.o && e.o.kind === 'open' && !e.o.nudged && !e.o.counted && e.mode === 'walk');
      trails[i].push([+e.x.toFixed(2), +e.y.toFixed(2), open ? 1 : 0]);
    });
  }
}
const out = {
  rows: L.map.rows, desks: L.map.desks.map((d) => ({ x: d.x, y: d.y, sx: d.sx, sy: d.sy, side: d.side, owner: d.owner })),
  people: L.people.map((p) => ({ name: p.first, ak: p.ak, look: p.look, desk: p.desk.i })),
  trails, pins: G.pins.map((p) => ({ x: p.x, y: p.y, dest: p.dest, round: p.round })),
  open: G.ctx.incidents.length,
};
require('fs').writeFileSync(__dirname + '/data.js', 'window.TARGET = ' + JSON.stringify(out) + ';\n');
console.log('people', out.people.length, 'points', trails.reduce((a, t) => a + t.length, 0), 'pins', out.pins.length);
