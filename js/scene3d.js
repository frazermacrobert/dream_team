/* OFFICE HOURS: the low-poly 3D office.
   A WebGL scene drawn on its own canvas, underneath the 2D game layer (pins, markers, speech).
   It keeps the same interface as the 2D diorama (OH.Scene), so the game layer, taps and panel
   don't need to know which one is running. If WebGL is missing, the 2D diorama stays in charge. */
(function () {
  const OH = window.OH;
  const THREE = window.THREE;
  if (!THREE || /[?&]flat\b/.test(location.search)) return;
  let ok = false;
  try { const t = document.createElement('canvas'); ok = !!(t.getContext('webgl2') || t.getContext('webgl')); } catch (e) { ok = false; }
  if (!ok) return;

  const { clamp, lerp, easeOutBack } = OH;
  const S2 = OH.Scene;
  const S = (OH.Scene = {});
  S.flat = S2;
  S.is3d = true;
  // a richer sky than the flat version: blue morning, clear midday, magenta and gold by five
  const SKY = [
    [500, ['#4E5BE8', '#8E9BFF', '#FFD6C2']],
    [720, ['#3C74F2', '#7FB2FF', '#DDEBFF']],
    [900, ['#5A49D6', '#C866B8', '#FFB78E']],
    [1020, ['#24165E', '#A2348C', '#FF8A5C']],
  ];
  const hexMix = (h1, h2, k) => { const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16); const ch = (sh) => Math.round(lerp((a >> sh) & 255, (b >> sh) & 255, k)); return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0'); };
  S.skyAt = function (t) {
    let a = SKY[0], b = SKY[SKY.length - 1];
    for (let i = 0; i < SKY.length - 1; i++) if (t >= SKY[i][0] && t <= SKY[i + 1][0]) { a = SKY[i]; b = SKY[i + 1]; break; }
    const k = b[0] === a[0] ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    return a[1].map((c1, i) => hexMix(c1, b[1][i], k));
  };
  S.tintAt = S2.tintAt;

  const INK = '#120E2A';
  const WALLH = 2.3;           // back wall height
  const DESK = 0.62;           // desk top
  const SEAT = 0.4;            // chair seat
  // the camera looks down from the front and a little to the right, like a miniature on a table
  const DIR = new THREE.Vector3(3.6, 13.2, 15.6).normalize();

  // ---------- renderer ----------
  let renderer = null, glCanvas = null, scene = null, cam = null;
  let cw = 0, ch = 0;
  function init() {
    glCanvas = document.createElement('canvas');
    glCanvas.id = 'gl';
    glCanvas.setAttribute('aria-hidden', 'true');
    Object.assign(glCanvas.style, { position: 'absolute', inset: '0', display: 'block', pointerEvents: 'none' });
    const game = document.getElementById('game');
    game.parentNode.insertBefore(glCanvas, game);
    renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    scene = new THREE.Scene();
    cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
    lights();
  }

  // colours are written in sRGB; the renderer works in linear light
  const col = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const matCache = {};
  function mat(hex, o) {
    const key = hex + (o ? JSON.stringify(o) : '');
    if (!o && matCache[key]) return matCache[key];
    const opts = Object.assign({ color: col(hex), roughness: 0.82, metalness: 0 }, o || {});
    if (opts.emissive != null && typeof opts.emissive !== 'object') opts.emissive = col(opts.emissive);
    const m = new THREE.MeshStandardMaterial(opts);
    if (!o) matCache[key] = m;
    return m;
  }
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const SPH = new THREE.SphereGeometry(1, 18, 14);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
  function mesh(geo, m, parent, shadow) {
    const g = new THREE.Mesh(geo, m);
    g.castShadow = shadow !== false; g.receiveShadow = true;
    (parent || scene).add(g);
    return g;
  }
  // a box standing on its base: centre x/z, base y
  function box(parent, w, h, d, m, x, y, z, shadow) {
    const g = mesh(BOX, m, parent, shadow);
    g.scale.set(w, h, d); g.position.set(x, y + h / 2, z);
    return g;
  }
  function cyl(parent, r, h, m, x, y, z, r2) {
    const geo = r2 != null ? new THREE.CylinderGeometry(r, r2, 1, 14) : CYL;
    const g = mesh(geo, m, parent);
    g.scale.set(r2 != null ? 1 : r, h, r2 != null ? 1 : r); g.position.set(x, y + h / 2, z);
    return g;
  }
  function ball(parent, r, m, x, y, z) {
    const g = mesh(SPH, m, parent); g.scale.set(r, r, r); g.position.set(x, y, z); return g;
  }
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'); draw(c, w, h);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    t.userData = { cv, c };
    return t;
  }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---------- light ----------
  let hemi, sun, fill;
  function lights() {
    hemi = new THREE.HemisphereLight(col('#FFE9DA'), col('#3A2C7A'), 0.75);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(col('#FFF1DC'), 1.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.5, far: 80 });
    scene.add(sun, sun.target);
    fill = new THREE.DirectionalLight(col('#B9C4FF'), 0.25); // a cool bounce from the front
    scene.add(fill, fill.target);
  }
  function lightFor(t, map) {
    const k = clamp((t - 540) / 480, 0, 1);
    const cx = map.w / 2, cz = map.h / 2;
    // morning from the left and high, late afternoon low from the right and golden
    sun.position.set(cx + lerp(-9, 11, k), lerp(15, 8.5, k), cz + lerp(5, 2.5, k));
    sun.target.position.set(cx, 0, cz);
    sun.color.copy(col(k < 0.55 ? '#FFF3E2' : k < 0.8 ? '#FFD9A8' : '#FFB27A'));
    sun.intensity = lerp(1.75, 2.0, k);
    const R = S.skyAt(t);
    hemi.color.copy(new THREE.Color(R[1]).convertSRGBToLinear().lerp(col('#FFFFFF'), 0.45));
    hemi.intensity = lerp(0.8, 0.62, k);
    fill.position.set(cx - 2, 6, cz + 12); fill.target.position.set(cx, 0, cz);
  }

  // ---------- sky ----------
  let skyTex = null, skyKey = '';
  function sky(t) {
    const key = Math.round(t / 5);
    if (key === skyKey) return;
    skyKey = key;
    const R = S.skyAt(t);
    const draw = (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, R[0]); g.addColorStop(0.6, R[1]); g.addColorStop(1, R[2]);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const k = clamp((t - 540) / 480, 0, 1);
      const sx = w * lerp(0.2, 0.82, k), sy = h * lerp(0.18, 0.5, k);
      const sg = c.createRadialGradient(sx, sy, 0, sx, sy, h * 0.55);
      sg.addColorStop(0, 'rgba(255,230,170,0.75)'); sg.addColorStop(0.25, 'rgba(255,200,140,0.3)'); sg.addColorStop(1, 'rgba(255,190,140,0)');
      c.fillStyle = sg; c.fillRect(0, 0, w, h);
    };
    if (!skyTex) { skyTex = canvasTex(256, 256, draw); scene.background = skyTex; }
    else { draw(skyTex.userData.c, 256, 256); skyTex.needsUpdate = true; }
    // the city far below takes the sky's haze
    for (const w of windows) { const sk = new THREE.Color(R[1]).convertSRGBToLinear().lerp(col('#FFFFFF'), 0.15); w.material.color.copy(sk); w.material.emissive.copy(sk); }
  }

  // ---------- the room, built once per map ----------
  let room = null, roomKey = '', windows = [], city = null;
  const live = { steam: [], plants: [], printer: null, lift: null, pizza: null, clock: null, desks: [], board: null };
  function build(W) {
    const map = W.map;
    if (room) { scene.remove(room); room.traverse((o) => { if (o.geometry && o.geometry !== BOX && o.geometry !== SPH && o.geometry !== CYL) o.geometry.dispose(); }); }
    room = new THREE.Group(); scene.add(room);
    windows = []; live.steam = []; live.plants = []; live.desks = []; live.printer = null; live.lift = null; live.pizza = null;
    const w = map.w, h = map.h;
    const X0 = 0, X1 = w - 0.75, Z0 = 0.7, Z1 = h - 0.75;

    // the slab: a slice of the tower, floating
    box(room, X1 - X0 + 0.3, 0.5, Z1 - Z0 + 0.3, mat('#2A2458'), (X0 + X1) / 2, -0.5, (Z0 + Z1) / 2, false);
    box(room, X1 - X0 + 0.34, 0.06, Z1 - Z0 + 0.34, mat('#5A47A8'), (X0 + X1) / 2, -0.06, (Z0 + Z1) / 2, false);
    // a soft shadow under the slab, so it hovers
    const shTex = canvasTex(128, 64, (c, cw2, ch2) => { const g = c.createRadialGradient(cw2 / 2, ch2 / 2, 0, cw2 / 2, ch2 / 2, cw2 / 2); g.addColorStop(0, 'rgba(18,14,42,0.5)'); g.addColorStop(1, 'rgba(18,14,42,0)'); c.fillStyle = g; c.fillRect(0, 0, cw2, ch2); });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set((X1 - X0) * 1.25, (Z1 - Z0) * 1.6, 1); sh.position.set((X0 + X1) / 2 + 0.6, -3.2, (Z0 + Z1) / 2 + 1.2); room.add(sh);

    // the floor: one painted texture across every walkable tile
    const TP = 64;
    const floorTex = canvasTex(w * TP, h * TP, (c) => paintFloor(c, map, TP, W));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, transparent: false, alphaTest: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0.001, h / 2); floor.receiveShadow = true; room.add(floor);

    // the back wall, with windows onto the sky
    const wallM = mat('#F7ECE4'), lowM = mat('#E6D4E2'), trimM = mat('#FFFFFF');
    box(room, X1 - X0, WALLH, 0.3, wallM, (X0 + X1) / 2, 0, Z0 + 0.15);
    box(room, X1 - X0, 0.12, 0.04, mat('#E4D2E2'), (X0 + X1) / 2, 0, Z0 + 0.31, false); // skirting
    // a navy feature wall behind the desks, so the habit board and the windows pop
    const dz = (map.def && map.def.zones || []).find((z) => z[0] === 'desks');
    if (dz) { const fx1 = dz[1], fx2 = dz[3] + 1; box(room, fx2 - fx1, WALLH - 0.14, 0.02, mat('#2E2A6E'), (fx1 + fx2) / 2, 0.12, Z0 + 0.32, false); }
    const cityTex = canvasTex(256, 128, (c, cw2, ch2) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cw2, ch2);
      const r = OH.rng(77);
      for (let i = 0; i < 22; i++) { const bx = i * 12 - 4 + r() * 6, bw = 10 + r() * 12, bh = 30 + r() * 70; c.fillStyle = `rgba(40,30,110,${0.22 + r() * 0.18})`; c.fillRect(bx, ch2 - bh, bw, bh); c.fillStyle = 'rgba(255,240,200,0.7)'; for (let k = 0; k < 6; k++) if (r() > 0.55) c.fillRect(bx + 2 + (k % 2) * 5, ch2 - bh + 6 + Math.floor(k / 2) * 10, 2, 3); }
    });
    cityTex.wrapS = THREE.RepeatWrapping; cityTex.repeat.set(0.3, 1);
    for (let x = 1; x < w - 1; x++) {
      if ('KCwH'.includes(map.ch(x, 1))) continue;
      const t2 = cityTex.clone(); t2.needsUpdate = true; t2.offset.x = (x * 0.31) % 1;
      const wm = new THREE.MeshStandardMaterial({ color: col('#A9DCFF'), map: t2, emissive: col('#A9DCFF'), emissiveMap: t2, emissiveIntensity: 0.8, roughness: 0.2 });
      const win = mesh(new THREE.PlaneGeometry(0.8, 1.0), wm, room, false); win.position.set(x + 0.5, 1.6, Z0 + 0.336);
      windows.push(win);
      box(room, 0.86, 0.05, 0.08, trimM, x + 0.5, 1.07, Z0 + 0.35, false); // sill
      box(room, 0.86, 0.04, 0.03, trimM, x + 0.5, 2.1, Z0 + 0.34, false); // head
    }
    // kitchen cupboards on the wall
    for (let x = 1; x < w - 1; x++) {
      if (!'KCw'.includes(map.ch(x, 1))) continue;
      box(room, 0.9, 0.5, 0.32, mat('#79BFA1'), x + 0.5, 1.45, Z0 + 0.46);
      box(room, 0.04, 0.4, 0.01, mat('#4E8F74'), x + 0.5, 1.5, Z0 + 0.625, false);
      box(room, 0.9, 0.04, 0.26, mat('#C98B52'), x + 0.5, 1.12, Z0 + 0.43, false);
      const r = OH.rng(x * 13);
      for (let i = 0; i < 3; i++) box(room, 0.12, 0.15, 0.12, mat(['#FF8A3D', '#33CC8C', '#2B59FF', '#FF4F8B'][Math.floor(r() * 4)]), x + 0.22 + i * 0.27, 1.16, Z0 + 0.45);
    }
    // the splashback behind the kitchen counters
    const tiles = canvasTex(64, 32, (c) => { c.fillStyle = '#CFEFE2'; c.fillRect(0, 0, 64, 32); c.fillStyle = '#FFFFFF'; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) c.fillRect(i * 8 + 1, j * 8 + 1, 6, 6); });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    for (let x = 1; x < w - 1; x++) {
      if (!'KC'.includes(map.ch(x, 1)) || x === 1) continue;
      const tm2 = tiles.clone(); tm2.needsUpdate = true; tm2.repeat.set(1.5, 0.6);
      const sp = mesh(new THREE.PlaneGeometry(1, 0.26), new THREE.MeshStandardMaterial({ map: tm2, roughness: 0.4 }), room, false); sp.position.set(x + 0.5, 1.0, Z0 + 0.312);
    }
    // low cut-away side walls and a lip at the front
    let liftZ = null; for (let y = 0; y < h; y++) if (map.ch(0, y) === 'L') liftZ = y;
    for (let y = 1; y < h - 1; y++) if (y !== liftZ) box(room, 0.22, 0.42, 1.0, lowM, X0 + 0.86, 0, y + 0.5);
    box(room, 0.22, 0.42, Z1 - Z0 - 0.3, lowM, X1 - 0.11, 0, (Z0 + Z1) / 2 + 0.15);
    box(room, X1 - X0, 0.22, 0.14, lowM, (X0 + X1) / 2, 0, Z1 - 0.07);


    furniture(W);
    // the clock above the shelf
    const ck = canvasTex(128, 128, () => {});
    const clockM = new THREE.MeshBasicMaterial({ map: ck, transparent: true });
    const clockMesh = mesh(new THREE.CircleGeometry(0.2, 28), clockM, room, false);
    clockMesh.position.set(11.5, 1.85, Z0 + 0.35);
    live.clock = { tex: ck, key: '' };
    // the habit board
    const bt = canvasTex(512, 160, () => {});
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.6 }));
    bm.visible = false; room.add(bm);
    live.board = { tex: bt, mesh: bm, key: '' };
  }

  function paintFloor(c, map, TP, W) {
    const s = TP;
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const chr = map.ch(x, y);
      if (chr === '#') continue;
      const X = x * s, Y = y * s, z = map.zoneAt(x, y);
      if (z === 'kitchen') {
        c.fillStyle = '#EFC898'; c.fillRect(X, Y, s + 1, s + 1);
        c.fillStyle = '#DDAF7A';
        for (let i = 1; i < 4; i++) c.fillRect(X, Y + (s * i) / 4, s, 2);
        c.fillRect(X + ((x + y) % 2 ? s * 0.3 : s * 0.7), Y, 2, s / 4);
        c.fillRect(X + ((x + y) % 2 ? s * 0.8 : s * 0.15), Y + s / 4, 2, s / 4);
        c.fillRect(X + ((x + y) % 2 ? s * 0.45 : s * 0.9), Y + s / 2, 2, s / 4);
      } else if (z === 'desks') {
        c.fillStyle = (x + y) % 2 ? '#D9D6F2' : '#D2CFEE'; c.fillRect(X, Y, s + 1, s + 1);
      } else if (z === 'meeting') {
        c.fillStyle = (x + y) % 2 ? '#7A5CC0' : '#7356B8'; c.fillRect(X, Y, s + 1, s + 1);
      } else {
        c.fillStyle = '#F0E5DA'; c.fillRect(X, Y, s + 1, s + 1);
        const r = OH.rng(x * 31 + y * 7);
        for (let i = 0; i < 9; i++) { c.fillStyle = ['#DCCDB8', '#CDBDE8', '#F7B7C8'][i % 3]; c.fillRect(X + r() * s, Y + r() * s, 3, 3); }
      }
    }
    // the rug under the pod
    const pod = map.desks;
    if (pod.length) {
      const x1 = Math.min(...pod.map((q) => q.x)) - 0.7, x2 = Math.max(...pod.map((q) => q.x)) + 1.7;
      const y1 = Math.min(...pod.map((q) => Math.min(q.y, q.sy))) + 0.1, y2 = Math.max(...pod.map((q) => Math.max(q.y, q.sy))) + 0.95;
      c.fillStyle = '#FFC4D3'; rr(c, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, s * 0.3); c.fill();
      c.strokeStyle = '#FFE3EB'; c.lineWidth = 3; c.setLineDash([8, 6]);
      rr(c, (x1 + 0.12) * s, (y1 + 0.12) * s, (x2 - x1 - 0.24) * s, (y2 - y1 - 0.24) * s, s * 0.24); c.stroke(); c.setLineDash([]);
    }
  }

  // ---------- furniture ----------
  function furniture(W) {
    const map = W.map, seen = new Set();
    const block = (x, y, k) => { let x2 = x, y2 = y; while (map.ch(x2 + 1, y) === k) x2++; while (map.ch(x, y2 + 1) === k) y2++; for (let yy = y; yy <= y2; yy++) for (let xx = x; xx <= x2; xx++) seen.add(xx + ',' + yy); return [x2, y2]; };
    const tableNear = (x, y) => { for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if ('TMD'.includes(map.ch(x + dx, y + dy))) return [dx, dy]; return [0, 1]; };
    const white = mat('#FFFFFF'), soft = mat('#F1ECF7'), inkM = mat('#2A2458'), wood = mat('#D9A56E'), woodD = mat('#8A5C3E');
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const k = map.ch(x, y); if (seen.has(x + ',' + y)) continue;
      if (k === 'g') { // a glass partition running front to back
        const gm = mat('#BFD6FF', { transparent: true, opacity: 0.32, roughness: 0.1 });
        const g = box(room, 0.05, 1.35, 0.98, gm, x + 0.5, 0, y + 0.5, false); g.receiveShadow = false;
        box(room, 0.08, 0.05, 1.0, mat('#2E2A6E'), x + 0.5, 1.35, y + 0.5, false);
        box(room, 0.08, 0.06, 1.0, mat('#2E2A6E'), x + 0.5, 0, y + 0.5, false);
      } else if (k === 'K' || k === 'C') {
        if (x === 1 && k === 'K') { // the fridge
          box(room, 0.86, 1.6, 0.8, white, x + 0.5, 0, y + 0.45);
          box(room, 0.05, 0.3, 0.04, mat('#B9C2E8'), x + 0.82, 1.0, y + 0.86, false);
          box(room, 0.14, 0.14, 0.02, mat('#FF4F8B'), x + 0.35, 1.2, y + 0.86, false);
          box(room, 0.16, 0.12, 0.02, mat('#FFE14D'), x + 0.55, 0.9, y + 0.86, false);
        } else {
          box(room, 1.0, 0.86, 0.8, mat('#79BFA1'), x + 0.5, 0, y + 0.45);
          box(room, 1.02, 0.05, 0.84, mat('#F6F0E8'), x + 0.5, 0.86, y + 0.45, false);
          box(room, 0.3, 0.03, 0.02, mat('#2E2A6E'), x + 0.5, 0.72, y + 0.86, false);
          box(room, 0.98, 0.08, 0.02, mat('#4E8F74'), x + 0.5, 0, y + 0.86, false);
          if (k === 'C') { // the coffee machine, with steam
            box(room, 0.4, 0.46, 0.34, mat('#2D2F45'), x + 0.5, 0.91, y + 0.4);
            ball(room, 0.035, mat('#FF4F5E', { emissive: '#FF4F5E', emissiveIntensity: 1 }), x + 0.62, 1.25, y + 0.58);
            cyl(room, 0.06, 0.1, white, x + 0.5, 0.91, y + 0.6);
            for (let i = 0; i < 4; i++) { const p = ball(room, 0.07, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), x + 0.5, 1.5, y + 0.5); p.castShadow = false; live.steam.push({ m: p, i, x: x + 0.5, z: y + 0.5 }); }
          } else {
            const r = OH.rng(x * 7 + y), kk = Math.floor(r() * 3);
            if (kk === 0) { box(room, 0.4, 0.08, 0.26, mat('#C98B52'), x + 0.5, 0.91, y + 0.45); for (let i = 0; i < 3; i++) ball(room, 0.06, mat(['#FF8A3D', '#FFE14D', '#33CC8C'][i]), x + 0.38 + i * 0.12, 1.03, y + 0.45); }
            if (kk === 1) { box(room, 0.26, 0.3, 0.2, mat('#3B3F6B'), x + 0.5, 0.91, y + 0.4); box(room, 0.27, 0.05, 0.21, mat('#FF4F8B'), x + 0.5, 1.05, y + 0.4, false); }
            if (kk === 2) for (let i = 0; i < 3; i++) cyl(room, 0.055, 0.16, mat(['#FFFFFF', '#2B59FF', '#FF8A3D'][i]), x + 0.32 + i * 0.18, 0.91, y + 0.45);
          }
        }
      } else if (k === 'w') { // water cooler
        box(room, 0.42, 0.85, 0.42, white, x + 0.5, 0, y + 0.55);
        const wb = cyl(room, 0.17, 0.42, mat('#8FCBFF', { transparent: true, opacity: 0.8, roughness: 0.15 }), x + 0.5, 0.85, y + 0.55); wb.castShadow = false;
      } else if (k === 'D') { // the pod as one block, with a coloured divider
        const [x2, y2] = block(x, y, 'D');
        const wd = x2 - x + 1, dd = y2 - y + 1, cx = x + wd / 2, cz = y + dd / 2;
        box(room, wd - 0.04, 0.06, dd - 0.08, mat('#FBFAFF'), cx, DESK - 0.06, cz);
        box(room, wd - 0.3, DESK - 0.06, dd - 0.5, mat('#DCD6F0'), cx, 0, cz); // modesty panel block
        for (const [lx, lz] of [[x + 0.08, y + 0.08], [x2 + 0.92, y + 0.08], [x + 0.08, y2 + 0.92], [x2 + 0.92, y2 + 0.92]]) box(room, 0.06, DESK - 0.06, 0.06, mat('#C9C2E2'), lx, 0, lz);
        box(room, wd - 0.3, 0.22, 0.04, mat(W.S.palette.accent), cx, DESK, cz);
        for (const d of map.desks) if (d.x >= x && d.x <= x2 && d.y >= y && d.y <= y2) live.desks.push(laptop(W, d));
      } else if (k === 'T' || k === 'M') {
        const [x2, y2] = block(x, y, k);
        const kitchen = k === 'T', cx = (x + x2 + 1) / 2, cz = (y + y2 + 1) / 2, tw = x2 - x + 0.84, td = y2 - y + 0.8;
        box(room, tw, 0.07, td, kitchen ? wood : mat('#FFFFFF'), cx, 0.55, cz);
        cyl(room, 0.07, 0.55, kitchen ? woodD : mat('#C9C2E2'), cx, 0, cz);
        cyl(room, 0.28, 0.03, kitchen ? woodD : mat('#C9C2E2'), cx, 0, cz);
        if (kitchen) {
          ball(room, 0.08, white, cx - 0.15, 0.64, cz - 0.5).scale.set(0.12, 0.02, 0.12);
          cyl(room, 0.06, 0.12, mat('#FF4F8B'), cx + 0.15, 0.62, cz + 0.4);
          // pizza, for the lunch twist
          const pz = new THREE.Group(); room.add(pz); pz.visible = false;
          for (let i = 0; i < 3; i++) { box(pz, 0.62, 0.07, 0.62, mat('#E3A04B'), cx + (i - 1) * 0.04, 0.62 + i * 0.07, cz - 0.35 + i * 0.02); }
          const open = new THREE.Group(); pz.add(open);
          box(open, 0.62, 0.02, 0.62, mat('#E8C9A0'), cx, 0.62, cz + 0.45);
          cyl(open, 0.26, 0.03, mat('#F2C14E'), cx, 0.64, cz + 0.45);
          for (let i = 0; i < 6; i++) cyl(open, 0.045, 0.02, mat('#E8434F'), cx + Math.cos(i * 1.1) * 0.15, 0.67, cz + 0.45 + Math.sin(i * 1.1) * 0.13);
          live.pizza = { g: pz, open };
        } else {
          for (let i = 0; i < 2; i++) box(room, 0.3, 0.01, 0.22, mat('#F1ECF7'), cx - 0.2 + i * 0.4, 0.62, cz - 0.2 + i * 0.4, false);
        }
      } else if (k === 's' || k === 'c' || k === 'm') {
        const [dx, dy] = tableNear(x, y);
        const cm = k === 's' ? mat('#3B3F6B') : k === 'm' ? mat('#FFFFFF') : mat('#FF6F9B');
        const g = new THREE.Group(); g.position.set(x + 0.5, 0, y + 0.5); g.rotation.y = Math.atan2(dx, dy); room.add(g);
        box(g, 0.46, 0.07, 0.44, cm, 0, SEAT - 0.07, 0);
        box(g, 0.46, 0.42, 0.07, cm, 0, SEAT, -0.2);
        cyl(g, 0.03, SEAT - 0.07, mat('#22253F'), 0, 0, 0);
        cyl(g, 0.2, 0.03, mat('#22253F'), 0, 0, 0);
      } else if (k === 'P') {
        const pot = cyl(room, 0.2, 0.42, mat('#C9733F'), x + 0.5, 0, y + 0.55, 0.16);
        pot.scale.set(1, 0.42, 1);
        const lg = new THREE.Group(); lg.position.set(x + 0.5, 0.42, y + 0.55); room.add(lg);
        for (let i = 0; i < 4; i++) { const lf = mesh(new THREE.IcosahedronGeometry(1, 0), mat(['#2FA36B', '#3DC07A', '#22895A', '#4FD08A'][i]), lg); lf.scale.set(0.24, 0.34, 0.24); lf.position.set(Math.cos(i * 1.7) * 0.12, 0.3 + i * 0.12, Math.sin(i * 1.7) * 0.1); lf.rotation.set(i, i * 2, 0); }
        live.plants.push({ g: lg, i: x });
      } else if (k === 'H') {
        box(room, 0.84, 1.5, 0.42, mat('#D9A56E'), x + 0.5, 0, y + 0.62);
        const r = OH.rng(x * 17 + y);
        for (let row = 0; row < 3; row++) {
          box(room, 0.78, 0.03, 0.4, mat('#A8693C'), x + 0.5, 0.2 + row * 0.45, y + 0.66, false);
          let xx = x + 0.14;
          while (xx < x + 0.84) { const bw = 0.05 + r() * 0.05, bh = 0.18 + r() * 0.16; box(room, bw, bh, 0.28, mat(['#2B59FF', '#FF4F8B', '#14B8A6', '#FFB800', '#8E5CF7', '#FFFFFF'][Math.floor(r() * 6)]), xx + bw / 2, 0.23 + row * 0.45, y + 0.68, false); xx += bw + 0.015; }
        }
      } else if (k === 'O' || k === 'S') {
        if (map.ch(x - 1, y) === k) continue;
        const [x2] = block(x, y, k); const sw = x2 - x + 0.9, cx = (x + x2 + 1) / 2;
        box(room, sw, 0.36, 0.62, mat('#FF9A4D'), cx, 0, y + 0.58);
        box(room, sw, 0.7, 0.2, mat('#F07A2E'), cx, 0, y + 0.3);
        box(room, 0.18, 0.5, 0.62, mat('#F07A2E'), x + 0.1, 0, y + 0.58); box(room, 0.18, 0.5, 0.62, mat('#F07A2E'), x2 + 0.9, 0, y + 0.58);
        for (let xx = x; xx <= x2; xx++) box(room, 0.78, 0.08, 0.5, mat('#FFC07A'), xx + 0.5, 0.36, y + 0.6, false);
        box(room, 0.3, 0.28, 0.1, mat('#2B59FF'), x + 0.4, 0.42, y + 0.45).rotation.z = 0.2;

      } else if (k === 'p') {
        const g = new THREE.Group(); g.position.set(x + 0.5, 0, y + 0.55); room.add(g);
        box(g, 0.74, 0.6, 0.56, mat('#F1EEF8'), 0, 0, 0);
        box(g, 0.6, 0.06, 0.4, mat('#3B3F6B'), 0, 0.6, 0, false);
        const paper = box(g, 0.4, 0.015, 0.2, white, 0, 0.42, 0.3, false);
        ball(g, 0.03, mat('#33CC8C', { emissive: '#33CC8C', emissiveIntensity: 1 }), 0.28, 0.5, 0.29);
        live.printer = { g, paper, x: x + 0.5, y: y + 0.5 };
      } else if (k === 'L') {
        const g = new THREE.Group(); g.position.set(x + 0.55, 0, y + 0.5); room.add(g);
        box(g, 0.25, 1.75, 1.0, mat('#7C86B8'), -0.35, 0, 0);
        box(g, 0.04, 1.5, 0.84, mat('#FFE9B8', { emissive: '#FFD58A', emissiveIntensity: 0.8 }), -0.21, 0, 0, false);
        const dA = box(g, 0.05, 1.5, 0.42, mat('#C9CFEA', { roughness: 0.35, metalness: 0.3 }), -0.18, 0, -0.21);
        const dB = box(g, 0.05, 1.5, 0.42, mat('#C9CFEA', { roughness: 0.35, metalness: 0.3 }), -0.18, 0, 0.21);
        const lamp = ball(g, 0.05, mat('#FFB800', { emissive: '#FFB800', emissiveIntensity: 1 }), -0.2, 1.64, 0);
        live.lift = { dA, dB, lamp, x: x + 0.5, y: y + 0.5, open: 0 };
      }
    }
  }

  // laptops: the screen faces its owner; from behind, a glowing logo tells you its state
  function laptop(W, d) {
    const up = d.side > 0; // the owner sits in front of the pod, nearer to us
    const g = new THREE.Group(); room.add(g);
    const z = d.y + (up ? 0.72 : 0.28);
    g.position.set(d.x + 0.5, DESK, z);
    g.rotation.y = up ? 0 : Math.PI; // local +z faces the owner
    box(g, 0.48, 0.025, 0.32, mat('#C9CFEA', { roughness: 0.4, metalness: 0.2 }), 0, 0, -0.02);
    const hinge = new THREE.Group(); hinge.position.set(0, 0.02, -0.17); hinge.rotation.x = -0.22; g.add(hinge);
    box(hinge, 0.48, 0.32, 0.02, mat('#B9C2E8', { roughness: 0.4, metalness: 0.2 }), 0, 0, 0);
    const scrM = new THREE.MeshStandardMaterial({ color: col('#33395C'), emissive: col('#000000'), roughness: 0.4 });
    const scr = mesh(new THREE.PlaneGeometry(0.43, 0.27), scrM, hinge, false); scr.position.set(0, 0.16, 0.012);
    const logoM = new THREE.MeshStandardMaterial({ color: col('#9EA6CC'), emissive: col('#000000') });
    const logo = mesh(new THREE.CircleGeometry(0.05, 20), logoM, hinge, false); logo.position.set(0, 0.17, -0.012); logo.rotation.y = Math.PI;
    // the halo when a screen is left open
    const haloM = new THREE.MeshBasicMaterial({ map: glowTex('#FF8A2A'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const halo = new THREE.Sprite(haloM); halo.scale.set(0.9, 0.9, 1); halo.position.set(d.x + 0.5, DESK + 0.25, z); halo.visible = false; room.add(halo);
    return { d, g, scrM, logoM, halo, state: '' };
  }
  const glowCache = {};
  function glowTex(c1) {
    if (glowCache[c1]) return glowCache[c1];
    return (glowCache[c1] = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c1); g.addColorStop(0.35, c1 + '88'); g.addColorStop(1, c1 + '00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
  }
  const SCR = {
    active: ['#5FB0FF', '#3D8BFF', 0.9],
    unlocked: ['#FFB04D', '#FF8A2A', 1.4],
    locked: ['#231C55', '#000000', 0],
    off: ['#33395C', '#000000', 0],
  };
  function laptops(wt) {
    for (const L of live.desks) {
      const st = L.d.screen || 'off';
      const p = SCR[st] || SCR.off;
      if (L.state !== st) {
        L.state = st;
        L.scrM.color.copy(col(p[0])); L.scrM.emissive.copy(col(p[1])); L.scrM.emissiveIntensity = p[2];
        const lc = st === 'locked' ? '#33CC8C' : st === 'off' ? '#9EA6CC' : p[0];
        L.logoM.color.copy(col(lc)); L.logoM.emissive.copy(col(st === 'off' ? '#000000' : lc)); L.logoM.emissiveIntensity = st === 'off' ? 0 : 1.2;
        L.halo.visible = st === 'unlocked';
      }
      if (st === 'unlocked') { const k = 0.6 + 0.4 * Math.sin(wt * 8); L.halo.material.opacity = k; L.scrM.emissiveIntensity = 1 + k; L.logoM.emissiveIntensity = 1 + k; }
    }
  }

  // ---------- people ----------
  const figs = new Map();
  function figure(look, opts) {
    const g = new THREE.Group(); scene.add(g);
    const body = new THREE.Group(); g.add(body);
    const skin = mat(look.skin), top = mat(look.top), legsM = mat(look.legs || '#22305C'), hairM = mat(look.hair || '#1D1717');
    const hipY = 0.38;
    const legs = [-1, 1].map((sd) => { const p = new THREE.Group(); p.position.set(sd * 0.075, hipY, 0); body.add(p); box(p, 0.11, hipY - 0.02, 0.13, legsM, 0, -hipY + 0.02, 0); box(p, 0.12, 0.06, 0.18, mat('#1A1442'), 0, -hipY + 0.0, 0.03); return p; });
    const torso = new THREE.Group(); torso.position.y = hipY; body.add(torso);
    cyl(torso, 0.15, 0.36, top, 0, 0, 0, 0.19);
    ball(torso, 0.15, top, 0, 0.36, 0).scale.set(0.16, 0.06, 0.15);
    if (opts.champion) { cyl(torso, 0.172, 0.05, mat('#FF7A1A'), 0, 0.16, 0, 0.18); }
    if (look.acc === 'lanyard') box(torso, 0.07, 0.09, 0.02, mat('#FFFFFF'), 0, 0.12, 0.17, false);
    if (look.tie) box(torso, 0.05, 0.2, 0.02, mat(look.tie), 0, 0.12, 0.17, false);
    const arms = [-1, 1].map((sd) => { const p = new THREE.Group(); p.position.set(sd * 0.2, 0.33, 0); torso.add(p); const a = cyl(p, 0.045, 0.24, top, 0, -0.24, 0); ball(p, 0.055, skin, 0, -0.28, 0); return p; });
    let tablet = null;
    if (look.tablet) { tablet = box(arms[1], 0.2, 0.26, 0.025, mat('#120E2A'), 0, -0.4, 0.08); tablet.rotation.x = -0.9; box(tablet, 0.85, 0.85, 0.5, mat('#7FD3FF', { emissive: '#4FA8FF', emissiveIntensity: 0.6 }), 0, -0.42, 0.6, false); }
    const head = new THREE.Group(); head.position.y = 0.36 + 0.17; torso.add(head);
    ball(head, 0.165, skin, 0, 0, 0);
    // a face: eyes, cheeks, a little smile
    const eyeM = mat('#120E2A');
    const eyes = [-1, 1].map((sd) => ball(head, 0.024, eyeM, sd * 0.06, 0.02, 0.148));
    for (const sd of [-1, 1]) { const ck = ball(head, 0.03, mat('#FF8FA6'), sd * 0.105, -0.04, 0.125); ck.scale.set(0.03, 0.018, 0.01); }
    if (look.acc === 'glasses') { for (const sd of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 16), eyeM, head, false); r.position.set(sd * 0.06, 0.02, 0.158); } }
    hair(head, look.style, hairM, opts);
    if (look.acc === 'headphones') { const hb = mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 20, Math.PI), mat('#120E2A'), head); hb.position.y = 0.02; for (const sd of [-1, 1]) box(head, 0.05, 0.1, 0.09, mat('#FF4F8B'), sd * 0.17, -0.05, 0); }
    if (look.acc === 'beanie') { const bn = ball(head, 0.175, mat('#FF7A1A'), 0, 0.03, 0); bn.scale.set(0.178, 0.15, 0.178); bn.geometry = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); }
    if (opts.champion) { const cap = mesh(new THREE.SphereGeometry(0.175, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#14B8A6'), head); cap.position.y = 0.02; box(head, 0.2, 0.025, 0.14, mat('#14B8A6'), 0, 0.02, 0.17); }
    // a green ring under people who made it a habit
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 32), new THREE.MeshBasicMaterial({ color: col('#10B27C'), transparent: true, opacity: 0.75, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; ring.visible = false; g.add(ring);
    return { g, body, legs, arms, torso, head, eyes, ring, tablet, yaw: 0, sit: 0, px: null, pz: null, seen: 0 };
  }
  function hair(head, style, m, opts) {
    if (opts.champion) return;
    const cap = (theta, sy) => { const h = mesh(new THREE.SphereGeometry(0.178, 16, 10, 0, Math.PI * 2, 0, theta), m, head); h.position.y = 0.01; h.rotation.x = -0.25; if (sy) h.scale.y = sy; return h; };
    switch (style) {
      case 'bald': return;
      case 'long': cap(Math.PI * 0.55); box(head, 0.3, 0.34, 0.08, m, 0, -0.3, -0.12); break;
      case 'bun': cap(Math.PI * 0.5); ball(head, 0.085, m, 0, 0.17, -0.1); break;
      case 'pony': cap(Math.PI * 0.5); { const p = ball(head, 0.06, m, 0, -0.02, -0.2); p.scale.set(0.06, 0.14, 0.06); } break;
      case 'afro': { const a = ball(head, 0.24, m, 0, 0.06, -0.03); a.scale.set(0.24, 0.21, 0.22); } break;
      case 'curly': for (let i = 0; i < 7; i++) ball(head, 0.075, m, Math.cos(i * 0.9) * 0.12, 0.1 + (i % 2) * 0.04, Math.sin(i * 0.9) * 0.1 - 0.03); break;
      case 'bob': cap(Math.PI * 0.62, 1.05); break;
      case 'spiky': cap(Math.PI * 0.42); for (let i = 0; i < 5; i++) { const s = mesh(new THREE.ConeGeometry(0.05, 0.12, 5), m, head); s.position.set((i - 2) * 0.06, 0.18, -0.02); s.rotation.z = (i - 2) * -0.25; } break;
      default: cap(Math.PI * 0.45);
    }
  }
  const angTo = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  function pose(f, e, x, z, wt, dt, W, extra) {
    const walking = e.mode === 'walk' || (extra && extra.moving);
    const sitting = e.mode === 'do' && e.state === 'desk';
    // which way they face
    let yaw = f.yaw;
    if (f.px != null && walking) { const dx = x - f.px, dz = z - f.pz; if (dx * dx + dz * dz > 1e-6) yaw = Math.atan2(dx, dz); }
    else if (sitting && e.desk) yaw = e.desk.side > 0 ? Math.PI : 0;
    else if (!walking) { const fx = (e.fx || 0) * 0.8, fy = e.fy == null ? 1 : e.fy; yaw = Math.atan2(fx, fy); }
    f.yaw = angTo(f.yaw, yaw, Math.min(1, dt * 10));
    f.px = x; f.pz = z;
    // sitting down and standing up take a moment
    f.sit += ((sitting ? 1 : 0) - f.sit) * Math.min(1, dt * 7);
    f.g.position.set(x, 0, z);
    f.g.rotation.y = f.yaw;
    const ph = e.walkPhase || 0;
    const swing = walking ? Math.sin(ph) * 0.6 : 0;
    const bob = walking ? Math.abs(Math.sin(ph)) * 0.04 : Math.sin(wt * 2 + (e.id || 0)) * 0.006;
    f.body.position.y = bob + f.sit * (SEAT - 0.38 + 0.02);
    // when seated they shuffle back onto the chair
    f.body.position.z = -f.sit * 0.06;
    f.legs[0].rotation.x = swing * (1 - f.sit) - f.sit * 1.5;
    f.legs[1].rotation.x = -swing * (1 - f.sit) - f.sit * 1.5;
    let m = e.mood && e.moodUntil > (W.rt || 0) ? e.mood : null;
    if (!m && e.trip && walking && (e.trip.rush || e.trip.deadline)) m = 'rush';
    if (!m && e.zoeHappy) m = 'happy';
    f.torso.rotation.x = m === 'rush' ? 0.22 : walking ? 0.06 : f.sit * 0.05;
    const typing = sitting && e.desk && e.desk.screen === 'active';
    if (typing && f.sit > 0.6) {
      f.arms[0].rotation.set(-1.1 - Math.max(0, Math.sin(wt * 17 + (e.id || 0))) * 0.15, 0, 0.12);
      f.arms[1].rotation.set(-1.1 - Math.max(0, Math.sin(wt * 15 + 1.7 + (e.id || 0))) * 0.15, 0, -0.12);
    } else if (m === 'happy' && !walking) {
      const up = Math.abs(Math.sin(wt * 8)) * 0.3;
      f.arms[0].rotation.set(0, 0, -2.4 - up); f.arms[1].rotation.set(0, 0, 2.4 + up);
    } else if (f.tablet) {
      f.arms[0].rotation.set(-swing * 0.8, 0, -0.08); f.arms[1].rotation.set(-0.9, 0, -0.15);
    } else {
      f.arms[0].rotation.set(-swing * 0.8, 0, -0.08); f.arms[1].rotation.set(swing * 0.8, 0, 0.08);
    }
    // worried people look down; blinking now and then
    f.head.rotation.x = m === 'worried' ? 0.25 : typing ? 0.12 : 0;
    const blink = Math.sin(wt * 1.3 + (e.id || 0) * 2.1) > 0.985;
    for (const ey of f.eyes) ey.scale.y = blink ? 0.004 : 0.024;
    f.ring.visible = !!e.habit;
  }

  // ---------- placed interventions ----------
  const placedMap = new Map();
  function posterTex(kind, colr, W) {
    return canvasTex(256, 300, (c, w, h) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
      c.fillStyle = colr; rr(c, 18, 18, w - 36, h * 0.62, 18); c.fill();
      OH.R.icon(c, kind === 'huddle' ? 'chart' : 'lock', w / 2, 18 + h * 0.31, 46, '#FFFFFF');
      c.fillStyle = INK; c.fillRect(40, h * 0.76, w - 80, 12); c.fillRect(64, h * 0.85, w - 128, 10);
    });
  }
  function makePlaced(W, p, sl) {
    const I = OH.INTERVENTIONS[p.k], colr = OH.R.FAMCOL[I.fam];
    const g = new THREE.Group(); room.add(g);
    const inner = new THREE.Group(); g.add(inner);
    const out = { g, inner, k: p.k };
    const board = (wd, ht, tex, y0) => { const b = box(inner, wd, ht, 0.05, mat('#FFFFFF'), 0, y0, 0); const f = mesh(new THREE.PlaneGeometry(wd * 0.94, ht * 0.94), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), inner, false); f.position.set(0, y0 + ht / 2, 0.03); return f; };
    if (p.k === 'poster') {
      g.position.set(sl.x, 0, sl.y + 0.25);
      cyl(inner, 0.025, 0.7, mat('#3B3F6B'), 0, 0, -0.03);
      cyl(inner, 0.16, 0.03, mat('#3B3F6B'), 0, 0, -0.03);
      board(0.58, 0.7, posterTex('poster', colr), 0.62);
    } else if (p.k === 'note') {
      const d = W.map.desks[sl.desk], up = d.side > 0;
      g.position.set(d.x + 0.82, DESK + 0.02, d.y + (up ? 0.66 : 0.34));
      const n = box(inner, 0.2, 0.2, 0.012, mat('#FFE14D', { emissive: '#FFB800', emissiveIntensity: 0.25 }), 0, 0, 0);
      n.rotation.set(up ? -0.25 : 0.25, 0, 0.12); n.position.y = 0.02;
      box(inner, 0.12, 0.018, 0.013, mat('#2B59FF'), 0, 0.12, up ? 0.008 : 0.008, false);
      if (!up) inner.rotation.y = Math.PI;
    } else if (p.k === 'champion') {
      g.position.set(sl.x, 0.02, sl.y);
      const R = OH.FX.championR;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ color: col('#FF4F8B'), transparent: true, opacity: 0.1, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2; inner.add(disc);
      const pulse = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: col('#FF4F8B'), transparent: true, opacity: 0.5, depthWrite: false }));
      pulse.rotation.x = -Math.PI / 2; pulse.position.y = 0.005; inner.add(pulse);
      out.pulse = pulse; out.R = R;
    } else if (p.k === 'screen') {
      g.position.set(sl.x, sl.h, 1.05);
      box(inner, 1.12, 0.68, 0.05, mat('#120E2A'), 0, -0.34, 0);
      const tex = canvasTex(320, 192, (c, w, h) => {
        c.fillStyle = '#2F6BFF'; c.fillRect(0, 0, w, h);
        OH.R.icon(c, 'lock', w * 0.27, h / 2, 36, '#FFFFFF');
        c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(w * 0.48, h * 0.38, w * 0.38, 14); c.fillRect(w * 0.48, h * 0.56, w * 0.26, 14);
      });
      const sm = new THREE.MeshStandardMaterial({ map: tex, emissive: col('#FFFFFF'), emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.4 });
      const sf = mesh(new THREE.PlaneGeometry(1.02, 0.58), sm, inner, false); sf.position.set(0, 0, 0.03);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#4F7BFF'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(3.4, 2.4, 1); glow.position.z = 0.2; inner.add(glow);
      out.sm = sm; out.glow = glow;
    } else if (p.k === 'autolock') {
      const desks = W.map.desks.filter((d) => d.pod === sl.pod);
      const x1 = Math.min(...desks.map((d) => d.x)) - 0.08, x2 = Math.max(...desks.map((d) => d.x)) + 1.08;
      const y1 = Math.min(...desks.map((d) => Math.min(d.y, d.sy))) + 0.05, y2 = Math.max(...desks.map((d) => Math.max(d.y, d.sy))) + 0.95;
      const pts = [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]].map(([a, b]) => new THREE.Vector3(a, 0.02, b));
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: col(colr), dashSize: 0.18, gapSize: 0.12 }));
      line.computeLineDistances(); room.add(line); out.extra = line;
      g.position.set(sl.x, 1.2, sl.y);
      const coin = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 28), mat(colr, { emissive: colr, emissiveIntensity: 0.3 }), inner);
      coin.rotation.x = Math.PI / 2;
      const ic = mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (c) => OH.R.icon(c, 'lock', 32, 32, 18, '#FFFFFF')), transparent: true }), inner, false);
      ic.position.z = 0.04;
      out.spin = inner;
    } else if (p.k === 'wall' || p.k === 'huddle') {
      g.position.set(sl.x, 0, sl.y + 0.25);
      if (p.k === 'wall') {
        for (const sd of [-1, 1]) box(inner, 0.05, 0.62, 0.05, mat('#3B3F6B'), sd * 0.34, 0, -0.03);
        const tex = canvasTex(320, 280, () => {});
        out.wallTex = tex; out.stars = -1;
        board(0.9, 0.78, tex, 0.58);
      } else {
        for (const [dx, dz] of [[-0.25, 0.1], [0.25, 0.1], [0, -0.2]]) { const l = box(inner, 0.035, 0.9, 0.035, mat('#3B3F6B'), dx * 0.6, 0, dz); l.rotation.set(dz * 0.4, 0, -dx * 0.4); }
        board(0.68, 0.72, posterTex('huddle', colr), 0.6);
      }
    } else if (p.k === 'scary') {
      // the hacker warning: black and red, built to frighten
      g.position.set(sl.x, 0, sl.y + 0.25);
      cyl(inner, 0.025, 0.7, mat('#3B3F6B'), 0, 0, -0.03);
      cyl(inner, 0.16, 0.03, mat('#3B3F6B'), 0, 0, -0.03);
      board(0.58, 0.7, canvasTex(256, 300, (c, w, h) => {
        c.fillStyle = '#120E2A'; c.fillRect(0, 0, w, h);
        // a hooded figure
        c.fillStyle = '#2E2A4A'; c.beginPath(); c.arc(w / 2, h * 0.36, 58, Math.PI, 0); c.lineTo(w / 2 + 70, h * 0.62); c.lineTo(w / 2 - 70, h * 0.62); c.closePath(); c.fill();
        c.fillStyle = '#000000'; c.beginPath(); c.ellipse(w / 2, h * 0.38, 30, 36, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#E8434F'; c.beginPath(); c.arc(w / 2 - 11, h * 0.37, 5, 0, Math.PI * 2); c.arc(w / 2 + 11, h * 0.37, 5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#E8434F'; c.font = '900 40px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('HE CAN SEE', w / 2, h * 0.74); c.fillText('YOUR SCREEN', w / 2, h * 0.87);
      }), 0.62);
    } else if (p.k === 'fine') {
      // the fine, announced on the office screen
      g.position.set(sl.x, sl.h, 1.05);
      box(inner, 1.12, 0.68, 0.05, mat('#120E2A'), 0, -0.34, 0);
      const tex = canvasTex(320, 192, (c, w, h) => {
        c.fillStyle = '#E8434F'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#FFFFFF'; c.font = 'italic 900 84px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('£5 FINE', w / 2, h * 0.42);
        c.font = '800 24px "DM Sans", sans-serif'; c.fillText('for every open screen', w / 2, h * 0.78);
      });
      const sm = new THREE.MeshStandardMaterial({ map: tex, emissive: col('#FFFFFF'), emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.4 });
      const sf = mesh(new THREE.PlaneGeometry(1.02, 0.58), sm, inner, false); sf.position.set(0, 0, 0.03);
    } else if (p.k === 'shame') {
      // the wall of shame: names, in red
      g.position.set(sl.x, 0, sl.y + 0.25);
      for (const sd of [-1, 1]) box(inner, 0.05, 0.62, 0.05, mat('#3B3F6B'), sd * 0.34, 0, -0.03);
      const names = (W.L && W.L.people ? W.L.people.map((q) => q.first) : ['Sam', 'Alex', 'Jo', 'Kit']).slice(0, 4);
      board(0.9, 0.78, canvasTex(320, 280, (c, w, h) => {
        c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#E8434F'; c.fillRect(0, 0, w, 60);
        c.fillStyle = '#FFFFFF'; c.font = '900 36px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('WALL OF SHAME', w / 2, 32);
        c.textAlign = 'left'; c.font = '800 26px "DM Sans", sans-serif';
        names.forEach((nm, i) => { c.fillStyle = INK; c.fillText(nm, 70, 98 + i * 46); c.strokeStyle = '#E8434F'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(30, 88 + i * 46); c.lineTo(48, 106 + i * 46); c.moveTo(48, 88 + i * 46); c.lineTo(30, 106 + i * 46); c.stroke(); });
      }), 0.58);
    } else if (p.k === 'training') {
      // a pull-up banner for the compulsory course
      g.position.set(sl.x, 0, sl.y + 0.3);
      box(inner, 0.6, 0.06, 0.2, mat('#3B3F6B'), 0, 0, 0);
      board(0.54, 1.3, canvasTex(160, 380, (c, w, h) => {
        c.fillStyle = '#2F6BFF'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#FFFFFF'; c.font = '900 30px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('SECURITY', w / 2, 60); c.fillText('E-LEARNING', w / 2, 94);
        c.beginPath(); c.arc(w / 2, 190, 42, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2F6BFF'; c.beginPath(); c.moveTo(w / 2 - 12, 168); c.lineTo(w / 2 + 20, 190); c.lineTo(w / 2 - 12, 212); c.closePath(); c.fill();
        c.fillStyle = '#FFE14D'; c.font = '900 34px "Barlow Condensed", sans-serif'; c.fillText('MANDATORY', w / 2, 290);
        c.fillStyle = '#FFFFFF'; c.font = '800 20px "DM Sans", sans-serif'; c.fillText('30 minutes', w / 2, 326);
      }), 0.06);
    }
    // a red flash when this backfires on someone
    const bad = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#FF2E4D'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    bad.scale.set(1.8, 1.8, 1); bad.position.y = 0.9; bad.visible = false; inner.add(bad);
    out.bad = bad;
    return out;
  }
  function wallBoard(o, n, colr) {
    if (o.stars === n) return;
    o.stars = n;
    const c = o.wallTex.userData.c, w = 320, h = 280;
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
    c.fillStyle = colr; c.fillRect(0, 0, w, 56);
    c.fillStyle = '#FFFFFF'; c.font = '900 34px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WELL DONE', w / 2, 30);
    for (let i = 0; i < 8; i++) OH.R.icon(c, 'star', 52 + (i % 4) * 72, 120 + Math.floor(i / 4) * 80, 26, i < n ? '#FFB800' : '#E4E0F2');
    o.wallTex.needsUpdate = true;
  }
  function placed(W, wt) {
    const want = new Set();
    for (const p of W.plan || []) {
      const sl = W.L && W.L.slots.find((q) => q.id === p.slot); if (!sl) continue;
      const key = p.slot + '|' + p.k; want.add(key);
      let o = placedMap.get(key);
      if (!o) { o = makePlaced(W, p, sl); placedMap.set(key, o); }
      const born = p.born != null ? easeOutBack(clamp((W.rt - p.born) / 0.4, 0, 1)) : 1;
      const ga = W.glow && W.glow[p.slot] != null ? W.rt - W.glow[p.slot] : 99;
      const bump = ga < 0.6 ? 1 + 0.18 * Math.sin((ga / 0.6) * Math.PI) : 1;
      o.inner.scale.setScalar(Math.max(0.001, born * bump));
      if (o.pulse) { const ph = (wt * 0.5) % 1; o.pulse.scale.setScalar(Math.max(0.01, o.R * ph)); o.pulse.material.opacity = 0.55 * (1 - ph); }
      if (o.spin) o.spin.rotation.y = Math.sin(wt * 1.5) * 0.6;
      if (o.sm) {
        const on = W.mode === 'live' && W.round === p.round, used = W.mode === 'live' && W.round > p.round;
        o.sm.emissiveIntensity = used ? 0.15 : on ? 1.0 + 0.2 * Math.sin(wt * 3) : 0.7;
        o.glow.visible = on; o.glow.material.opacity = 0.35 + 0.15 * Math.sin(wt * 3);
      }
      if (o.wallTex) wallBoard(o, Math.min(8, W.wallStars || 0), OH.R.FAMCOL[OH.INTERVENTIONS[p.k].fam]);
      const gb = W.glowBad && W.glowBad[p.slot] != null ? W.rt - W.glowBad[p.slot] : 99;
      o.bad.visible = gb < 1.4;
      if (o.bad.visible) { o.bad.material.opacity = 1 - gb / 1.4; o.inner.scale.multiplyScalar(1 + 0.08 * Math.sin(gb * 20) * (1 - gb / 1.4)); }
    }
    for (const [key, o] of placedMap) if (!want.has(key)) { room.remove(o.g); if (o.extra) room.remove(o.extra); placedMap.delete(key); }
  }

  // ---------- wall things: the clock and the habit board ----------
  function clockTick(t, alarm) {
    const key = Math.floor(t) + (alarm ? 'a' : '');
    if (live.clock.key === key) return;
    live.clock.key = key;
    const c = live.clock.tex.userData.c, r = 58, x = 64, y = 64;
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = alarm ? '#FFE0E4' : '#FFFFFF'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = alarm ? '#E8434F' : INK; c.lineWidth = 8; c.beginPath(); c.arc(x, y, r - 4, 0, Math.PI * 2); c.stroke();
    const hh = (t / 60) % 12, mm = t % 60;
    const ah = (hh / 12) * Math.PI * 2 - Math.PI / 2, am = (mm / 60) * Math.PI * 2 - Math.PI / 2;
    c.lineCap = 'round'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ah) * 26, y + Math.sin(ah) * 26); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(am) * 40, y + Math.sin(am) * 40); c.stroke();
    live.clock.tex.needsUpdate = true;
  }
  function habitBoard(W) {
    const hb = W.habitBoard, B = live.board;
    if (!hb || !hb.people || !hb.people.length) { B.mesh.visible = false; return; }
    const key = hb.x + '|' + hb.w + '|' + hb.people.map((p) => p.name + (p.on ? 1 : 0)).join(',') + (document.fonts && document.fonts.status);
    B.mesh.visible = true;
    B.mesh.scale.set(hb.w, 0.95, 1);
    B.mesh.position.set(hb.x + hb.w / 2, 1.62, 1.06);
    if (B.key === key) return;
    B.key = key;
    const w = Math.round(160 * hb.w), h = 152, cv = B.tex.userData.cv;
    if (cv.width !== w) { cv.width = w; cv.height = h; B.tex.dispose(); }
    const c = cv.getContext('2d');
    c.fillStyle = '#FFFFFF'; rr(c, 0, 0, w, h, 16); c.fill();
    c.fillStyle = '#10B27C'; c.fillRect(0, 0, w, 34);
    c.fillStyle = '#FFFFFF'; c.font = '900 26px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HABITS', w / 2, 18);
    const n = hb.people.length;
    hb.people.forEach((p, i) => {
      const cx = w * ((i + 0.5) / n), cy = 80;
      c.fillStyle = p.on ? '#D3F7E9' : '#F1EEF8'; c.beginPath(); c.arc(cx, cy, 30, 0, Math.PI * 2); c.fill();
      c.save(); c.beginPath(); c.arc(cx, cy, 28, 0, Math.PI * 2); c.clip();
      OH.R.drawFigure(c, p.look, cx, cy + 44, 112, { walk: false, phase: 0, fy: 1, fx: 1, t: 0, id: i });
      c.restore();
      if (p.on) OH.R.icon(c, 'star', cx + 22, cy - 22, 13, '#FFB800');
      c.fillStyle = INK; c.font = '800 17px "DM Sans", sans-serif'; c.fillText(p.name, cx, cy + 50);
    });
    B.tex.needsUpdate = true;
  }


  // ---------- the shape of the day: every walk leaves a line on the floor ----------
  // Blue-violet for an ordinary walk, coral for a walk away from an unlocked screen.
  // Day one's shape stays faintly on the floor through day two, so you can see it change.
  const trailRoot = new THREE.Group();
  const stores = new WeakMap();
  const CAP = 16000;
  const TRAIL_BLUE = col('#6A5CFF'), TRAIL_CORAL = col('#FF3D63');
  function ribbon(cap, additive, opacity) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 18), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 18), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const me = new THREE.Mesh(geo, m); me.frustumCulled = false; me.renderOrder = additive ? 2 : 3;
    return { geo, m, me, n: 0, cap, base: opacity };
  }
  function storeFor(W) {
    let st = stores.get(W);
    if (!st) {
      st = { core: ribbon(CAP, false, 0.9), glow: ribbon(CAP / 2, false, 0.1), last: {}, g: new THREE.Group(), used: 0 };
      st.g.add(st.glow.me, st.core.me);
      stores.set(W, st);
    }
    return st;
  }
  function quad(R, ax, az, bx, bz, w, c, y) {
    if (R.n >= R.cap) return;
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 1e-4) return;
    const ux = dx / L, uz = dz / L, nx = -uz * w / 2, nz = ux * w / 2, ex = ux * w / 2, ez = uz * w / 2;
    const x0 = ax - ex, z0 = az - ez, x1 = bx + ex, z1 = bz + ez;
    const P = R.geo.attributes.position.array, C = R.geo.attributes.color.array, o = R.n * 18;
    const v = [x0 + nx, z0 + nz, x0 - nx, z0 - nz, x1 + nx, z1 + nz, x1 + nx, z1 + nz, x0 - nx, z0 - nz, x1 - nx, z1 - nz];
    for (let i = 0; i < 6; i++) { P[o + i * 3] = v[i * 2]; P[o + i * 3 + 1] = y; P[o + i * 3 + 2] = v[i * 2 + 1]; C[o + i * 3] = c.r; C[o + i * 3 + 1] = c.g; C[o + i * 3 + 2] = c.b; }
    R.n++;
    R.dirty = true;
  }
  function record(W) {
    const st = storeFor(W);
    for (const e of W.people || []) {
      if (!e.present) { st.last[e.id] = null; continue; }
      // each person walks a slightly different line, so busy routes become bundles
      const ox = Math.sin(e.id * 2.3) * 0.13, oz = Math.cos(e.id * 1.7) * 0.11;
      const x = e.x + ox, z = e.y + oz + 0.05;
      const open = !!(e.o && e.o.kind === 'open' && !e.o.nudged && !e.o.counted && e.mode === 'walk');
      const l = st.last[e.id];
      if (!l) { st.last[e.id] = { x, z, open }; continue; }
      const d = Math.hypot(x - l.x, z - l.z);
      if (d > 2.5) { st.last[e.id] = { x, z, open }; continue; }
      if (d < 0.16 && open === l.open) continue;
      if (e.mode === 'walk' || l.walk) {
        quad(st.core, l.x, l.z, x, z, open ? 0.085 : 0.045, open ? TRAIL_CORAL : TRAIL_BLUE, open ? 0.024 + (e.id % 3) * 0.001 : 0.016 + (e.id % 5) * 0.001);
        if (open) quad(st.glow, l.x, l.z, x, z, 0.42, TRAIL_CORAL, 0.012);
      }
      st.last[e.id] = { x, z, open, walk: e.mode === 'walk' };
    }
  }
  function flush(R) { if (!R.dirty) return; R.dirty = false; R.geo.setDrawRange(0, R.n * 6); R.geo.attributes.position.needsUpdate = true; R.geo.attributes.color.needsUpdate = true; }
  function show(st, k) {
    if (st.g.parent !== trailRoot) trailRoot.add(st.g);
    st.g.visible = true; st.used = k > 0 ? 1 : 0;
    st.core.m.opacity = st.core.base * k; st.glow.m.opacity = st.glow.base * k;
    flush(st.core); flush(st.glow);
  }
  function trails(W) {
    if (trailRoot.parent !== scene) scene.add(trailRoot);
    for (const g of trailRoot.children) g.visible = false;
    if (!W || W.mode === 'intro') return;
    const recording = W.mode === 'observe' || W.mode === 'live';
    if (recording && W.people) { record(W); storeFor(W).pins = W.pins; }
    if (W.mode === 'observe' && !W.attract && W.L) W.L._shape1 = storeFor(W);
    const ghost = W.L && W.L._shape1 && stores.get(W) !== W.L._shape1 ? W.L._shape1 : null;
    if (ghost) show(ghost, W.mode === 'build' ? 0.55 : 0.28);
    if (recording || stores.has(W)) show(storeFor(W), 1);
    // drop shapes from worlds that are gone
    for (const g of trailRoot.children.slice()) if (!g.visible) { trailRoot.remove(g); if (!(W.L && W.L._shape1 && W.L._shape1.g === g)) g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  }
  // a skipped stretch of day still leaves its shape
  OH.Sim.onSkipTick = (G) => { if (G.mode === 'observe' || G.mode === 'live') record(G); };
  S.shapeOf = (W) => { const st = W && stores.get(W); return st ? { lines: st.core.n, open: st.glow.n } : null; };

  // glowing pins: where screens were left open, the desk glows coral
  const pinPool = [], pinPool2 = [];
  function pinGlow(W, wt) { pinGlowList(W.pins, W.ghostPins, pinPool, wt, 1); }
  function pinGlowList(pins, ghostPins, pool, wt, k) {
    const pinPool = pool;
    const by = {};
    const add = (p, n, ghost) => { const kk = p.x + ',' + p.y; by[kk] = by[kk] || { x: p.x, y: p.y, n: 0, ghost }; by[kk].n += n; if (!ghost) by[kk].ghost = false; };
    for (const p of pins || []) add(p, 1, false);
    for (const p of ghostPins || []) add(p, p.n || 1, true);
    let i = 0;
    for (const k in by) {
      const p = by[k];
      let sp = pinPool[i];
      if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#FF3D63'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.renderOrder = 4; scene.add(sp); pinPool[i] = sp; }
      const pulse = 0.85 + 0.15 * Math.sin(wt * 3 + i);
      const sz = (0.75 + Math.min(4, p.n) * 0.2) * pulse;
      sp.scale.set(sz, sz, 1); sp.position.set(p.x, DESK + 0.2, p.y);
      sp.material.opacity = (p.ghost ? 0.4 : 0.7) * k;
      sp.visible = true; i++;
    }
    for (; i < pinPool.length; i++) pinPool[i].visible = false;
  }


  // ---------- the two shapes, side by side ----------
  S.canCompare = (L, G) => !!(L && L._shape1 && stores.get(G));
  let cmp = null;
  S.compareAreas = () => cmp;
  S.compareProgress = () => (cmp ? cmp.k : 0);
  const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  function drawCompare(W, now, wt) {
    const map = W.map, area = OH.R.area || { x: 0, y: 0, w: cw, h: ch };
    const b = bounds(map), bw = b.maxX - b.minX, bh = b.maxY - b.minY;
    const lab = ch < 560 ? 34 : 66; // room for the labels above each room
    const gap = ch < 560 ? 10 : 28;
    const sideK = Math.min((area.w - gap) / 2 / bw, (area.h - lab) / bh);
    const stackK = Math.min(area.w / bw, (area.h - 2 * lab - gap) / 2 / bh);
    const side = sideK >= stackK;
    const halves = side
      ? [{ x: area.x, y: area.y + lab, w: (area.w - gap) / 2, h: area.h - lab }, { x: area.x + (area.w + gap) / 2, y: area.y + lab, w: (area.w - gap) / 2, h: area.h - lab }]
      : [{ x: area.x, y: area.y + lab, w: area.w, h: (area.h - gap) / 2 - lab }, { x: area.x, y: area.y + (area.h + gap) / 2 + lab, w: area.w, h: (area.h - gap) / 2 - lab }];
    const k = easeInOut(clamp((now - W.compare.t0 - 400) / 3600, 0, 1));
    // the labels sit just above where each room actually lands
    const areas = halves.map((h) => { const kk = Math.min(h.w / bw, h.h / bh); const rw = bw * kk, rh = bh * kk; return { x: h.x + (h.w - rw) / 2, y: h.y + (h.h - rh) / 2 - lab, w: rw, h: rh + lab }; });
    cmp = { areas, side, k: clamp((now - W.compare.t0 - 400) / 3600, 0, 1) };
    for (const [, f] of figs) f.g.visible = false;
    for (const sp of pinPool) sp.visible = false;
    const t = 1020;
    sky(t); lightFor(t, map);
    laptops(wt);
    if (trailRoot.parent !== scene) scene.add(trailRoot);
    const one = W.L._shape1, two = stores.get(W);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    [one, two].forEach((st, i) => {
      for (const g of trailRoot.children) g.visible = false;
      if (st.g.parent !== trailRoot) trailRoot.add(st.g);
      st.g.visible = true;
      for (const R of [st.core, st.glow]) { R.m.opacity = R.base; R.geo.setDrawRange(0, Math.floor(R.n * k) * 6); if (R.dirty) { R.geo.attributes.position.needsUpdate = true; R.geo.attributes.color.needsUpdate = true; R.dirty = false; } }
      for (const [, o] of placedMap) { o.g.visible = i === 1; if (o.extra) o.extra.visible = i === 1; }
      for (const sp of pinPool2) sp.visible = false;
      // pins light up as the line reaches them
      const pins = (st.pins || []).filter((p, j, arr) => j < Math.ceil(arr.length * k));
      pinGlowList(pins, null, i === 0 ? pinPool : pinPool2, wt, 1);
      S.fit(map, halves[i], null);
      cam.left = F.left; cam.right = F.left + cw / F.k; cam.top = F.top; cam.bottom = F.top - ch / F.k; cam.updateProjectionMatrix();
      const hh = halves[i];
      const sx = side ? (i === 0 ? 0 : hh.x - gap / 2) : 0, sy = side ? 0 : (i === 0 ? 0 : hh.y - lab - gap / 2);
      const sw = side ? (i === 0 ? hh.x + hh.w + gap / 2 : cw - sx) : cw, sh = side ? ch : (i === 0 ? hh.y + hh.h + gap / 2 : ch - sy);
      renderer.setScissor(sx, ch - sy - sh, sw, sh);
      renderer.render(scene, cam);
      if (i === 0) for (const sp of pinPool) sp.visible = false;
    });
    renderer.setScissorTest(false);
    for (const [, o] of placedMap) { o.g.visible = true; if (o.extra) o.extra.visible = true; }
    S.heads = [];
  }


  // ---------- floor rings: reach, hotspots and build spots, laid on the floor ----------
  // The 2D layer asks for them while it draws; they show from the next frame.
  let ringQ = [], ringNext = [];
  const ringPool = [];
  const dashCache = {};
  function dashedRing(r, w) {
    const key = r.toFixed(2) + '|' + w.toFixed(3);
    if (dashCache[key]) return dashCache[key];
    const n = Math.max(8, Math.round((Math.PI * 2 * r) / 0.24)), pos = [];
    const seg = 6, on = 0.6;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + (on / n) * Math.PI * 2;
      for (let j = 0; j < seg; j++) {
        const t0 = a0 + ((a1 - a0) * j) / seg, t1 = a0 + ((a1 - a0) * (j + 1)) / seg;
        const p = (a, rr2) => [Math.cos(a) * rr2, Math.sin(a) * rr2, 0];
        pos.push(...p(t0, r - w / 2), ...p(t0, r + w / 2), ...p(t1, r + w / 2), ...p(t0, r - w / 2), ...p(t1, r + w / 2), ...p(t1, r - w / 2));
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return (dashCache[key] = g);
  }
  const solidCache = {};
  function solidRing(r, w) { const key = r.toFixed(2) + '|' + w.toFixed(3); return solidCache[key] || (solidCache[key] = new THREE.RingGeometry(Math.max(0.001, r - w / 2), r + w / 2, 64)); }
  const DISC = new THREE.CircleGeometry(1, 48);
  S.ring = function (x, y, r, colr, o) { ringNext.push(Object.assign({ x, y, r, col: colr }, o || {})); };
  function ringSlot(i) {
    let R = ringPool[i];
    if (!R) {
      const mk = (geo) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; scene.add(m); return m; };
      R = ringPool[i] = { line: mk(DISC), fill: mk(DISC), glow: null };
      const gm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: glowTex('#FFFFFF'), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
      gm.rotation.x = -Math.PI / 2; gm.renderOrder = 1; scene.add(gm); R.glow = gm;
    }
    return R;
  }
  function rings() {
    ringQ = ringNext; ringNext = [];
    let i = 0;
    for (const q of ringQ) {
      const R = ringSlot(i++), c = col(q.col), y0 = 0.03 + (i % 7) * 0.002;
      R.glow.visible = !!q.glow;
      if (q.glow) { R.glow.material.color.copy(c); R.glow.material.opacity = q.glow; R.glow.scale.setScalar(q.r); R.glow.position.set(q.x, y0, q.y); }
      R.fill.visible = !!q.fill;
      if (q.fill) { R.fill.material.color.copy(c); R.fill.material.opacity = q.fill; R.fill.scale.setScalar(q.r); R.fill.position.set(q.x, y0, q.y); }
      R.line.visible = !!q.width;
      if (q.width) {
        R.line.geometry = q.dashed ? dashedRing(q.r, q.width) : solidRing(q.r, q.width);
        R.line.material.color.copy(c); R.line.material.opacity = q.alpha == null ? 1 : q.alpha;
        R.line.position.set(q.x, y0 + 0.001, q.y); R.line.rotation.z = q.spin || 0;
      }
    }
    for (; i < ringPool.length; i++) { const R = ringPool[i]; R.line.visible = R.fill.visible = R.glow.visible = false; }
  }


  // ---------- the board pitch: a boardroom in the same world ----------
  // The pitch game works in lanes: x across the table, y from the far end (0) to Zoë (1).
  // A real perspective camera down the table keeps every lane straight, so the game layer
  // only needs this mapping and can carry on drawing objections and answers on top.
  const TL = 7.2, TW = 2.8, LW = TW * 0.9;
  let PB = null;
  function buildPitch() {
    const ps = new THREE.Scene();
    const root = new THREE.Group(); ps.add(root);
    ps.add(new THREE.HemisphereLight(col('#FFD6E4'), col('#2A1F5E'), 0.75));
    const sunP = new THREE.DirectionalLight(col('#FFB27A'), 1.7);
    sunP.position.set(-4, 7, -TL - 10); sunP.target.position.set(0, 0, -TL / 2);
    sunP.castShadow = true; sunP.shadow.mapSize.set(2048, 2048); sunP.shadow.radius = 5; sunP.shadow.bias = -0.0006;
    Object.assign(sunP.shadow.camera, { left: -8, right: 8, top: 10, bottom: -10, near: 1, far: 40 });
    ps.add(sunP, sunP.target);
    const front = new THREE.DirectionalLight(col('#C9D0FF'), 0.55); front.position.set(3, 6, 6); ps.add(front);
    // the sunset outside
    const R = S.skyAt(1010);
    ps.background = canvasTex(64, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, R[0]); g.addColorStop(0.55, R[1]); g.addColorStop(1, R[2]); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const zBack = -TL - 2.4;
    // floor, a darker runner under the table, side walls
    box(root, 14, 0.2, TL + 12, mat('#3B2D7A'), 0, -0.2, -TL / 2 + 1, false);
    box(root, TW + 2.6, 0.01, TL + 2.4, mat('#4A3A98'), 0, 0, -TL / 2, false);
    for (const sd of [-1, 1]) box(root, 0.3, 4.2, TL + 8, mat('#241C5A'), sd * 6.2, 0, -TL / 2 + 0.5);
    // the window wall: mullions against the sky, a city beyond
    const cityM = new THREE.MeshBasicMaterial({ map: canvasTex(512, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const r = OH.rng(9);
      for (let i = 0; i < 40; i++) { const bx = i * 13 + r() * 6 - 10, bw = 12 + r() * 16, bh = 40 + r() * 150; c.fillStyle = i % 3 ? 'rgba(42,22,80,0.85)' : 'rgba(70,30,110,0.8)'; c.fillRect(bx, h - bh, bw, bh); c.fillStyle = 'rgba(255,220,160,0.8)'; for (let k = 0; k < 10; k++) if (r() > 0.6) c.fillRect(bx + 3 + (k % 2) * 6, h - bh + 8 + Math.floor(k / 2) * 12, 3, 4); }
      c.fillStyle = 'rgba(255,214,120,0.95)'; c.beginPath(); c.arc(w * 0.78, h * 0.42, 28, 0, Math.PI * 2); c.fill();
    }), transparent: true, depthWrite: false });
    const city2 = new THREE.Mesh(new THREE.PlaneGeometry(22, 11), cityM); city2.position.set(0, 2.2, zBack - 6); ps.add(city2);
    for (let i = -6; i <= 6; i++) box(root, 0.12, 5, 0.12, mat('#1A1442'), i * 1.05, 0, zBack);
    box(root, 13, 0.5, 0.3, mat('#1A1442'), 0, 0, zBack);
    box(root, 13, 0.25, 0.3, mat('#1A1442'), 0, 4.4, zBack);
    // the screen at the far end shows how Floor 4 went
    const scrTex = canvasTex(640, 320, () => {});
    box(root, 3.5, 1.86, 0.08, mat('#120E2A'), 0, 1.55, zBack + 0.35);
    const scr = mesh(new THREE.PlaneGeometry(3.36, 1.72), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }), root, false);
    scr.position.set(0, 2.48, zBack + 0.4);
    // the table, a runner down the middle, and legs
    box(root, TW, 0.08, TL + 1.1, mat('#8A5A3A', { roughness: 0.55 }), 0, DESK - 0.08, -TL / 2 + 0.25);
    const run = mesh(new THREE.PlaneGeometry(0.7, TL + 1), new THREE.MeshBasicMaterial({ color: col('#FF4F8B'), transparent: true, opacity: 0.22, depthWrite: false }), root, false);
    run.rotation.x = -Math.PI / 2; run.position.set(0, DESK + 0.002, -TL / 2 + 0.25);
    for (const z of [-TL + 0.2, -TL / 2, 0.4]) { box(root, 0.18, DESK - 0.08, 0.18, mat('#5A3A26'), -TW / 2 + 0.4, 0, z); box(root, 0.18, DESK - 0.08, 0.18, mat('#5A3A26'), TW / 2 - 0.4, 0, z); }
    // the board: four a side, in their chairs, with their cups and pads
    const members = [];
    const seats = [0.12, 0.32, 0.52, 0.72];
    const r = OH.rng(2024);
    const pick = (a) => a[Math.floor(r() * a.length)];
    seats.forEach((yy, i) => [-1, 1].forEach((sd) => {
      const z = -(1 - yy) * TL, x = sd * (TW / 2 + 0.42);
      const ch2 = new THREE.Group(); ch2.position.set(x, 0, z); ch2.rotation.y = sd < 0 ? Math.PI / 2 : -Math.PI / 2; root.add(ch2);
      box(ch2, 0.5, 0.08, 0.48, mat('#2B2560'), 0, SEAT - 0.08, 0);
      box(ch2, 0.5, 0.6, 0.08, mat('#2B2560'), 0, SEAT, -0.24);
      cyl(ch2, 0.03, SEAT - 0.08, mat('#120E2A'), 0, 0, 0);
      const look = { skin: pick(OH.LOOK.skin), hair: pick(OH.LOOK.hair), style: pick(OH.LOOK.style), top: pick(['#2A2458', '#3B3F6B', '#5B4636', '#1F2A44', '#6A1F3A', '#FFFFFF']), acc: pick(['none', 'none', 'glasses', 'none']), legs: '#22305C' };
      if (i % 2 === 0 && sd > 0) look.tie = '#FF4F8B';
      const f = figure(look, {}); root.add(f.g);
      f.g.position.set(x + sd * 0.02, 0, z); f.yaw = f.g.rotation.y = ch2.rotation.y;
      members.push({ f, sd, yy, mood: null, until: 0, seed: i * 2 + (sd > 0 ? 1 : 0) });
      cyl(root, 0.06, 0.12, mat(['#FFFFFF', '#FF4F8B', '#2F6BFF', '#FFB800', '#14B8A6', '#8E5CF7'][(i * 2 + (sd > 0 ? 1 : 0)) % 6]), sd * (TW / 2 - 0.25), DESK, z - 0.2);
      const padM = box(root, 0.3, 0.012, 0.22, mat('#FFFFFF'), sd * (TW / 2 - 0.42), DESK, z + 0.1, false); padM.rotation.y = 0.15 * sd;
    }));
    // Zoë at the near end
    const zoe = figure(OH.ZOE.look, {}); root.add(zoe.g);
    PB = { ps, root, cam: new THREE.PerspectiveCamera(36, 1, 0.1, 200), scrTex, scrKey: '', members, zoe, lastCleared: 0, lastSupport: 3, lastPx: 0.5, v: new THREE.Vector3() };
  }
  function pitchScreen(PS) {
    const key = PS.mode + '|' + (PS.resultText || '');
    if (PB.scrKey === key) return;
    PB.scrKey = key;
    const c = PB.scrTex.userData.c, w = 640, h = 320;
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#10B27C'; c.fillRect(0, 0, w, 74);
    c.fillStyle = '#FFFFFF'; c.font = '900 46px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(PS.mode === 'emergency' ? 'A QUICK ASK' : 'FLOOR 4: WHAT CHANGED', w / 2, 40);
    const txt = PS.resultText || 'Fewer open screens';
    let fs = 118; c.font = `italic 900 ${fs}px "Barlow Condensed", sans-serif`;
    while (c.measureText(txt).width > w - 60 && fs > 40) { fs -= 4; c.font = `italic 900 ${fs}px "Barlow Condensed", sans-serif`; }
    c.fillStyle = INK; c.fillText(txt, w / 2, 178);
    c.fillStyle = '#2F6BFF'; c.font = '800 30px "DM Sans", sans-serif';
    c.fillText('screens left open, before and after', w / 2, 270);
    PB.scrTex.needsUpdate = true;
  }
  function seated(f, wt, m, seed) {
    f.sit = 1;
    f.legs[0].rotation.x = f.legs[1].rotation.x = -1.5;
    f.body.position.y = SEAT - 0.38 + 0.02 + Math.sin(wt * 1.6 + seed) * 0.004;
    f.body.position.z = -0.06;
    if (m === 'happy') { const up = Math.abs(Math.sin(wt * 9 + seed)) * 0.3; f.arms[0].rotation.set(0, 0, -2.4 - up); f.arms[1].rotation.set(0, 0, 2.4 + up); f.head.rotation.set(-0.1, 0, 0); }
    else if (m === 'worried') { f.arms[0].rotation.set(-1.3, 0, 0.2); f.arms[1].rotation.set(-1.3, 0, -0.2); f.head.rotation.set(0.35, 0, Math.sin(wt * 3 + seed) * 0.15); }
    else { f.arms[0].rotation.set(-1.05, 0, 0.12); f.arms[1].rotation.set(-1.05, 0, -0.12); f.head.rotation.set(0, Math.sin(wt * 0.4 + seed * 1.7) * 0.5, 0); }
    const blink = Math.sin(wt * 1.3 + seed * 2.1) > 0.985;
    for (const ey of f.eyes) ey.scale.y = blink ? 0.004 : 0.024;
  }
  S.drawPitch = function (PS, L, d) {
    if (!renderer) init();
    if (!PB) buildPitch();
    const now = performance.now(), wt = now / 1000;
    glCanvas.style.visibility = 'visible';
    const pr = Math.min(d.dpr, maxRatio, Math.sqrt(4.2e6 / Math.max(1, d.w * d.h)));
    if (cw !== d.w || ch !== d.h || renderer.getPixelRatio() !== pr) { cw = d.w; ch = d.h; renderer.setPixelRatio(pr); renderer.setSize(cw, ch, false); glCanvas.style.width = cw + 'px'; glCanvas.style.height = ch + 'px'; }
    pitchScreen(PS);
    // the board reacts: a cheer when an objection is answered, a wince when one gets through
    if (PS.cleared > PB.lastCleared) { const m = PB.members[Math.floor(Math.random() * PB.members.length)]; m.mood = 'happy'; m.until = wt + 1.1; }
    if (PS.support < PB.lastSupport) for (const m of PB.members) { m.mood = 'worried'; m.until = wt + 1.4; }
    PB.lastCleared = PS.cleared; PB.lastSupport = PS.support;
    // when it's over the room gives its verdict, and holds it
    if (PS.done && PS.result && !PB.verdict) { PB.verdict = PS.result.frac >= 0.45 ? 'happy' : 'worried'; }
    if (!PS.done) PB.verdict = null;
    if (PB.verdict) for (const m of PB.members) { m.mood = PB.verdict; m.until = wt + 0.5; }
    for (const m of PB.members) { if (m.until < wt) m.mood = null; seated(m.f, wt, m.mood, m.seed); }
    // Zoë walks across the near end
    const zx = (PS.px - 0.5) * LW, moving = Math.abs(PS.tx - PS.px) > 0.01;
    const z = PB.zoe;
    pose(z, { mode: moving ? 'walk' : 'do', state: 'stand', walkPhase: PS.rt * 10, fx: 0, fy: -1, id: 42 }, zx, 1.25, wt, 1 / 60, { rt: PS.rt });
    if (!moving) { z.yaw = Math.PI; z.g.rotation.y = Math.PI; }
    // the camera: behind Zoë, looking down the table, fitted so the near end fills the lane
    const cam2 = PB.cam;
    cam2.aspect = cw / ch; cam2.zoom = 1; cam2.clearViewOffset();
    const shake = PS.shake > 0 ? (Math.random() - 0.5) * 0.12 * PS.shake : 0;
    cam2.position.set(shake, 3.0, 4.6); cam2.lookAt(0, 0.35, -TL * 0.5);
    cam2.updateProjectionMatrix(); cam2.updateMatrixWorld();
    const v = PB.v;
    const raw = (x, y) => { v.set((x - 0.5) * LW, DESK, -(1 - clamp(y, -0.15, 1.08)) * TL).project(cam2); return { x: (v.x + 1) / 2 * cw, y: (1 - v.y) / 2 * ch }; };
    const n0 = raw(0, 1), n1 = raw(1, 1);
    const compactP = ch < 560;
    const zoom = (L.w * (compactP ? 0.62 : 0.74)) / Math.max(1, n1.x - n0.x);
    cam2.zoom = zoom; cam2.updateProjectionMatrix();
    const nc = raw(0.5, 1);
    const offY = nc.y - (L.y + L.h * (compactP ? 0.8 : 0.72)), offX = nc.x - (L.x + L.w / 2);
    cam2.setViewOffset(cw, ch, offX, offY, cw, ch); cam2.updateProjectionMatrix();
    if (++frameN % GL_EVERY === 0) renderer.render(PB.ps, cam2);
    const w1 = raw(1, 1).x - raw(0, 1).x;
    const P = {
      y: (y) => raw(0.5, y).y,
      x: (x, y) => raw(x, y).x,
      w: (y) => raw(1, y).x - raw(0, y).x,
      k: (y) => 0.38 + 0.62 * Math.pow(clamp((raw(1, y).x - raw(0, y).x) / w1, 0, 1.2), 0.85),
    };
    P.Yf = P.y(0); P.Yn = P.y(1); P.cx = raw(0.5, 1).x;
    return P;
  };

  // ---------- camera and the mapping between grid and screen ----------
  let v = { ox: 0, oy: 0, s: 40 };
  let F = { left: -10, top: 10, k: 40 };
  const basis = { r: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 1, 0), f: new THREE.Vector3(0, 0, -1), p: new THREE.Vector3() };
  let camKey = '';
  function orient(map) {
    const key = map.w + 'x' + map.h;
    if (camKey === key) return;
    camKey = key;
    const c = new THREE.Vector3(map.w / 2, 0, map.h / 2);
    cam.position.copy(c).addScaledVector(DIR, 60);
    cam.up.set(0, 1, 0);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    const e = cam.matrixWorld.elements;
    basis.r.set(e[0], e[1], e[2]); basis.u.set(e[4], e[5], e[6]); basis.f.set(-e[8], -e[9], -e[10]); basis.p.copy(cam.position);
    // how much a step towards the back shrinks on screen, for flat overlays drawn on the floor
    S.K = Math.abs(basis.u.z);
  }
  const _q = new THREE.Vector3();
  function camXY(x, y, z) { _q.set(x - basis.p.x, y - basis.p.y, z - basis.p.z); return [_q.dot(basis.r), _q.dot(basis.u)]; }
  function bounds(map) {
    orient(map);
    const X0 = -0.05, X1 = map.w - 0.6, Z0 = 0.7, Z1 = map.h - 0.6;
    const pts = [[X0, -0.5, Z0], [X1, -0.5, Z0], [X0, -0.5, Z1], [X1, -0.5, Z1], [X0, WALLH, Z0], [X1, WALLH, Z0], [X0, 0.45, Z1], [X1, 0.45, Z1]];
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const p of pts) { const [cx, cy] = camXY(p[0], p[1], p[2]); a = Math.min(a, cx); b = Math.max(b, cx); c = Math.min(c, cy); d = Math.max(d, cy); }
    return { minX: a, maxX: b, minY: c, maxY: d };
  }
  S.view = () => v;
  S.K = 0.6;
  S.size = (map) => { if (!cam) init(); const b = bounds(map); return { w: b.maxX - b.minX, h: b.maxY - b.minY }; };
  S.fit = function (map, area, focus) {
    if (!cam) init();
    const b = bounds(map);
    const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
    let k = Math.max(8, Math.min(area.w / bw, area.h / bh));
    let left = (b.minX + b.maxX) / 2 - (area.x + area.w / 2) / k;
    let top = (b.minY + b.maxY) / 2 + (area.y + area.h / 2) / k;
    // the player's own zoom: pinch, wheel or trackpad, about a point on the floor
    const UZ = OH.userZoom;
    if ((!focus || !(focus.k > 0)) && UZ && UZ.k > 1.001 && UZ.x != null) {
      const zk = k * UZ.k, [ux, uy] = camXY(UZ.x, 0.4, UZ.y);
      k = zk; left = ux - (area.x + area.w / 2) / k; top = uy + (area.y + area.h / 2) / k;
    }
    if (focus && focus.k > 0) {
      const zs = k * 1.8, [fx, fy] = camXY(focus.x, 0.5, focus.y);
      const zl = fx - (area.x + area.w / 2) / zs, zt = fy + (area.y + area.h * 0.62) / zs;
      // ease in screen space, so the zoom feels even
      const kk = lerp(k, zs, focus.k);
      const cxs = lerp((area.x + area.w / 2), (area.x + area.w / 2), focus.k);
      const cxw = lerp((b.minX + b.maxX) / 2, fx, focus.k), cyw = lerp((b.minY + b.maxY) / 2, fy, focus.k);
      const cys = lerp(area.y + area.h / 2, area.y + area.h * 0.62, focus.k);
      left = cxw - cxs / kk; top = cyw + cys / kk; k = kk;
      void zl; void zt;
    }
    F = { left, top, k };
    const o = S.toScreen(0, 0, 0);
    v = { s: k, ox: o.x, oy: o.y };
    return v;
  };
  S.toScreen = (x, y, h) => { const [cx, cy] = camXY(x, h || 0, y); return { x: (cx - F.left) * F.k, y: (F.top - cy) * F.k }; };
  S.toWorld = (sx, sy) => {
    // where a screen point meets the floor
    const cx = sx / F.k + F.left, cy = F.top - sy / F.k;
    const o = basis.p.clone().addScaledVector(basis.r, cx).addScaledVector(basis.u, cy);
    const t = -o.y / basis.f.y;
    return { x: o.x + basis.f.x * t, y: o.z + basis.f.z * t };
  };

  // ---------- quality ----------
  // Tests in a software renderer can ask for the 3D layer every Nth frame (?gl=4).
  // On a slow machine the picture steps down (sharpness, then soft shadows, then shadows)
  // rather than letting the game stutter in front of a room.
  const glq = /[?&]gl=(\d+)/.exec(location.search);
  const GL_EVERY = glq ? Math.max(1, +glq[1]) : 1;
  let frameN = 0, ema = 16, slowFor = 0, level = 0, prevT = 0;
  S.quality = () => level;
  function adapt(now) {
    if (GL_EVERY > 1 || !prevT) { prevT = now; return; }
    const ft = now - prevT; prevT = now;
    if (ft > 250) return; // a tab switch or a pause, not a slow frame
    ema += (ft - ema) * 0.05;
    slowFor = ema > 26 ? slowFor + 1 : 0;
    if (slowFor > 90 && level < 3) {
      level++; slowFor = 0; ema = 16;
      if (level === 1) { cw = -1; maxRatio = 1; }
      if (level === 2) { renderer.shadowMap.type = THREE.PCFShadowMap; sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
      if (level === 3) { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
    }
  }
  let maxRatio = 2;

  // ---------- the frame ----------
  let lastT = performance.now();
  S.draw = function (c, W, cw2, ch2, dpr) {
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const wt = now / 1000;
    if (!renderer) init();
    c.clearRect(0, 0, cw2, ch2);
    adapt(now);
    glCanvas.style.visibility = 'visible';
    const pr = Math.min(dpr, maxRatio, Math.sqrt(4.2e6 / Math.max(1, cw2 * ch2)));
    if (cw !== cw2 || ch !== ch2 || renderer.getPixelRatio() !== pr) { cw = cw2; ch = ch2; renderer.setPixelRatio(pr); renderer.setSize(cw, ch, false); glCanvas.style.width = cw + 'px'; glCanvas.style.height = ch + 'px'; }
    const key = W.map.rows.join('') + '|' + (W.S && W.S.palette ? W.S.palette.accent : '');
    if (roomKey !== key) { roomKey = key; for (const [, o] of placedMap) { if (o.extra) room && room.remove(o.extra); } placedMap.clear(); build(W); for (const [, f] of figs) scene.remove(f.g); figs.clear(); }
    rings();
    if (W.compare) { for (const R of ringPool) R.line.visible = R.fill.visible = R.glow.visible = false; drawCompare(W, now, wt); return; }
    cmp = null;
    const t = W.t || 600;
    sky(t); lightFor(t, W.map);
    // the camera's frustum matches the fit
    cam.left = F.left; cam.right = F.left + cw / F.k; cam.top = F.top; cam.bottom = F.top - ch / F.k;
    // the frustum is in camera space around its position, so shift it to the camera's own origin
    cam.updateProjectionMatrix();

    // ambient life
    live.steam.forEach((s) => { const ph = (wt * 0.6 + s.i / 4) % 1; s.m.position.set(s.x + Math.sin(ph * 6 + s.i) * 0.06, 1.42 + ph * 0.6, s.z); s.m.scale.setScalar(0.04 + ph * 0.06); s.m.material.opacity = 0.55 * (1 - ph); });
    live.plants.forEach((p) => { p.g.rotation.z = Math.sin(wt * 1.2 + p.i) * 0.03; p.g.rotation.x = Math.sin(wt * 0.9 + p.i) * 0.02; });
    if (live.printer) {
      const P = live.printer, busy = (W.people || []).some((e) => e.present && e.mode === 'do' && Math.hypot(e.x - P.x, e.y - P.y) < 1.3);
      P.g.position.x = P.x + (busy ? Math.sin(wt * 50) * 0.012 : 0);
      P.paper.position.z = busy ? 0.3 + ((wt * 0.8) % 1) * 0.1 : 0.3;
    }
    if (live.lift) {
      const Lf = live.lift, near = (W.people || []).some((e) => e.present && Math.hypot(e.x - Lf.x, e.y - Lf.y) < 1.6);
      Lf.open += ((near ? 1 : 0) - Lf.open) * Math.min(1, dt * 6);
      Lf.dA.position.z = -0.21 - Lf.open * 0.34; Lf.dB.position.z = 0.21 + Lf.open * 0.34;
      Lf.lamp.material.color.copy(col(near ? '#33CC8C' : '#FFB800')); Lf.lamp.material.emissive.copy(Lf.lamp.material.color);
    }
    if (live.pizza) { live.pizza.g.visible = t >= 742 && t < 800 && W.mode !== 'build' && W.mode !== 'intro'; live.pizza.open.visible = t >= 746; }
    laptops(wt);
    clockTick(t, t >= 870 && t < 960 && (W.mode === 'live' || W.mode === 'observe'));
    habitBoard(W);
    placed(W, wt);
    trails(W);
    pinGlow(W, wt);

    // people: never inside each other (drawing only)
    const present = (W.people || []).filter((q) => q.present);
    const shown = present.map((e) => ({ e, x: e.x, y: e.y }));
    for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
      const a = shown[i], b = shown[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 0.45) { const push = (0.45 - d) / 2, ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
    }
    const list = shown.map((q) => ({ key: 'p' + q.e.id, e: q.e, x: q.x, y: q.y, it: { person: q.e } }));
    if (W.champ) { const e = Object.assign({ look: OH.JORDAN.look, champion: true, mode: 'do', state: 'stand', fy: 1, fx: 1, walkPhase: 0, id: 99 }, W.champ); list.push({ key: 'champ', e, x: e.x, y: e.y, it: { person: e, champ: true } }); }
    if (W.zoe) { const e = Object.assign({ look: OH.ZOE.look, mode: W.zoe.moving ? 'walk' : 'do', state: 'stand', id: 42 }, W.zoe); list.push({ key: 'zoe', e, x: e.x, y: e.y, it: { person: e, zoe: true } }); }
    const heads = [];
    const frame = now;
    for (const q of list) {
      let f = figs.get(q.key);
      const lookKey = JSON.stringify(q.e.look);
      if (f && f.lookKey !== lookKey) { scene.remove(f.g); f = null; }
      if (!f) { f = figure(q.e.look, { champion: !!q.e.champion }); f.lookKey = lookKey; figs.set(q.key, f); }
      f.seen = frame; f.g.visible = true;
      pose(f, q.e, q.x, q.y + 0.08, wt, dt, W);
      const sitting = f.sit > 0.5;
      const hy = 1.08 + f.body.position.y - (sitting ? 0.02 : 0);
      const sp = S.toScreen(q.x, q.y + 0.08 - f.sit * 0.06 * Math.cos(f.yaw), hy);
      heads.push({ x: sp.x, y: sp.y, it: q.it, z: q.y });
    }
    for (const [k2, f] of figs) if (f.seen !== frame) { f.g.visible = false; f.px = null; }
    heads.sort((a, b) => a.z - b.z);
    S.heads = heads;
    if (++frameN % GL_EVERY === 0) renderer.render(scene, cam);
  };
  // the 2D layer draws the pitch; hide the office underneath it
  S.hide = function () { if (glCanvas) glCanvas.style.visibility = 'hidden'; };
})();
