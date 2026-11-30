/* OFFICE HOURS: everything drawn on the canvas */
(function () {
  const OH = window.OH;
  const { clamp, lerp, easeOut, easeOutBack } = OH;
  const R = (OH.R = {});

  const INK = '#120E2A';
  
  let cv, ctx, dpr = 1, W_ = 0, H = 0;
  let view = { ox: 0, oy: 0, s: 32 };
  R.pointer = null; // {x,y} world coords while hovering

  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); };
  R.resize = function (w, h, area) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W_ = w; H = h;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    R.area = area;
  };
  R.view = () => view;
  R.ctx2d = () => ctx;
  R.dims = () => ({ w: W_, h: H, dpr });
  R.toWorld = (px, py) => ({ x: (px - view.ox) / view.s, y: (py - view.oy) / (view.s * YK) });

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
    if (o.typing) {
      // hands forward on the keyboard, tapping away
      const tl = Math.max(0, Math.sin(o.t * 17 + (o.id || 0))) * 0.035 * sc, tr = Math.max(0, Math.sin(o.t * 15 + 1.7 + (o.id || 0))) * 0.035 * sc;
      const fwd = back ? -0.05 : 0.08;
      circle(c, px - 0.17 * sc, by + (0.2 + fwd) * sc - tl, 0.065 * sc); c.fill();
      circle(c, px + 0.17 * sc, by + (0.2 + fwd) * sc - tr, 0.065 * sc); c.fill();
    } else if (o.mood === 'happy' && !walking) {
      // a little cheer
      const up = Math.abs(Math.sin(o.t * 8)) * 0.05 * sc;
      circle(c, px - 0.3 * sc, by - 0.02 * sc - up, 0.065 * sc); c.fill();
      circle(c, px + 0.3 * sc, by - 0.02 * sc - up, 0.065 * sc); c.fill();
    } else {
      circle(c, px - 0.27 * sc, by + 0.18 * sc + as, 0.065 * sc); c.fill();
      circle(c, px + 0.27 * sc, by + 0.18 * sc - as, 0.065 * sc); c.fill();
    }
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
      c.fillStyle = o.mood === 'happy' ? 'rgba(255,90,120,0.55)' : 'rgba(255,90,120,0.35)'; circle(c, hx - 0.12 * sc, hy + 0.09 * sc, 0.035 * sc); c.fill(); circle(c, hx + 0.12 * sc, hy + 0.09 * sc, 0.035 * sc); c.fill();
      // mouth and brows show how they feel
      c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = Math.max(1, 0.022 * sc); c.lineCap = 'round';
      const my = hy + 0.11 * sc, mx = hx + look;
      if (o.mood === 'happy') { c.beginPath(); c.arc(mx, my - 0.02 * sc, 0.045 * sc, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
      else if (o.mood === 'worried') {
        c.beginPath(); c.ellipse(mx, my, 0.022 * sc, 0.028 * sc, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.moveTo(hx - 0.1 * sc + look, hy - 0.03 * sc); c.lineTo(hx - 0.04 * sc + look, hy - 0.055 * sc);
        c.moveTo(hx + 0.1 * sc + look, hy - 0.03 * sc); c.lineTo(hx + 0.04 * sc + look, hy - 0.055 * sc); c.stroke();
      } else if (o.mood === 'rush') { c.beginPath(); c.moveTo(mx - 0.03 * sc, my); c.lineTo(mx + 0.03 * sc, my + 0.006 * sc); c.stroke(); }
      else { c.beginPath(); c.arc(mx, my - 0.015 * sc, 0.025 * sc, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); }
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
    const q0 = SC(f.x, f.y, 0), x = q0.x, y = q0.y - easeOut(Math.min(1, p * 1.6)) * s * 0.8;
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
  // The world itself is drawn by OH.Scene in a tilted three-quarter view. Here we add the
  // game layer on top: pins, hotspots, build spots, markers, effects and speech.
  const FAMCOL = { rider: '#2F6BFF', elephant: '#FF4F8B', path: '#FF8A1A' };
  R.FAMCOL = FAMCOL;
  let YK = 1;
  const SC = (x, y, h) => OH.Scene.toScreen(x, y, h || 0);
  // pins sit on the desk top beside the laptop, clear of faces
  function pinPos(W, p) {
    const d = W.map.desks.find((q) => q.x + 0.5 === p.x && q.y + 0.5 === p.y);
    if (!d) return SC(p.x, p.y, 0.6);
    return SC(d.x + 0.2, d.y + (d.side < 0 ? 0.82 : 0.2), 0.5);
  }

  R.draw = function (W, ui) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!W || !W.map) {
      const bg = ctx.createLinearGradient(0, 0, 0, H || 1);
      bg.addColorStop(0, '#120E2A'); bg.addColorStop(1, '#2A1650');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W_ || 1, H || 1);
      return;
    }
    const a = R.area || { x: 0, y: 0, w: W_, h: H };
    const sv = OH.Scene.fit(W.map, a, W.focus);
    view = { ox: sv.ox, oy: sv.oy, s: sv.s };
    YK = OH.Scene.K;
    OH.Scene.draw(ctx, W, W_, H, dpr, ui);
    if (W.compare) return; // the two shapes side by side: the 3D layer draws it all
    const s = view.s, rt = W.rt || 0, wt = performance.now() / 1000;

    if (W.hot) drawHotspots(W, s, wt);
    if (W.preview) drawPreview(W, s, wt);
    if (W.traits) drawTraits(W, s);
    if (W.ghostPins) for (const p of W.ghostPins) { const q = pinPos(W, p); drawPin(ctx, q.x, q.y, s, W.mode === 'live' ? 0.55 : 0.8, W.mode === 'live' ? 0.25 : 0.5, p.n); }
    if (W.pins) {
      const by = {};
      for (const p of W.pins) { const k = p.x + ',' + p.y; by[k] = by[k] || { x: p.x, y: p.y, n: 0, born: p.born }; by[k].n++; by[k].born = Math.max(by[k].born, p.born); }
      for (const k in by) { const p = by[k]; const q = pinPos(W, p); drawPin(ctx, q.x, q.y, s, easeOutBack(clamp((rt - p.born) / 0.4, 0, 1)), 1, p.n); }
    }
    if (W.slots) drawSlots(W, s, wt);

    // overhead: markers, bubbles and speech over people
    const liveIds = new Set((W.live || []).map((l) => l.e.id));
    for (const hd of OH.Scene.heads || []) {
      const it = hd.it, e = it.person;
      if (it.champ) {
        const ch = W.champ;
        if (ch && ch.say && rt - ch.say.t0 < ch.say.dur) sayAt(ctx, hd.x, hd.y - s * 0.12, s, ch.say.text, rt - ch.say.t0, ch.say.dur);
        continue;
      }
      if (it.zoe) { nameTag(ctx, hd.x, hd.y - s * 0.1, s, 'Zoë', '#FF2E88'); continue; }
      if (liveIds.has(e.id)) {
        const l = W.live.find((q) => q.e.id === e.id);
        const left = l && l.until ? clamp((l.until - W.t) / (l.until - l.t0), 0, 1) : 1;
        // with the round's nudge spent, the marker just shows what is happening; it no longer asks for a tap
        const spent = W.mode === 'live' && W.ctx && W.ctx.nudge && W.ctx.nudge.n <= 0;
        const R0 = Math.max(16, s * 0.3) * (spent ? 0.72 : 1), cy = hd.y - R0 - s * 0.1;
        ctx.fillStyle = INK; circle(ctx, hd.x, cy, R0 + 2); ctx.fill();
        ctx.fillStyle = spent ? '#C2602A' : '#FF7A1A'; circle(ctx, hd.x, cy, R0); ctx.fill();
        if (!spent && (W.mode === 'live' || W.mode === 'intro')) arc(ctx, hd.x, cy, R0 + 5, left, '#FFE14D', Math.max(3, s * 0.06));
        icon(ctx, 'unlock', hd.x, cy + R0 * 0.08, R0 * 0.55, '#FFFFFF');
        if (e.hint && !spent) drawHand(ctx, hd.x + R0 * 0.9, cy + R0 * 0.9 + Math.sin(wt * 9) * R0 * 0.25, R0 * 1.1);
      } else if (e.habit && !it.zoe) {
        const r = Math.max(8, s * 0.14);
        ctx.fillStyle = INK; circle(ctx, hd.x, hd.y - r - 2, r + 1.5); ctx.fill();
        ctx.fillStyle = '#10B27C'; circle(ctx, hd.x, hd.y - r - 2, r); ctx.fill();
        icon(ctx, 'lock', hd.x, hd.y - r - 2.5, r * 0.55, '#FFFFFF');
      }
      if (e.bubble && rt - e.bubble.t0 < e.bubble.dur) bubbleAt(ctx, hd.x + s * 0.4, hd.y - s * 0.3, s, e.bubble.icon, rt - e.bubble.t0, e.bubble.dur);
      if (e.say && rt - e.say.t0 < e.say.dur && !liveIds.has(e.id)) sayAt(ctx, hd.x, hd.y - s * 0.45, s, e.say.text, rt - e.say.t0, e.say.dur);
      else if (ui && ui.hover === e.id && e.P) nameTag(ctx, hd.x, hd.y - s * 0.35, s, e.first + ', ' + e.P.A.label, '#2F6BFF');
    }
    W.fx = (W.fx || []).filter((f) => drawFx(ctx, f, s, rt, W));
    W.floats = (W.floats || []).filter((f) => floatText(ctx, f, s, rt));
    if (ui && ui.hoverLabel) { const q = SC(ui.hoverLabel.x, ui.hoverLabel.y, ui.hoverLabel.h || 0.8); nameTag(ctx, q.x, q.y - s * 0.4, s, ui.hoverLabel.text, ui.hoverLabel.col || '#2F6BFF'); }
  };
  R.screenOf = SC;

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

  function drawPin(c, x, y, s, k, alpha, n) {
    if (k <= 0) return;
    c.save(); c.globalAlpha = alpha; c.translate(x, y - s * 0.28); c.scale(k, k);
    const r = Math.max(8, s * 0.12);
    c.fillStyle = '#E8434F'; c.strokeStyle = INK; c.lineWidth = Math.max(2, r * 0.18);
    c.beginPath(); c.arc(0, 0, r, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(0, r * 2.4); c.closePath(); c.stroke(); c.fill();
    c.fillStyle = '#FFFFFF'; circle(c, 0, 0, r * 0.52); c.fill();
    if (n > 1) {
      c.fillStyle = INK; c.font = `italic 900 ${r * 0.9}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(n), 0, r * 0.05);
    }
    c.restore();
  }
  R.drawPin = drawPin;

  function floorEllipse(x, y, rx, ry) { const q = SC(x, y, 0); ctx.beginPath(); ctx.ellipse(q.x, q.y, rx * view.s, ry * view.s * YK, 0, 0, Math.PI * 2); }

  function drawHotspots(W, s, wt) {
    const hot = W.hot;
    const pulse = 0.5 + 0.5 * Math.sin(wt * 3);
    for (const id in hot.desks) {
      const d = W.L.people[+id].desk, n = hot.desks[id];
      if (OH.Scene.ring) { OH.Scene.ring(d.sx + 0.5, d.sy + 0.5, 0.75 + n * 0.16, '#FF7A1A', { glow: 0.45 + 0.2 * pulse }); continue; }
      const q = SC(d.sx + 0.5, d.sy + 0.5, 0);
      const r = s * (0.55 + n * 0.12);
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      g.addColorStop(0, `rgba(255,122,26,${0.4 + 0.15 * pulse})`); g.addColorStop(1, 'rgba(255,122,26,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * YK, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const k in hot.dests) {
      const D = W.S.dests[k]; if (!D) continue;
      const n = hot.dests[k];
      if (OH.Scene.ring) OH.Scene.ring(D.x, D.y, 0.55 + n * 0.1, '#FF7A1A', { dashed: true, width: 0.07, alpha: 0.6 + 0.4 * pulse, fill: 0.12, spin: wt * 0.2 });
      else {
        floorEllipse(D.x, D.y, 0.55 + n * 0.1, 0.55 + n * 0.1);
        ctx.strokeStyle = `rgba(255,122,26,${0.55 + 0.4 * pulse})`; ctx.lineWidth = Math.max(2, s * 0.05); ctx.setLineDash([s * 0.12, s * 0.1]); ctx.stroke(); ctx.setLineDash([]);
      }
      const q = SC(D.x, D.y, 0);
      pill(ctx, q.x, q.y - s * (0.6 + n * 0.1) * YK - s * 0.1, D.label + ' ' + n, s, '#FF7A1A', '#FFFFFF', 0.75);
    }
  }

  // what an option would reach, shown while you choose it
  function drawPreview(W, s, wt) {
    const pv = W.preview, A = OH.Sim.affects(W.L, pv.k, pv.slot);
    const col = FAMCOL[OH.INTERVENTIONS[pv.k].fam];
    if (A.radius && OH.Scene.ring) OH.Scene.ring(A.x, A.y, A.radius, col, { dashed: true, width: 0.07, fill: 0.14, spin: wt * 0.25 });
    else if (A.radius) {
      floorEllipse(A.x, A.y, A.radius, A.radius);
      ctx.fillStyle = col + '22'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, s * 0.05); ctx.setLineDash([s * 0.14, s * 0.1]); ctx.lineDashOffset = -wt * 20; ctx.stroke(); ctx.setLineDash([]);
    }
    const pulse = 0.6 + 0.4 * Math.sin(wt * 6);
    for (const id of A.people) {
      const d = W.L.people[id].desk;
      if (OH.Scene.ring) { OH.Scene.ring(d.sx + 0.5, d.sy + 0.5, 0.42, col, { width: 0.09, alpha: pulse, fill: 0.18 * pulse }); continue; }
      const q = SC(d.sx + 0.5, d.sy + 0.5, 0);
      ctx.strokeStyle = col; ctx.globalAlpha = pulse; ctx.lineWidth = Math.max(3, s * 0.08);
      ctx.beginPath(); ctx.ellipse(q.x, q.y, s * 0.42, s * 0.42 * YK, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }

  // what kind of person sits where, shown while you build
  const TRAIT = { connector: 'chat', focused: 'phone', newbie: 'star', curious: 'eye', stretched: 'alert', steady: 'shield' };
  function drawTraits(W, s) {
    for (const p of W.L.people) {
      const d = p.desk;
      const q = SC(d.x + 0.82, d.y + (d.side < 0 ? 0.25 : 0.78), 0.5);
      const r = Math.max(9, s * 0.13);
      ctx.fillStyle = INK; circle(ctx, q.x, q.y, r + 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; circle(ctx, q.x, q.y, r); ctx.fill();
      icon(ctx, TRAIT[p.ak] || 'chat', q.x, q.y, r * 0.62, '#2F6BFF');
      // whose desk is whose, so a note goes to the right person
      if (s < 34) continue;
      const fs = Math.max(10, Math.min(14, s * 0.2));
      ctx.font = `800 ${fs}px "DM Sans", sans-serif`;
      const tw = ctx.measureText(p.first).width, nx = q.x + r + 4, ny = q.y;
      ctx.fillStyle = 'rgba(18,14,42,0.82)'; rr(ctx, nx, ny - fs * 0.72, tw + 10, fs * 1.45, fs * 0.5); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(p.first, nx + 5, ny + 1);
    }
  }

  function drawSlots(W, s, wt) {
    const taken = new Set((W.plan || []).map((p) => p.slot));
    for (const sl of W.slots) {
      const near = W.near && W.near.id === sl.id;
      if (taken.has(sl.id) && !near) continue;
      if (sl.type === 'desk' && !near) continue; // desks are tapped directly; their pins mark them
      const bob = near ? 0 : Math.sin(wt * 2.2 + sl.x) * 0.04;
      const q = SC(sl.x, sl.y, (sl.h != null ? sl.h : 0.5) + bob);
      const r = Math.max(13, s * (near ? 0.32 : 0.22));
      const onFloor = !sl.wall && sl.type !== 'desk';
      if (onFloor && OH.Scene.ring) OH.Scene.ring(sl.x, sl.y, near ? 0.5 : 0.34, near ? '#FF4F6E' : '#FFFFFF', { width: 0.05, alpha: near ? 1 : 0.85, fill: near ? 0.22 : 0.16 });
      ctx.save();
      if (onFloor) { const f = SC(sl.x, sl.y, 0); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, s * 0.025); ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(q.x, q.y + r * 0.9); ctx.stroke(); }
      ctx.shadowColor = 'rgba(18,14,42,0.4)'; ctx.shadowBlur = r * 0.6; ctx.shadowOffsetY = r * 0.15;
      ctx.fillStyle = '#FFFFFF'; circle(ctx, q.x, q.y, r); ctx.fill();
      ctx.shadowColor = 'transparent';
      if (near) { ctx.strokeStyle = '#FF4F6E'; ctx.lineWidth = Math.max(3, s * 0.06); circle(ctx, q.x, q.y, r + 3); ctx.stroke(); }
      if (!taken.has(sl.id)) {
        ctx.strokeStyle = '#FF4F6E'; ctx.lineWidth = Math.max(3, s * 0.06); ctx.lineCap = 'round';
        const k = r * 0.42;
        ctx.beginPath(); ctx.moveTo(q.x - k, q.y); ctx.lineTo(q.x + k, q.y); ctx.moveTo(q.x, q.y - k); ctx.lineTo(q.x, q.y + k); ctx.stroke();
      }
      ctx.restore();
    }
  }


  function nameTag(c, x, y, s, text, col) {
    const fs = Math.max(11, Math.min(15, s * 0.28));
    c.font = `700 ${fs}px "DM Sans", system-ui, sans-serif`;
    const w = c.measureText(text).width + fs;
    c.fillStyle = INK; rr(c, x - w / 2, y - fs * 1.5, w, fs * 1.4, fs * 0.7); c.fill();
    c.fillStyle = col; rr(c, x - w / 2 + 2, y - fs * 1.5 + 2, fs * 0.5, fs * 1.4 - 4, fs * 0.3); c.fill();
    c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + fs * 0.15, y - fs * 0.8);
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
    const x = view.ox + f.x * s, y = view.oy + f.y * s * YK;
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
        const fx2 = view.ox + f.from.x * s, fy2 = view.oy + f.from.y * s * YK - (f.from.h || 0.5) * s * 0.9;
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
        // pop up, then fly into the wallet in the top bar
        const T = R.coinTarget, popT = 0.3, flyT = 0.55;
        if (age > popT + flyT + 0.05) return false;
        const r0 = Math.max(9, s * 0.2);
        let cx = x, cy = y - s * 0.9 * easeOut(clamp(age / popT, 0, 1)), sc = easeOutBack(clamp(age / 0.2, 0, 1)), label = true;
        if (age > popT && T) {
          const k = clamp((age - popT) / flyT, 0, 1), e2 = k * k;
          const sx = x, sy = y - s * 0.9;
          cx = lerp(sx, T.x, e2); cy = lerp(sy, T.y, e2) - Math.sin(k * Math.PI) * s * 1.2;
          sc = 1 - k * 0.4; label = k < 0.25;
          if (k >= 1 && !f.landed) { f.landed = true; if (R.onCoinLand) R.onCoinLand(); }
        } else if (age > popT && !T) return age < 1.1;
        const r = r0 * sc;
        c.save();
        c.fillStyle = '#C98A00'; circle(c, cx, cy + 2, r); c.fill();
        c.fillStyle = '#FFB800'; circle(c, cx, cy, r); c.fill();
        c.strokeStyle = '#FFE08A'; c.lineWidth = Math.max(1.5, r * 0.18); circle(c, cx, cy, r * 0.55); c.stroke();
        if (label) {
          const fs = Math.max(13, s * 0.3);
          c.font = `italic 900 ${fs}px "Barlow Condensed", sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
          c.lineWidth = Math.max(3, fs * 0.22); c.strokeStyle = INK; c.lineJoin = 'round';
          c.strokeText('+' + f.n, cx + r * 1.2, cy); c.fillStyle = '#FFE14D'; c.fillText('+' + f.n, cx + r * 1.2, cy);
        }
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
        const yy = y - s * 1.7 - easeOut(age / 1.2) * s * 0.3;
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

  R.sayAt = sayAt; R.bubbleAt = bubbleAt; R.nameTag = nameTag;
  R.portrait = function (canvas, look, champion) {
    const c = canvas.getContext('2d');
    const d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = 64 * d; canvas.height = 64 * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, 64, 64);
    drawFigure(c, look, 32, 38, 54, { walk: false, phase: 0, fy: 1, fx: 1, t: 0, id: 1, champion });
  };
})();
