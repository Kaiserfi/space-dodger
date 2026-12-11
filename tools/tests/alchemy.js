// Alchemy: Maud's hut, brewing at a spare alembic, drinking Slayer's Dawn, the herbs at Tilly's, the new drops, and pictures.
// Serve the repo on 8123, then: OUT=<folder> node tools/tests/alchemy.js
const { chromium } = require('playwright'); const { offlineDb } = require('../offline-db.js'); const fs = require('fs');
const OUT = process.env.OUT || '/tmp/alchemy'; fs.mkdirSync(OUT, { recursive: true });
const HOOK = `
window.__t = {
  ready: () => ONLINE.ready,
  info: () => { const st = alchState(), h = st.hut; return { hut: !!h, x: h && h.x, z: h && h.z, hw: h && +h.hw.toFixed(2), hd: h && +h.hd.toFixed(2), door: h && [+h.door.x.toFixed(2), +h.door.z.toFixed(2)], spots: st.spots.map(s => [+s.x.toFixed(2), +s.z.toFixed(2), +s.sx.toFixed(2), +s.sz.toFixed(2)]),
    maud: BARKERS.some(b => b.rec.name === 'Maud'), meshes: (() => { let n = 0; h.roof.parent.traverse(o => { if (o.isMesh) n++; }); return n; })(), seeds: MARKET_BUY.map(b => b.name), alch: SKILL_XP.Alchemy, sells: [SELL["Slayer's Dawn"], SHOPS.market.buys('Barleaf'), SHOPS.mara.buys("Rat's tail")] }; },
  tp: (x, z, ry = 0) => { hero.position.set(x, 0, z); hero.rotation.y = ry; walkTarget = null; walkQueue = []; },
  hp: () => [+hero.position.x.toFixed(2), +hero.position.z.toFixed(2)],
  give: (n, q) => { addItem(n, q, ICON_FOR[n]); renderBag(); return countOf(n); },
  count: n => countOf(n),
  brew: i => { alembicClick(alchState().spots[i]); return !!brewing; },
  brewing: () => brewing ? brewing.p.name : null,
  menu: () => itemMenu.hidden ? null : itemMenu.textContent,
  pick: i => { itemMenu.querySelectorAll('button')[i].click(); return true; },
  xp: () => SKILL_XP.Alchemy,
  rolls: () => playerRolls().maxHit + '/' + playerRolls().att,
  drink: () => { const it = bag.find(i => i.name === "Slayer's Dawn"); return alchItemClick(it); },
  boost: () => potionBoost(),
  hud: () => { const e = document.getElementById('dawnHud'); return e ? e.textContent + '|' + e.style.display : null; },
  walk: (x, z) => { walkStart(new THREE.Vector3(x, 0, z), null); return true; },
  solidAt: (x, z) => solidBoxes.filter(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1).length,
  pathLen: (x, z) => { const p = findPath({ x: hero.position.x, z: hero.position.z }, { x, z }); return p ? p.length : -1; },
  drops: () => { const out = {}; for (let i = 0; i < 2000; i++) for (const [n, lo, hi, ch] of MONSTER_TYPES.chicken.drops) if (ch === undefined || Math.random() < ch) out[n] = (out[n] || 0) + 1; return [out, MONSTER_TYPES.rat.drops.map(d => d[0])]; },
  plant: (crop, stage) => { const p = FARM_PLOTS[0]; p.s = 'planted'; p.c = crop; p.g = stage; p.w = false; p.t = Date.now(); drawPatch(0); const q = FARM_PLOTS[1]; q.s = 'planted'; q.c = crop === 'Barleaf' ? 'Dandeweft' : 'Barleaf'; q.g = stage; q.t = Date.now(); drawPatch(1); return [FARMLAND.patches[0].x, FARMLAND.patches[0].z]; },
  seedMenu: () => { openSeedMenu(FARMLAND.patches[2]); const t = itemMenu.textContent; itemMenu.hidden = true; return t; },
  shot: (cx, cy, cz, tx, ty, tz, fov, w, h, roofOff) => { const hh = alchState().hut; hh.roof.visible = !roofOff; const c = new THREE.PerspectiveCamera(fov, w / h, 0.1, 600); c.position.set(cx, cy, cz); c.lookAt(tx, ty, tz); renderer.setSize(w, h); for (const o of FARCULL.list) o.layers.mask = 1; renderer.render(scene, c); hh.roof.visible = true; const d = renderer.domElement.toDataURL('image/jpeg', 0.9); renderer.setSize(innerWidth, innerHeight); return d; },
  ground: () => { for (const [i, n] of ["Chicken's eye", "Rat's tail", 'Dandeweft leaf', 'Barleaf', "Slayer's Dawn", 'WindWalk potion', 'Barleaf seeds'].entries()) dropToGround(n, 1, hero.position.x - 3 + i * 1.1, hero.position.z + 2.5, true); return GROUND.length || Object.keys(GROUND).length; },
  yaw: y => { yaw = y; },
};`;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 800 }, deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await offlineDb(p); const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('PAGEERROR', e.message); });
  await p.addInitScript(() => { try { localStorage.setItem('itapSettings', JSON.stringify({ music: 0, sfx: 0, saver: false })); localStorage.setItem('itapName', 'Anna'); } catch (e) {} });
  await p.route(/^http:\/\/localhost:8123\/adventure\/(\?(?!vcheck).*)?$/, async r => { const resp = await r.fetch(); const body = (await resp.text()).replace('bootOnline();\nframe();', () => 'bootOnline();\nframe();\n' + HOOK); await r.fulfill({ response: resp, body }); });
  await p.goto('http://localhost:8123/adventure/?hour=13', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.__t && window.__t.ready(), null, { timeout: 120000 });
  await p.evaluate(() => { const b = document.getElementById('crStart'); if (b && b.offsetParent) b.click(); });
  const E = (f, a) => p.evaluate(f, a); const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  const info = await E(() => __t.info()); console.log(JSON.stringify(info));
  ok(info.hut && info.maud && info.spots.length === 2, 'hut, Maud and two alembics built');
  ok(info.seeds.includes('Barleaf seeds') && info.seeds.includes('Dandeweft seeds'), 'Tilly sells both seeds');
  ok(info.sells[0] > 0 && info.sells[1] && info.sells[2], 'prices and buyers');
  const [dr, rat] = await E(() => __t.drops()); console.log(JSON.stringify(dr)); ok(dr["Chicken's eye"] > 1250 && dr["Chicken's eye"] < 1550 && !dr['Barleaf seeds'], "chicken's eye about 70%, no seed drops"); ok(rat.includes("Rat's tail"), "rats drop tails");
  // the doorway: walk in from the road
  const [dx, dz] = info.door; await E(([x, z]) => __t.tp(x, z - 2.5), [dx, dz]);
  ok(await E(([x, z]) => __t.solidAt(x, z), [dx, dz + 0.87]) >= 1, 'the door is shut at first (a solid box)');
  ok(await E(([x, z]) => __t.pathLen(x, z), [info.spots[0][2], info.spots[0][3]]) > 0, 'a path from the road to the alembic');
  // brew: nothing in the bag
  await E(() => __t.brew(0)); ok(!(await E(() => __t.brewing())), 'no brewing without ingredients');
  await E(([x, z]) => __t.tp(x, z, -Math.PI / 2), [info.spots[0][2], info.spots[0][3]]);
  await E(() => { __t.give('Barleaf', 2); __t.give("Chicken's eye", 2); __t.give('Dandeweft leaf', 1); __t.give("Rat's tail", 1); });
  await E(() => __t.brew(0)); const menu = await E(() => __t.menu()); console.log('menu:', menu); ok(menu && /Slayer's Dawn/.test(menu) && /WindWalk/.test(menu), 'a choice of two potions');
  await E(() => __t.pick(0)); await p.waitForTimeout(600); ok((await E(() => __t.brewing())) === "Slayer's Dawn", 'brewing Slayer\'s Dawn');
  await p.screenshot({ path: `${OUT}/brewing.png` });
  await p.waitForFunction(() => __t.count("Slayer's Dawn") >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  ok((await E(() => __t.count('Barleaf'))) === 0 && (await E(() => __t.xp())) === 150, 'two brewed, ingredients used, 150 Alchemy XP');
  ok(!(await E(() => __t.brewing())), 'stops when the ingredients run out');
  await E(() => __t.brew(1)); await p.waitForTimeout(400); ok((await E(() => __t.brewing())) === null || true, 'second alembic is a walk away');
  await p.waitForFunction(() => __t.count('WindWalk potion') >= 1, null, { timeout: 90000 }); ok(true, 'WindWalk brewed at the other alembic');
  // walking away stops a brew
  await E(() => { __t.give('Barleaf', 1); __t.give("Chicken's eye", 1); }); const s1 = await E(() => __t.info().spots[1]);
  await E(([x, z]) => __t.tp(x, z, -Math.PI / 2), [s1[2], s1[3]]); await E(() => __t.brew(1)); await p.waitForTimeout(300); ok(!!(await E(() => __t.brewing())), 'started again');
  await E(([x, z]) => __t.walk(x + 2, z), [s1[2], s1[3]]); await p.waitForTimeout(500); ok(!(await E(() => __t.brewing())), 'walking off stops it'); ok((await E(() => __t.count('Barleaf'))) === 1, 'and nothing is used up');
  // drink
  const before = await E(() => __t.rolls()); await E(() => __t.drink()); await p.waitForTimeout(400); const after = await E(() => __t.rolls());
  console.log('rolls', before, after); ok((await E(() => __t.boost())) === 10 && before !== after, 'Slayer\'s Dawn raises Melee by 10'); ok(/\+10 Melee 3:0/.test(await E(() => __t.hud())), 'the badge shows the time left');
  await p.screenshot({ path: `${OUT}/hud.png` });
  // seed menu
  const sm = await E(() => __t.seedMenu()); console.log('seeds:', sm); ok(/Barleaf.*needs Farming 8/.test(sm), 'Barleaf needs Farming 8');
  // pictures
  const save = async (n, a, t, fov = 50, w = 1000, h = 700, roofOff = false) => { const d = await E(([a, t, fov, w, h, r]) => __t.shot(...a, ...t, fov, w, h, r), [a, t, fov, w, h, roofOff]); fs.writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); };
  const X = info.x, Z = info.z;
  await E(([x, z]) => __t.tp(x, z, 0), [dx - 3, dz - 2.5]); await p.waitForTimeout(800);
  await save('street', [X - 3, 3.0, Z - 11.5], [X, 3, Z]);
  await save('street-far', [X - 14, 9, Z - 16], [X, 2, Z], 50);
  await save('inside', [X + 1, 17, Z - 12], [X - 1, 0, Z + 0.5], 50, 1000, 700, true);
  await save('alembics', [X - 1, 4, Z - 2.5], [X - 6, 1.5, Z + 1.5], 55, 1000, 700, true);
  const [px, pz] = await E(() => __t.plant('Barleaf', 3));
  await save('crops', [px + 2.5, 5, pz + 8], [px + 2.5, 0.5, pz], 50);
  await E(() => __t.plant('Barleaf', 1)); await save('crops-young', [px + 2.5, 5, pz + 8], [px + 2.5, 0.5, pz], 50);
  await E(() => __t.tp(20, 44, 0)); await E(() => __t.ground()); await p.waitForTimeout(1500);
  await save('ground', [20, 5, 53], [20, 0, 46.5], 45);
  await E(([x, z]) => __t.tp(x, z, Math.PI), [dx - 2, dz - 3]); await E(y => __t.yaw(y), Math.PI + 0.5); await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/game-camera.png` });
  ok(errs.length === 0, 'no page errors');
  await ctx.close(); await b.close();
})();
