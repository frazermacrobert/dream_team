// node tools/record.js <out-dir> : records a full presenter-mode run at 1920x1080 as a fallback video.
// Plays a sensible plan with human-ish nudge timing, then the board pitch and the closing card.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = process.argv[2] || path.join(__dirname, '..', 'shots');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('oh.presenter', 'true'); });
  await page.reload(); await page.waitForTimeout(3500);
  const waitPhase = (p, ms) => page.waitForFunction((p) => OH.UI.phase() === p, p, { timeout: ms || 120000 });
  // a visible cursor, so the video shows what was tapped
  await page.addStyleTag({ content: '#fakecur{position:fixed;width:34px;height:34px;border-radius:50%;border:4px solid #fff;box-shadow:0 0 0 3px #120E2A;z-index:99;pointer-events:none;transform:translate(-50%,-50%);transition:left .35s ease, top .35s ease}' });
  await page.evaluate(() => { const c = document.createElement('div'); c.id = 'fakecur'; c.style.left = '50%'; c.style.top = '50%'; document.body.appendChild(c); });
  const tap = async (x, y) => { await page.evaluate(([x, y]) => { const c = document.getElementById('fakecur'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [x, y]); await page.waitForTimeout(380); await page.mouse.click(x, y); };
  const clickSel = async (sel) => { const bb = await (await page.$(sel)).boundingBox(); await tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  await clickSel('.flr:not(.locked)');
  await page.waitForFunction(() => OH.UI.world().live && OH.UI.world().live.length, null, { timeout: 10000 });
  await page.waitForTimeout(1300);
  const ip = await page.evaluate(() => { const e = OH.UI.world().people[0]; return OH.R.screenOf(e.x, e.y, 0.7); });
  await tap(ip.x, ip.y);
  await page.waitForSelector('#dkGo', { timeout: 15000 }); await page.waitForTimeout(2500);
  await clickSel('#dkGo');
  await waitPhase('summary'); await page.waitForTimeout(4500);
  await clickSel('#dkGo');
  const place = async (id, k) => {
    const p = await page.evaluate((id) => { const L = OH.UI.level(), sl = L.slots.find((q) => q.id === id); if (sl.type === 'desk') { const d = L.map.desks[sl.desk]; return OH.R.screenOf(d.x + 0.5, d.y + 0.5, 0.5); } return OH.R.screenOf(sl.x, sl.y, sl.h); }, id);
    await tap(p.x, p.y); await page.waitForTimeout(600);
    const i = await page.evaluate((k) => [...document.querySelectorAll('#ring .ro')].findIndex((b) => b.getAttribute('aria-label') === OH.INTERVENTIONS[k].name), k);
    if (i < 0) { await page.keyboard.press('Escape'); return; }
    await clickSel(`#ring .ro[data-i="${i}"]`); await page.waitForTimeout(900);
    if (await page.$('#ring:not(.hidden)')) await clickSel(`#ring .ro[data-i="${i}"]`);
    await page.waitForTimeout(700);
  };
  const worst = await page.evaluate(() => { const L = OH.UI.level(); const h = OH.Sim.hotspots(L, L.history[0].incidents, 0); const top = Object.entries(h.desks).sort((a, b) => b[1] - a[1])[0]; return top ? 'desk-' + L.people[+top[0]].desk.i : 'desk-1'; });
  const plans = [[['w-door', 'poster'], [worst, 'note']], [['soc-coffee', 'champion'], ['s-desk', 'screen']], [['meet', 'huddle']]];
  for (let r = 0; r < 3; r++) {
    await waitPhase('build', 30000); await page.waitForTimeout(2500);
    for (const [id, k] of plans[r]) await place(id, k);
    await page.waitForTimeout(800);
    await clickSel('#dkGo');
    let n = 0;
    while ((await page.evaluate(() => OH.UI.phase())) === 'live' && n++ < 800) {
      const st = await page.evaluate(() => ({ live: OH.Sim.G.live.map((l) => ({ x: l.e.x, y: l.e.y, age: OH.Sim.G.t - l.t0 })), n: OH.Sim.G.ctx.nudge.n, hold: OH.Sim.G.hold }));
      const tgt = st.live.find((l) => l.age > 1.2);
      if (tgt && st.n > 0 && !st.hold) { const p = await page.evaluate(([x, y]) => OH.R.screenOf(x, y + 0.15, 0.7), [tgt.x, tgt.y]); await tap(p.x, p.y); }
      await page.waitForTimeout(120);
    }
  }
  await page.waitForFunction(() => ['score', 'reveal'].includes(OH.UI.phase()), null, { timeout: 120000 });
  if (await page.evaluate(() => OH.UI.phase() === 'reveal')) { await page.waitForTimeout(6000); await clickSel('#dkGo'); }
  await waitPhase('score'); await page.waitForTimeout(5000);
  if (await page.$('#scPitch')) {
    await clickSel('#scPitch'); await page.waitForTimeout(3000);
    await clickSel('#ptGo');
    // a decent pitcher: answers the nearest objection, grabs evidence when it is safe
    while (await page.evaluate(() => OH.Pitch.active())) {
      await page.evaluate(() => { const S = OH.Pitch.state(); const o = S.objs.filter((q) => q.kind === 'obj').sort((a, b) => b.y - a.y)[0]; const c = S.objs.find((q) => q.kind === 'crate'); const t = o && o.y > 0.45 ? o : c || o; if (t) S.tx = t.x; });
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(3500);
    await clickSel('#ptEnd'); await page.waitForTimeout(6000);
    await page.screenshot({ path: path.join(OUT, 'closing-1920.png') });
  }
  const video = page.video();
  await ctx.close();
  const vp = await video.path();
  const dest = path.join(OUT, 'office-hours-presenter-run.webm');
  fs.renameSync(vp, dest);
  console.log('VIDEO', dest, (fs.statSync(dest).size / 1e6).toFixed(1) + ' MB');
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close();
})();
