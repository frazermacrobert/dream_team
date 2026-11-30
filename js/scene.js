/* OFFICE HOURS: the three-quarter diorama renderer.
   The grid and the simulation are unchanged. Floors are drawn squashed (K) so the room tilts
   towards you, and things with height (walls, desks, people) rise up the screen. Rows are drawn
   back to front so nearer things cover further ones. */
(function () {
  const OH = window.OH;
  const { clamp, lerp, easeOut, easeOutBack } = OH;
  const S = (OH.Scene = {});
  const INK = '#120E2A';
  const K = 0.86;   // floor depth per tile, as a share of tile width
  const U = 0.9;    // one unit of height, as a share of tile width
  const WALL = 1.75, LOW = 0.32;

  let v = { ox: 0, oy: 0, s: 40 };
  S.view = () => v;
  S.K = K;
  // grid point (x, y, height) to screen
  const px = (x) => v.ox + x * v.s;
  const py = (y, h) => v.oy + y * v.s * K - (h || 0) * v.s * U;
  S.toWorld = (sx, sy) => ({ x: (sx - v.ox) / v.s, y: (sy - v.oy) / (v.s * K) });
  S.toScreen = (x, y, h) => ({ x: px(x), y: py(y, h) });

  S.size = (map) => ({ w: map.w - 1.1, h: (map.h - 0.6) * K + WALL * U + 0.55 });
  S.fit = function (map, area, focus) {
    const sz = S.size(map);
    const s = Math.max(10, Math.min(area.w / sz.w, area.h / sz.h));
    v = { s, ox: area.x + (area.w - map.w * s) / 2, oy: area.y + (area.h - sz.h * s) / 2 + WALL * U * s };
    if (focus && focus.k > 0) {
      // zoom towards a point, for the cold open
      const zs = s * 1.8, k = focus.k;
      const zx = area.x + area.w / 2 - focus.x * zs, zy = area.y + area.h * 0.62 - focus.y * zs * K;
      v = { s: lerp(s, zs, k), ox: lerp(v.ox, zx, k), oy: lerp(v.oy, zy, k) };
    }
    return v;
  };

  // ---------- primitives ----------
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }
  const shade = (h, a) => OH.R.shade(h, a);
  // a box standing on the floor: grid rect (x, y, w, d), height h. Top and front faces.
  function box(c, x, y, w, d, h, top, front, r) {
    const s = v.s;
    const X = px(x), W = w * s;
    const yTop = py(y, h), yFrontTop = py(y + d, h), yBase = py(y + d, 0);
    const rad = (r || 0.06) * s;
    // front
    c.fillStyle = front; rr(c, X, yFrontTop - rad, W, yBase - yFrontTop + rad, rad); c.fill();
    // top
    c.fillStyle = top; rr(c, X, yTop, W, yFrontTop - yTop, rad); c.fill();
    return { X, W, yTop, yFrontTop, yBase };
  }
  function shadowEllipse(c, x, y, rx, ry, a) {
    c.fillStyle = `rgba(26,20,66,${a || 0.18})`;
    c.beginPath(); c.ellipse(px(x), py(y), rx * v.s, ry * v.s * K, 0, 0, Math.PI * 2); c.fill();
  }

  // ---------- sky and backdrop ----------
  let skyCv = null, skyKey = '';
  function skyCached(c, W, H, t, dpr) {
    const key = W + '|' + H + '|' + dpr + '|' + Math.round(t / 4);
    if (skyKey !== key) {
      skyCv = skyCv || document.createElement('canvas');
      skyCv.width = Math.ceil(W * dpr); skyCv.height = Math.ceil(H * dpr);
      const k = skyCv.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0);
      sky(k, W, H, t, true);
      skyKey = key;
    }
    c.drawImage(skyCv, 0, 0, W, H);
    skyLive(c, W, H);
  }
  function skyLive(c, W, H) {
    const wt = performance.now() / 1000;
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 0.27 + wt * (0.006 + i * 0.002)) % 1.3 - 0.15) * W, cy = H * (0.08 + (i % 3) * 0.07);
      cloud(c, cx, cy, H * (0.05 + (i % 2) * 0.02));
    }
    const bt = (wt % 24) / 24;
    if (bt < 0.5) for (let i = 0; i < 3; i++) bird(c, W * (bt * 2.4 - 0.2) + i * 18, H * 0.16 + Math.sin(wt * 2 + i) * 6 + i * 8, wt + i);
  }
  function sky(c, W, H, t, still) {
    const R = OH.Scene.skyAt(t);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, R[0]); g.addColorStop(0.55, R[1]); g.addColorStop(1, R[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // sun
    const sunY = H * lerp(0.2, 0.62, clamp((t - 540) / 480, 0, 1));
    const sg = c.createRadialGradient(W * 0.78, sunY, 0, W * 0.78, sunY, H * 0.32);
    sg.addColorStop(0, 'rgba(255,236,170,0.95)'); sg.addColorStop(0.12, 'rgba(255,214,120,0.7)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = sg; c.fillRect(0, 0, W, H);
    // far skyline
    c.fillStyle = R[3];
    for (let i = 0; i < 26; i++) {
      const bw = W / 22, bx = (i * W) / 24 - bw * 0.3, bh = H * (0.16 + ((i * 53) % 11) / 45);
      c.fillRect(bx, H - bh, bw * 0.86, bh);
    }
    c.fillStyle = R[4];
    for (let i = 0; i < 14; i++) {
      const bw = W / 11, bx = (i * W) / 12.5 - bw * 0.2, bh = H * (0.08 + ((i * 37) % 7) / 38);
      c.fillRect(bx, H - bh, bw * 0.8, bh);
    }
    // palms
    for (const [fx, sc] of [[0.06, 1], [0.93, 0.85], [0.2, 0.7]]) palm(c, W * fx, H, H * 0.34 * sc, R[4]);
  }
  function cloud(c, x, y, r) {
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [dx, dy, k] of [[0, 0, 1], [r * 1.1, r * 0.2, 0.8], [-r * 1.1, r * 0.25, 0.75], [r * 0.4, -r * 0.45, 0.7]]) { c.beginPath(); c.arc(x + dx, y + dy, r * k, 0, Math.PI * 2); c.fill(); }
  }
  function bird(c, x, y, t) {
    const f = Math.sin(t * 9) * 4;
    c.strokeStyle = 'rgba(42,34,96,0.6)'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 6, y - f); c.quadraticCurveTo(x - 3, y - 3, x, y); c.quadraticCurveTo(x + 3, y - 3, x + 6, y - f); c.stroke();
  }
  function palm(c, x, base, h, col) {
    c.strokeStyle = col; c.lineCap = 'round';
    c.lineWidth = Math.max(3, h * 0.035);
    c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + h * 0.08, base - h * 0.55, x + h * 0.02, base - h); c.stroke();
    c.lineWidth = Math.max(3, h * 0.05);
    for (const [dx, dy] of [[-0.32, 0.12], [0.34, 0.1], [-0.2, -0.12], [0.24, -0.14], [0.02, -0.2]]) {
      c.beginPath(); c.moveTo(x + h * 0.02, base - h); c.quadraticCurveTo(x + h * dx * 0.5, base - h * (1.1 + dy * -0.5), x + h * dx, base - h * (1 - dy)); c.stroke();
    }
  }
  S.skyAt = function (t) {
    // cool morning, bright midday, pink sunset
    const stops = [
      [500, ['#9ED3FF', '#CFE8FF', '#FFE6D2', '#B9C8F0', '#8FA2D8']],
      [720, ['#6DBBFF', '#A9DCFF', '#E6F4FF', '#A7BCEB', '#7F93CF']],
      [900, ['#7A8BFF', '#FFB49A', '#FFD6A8', '#B07CC8', '#8A5BB0']],
      [1020, ['#3A1F78', '#C2408F', '#FF8A5C', '#7A2D8C', '#4A1E6B']],
    ];
    let a = stops[0], b = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) if (t >= stops[i][0] && t <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
    const k = b[0] === a[0] ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    return a[1].map((c1, i) => mix(c1, b[1][i], k));
  };
  function mix(h1, h2, k) {
    const n1 = parseInt(h1.slice(1), 16), n2 = parseInt(h2.slice(1), 16);
    const ch = (sh) => Math.round(lerp((n1 >> sh) & 255, (n2 >> sh) & 255, k));
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }

  // ---------- floors ----------
  const FLOOR = {
    kitchen: (c, x, y, X, Y, s, d) => { // warm planks
      c.fillStyle = '#F2C997'; c.fillRect(X, Y, s + 0.5, d + 0.5);
      c.fillStyle = '#E3B47E';
      for (let i = 1; i < 3; i++) c.fillRect(X, Y + (d * i) / 3, s, Math.max(1, s * 0.02));
      c.fillRect(X + ((x + y) % 2 ? s * 0.3 : s * 0.7), Y, Math.max(1, s * 0.02), d / 3);
      c.fillRect(X + ((x + y) % 2 ? s * 0.8 : s * 0.15), Y + d / 3, Math.max(1, s * 0.02), d / 3);
      c.fillRect(X + ((x + y) % 2 ? s * 0.45 : s * 0.9), Y + (2 * d) / 3, Math.max(1, s * 0.02), d / 3);
    },
    desks: (c, x, y, X, Y, s, d) => { // carpet tiles, a gentle two-tone
      c.fillStyle = (x + y) % 2 ? '#C9D3F2' : '#C1CBEE'; c.fillRect(X, Y, s + 0.5, d + 0.5);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(X + s * 0.1, Y + d * 0.15, s * 0.04, d * 0.04);
    },
    meeting: (c, x, y, X, Y, s, d) => { c.fillStyle = (x + y) % 2 ? '#6A4BB0' : '#6447A8'; c.fillRect(X, Y, s + 0.5, d + 0.5); },
    hub: (c, x, y, X, Y, s, d) => { // terrazzo corridor
      c.fillStyle = '#F4EEE6'; c.fillRect(X, Y, s + 0.5, d + 0.5);
      const r = OH.rng(x * 31 + y * 7);
      for (let i = 0; i < 6; i++) { c.fillStyle = ['#D9CBB6', '#C9B8E6', '#F7B7C8'][i % 3]; c.fillRect(X + r() * s, Y + r() * d, s * 0.05, s * 0.05); }
    },
  };

  // ---------- the cached room (floors, walls, fixed furniture) ----------
  let cache = null, cacheKey = '';
  function staticLayer(W, cw, ch, dpr) {
    const key = [cw, ch, dpr, v.s.toFixed(2), v.ox.toFixed(1), v.oy.toFixed(1), W.map.rows.join('')].join('|');
    if (cache && cacheKey === key) return cache;
    cache = cache || document.createElement('canvas');
    cache.width = Math.ceil(cw * dpr); cache.height = Math.ceil(ch * dpr);
    const c = cache.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cw, ch);
    const map = W.map, s = v.s, d = s * K;
    // slab and its shadow: the office floats like a slice of the tower
    const x0 = px(0.75), x1 = px(map.w - 0.75), yb = py(map.h - 1);
    c.fillStyle = 'rgba(18,14,42,0.3)';
    c.beginPath(); c.ellipse((x0 + x1) / 2, yb + s * 0.42, (x1 - x0) * 0.5, s * 0.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3B2D7A'; rr(c, x0, yb - s * 0.05, x1 - x0, s * 0.24, s * 0.06); c.fill();
    c.fillStyle = '#5A47A8'; c.fillRect(x0, yb - s * 0.05, x1 - x0, s * 0.05);
    // floors
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const chr = map.ch(x, y);
      if (chr === '#') continue;
      const z = map.zoneAt(x, y);
      (FLOOR[z] || FLOOR.hub)(c, x, y, px(x), py(y), s, d);
    }
    // rug under the pod
    const pod = map.desks;
    if (pod.length) {
      const dx1 = Math.min(...pod.map((q) => q.x)) - 0.8, dx2 = Math.max(...pod.map((q) => q.x)) + 1.8;
      const dy1 = Math.min(...pod.map((q) => Math.min(q.y, q.sy))) - 0.15, dy2 = Math.max(...pod.map((q) => Math.max(q.y, q.sy))) + 1.15;
      c.fillStyle = '#FFC9D7'; rr(c, px(dx1), py(dy1), (dx2 - dx1) * s, (dy2 - dy1) * d, s * 0.3); c.fill();
      c.strokeStyle = '#FFE0EA'; c.lineWidth = Math.max(1.5, s * 0.04); c.setLineDash([s * 0.12, s * 0.1]);
      rr(c, px(dx1 + 0.15), py(dy1 + 0.15), (dx2 - dx1 - 0.3) * s, (dy2 - dy1 - 0.3) * d, s * 0.24); c.stroke(); c.setLineDash([]);
    }
    // back wall with windows (row 0): tall, so it frames the room
    const wy = py(1);
    c.fillStyle = '#F6E9F2'; c.fillRect(px(0), py(1, WALL), map.w * s, WALL * U * s);
    c.fillStyle = '#E9D6E8'; c.fillRect(px(0), wy - s * 0.14, map.w * s, s * 0.14); // skirting
    c.fillStyle = '#FFFFFF'; c.fillRect(px(0), py(1, WALL), map.w * s, s * 0.06);
    // windows: a strip of glass showing the sky, broken by pillars
    for (let x = 1; x < map.w - 1; x++) {
      if (map.ch(x, 1) === 'K' || map.ch(x, 1) === 'C' || map.ch(x, 1) === 'w') continue; // kitchen wall has cupboards instead
      const X = px(x) + s * 0.08, Y = py(1, WALL - 0.22), Wd = s * 0.84, Hh = s * U * 1.0;
      c.fillStyle = 'rgba(150,200,255,0.55)'; rr(c, X, Y, Wd, Hh, s * 0.05); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(X + Wd * 0.12, Y + Hh * 0.08, Wd * 0.08, Hh * 0.8);
      c.fillStyle = '#FFFFFF'; c.fillRect(X - s * 0.02, Y + Hh, Wd + s * 0.04, s * 0.06);
    }
    // kitchen wall: shelves and cupboards
    for (let x = 1; x < map.w - 1; x++) {
      const chr = map.ch(x, 1);
      if (chr !== 'K' && chr !== 'C' && chr !== 'w') continue;
      const X = px(x), Y = py(1, WALL - 0.25);
      c.fillStyle = '#FFFFFF'; rr(c, X + s * 0.06, Y, s * 0.88, s * 0.5, s * 0.05); c.fill();
      c.fillStyle = '#E3D6EE'; c.fillRect(X + s * 0.49, Y + s * 0.05, s * 0.02, s * 0.4);
      c.fillStyle = '#C9B8E6'; circle(c, X + s * 0.42, Y + s * 0.3, s * 0.025); c.fill(); circle(c, X + s * 0.58, Y + s * 0.3, s * 0.025); c.fill();
      // a shelf with jars
      c.fillStyle = '#C98B52'; c.fillRect(X + s * 0.05, Y + s * 0.72, s * 0.9, s * 0.05);
      const r = OH.rng(x * 13);
      for (let i = 0; i < 3; i++) { c.fillStyle = ['#FF8A3D', '#33CC8C', '#2B59FF', '#FF4F8B'][Math.floor(r() * 4)]; rr(c, X + s * (0.15 + i * 0.26), Y + s * 0.56, s * 0.14, s * 0.16, s * 0.03); c.fill(); }
    }
    // wall clock and a framed print in the desk area
    // low cut-away side walls
    c.fillStyle = '#E9D6E8';
    c.fillRect(px(0.75), py(1, LOW), s * 0.25, py(map.h - 1) - py(1) + s * LOW * U);
    c.fillRect(px(map.w - 1), py(1, LOW), s * 0.25, py(map.h - 1) - py(1) + s * LOW * U);
    c.fillStyle = '#FFFFFF';
    c.fillRect(px(0.75), py(1, LOW), s * 0.25, s * 0.05); c.fillRect(px(map.w - 1), py(1, LOW), s * 0.25, s * 0.05);
    // the front lip
    c.fillStyle = '#E9D6E8'; c.fillRect(px(0), py(map.h - 1, LOW * 0.6), map.w * s, s * LOW * 0.6 * U + 2);
    c.fillStyle = '#FFFFFF'; c.fillRect(px(0), py(map.h - 1, LOW * 0.6), map.w * s, s * 0.05);
    return (cacheKey = key, cache);
  }
  function clock(c, x, y, r, t, alarm) {
    const hh = (t / 60) % 12, mm = t % 60;
    c.fillStyle = alarm ? '#FFE0E4' : '#FFFFFF'; circle(c, x, y, r); c.fill();
    c.strokeStyle = alarm ? '#E8434F' : INK; c.lineWidth = Math.max(1.5, r * 0.14); circle(c, x, y, r); c.stroke();
    c.lineCap = 'round';
    const ah = (hh / 12) * Math.PI * 2 - Math.PI / 2, am = (mm / 60) * Math.PI * 2 - Math.PI / 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ah) * r * 0.5, y + Math.sin(ah) * r * 0.5); c.stroke();
    c.lineWidth = Math.max(1, r * 0.09);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(am) * r * 0.75, y + Math.sin(am) * r * 0.75); c.stroke();
  }
  function clockOld(c, x, y, r) {
    c.fillStyle = '#FFFFFF'; circle(c, x, y, r); c.fill();
    c.strokeStyle = INK; c.lineWidth = Math.max(1.5, r * 0.14); circle(c, x, y, r); c.stroke();
    c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - r * 0.6); c.moveTo(x, y); c.lineTo(x + r * 0.45, y + r * 0.1); c.stroke();
  }

  // ---------- furniture, drawn in depth order ----------
  // every item is { y (sort key), draw(c) }
  function furniture(W, wt) {
    const map = W.map, out = [];
    const seen = new Set();
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const ch = map.ch(x, y), k = x + ',' + y;
      if (seen.has(k)) continue;
      if (ch === 'g') { out.push({ y: y + 0.5, draw: (c) => glass(c, x, y, map) }); continue; }
      if (ch === 'K' || ch === 'C' || ch === 'w') { out.push({ y: y + 0.98, draw: (c) => counter(c, x, y, ch, map, wt) }); continue; }
      if (ch === 'D') {
        // the whole pod as one block
        let x2 = x, y2 = y;
        while (map.ch(x2 + 1, y) === 'D') x2++;
        while (map.ch(x, y2 + 1) === 'D') y2++;
        for (let yy = y; yy <= y2; yy++) for (let xx = x; xx <= x2; xx++) seen.add(xx + ',' + yy);
        out.push({ y: y2 + 0.99, draw: (c) => deskBlock(W, c, x, y, x2, y2, wt) });
        continue;
      }
      if (ch === 'T' || ch === 'M') {
        table.pizza = W.t >= 742 && W.t < 800 && W.mode !== 'build' && W.mode !== 'intro';
        table.pizzaOpen = W.t >= 746;
        let x2 = x, y2 = y;
        while (map.ch(x2 + 1, y) === ch) x2++;
        while (map.ch(x, y2 + 1) === ch) y2++;
        for (let yy = y; yy <= y2; yy++) for (let xx = x; xx <= x2; xx++) seen.add(xx + ',' + yy);
        out.push({ y: y2 + 0.98, draw: (c) => table(c, x, y, x2, y2, ch) });
        continue;
      }
      if (ch === 's' || ch === 'c' || ch === 'm') out.push({ y: y + 0.45, draw: (c) => chair(c, x, y, ch, map) });
      if (ch === 'P') out.push({ y: y + 0.7, draw: (c) => plant(c, x + 0.5, y + 0.6, wt, x) });
      if (ch === 'H') out.push({ y: y + 0.9, draw: (c) => shelf(c, x, y) });
      if ((ch === 'S' || ch === 'O') && map.ch(x - 1, y) !== ch) { let x2 = x; while (map.ch(x2 + 1, y) === ch) x2++; for (let xx = x; xx <= x2; xx++) seen.add(xx + ',' + y); out.push({ y: y + 0.9, draw: (c) => sofa(c, x, x2, y) }); }
      if (ch === 'p') out.push({ y: y + 0.9, draw: (c) => { const busy = (W.people || []).some((e) => e.present && e.mode === 'do' && Math.hypot(e.x - (x + 0.5), e.y - (y + 0.5)) < 1.3); c.save(); if (busy) c.translate(Math.sin(wt * 50) * v.s * 0.015, 0); printer(c, x, y, wt, busy); c.restore(); } });
      if (ch === 'L') out.push({ y: y + 0.95, draw: (c) => lift(c, x, y, W) });
    }
    return out;
  }

  function glass(c, x, y, map) {
    // a framed pane of glass running front to back
    const s = v.s;
    const X = px(x + 0.4), w = s * 0.2, top = py(y, 1.3), base = py(y + 1, 0);
    const g = c.createLinearGradient(X, 0, X + w, 0);
    g.addColorStop(0, 'rgba(160,210,255,0.55)'); g.addColorStop(1, 'rgba(200,230,255,0.35)');
    c.fillStyle = g; c.fillRect(X, top, w, base - top);
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(X + w * 0.3, top + s * 0.1, w * 0.15, (base - top) * 0.45);
    c.fillStyle = '#FFFFFF'; c.fillRect(X - s * 0.02, top, w + s * 0.04, s * 0.06);
    c.fillStyle = '#B9C2E8'; c.fillRect(X - s * 0.02, base - s * 0.06, w + s * 0.04, s * 0.06);
  }
  function counter(c, x, y, ch, map, wt) {
    const s = v.s;
    if (x === 1 && ch === 'K') { // the fridge
      const b = box(c, x + 0.05, y + 0.05, 0.9, 0.85, 1.55, '#FFFFFF', '#E9E4F4', 0.08);
      c.fillStyle = '#D6CFE6'; c.fillRect(b.X + s * 0.1, b.yFrontTop + s * 0.42, b.W - s * 0.2, s * 0.03);
      c.fillStyle = '#B9C2E8'; c.fillRect(b.X + b.W - s * 0.18, b.yFrontTop + s * 0.15, s * 0.05, s * 0.2);
      c.fillStyle = '#FF4F8B'; rr(c, b.X + s * 0.2, b.yFrontTop + s * 0.6, s * 0.16, s * 0.16, s * 0.03); c.fill(); // a magnet
      c.fillStyle = '#FFE14D'; rr(c, b.X + s * 0.45, b.yFrontTop + s * 0.65, s * 0.18, s * 0.14, s * 0.02); c.fill(); // a note
      return;
    }
    if (ch === 'w') { // water cooler
      shadowEllipse(c, x + 0.5, y + 0.8, 0.28, 0.2);
      box(c, x + 0.25, y + 0.35, 0.5, 0.45, 0.75, '#FFFFFF', '#E6E1F2', 0.08);
      const t = py(y + 0.55, 1.15);
      c.fillStyle = 'rgba(110,198,255,0.85)'; rr(c, px(x + 0.3), t, s * 0.4, s * 0.38, s * 0.12); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(px(x + 0.36), t + s * 0.06, s * 0.05, s * 0.2);
      return;
    }
    const b = box(c, x, y + 0.05, 1, 0.85, 0.62, '#F4F0FA', '#FFFFFF', 0.03);
    c.fillStyle = '#E6E1F2'; c.fillRect(b.X + b.W / 2 - 1, b.yFrontTop + s * 0.08, 2, b.yBase - b.yFrontTop - s * 0.12);
    c.fillStyle = '#C9B8E6'; c.fillRect(b.X + b.W * 0.3, b.yFrontTop + s * 0.15, s * 0.12, s * 0.03); c.fillRect(b.X + b.W * 0.6, b.yFrontTop + s * 0.15, s * 0.12, s * 0.03);
    if (ch === 'C') { // coffee machine, with steam
      const bx = px(x + 0.25), by = py(y + 0.5, 0.62);
      c.fillStyle = '#2D2F45'; rr(c, bx, by - s * 0.55, s * 0.5, s * 0.55, s * 0.06); c.fill();
      c.fillStyle = '#FF4F5E'; circle(c, bx + s * 0.38, by - s * 0.44, s * 0.04); c.fill();
      c.fillStyle = '#FFFFFF'; rr(c, bx + s * 0.16, by - s * 0.2, s * 0.16, s * 0.16, s * 0.03); c.fill();
      for (let i = 0; i < 3; i++) {
        const ph = (wt * 0.6 + i / 3) % 1;
        c.fillStyle = `rgba(255,255,255,${0.55 * (1 - ph)})`;
        circle(c, bx + s * 0.24 + Math.sin(ph * 6 + i) * s * 0.05, by - s * 0.6 - ph * s * 0.5, s * (0.05 + ph * 0.06)); c.fill();
      }
    } else {
      // something on each counter
      const r = OH.rng(x * 7 + y);
      const k = Math.floor(r() * 3);
      const bx = px(x + 0.5), by = py(y + 0.45, 0.62);
      if (k === 0) { c.fillStyle = '#C98B52'; rr(c, bx - s * 0.22, by - s * 0.12, s * 0.44, s * 0.12, s * 0.05); c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = ['#FF8A3D', '#FFE14D', '#33CC8C'][i]; circle(c, bx - s * 0.12 + i * s * 0.12, by - s * 0.16, s * 0.07); c.fill(); } }
      if (k === 1) { c.fillStyle = '#3B3F6B'; rr(c, bx - s * 0.14, by - s * 0.3, s * 0.28, s * 0.3, s * 0.08); c.fill(); c.fillStyle = '#FF4F8B'; c.fillRect(bx - s * 0.14, by - s * 0.18, s * 0.28, s * 0.05); }
      if (k === 2) { for (let i = 0; i < 3; i++) { c.fillStyle = ['#FFFFFF', '#2B59FF', '#FF8A3D'][i]; rr(c, bx - s * 0.25 + i * s * 0.18, by - s * 0.2, s * 0.12, s * 0.18, s * 0.03); c.fill(); } }
    }
  }

  function table(c, x, y, x2, y2, ch) {
    const s = v.s;
    const kitchen = ch === 'T';
    shadowEllipse(c, (x + x2 + 1) / 2, y2 + 0.85, (x2 - x + 1) * 0.5, 0.35, 0.16);
    const b = box(c, x + 0.08, y + 0.1, x2 - x + 0.84, y2 - y + 0.75, 0.48, kitchen ? '#DDA36C' : '#8A5C3E', kitchen ? '#B8784A' : '#5A3A2A', 0.18);
    if (kitchen && table.pizza) {
      for (let i = 0; i < 3; i++) {
        const bx = b.X + b.W * 0.12 + (i % 2) * s * 0.06, by = py(y + 0.45 + i * 0.45, 0.48) - i * s * 0.02;
        c.fillStyle = '#C98B52'; rr(c, bx, by - s * 0.1, b.W * 0.76, s * 0.14, s * 0.02); c.fill();
        c.fillStyle = '#E3A04B'; rr(c, bx, by - s * 0.14, b.W * 0.76, s * 0.06, s * 0.02); c.fill();
        c.fillStyle = '#E8434F'; c.font = `900 ${s * 0.09}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('PIZZA', bx + b.W * 0.38, by - s * 0.03);
      }
      if (table.pizzaOpen) {
        const cx = b.X + b.W / 2, cy = py(y + 1.5, 0.48) - s * 0.2;
        c.fillStyle = '#F2C14E'; circle(c, cx, cy, s * 0.22); c.fill();
        c.fillStyle = '#E8434F'; for (let i = 0; i < 5; i++) { circle(c, cx + Math.cos(i * 1.3) * s * 0.12, cy + Math.sin(i * 1.3) * s * 0.1, s * 0.04); c.fill(); }
      }
    } else if (kitchen) {
      c.fillStyle = '#FFFFFF'; circle(c, b.X + b.W * 0.35, py(y + 0.6, 0.48), s * 0.09); c.fill();
      c.fillStyle = '#FF4F8B'; rr(c, b.X + b.W * 0.55, py(y + 1.2, 0.48) - s * 0.12, s * 0.14, s * 0.12, s * 0.03); c.fill();
    } else {
      c.fillStyle = '#FFFFFF'; for (let i = 0; i < 2; i++) { rr(c, b.X + b.W * (0.2 + i * 0.4), py(y + 0.8 + i * 0.5, 0.48) - s * 0.06, s * 0.3, s * 0.12, s * 0.02); c.fill(); }
    }
  }

  function chair(c, x, y, ch, map) {
    const s = v.s;
    const cx = x + 0.5, cy = y + 0.55;
    const col = ch === 's' ? '#3B3F6B' : ch === 'm' ? '#FFFFFF' : '#FF4F8B';
    shadowEllipse(c, cx, cy + 0.1, 0.24, 0.16, 0.08);
    // seat
    c.fillStyle = shade(col, -0.12); rr(c, px(cx - 0.26), py(cy, 0.42), s * 0.52, s * 0.22, s * 0.08); c.fill();
    c.fillStyle = col; rr(c, px(cx - 0.26), py(cy - 0.2, 0.42), s * 0.52, s * 0.22, s * 0.08); c.fill();
    if (ch === 's') { c.fillStyle = '#22253F'; c.fillRect(px(cx - 0.03), py(cy, 0.42), s * 0.06, s * 0.3); }
  }

  function shelf(c, x, y) {
    const s = v.s;
    shadowEllipse(c, x + 0.5, y + 0.85, 0.42, 0.18, 0.15);
    const b = box(c, x + 0.08, y + 0.45, 0.84, 0.4, 1.05, '#E3B47E', '#C98B52', 0.04);
    const r = OH.rng(x * 17 + y);
    for (let row = 0; row < 2; row++) {
      const yy = b.yFrontTop + (b.yBase - b.yFrontTop) * (0.08 + row * 0.48);
      c.fillStyle = '#A8693C'; c.fillRect(b.X + s * 0.05, yy + s * 0.32, b.W - s * 0.1, s * 0.03);
      let xx = b.X + s * 0.08;
      while (xx < b.X + b.W - s * 0.16) {
        const w = s * (0.06 + r() * 0.05), h = s * (0.18 + r() * 0.12);
        c.fillStyle = ['#2B59FF', '#FF4F8B', '#14B8A6', '#FFB800', '#8E5CF7', '#FFFFFF'][Math.floor(r() * 6)];
        c.fillRect(xx, yy + s * 0.32 - h, w, h); xx += w + s * 0.015;
      }
    }
  }
  function sofa(c, x1, x2, y) {
    const s = v.s;
    shadowEllipse(c, (x1 + x2 + 1) / 2, y + 0.85, (x2 - x1 + 1) * 0.5, 0.2, 0.16);
    box(c, x1 + 0.05, y + 0.25, x2 - x1 + 0.9, 0.3, 0.75, '#FF9A3C', '#E07A22', 0.12); // back
    const b = box(c, x1 + 0.05, y + 0.45, x2 - x1 + 0.9, 0.42, 0.38, '#FFB46B', '#E8862E', 0.1); // seat
    c.fillStyle = '#FFD27A'; for (let xx = x1; xx <= x2; xx++) { rr(c, px(xx + 0.12), b.yTop + s * 0.04, s * 0.76, s * 0.12, s * 0.05); c.fill(); }
    c.fillStyle = '#2B59FF'; rr(c, px(x1 + 0.2), b.yTop - s * 0.22, s * 0.3, s * 0.26, s * 0.06); c.fill(); // a cushion
  }
  function plant(c, x, y, wt, seed) {
    const s = v.s;
    shadowEllipse(c, x, y + 0.1, 0.3, 0.22, 0.18);
    const sway = Math.sin(wt * 1.2 + seed) * s * 0.02;
    const bx = px(x), by = py(y);
    c.fillStyle = '#C25A3A'; rr(c, bx - s * 0.2, by - s * 0.38, s * 0.4, s * 0.38, s * 0.06); c.fill();
    c.fillStyle = '#A8482C'; c.fillRect(bx - s * 0.2, by - s * 0.38, s * 0.4, s * 0.06);
    const greens = ['#1F9E5A', '#2FC06D', '#17804A', '#3DDC84'];
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.42;
      c.fillStyle = greens[i % 4];
      c.beginPath(); c.ellipse(bx + Math.cos(a) * s * 0.26 + sway, by - s * 0.62 + Math.sin(a) * s * 0.3, s * 0.12, s * 0.26, a + Math.PI / 2, 0, Math.PI * 2); c.fill();
    }
  }

  function printer(c, x, y, wt, busy) {
    const s = v.s;
    shadowEllipse(c, x + 0.5, y + 0.8, 0.4, 0.25);
    const b = box(c, x + 0.12, y + 0.3, 0.76, 0.55, 0.62, '#F1EEF8', '#DAD4EC', 0.06);
    c.fillStyle = '#3B3F6B'; rr(c, b.X + s * 0.1, b.yTop + s * 0.05, b.W - s * 0.2, s * 0.1, s * 0.03); c.fill();
    c.fillStyle = '#FFFFFF'; c.fillRect(b.X + s * 0.2, b.yFrontTop + s * 0.06, b.W - s * 0.4, s * (busy ? 0.08 + ((wt * 0.8) % 1) * 0.12 : 0.08));
    c.fillStyle = '#33CC8C'; circle(c, b.X + b.W - s * 0.12, b.yFrontTop + s * 0.22, s * 0.035); c.fill();
  }

  let liftOpen = 0;
  function lift(c, x, y, W) {
    const s = v.s;
    const near = (W.people || []).some((e) => e.present && Math.hypot(e.x - (x + 0.5), e.y - (y + 0.5)) < 1.6);
    liftOpen += ((near ? 1 : 0) - liftOpen) * 0.12;
    const X = px(x + 0.25), top = py(y + 0.1, 1.5), base = py(y + 0.95);
    c.fillStyle = '#7C86B8'; rr(c, X - s * 0.05, top, s * 0.62, base - top, s * 0.06); c.fill();
    c.fillStyle = '#FFE9B8'; c.fillRect(X + s * 0.04, top + s * 0.08, s * 0.47, base - top - s * 0.1); // warm light inside
    const dw = s * 0.22 * (1 - liftOpen * 0.85);
    c.fillStyle = '#C9CFEA'; c.fillRect(X + s * 0.04, top + s * 0.08, dw, base - top - s * 0.1); c.fillRect(X + s * 0.51 - dw, top + s * 0.08, dw, base - top - s * 0.1);
    c.fillStyle = near ? '#33CC8C' : '#FFB800'; circle(c, X + s * 0.27, top - s * 0.06, s * 0.05); c.fill();
  }

  // the pod: desks with screens, and each person's things on their side
  function deskBlock(W, c, x1, y1, x2, y2, wt) {
    const s = v.s;
    const pal = W.S.palette;
    shadowEllipse(c, (x1 + x2 + 1) / 2, y2 + 0.95, (x2 - x1 + 1) * 0.55, 0.3, 0.2);
    const b = box(c, x1 + 0.02, y1 + 0.05, x2 - x1 + 0.96, y2 - y1 + 0.9, 0.5, '#FBFAFF', '#DCD6F0', 0.08);
    // legs hint and divider
    c.fillStyle = '#C9C2E2'; for (let x = x1; x <= x2 + 1; x++) c.fillRect(px(x + (x === x1 ? 0.06 : x > x2 ? -0.1 : -0.02)), b.yFrontTop, s * 0.04, b.yBase - b.yFrontTop);
    c.fillStyle = pal.accent; c.fillRect(b.X + s * 0.05, py((y1 + y2 + 1) / 2, 0.5) - s * 0.03, b.W - s * 0.1, s * 0.06);
    // each desk
    for (const d of W.map.desks) {
      if (d.x < x1 || d.x > x2 || d.y < y1 || d.y > y2) continue;
      const owner = d.owner != null && W.L ? W.L.people[d.owner] : null;
      const facing = d.side < 0 ? 'down' : 'up'; // top-row people face us
      deskProps(c, d, owner, facing, wt, W);
      monitor(c, d, facing, wt, W);
    }
  }
  function monitor(c, d, facing, wt, W) {
    // laptops: low lids never hide anyone's face
    const s = v.s;
    const mx = px(d.x + 0.5), base = py(d.y + (facing === 'down' ? 0.4 : 0.62), 0.5);
    const lw = s * 0.56, lh = s * 0.34;
    const st = d.screen;
    const col = { active: '#4FA8FF', locked: '#231C55', unlocked: '#FFB04D', off: '#33395C' }[st] || '#33395C';
    // base
    c.fillStyle = '#C9CFEA'; rr(c, mx - lw / 2 - s * 0.03, base - s * 0.04, lw + s * 0.06, s * 0.06, s * 0.02); c.fill();
    const top = base - lh;
    if (facing === 'up') {
      c.fillStyle = '#2D2F45'; rr(c, mx - lw / 2, top, lw, lh, s * 0.04); c.fill();
      c.fillStyle = col; rr(c, mx - lw / 2 + s * 0.03, top + s * 0.03, lw - s * 0.06, lh - s * 0.06, s * 0.02); c.fill();
      if (st === 'active' || st === 'unlocked') { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(mx - lw * 0.3, top + lh * 0.32, lw * 0.4, Math.max(1, s * 0.025)); c.fillRect(mx - lw * 0.3, top + lh * 0.55, lw * 0.25, Math.max(1, s * 0.025)); }
      if (st === 'locked') OH.R.icon(c, 'lock', mx, top + lh / 2, s * 0.08, '#7CF2C4');
    } else {
      // the lid, from behind, with a glowing logo that shows the screen's state
      c.fillStyle = '#B9C2E8'; rr(c, mx - lw / 2, top + lh * 0.35, lw, lh * 0.65, s * 0.04); c.fill();
      c.fillStyle = st === 'off' ? '#9EA6CC' : col === '#231C55' ? '#33CC8C' : col;
      circle(c, mx, top + lh * 0.68, s * 0.06); c.fill();
      if (st === 'locked') OH.R.icon(c, 'lock', mx, top + lh * 0.68, s * 0.04, '#FFFFFF');
    }
    if (st === 'unlocked') {
      const pulse = 0.5 + 0.5 * Math.sin(wt * 8);
      c.strokeStyle = `rgba(255,122,26,${0.55 + 0.45 * pulse})`; c.lineWidth = Math.max(2, s * 0.06);
      rr(c, mx - lw / 2 - s * 0.07, top - s * 0.06 + (facing === 'up' ? 0 : lh * 0.35), lw + s * 0.14, lh * (facing === 'up' ? 1 : 0.65) + s * 0.12, s * 0.08); c.stroke();
    }
  }
  // what's on each desk says something about its owner
  const PROPS = {
    connector: ['photo', 'mug', 'mug2', 'plant'],
    focused: ['headphones', 'dnd', 'bottle'],
    newbie: ['welcome', 'lanyard', 'notebook'],
    curious: ['books', 'sticky', 'mug'],
    stretched: ['papers', 'cup', 'cup2', 'phone'],
    steady: ['plant', 'lamp', 'notebook'],
  };
  function deskProps(c, d, owner, facing, wt, W) {
    if (!owner) return;
    const s = v.s;
    const list = PROPS[owner.ak] || ['mug'];
    const yy = d.y + (facing === 'down' ? 0.2 : 0.8);
    const slots = [0.12, 0.84, 0.22, 0.74];
    list.forEach((k, i) => {
      const x = px(d.x + slots[i % slots.length]), y = py(yy + (i > 1 ? (facing === 'down' ? 0.25 : -0.25) : 0), 0.5);
      prop(c, k, x, y, s, wt);
    });
  }
  function prop(c, k, x, y, s, wt) {
    switch (k) {
      case 'mug': case 'mug2':
        c.fillStyle = k === 'mug' ? '#FF4F8B' : '#2B59FF'; rr(c, x - s * 0.06, y - s * 0.13, s * 0.12, s * 0.13, s * 0.02); c.fill();
        c.strokeStyle = c.fillStyle; c.lineWidth = Math.max(1, s * 0.025); c.beginPath(); c.arc(x + s * 0.07, y - s * 0.07, s * 0.035, -1.4, 1.4); c.stroke();
        break;
      case 'cup': case 'cup2':
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(x - s * 0.05, y - s * 0.15); c.lineTo(x + s * 0.05, y - s * 0.15); c.lineTo(x + s * 0.04, y); c.lineTo(x - s * 0.04, y); c.fill();
        c.fillStyle = '#8B5A3C'; c.fillRect(x - s * 0.05, y - s * 0.15, s * 0.1, s * 0.04);
        break;
      case 'photo':
        c.fillStyle = '#FFB800'; rr(c, x - s * 0.08, y - s * 0.17, s * 0.16, s * 0.15, s * 0.02); c.fill();
        c.fillStyle = '#7FD3FF'; c.fillRect(x - s * 0.055, y - s * 0.145, s * 0.11, s * 0.1);
        c.fillStyle = '#2FC06D'; c.fillRect(x - s * 0.055, y - s * 0.075, s * 0.11, s * 0.03);
        break;
      case 'plant':
        c.fillStyle = '#FFFFFF'; rr(c, x - s * 0.06, y - s * 0.1, s * 0.12, s * 0.1, s * 0.02); c.fill();
        c.fillStyle = '#2FC06D'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x + (i - 1) * s * 0.05, y - s * 0.16, s * 0.035, s * 0.08, (i - 1) * 0.5, 0, Math.PI * 2); c.fill(); }
        break;
      case 'headphones':
        c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.03); c.beginPath(); c.arc(x, y - s * 0.06, s * 0.08, Math.PI, 0); c.stroke();
        c.fillStyle = '#FF4F8B'; rr(c, x - s * 0.11, y - s * 0.08, s * 0.06, s * 0.08, s * 0.02); c.fill(); rr(c, x + s * 0.05, y - s * 0.08, s * 0.06, s * 0.08, s * 0.02); c.fill();
        break;
      case 'dnd':
        c.fillStyle = '#E8434F'; rr(c, x - s * 0.08, y - s * 0.16, s * 0.16, s * 0.12, s * 0.02); c.fill();
        c.fillStyle = '#FFFFFF'; c.fillRect(x - s * 0.05, y - s * 0.11, s * 0.1, s * 0.025);
        c.fillStyle = '#3B3F6B'; c.fillRect(x - s * 0.01, y - s * 0.04, s * 0.02, s * 0.04);
        break;
      case 'bottle':
        c.fillStyle = '#14B8A6'; rr(c, x - s * 0.035, y - s * 0.2, s * 0.07, s * 0.2, s * 0.03); c.fill();
        break;
      case 'welcome':
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(x - s * 0.09, y); c.lineTo(x, y - s * 0.16); c.lineTo(x + s * 0.09, y); c.fill();
        c.fillStyle = '#FF8A3D'; c.fillRect(x - s * 0.04, y - s * 0.07, s * 0.08, s * 0.02);
        break;
      case 'lanyard':
        c.strokeStyle = '#FF4F8B'; c.lineWidth = Math.max(1, s * 0.02); c.beginPath(); c.ellipse(x, y - s * 0.03, s * 0.07, s * 0.03, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#FFFFFF'; c.fillRect(x - s * 0.03, y - s * 0.04, s * 0.06, s * 0.05);
        break;
      case 'notebook':
        c.fillStyle = '#2B59FF'; rr(c, x - s * 0.08, y - s * 0.05, s * 0.16, s * 0.05, s * 0.01); c.fill();
        c.fillStyle = '#FFFFFF'; c.fillRect(x - s * 0.07, y - s * 0.05, s * 0.14, s * 0.012);
        break;
      case 'books':
        ['#FF8A3D', '#14B8A6', '#8E5CF7'].forEach((col, i) => { c.fillStyle = col; rr(c, x - s * 0.08 + i * s * 0.005, y - s * 0.045 * (i + 1), s * 0.16, s * 0.04, s * 0.01); c.fill(); });
        break;
      case 'sticky':
        ['#FFE14D', '#FF9AC1', '#7FD3FF'].forEach((col, i) => { c.fillStyle = col; c.save(); c.translate(x + (i - 1) * s * 0.06, y - s * 0.06); c.rotate((i - 1) * 0.25); c.fillRect(-s * 0.04, -s * 0.04, s * 0.08, s * 0.08); c.restore(); });
        break;
      case 'papers':
        for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#FFFFFF' : '#EEEAF8'; c.fillRect(x - s * 0.09 + (i % 2) * s * 0.01, y - s * 0.03 * (i + 1), s * 0.18, s * 0.03); }
        break;
      case 'phone':
        c.fillStyle = INK; rr(c, x - s * 0.04, y - s * 0.03, s * 0.08, s * 0.03, s * 0.01); c.fill();
        break;
      case 'lamp':
        c.strokeStyle = '#3B3F6B'; c.lineWidth = Math.max(1.5, s * 0.025); c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * 0.04, y - s * 0.18); c.lineTo(x + s * 0.06, y - s * 0.24); c.stroke();
        c.fillStyle = '#FFB800'; c.beginPath(); c.moveTo(x + s * 0.02, y - s * 0.28); c.lineTo(x + s * 0.13, y - s * 0.22); c.lineTo(x + s * 0.06, y - s * 0.17); c.fill();
        c.fillStyle = 'rgba(255,225,120,0.25)'; circle(c, x + s * 0.08, y - s * 0.06, s * 0.12); c.fill();
        break;
    }
  }

  // ---------- placed interventions ----------
  function glowAge(W, p) { return W.glow && W.glow[p.slot] != null ? (W.rt - W.glow[p.slot]) : 99; }
  function lit(c, x, y, r, W, p) {
    const age = glowAge(W, p); if (age > 1.3) return;
    const k = age / 1.3;
    c.fillStyle = `rgba(255,225,77,${0.45 * (1 - k)})`; circle(c, x, y, r * (0.7 + k * 0.8)); c.fill();
  }
  function placed(W, p, wt) {
    // the flat fallback draws red herrings as their sensible-looking cousins
    const alias = { scary: 'poster', fine: 'screen', shame: 'wall', training: 'huddle' }[p.k];
    if (alias) p = Object.assign({}, p, { k: alias });
    const sl = W.L.slots.find((q) => q.id === p.slot); if (!sl) return null;
    const s = v.s, col = OH.R.FAMCOL[OH.INTERVENTIONS[p.k].fam];
    const born = p.born != null ? easeOutBack(clamp((W.rt - p.born) / 0.4, 0, 1)) : 1;
    const pop = (c, x, y, fn) => { c.save(); c.translate(x, y); c.scale(born, born); fn(); c.restore(); };
    if (p.k === 'poster') return { y: sl.y + 0.3, draw: (c) => {
      shadowEllipse(c, sl.x, sl.y + 0.25, 0.26, 0.14, 0.2);
      const x = px(sl.x), y = py(sl.y + 0.25);
      lit(c, x, y - s * 0.9, s * 0.6, W, p);
      pop(c, x, y, () => {
        c.fillStyle = '#3B3F6B'; c.fillRect(-s * 0.03, -s * 0.55, s * 0.06, s * 0.55);
        c.fillStyle = '#FFFFFF'; rr(c, -s * 0.3, -s * 1.2, s * 0.6, s * 0.7, s * 0.06); c.fill();
        c.fillStyle = col; rr(c, -s * 0.25, -s * 1.15, s * 0.5, s * 0.46, s * 0.05); c.fill();
        OH.R.icon(c, 'lock', 0, -s * 0.93, s * 0.14, '#FFFFFF');
        c.fillStyle = INK; c.fillRect(-s * 0.2, -s * 0.64, s * 0.4, s * 0.035); c.fillRect(-s * 0.14, -s * 0.585, s * 0.28, s * 0.03);
      });
    } };
    if (p.k === 'note') return { y: sl.y + 0.6, draw: (c) => {
      const d = W.map.desks[sl.desk];
      const up = d.side > 0;
      const x = px(d.x + 0.5 + 0.3), y = py(d.y + (up ? 0.6 : 0.38), 0.5) - s * 0.3;
      lit(c, x, y, s * 0.4, W, p);
      pop(c, x, y, () => {
        c.rotate(-0.15);
        c.fillStyle = 'rgba(18,14,42,0.25)'; c.fillRect(-s * 0.1, -s * 0.08, s * 0.22, s * 0.2);
        c.fillStyle = '#FFE14D'; c.fillRect(-s * 0.12, -s * 0.11, s * 0.22, s * 0.2);
        c.fillStyle = '#2B59FF'; c.fillRect(-s * 0.08, -s * 0.05, s * 0.14, s * 0.025); c.fillRect(-s * 0.08, 0, s * 0.1, s * 0.025);
      });
    } };
    if (p.k === 'champion') return { y: sl.y - 0.4, draw: (c) => {
      const R = OH.FX.championR;
      c.fillStyle = 'rgba(255,79,139,0.08)'; c.beginPath(); c.ellipse(px(sl.x), py(sl.y), R * s, R * s * K, 0, 0, Math.PI * 2); c.fill();
      const ph = (wt * 0.5) % 1;
      c.strokeStyle = `rgba(255,79,139,${0.5 * (1 - ph)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(px(sl.x), py(sl.y), R * s * ph, R * s * K * ph, 0, 0, Math.PI * 2); c.stroke();
    } };
    if (p.k === 'screen') return { y: 0.9, draw: (c) => {
      const on = W.mode === 'live' && W.round === p.round, used = W.mode === 'live' && W.round > p.round;
      const x = px(sl.x), y = py(1, sl.h || 1.15);
      lit(c, x, y, s * 0.8, W, p);
      pop(c, x, y, () => {
        if (used) c.globalAlpha = 0.5;
        c.fillStyle = INK; rr(c, -s * 0.55, -s * 0.34, s * 1.1, s * 0.66, s * 0.06); c.fill();
        c.fillStyle = on || W.mode !== 'live' ? '#2F6BFF' : '#2B2560'; rr(c, -s * 0.5, -s * 0.29, s * 1.0, s * 0.56, s * 0.04); c.fill();
        OH.R.icon(c, 'lock', -s * 0.25, 0, s * 0.13, '#FFFFFF');
        c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(-s * 0.05, -s * 0.1, s * 0.4, s * 0.05); c.fillRect(-s * 0.05, s * 0.03, s * 0.28, s * 0.05);
      });
      if (on) { c.fillStyle = `rgba(47,107,255,${0.12 + 0.06 * Math.sin(wt * 3)})`; c.beginPath(); c.ellipse(x, py(2.5), s * 2.2, s * 1.4 * K, 0, 0, Math.PI * 2); c.fill(); }
    } };
    if (p.k === 'autolock') return { y: sl.y, draw: (c) => {
      const desks = W.map.desks.filter((d) => d.pod === sl.pod);
      const x1 = Math.min(...desks.map((d) => d.x)), x2 = Math.max(...desks.map((d) => d.x)) + 1;
      const y1 = Math.min(...desks.map((d) => Math.min(d.y, d.sy))), y2 = Math.max(...desks.map((d) => Math.max(d.y, d.sy))) + 1;
      c.strokeStyle = glowAge(W, p) < 1.3 ? '#FFE14D' : col; c.lineWidth = Math.max(2, s * 0.05); c.setLineDash([s * 0.12, s * 0.08]);
      rr(c, px(x1 - 0.08), py(y1 + 0.05), (x2 - x1 + 0.16) * s, (y2 - y1 - 0.1) * s * K, s * 0.15); c.stroke(); c.setLineDash([]);
      const x = px(sl.x), y = py(sl.y, 0.3);
      pop(c, x, y, () => { c.fillStyle = INK; circle(c, 0, 0, s * 0.27 + 2); c.fill(); c.fillStyle = col; circle(c, 0, 0, s * 0.27); c.fill(); OH.R.icon(c, 'lock', 0, 0, s * 0.14, '#FFFFFF'); });
    } };
    if (p.k === 'wall' || p.k === 'huddle') return { y: sl.y + 0.3, draw: (c) => {
      shadowEllipse(c, sl.x, sl.y + 0.25, 0.4, 0.16, 0.2);
      const x = px(sl.x), y = py(sl.y + 0.25);
      lit(c, x, y - s * 0.9, s * 0.7, W, p);
      pop(c, x, y, () => {
        if (p.k === 'wall') {
          c.fillStyle = '#3B3F6B'; c.fillRect(-s * 0.32, -s * 0.5, s * 0.05, s * 0.5); c.fillRect(s * 0.27, -s * 0.5, s * 0.05, s * 0.5);
          c.fillStyle = '#FFFFFF'; rr(c, -s * 0.45, -s * 1.25, s * 0.9, s * 0.78, s * 0.08); c.fill();
          c.fillStyle = col; rr(c, -s * 0.45, -s * 1.25, s * 0.9, s * 0.18, s * 0.08); c.fill();
          const n = Math.min(8, W.wallStars || 0);
          for (let i = 0; i < 8; i++) OH.R.icon(c, 'star', -s * 0.3 + (i % 4) * s * 0.2, -s * 0.86 + Math.floor(i / 4) * s * 0.22, s * 0.08, i < n ? '#FFB800' : '#E4E0F2');
        } else {
          c.strokeStyle = '#3B3F6B'; c.lineWidth = Math.max(2, s * 0.04);
          c.beginPath(); c.moveTo(-s * 0.25, 0); c.lineTo(0, -s * 0.6); c.lineTo(s * 0.25, 0); c.stroke();
          c.fillStyle = '#FFFFFF'; rr(c, -s * 0.34, -s * 1.25, s * 0.68, s * 0.72, s * 0.05); c.fill();
          c.fillStyle = col; c.fillRect(-s * 0.34, -s * 1.25, s * 0.68, s * 0.09);
          c.strokeStyle = col; c.lineWidth = Math.max(1.5, s * 0.035);
          c.beginPath(); c.moveTo(-s * 0.22, -s * 0.75); c.lineTo(-s * 0.06, -s * 0.92); c.lineTo(s * 0.06, -s * 0.82); c.lineTo(s * 0.22, -s * 1.02); c.stroke();
        }
      });
    } };
    return null;
  }

  // ---------- people ----------
  const FIG = 1.35; // figure scale against the tile
  function person(c, e, wt, W) {
    const s = v.s;
    const x = px(e.x), y = py(e.y + 0.15);
    const sitting = e.mode === 'do' && e.state === 'desk';
    c.save();
    if (e.habit) { c.fillStyle = 'rgba(16,178,124,0.35)'; c.beginPath(); c.ellipse(x, y, s * 0.36, s * 0.36 * K, 0, 0, Math.PI * 2); c.fill(); }
    let m = e.mood && e.moodUntil > (W.rt || 0) ? e.mood : null;
    if (!m && e.trip && e.mode === 'walk' && (e.trip.rush || e.trip.deadline)) m = 'rush';
    if (!m && e.zoeHappy) m = 'happy';
    const r = OH.R.drawFigure(c, e.look, x, y - (sitting ? s * 0.06 : 0), s * FIG, { walk: e.mode === 'walk', phase: e.walkPhase, sitting, fy: e.fy, fx: e.fx, t: wt, id: e.id, champion: e.champion, typing: sitting && e.desk && e.desk.screen === 'active', mood: m });
    c.restore();
    return r;
  }

  // ---------- the frame ----------
  S.draw = function (c, W, cw, ch, dpr, ui) {
    const wt = performance.now() / 1000;
    skyCached(c, cw, ch, W.t, dpr);
    c.drawImage(staticLayer(W, cw, ch, dpr), 0, 0, cw, ch);
    shafts(c, W, wt);
    // the habit board on the back wall
    if (W.habitBoard) habitBoard(c, W);
    // things in depth order
    const items = furniture(W, wt);
    for (const p of W.plan || []) { const it = placed(W, p, wt); if (it) items.push(it); }
    const heads = [];
    // people never stand inside each other: spread anyone sharing a spot (drawing only)
    const present = (W.people || []).filter((q) => q.present);
    const shown = present.map((e) => ({ e, x: e.x, y: e.y }));
    for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
      const a = shown[i], b = shown[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 0.5) { const push = (0.5 - d) / 2, ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0; a.x -= ux * push; a.y -= uy * push * 0.6; b.x += ux * push; b.y += uy * push * 0.6; }
    }
    for (const q of shown) items.push({ y: q.y + 0.16, person: Object.assign(Object.create(q.e), { x: q.x, y: q.y }) });
    if (W.champ) items.push({ y: W.champ.y + 0.16, person: Object.assign({ look: OH.JORDAN.look, champion: true, mode: 'do', state: 'stand', fy: 1, fx: 1, walkPhase: 0, id: 99 }, W.champ), champ: true });
    if (W.zoe) items.push({ y: W.zoe.y + 0.16, person: Object.assign({ look: OH.ZOE.look, mode: W.zoe.moving ? 'walk' : 'do', state: 'stand', id: 42 }, W.zoe), zoe: true });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.person) { const r = person(c, it.person, wt, W); heads.push({ x: px(it.person.x), y: r.headY, it }); }
      else it.draw(c);
    }
    // the clock on the wall follows the day, and turns red near the 4pm deadline
    clock(c, px(11.55), py(1, WALL - 0.45), v.s * 0.18, W.t, W.t >= 870 && W.t < 960 && (W.mode === 'live' || W.mode === 'observe'));
    // light from the windows, and the time of day
    const tint = OH.Scene.tintAt(W.t);
    if (tint) { c.fillStyle = tint; c.fillRect(px(0), py(1, WALL), W.map.w * v.s, py(W.map.h - 0.4) - py(1, WALL)); }
    S.heads = heads;
  };
  // sunlight falls through the windows onto the floor; it slants more as the day goes on
  let shCv = null, shKey = '';
  function shafts(c, W, wt) {
    const cw = c.canvas.width, chh = c.canvas.height, dpr = cw / Math.max(1, window.innerWidth);
    const key = [cw, chh, v.s.toFixed(1), v.ox.toFixed(0), v.oy.toFixed(0), Math.round((W.t || 600) / 6)].join('|');
    if (shKey !== key) {
      shCv = shCv || document.createElement('canvas');
      shCv.width = cw; shCv.height = chh;
      const k = shCv.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0); k.clearRect(0, 0, cw, chh);
      shaftLight(k, W);
      shKey = key;
    }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(shCv, 0, 0); c.restore();
    dust(c, W, wt);
  }
  function shaftLight(c, W) {
    const s = v.s, map = W.map, t = W.t || 600;
    const k = clamp((t - 540) / 480, 0, 1);
    const lean = lerp(-0.9, 1.6, k), warm = k > 0.6;
    const alpha = 0.24 - 0.06 * Math.abs(k - 0.4);
    c.save();
    for (let x = 6; x < map.w - 1; x++) {
      if (map.ch(x, 1) === 'K' || map.ch(x, 1) === 'C' || map.ch(x, 1) === 'w' || map.ch(x, 1) === 'H') continue;
      const x0 = px(x + 0.15), x1 = px(x + 0.85), y0 = py(1), y1 = py(map.h - 1.3);
      const g = c.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, warm ? `rgba(255,196,140,${alpha})` : `rgba(255,250,225,${alpha})`); g.addColorStop(1, 'rgba(255,240,210,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x1 + lean * s, y1); c.lineTo(x0 + lean * s, y1); c.closePath(); c.fill();
    }
    c.restore();
  }
  function dust(c, W, wt) {
    const s = v.s, map = W.map, t = W.t || 600;
    const lean = lerp(-0.9, 1.6, clamp((t - 540) / 480, 0, 1));
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 18; i++) {
      const fx = 6.3 + ((i * 1.37) % (map.w - 8)), fy = 1.4 + ((i * 0.73 + wt * 0.05) % 3.2);
      const sx = px(fx + (fy - 1) * lean / 4 + Math.sin(wt * 0.5 + i) * 0.1), sy = py(fy, 0.6 + Math.sin(wt * 0.7 + i) * 0.2);
      c.globalAlpha = 0.35 + 0.35 * Math.sin(wt * 1.3 + i);
      c.beginPath(); c.arc(sx, sy, Math.max(1, s * 0.018), 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  S.tintAt = function (t) {
    if (t < 600) return `rgba(120,170,255,${0.08 * clamp(1 - (t - 520) / 80, 0, 1)})`;
    if (t < 880) return null;
    if (t < 980) return `rgba(255,140,90,${0.1 * (t - 880) / 100})`;
    return `rgba(255,80,150,${0.1 + 0.06 * clamp((t - 980) / 40, 0, 1)})`;
  };

  function habitBoard(c, W) {
    const s = v.s;
    const hb = W.habitBoard;
    const x = px(hb.x), y = py(1, WALL - 0.28), w = s * hb.w, h = s * 1.0;
    c.fillStyle = '#FFFFFF'; rr(c, x, y, w, h, s * 0.08); c.fill();
    c.fillStyle = '#10B27C'; rr(c, x, y, w, s * 0.22, s * 0.08); c.fill(); c.fillRect(x, y + s * 0.12, w, s * 0.1);
    c.fillStyle = '#FFFFFF'; c.font = `900 ${s * 0.15}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('HABITS', x + w / 2, y + s * 0.115);
    const n = hb.people.length;
    hb.people.forEach((p, i) => {
      const cx = x + w * ((i + 0.5) / n), cy = y + s * 0.55;
      c.fillStyle = p.on ? '#D3F7E9' : '#F1EEF8'; circle(c, cx, cy, s * 0.17); c.fill();
      c.save(); c.beginPath(); c.arc(cx, cy, s * 0.16, 0, Math.PI * 2); c.clip();
      OH.R.drawFigure(c, p.look, cx, cy + s * 0.42, s * 0.8, { walk: false, phase: 0, fy: 1, fx: 1, t: 0, id: i });
      c.restore();
      if (p.on) OH.R.icon(c, 'star', cx + s * 0.13, cy - s * 0.13, s * 0.08, '#FFB800');
      if (s >= 48) { c.fillStyle = INK; c.font = `800 ${Math.max(8, s * 0.11)}px "DM Sans", sans-serif`; c.fillText(p.name, cx, cy + s * 0.29); }
    });
  }
})();
