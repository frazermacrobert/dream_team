/* OFFICE HOURS: small shared helpers */
(function () {
  const OH = (window.OH = window.OH || {});

  OH.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  OH.lerp = (a, b, t) => a + (b - a) * t;
  OH.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  OH.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  OH.easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  // Seeded RNG (mulberry32) so each floor's people are the same every visit
  OH.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  OH.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  OH.shuffle = (r, arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  OH.rand = (a, b) => a + Math.random() * (b - a);
  OH.chance = (p) => Math.random() < p;
  OH.any = (arr) => arr[Math.floor(Math.random() * arr.length)];

  OH.fmtTime = (m) => {
    m = Math.max(0, Math.floor(m));
    const h = Math.floor(m / 60), mm = m % 60;
    return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  };

  // A* on a tile grid, 8 directions, no corner cutting
  OH.astar = function (map, sx, sy, tx, ty) {
    const W = map.w, H = map.h, walk = map.walk;
    sx |= 0; sy |= 0; tx |= 0; ty |= 0;
    if (sx === tx && sy === ty) return [];
    if (!walk[ty * W + tx]) return null;
    const N = W * H;
    const g = new Float32Array(N).fill(1e9);
    const f = new Float32Array(N).fill(1e9);
    const from = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const open = [];
    const h = (x, y) => {
      const dx = Math.abs(x - tx), dy = Math.abs(y - ty);
      return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
    };
    const s = sy * W + sx;
    g[s] = 0; f[s] = h(sx, sy); open.push(s);
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const cur = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % W, cy = (cur / W) | 0;
      if (cx === tx && cy === ty) {
        const out = [];
        let c = cur;
        while (c !== s) { out.push({ x: c % W, y: (c / W) | 0 }); c = from[c]; }
        return out.reverse();
      }
      for (const [dx, dy, cost] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (!walk[ni] || closed[ni]) continue;
        if (dx && dy && (!walk[cy * W + nx] || !walk[ny * W + cx])) continue;
        const ng = g[cur] + cost;
        if (ng < g[ni]) {
          g[ni] = ng; f[ni] = ng + h(nx, ny); from[ni] = cur; open.push(ni);
        }
      }
    }
    return null;
  };

  OH.store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
})();
