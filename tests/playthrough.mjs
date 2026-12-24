import { chromium } from '/home/hatch/workspace/custom-skills/animation-kit/node_modules/playwright/index.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = new URL('../game', import.meta.url).pathname;
const mime = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => {
  const rel = q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0];
  fs.readFile(path.join(root, rel), (e, d) => {
    if (e) { r.writeHead(404); r.end(); }
    else { r.writeHead(200, { 'content-type': mime[path.extname(rel)] || 'application/octet-stream' }); r.end(d); }
  });
});
await new Promise(r => srv.listen(8958, r));
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1100, height: 700 } });
const errs = [], netRefs = [];
pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('pageerror', e => errs.push('' + e));
pg.on('request', req => { if (!req.url().startsWith('http://127.0.0.1:8958')) netRefs.push(req.url()); });
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL'), name, extra); };
const ev = (fn, arg) => pg.evaluate(fn, arg);

await pg.goto('http://127.0.0.1:8958/index.html');
await pg.waitForFunction(() => window.__game, null, { timeout: 60000 });
check('boots, title visible', await ev(() => !document.getElementById('titlePanel').classList.contains('hidden')));
await pg.click('#btnNew');
await pg.waitForTimeout(700);
check('new game HUD + stage0', await ev(() => __game.state.mainStage === 0 && !document.getElementById('hud').classList.contains('hidden')));
// Walk north with keyboard.
const z0 = await ev(() => __game.state.z);
await pg.keyboard.down('w'); await pg.waitForTimeout(4200); await pg.keyboard.up('w');
check('WASD movement moves player', await ev(z => __game.state.z < z - 3, z0), 'z ' + z0 + '->' + await ev(() => Math.round(__game.state.z)));
// Talk to Maren, accept main quest via dialog buttons.
await ev(() => { __game.teleport(4, 96); __game.talk('maren'); });
await pg.waitForTimeout(300);
check('dialog opens with choices', await ev(() => document.querySelectorAll('#dlgChoices .choice').length >= 2));
await pg.evaluate(() => [...document.querySelectorAll('#dlgChoices .choice')].find(b => b.textContent.includes('Tell me')).click());
await pg.waitForTimeout(200);
await pg.evaluate(() => [...document.querySelectorAll('#dlgChoices .choice')].find(b => b.textContent.includes('Accept')).click());
await pg.waitForTimeout(300);
check('main quest accepted stage1', await ev(() => __game.state.mainStage === 1));
// Light beacons in order via teleport+interact path.
for (const [id, x, z, stage] of [['village', 14, 84, 2], ['forest', -150, 0, 3], ['lake', 118, 92, 4], ['snow', -64, -190, 5], ['desert', 186, -170, 6]]) {
  await ev(([x, z]) => __game.teleport(x, z), [x, z]);
  await pg.waitForTimeout(250);
  await pg.keyboard.press('e');
  await pg.waitForTimeout(350);
  check('beacon ' + id + ' lit -> stage ' + stage, await ev(s => __game.state.mainStage === s, stage),
    'stage=' + await ev(() => __game.state.mainStage));
}
// Boss: teleport to court, kill warden via combat API loop (sword swings).
await ev(() => { __game.teleport(150, -134); __game.state.heading = Math.PI; __game.state.level = 8; });
await pg.waitForTimeout(400);
const wardenHp0 = await ev(() => __game.enemies.find(e => e.type === 'warden').hp);
for (let i = 0; i < 40; i++) {
  await ev(() => { const w = __game.enemies.find(e => e.type === 'warden'); __game.teleport(w.x, w.z + 2.6); __game.state.heading = Math.PI; __game.runtime.swingCd = 0; __game.swingSword(); });
  await pg.waitForTimeout(260);
  if (await ev(() => __game.state.wardenDead)) break;
}
check('warden killable by sword', await ev(() => __game.state.wardenDead), 'hp0=' + wardenHp0);
check('stage advances to return-home', await ev(() => __game.state.mainStage === 7));
await ev(() => { __game.teleport(4, 96); __game.talk('maren'); });
await pg.waitForTimeout(300);
check('finale stage 8 after Maren', await ev(() => __game.state.mainStage === 8));
await ev(() => __game.closeDialog());
// Side quests: herbs gather+hand in, wolves kill count.
await ev(() => { __game.offerSideQuest('herbs'); __game.state.inv.herb = 4; __game.teleport(-16, 104); __game.talk('bram'); });
await pg.waitForTimeout(300);
check('herb quest hand-in completes', await ev(() => __game.state.sideQuests.herbs === 'done'));
await ev(() => __game.closeDialog());
await ev(() => { __game.offerSideQuest('wolves'); __game.killAll('wolf'); __game.teleport(-104, 44); __game.talk('sella'); });
await pg.waitForTimeout(300);
check('wolf quest completes + bow earned', await ev(() => __game.state.sideQuests.wolves === 'done' && __game.state.hasBow));
await ev(() => __game.closeDialog());
await ev(() => { __game.state.heading = 0; __game.shootBow(); });
await pg.waitForTimeout(300);
check('bow fires, arrow consumed', await ev(() => __game.state.inv.arrow < 24));
// Horse mount/dismount.
await ev(() => { __game.teleport(__game.state.horseX + 2, __game.state.horseZ); });
await pg.keyboard.press('f'); await pg.waitForTimeout(250);
check('mount horse', await ev(() => __game.state.mounted === true));
await pg.keyboard.press('f'); await pg.waitForTimeout(250);
check('dismount horse', await ev(() => __game.state.mounted === false));
// Map/journal/inventory open+close.
for (const [key, tab] of [['m', 'map'], ['l', 'journal'], ['i', 'inv']]) {
  await pg.keyboard.press(key); await pg.waitForTimeout(350);
  check('menu ' + tab + ' opens', await ev(() => !document.getElementById('menuPanel').classList.contains('hidden')));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
  check('menu ' + tab + ' closes', await ev(() => document.getElementById('menuPanel').classList.contains('hidden')));
}
// Fast travel via map click on lit beacon (village beacon at 14,78).
await ev(() => { __game.teleport(150, -100); __game.openMenu('map'); });
await pg.waitForTimeout(400);
const box = await pg.evaluate(() => { const r = document.getElementById('bigmap').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await pg.mouse.click(box.x + box.w * (14 + 280) / 560, box.y + box.h * (78 + 280) / 560);
await pg.waitForTimeout(400);
check('fast travel to lit beacon', await ev(() => Math.hypot(__game.state.x - 21, __game.state.z - 85) < 3),
  'at ' + await ev(() => Math.round(__game.state.x) + ',' + Math.round(__game.state.z)));
// Save / reload / continue.
await ev(() => { __game.state.coins = 777; __game.saveGame(); });
await pg.reload(); await pg.waitForFunction(() => window.__game, null, { timeout: 60000 });
check('continue button after save', await ev(() => !document.getElementById('btnContinue').classList.contains('hidden')));
await pg.click('#btnContinue'); await pg.waitForTimeout(600);
check('save round-trips coins+stage', await ev(() => __game.state.coins === 777 && __game.state.mainStage === 8));
// Adversarial: corrupted save must not crash boot.
await ev(() => localStorage.setItem('embermere-vale-save-v1', '{broken json!!'));
await pg.reload(); await pg.waitForFunction(() => window.__game, null, { timeout: 60000 });
await pg.click('#btnNew'); await pg.waitForTimeout(600);
check('corrupt save -> new game still works', await ev(() => __game.state.mainStage === 0));
// Adversarial: input spam + resize both orientations.
for (let i = 0; i < 30; i++) { await pg.keyboard.press('j'); await pg.keyboard.press('e'); await pg.keyboard.press('q'); }
await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(500);
await pg.setViewportSize({ width: 844, height: 390 }); await pg.waitForTimeout(500);
await pg.setViewportSize({ width: 1100, height: 700 }); await pg.waitForTimeout(400);
check('input spam + resize survive', await ev(() => __game.runtime.playing === true));
// Death + respawn.
await ev(() => { __game.state.hp = 1; __game.teleport(-148, 26); });
await pg.waitForTimeout(2500);
const deadShown = await ev(() => !document.getElementById('deadPanel').classList.contains('hidden'));
if (deadShown) { await pg.click('#btnRespawn'); await pg.waitForTimeout(400); }
check('death/respawn or survived wolves', await ev(() => __game.runtime.playing === true), 'deadShown=' + deadShown);
// Fishing + campfire + shop smoke.
await ev(() => { __game.teleport(106, 66); });
await pg.waitForTimeout(300); await pg.keyboard.press('e'); await pg.waitForTimeout(300);
check('fishing starts at dock', await ev(() => !!__game.runtime.fishing));
await ev(() => { __game.runtime.fishing.state = 'bite'; });
await pg.keyboard.press('e'); await pg.waitForTimeout(300);
check('fishing catch gives fish', await ev(() => (__game.state.inv.fish || 0) >= 1));
await ev(() => { __game.teleport(22, 108); __game.talk('fen'); });
await pg.waitForTimeout(300);
await pg.evaluate(() => [...document.querySelectorAll('#dlgChoices .choice')].find(b => b.textContent.includes('wares')).click());
await pg.waitForTimeout(300);
check('shop opens with stock', await ev(() => document.querySelectorAll('#shopGrid .invitem').length >= 5));
await pg.click('#btnCloseShop');
check('zero console/page errors', errs.length === 0, JSON.stringify(errs.slice(0, 4)));
check('zero external network refs', netRefs.length === 0, JSON.stringify(netRefs.slice(0, 4)));
console.log(`\nQA ${pass} pass / ${fail} fail`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
