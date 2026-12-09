// The arcade runs at the same speed whatever the screen's refresh rate: fakes a 60, 120 and 144 Hz screen and a slow 30 fps phone,
// and measures how far the background stars travel in two seconds. Offline (offlineDb). Serve the repo on 8123, then: node tools/tests/arcade-speed.js
const { chromium } = require('playwright'); const { offlineDb } = require('../offline-db.js');
let fails = 0; const check = (ok, what, extra) => { if (!ok) fails++; console.log((ok ? 'OK   ' : 'FAIL ') + what + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); };
async function travel(b, hz){
  const p = await (await b.newContext()).newPage(); await offlineDb(p);
  await p.addInitScript(hz => { const step = 1000 / hz; window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), step); }, hz);   /* a screen refreshing hz times a second */
  await p.goto('http://localhost:8123/', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const start = await p.evaluate(() => { window.__moved = 0; const s0 = stars.map(s => s.y); window.__s0 = s0; return stars.length; });
  /* add up each star's travel, allowing for the wrap back to the top */
  await p.evaluate(() => { let prev = stars.map(s => s.y); window.__iv = setInterval(() => { stars.forEach((s, i) => { const d = s.y - prev[i]; window.__moved += d >= 0 ? d : d + H; prev[i] = s.y; }); }, 20); });
  await p.waitForTimeout(2000);
  const moved = await p.evaluate(() => { clearInterval(window.__iv); return window.__moved / stars.length; });
  await p.context().close(); return +moved.toFixed(1);
}
(async () => {
  const b = await chromium.launch();
  const r = {}; for (const hz of [60, 120, 144, 30]) r[hz] = await travel(b, hz);
  console.log('   star travel in 2 s, by refresh rate:', JSON.stringify(r));
  check(Math.abs(r[120] / r[60] - 1) < 0.12, 'a 120 Hz screen runs at the same speed as 60 Hz', (r[120] / r[60]).toFixed(2));
  check(Math.abs(r[144] / r[60] - 1) < 0.12, 'so does 144 Hz', (r[144] / r[60]).toFixed(2));
  check(Math.abs(r[30] / r[60] - 1) < 0.15, 'and a slow 30 fps phone catches up', (r[30] / r[60]).toFixed(2));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  await b.close();
})();
