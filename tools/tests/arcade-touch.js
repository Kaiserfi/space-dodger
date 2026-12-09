// Touch steering moves the ship (Space Dodger) and the player (the crawler) at the same speed as the arrow keys, so a phone plays like a PC.
// Offline (offlineDb). Serve the repo on 8123, then: node tools/tests/arcade-touch.js
const { chromium } = require('playwright'); const { offlineDb } = require('../offline-db.js');
let fails = 0; const check = (ok, what, extra) => { if (!ok) fails++; console.log((ok ? 'OK   ' : 'FAIL ') + what + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); await offlineDb(p);
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });   /* the test steps the games itself */
  await p.goto('http://localhost:8123/', { waitUntil: 'load' }); await p.waitForTimeout(800);
  const dodger = await p.evaluate(() => { start(); state = 'play'; const out = {};
    ship.x = 100; keys.ArrowRight = true; touchX = null; update(); out.keys = +(ship.x - 100).toFixed(2); keys.ArrowRight = false;
    ship.x = 100; touchX = 400; update(); out.touch = +(ship.x - 100).toFixed(2); touchX = null; return out; });
  check(dodger.keys > 0 && Math.abs(dodger.touch - dodger.keys) < 0.01, 'Space Dodger: touch steers at the same speed as the keys', dodger);
  const crawl = await p.evaluate(() => { startCrawler(); const c = crawler, out = {}; c.countdown = 0;
    const x0 = c.px; keys.ArrowRight = true; crawlerPtr = null; crawlerUpdate(); out.keys = +(c.px - x0).toFixed(2); keys.ArrowRight = false;
    const x1 = c.px; crawlerPtr = { x: c.px + 200, y: c.py }; crawlerUpdate(); out.touch = +(c.px - x1).toFixed(2); crawlerPtr = null; return out; });
  check(crawl.keys > 0 && Math.abs(crawl.touch - crawl.keys) < 0.01, 'the crawler: touch moves at the same speed as the keys', crawl);
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  await b.close();
})();
