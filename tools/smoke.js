// node tools/smoke.js [width] [height] : plays level 1 with real clicks and screenshots each screen.
// Screenshots go to $SHOTS (default: ./shots). Reports console errors and anything covering the board.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const W = +(process.argv[2] || 1920), H = +(process.argv[3] || 1080);
const OUT = process.env.SHOTS || path.join(__dirname, '..', 'shots');
const FAST = process.env.FAST === '1';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 1000 });
  const errors = [], overlaps = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + (process.env.GL ? '?gl=' + process.env.GL : ''));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(700);
  const taken = new Set();
  const shot = async (n, once) => { if (once && taken.has(n)) return; taken.add(n); await page.screenshot({ path: `${OUT}/${W}x${H}-${n}.png` }); console.log('shot', n); };
  const click = async (sel) => { await page.click(sel); await page.waitForTimeout(300); };
  const screenOf = (x, y, h) => page.evaluate(([x, y, h]) => OH.R.screenOf(x, y, h), [x, y, h || 0]);
  // does any interface element cover the board?
  const checkCover = async (label) => {
    const hit = await page.evaluate(() => {
      const a = OH.R.area, out = [];
      for (const id of ['dock', 'hud', 'presHint']) {
        const el = document.getElementById(id); if (!el || el.classList.contains('hidden')) continue;
        const r = el.getBoundingClientRect();
        const L = OH.UI.level();
        const tl = OH.Scene.toScreen(0.8, 1, 1.75), br = OH.Scene.toScreen(L.map.w - 0.8, L.map.h - 1, 0); // the room
        const bx = tl.x, by = tl.y, bw = br.x - tl.x, bh = br.y - tl.y;
        const ix = Math.max(0, Math.min(r.right, bx + bw) - Math.max(r.left, bx)), iy = Math.max(0, Math.min(r.bottom, by + bh) - Math.max(r.top, by));
        if (ix * iy > 400 && id !== 'hud' && OH.UI.phase() !== 'intro') out.push(id + ' ' + Math.round(ix) + 'x' + Math.round(iy));
        if (id === 'hud') { for (const c of el.querySelectorAll('.on, .iconbtn, .floor-chip')) { const q = c.getBoundingClientRect(); const jx = Math.max(0, Math.min(q.right, bx + bw) - Math.max(q.left, bx)), jy = Math.max(0, Math.min(q.bottom, by + bh) - Math.max(q.top, by)); if (jx * jy > 200 && OH.UI.phase() !== 'intro') out.push('hud ' + (c.id || c.className)); } }
      }
      return out;
    });
    if (hit.length) overlaps.push(label + ': ' + hit.join(', '));
  };
  await shot('01-start');
  await click('.flr:not(.locked)');
  await page.waitForTimeout(2600);
  await shot('02-intro');
  await checkCover('intro');
  await page.waitForFunction(() => OH.UI.world().live && OH.UI.world().live.length, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const ip = await page.evaluate(() => { const e = OH.UI.world().live[0].e; return OH.R.screenOf(e.x, e.y, 0.7); });
  await page.mouse.click(ip.x, ip.y);
  await page.waitForSelector('#dkGo', { timeout: 60000 });
  await page.waitForTimeout(600);
  await shot('02b-intro-done');
  await click('#dkGo');
  await page.waitForTimeout(3500);
  await shot('03-observe');
  if (FAST) await page.keyboard.press('n');
  await page.waitForFunction(() => OH.UI.phase() === 'summary', null, { timeout: 120000 });
  await page.waitForTimeout(1200);
  await shot('04-summary');
  await checkCover('summary');
  await click('#dkGo');
  await page.waitForTimeout(500);
  await shot('05-build');
  await checkCover('build');
  // place a poster by the kitchen door: tap the spot, then the option twice (touch) or once (mouse)
  const placeAt = async (slotId, k) => {
    const p = await page.evaluate((id) => { const L = OH.UI.level(), sl = L.slots.find((q) => q.id === id); if (sl.type === 'desk') { const d = L.map.desks[sl.desk]; return OH.R.screenOf(d.x + 0.5, d.y + 0.5, 0.5); } return OH.R.screenOf(sl.x, sl.y, sl.h != null ? sl.h : 0.5); }, slotId);
    await page.mouse.click(p.x, p.y); await page.waitForTimeout(350);
    const i = await page.evaluate((k) => [...document.querySelectorAll('#ring .ro')].findIndex((b) => b.getAttribute('aria-label') === OH.INTERVENTIONS[k].name), k);
    if (i < 0) return false;
    await page.click(`#ring .ro[data-i="${i}"]`); await page.waitForTimeout(200);
    if (await page.$('#ring:not(.hidden)')) await page.click(`#ring .ro[data-i="${i}"]`);
    await page.waitForTimeout(300);
    return true;
  };
  await placeAt('w-door', 'poster');
  if (process.env.HERRING) { await placeAt('s-desk', 'fine'); await placeAt('w-pod', 'scary'); }
  const p2 = await page.evaluate(() => { const sl = OH.UI.level().slots.find((q) => q.id === 'w-pod'); return OH.R.screenOf(sl.x, sl.y, sl.h); });
  await page.mouse.click(p2.x, p2.y); await page.waitForTimeout(400);
  const b0 = await page.$('#ring .ro'); if (b0) { const bb = await b0.boundingBox(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.tap ? null : null; await page.click('#ring .ro[data-i="0"]'); }
  await page.waitForTimeout(300);
  await shot('06-build-ring');
  await checkCover('ring');
  await page.mouse.click(p2.x, p2.y); await page.waitForTimeout(200);
  await placeAt('desk-1', 'note');
  await shot('07-build-placed');
  for (let r = 0; r < 3; r++) {
    await click('#dkGo');
    let t = 0;
    while (t++ < 400) {
      const st = await page.evaluate(() => { const G = OH.Sim.G; return { phase: OH.UI.phase(), live: G.live.map((l) => ({ x: l.e.x, y: l.e.y })), n: G.ctx.nudge.n }; });
      if (st.phase !== 'live') break;
      if (st.live.length && st.n > 0) { const p = await screenOf(st.live[0].x, st.live[0].y + 0.15, 0.7); await page.mouse.click(p.x, p.y); await shot('08-live-nudge', true); }
      if (t === 12) { await shot('09-live-r' + r); await checkCover('live'); }
      await page.waitForTimeout(250);
    }
    if (r < 2) { await page.waitForFunction(() => OH.UI.phase() === 'build', null, { timeout: 30000 }); await page.waitForTimeout(500); await shot('10-between-r' + r); if (r === 0) { await placeAt('soc-coffee', 'champion'); if (process.env.HERRING) await placeAt('soc-corr', 'shame'); } if (r === 1 && process.env.HERRING) await placeAt('meet', 'training'); }
  }
  await page.waitForFunction(() => ['score', 'reveal'].includes(OH.UI.phase()), null, { timeout: 60000 });
  if (await page.evaluate(() => OH.UI.phase() === 'reveal')) {
    await page.waitForTimeout(1500); await shot('10c-reveal-mid'); await checkCover('reveal');
    await page.waitForTimeout(4500); await shot('10d-reveal');
    await click('#dkGo');
  }
  await page.waitForFunction(() => OH.UI.phase() === 'score', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await shot('11-score');
  const fontsOk = await page.evaluate(() => document.fonts.check('italic 900 20px "Barlow Condensed"') && document.fonts.check('700 16px "DM Sans"'));
  console.log('FONTS LOCAL', fontsOk);
  if (await page.$('#scPitch')) {
    await page.click('#scPitch'); await page.waitForTimeout(500);
    await shot('12-pitch-intro');
    await page.click('#ptGo'); await page.waitForTimeout(6000);
    await shot('13-pitch-play');
    await page.keyboard.press('n'); await page.waitForTimeout(1500);
    await shot('14-pitch-result');
    if (await page.$('#ptEnd')) { await page.click('#ptEnd'); await page.waitForTimeout(800); await shot('15-closing'); }
  }
  console.log('OVERLAPS', overlaps.length ? overlaps : 'none');
  console.log('ERRORS', errors.length ? errors : 'none');
  await browser.close();
})();
