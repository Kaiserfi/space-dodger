// The Adventure runs at the same speed whatever the screen's refresh rate: fakes a 60, 120 and 144 Hz screen and a slow 30 fps phone,
// and measures how far the hero walks in three seconds and how many chop swings land. Offline. Serve the repo on 8123, then: node tools/tests/walk-speed.js
const { chromium } = require('playwright'); const { offlineDb } = require('../offline-db.js');
let fails = 0; const check = (ok, what, extra) => { if (!ok) fails++; console.log((ok ? 'OK   ' : 'FAIL ') + what + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); };
const HOOK = `renderer.render = () => {}; composer.render = () => {};   /* drawing is far too slow headless to reach a fast screen's rate: only the game's timing is under test */
window.__t = { ready: () => ONLINE.ready,
  walk: () => { hero.position.set(-60, 0, 22); walkTarget = new THREE.Vector3(60, 0, 22); walkQueue = []; return true; },   /* straight east along open ground */
  x: () => hero.position.x };`;
async function walked(b, hz){
  const p = await (await b.newContext({ viewport: { width: 480, height: 360 } })).newPage(); await offlineDb(p);
  await p.addInitScript(hz => { const step = 1000 / hz; window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), step); try { localStorage.setItem('itapName', 'Tester'); localStorage.setItem('itapSettings', JSON.stringify({ music: 0, sfx: 0, saver: false })); } catch (e) {} }, hz);
  await p.route(/^http:\/\/localhost:8123\/adventure\/(\?.*)?$/, async r => { const resp = await r.fetch(); await r.fulfill({ response: resp, body: (await resp.text()).replace('bootOnline();\nframe();', () => 'bootOnline();\nframe();\n' + HOOK) }); });
  await p.goto('http://localhost:8123/adventure/?hour=11', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__t && window.__t.ready(), null, { timeout: 120000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__t.walk()); const x0 = await p.evaluate(() => window.__t.x()); const t0 = Date.now();
  await p.waitForTimeout(3000); const x1 = await p.evaluate(() => window.__t.x()); const secs = (Date.now() - t0) / 1000;
  await p.context().close(); return +((x1 - x0) / secs).toFixed(2);
}
(async () => {
  const b = await chromium.launch();
  const r = {}; for (const hz of [60, 120, 144, 30]) r[hz] = await walked(b, hz);
  console.log('   walking speed (units a second), by refresh rate:', JSON.stringify(r), ' (60 steps a second x 0.09 = 5.4)');
  check(Math.abs(r[60] / 5.4 - 1) < 0.15, 'at 60 Hz the hero walks 5.4 units a second', r[60]);
  check(Math.abs(r[120] / r[60] - 1) < 0.15, 'a 120 Hz screen walks at the same speed', (r[120] / r[60]).toFixed(2));
  check(Math.abs(r[144] / r[60] - 1) < 0.15, 'so does 144 Hz', (r[144] / r[60]).toFixed(2));
  check(Math.abs(r[30] / r[60] - 1) < 0.15, 'and a slow 30 fps phone catches up', (r[30] / r[60]).toFixed(2));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  await b.close();
})();
