// node tools/smoke.js [width] [height] : plays level 1 with real clicks and screenshots each screen.
// Screenshots go to $SHOTS (default: ./shots). Prints any console errors at the end.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const W = +(process.argv[2] || 1920), H = +(process.argv[3] || 1080);
const OUT = process.env.SHOTS || path.join(__dirname, '..', 'shots');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 1000 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(700);
  const taken = new Set();
  const shot = async (n, once) => { if (once && taken.has(n)) return; taken.add(n); await page.screenshot({ path: `${OUT}/${W}x${H}-${n}.png` }); console.log('shot', n); };
  const click = async (sel) => { await page.click(sel); await page.waitForTimeout(300); };
  const tapWorld = async (x, y) => {
    const p = await page.evaluate(([x, y]) => { const v = OH.R.view(); return { x: v.ox + x * v.s, y: v.oy + y * v.s }; }, [x, y]);
    await page.mouse.click(p.x, p.y);
  };
  // walk Zoë towards a world point in steps, tapping only what is on screen, then tap the spot itself
  const goTo = async (x, y) => {
    for (let i = 0; i < 8; i++) {
      const st = await page.evaluate(([x, y]) => {
        const v = OH.R.view(), a = OH.R.area, z = OH.UI.world().zoe;
        const sx = v.ox + x * v.s, sy = v.oy + y * v.s;
        return { d: Math.hypot(z.x - x, z.y - y), sx, sy, cx: Math.max(a.x + 40, Math.min(a.x + a.w - 40, sx)), cy: Math.max(a.y + 50, Math.min(a.y + a.h - 90, sy)), open: !document.getElementById('picker').classList.contains('hidden') };
      }, [x, y]);
      if (st.open) return;
      await page.mouse.click(st.cx, st.cy);
      await page.waitForTimeout(1300);
    }
  };
  await shot('01-start');
  await click('.flr:not(.locked)');
  await page.waitForTimeout(400);
  await shot('02-observe-coach');
  await click('#coachBtn');
  await page.waitForSelector('#caption:not(.hidden)', { timeout: 30000 });
  await page.waitForTimeout(600);
  await shot('03-observe-incident');
  await page.waitForSelector('#summary:not(.hidden)', { timeout: 120000 });
  await page.waitForTimeout(1800);
  await shot('04-summary');
  await click('#btnToPlan');
  await shot('05-plan-coach');
  await click('#coachBtn');
  await goTo(8.5, 3.5);
  await page.waitForTimeout(600);
  await shot('06-plan-picker');
  await page.click('.pk-card:not([disabled])');
  await page.waitForTimeout(500);
  await goTo(3.5, 2.4);
  await page.waitForTimeout(600);
  if (await page.$('#picker:not(.hidden) .pk-card')) await page.click('.pk-card[data-i="0"]');
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowDown'); await page.waitForTimeout(500); await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(500);
  await shot('07-plan-placed');
  await click('#btnReady');
  await shot('08-live-coach');
  await click('#coachBtn');
  for (let i = 0; i < 260; i++) {
    const st = await page.evaluate(() => { const G = OH.Sim.G; return { live: G && G.live.map((l) => ({ x: l.e.x, y: l.e.y })), coach: !document.getElementById('coach').classList.contains('hidden'), score: !document.getElementById('scrScore').classList.contains('hidden') }; });
    if (st.score) break;
    if (st.coach) { await shot('09-live-firstopen', true); await page.click('#coachBtn').catch(() => {}); }
    if (st.live && st.live.length) { await tapWorld(st.live[0].x, st.live[0].y - 0.15); await page.waitForTimeout(150); await shot('10-live-nudge', true); }
    if (i === 30) await shot('10b-live-mid');
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(1500);
  await shot('11-score');
  if (await page.$('#scPitch')) await page.click('#scPitch'); else await page.click('#scAdjust');
  await page.waitForTimeout(500);
  await shot('12-pitch-intro');
  if (await page.$('#ptGo')) {
    await page.click('#ptGo');
    await page.waitForTimeout(7000);
    await shot('13-pitch-play');
    await page.keyboard.press('n');
    await page.waitForTimeout(1500);
    await shot('14-pitch-result');
  }
  console.log('ERRORS', errors.length ? errors : 'none');
  await browser.close();
})();
