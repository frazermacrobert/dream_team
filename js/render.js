/* OFFICE HOURS: everything drawn on the canvas */
(function () {
  const OH = window.OH;
  const { clamp, lerp, easeOut, easeOutBack } = OH;
  const R = (OH.R = {});

  const INK = '#120E2A';
  const NAVY = '#1A1442';
  const WALL_TOP = '#2D2470';
  const WALL_FRONT = '#1A1442';

  let cv, ctx, dpr = 1, W_ = 0, H = 0;
  let view = { ox: 0, oy: 0, s: 32 };
  let staticCv = null, staticKey = '';
  R.pointer = null; // {x,y} world coords while hovering

  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); };
  R.resize = function (w, h, area) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W_ = w; H = h;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    R.area = area;
    staticKey = '';
  };
  R.view = () => view;
  R.ctx2d = () => ctx;
  R.dims = () => ({ w: W_, h: H, dpr });
  R.toWorld = (px, py) => ({ x: (px - view.ox) / view.s, y: (py - view.oy) / view.s });

  function fit(G) {
    const a = R.area || { x: 0, y: 0, w: W_, h: H };
    const c = G.cam;
    const s = Math.max(8, Math.min(a.w / c.w, a.h / c.h));
    view = { s, ox: a.x + a.w / 2 - (c.x + c.w / 2) * s, oy: a.y + a.h / 2 - (c.y + c.h / 2) * s };
  }

  // ---------- primitives ----------
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  R.rr = rr;
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
  }
  R.shade = shade;

  // ---------- floor & furniture (cached) ----------
  const FLOORS = {
    kitchen: ['#F6D3A1', '#EBC085'], desks: null, meeting: ['#3E3380', '#372D73'], breakout: ['#FFE6D6', '#FBD9C6'],
    reception: ['#F1EADF', '#E4DACB'], hub: ['#E9E4F2', '#DED8EA'], corridor: ['#EEEAF4', '#E3DEEC'],
    lifts: ['#ECE7F4', '#DFD9EB'], gates: ['#E2DCEE', '#D6CFE6'], cafe: ['#F6D3A1', '#EBC085'], seating: ['#FFE6D6', '#FBD9C6'], concourse: ['#F1EADF', '#E4DACB'],
  };

  function components(map, chars) {
    const seen = new Uint8Array(map.w * map.h), out = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const c = map.ch(x, y);
      if (!chars.includes(c) || seen[y * map.w + x]) continue;
      let x1 = x, y1 = y, x2 = x, y2 = y;
      const st = [[x, y]]; seen[y * map.w + x] = 1;
      while (st.length) {
        const [cx, cy] = st.pop();
        x1 = Math.min(x1, cx); y1 = Math.min(y1, cy); x2 = Math.max(x2, cx); y2 = Math.max(y2, cy);
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (map.ch(nx, ny) === c && !seen[ny * map.w + nx]) { seen[ny * map.w + nx] = 1; st.push([nx, ny]); }
        }
      }
      out.push({ c, x1, y1, x2, y2 });
    }
    return out;
  }

  function drawStatic(G, s) {
    const map = G.map, pal = G.S.palette;
    const w = map.w * s, h = map.h * s;
    staticCv = staticCv || document.createElement('canvas');
    staticCv.width = Math.ceil(w * dpr); staticCv.height = Math.ceil(h * dpr);
    const c = staticCv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    // floors
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const ch = map.ch(x, y);
      if (ch === '#') continue;
      const z = map.zoneAt(x, y);
      let f = FLOORS[z] || FLOORS.corridor;
      if (z === 'desks') f = [pal.carpet, shade(pal.carpet, -0.05)];
      c.fillStyle = (x + y) % 2 ? f[0] : f[1];
      if (z === 'kitchen' || z === 'cafe') c.fillStyle = f[0];
      c.fillRect(x * s, y * s, s + 0.5, s + 0.5);
      if (z === 'kitchen' || z === 'cafe') { // planks
        c.fillStyle = f[1];
        c.fillRect(x * s, y * s + s * 0.48, s, Math.max(1, s * 0.04));
        c.fillRect(x * s + ((y % 2) ? s * 0.3 : s * 0.75), y * s, Math.max(1, s * 0.04), s * 0.48);
        c.fillRect(x * s + ((y % 2) ? s * 0.7 : s * 0.15), y * s + s * 0.5, Math.max(1, s * 0.04), s * 0.5);
      }
      if (z === 'reception' || z === 'concourse') { // terrazzo
        const r = OH.rng(x * 31 + y * 7);
        for (let i = 0; i < 4; i++) { c.fillStyle = ['#D9CBB6', '#C9B8E6', '#F7B7C8'][i % 3]; c.fillRect(x * s + r() * s, y * s + r() * s, s * 0.06, s * 0.06); }
      }
    }
    // rugs
    for (const [name, x1, y1, x2, y2] of map.def.zones) {
      if (name === 'breakout' || name === 'seating') {
        c.fillStyle = pal.rug; rr(c, (x1 + 0.3) * s, (y1 + 0.9) * s, (x2 - x1 + 0.4) * s, (y2 - y1 - 0.6) * s, s * 0.8); c.fill();
        c.strokeStyle = shade(pal.rug, 0.4); c.lineWidth = s * 0.08; c.setLineDash([s * 0.2, s * 0.2]);
        rr(c, (x1 + 0.5) * s, (y1 + 1.1) * s, (x2 - x1) * s, (y2 - y1 - 1) * s, s * 0.6); c.stroke(); c.setLineDash([]);
      }
      if (name === 'meeting') {
        c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = s * 0.06;
        rr(c, (x1 + 0.2) * s, (y1 + 0.2) * s, (x2 - x1 + 0.6) * s, (y2 - y1 + 0.6) * s, s * 0.3); c.stroke();
      }
      if (name === 'gates') {
        c.fillStyle = 'rgba(255,79,139,0.12)'; c.fillRect(11 * s, 7 * s, 6 * s, s);
      }
    }
    // furniture blocks
    const comps = components(map, 'DTMXRKdp');
    const shadow = (x, y, ww, hh, r) => { c.fillStyle = 'rgba(26,20,66,0.16)'; rr(c, x + s * 0.06, y + s * 0.12, ww, hh, r); c.fill(); };
    for (const k of comps) {
      const x = k.x1 * s, y = k.y1 * s, ww = (k.x2 - k.x1 + 1) * s, hh = (k.y2 - k.y1 + 1) * s;
      if (k.c === 'D') {
        shadow(x + s * 0.06, y + s * 0.06, ww - s * 0.12, hh - s * 0.12, s * 0.12);
        c.fillStyle = '#FFFFFF'; rr(c, x + s * 0.06, y + s * 0.06, ww - s * 0.12, hh - s * 0.12, s * 0.12); c.fill();
        c.fillStyle = '#E6E1F2'; for (let i = 1; i < (k.x2 - k.x1 + 1); i++) c.fillRect(x + i * s - s * 0.02, y + s * 0.1, s * 0.04, hh - s * 0.2);
        c.fillStyle = pal.accent; c.fillRect(x + s * 0.1, y + hh / 2 - s * 0.03, ww - s * 0.2, s * 0.06);
      } else if (k.c === 'T') {
        shadow(x + s * 0.12, y + s * 0.12, ww - s * 0.24, hh - s * 0.24, s * 0.3);
        c.fillStyle = '#C98B52'; rr(c, x + s * 0.12, y + s * 0.12, ww - s * 0.24, hh - s * 0.24, s * 0.3); c.fill();
        c.fillStyle = '#DDA36C'; rr(c, x + s * 0.18, y + s * 0.16, ww - s * 0.36, hh - s * 0.4, s * 0.25); c.fill();
        c.fillStyle = '#FFFFFF'; circle(c, x + ww * 0.35, y + hh * 0.4, s * 0.09); c.fill(); circle(c, x + ww * 0.68, y + hh * 0.6, s * 0.09); c.fill();
      } else if (k.c === 'M') {
        shadow(x + s * 0.1, y + s * 0.15, ww - s * 0.2, hh - s * 0.3, s * 0.4);
        c.fillStyle = '#5A3A2A'; rr(c, x + s * 0.1, y + s * 0.15, ww - s * 0.2, hh - s * 0.3, s * 0.4); c.fill();
        c.fillStyle = '#7B5237'; rr(c, x + s * 0.18, y + s * 0.22, ww - s * 0.36, hh - s * 0.5, s * 0.35); c.fill();
        c.fillStyle = '#FFFFFF'; for (let i = 0; i < 3; i++) { rr(c, x + s * (0.6 + i * 1.1), y + hh / 2 - s * 0.12, s * 0.35, s * 0.24, s * 0.04); c.fill(); }
      } else if (k.c === 'X') {
        shadow(x + s * 0.1, y + s * 0.1, ww - s * 0.2, hh - s * 0.2, s * 0.08);
        c.fillStyle = '#1F8A70'; rr(c, x + s * 0.1, y + s * 0.1, ww - s * 0.2, hh - s * 0.2, s * 0.08); c.fill();
        c.strokeStyle = '#FFFFFF'; c.lineWidth = s * 0.05; c.strokeRect(x + s * 0.16, y + s * 0.16, ww - s * 0.32, hh - s * 0.32);
        c.fillStyle = '#FFFFFF'; c.fillRect(x + s * 0.12, y + hh / 2 - s * 0.04, ww - s * 0.24, s * 0.08);
        c.fillStyle = '#FF7A1A'; circle(c, x + ww * 0.7, y + hh * 0.3, s * 0.06); c.fill();
      } else if (k.c === 'R') {
        shadow(x, y + s * 0.1, ww, hh - s * 0.1, s * 0.4);
        c.fillStyle = '#FFFFFF'; rr(c, x, y + s * 0.1, ww, hh - s * 0.15, s * 0.4); c.fill();
        c.fillStyle = pal.accent; rr(c, x, y + hh - s * 0.32, ww, s * 0.2, s * 0.1); c.fill();
        c.fillStyle = NAVY; rr(c, x + ww * 0.3, y + s * 0.25, s * 0.5, s * 0.3, s * 0.05); c.fill();
      } else if (k.c === 'K') {
        c.fillStyle = '#FFFFFF'; c.fillRect(x, y, ww, hh);
        c.fillStyle = '#D6CFE6'; c.fillRect(x, y + hh - s * 0.18, ww, s * 0.18);
        c.fillStyle = '#BFE3FF'; rr(c, x + s * 0.2, y + s * 0.2, s * 0.6, s * 0.4, s * 0.08); c.fill();
      } else if (k.c === 'd') {
        shadow(x + s * 0.1, y + s * 0.1, ww - s * 0.2, hh - s * 0.2, s * 0.1);
        c.fillStyle = '#FFFFFF'; rr(c, x + s * 0.1, y + s * 0.1, ww - s * 0.2, hh - s * 0.2, s * 0.1); c.fill();
        for (let yy = k.y1; yy <= k.y2; yy++) for (let xx = k.x1; xx <= k.x2; xx++) {
          c.fillStyle = '#2D2F45'; rr(c, xx * s + s * 0.22, yy * s + s * 0.25, s * 0.56, s * 0.36, s * 0.05); c.fill();
          c.fillStyle = '#33CC8C'; circle(c, xx * s + s * 0.7, yy * s + s * 0.72, s * 0.05); c.fill();
        }
      } else if (k.c === 'p') {
        shadow(x + s * 0.1, y + s * 0.1, ww - s * 0.2, hh - s * 0.2, s * 0.1);
        c.fillStyle = '#E8E4F0'; rr(c, x + s * 0.1, y + s * 0.1, ww - s * 0.2, hh - s * 0.2, s * 0.1); c.fill();
        c.fillStyle = '#3B3F6B'; rr(c, x + s * 0.2, y + s * 0.2, ww - s * 0.4, s * 0.25, s * 0.05); c.fill();
        c.fillStyle = '#FFFFFF'; c.fillRect(x + s * 0.3, y + s * 0.5, ww - s * 0.6, s * 0.3);
      }
    }
    // single tiles
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const ch = map.ch(x, y), X = x * s, Y = y * s;
      if (ch === 'C') {
        c.fillStyle = '#FFFFFF'; c.fillRect(X, Y, s, s);
        c.fillStyle = '#2D2F45'; rr(c, X + s * 0.18, Y + s * 0.12, s * 0.64, s * 0.62, s * 0.1); c.fill();
        c.fillStyle = '#FF4F5E'; circle(c, X + s * 0.66, Y + s * 0.3, s * 0.06); c.fill();
        c.fillStyle = '#8B5A3C'; circle(c, X + s * 0.45, Y + s * 0.55, s * 0.1); c.fill();
      } else if (ch === 'w') {
        c.fillStyle = 'rgba(26,20,66,0.14)'; circle(c, X + s * 0.55, Y + s * 0.6, s * 0.3); c.fill();
        c.fillStyle = '#FFFFFF'; rr(c, X + s * 0.25, Y + s * 0.3, s * 0.5, s * 0.55, s * 0.1); c.fill();
        c.fillStyle = '#6EC6FF'; circle(c, X + s * 0.5, Y + s * 0.3, s * 0.2); c.fill();
      } else if (ch === 'P') {
        c.fillStyle = 'rgba(26,20,66,0.16)'; circle(c, X + s * 0.56, Y + s * 0.62, s * 0.34); c.fill();
        c.fillStyle = '#C25A3A'; circle(c, X + s * 0.5, Y + s * 0.55, s * 0.22); c.fill();
        const greens = ['#1F9E5A', '#2FC06D', '#17804A'];
        for (let i = 0; i < 6; i++) { const a = i * 1.05; c.fillStyle = greens[i % 3]; circle(c, X + s * 0.5 + Math.cos(a) * s * 0.2, Y + s * 0.45 + Math.sin(a) * s * 0.2, s * 0.17); c.fill(); }
        c.fillStyle = '#3DDC84'; circle(c, X + s * 0.45, Y + s * 0.4, s * 0.12); c.fill();
      } else if (ch === 'S') {
        const left = map.ch(x - 1, y) === 'S', right = map.ch(x + 1, y) === 'S';
        c.fillStyle = shade(pal.accent2, -0.15);
        rr(c, X + (left ? 0 : s * 0.08), Y + s * 0.12, s - (left ? 0 : s * 0.08) - (right ? 0 : s * 0.08), s * 0.78, s * 0.22); c.fill();
        c.fillStyle = pal.accent2;
        rr(c, X + (left ? 0 : s * 0.14), Y + s * 0.3, s - (left ? 0 : s * 0.14) - (right ? 0 : s * 0.14), s * 0.5, s * 0.16); c.fill();
      } else if (ch === 'B') {
        c.fillStyle = 'rgba(26,20,66,0.15)'; circle(c, X + s * 0.55, Y + s * 0.6, s * 0.36); c.fill();
        c.fillStyle = pal.accent; circle(c, X + s * 0.5, Y + s * 0.5, s * 0.36); c.fill();
        c.fillStyle = shade(pal.accent, 0.25); circle(c, X + s * 0.42, Y + s * 0.42, s * 0.16); c.fill();
      } else if (ch === 'c' || ch === 'm' || ch === 's') {
        const col = ch === 'm' ? '#FFFFFF' : ch === 's' ? '#3B3F6B' : pal.accent;
        c.fillStyle = 'rgba(26,20,66,0.12)'; circle(c, X + s * 0.53, Y + s * 0.56, s * 0.26); c.fill();
        c.fillStyle = col; rr(c, X + s * 0.25, Y + s * 0.25, s * 0.5, s * 0.5, s * 0.16); c.fill();
      } else if (ch === 'b') {
        c.fillStyle = 'rgba(110,198,255,0.35)'; c.fillRect(X, Y + s * 0.35, s, s * 0.3);
        c.fillStyle = '#B9C2E8'; c.fillRect(X, Y + s * 0.45, s, s * 0.1);
      } else if (ch === 'G') {
        c.fillStyle = '#B9C2E8'; c.fillRect(X, Y + s * 0.35, s * 0.18, s * 0.3); c.fillRect(X + s * 0.82, Y + s * 0.35, s * 0.18, s * 0.3);
        c.fillStyle = NAVY; rr(c, X + s * 0.02, Y + s * 0.3, s * 0.16, s * 0.4, s * 0.04); c.fill();
      } else if (ch === 'E') {
        c.fillStyle = '#3B3F6B'; c.fillRect(X, Y, s, s);
        c.fillStyle = 'rgba(110,198,255,0.5)'; c.fillRect(X + s * 0.05, Y + s * 0.1, s * 0.9, s * 0.35);
      } else if (ch === 'L') {
        c.fillStyle = '#9EA6CC'; c.fillRect(X, Y, s, s);
        c.fillStyle = '#C9CFEA'; c.fillRect(X + (map.def.windowsTop ? s * 0.1 : s * 0.06), Y + s * 0.06, s * 0.4, s * 0.88);
        c.fillRect(X + s * 0.52, Y + s * 0.06, s * 0.4, s * 0.88);
      }
    }
    // walls
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const ch = map.ch(x, y);
      if (ch !== '#') continue;
      const X = x * s, Y = y * s;
      const below = map.ch(x, y + 1);
      c.fillStyle = WALL_TOP; c.fillRect(X, Y, s + 0.5, s + 0.5);
      if (below !== '#' && y < map.h - 1) {
        c.fillStyle = WALL_FRONT; c.fillRect(X, Y + s * 0.62, s + 0.5, s * 0.38 + 0.5);
        c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(X, Y + s * 0.62, s + 0.5, Math.max(1, s * 0.04));
      }
    }
    // glass walls
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (map.ch(x, y) !== 'g') continue;
      const X = x * s, Y = y * s;
      const vert = map.ch(x, y - 1) === 'g' || map.ch(x, y + 1) === 'g' && map.ch(x - 1, y) !== 'g';
      c.fillStyle = 'rgba(140,210,255,0.45)';
      if (vert && map.ch(x + 1, y) !== 'g') c.fillRect(X + s * 0.38, Y, s * 0.24, s + 0.5);
      else c.fillRect(X, Y + s * 0.38, s + 0.5, s * 0.24);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      if (vert && map.ch(x + 1, y) !== 'g') c.fillRect(X + s * 0.42, Y + s * 0.1, s * 0.05, s * 0.4);
      else c.fillRect(X + s * 0.1, Y + s * 0.42, s * 0.4, s * 0.05);
    }
    // zone labels
    const labels = map.def.labels || [];
    c.font = `800 ${Math.max(8, s * 0.26)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.textBaseline = 'middle';
    for (const [t, x, y] of labels) {
      const tw = c.measureText(t).width + s * 0.3;
      c.fillStyle = 'rgba(26,20,66,0.82)'; rr(c, x * s, y * s - s * 0.2, tw, s * 0.4, s * 0.2); c.fill();
      c.fillStyle = '#FFFFFF'; c.fillText(t, x * s + s * 0.15, y * s + s * 0.01);
    }
  }

  // ---------- icons ----------
  function icon(c, kind, x, y, r, col) {
    c.save();
    c.translate(x, y);
    c.lineWidth = Math.max(1.2, r * 0.18); c.lineCap = 'round'; c.lineJoin = 'round';
    const k = r;
    switch (kind) {
      case 'lock': case 'pass-lock':
        c.fillStyle = col || '#10B27C'; c.strokeStyle = col || '#10B27C';
        c.beginPath(); c.arc(0, -k * 0.15, k * 0.38, Math.PI, 0); c.stroke();
        rr(c, -k * 0.55, -k * 0.15, k * 1.1, k * 0.85, k * 0.18); c.fill();
        c.fillStyle = '#FFFFFF'; circle(c, 0, k * 0.25, k * 0.13); c.fill();
        break;
      case 'unlock':
        c.fillStyle = col || '#FF7A1A'; c.strokeStyle = col || '#FF7A1A';
        c.beginPath(); c.arc(k * 0.35, -k * 0.25, k * 0.38, Math.PI, -0.2); c.stroke();
        rr(c, -k * 0.55, -k * 0.15, k * 1.1, k * 0.85, k * 0.18); c.fill();
        break;
      case 'mail': case 'skim': case 'phish':
        c.fillStyle = kind === 'phish' ? '#E8434F' : '#FFFFFF'; c.strokeStyle = kind === 'phish' ? '#FFFFFF' : (col || '#2F6BFF');
        rr(c, -k * 0.7, -k * 0.45, k * 1.4, k * 0.9, k * 0.14); c.fill(); if (kind !== 'phish') c.stroke();
        c.beginPath(); c.moveTo(-k * 0.6, -k * 0.35); c.lineTo(0, k * 0.08); c.lineTo(k * 0.6, -k * 0.35); c.stroke();
        if (kind === 'skim') { c.strokeStyle = '#8C4BFF'; c.beginPath(); c.moveTo(-k * 0.9, k * 0.7); c.lineTo(k * 0.9, -k * 0.8); c.stroke(); }
        if (kind === 'phish') { c.fillStyle = '#FFFFFF'; c.font = `900 ${k}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; }
        break;
      case 'eye':
        c.strokeStyle = col || '#8C4BFF'; c.fillStyle = col || '#8C4BFF';
        c.beginPath(); c.moveTo(-k * 0.75, 0); c.quadraticCurveTo(0, -k * 0.75, k * 0.75, 0); c.quadraticCurveTo(0, k * 0.75, -k * 0.75, 0); c.stroke();
        circle(c, 0, 0, k * 0.22); c.fill();
        break;
      case 'phone':
        c.fillStyle = col || '#FF4F8B'; rr(c, -k * 0.38, -k * 0.7, k * 0.76, k * 1.4, k * 0.16); c.fill();
        c.fillStyle = '#FFFFFF'; rr(c, -k * 0.26, -k * 0.52, k * 0.52, k * 0.9, k * 0.06); c.fill();
        c.strokeStyle = col || '#FF4F8B';
        c.beginPath(); c.arc(0, 0, k * 0.95, -0.5, 0.5); c.stroke(); c.beginPath(); c.arc(0, 0, k * 0.95, Math.PI - 0.5, Math.PI + 0.5); c.stroke();
        break;
      case 'star': {
        c.fillStyle = col || '#FFB800';
        c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? k * 0.4 : k * 0.85; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
        c.closePath(); c.fill();
        break;
      }
      case 'clap':
        c.fillStyle = col || '#FFB800';
        for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.7; c.save(); c.rotate(a); rr(c, -k * 0.1, -k * 0.9, k * 0.2, k * 0.45, k * 0.1); c.fill(); c.restore(); }
        circle(c, 0, k * 0.15, k * 0.32); c.fill();
        break;
      case 'chat':
        c.fillStyle = col || '#3B3F6B';
        for (let i = -1; i <= 1; i++) { circle(c, i * k * 0.4, 0, k * 0.15); c.fill(); }
        break;
      case 'pass':
        c.fillStyle = '#FFFFFF'; c.strokeStyle = '#10B27C';
        rr(c, -k * 0.5, -k * 0.7, k, k * 1.3, k * 0.14); c.fill(); c.stroke();
        c.fillStyle = '#10B27C'; circle(c, 0, -k * 0.2, k * 0.2); c.fill(); c.fillRect(-k * 0.3, k * 0.2, k * 0.6, k * 0.12);
        break;
      case 'nopass':
        c.strokeStyle = '#E8434F';
        c.beginPath(); c.moveTo(-k * 0.5, -k * 0.5); c.lineTo(k * 0.5, k * 0.5); c.moveTo(k * 0.5, -k * 0.5); c.lineTo(-k * 0.5, k * 0.5); c.stroke();
        break;
      case 'shield':
        c.fillStyle = col || '#10B27C';
        c.beginPath(); c.moveTo(0, -k * 0.8); c.lineTo(k * 0.7, -k * 0.5); c.quadraticCurveTo(k * 0.6, k * 0.5, 0, k * 0.85); c.quadraticCurveTo(-k * 0.6, k * 0.5, -k * 0.7, -k * 0.5); c.closePath(); c.fill();
        c.strokeStyle = '#FFFFFF'; c.beginPath(); c.moveTo(-k * 0.28, 0); c.lineTo(-k * 0.05, k * 0.25); c.lineTo(k * 0.32, -k * 0.2); c.stroke();
        break;
      case 'question':
        c.fillStyle = col || '#FFB800';
        c.font = `900 ${k * 1.7}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('?', 0, k * 0.05);
        break;
      case 'pin':
        c.fillStyle = col || '#E8434F';
        c.beginPath(); c.arc(0, -k * 0.2, k * 0.55, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(0, k * 0.9); c.closePath(); c.fill();
        c.fillStyle = '#FFFFFF'; circle(c, 0, -k * 0.2, k * 0.24); c.fill();
        break;
      case 'nudge':
        c.fillStyle = col || '#FFFFFF'; c.strokeStyle = col || '#FFFFFF';
        c.beginPath(); c.moveTo(-k * 0.7, -k * 0.25); c.lineTo(-k * 0.2, -k * 0.25); c.lineTo(k * 0.45, -k * 0.7); c.lineTo(k * 0.45, k * 0.7); c.lineTo(-k * 0.2, k * 0.25); c.lineTo(-k * 0.7, k * 0.25); c.closePath(); c.fill();
        c.beginPath(); c.arc(k * 0.5, 0, k * 0.45, -0.7, 0.7); c.stroke();
        break;
      case 'alert':
        c.fillStyle = col || '#FF7A1A';
        c.beginPath(); c.moveTo(0, -k * 0.85); c.lineTo(k * 0.85, k * 0.7); c.lineTo(-k * 0.85, k * 0.7); c.closePath(); c.fill();
        c.fillStyle = '#FFFFFF'; rr(c, -k * 0.09, -k * 0.35, k * 0.18, k * 0.6, k * 0.08); c.fill(); circle(c, 0, k * 0.45, k * 0.1); c.fill();
        break;
    }
    c.restore();
  }
  R.icon = icon;

  // ---------- people ----------
  function drawHair(c, L, hx, hy, hr, back) {
    c.fillStyle = L.hair;
    const st = L.style;
    if (st === 'bald') { if (back) { circle(c, hx, hy + hr * 0.2, hr * 0.85); c.globalAlpha = 0.25; c.fill(); c.globalAlpha = 1; } return; }
    if (back) { circle(c, hx, hy, hr * 1.02); c.fill(); if (st === 'pony' || st === 'long' || st === 'bun') { circle(c, hx, hy + (st === 'bun' ? -hr * 0.1 : hr * 0.6), hr * (st === 'bun' ? 0.5 : 0.55)); c.fill(); } return; }
    c.beginPath();
    switch (st) {
      case 'long': c.arc(hx, hy - hr * 0.1, hr * 1.08, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(hx + hr * 1.05, hy + hr * 0.95); c.lineTo(hx + hr * 0.6, hy + hr * 0.95); c.lineTo(hx + hr * 0.6, hy); c.lineTo(hx - hr * 0.6, hy); c.lineTo(hx - hr * 0.6, hy + hr * 0.95); c.lineTo(hx - hr * 1.05, hy + hr * 0.95); c.fill(); break;
      case 'bob': c.arc(hx, hy - hr * 0.05, hr * 1.1, Math.PI * 0.9, Math.PI * 2.1); c.lineTo(hx + hr * 1.08, hy + hr * 0.5); c.lineTo(hx + hr * 0.7, hy + hr * 0.5); c.lineTo(hx + hr * 0.7, hy - hr * 0.2); c.lineTo(hx - hr * 0.7, hy - hr * 0.2); c.lineTo(hx - hr * 0.7, hy + hr * 0.5); c.lineTo(hx - hr * 1.08, hy + hr * 0.5); c.fill(); break;
      case 'bun': c.arc(hx, hy - hr * 0.15, hr * 1.02, Math.PI, Math.PI * 2); c.fill(); circle(c, hx, hy - hr * 1.1, hr * 0.45); c.fill(); break;
      case 'pony': c.arc(hx, hy - hr * 0.15, hr * 1.02, Math.PI, Math.PI * 2); c.fill(); circle(c, hx + hr * 0.9, hy + hr * 0.2, hr * 0.38); c.fill(); break;
      case 'curly': for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; circle(c, hx + Math.cos(a) * hr * 0.85, hy - hr * 0.1 + Math.sin(a) * hr * 0.8, hr * 0.38); c.fill(); } break;
      case 'afro': circle(c, hx, hy - hr * 0.35, hr * 1.3); c.fill(); break;
      case 'spiky': for (let i = 0; i < 5; i++) { const a = Math.PI * 1.1 + i * 0.2 * Math.PI; c.beginPath(); c.moveTo(hx + Math.cos(a - 0.3) * hr, hy + Math.sin(a - 0.3) * hr * 0.8); c.lineTo(hx + Math.cos(a) * hr * 1.5, hy + Math.sin(a) * hr * 1.4); c.lineTo(hx + Math.cos(a + 0.3) * hr, hy + Math.sin(a + 0.3) * hr * 0.8); c.fill(); } c.beginPath(); c.arc(hx, hy - hr * 0.1, hr, Math.PI, Math.PI * 2); c.fill(); break;
      default: c.arc(hx, hy - hr * 0.12, hr * 1.04, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    }
  }

  function drawFigure(c, L, px, py, s, o) {
    // o: {walk, phase, sitting, fy, fx, t, id, champion, scale}
    const sc = (o.scale || 1) * s;
    const walking = o.walk;
    const bob = walking ? Math.abs(Math.sin(o.phase)) * 0.06 * sc : Math.sin(o.t * 2 + (o.id || 0)) * 0.012 * sc;
    const back = o.fy < 0;
    const sit = o.sitting ? 0.12 * sc : 0;
    // shadow
    c.fillStyle = 'rgba(26,20,66,0.22)';
    c.beginPath(); c.ellipse(px, py + 0.3 * sc, 0.26 * sc, 0.1 * sc, 0, 0, Math.PI * 2); c.fill();
    // legs
    if (!o.sitting) {
      const sw = walking ? Math.sin(o.phase) * 0.07 * sc : 0;
      c.fillStyle = L.legs || '#22305C';
      rr(c, px - 0.15 * sc, py + 0.06 * sc + sw * 0.5, 0.12 * sc, 0.24 * sc - sw * 0.5, 0.05 * sc); c.fill();
      rr(c, px + 0.03 * sc, py + 0.06 * sc - sw * 0.5, 0.12 * sc, 0.24 * sc + sw * 0.5, 0.05 * sc); c.fill();
    }
    const by = py - 0.18 * sc - bob + sit;
    // arms
    const as = walking ? Math.sin(o.phase) * 0.06 * sc : 0;
    c.fillStyle = L.skin;
    circle(c, px - 0.27 * sc, by + 0.18 * sc + as, 0.065 * sc); c.fill();
    circle(c, px + 0.27 * sc, by + 0.18 * sc - as, 0.065 * sc); c.fill();
    // torso
    c.fillStyle = L.top;
    rr(c, px - 0.24 * sc, by - 0.02 * sc, 0.48 * sc, 0.34 * sc, 0.13 * sc); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.12)'; rr(c, px - 0.24 * sc, by + 0.2 * sc, 0.48 * sc, 0.12 * sc, 0.08 * sc); c.fill();
    if (L.hivis) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(px - 0.24 * sc, by + 0.08 * sc, 0.48 * sc, 0.04 * sc); c.fillRect(px - 0.24 * sc, by + 0.18 * sc, 0.48 * sc, 0.04 * sc); }
    if (L.tie && !back) { c.fillStyle = L.tie; c.beginPath(); c.moveTo(px - 0.04 * sc, by); c.lineTo(px + 0.04 * sc, by); c.lineTo(px + 0.06 * sc, by + 0.22 * sc); c.lineTo(px, by + 0.28 * sc); c.lineTo(px - 0.06 * sc, by + 0.22 * sc); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(px - 0.12 * sc, by - 0.02 * sc); c.lineTo(px, by + 0.06 * sc); c.lineTo(px + 0.12 * sc, by - 0.02 * sc); c.fill(); }
    if (L.top === '#FFFFFF') { c.strokeStyle = '#D6CFE6'; c.lineWidth = 1; rr(c, px - 0.24 * sc, by - 0.02 * sc, 0.48 * sc, 0.34 * sc, 0.13 * sc); c.stroke(); }
    if (o.champion) {
      c.fillStyle = '#FF7A1A'; c.fillRect(px - 0.24 * sc, by + 0.1 * sc, 0.48 * sc, 0.05 * sc);
      if (!back) icon(c, 'star', px + 0.1 * sc, by + 0.06 * sc, 0.09 * sc, '#FFE14D');
    }
    if (L.acc === 'lanyard' && !back) {
      c.strokeStyle = '#FF4F8B'; c.lineWidth = Math.max(1, 0.03 * sc);
      c.beginPath(); c.moveTo(px - 0.08 * sc, by); c.lineTo(px, by + 0.16 * sc); c.lineTo(px + 0.08 * sc, by); c.stroke();
      c.fillStyle = '#FFFFFF'; c.fillRect(px - 0.05 * sc, by + 0.15 * sc, 0.1 * sc, 0.08 * sc);
    }
    if (L.tablet) {
      const tx = px + (o.fx || 1) * 0.2 * sc;
      c.fillStyle = INK; rr(c, tx - 0.12 * sc, by + 0.02 * sc, 0.24 * sc, 0.3 * sc, 0.04 * sc); c.fill();
      c.fillStyle = back ? '#3B3170' : '#7FD3FF'; rr(c, tx - 0.09 * sc, by + 0.05 * sc, 0.18 * sc, 0.24 * sc, 0.03 * sc); c.fill();
    }
    // head
    const hr = 0.2 * sc, hx = px, hy = by - 0.17 * sc;
    if (back) drawHair(c, L, hx, hy, hr, true);
    if (!back || L.style === 'bald') { c.fillStyle = L.skin; circle(c, hx, hy, hr); c.fill(); }
    if (back && L.style === 'bald') { c.fillStyle = L.skin; circle(c, hx, hy, hr); c.fill(); }
    if (!back) {
      drawHair(c, L, hx, hy, hr, false);
      // face
      const look = (o.fx || 1) * 0.03 * sc;
      const blink = Math.sin(o.t * 1.3 + (o.id || 0) * 2.1) > 0.985;
      c.fillStyle = INK;
      if (blink) { c.fillRect(hx - 0.09 * sc + look, hy + 0.02 * sc, 0.06 * sc, 0.015 * sc); c.fillRect(hx + 0.04 * sc + look, hy + 0.02 * sc, 0.06 * sc, 0.015 * sc); }
      else { circle(c, hx - 0.065 * sc + look, hy + 0.03 * sc, 0.03 * sc); c.fill(); circle(c, hx + 0.065 * sc + look, hy + 0.03 * sc, 0.03 * sc); c.fill(); }
      c.fillStyle = 'rgba(255,90,120,0.35)'; circle(c, hx - 0.12 * sc, hy + 0.09 * sc, 0.035 * sc); c.fill(); circle(c, hx + 0.12 * sc, hy + 0.09 * sc, 0.035 * sc); c.fill();
      if (L.acc === 'glasses') {
        c.strokeStyle = INK; c.lineWidth = Math.max(1, 0.025 * sc);
        circle(c, hx - 0.065 * sc + look, hy + 0.03 * sc, 0.055 * sc); c.stroke(); circle(c, hx + 0.065 * sc + look, hy + 0.03 * sc, 0.055 * sc); c.stroke();
      }
    }
    if (L.acc === 'headphones') {
      c.strokeStyle = '#120E2A'; c.lineWidth = Math.max(1.5, 0.05 * sc);
      c.beginPath(); c.arc(hx, hy, hr * 1.12, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.fillStyle = '#FF4F8B'; rr(c, hx - hr * 1.25, hy - hr * 0.2, hr * 0.35, hr * 0.6, hr * 0.12); c.fill(); rr(c, hx + hr * 0.9, hy - hr * 0.2, hr * 0.35, hr * 0.6, hr * 0.12); c.fill();
    }
    if (L.acc === 'beanie') {
      c.fillStyle = '#FF7A1A'; c.beginPath(); c.arc(hx, hy - hr * 0.15, hr * 1.08, Math.PI, Math.PI * 2); c.fill();
      c.fillStyle = '#C24E00'; c.fillRect(hx - hr * 1.08, hy - hr * 0.25, hr * 2.16, hr * 0.25);
    }
    if (o.champion) {
      c.fillStyle = '#14B8A6'; c.beginPath(); c.arc(hx, hy - hr * 0.2, hr * 1.06, Math.PI, Math.PI * 2); c.fill();
      c.fillRect(hx - (back ? 0 : hr * 0.2), hy - hr * 0.3, hr * 1.4 * (o.fx || 1), hr * 0.18);
    }
    return { headY: hy - hr };
  }
  R.drawFigure = drawFigure;

  // ---------- bubbles & text ----------
  function bubbleAt(c, x, y, s, kind, age, dur) {
    const p = clamp(age / 0.25, 0, 1), out = clamp((dur - age) / 0.3, 0, 1);
    const sc = easeOutBack(p) * out;
    if (sc <= 0) return;
    const r = 0.3 * s * sc;
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = 'rgba(26,20,66,0.18)'; c.lineWidth = 1;
    circle(c, x, y, r); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - r * 0.25, y + r * 0.85); c.lineTo(x, y + r * 1.35); c.lineTo(x + r * 0.25, y + r * 0.85); c.fill();
    const map = { mail: 'mail', skim: 'skim', eye: 'eye', phone: 'phone', star: 'star', clap: 'clap', chat: 'chat', pass: 'pass', nopass: 'nopass' };
    icon(c, map[kind] || kind, x, y, r * 0.62);
  }

  function sayAt(c, x, y, s, text, age, dur) {
    const p = clamp(age / 0.2, 0, 1), out = clamp((dur - age) / 0.3, 0, 1);
    if (out <= 0) return;
    const fs = Math.max(10, Math.min(15, s * 0.3));
    c.font = `600 ${fs}px "DM Sans", system-ui, sans-serif`;
    const tw = c.measureText(text).width;
    const w = tw + fs * 1.1, h = fs * 1.7;
    c.save(); c.globalAlpha = out; c.translate(x, y - (1 - easeOut(p)) * 6);
    c.fillStyle = '#FFFFFF'; c.strokeStyle = INK; c.lineWidth = 1.5;
    rr(c, -w / 2, -h, w, h, h / 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-4, -1); c.lineTo(0, 6); c.lineTo(4, -1); c.fill();
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, -h / 2 + 0.5);
    c.restore();
  }

  function floatText(c, f, s, rt) {
    const age = rt - f.t0; if (age > f.dur) return false;
    const p = age / f.dur;
    const x = view.ox + f.x * s, y = view.oy + f.y * s - easeOut(Math.min(1, p * 1.6)) * s * 0.8;
    const base = { s: 0.3, m: 0.36, l: 0.55, xl: 0.75 }[f.size] || 0.36;
    const min = { s: 12, m: 14, l: 20, xl: 26 }[f.size] || 14;
    const max = { s: 16, m: 19, l: 32, xl: 46 }[f.size] || 19;
    const pop = f.size === 'l' || f.size === 'xl' ? easeOutBack(clamp(age / 0.18, 0, 1)) : 1;
    const fs = clamp(s * base, min, max) * pop;
    c.save();
    c.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    c.font = `italic 900 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = Math.max(3, fs * 0.22); c.strokeStyle = INK;
    c.strokeText(f.text, x, y); c.fillStyle = f.col; c.fillText(f.text, x, y);
    c.restore();
    return true;
  }

  // ---------- time of day ----------
  function skyColours(t) {
    const stops = [
      [480, ['#8FC9FF', '#FFE0C2']], [600, ['#5FB4FF', '#BFE5FF']], [840, ['#62B8FF', '#D2ECFF']],
      [930, ['#FFB36B', '#FF8FB1']], [1000, ['#FF6F91', '#FFB36B']], [1050, ['#7A3FC4', '#FF5E8A']],
    ];
    let a = stops[0], b = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) if (t >= stops[i][0] && t <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
    const k = b[0] === a[0] ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    const mix = (h1, h2) => {
      const n1 = parseInt(h1.slice(1), 16), n2 = parseInt(h2.slice(1), 16);
      const ch = (sh) => Math.round(lerp((n1 >> sh) & 255, (n2 >> sh) & 255, k));
      return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
    };
    return [mix(a[1][0], b[1][0]), mix(a[1][1], b[1][1])];
  }
  function tint(t) {
    if (t < 600) return `rgba(80,140,255,${0.07 * clamp(1 - (t - 510) / 90, 0, 1)})`;
    if (t < 900) return null;
    if (t < 1000) return `rgba(255,150,60,${0.1 * (t - 900) / 100})`;
    return `rgba(255,70,140,${0.1 + 0.06 * clamp((t - 1000) / 50, 0, 1)})`;
  }

  function arc(c, x, y, r, frac, col, w) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(frac, 0, 1)); c.stroke();
  }

  function pill(c, x, y, text, s, bg, fg, scale) {
    const fs = clamp(s * 0.34, 11, 20) * (scale || 1);
    c.font = `italic 900 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const w = Math.max(fs * 1.6, c.measureText(text).width + fs * 0.8), h = fs * 1.2;
    c.fillStyle = INK; rr(c, x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3, h); c.fill();
    c.fillStyle = bg; rr(c, x - w / 2, y - h / 2, w, h, h / 2); c.fill();
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + fs * 0.04);
    return h;
  }

  // ---------- main draw ----------
  // W is the world being shown: a live day (OH.Sim.G) or the planning office.
  let staticS = 0;
  const FAMCOL = { rider: '#2F6BFF', elephant: '#FF4F8B', path: '#FF8A1A' };
  R.FAMCOL = FAMCOL;

  R.draw = function (W, ui) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H || 1);
    bg.addColorStop(0, '#120E2A'); bg.addColorStop(1, '#2A1650');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W_ || 1, H || 1);
    if (!W || !W.map) return;
    const map = W.map;
    fit(W);
    const s = view.s, ox = view.ox, oy = view.oy, rt = W.rt || 0, wt = performance.now() / 1000;
    const animating = Math.abs(W.camT.w - W.cam.w) > 0.05;
    const want = Math.min(s, 4096 / (map.w * dpr));
    const key = map.def.rows.join('').length + '|' + want.toFixed(0) + '|' + dpr;
    if (!staticCv || (!animating && key !== staticKey)) { drawStatic(W, want); staticKey = key; staticS = want; }

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    ctx.fillStyle = WALL_TOP; ctx.fillRect(ox, oy, map.w * s, map.h * s);
    ctx.restore();
    ctx.drawImage(staticCv, ox, oy, map.w * s, map.h * s);

    drawWindows(W, s, ox, oy);
    drawDesks(W, s, ox, oy, wt);

    // hotspots from day one (planning and summary)
    if (W.hot) drawHotspots(W, s, ox, oy, wt);
    // yesterday's pins, faint, while today plays
    if (W.ghostPins) for (const p of W.ghostPins) drawPin(ctx, ox + p.x * s, oy + p.y * s, s, W.mode === 'live' ? 0.6 : 0.85, W.mode === 'live' ? 0.22 : 0.45, p.n);
    // slots while planning
    if (W.slots) drawSlots(W, s, ox, oy, wt);

    // placed interventions under people
    const plan = W.plan || [];
    for (const p of plan) drawPlacedFloor(W, p, s, ox, oy, wt);

    // live: rings under people who walked off with an open screen
    const people = (W.people || []).filter((p) => p.present);
    const liveIds = new Set((W.live || []).map((l) => l.e.id));
    for (const e of people) {
      const px = ox + e.x * s, py = oy + e.y * s + s * 0.3;
      ctx.beginPath(); ctx.ellipse(px, py, 0.36 * s, 0.15 * s, 0, 0, Math.PI * 2);
      if (liveIds.has(e.id)) {
        const pulse = 0.5 + 0.5 * Math.sin(wt * 8);
        ctx.fillStyle = `rgba(255,122,26,${0.3 + 0.35 * pulse})`; ctx.fill(); ctx.strokeStyle = '#FF7A1A';
      } else if (e.habit) { ctx.fillStyle = 'rgba(16,178,124,0.4)'; ctx.fill(); ctx.strokeStyle = '#10B27C'; }
      else ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.stroke();
      if (liveIds.has(e.id) && W.mode === 'live') {
        const pulse = (wt * 1.4) % 1;
        ctx.strokeStyle = `rgba(255,122,26,${1 - pulse})`; ctx.lineWidth = Math.max(2, s * 0.06);
        ctx.beginPath(); ctx.ellipse(px, py - s * 0.3, s * (0.5 + pulse * 0.6), s * (0.5 + pulse * 0.6), 0, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // figures sorted by y
    const draws = people.map((e) => ({ y: e.y, e }));
    if (W.champ) draws.push({ y: W.champ.y, ch: true });
    if (W.zoe) draws.push({ y: W.zoe.y, zoe: true });
    for (const p of plan) if (p.k === 'poster' || p.k === 'wall' || p.k === 'huddle') { const sl = slotPos(W, p); if (sl) draws.push({ y: sl.y + 0.2, placed: p }); }
    draws.sort((a, b) => a.y - b.y);
    const heads = [];
    for (const d of draws) {
      if (d.placed) { drawPlacedStanding(W, d.placed, s, ox, oy, wt); continue; }
      if (d.ch) {
        const ch = W.champ;
        const r = drawFigure(ctx, OH.JORDAN.look, ox + ch.x * s, oy + ch.y * s, s, { walk: false, phase: 0, fy: 1, fx: 1, t: wt, id: 99, champion: true, scale: 1.05 });
        heads.push({ x: ox + ch.x * s, y: r.headY, champ: true });
        continue;
      }
      if (d.zoe) {
        const z = W.zoe;
        const r = drawFigure(ctx, OH.ZOE.look, ox + z.x * s, oy + z.y * s, s, { walk: z.moving, phase: z.walkPhase, fy: z.fy, fx: z.fx, t: wt, id: 42, scale: 1.12 });
        heads.push({ x: ox + z.x * s, y: r.headY, zoe: true });
        continue;
      }
      const e = d.e;
      const sitting = e.mode === 'do' && map.ch(Math.floor(e.x), Math.floor(e.y)) !== '.';
      const flash = rt - e.hitFlash < 0.15;
      const r = drawFigure(ctx, e.look, ox + e.x * s, oy + e.y * s, s, { walk: e.mode === 'walk', phase: e.walkPhase, sitting, fy: e.fy, fx: e.fx, t: wt, id: e.id, scale: flash ? 1.08 : 1 });
      heads.push({ x: ox + e.x * s, y: r.headY, e });
    }

    W.fx = (W.fx || []).filter((f) => drawFx(ctx, f, s, rt, W));

    // pins dropped today
    if (W.pins) {
      const byDesk = {};
      for (const p of W.pins) { const k = p.x + ',' + p.y; byDesk[k] = byDesk[k] || { x: p.x, y: p.y, n: 0, born: p.born }; byDesk[k].n++; byDesk[k].born = Math.max(byDesk[k].born, p.born); }
      for (const k in byDesk) { const p = byDesk[k]; drawPin(ctx, ox + p.x * s, oy + p.y * s, s, easeOutBack(clamp((rt - p.born) / 0.4, 0, 1)), 1, p.n); }
    }

    const tn = tint(W.t);
    if (tn) { ctx.fillStyle = tn; ctx.fillRect(ox, oy, map.w * s, map.h * s); }

    // overhead layer
    for (const h of heads) {
      if (h.champ) {
        const ch = W.champ;
        if (ch.say && rt - ch.say.t0 < ch.say.dur) sayAt(ctx, h.x, h.y - s * 0.15, s, ch.say.text, rt - ch.say.t0, ch.say.dur);
        else if (ui && ui.hover === 'champ') nameTag(ctx, h.x, h.y - s * 0.12, s, 'Jordan, Cyber Champion', '#FF4F8B');
        continue;
      }
      if (h.zoe) {
        nameTag(ctx, h.x, h.y - s * 0.14, s, 'Zoë', '#FF2E88');
        continue;
      }
      const e = h.e;
      if (liveIds.has(e.id)) {
        const l = W.live.find((q) => q.e.id === e.id);
        const left = l ? clamp((l.until - W.t) / (l.until - l.t0), 0, 1) : 0;
        const cy = h.y - s * 0.42, R0 = Math.max(16, s * 0.3);
        ctx.fillStyle = INK; circle(ctx, h.x, cy, R0 + 2); ctx.fill();
        ctx.fillStyle = '#FF7A1A'; circle(ctx, h.x, cy, R0); ctx.fill();
        if (W.mode === 'live') arc(ctx, h.x, cy, R0 + 5, left, '#FFE14D', Math.max(3, s * 0.06));
        icon(ctx, 'unlock', h.x, cy + R0 * 0.08, R0 * 0.55, '#FFFFFF');
        if (e.hint && W.mode === 'live') drawHand(ctx, h.x + R0 * 0.9, cy + R0 * 0.9 + Math.sin(wt * 9) * R0 * 0.25, R0 * 1.1);
      } else if (e.habit) {
        ctx.fillStyle = INK; circle(ctx, h.x, h.y - s * 0.3, s * 0.17 + 1.5); ctx.fill();
        ctx.fillStyle = '#10B27C'; circle(ctx, h.x, h.y - s * 0.3, s * 0.17); ctx.fill();
        icon(ctx, 'lock', h.x, h.y - s * 0.31, s * 0.09, '#FFFFFF');
      }
      if (e.bubble && rt - e.bubble.t0 < e.bubble.dur) bubbleAt(ctx, h.x + s * 0.42, h.y - s * 0.55, s, e.bubble.icon, rt - e.bubble.t0, e.bubble.dur);
      if (e.say && rt - e.say.t0 < e.say.dur) sayAt(ctx, h.x, h.y - s * 0.78, s, e.say.text, rt - e.say.t0, e.say.dur);
      else if (ui && ui.hover === e.id) nameTag(ctx, h.x, h.y - s * 0.7, s, e.first + ', ' + (e.P ? e.P.A.label : ''), '#2F6BFF');
    }
    W.floats = (W.floats || []).filter((f) => floatText(ctx, f, s, rt));

    // arrows to open screens out of view
    if (ui && ui.hoverLabel) hoverLabel(ui.hoverLabel);
  };

  function drawHand(c, x, y, r) {
    c.save(); c.translate(x, y); c.rotate(-0.5);
    c.fillStyle = '#FFFFFF'; c.strokeStyle = INK; c.lineWidth = Math.max(2, r * 0.12); c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-r * 0.12, -r * 0.75); c.quadraticCurveTo(0, -r * 0.9, r * 0.12, -r * 0.75); c.lineTo(r * 0.12, -r * 0.1);
    c.lineTo(r * 0.42, -r * 0.05); c.quadraticCurveTo(r * 0.55, 0, r * 0.5, r * 0.2); c.lineTo(r * 0.38, r * 0.6);
    c.lineTo(-r * 0.3, r * 0.6); c.lineTo(-r * 0.42, r * 0.05); c.quadraticCurveTo(-r * 0.4, -r * 0.12, -r * 0.12, -r * 0.05); c.closePath();
    c.fill(); c.stroke();
    c.restore();
  }
  function hoverLabel(hl) {
    const x = view.ox + hl.x * view.s, y = view.oy + hl.y * view.s;
    nameTag(ctx, x, y - view.s * 0.45, view.s, hl.text, hl.col || '#2F6BFF');
  }

  function edgeArrow(px, py, wt) {
    const a = R.area || { x: 0, y: 0, w: W_, h: H };
    const m = 30;
    if (px >= a.x + m && px <= a.x + a.w - m && py >= a.y + m && py <= a.y + a.h - m) return;
    const cx = clamp(px, a.x + m, a.x + a.w - m), cy = clamp(py, a.y + m, a.y + a.h - m);
    const ang = Math.atan2(py - cy, px - cx);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    const b = Math.sin(wt * 8) * 3;
    ctx.fillStyle = '#FF7A1A'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14 + b, 0); ctx.lineTo(-8 + b, -12); ctx.lineTo(-8 + b, 12); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  }

  function drawWindows(W, s, ox, oy) {
    const map = W.map;
    const sky = skyColours(W.t);
    const g = ctx.createLinearGradient(0, oy, 0, oy + s * 0.62);
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    for (let x = 1; x < map.w - 1; x++) {
      if (map.ch(x, 0) !== '#') continue;
      const X = ox + x * s, Y = oy;
      ctx.fillStyle = g; ctx.fillRect(X + s * 0.06, Y + s * 0.1, s * 0.88, s * 0.5);
      ctx.fillStyle = 'rgba(42,34,96,0.55)';
      const hgt = [0.22, 0.34, 0.18, 0.28, 0.4, 0.2, 0.3][x % 7];
      ctx.fillRect(X + s * 0.15, Y + s * (0.6 - hgt), s * 0.3, s * hgt);
      ctx.fillRect(X + s * 0.55, Y + s * (0.6 - hgt * 0.6), s * 0.25, s * hgt * 0.6);
      if (x % 5 === 2) {
        ctx.strokeStyle = 'rgba(42,34,96,0.7)'; ctx.lineWidth = Math.max(1, s * 0.04);
        ctx.beginPath(); ctx.moveTo(X + s * 0.5, Y + s * 0.6); ctx.quadraticCurveTo(X + s * 0.55, Y + s * 0.35, X + s * 0.5, Y + s * 0.2); ctx.stroke();
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X + s * 0.5, Y + s * 0.2); ctx.quadraticCurveTo(X + s * (0.5 + (i - 1.5) * 0.15), Y + s * 0.1, X + s * (0.5 + (i - 1.5) * 0.25), Y + s * 0.3); ctx.stroke(); }
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X + s * 0.1, Y + s * 0.12, s * 0.06, s * 0.44);
    }
  }

  function drawDesks(W, s, ox, oy, wt) {
    for (const d of W.map.desks) {
      if (d.owner == null) continue;
      const mx = ox + (d.x + 0.5) * s, my = oy + (d.y + (d.side < 0 ? 0.62 : 0.38)) * s;
      const mw = s * 0.62, mh = s * 0.3;
      ctx.fillStyle = '#2D2F45'; rr(ctx, mx - mw / 2, my - mh / 2, mw, mh, s * 0.05); ctx.fill();
      const st = d.screen;
      const scr = { active: '#4FA8FF', locked: '#231C55', unlocked: '#FFB04D', off: '#33395C' }[st] || '#33395C';
      ctx.fillStyle = scr; rr(ctx, mx - mw / 2 + s * 0.04, my - mh / 2 + s * 0.04, mw - s * 0.08, mh - s * 0.08, s * 0.03); ctx.fill();
      if (st === 'active' || st === 'unlocked') {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(mx - mw * 0.35, my - mh * 0.15, mw * 0.4, Math.max(1, s * 0.03));
        ctx.fillRect(mx - mw * 0.35, my + mh * 0.05, mw * 0.25, Math.max(1, s * 0.03));
      }
      if (st === 'locked') icon(ctx, 'lock', mx, my, s * 0.1, '#7CF2C4');
      if (st === 'unlocked') {
        const pulse = 0.5 + 0.5 * Math.sin(wt * 8);
        ctx.strokeStyle = `rgba(255,122,26,${0.55 + 0.45 * pulse})`; ctx.lineWidth = Math.max(2, s * 0.06);
        rr(ctx, mx - mw / 2 - s * 0.06, my - mh / 2 - s * 0.06, mw + s * 0.12, mh + s * 0.12, s * 0.08); ctx.stroke();
      }
      const ky = oy + (d.y + (d.side < 0 ? 0.25 : 0.75)) * s;
      ctx.fillStyle = '#E6E1F2'; rr(ctx, mx - s * 0.2, ky - s * 0.06, s * 0.4, s * 0.12, s * 0.03); ctx.fill();
    }
  }

  function drawPin(c, x, y, s, k, alpha, n) {
    if (k <= 0) return;
    c.save(); c.globalAlpha = alpha; c.translate(x, y - s * 0.55); c.scale(k, k);
    const r = Math.max(9, s * 0.2);
    c.fillStyle = 'rgba(18,14,42,0.35)'; c.beginPath(); c.ellipse(0, r * 2.7, r * 0.6, r * 0.25, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#E8434F'; c.strokeStyle = INK; c.lineWidth = Math.max(2, r * 0.18);
    c.beginPath(); c.arc(0, 0, r, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(0, r * 2.6); c.closePath(); c.stroke(); c.fill();
    c.fillStyle = '#FFFFFF'; circle(c, 0, 0, r * 0.5); c.fill();
    if (n > 1) {
      c.fillStyle = INK; c.font = `italic 900 ${r * 0.9}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(n), 0, r * 0.05);
    }
    c.restore();
  }
  R.drawPin = drawPin;

  function drawHotspots(W, s, ox, oy, wt) {
    const hot = W.hot;
    const pulse = 0.5 + 0.5 * Math.sin(wt * 3);
    for (const id in hot.desks) {
      const e = W.L.people[+id], d = e.desk;
      const x = ox + (d.x + 0.5) * s, y = oy + (d.sy + 0.5) * s;
      const n = hot.desks[id];
      const g = ctx.createRadialGradient(x, y, 0, x, y, s * (0.8 + n * 0.15));
      g.addColorStop(0, `rgba(255,122,26,${0.35 + 0.15 * pulse})`); g.addColorStop(1, 'rgba(255,122,26,0)');
      ctx.fillStyle = g; circle(ctx, x, y, s * (0.8 + n * 0.15)); ctx.fill();
    }
    for (const k in hot.dests) {
      const D = W.S.dests[k]; if (!D) continue;
      const n = hot.dests[k];
      const x = ox + D.x * s, y = oy + D.y * s, r = s * (0.6 + n * 0.12);
      ctx.strokeStyle = `rgba(255,122,26,${0.5 + 0.4 * pulse})`; ctx.lineWidth = Math.max(2, s * 0.06); ctx.setLineDash([s * 0.12, s * 0.1]);
      circle(ctx, x, y, r); ctx.stroke(); ctx.setLineDash([]);
      pill(ctx, x, y - r - s * 0.05, D.label + ' ' + n, s, '#FF7A1A', '#FFFFFF', 0.8);
    }
  }

  function slotPos(W, p) { const sl = W.L.slots.find((q) => q.id === p.slot); return sl; }

  function drawSlots(W, s, ox, oy, wt) {
    const taken = new Set((W.plan || []).map((p) => p.slot));
    for (const sl of W.slots) {
      const x = ox + sl.x * s, y = oy + sl.y * s;
      const near = W.near && W.near.id === sl.id;
      if (taken.has(sl.id) && !near) continue;
      if (sl.type === 'desk' && !near) continue; // desks are tapped directly; their pins already mark them
      const r = s * (near ? 0.42 : sl.type === 'desk' ? 0.2 : 0.27) * (near ? 1 : 1 + 0.06 * Math.sin(wt * 3 + sl.x));
      ctx.save();
      ctx.globalAlpha = near ? 1 : 0.9;
      ctx.fillStyle = near ? 'rgba(255,255,255,0.35)' : 'rgba(18,14,42,0.35)';
      circle(ctx, x, y, r); ctx.fill();
      ctx.strokeStyle = near ? '#FFFFFF' : 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, s * (near ? 0.06 : 0.035));
      ctx.setLineDash([s * 0.08, s * 0.07]); ctx.lineDashOffset = -wt * 8; circle(ctx, x, y, r); ctx.stroke(); ctx.setLineDash([]);
      if (!taken.has(sl.id)) {
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.lineCap = 'round';
        const k = r * 0.45;
        ctx.beginPath(); ctx.moveTo(x - k, y); ctx.lineTo(x + k, y); ctx.moveTo(x, y - k); ctx.lineTo(x, y + k); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function glowAge(W, p) { return W.glow && W.glow[p.slot] != null ? (W.rt - W.glow[p.slot]) : 99; }
  function famRing(x, y, r, col, age) {
    if (age > 1.4) return;
    const k = age / 1.4;
    ctx.strokeStyle = col; ctx.globalAlpha = 1 - k; ctx.lineWidth = 4;
    circle(ctx, x, y, r * (0.6 + k * 1.6)); ctx.stroke(); ctx.globalAlpha = 1;
  }

  function drawPlacedFloor(W, p, s, ox, oy, wt) {
    const sl = slotPos(W, p); if (!sl) return;
    const I = OH.INTERVENTIONS[p.k], col = FAMCOL[I.fam];
    const x = ox + sl.x * s, y = oy + sl.y * s;
    const age = glowAge(W, p);
    const born = p.born != null ? clamp((W.rt - p.born) / 0.45, 0, 1) : 1;
    const k = easeOutBack(born);
    if (p.k === 'note') {
      const d = W.map.desks[sl.desk];
      const nx = ox + (d.x + 0.82) * s, ny = oy + (d.y + 0.5) * s;
      ctx.save(); ctx.translate(nx, ny); ctx.rotate(-0.12); ctx.scale(k, k);
      ctx.fillStyle = 'rgba(18,14,42,0.25)'; ctx.fillRect(-s * 0.13, -s * 0.11, s * 0.28, s * 0.26);
      ctx.fillStyle = '#FFE14D'; ctx.fillRect(-s * 0.15, -s * 0.14, s * 0.28, s * 0.26);
      ctx.fillStyle = '#2F6BFF'; ctx.fillRect(-s * 0.1, -s * 0.06, s * 0.18, s * 0.03); ctx.fillRect(-s * 0.1, s * 0.01, s * 0.12, s * 0.03);
      ctx.restore();
      famRing(nx, ny, s * 0.4, col, age);
    } else if (p.k === 'screen') {
      const on = W.mode === 'live' && W.round === p.round;
      const used = W.mode === 'live' ? W.round > p.round : false;
      const w = s * 0.9, h = s * 0.5;
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k); if (used) ctx.globalAlpha = 0.45;
      ctx.fillStyle = INK; rr(ctx, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, s * 0.08); ctx.fill();
      ctx.fillStyle = on || W.mode !== 'live' ? '#2F6BFF' : '#2B2560'; rr(ctx, -w / 2, -h / 2, w, h, s * 0.06); ctx.fill();
      icon(ctx, 'lock', -w * 0.22, 0, s * 0.12, '#FFFFFF');
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-w * 0.02, -h * 0.15, w * 0.32, Math.max(1, s * 0.04)); ctx.fillRect(-w * 0.02, h * 0.05, w * 0.22, Math.max(1, s * 0.04));
      ctx.restore();
      if (on) { ctx.fillStyle = `rgba(47,107,255,${0.1 + 0.06 * Math.sin(wt * 3)})`; circle(ctx, x, y, s * 1.4); ctx.fill(); }
      famRing(x, y, s * 0.5, col, age);
    } else if (p.k === 'autolock') {
      const desks = W.map.desks.filter((d) => d.pod === sl.pod);
      const x1 = Math.min(...desks.map((d) => d.x)), x2 = Math.max(...desks.map((d) => d.x)) + 1;
      const y1 = Math.min(...desks.map((d) => Math.min(d.y, d.sy))), y2 = Math.max(...desks.map((d) => Math.max(d.y, d.sy))) + 1;
      ctx.strokeStyle = age < 1.4 ? '#FFE14D' : 'rgba(255,138,26,0.85)'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.setLineDash([s * 0.12, s * 0.08]);
      rr(ctx, ox + (x1 - 0.1) * s, oy + (y1 + 0.05) * s, (x2 - x1 + 0.2) * s, (y2 - y1 - 0.1) * s, s * 0.2); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
      ctx.fillStyle = INK; circle(ctx, 0, 0, s * 0.3 + 2); ctx.fill();
      ctx.fillStyle = col; circle(ctx, 0, 0, s * 0.3); ctx.fill();
      icon(ctx, 'lock', 0, 0, s * 0.16, '#FFFFFF');
      ctx.restore();
      famRing(x, y, s * 0.4, col, age);
    } else if (p.k === 'champion') {
      const pulse = (wt * 0.5) % 1;
      ctx.fillStyle = 'rgba(255,79,139,0.1)'; circle(ctx, x, y, OH.FX.championR * s); ctx.fill();
      ctx.strokeStyle = `rgba(255,79,139,${0.5 * (1 - pulse)})`; ctx.lineWidth = 3; circle(ctx, x, y, OH.FX.championR * s * pulse); ctx.stroke();
      famRing(x, y, s * 0.6, col, age);
      if (!W.champ) {
        // planning: show Jordan standing there
        drawFigure(ctx, OH.JORDAN.look, x, y, s, { walk: false, phase: 0, fy: 1, fx: 1, t: wt, id: 99, champion: true, scale: 1.05 * k });
      }
    }
  }

  function drawPlacedStanding(W, p, s, ox, oy, wt) {
    const sl = slotPos(W, p); if (!sl) return;
    const I = OH.INTERVENTIONS[p.k], col = FAMCOL[I.fam];
    const x = ox + sl.x * s, y = oy + sl.y * s;
    const age = glowAge(W, p);
    const born = p.born != null ? clamp((W.rt - p.born) / 0.45, 0, 1) : 1;
    const k = easeOutBack(born);
    ctx.save(); ctx.translate(x, y - (1 - born) * s * 0.8); ctx.scale(k, k);
    const lit = age < 1.4 ? 1 - age / 1.4 : 0;
    if (lit) { ctx.fillStyle = `rgba(255,225,77,${0.45 * lit})`; circle(ctx, 0, -s * 0.45, s * (0.6 + lit * 0.3)); ctx.fill(); }
    ctx.fillStyle = 'rgba(26,20,66,0.25)'; ctx.beginPath(); ctx.ellipse(0, s * 0.28, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    if (p.k === 'poster') {
      ctx.fillStyle = '#3B3F6B'; ctx.fillRect(-s * 0.03, -s * 0.2, s * 0.06, s * 0.48);
      ctx.fillStyle = lit ? '#FFE14D' : '#FFFFFF'; rr(ctx, -s * 0.32, -s * 0.78, s * 0.64, s * 0.6, s * 0.08); ctx.fill();
      ctx.fillStyle = col; rr(ctx, -s * 0.26, -s * 0.72, s * 0.52, s * 0.48, s * 0.06); ctx.fill();
      icon(ctx, 'lock', 0, -s * 0.48, s * 0.15, '#FFFFFF');
    } else if (p.k === 'wall') {
      ctx.fillStyle = '#3B3F6B'; ctx.fillRect(-s * 0.3, -s * 0.2, s * 0.05, s * 0.48); ctx.fillRect(s * 0.25, -s * 0.2, s * 0.05, s * 0.48);
      ctx.fillStyle = '#FFFFFF'; rr(ctx, -s * 0.42, -s * 0.85, s * 0.84, s * 0.68, s * 0.08); ctx.fill();
      ctx.fillStyle = col; rr(ctx, -s * 0.42, -s * 0.85, s * 0.84, s * 0.16, s * 0.08); ctx.fill();
      const n = Math.min(12, W.wallStars || 0);
      for (let i = 0; i < Math.max(n, 3); i++) {
        const cx = -s * 0.28 + (i % 4) * s * 0.19, cy = -s * 0.55 + Math.floor(i / 4) * s * 0.16;
        icon(ctx, 'star', cx, cy, s * 0.07, i < n ? '#FFB800' : '#E4E0F2');
      }
    } else if (p.k === 'huddle') {
      ctx.strokeStyle = '#3B3F6B'; ctx.lineWidth = Math.max(2, s * 0.04);
      ctx.beginPath(); ctx.moveTo(-s * 0.25, s * 0.28); ctx.lineTo(0, -s * 0.3); ctx.lineTo(s * 0.25, s * 0.28); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; rr(ctx, -s * 0.32, -s * 0.85, s * 0.64, s * 0.62, s * 0.05); ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(-s * 0.32, -s * 0.85, s * 0.64, s * 0.08);
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.035);
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.4); ctx.lineTo(-s * 0.05, -s * 0.55); ctx.lineTo(s * 0.06, -s * 0.45); ctx.lineTo(s * 0.2, -s * 0.65); ctx.stroke();
    }
    ctx.restore();
  }

  function nameTag(c, x, y, s, text, col) {
    const fs = Math.max(11, Math.min(15, s * 0.28));
    c.font = `700 ${fs}px "DM Sans", system-ui, sans-serif`;
    const w = c.measureText(text).width + fs;
    c.fillStyle = INK; rr(c, x - w / 2, y - fs * 1.5, w, fs * 1.4, fs * 0.7); c.fill();
    c.fillStyle = col; rr(c, x - w / 2 + 2, y - fs * 1.5 + 2, fs * 0.5, fs * 1.4 - 4, fs * 0.3); c.fill();
    c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + fs * 0.15, y - fs * 0.8);
  }

  function drawPoster(c, p, s, rt) {
    const age = rt - p.born;
    const k = easeOutBack(clamp(age / 0.45, 0, 1));
    const cx = view.ox + (p.x + 0.5) * s, cy = view.oy + (p.y + 0.5) * s;
    const drop = (1 - clamp(age / 0.35, 0, 1)) * s * 1.2;
    c.save(); c.translate(cx, cy - drop); c.scale(k, k);
    c.fillStyle = 'rgba(26,20,66,0.25)'; c.beginPath(); c.ellipse(0, s * 0.3, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3B3F6B'; c.fillRect(-s * 0.03, -s * 0.2, s * 0.06, s * 0.5);
    c.fillStyle = '#FFFFFF'; rr(c, -s * 0.34, -s * 0.78, s * 0.68, s * 0.6, s * 0.08); c.fill();
    c.fillStyle = '#FF8A1A'; rr(c, -s * 0.28, -s * 0.72, s * 0.56, s * 0.48, s * 0.06); c.fill();
    icon(c, 'lock', 0, -s * 0.48, s * 0.17, '#FFFFFF');
    c.restore();
  }

  function burst(c, x, y, s, age, dur, cols, n, spread) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + i * 0.3, sp = 0.7 + (i % 4) * 0.2;
      const d = easeOut(clamp(age / dur, 0, 1)) * s * spread * sp;
      c.fillStyle = cols[i % cols.length];
      c.globalAlpha = 1 - age / dur;
      circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, s * 0.07 * (1 - age / dur) + 1); c.fill();
    }
    c.globalAlpha = 1;
  }

  function drawFx(c, f, s, rt, G) {
    const age = rt - f.t0 - (f.delay || 0);
    if (age < 0) return true;
    const x = view.ox + f.x * s, y = view.oy + f.y * s;
    switch (f.type) {
      case 'ring': {
        const dur = f.dur || 2;
        if (age > dur) return false;
        const maxR = f.small ? s * 1.2 : Math.hypot(G.map.w, G.map.h) * s * 0.6;
        const r = easeOut(age / dur) * maxR;
        c.strokeStyle = `rgba(${f.col || '47,107,255'},${0.7 * (1 - age / dur)})`; c.lineWidth = Math.max(3, s * 0.14);
        circle(c, x, y, r); c.stroke();
        return true;
      }
      case 'ripple': {
        if (age > 0.7) return false;
        c.strokeStyle = `rgba(${f.col || '47,107,255'},${1 - age / 0.7})`; c.lineWidth = 3;
        circle(c, x, y, (f.r || 2) * s * easeOut(age / 0.7)); c.stroke();
        return true;
      }
      case 'lock': case 'report': {
        const dur = f.small ? 0.8 : 1.1;
        if (age > dur) return false;
        const k = easeOutBack(clamp(age / 0.3, 0, 1)) * (f.small ? 0.7 : 1);
        c.save(); c.globalAlpha = age > dur - 0.3 ? (dur - age) / 0.3 : 1;
        c.fillStyle = 'rgba(16,178,124,0.3)'; circle(c, x, y, s * 0.45 * k + age * s * 0.4); c.fill();
        icon(c, f.type === 'report' ? 'shield' : 'lock', x, y - age * s * 0.5, s * 0.28 * k, '#10B27C');
        c.restore();
        return true;
      }
      case 'unlock': {
        if (age > 0.6) return false;
        c.strokeStyle = `rgba(255,122,26,${1 - age / 0.6})`; c.lineWidth = 4;
        circle(c, x, y, s * (0.3 + age * 1.6)); c.stroke();
        return true;
      }
      case 'miss': {
        if (age > 0.9) return false;
        c.save(); c.globalAlpha = 1 - age / 0.9; c.strokeStyle = '#FF5E7A'; c.lineWidth = Math.max(3, s * 0.1); c.lineCap = 'round';
        const r = s * 0.3;
        c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke();
        c.restore();
        return true;
      }
      case 'catch': {
        if (age > 0.6) return false;
        c.strokeStyle = `rgba(255,255,255,${1 - age / 0.6})`; c.lineWidth = Math.max(3, s * 0.1);
        circle(c, x, y - s * 0.2, s * (0.3 + age * 2)); c.stroke();
        burst(c, x, y - s * 0.2, s, age, 0.6, ['#FFFFFF', '#FFB04D', '#FF4F8B'], 10, 1.2);
        return true;
      }
      case 'habit': {
        // a compact celebration: it should feel good without hiding the board
        const dur = 1.1;
        if (age > dur) return false;
        c.save();
        c.translate(x, y - s * 0.3);
        c.rotate(age * 1.5);
        c.globalAlpha = 0.55 * (1 - age / dur);
        c.fillStyle = '#3DF5B0';
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * 0.08, s * (0.5 + age * 0.8)); c.lineTo(s * 0.08, s * (0.5 + age * 0.8)); c.fill();
        }
        c.restore();
        burst(c, x, y - s * 0.3, s, age, dur, ['#3DF5B0', '#FFE14D', '#FF4F8B', '#FFFFFF'], 12, 1.1);
        return true;
      }
      case 'phishIn': {
        if (age > 0.7) return false;
        const k = easeOutBack(clamp(age / 0.5, 0, 1));
        icon(c, 'phish', x + s * 0.35, y - s * 0.4 - (1 - k) * s * 4, s * 0.3);
        return true;
      }
      case 'click': {
        if (age > 1.2) return false;
        burst(c, x, y, s, age, 1.2, ['#E8434F', '#FF7A1A'], 14, 1.4);
        icon(c, 'alert', x, y - s * 0.6, s * 0.3, '#E8434F');
        return true;
      }
      case 'challenge': {
        if (age > 1.2) return false;
        c.strokeStyle = `rgba(255,214,10,${1 - age / 1.2})`; c.lineWidth = 5;
        circle(c, x, y, 4.5 * s * easeOut(age / 1.2)); c.stroke();
        burst(c, x, y - s * 0.3, s, age, 1.2, ['#FFD60A', '#FFFFFF'], 16, 2);
        return true;
      }
      case 'beam': {
        // a line from the intervention that worked to the person it helped
        const dur = 1.1; if (age > dur || !f.from) return age <= dur;
        const fx2 = view.ox + f.from.x * s, fy2 = view.oy + f.from.y * s;
        const col = R.FAMCOL[f.fam] || '#FFE14D';
        const k = clamp(age / 0.35, 0, 1);
        c.save(); c.globalAlpha = 1 - age / dur; c.strokeStyle = col; c.lineWidth = Math.max(3, s * 0.08); c.lineCap = 'round';
        c.setLineDash([s * 0.15, s * 0.12]); c.lineDashOffset = -age * s * 2;
        c.beginPath(); c.moveTo(fx2, fy2); c.lineTo(lerp(fx2, x, k), lerp(fy2, y, k)); c.stroke(); c.setLineDash([]);
        c.fillStyle = col; circle(c, lerp(fx2, x, k), lerp(fy2, y, k), s * 0.12); c.fill();
        c.restore();
        return true;
      }
      case 'coin': {
        if (age > 1.1) return false;
        const k = easeOut(clamp(age / 1.1, 0, 1));
        const yy = y - k * s * 1.1, sc = easeOutBack(clamp(age / 0.25, 0, 1));
        c.save(); c.globalAlpha = age > 0.8 ? (1.1 - age) / 0.3 : 1;
        const r = Math.max(9, s * 0.2) * sc;
        c.fillStyle = '#C98A00'; circle(c, x, yy + 2, r); c.fill();
        c.fillStyle = '#FFB800'; circle(c, x, yy, r); c.fill();
        c.strokeStyle = '#FFE08A'; c.lineWidth = Math.max(1.5, r * 0.18); circle(c, x, yy, r * 0.55); c.stroke();
        const fs = Math.max(13, s * 0.3);
        c.font = `italic 900 ${fs}px "Barlow Condensed", sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.lineWidth = Math.max(3, fs * 0.22); c.strokeStyle = INK; c.lineJoin = 'round';
        c.strokeText('+' + f.n, x + r * 1.2, yy); c.fillStyle = '#FFE14D'; c.fillText('+' + f.n, x + r * 1.2, yy);
        c.restore();
        return true;
      }
      case 'coinSpend': {
        if (age > 0.9) return false;
        const fs = Math.max(14, s * 0.32);
        c.save(); c.globalAlpha = 1 - age / 0.9;
        c.font = `italic 900 ${fs}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = Math.max(3, fs * 0.22); c.strokeStyle = INK; c.lineJoin = 'round';
        const yy = y - easeOut(age / 0.9) * s * 0.6;
        c.strokeText('-' + f.n, x, yy); c.fillStyle = '#FFC48A'; c.fillText('-' + f.n, x, yy);
        c.restore();
        return true;
      }
      case 'badge': {
        // the icon of whatever just worked, over the person it helped
        if (age > 1.2) return false;
        const D = OH.INTERVENTIONS[f.k]; if (!D) return false;
        const sc = easeOutBack(clamp(age / 0.25, 0, 1));
        const yy = y - s * 1.25 - easeOut(age / 1.2) * s * 0.3;
        const r = Math.max(12, s * 0.26) * sc;
        c.save(); c.globalAlpha = age > 0.9 ? (1.2 - age) / 0.3 : 1;
        c.fillStyle = INK; circle(c, x, yy, r + 2.5); c.fill();
        c.fillStyle = R.FAMCOL[D.fam]; circle(c, x, yy, r); c.fill();
        const ic = { poster: 'lock', screen: 'eye', note: 'mail', autolock: 'lock', champion: 'star', wall: 'clap', huddle: 'chat', nudges: 'nudge' }[f.k] || 'lock';
        icon(c, ic, x, yy, r * 0.55, '#FFFFFF');
        c.restore();
        return true;
      }
      case 'pin': {
        if (age > 0.7) return false;
        c.strokeStyle = `rgba(232,67,79,${1 - age / 0.7})`; c.lineWidth = 4;
        circle(c, x, y, s * (0.3 + age * 2)); c.stroke();
        return true;
      }
      case 'autolock': {
        if (age > 1) return false;
        const k = easeOutBack(clamp(age / 0.3, 0, 1));
        c.save(); c.globalAlpha = age > 0.7 ? (1 - age) / 0.3 : 1;
        c.fillStyle = 'rgba(255,138,26,0.3)'; circle(c, x, y, s * 0.5 * k + age * s * 0.4); c.fill();
        icon(c, 'lock', x, y - age * s * 0.4, s * 0.26 * k, '#FF8A1A');
        c.restore();
        return true;
      }
      case 'drop': {
        if (age > 0.9) return false;
        c.strokeStyle = `rgba(255,138,26,${1 - age / 0.9})`; c.lineWidth = 3;
        circle(c, x, y, s * (0.3 + age * 2.4)); c.stroke();
        return true;
      }
    }
    return false;
  }

  R.portrait = function (canvas, look, champion) {
    const c = canvas.getContext('2d');
    const d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = 64 * d; canvas.height = 64 * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, 64, 64);
    drawFigure(c, look, 32, 38, 54, { walk: false, phase: 0, fy: 1, fx: 1, t: 0, id: 1, champion });
  };
})();
