/* OFFICE HOURS: everything drawn on the canvas */
(function () {
  const OH = window.OH;
  const { clamp, lerp, easeOut, easeOutBack } = OH;
  const R = (OH.R = {});

  const INK = '#120E2A';
  const NAVY = '#1A1442';
  const WALL_TOP = '#2D2470';
  const WALL_FRONT = '#1A1442';

  let cv, ctx, dpr = 1, W = 0, H = 0;
  let view = { ox: 0, oy: 0, s: 32 };
  let staticCv = null, staticKey = '';
  R.pointer = null; // {x,y} world coords while hovering

  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); };
  R.resize = function (w, h, area) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = w; H = h;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    R.area = area;
    staticKey = '';
  };
  R.view = () => view;
  R.toWorld = (px, py) => ({ x: (px - view.ox) / view.s, y: (py - view.oy) / view.s });

  function fit(map) {
    const a = R.area || { x: 0, y: 0, w: W, h: H };
    const s = Math.max(8, Math.min(a.w / map.w, a.h / map.h));
    view = { s, ox: Math.round(a.x + (a.w - map.w * s) / 2), oy: Math.round(a.y + (a.h - map.h * s) / 2) };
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

  function drawStatic(G) {
    const map = G.map, s = view.s, L = G.L, pal = L.palette;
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
    // meeting room screen
    if (map.def.windowsTop) {
      c.fillStyle = '#0F0C24'; rr(c, 22.6 * s, 0.55 * s, 2.8 * s, 0.32 * s, s * 0.06); c.fill();
      c.fillStyle = '#2F6BFF'; rr(c, 22.7 * s, 0.6 * s, 2.6 * s, 0.22 * s, s * 0.04); c.fill();
    }
    // zone labels
    const labels = map.def.windowsTop
      ? [['KITCHEN', 1.2, 6.65], ['DESKS', 9.2, 9.65], ['MEETING', 21.2, 6.65], ['BREAKOUT', 21.2, 13.6], ['RECEPTION', 2.2, 13.6], ['DOCKING HUB', 14.4, 12.6]]
      : [['LIFTS', 1.3, 2.4], ['SECURITY GATES', 11.2, 7.75], ['CAFÉ', 1.3, 9.7], ['RECEPTION', 21.1, 7.55], ['SEATING', 21.2, 13.6], ['ENTRANCE', 12.3, 13.6]];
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
    const x = view.ox + f.x * s, y = view.oy + f.y * s - easeOut(Math.min(1, p * 1.4)) * s * 0.7;
    const fs = Math.max(11, Math.min(f.big ? 18 : 15, s * (f.big ? 0.38 : 0.32)));
    c.save();
    c.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1;
    c.font = `800 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.strokeStyle = '#FFFFFF'; c.lineJoin = 'round';
    const txt = f.big ? f.text.toUpperCase() : f.text;
    c.strokeText(txt, x, y); c.fillStyle = f.col; c.fillText(txt, x, y);
    c.restore();
    return true;
  }

  // ---------- time of day ----------
  function skyColours(t) {
    const stops = [
      [510, ['#8FC9FF', '#FFE0C2']], [600, ['#5FB4FF', '#BFE5FF']], [840, ['#62B8FF', '#D2ECFF']],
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
    if (t < 600) return `rgba(80,140,255,${0.08 * (1 - (t - 510) / 90)})`;
    if (t < 900) return null;
    if (t < 1000) return `rgba(255,150,60,${0.1 * (t - 900) / 100})`;
    return `rgba(255,70,140,${0.1 + 0.06 * (t - 1000) / 50})`;
  }

  // ---------- main draw ----------
  R.draw = function (G, ui) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#120E2A'; ctx.fillRect(0, 0, W, H);
    if (!G) return;
    const map = G.map;
    fit(map);
    const s = view.s, ox = view.ox, oy = view.oy, rt = G.rt, wt = performance.now() / 1000;
    const key = [G.li, s, W, H, dpr].join('|');
    if (key !== staticKey) { drawStatic(G); staticKey = key; }

    // backdrop glow
    const sky = skyColours(G.t);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#120E2A'); bg.addColorStop(1, '#2A1650');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    ctx.fillStyle = WALL_TOP; ctx.fillRect(ox, oy, map.w * s, map.h * s);
    ctx.restore();
    ctx.drawImage(staticCv, ox, oy, map.w * s, map.h * s);

    // windows along the top wall
    if (map.def.windowsTop) {
      const g = ctx.createLinearGradient(0, oy, 0, oy + s * 0.62);
      g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
      for (let x = 1; x < map.w - 1; x++) {
        const X = ox + x * s, Y = oy;
        ctx.fillStyle = g; ctx.fillRect(X + s * 0.06, Y + s * 0.1, s * 0.88, s * 0.5);
        // skyline
        ctx.fillStyle = 'rgba(42,34,96,0.55)';
        const hgt = [0.22, 0.34, 0.18, 0.28, 0.4, 0.2, 0.3][x % 7];
        ctx.fillRect(X + s * 0.15, Y + s * (0.6 - hgt), s * 0.3, s * hgt);
        ctx.fillRect(X + s * 0.55, Y + s * (0.6 - hgt * 0.6), s * 0.25, s * hgt * 0.6);
        if (x % 5 === 2) { // palm
          ctx.strokeStyle = 'rgba(42,34,96,0.7)'; ctx.lineWidth = Math.max(1, s * 0.04);
          ctx.beginPath(); ctx.moveTo(X + s * 0.5, Y + s * 0.6); ctx.quadraticCurveTo(X + s * 0.55, Y + s * 0.35, X + s * 0.5, Y + s * 0.2); ctx.stroke();
          for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X + s * 0.5, Y + s * 0.2); ctx.quadraticCurveTo(X + s * (0.5 + (i - 1.5) * 0.15), Y + s * 0.1, X + s * (0.5 + (i - 1.5) * 0.25), Y + s * 0.3); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X + s * 0.1, Y + s * 0.12, s * 0.06, s * 0.44);
      }
    }

    // desks
    const nudgeArmed = ui.tool === 'nudge', recogArmed = ui.tool === 'recognition';
    for (const d of map.desks) {
      if (d.owner == null) continue;
      const e = G.people[d.owner];
      const mx = ox + (d.x + 0.5) * s;
      const my = oy + (d.y + (d.side < 0 ? 0.62 : 0.38)) * s;
      const mw = s * 0.62, mh = s * 0.3;
      ctx.fillStyle = '#2D2F45'; rr(ctx, mx - mw / 2, my - mh / 2, mw, mh, s * 0.05); ctx.fill();
      let scr = '#33395C';
      const st = d.screen;
      if (st === 'active') scr = '#4FA8FF';
      if (st === 'locked') scr = '#231C55';
      if (st === 'unlocked') scr = '#FFB04D';
      ctx.fillStyle = scr; rr(ctx, mx - mw / 2 + s * 0.04, my - mh / 2 + s * 0.04, mw - s * 0.08, mh - s * 0.08, s * 0.03); ctx.fill();
      if (st === 'active' || st === 'unlocked') {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(mx - mw * 0.35, my - mh * 0.15, mw * 0.4, Math.max(1, s * 0.03));
        ctx.fillRect(mx - mw * 0.35, my + mh * 0.05, mw * 0.25, Math.max(1, s * 0.03));
      }
      if (st === 'locked') icon(ctx, 'lock', mx, my, s * 0.1, '#7CF2C4');
      // keyboard
      const ky = oy + (d.y + (d.side < 0 ? 0.25 : 0.75)) * s;
      ctx.fillStyle = '#E6E1F2'; rr(ctx, mx - s * 0.2, ky - s * 0.06, s * 0.4, s * 0.12, s * 0.03); ctx.fill();
      if (st === 'unlocked' && G.L.moments.includes('leaveDesk')) {
        const pulse = 0.5 + 0.5 * Math.sin(wt * 6);
        ctx.strokeStyle = `rgba(255,122,26,${0.5 + 0.5 * pulse})`; ctx.lineWidth = Math.max(2, s * 0.06);
        rr(ctx, mx - mw / 2 - s * 0.05, my - mh / 2 - s * 0.05, mw + s * 0.1, mh + s * 0.1, s * 0.08); ctx.stroke();
        icon(ctx, 'alert', mx, oy + (d.y + 0.5) * s - s * (0.55 + 0.06 * pulse), s * 0.22);
      }
      if (e && e.phish) {
        const b = Math.sin(wt * 5 + d.i) * s * 0.05;
        icon(ctx, 'phish', ox + (d.x + 0.8) * s, oy + (d.y + 0.2) * s + b, s * 0.22);
      }
    }

    // posters
    for (const p of G.posters) {
      const cx = ox + (p.x + 0.5) * s, cy = oy + (p.y + 0.5) * s;
      const age = rt - p.born;
      const k = easeOutBack(clamp(age / 0.5, 0, 1));
      const alpha = 0.12 + 0.2 * p.novelty * p.clutter;
      ctx.fillStyle = `rgba(255,79,139,${alpha * 0.6})`;
      circle(ctx, cx, cy, p.radius * s * k); ctx.fill();
      ctx.strokeStyle = `rgba(255,79,139,${0.35 + 0.4 * p.novelty})`; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -wt * 10;
      circle(ctx, cx, cy, p.radius * s * k); ctx.stroke(); ctx.setLineDash([]);
    }

    // champion radius
    const ch = G.champ;
    if (ch && ch.mode === 'stay') {
      const cx = ox + ch.x * s, cy = oy + ch.y * s;
      ctx.fillStyle = 'rgba(20,184,166,0.13)'; circle(ctx, cx, cy, ch.radius * s); ctx.fill();
      for (let i = 0; i < 2; i++) {
        const ph = ((wt * 0.6 + i * 0.5) % 1);
        ctx.strokeStyle = `rgba(20,184,166,${0.6 * (1 - ph)})`; ctx.lineWidth = 3;
        circle(ctx, cx, cy, ch.radius * s * ph); ctx.stroke();
      }
    }

    // state rings
    const people = G.people.filter((p) => p.present);
    for (const e of people) {
      const px = ox + e.x * s, py = oy + e.y * s + s * 0.3;
      const col = OH.STATE_COL[e.state];
      const ad = OH.Sim.adopted(e);
      ctx.beginPath(); ctx.ellipse(px, py, 0.36 * s, 0.15 * s, 0, 0, Math.PI * 2);
      if (ad) { ctx.fillStyle = col + '66'; ctx.fill(); }
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.06); ctx.stroke();
      let hl = null;
      if (nudgeArmed && ((e.desk && e.desk.screen === 'unlocked' && e.mode === 'walk' && G.L.moments.includes('leaveDesk')) || e.phish || (G.L.moments.includes('gate') && e.mode === 'walk' && e.path.slice(0, 7).some((n) => map.ch(n.x, n.y) === 'G')))) hl = '#FF7A1A';
      if (recogArmed && e.lastResult === 'ok' && G.t - e.lastSuccessAt <= 75) hl = '#10B27C';
      if (hl) {
        const pulse = 0.5 + 0.5 * Math.sin(wt * 7);
        ctx.beginPath(); ctx.ellipse(px, py, (0.48 + 0.08 * pulse) * s, (0.22 + 0.04 * pulse) * s, 0, 0, Math.PI * 2);
        ctx.strokeStyle = hl; ctx.lineWidth = Math.max(2, s * 0.08); ctx.stroke();
      }
      if (ui.selected === e.id) {
        ctx.beginPath(); ctx.ellipse(px, py, 0.55 * s, 0.25 * s, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2, s * 0.07); ctx.setLineDash([s * 0.15, s * 0.1]); ctx.lineDashOffset = -wt * 20; ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // figures sorted by y
    const draws = people.map((e) => ({ y: e.y, e }));
    if (ch) draws.push({ y: ch.y, ch: true });
    for (const p of G.posters) draws.push({ y: p.y + 0.5, poster: p });
    draws.sort((a, b) => a.y - b.y);
    const heads = [];
    for (const d of draws) {
      if (d.poster) { drawPoster(ctx, d.poster, s, rt, G); continue; }
      if (d.ch) {
        const r = drawFigure(ctx, { skin: '#B07548', hair: '#1D1717', style: 'short', top: '#14B8A6', acc: 'none', legs: '#22305C' },
          ox + ch.x * s, oy + ch.y * s, s, { walk: ch.mode !== 'stay', phase: ch.walkPhase, fy: ch.mode === 'stay' ? 1 : ch.fy, fx: ch.fx, t: wt, id: 99, champion: true, scale: 1.08 });
        heads.push({ x: ox + ch.x * s, y: r.headY, champ: true });
        continue;
      }
      const e = d.e;
      const sitting = e.mode === 'do' && e.act && ['desk', 'meeting', 'coffee', 'breakout', 'lunch', 'cafe', 'seat'].includes(e.act.type) && G.map.ch(Math.floor(e.x), Math.floor(e.y)) !== '.';
      const r = drawFigure(ctx, e.look, ox + e.x * s, oy + e.y * s, s, { walk: e.mode === 'walk', phase: e.walkPhase, sitting, fy: e.fy, fx: e.fx, t: wt, id: e.id });
      heads.push({ x: ox + e.x * s, y: r.headY, e });
    }

    // effects
    G.fx = G.fx.filter((f) => drawFx(ctx, f, s, rt, G));

    // lighting
    const tn = tint(G.t);
    if (tn) { ctx.fillStyle = tn; ctx.fillRect(ox, oy, map.w * s, map.h * s); }
    if (map.def.windowsTop && G.t > 880) {
      const a = clamp((G.t - 880) / 120, 0, 1) * 0.1;
      ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, map.w * s, map.h * s); ctx.clip();
      ctx.fillStyle = `rgba(255,190,120,${a})`;
      for (let i = 0; i < 5; i++) {
        const x0 = ox + (3 + i * 5.5) * s;
        ctx.beginPath(); ctx.moveTo(x0, oy + s * 0.6); ctx.lineTo(x0 + s * 1.6, oy + s * 0.6); ctx.lineTo(x0 - s * 2.5, oy + map.h * s); ctx.lineTo(x0 - s * 4.5, oy + map.h * s); ctx.fill();
      }
      ctx.restore();
    }

    // overhead layer: bubbles, speech, names
    for (const h of heads) {
      if (h.champ) {
        if (ch.say && rt - ch.say.t0 < ch.say.dur) sayAt(ctx, h.x, h.y - s * 0.15, s, ch.say.text, rt - ch.say.t0, ch.say.dur);
        else nameTag(ctx, h.x, h.y - s * 0.12, s, 'Jordan, Cyber Champion', '#14B8A6');
        continue;
      }
      const e = h.e;
      if (e.bubble && rt - e.bubble.t0 < e.bubble.dur) bubbleAt(ctx, h.x + s * 0.28, h.y - s * 0.25, s, e.bubble.icon, rt - e.bubble.t0, e.bubble.dur);
      if (e.say && rt - e.say.t0 < e.say.dur) sayAt(ctx, h.x, h.y - s * 0.55, s, e.say.text, rt - e.say.t0, e.say.dur);
      if (ui.selected === e.id || ui.hover === e.id) nameTag(ctx, h.x, h.y - s * 0.12, s, e.first, OH.STATE_COL[e.state]);
    }
    G.floats = G.floats.filter((f) => floatText(ctx, f, s, rt));

    // tool preview at pointer
    if (R.pointer && (ui.tool === 'poster' || ui.tool === 'champion')) {
      const T = OH.CFG.TOOLS[ui.tool];
      const px = ox + R.pointer.x * s, py = oy + R.pointer.y * s;
      ctx.strokeStyle = ui.tool === 'poster' ? '#FF4F8B' : '#14B8A6'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      circle(ctx, px, py, T.radius * s); ctx.stroke(); ctx.setLineDash([]);
      const z = map.zoneAt(R.pointer.x, R.pointer.y);
      const label = OH.Sim.zoneName(z);
      nameTag(ctx, px, py - T.radius * s - 6, s, label.charAt(0).toUpperCase() + label.slice(1), ui.tool === 'poster' ? '#FF4F8B' : '#14B8A6');
    }
  };

  function nameTag(c, x, y, s, text, col) {
    const fs = Math.max(10, Math.min(14, s * 0.28));
    c.font = `700 ${fs}px "DM Sans", system-ui, sans-serif`;
    const w = c.measureText(text).width + fs;
    c.fillStyle = INK; rr(c, x - w / 2, y - fs * 1.5, w, fs * 1.4, fs * 0.7); c.fill();
    c.fillStyle = col; rr(c, x - w / 2 + 2, y - fs * 1.5 + 2, fs * 0.5, fs * 1.4 - 4, fs * 0.3); c.fill();
    c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + fs * 0.15, y - fs * 0.8);
  }

  function drawPoster(c, p, s, rt, G) {
    const age = rt - p.born;
    const k = easeOutBack(clamp(age / 0.45, 0, 1));
    const cx = view.ox + (p.x + 0.5) * s, cy = view.oy + (p.y + 0.5) * s;
    const drop = (1 - clamp(age / 0.35, 0, 1)) * s * 1.2;
    c.save(); c.translate(cx, cy - drop);
    c.scale(k, k);
    c.fillStyle = 'rgba(26,20,66,0.25)'; c.beginPath(); c.ellipse(0, s * 0.3, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3B3F6B'; c.fillRect(-s * 0.03, -s * 0.2, s * 0.06, s * 0.5);
    c.fillStyle = '#FFFFFF'; rr(c, -s * 0.34, -s * 0.78, s * 0.68, s * 0.6, s * 0.08); c.fill();
    c.fillStyle = '#FF4F8B'; rr(c, -s * 0.28, -s * 0.72, s * 0.56, s * 0.48, s * 0.06); c.fill();
    const kind = G.L.moments.includes('phish') && !G.L.moments.includes('leaveDesk') ? 'shield' : G.L.moments.includes('gate') ? 'pass' : 'lock';
    if (kind === 'pass') icon(c, 'pass', 0, -s * 0.48, s * 0.17);
    else icon(c, kind, 0, -s * 0.48, s * 0.17, '#FFFFFF');
    c.restore();
  }

  function drawFx(c, f, s, rt, G) {
    const age = rt - f.t0;
    const x = view.ox + f.x * s, y = view.oy + f.y * s;
    switch (f.type) {
      case 'ring': {
        const rate = OH.CFG.RING_SPEED / G.L.secPerGmin * G.speed;
        const r = age * rate * s;
        const maxR = Math.hypot(G.map.w, G.map.h) * s;
        if (r > maxR) return false;
        for (let i = 0; i < 3; i++) {
          const rr2 = r - i * s * 0.9; if (rr2 <= 0) continue;
          c.strokeStyle = `rgba(47,107,255,${0.55 * (1 - r / maxR) * (1 - i * 0.28)})`; c.lineWidth = Math.max(2, s * 0.14 - i * 2);
          circle(c, x, y, rr2); c.stroke();
        }
        if (age < 0.6) { icon(c, 'mail', x, y - age * s, s * 0.4 * easeOutBack(clamp(age / 0.3, 0, 1))); }
        return true;
      }
      case 'lock': case 'report': case 'gateOk': {
        if (age > 1.1) return false;
        const k = easeOutBack(clamp(age / 0.3, 0, 1));
        c.save(); c.globalAlpha = age > 0.8 ? (1.1 - age) / 0.3 : 1;
        c.fillStyle = 'rgba(16,178,124,0.25)'; circle(c, x, y, s * 0.5 * k + age * s * 0.4); c.fill();
        icon(c, f.type === 'report' ? 'shield' : f.type === 'gateOk' ? 'pass' : 'lock', x, y - age * s * 0.5, s * 0.28 * k, '#10B27C');
        c.restore();
        return true;
      }
      case 'unlock': case 'gateNo': {
        if (age > 1.1) return false;
        const k = easeOutBack(clamp(age / 0.3, 0, 1));
        c.save(); c.globalAlpha = age > 0.8 ? (1.1 - age) / 0.3 : 1;
        icon(c, 'alert', x, y - s * 0.6 - age * s * 0.3, s * 0.3 * k);
        c.restore();
        return true;
      }
      case 'click': {
        if (age > 1.3) return false;
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * Math.PI * 2, d = easeOut(clamp(age / 0.7, 0, 1)) * s * 0.9;
          c.fillStyle = i % 2 ? '#E8434F' : '#FF7A1A';
          circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, s * 0.07 * (1 - age / 1.3)); c.fill();
        }
        icon(c, 'alert', x, y - s * 0.6, s * 0.3, '#E8434F');
        return true;
      }
      case 'phishIn': {
        if (age > 0.8) return false;
        const k = easeOutBack(clamp(age / 0.5, 0, 1));
        icon(c, 'phish', x + s * 0.3, y - s * 0.3 - (1 - k) * s * 2, s * 0.3);
        return true;
      }
      case 'levelup': {
        if (age > 1) return false;
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2 + age * 2;
          c.fillStyle = f.col;
          circle(c, x + Math.cos(a) * s * 0.45, y - age * s * 0.9 + Math.sin(a) * s * 0.2, s * 0.06 * (1 - age)); c.fill();
        }
        return true;
      }
      case 'confetti': {
        if (age > 1.6) return false;
        const cols = ['#FF4F8B', '#FFB800', '#14B8A6', '#2F6BFF', '#FF7A1A'];
        for (let i = 0; i < 22; i++) {
          const a = (i * 2.4) % (Math.PI * 2), sp = 0.8 + (i % 5) * 0.25;
          const dx = Math.cos(a) * sp * age * s * 1.6, dy = -Math.abs(Math.sin(a)) * sp * age * s * 2 + age * age * s * 2.2;
          c.save(); c.translate(x + dx, y - s * 0.5 + dy); c.rotate(age * 8 + i);
          c.fillStyle = cols[i % 5]; c.globalAlpha = 1 - age / 1.6; c.fillRect(-s * 0.05, -s * 0.03, s * 0.1, s * 0.06);
          c.restore();
        }
        return true;
      }
      case 'buzz': {
        if (age > 0.6) return false;
        c.strokeStyle = `rgba(255,79,139,${1 - age / 0.6})`; c.lineWidth = 2;
        circle(c, x, y - s * 0.3, s * (0.4 + age * 1.2)); c.stroke();
        return true;
      }
      case 'drop': case 'spark': case 'ripple': case 'poof': {
        if (age > 0.9) return false;
        const col = f.type === 'drop' ? '255,79,139' : f.type === 'poof' ? '120,110,160' : '20,184,166';
        c.strokeStyle = `rgba(${col},${1 - age / 0.9})`; c.lineWidth = 3;
        circle(c, x, y, s * (0.3 + age * 2.2)); c.stroke();
        return true;
      }
    }
    return false;
  }

  // portrait for the side panel
  R.portrait = function (canvas, e) {
    const c = canvas.getContext('2d');
    const d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = 64 * d; canvas.height = 64 * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, 64, 64);
    c.fillStyle = OH.STATE_COL[e.state] + '33'; circle(c, 32, 32, 30); c.fill();
    drawFigure(c, e.look, 32, 36, 52, { walk: false, phase: 0, fy: 1, fx: 1, t: 0, id: e.id });
  };
})();
