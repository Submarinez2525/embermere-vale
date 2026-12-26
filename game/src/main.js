// Embermere Vale — game logic: movement, combat, quests, dialog, weather,
// day and night, saving, and the screenshot states the dossier shows.
// One self-contained offline world; no network, no music, SFX only.
'use strict';
const SAVE_KEY = 'embermere-vale-save-v1';
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
function freshState() {
  return {
    x: 0, z: 122, heading: Math.PI, hp: 100, maxHp: 100, stamina: 100,
    level: 1, xp: 0, coins: 40, inv: { potion: 2, arrow: 0 },
    mainStage: 0, beaconsLit: [], sideQuests: {}, kills: {}, totalKills: 0,
    discovered: [], achievements: [], hasBow: false, mounted: false,
    day: 1, timeOfDay: 9.2, weather: 'clear', weatherLabel: 'Clear skies',
    fishCaught: 0, cooked: 0, chestOpened: false, wardenDead: false,
    horseX: -24, horseZ: 86, started: true, playSeconds: 0,
  };
}
let S = freshState();
let settings = { volume: 0.8, sensitivity: 1, quality: 'high', invertY: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SAVE_KEY + '-settings') || '{}')); } catch (e) { /* fresh */ }

// ---------- three.js scene ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; // v1.4 filmic grade
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4d9e8, 105, 460);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1400);
const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x51683e, 0.58); scene.add(hemi);
const fill = new THREE.DirectionalLight(0xbcd6ff, 0.16); fill.position.set(-60, 40, -80); scene.add(fill);
const sunLight = new THREE.DirectionalLight(0xffe2b0, 1.12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1536, 1536);
sunLight.shadow.camera.left = -62; sunLight.shadow.camera.right = 62;
sunLight.shadow.camera.top = 62; sunLight.shadow.camera.bottom = -62;
sunLight.shadow.camera.far = 420;
scene.add(sunLight); scene.add(sunLight.target);
const skyRefs = buildWorld(scene);
const particles = new Particles(scene);
// Sword slash arc: a bright crescent that sweeps with the blade.
const slashMat = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0,
  side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const slashGeo = new THREE.RingGeometry(1.35, 3.85, 26, 1, 0, 2.3); slashGeo.rotateX(-Math.PI / 2);
const slashMesh = new THREE.Mesh(slashGeo, slashMat);
slashMesh.visible = false; scene.add(slashMesh);
const slashCoreMat = slashMat.clone(); slashCoreMat.color.set(0xffffff);
const slashCoreGeo = new THREE.RingGeometry(3.05, 3.9, 26, 1, 0, 2.3); slashCoreGeo.rotateX(-Math.PI / 2);
const slashCore = new THREE.Mesh(slashCoreGeo, slashCoreMat);
slashCore.visible = false; scene.add(slashCore);
// Objective beacon: golden pillar + floating diamond, visible across the vale.
const objPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.3, 72, 12, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffcf6e, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(objPillar);
const objDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.15),
  new THREE.MeshBasicMaterial({ color: 0xffd76e }));
scene.add(objDiamond);

// ---------- actors ----------
function blobShadow(r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18),
    new THREE.MeshBasicMaterial({ color: 0x14240f, transparent: true, opacity: 0.34, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.09;
  return m;
}
const player = makePerson({ color: 0x2e6b8a, skin: 0xe8b98d, hat: 'hair', cloak: 0x96402e, sword: true, shield: true, bow: true });
player.add(blobShadow(0.85));
scene.add(player);
const horse = makeHorse(); horse.add(blobShadow(1.7)); scene.add(horse);
function textSprite(text, color) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 6;
  ctx.fillStyle = color || '#fff8e6'; ctx.fillText(text, 128, 42);
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  spr.scale.set(4.6, 1.15, 1);
  return spr;
}
const npcActors = NPCS.map(def => {
  const mesh = makePerson(def); mesh.add(blobShadow(0.8));
  const y = heightAt(def.x, def.z);
  mesh.position.set(def.x, y, def.z);
  mesh.rotation.y = rng() * 6.28;
  scene.add(mesh);
  // Name marker: a soft ring + floating initial so valefolk read at distance.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd76e, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(def.x, y + 0.12, def.z);
  scene.add(ring);
  const nameTag = textSprite(def.name);
  nameTag.position.set(0, 3.25, 0); mesh.add(nameTag);
  const marker = textSprite('!', '#ffd76e');
  marker.scale.set(1.1, 1.1, 1); marker.position.set(0, 4.15, 0); mesh.add(marker);
  interactables.push({ x: def.x, z: def.z, r: 4.4, kind: 'npc', npc: def, label: () => 'Talk to ' + def.name });
  return { def, mesh, marker, homeX: def.x, homeZ: def.z, wanderT: rng() * 8, tx: def.x, tz: def.z, speed: 0 };
});
const enemies = ENEMY_SPAWNS.map(spawn => {
  const mesh = makeEnemyMesh(spawn.type); mesh.add(blobShadow(0.95));
  scene.add(mesh);
  return {
    type: spawn.type, def: ENEMY_TYPES[spawn.type], mesh,
    x: spawn.x, z: spawn.z, homeX: spawn.x, homeZ: spawn.z,
    hp: ENEMY_TYPES[spawn.type].hp, maxHp: ENEMY_TYPES[spawn.type].hp,
    state: 'idle', attackCd: 0, hurtT: 0, respawnT: 0, wanderT: rng() * 6, tx: spawn.x, tz: spawn.z, speed: 0,
    dead: false, phase: rng() * 6.28,
  };
});
const arrows = [];
// Birds: simple flapping silhouettes circling landmarks.
const birds = [];
for (let i = 0; i < 14; i++) {
  const b = new THREE.Group();
  const wingMat = mat(0x2e3a46);
  const wl = box(1.5, 0.06, 0.42, 0x2e3a46, -0.75, 0, 0); const wr = box(1.5, 0.06, 0.42, 0x2e3a46, 0.75, 0, 0);
  b.add(wl); b.add(wr); b.userData = { wl, wr };
  scene.add(b);
  birds.push({ mesh: b, cx: (rng() - 0.5) * 320, cz: (rng() - 0.5) * 320, r: 26 + rng() * 40, h: 42 + rng() * 26, a: rng() * 6.28, sp: 0.14 + rng() * 0.12 });
}
// Fireflies / drifting motes.
const motes = new Particles(scene, 260);

// ---------- runtime (non-saved) ----------
const R = {
  playing: false, paused: false, vy: 0, grounded: true, camYaw: Math.PI, camPitch: 0.34, camDist: 11,
  keys: {}, swingT: 0, swingCd: 0, swingVariant: 0, pendingHit: 0, bowCd: 0, bowT: 0, rollT: 0, rollDx: 0, rollDz: 1, hurtT: 0, stepT: 0, gallopT: 0, camTargetYaw: null,
  walkPhase: 0, speedNow: 0, nearInteract: null, dialogNpc: null, fishing: null,
  weatherT: 50, saveT: 20, zoneId: null, rain: null, snow: null, shake: 0, bossActive: false,
  swimT: 0, nightOwlArmed: false, menuTab: 'map', shopNpc: null, lastHpShown: 100,
};
function makeWeatherPoints(color, n, size) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 90, Math.random() * 42, (Math.random() - 0.5) * 90], i * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.75 }));
  pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  return pts;
}
R.rain = makeWeatherPoints(0x9fc8e8, 1100, 0.32);
R.snow = makeWeatherPoints(0xffffff, 800, 0.42);

// ---------- helpers ----------
const playerY = () => heightAt(S.x, S.z);
function toast(t, s) { UI.toast(t, s); }
function gainXp(n) {
  S.xp += n;
  while (S.xp >= xpForLevel(S.level)) {
    S.xp -= xpForLevel(S.level); S.level++;
    S.maxHp += 12; S.hp = S.maxHp;
    toast('⭐ Level ' + S.level + '!', 'Health restored · max health up');
    Sfx.levelup();
    particles.burst(S.x, playerY() + 2.4, S.z, 0xffd76e, 42, 3.4, 5, 1.1);
    if (S.level >= 5) award('level5');
    if (S.level >= 10) award('level10');
  }
}
function gainCoins(n) {
  S.coins += n; if (n > 0) Sfx.coin();
  if (S.coins >= 500) award('rich');
}
function addItem(id, n) {
  S.inv[id] = (S.inv[id] || 0) + (n || 1);
  if (id === 'charm') { S.maxHp += 20; S.hp += 20; }
  toast(ITEMS[id].icon + ' ' + ITEMS[id].name, ITEMS[id].desc);
  Sfx.pickup();
  checkSideQuestItems();
}
function award(id) {
  if (S.achievements.includes(id)) return;
  S.achievements.push(id);
  const a = ACHIEVEMENTS.find(x => x.id === id);
  toast('🏅 Honour: ' + a.name, a.desc);
  Sfx.achieve();
}
function heal(n) { S.hp = clamp(S.hp + n, 0, S.maxHp); }
function damagePlayer(n, fromX, fromZ) {
  if (R.rollT > 0 || !R.playing) return;
  S.hp -= n; R.hurtT = 0.35; R.shake = Math.min(0.5, R.shake + 0.22);
  Sfx.hurt();
  particles.burst(S.x, playerY() + 1.8, S.z, 0xe2483d, 12, 2.6, 3, 0.6);
  if (fromX !== undefined) {
    const a = Math.atan2(S.x - fromX, S.z - fromZ);
    S.x += Math.sin(a) * 1.1; S.z += Math.cos(a) * 1.1;
  }
  if (S.hp <= 0) die();
}
function die() {
  Sfx.death(); R.playing = false;
  $('deadPanel').classList.remove('hidden');
}
$('btnRespawn').onclick = () => {
  $('deadPanel').classList.add('hidden');
  const lit = BEACONS.filter(b => S.beaconsLit.includes(b.id));
  const home = lit.length ? lit[lit.length - 1] : { x: 0, z: 110 };
  S.x = home.x + 6; S.z = home.z + 6; S.hp = S.maxHp; S.mounted = false;
  S.coins = Math.max(0, S.coins - 15);
  R.playing = true; saveGame();
};

// ---------- quests ----------
function setMainStage(n) {
  S.mainStage = n;
  const q = MAIN_QUESTS[n];
  toast('◆ ' + q.title, q.desc);
  Sfx.quest(); UI.refreshHud(S);
}
function sideQuestState(id) { return S.sideQuests[id] || 'none'; }
function offerSideQuest(id) {
  const q = SIDE_QUESTS.find(x => x.id === id);
  if (sideQuestState(id) === 'done') { toast('✓ ' + q.title, 'Already complete. Thank you!'); return; }
  if (sideQuestState(id) === 'active') { toast('📜 ' + q.title, questProgressText(q)); return; }
  S.sideQuests[id] = 'active';
  if (id === 'letter') addItemSilent('letterNote');
  toast('📜 New quest: ' + q.title, q.desc);
  Sfx.quest();
}
function addItemSilent() { /* letter is story-only */ }
function questProgressText(q) {
  if (q.need.item) return 'Progress: ' + Math.min(S.inv[q.need.item] || 0, q.need.n) + '/' + q.need.n + ' ' + ITEMS[q.need.item].name;
  if (q.need.kill) return 'Progress: ' + Math.min(S.kills[q.need.kill] || 0, q.need.n) + '/' + q.need.n + ' ' + ENEMY_TYPES[q.need.kill].name + 's';
  return q.desc;
}
function completeSideQuest(q) {
  S.sideQuests[q.id] = 'done';
  if (q.need.item) S.inv[q.need.item] -= q.need.n;
  gainCoins(q.reward.coins); gainXp(q.reward.xp);
  toast('✓ Quest complete: ' + q.title, '+' + q.reward.coins + ' coins · +' + q.reward.xp + ' XP');
  Sfx.quest();
  if (q.id === 'wolves' && !S.hasBow) {
    S.hasBow = true; S.inv.arrow = (S.inv.arrow || 0) + 24;
    setTimeout(() => toast('🏹 Vale Bow earned!', 'Press K or right-click to loose arrows'), 1600);
  }
  const done = Object.values(S.sideQuests).filter(v => v === 'done').length;
  if (done >= 4) award('helper');
  UI.refreshHud(S); saveGame();
}
function checkSideQuestItems() {
  for (const q of SIDE_QUESTS) {
    if (sideQuestState(q.id) !== 'active') continue;
    if (q.need.item && (S.inv[q.need.item] || 0) >= q.need.n) {
      toast('📜 ' + q.title, 'Ready to hand in — return to ' + NPCS.find(n => n.id === q.giver).name);
    }
  }
}
function tryHandIn(npcId) {
  for (const q of SIDE_QUESTS) {
    if (sideQuestState(q.id) !== 'active') continue;
    if (q.need.deliver === npcId) { completeSideQuest(q); return true; }
    if (q.giver !== npcId) continue;
    if (q.need.item && (S.inv[q.need.item] || 0) >= q.need.n) { completeSideQuest(q); return true; }
    if (q.need.kill && (S.kills[q.need.kill] || 0) >= q.need.n) { completeSideQuest(q); return true; }
  }
  return false;
}
function lightBeacon(id) {
  const b = BEACONS.find(x => x.id === id);
  if (S.beaconsLit.includes(id)) { toast('🔥 ' + b.name, 'It burns steady. Fast travel here from the map (M).'); return; }
  const order = ['village', 'forest', 'lake', 'snow', 'desert'];
  const expectStage = { village: 1, forest: 2, lake: 3, snow: 4, desert: 5 }[id];
  if (S.mainStage < expectStage) {
    toast('The beacon is cold…', 'Elder Maren must send you first. Follow the main quest.');
    Sfx.error(); return;
  }
  S.beaconsLit.push(id);
  applyBeaconVisuals();
  Sfx.beacon(); R.shake = 0.3;
  particles.burst(b.x, heightAt(b.x, b.z) + 14, b.z, 0xffa04a, 90, 5, 8, 1.6);
  toast('🔥 ' + b.name + ' lit!', S.beaconsLit.length + ' of 5 beacons burn · fast travel unlocked');
  gainXp(60); heal(40);
  if (S.beaconsLit.length === 1) award('first_light');
  if (S.beaconsLit.length === 5) award('all_beacons');
  if (S.mainStage === expectStage) setMainStage(expectStage + 1);
  if (id === 'desert') setTimeout(() => { Sfx.roar(); toast('👹 Something stirs…', 'The Ash Warden wakes in the ruined court!'); }, 1800);
  saveGame();
}
function applyBeaconVisuals() {
  for (const b of BEACONS) {
    const lit = S.beaconsLit.includes(b.id);
    const v = beacons3d[b.id];
    v.flame.visible = v.core.visible = v.beam.visible = lit;
    v.light.intensity = lit ? 1.6 : 0;
  }
}

// ---------- dialog & shop ----------
function openDialog(npc) {
  R.dialogNpc = npc; R.paused = true;
  if (tryHandIn(npc.id)) { /* reward toast shows; still talk */ }
  let node = 'start';
  if (npc.id === 'maren') {
    if (S.mainStage === 7) { setMainStage(8); node = 'after'; gainCoins(150); gainXp(150); }
    else if (S.mainStage > 0 && S.mainStage < 7) node = 'mid';
    else if (S.mainStage >= 8) node = 'after';
  }
  showDialogNode(npc, node);
  $('dialogPanel').classList.remove('hidden');
  Sfx.talk();
}
function showDialogNode(npc, nodeId) {
  const tree = DIALOGS[npc.id]; const node = tree[nodeId] || tree.start;
  $('dlgName').textContent = npc.name + ' · ' + npc.role;
  $('dlgText').textContent = node.text;
  const box = $('dlgChoices'); box.innerHTML = '';
  node.choices.forEach(choice => {
    const btn = document.createElement('button');
    btn.className = 'choice'; btn.textContent = choice.label;
    btn.onclick = () => {
      Sfx.ui();
      if (choice.next) showDialogNode(npc, choice.next);
      else doDialogAction(npc, choice.action);
    };
    box.appendChild(btn);
  });
}
function closeDialog() {
  $('dialogPanel').classList.add('hidden');
  R.dialogNpc = null; R.paused = false;
}
function doDialogAction(npc, action) {
  if (!action || action === 'close') { closeDialog(); return; }
  if (action === 'accept_main') {
    if (S.mainStage === 0) { gainCoins(30); setMainStage(1); }
    closeDialog(); return;
  }
  if (action.startsWith('offer:')) { offerSideQuest(action.slice(6)); closeDialog(); return; }
  if (action === 'shop') { closeDialog(); openShop(npc); return; }
  closeDialog();
}
function openShop(npc) {
  R.shopNpc = npc; R.paused = true;
  $('shopTitle').textContent = npc.name + ' · ' + npc.role;
  renderShop();
  $('shopPanel').classList.remove('hidden');
}
function renderShop() {
  $('shopCoins').textContent = 'Your coins: ◉ ' + S.coins + ' — click an item to buy; sell finds below at half price.';
  const grid = $('shopGrid'); grid.innerHTML = '';
  for (const id of SHOP_STOCK[R.shopNpc.id]) {
    const item = ITEMS[id];
    const owned = (id === 'charm' || id === 'boots' || id === 'sword2') && (S.inv[id] || 0) > 0;
    const div = document.createElement('div'); div.className = 'invitem';
    div.innerHTML = '<div class="ic">' + item.icon + '</div><b>' + item.name + '</b>' +
      (S.inv[id] ? ' ×' + S.inv[id] : '') + '<br>' + item.desc + '<br>';
    const btn = document.createElement('button');
    btn.textContent = owned ? 'Owned' : 'Buy ◉ ' + item.price;
    btn.disabled = owned || S.coins < item.price;
    btn.onclick = () => { S.coins -= item.price; addItem(id, id === 'arrow' ? 12 : 1); renderShop(); UI.refreshHud(S); };
    div.appendChild(btn); grid.appendChild(div);
  }
  for (const id of ['herb', 'fish', 'crystal', 'relic', 'meal']) {
    if (!(S.inv[id] > 0)) continue;
    const item = ITEMS[id];
    const div = document.createElement('div'); div.className = 'invitem';
    div.innerHTML = '<div class="ic">' + item.icon + '</div><b>' + item.name + '</b> ×' + S.inv[id] + '<br>Sell for ◉ ' + Math.floor(item.price / 2) + '<br>';
    const btn = document.createElement('button'); btn.textContent = 'Sell one';
    btn.onclick = () => { S.inv[id]--; gainCoins(Math.floor(item.price / 2)); renderShop(); UI.refreshHud(S); };
    div.appendChild(btn); grid.appendChild(div);
  }
}
$('btnCloseShop').onclick = () => { $('shopPanel').classList.add('hidden'); R.paused = false; saveGame(); };

// ---------- menu: map / journal / inventory / honours / settings ----------
function openMenu(tab) {
  R.menuTab = tab || R.menuTab; R.paused = true;
  $('menuPanel').classList.remove('hidden');
  renderMenu();
}
function closeMenu() { $('menuPanel').classList.add('hidden'); R.paused = false; }
function renderMenu() {
  document.querySelectorAll('#menuTabs .tab').forEach(t =>
    t.classList.toggle('sel', t.dataset.tab === R.menuTab));
  const body = $('tabBody');
  if (R.menuTab === 'map') {
    body.innerHTML = '<canvas id="bigmap" width="720" height="720"></canvas>' +
      '<p style="text-align:center">Golden dashes route to <b>' +
      (MAIN_QUESTS[S.mainStage].target ? MAIN_QUESTS[S.mainStage].target.label : '—') +
      '</b>. Tap a lit 🔥 beacon (map or button) to fast-travel.</p>' +
      '<div class="rowbtns">' + BEACONS.filter(b => S.beaconsLit.includes(b.id))
        .map(b => '<button class="btn ghost" data-ft="' + b.id + '">🔥 ' + b.name + '</button>').join('') + '</div>';
    const cv = $('bigmap');
    paintMap(cv.getContext('2d'), 720, S, { detailed: true });
    const fastTravel = b => {
      S.x = b.x + 7; S.z = b.z + 7; S.mounted = false; R.vy = 0; R.grounded = true;
      S.heading = Math.atan2(b.x - S.x, b.z - S.z); R.camTargetYaw = S.heading;
      toast('🔥 ' + b.name, 'You arrive with the dawn wind.');
      Sfx.beacon(); closeMenu(); saveGame();
    };
    body.querySelectorAll('[data-ft]').forEach(btn => btn.onclick = () =>
      fastTravel(BEACONS.find(b => b.id === btn.dataset.ft)));
    cv.onclick = ev => {
      const rect = cv.getBoundingClientRect();
      const wx = (ev.clientX - rect.left) / rect.width * (WORLD_SIZE + 40) - WORLD_SIZE / 2 - 20;
      const wz = (ev.clientY - rect.top) / rect.height * (WORLD_SIZE + 40) - WORLD_SIZE / 2 - 20;
      for (const b of BEACONS) {
        if (S.beaconsLit.includes(b.id) && dist2(wx, wz, b.x, b.z) < 26) { fastTravel(b); return; }
      }
      toast('🗺 ' + nearestZone(wx, wz).name, 'Light its beacon to fast-travel there.');
    };
  } else if (R.menuTab === 'journal') {
    const q = MAIN_QUESTS[S.mainStage];
    let html = '<h2>◆ Main Quest — ' + q.title + '</h2><p>' + q.desc + '</p><h2>Side Quests</h2>';
    for (const sq of SIDE_QUESTS) {
      const st = sideQuestState(sq.id);
      html += '<div class="questitem' + (st === 'done' ? ' done' : '') + '"><b>' +
        (st === 'done' ? '✓ ' : st === 'active' ? '📜 ' : '· ') + sq.title + '</b> — ' +
        NPCS.find(n => n.id === sq.giver).name + '<br>' + sq.desc +
        (st === 'active' ? '<br><i>' + questProgressText(sq) + '</i>' : '') +
        (st === 'none' ? '<br><i>Not yet accepted — find ' + NPCS.find(n => n.id === sq.giver).name + '.</i>' : '') + '</div>';
    }
    html += '<p>Beacons lit: ' + S.beaconsLit.length + '/5 · Monsters defeated: ' + S.totalKills +
      ' · Regions found: ' + S.discovered.length + '/7 · Day ' + S.day + '</p>';
    body.innerHTML = html;
  } else if (R.menuTab === 'inv') {
    let html = '<h2>🎒 Inventory — ◉ ' + S.coins + ' coins</h2><div class="invgrid">';
    const ids = Object.keys(S.inv).filter(id => S.inv[id] > 0 && ITEMS[id]);
    if (!ids.length) html += '<p>Empty. Gather herbs, crystals and relics out in the vale.</p>';
    for (const id of ids) {
      const item = ITEMS[id];
      html += '<div class="invitem"><div class="ic">' + item.icon + '</div><b>' + item.name + '</b> ×' + S.inv[id] +
        '<br>' + item.desc + (item.use ? '<br><button data-use="' + id + '">Use</button>' : '') + '</div>';
    }
    html += '</div><p>At a campfire: 2🌿 brew a 🧪 potion · 1🐟 cooks a 🍽️ meal · rest restores health and passes time.</p>';
    body.innerHTML = html;
    body.querySelectorAll('[data-use]').forEach(btn => btn.onclick = () => { useItem(btn.dataset.use); renderMenu(); });
  } else if (R.menuTab === 'ach') {
    body.innerHTML = '<h2>🏅 Honours — ' + S.achievements.length + '/' + ACHIEVEMENTS.length + '</h2>' +
      ACHIEVEMENTS.map(a => '<div class="ach' + (S.achievements.includes(a.id) ? ' got' : '') +
        '"><span class="medal">' + a.icon + '</span><span><b>' + a.name + '</b><br>' + a.desc + '</span></div>').join('');
  } else {
    body.innerHTML = '<h2>⚙ Settings</h2>' +
      '<label class="set">Sound effects volume <input type="range" id="setVol" min="0" max="100" value="' + settings.volume * 100 + '"></label>' +
      '<label class="set">Camera sensitivity <input type="range" id="setSens" min="40" max="200" value="' + settings.sensitivity * 100 + '"></label>' +
      '<label class="set">Invert camera Y <input type="checkbox" id="setInv" ' + (settings.invertY ? 'checked' : '') + '></label>' +
      '<label class="set">Quality <select id="setQ"><option value="high">High (shadows)</option><option value="low">Low (faster)</option></select></label>' +
      '<p>Progress saves automatically in this browser. No account, no network, no music — only the sounds of the vale.</p>' +
      '<div class="rowbtns"><button class="btn ghost" id="btnWipe">Erase save &amp; restart</button></div>';
    $('setQ').value = settings.quality;
    $('setVol').oninput = e => { settings.volume = e.target.value / 100; Sfx.setVolume(settings.volume); saveSettings(); };
    $('setSens').oninput = e => { settings.sensitivity = e.target.value / 100; saveSettings(); };
    $('setInv').onchange = e => { settings.invertY = e.target.checked; saveSettings(); };
    $('setQ').onchange = e => { settings.quality = e.target.value; applyQuality(); saveSettings(); };
    $('btnWipe').onclick = () => { localStorage.removeItem(SAVE_KEY); location.reload(); };
  }
}
document.querySelectorAll('#menuTabs .tab').forEach(t => t.onclick = () => { R.menuTab = t.dataset.tab; Sfx.ui(); renderMenu(); });
$('btnCloseMenu').onclick = closeMenu;
$('btnSave').onclick = () => { saveGame(); toast('💾 Saved', 'Day ' + S.day + ' · ' + MAIN_QUESTS[S.mainStage].title); };
$('btnTitle').onclick = () => { saveGame(); location.href = location.pathname; };
function saveSettings() { try { localStorage.setItem(SAVE_KEY + '-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ } }
function applyQuality() {
  const high = settings.quality === 'high';
  renderer.shadowMap.enabled = high;
  sunLight.castShadow = high;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, high ? 1.35 : 1.0));
  resize();
}
function nearestZone(x, z) {
  let best = ZONES[0], bd = 1e9;
  for (const zone of ZONES) { const d = dist2(x, z, zone.x, zone.z) - zone.r * 0.4; if (d < bd) { bd = d; best = zone; } }
  return best;
}
function useItem(id) {
  if (!(S.inv[id] > 0)) { Sfx.error(); return; }
  if (id === 'potion') { S.inv[id]--; heal(60); }
  else if (id === 'tonic') { S.inv[id]--; heal(120); S.stamina = 100; }
  else if (id === 'meal') { S.inv[id]--; heal(90); }
  else return;
  Sfx.pickup();
  particles.burst(S.x, playerY() + 2, S.z, 0x8fe388, 18, 2, 3.4, 0.8);
  UI.refreshHud(S);
}

// ---------- interaction ----------
function nearestInteractable() {
  // Priority-weighted: a beacon/NPC in reach beats a stray herb at your feet,
  // so the prompt never offers the wrong action in a crowded spot.
  const bonus = { beacon: 3.2, npc: 1.6, chest: 1.2, campfire: 0.8, fish: 0.8, pickup: 0 };
  let best = null, bs = 1e9;
  for (const it of interactables) {
    if (it.kind === 'pickup' && it.pickup.taken) continue;
    const d = dist2(S.x, S.z, it.x, it.z);
    const score = d - (bonus[it.kind] || 0);
    if (d < it.r && score < bs) { bs = score; best = it; }
  }
  return best;
}
function interact() {
  R.nearInteract = nearestInteractable();   // fresh at press time, never stale
  const it = R.nearInteract;
  if (!it) return;
  if (it.kind === 'npc') {
    const actor = npcActors.find(a => a.def.id === it.npc.id);
    if (actor) actor.mesh.rotation.y = Math.atan2(S.x - it.x, S.z - it.z);
    openDialog(it.npc);
  } else if (it.kind === 'beacon') lightBeacon(it.id);
  else if (it.kind === 'pickup') {
    it.pickup.taken = true; it.pickup.mesh.visible = false;
    addItem(it.pickup.kind, 1);
    particles.burst(it.x, heightAt(it.x, it.z) + 1.4, it.z, 0xffe9a8, 16, 2.4, 3.6, 0.8);
  } else if (it.kind === 'campfire') campfireMenu();
  else if (it.kind === 'fish') startFishing();
  else if (it.kind === 'chest') openChest();
}
function campfireMenu() {
  R.paused = true;
  $('dlgName').textContent = '🔥 Campfire';
  $('dlgText').textContent = 'Warmth, woodsmoke, and a moment to breathe. Health ' + Math.ceil(S.hp) + '/' + S.maxHp +
    ' · Herbs ' + (S.inv.herb || 0) + ' · Fish ' + (S.inv.fish || 0) + '.';
  const box = $('dlgChoices'); box.innerHTML = '';
  const mk = (label, fn) => {
    const b = document.createElement('button'); b.className = 'choice'; b.textContent = label;
    b.onclick = () => { fn(); }; box.appendChild(b);
  };
  mk('Rest until morning (heal fully)', () => {
    S.hp = S.maxHp; S.stamina = 100;
    if (S.timeOfDay > 12) S.day++;
    S.timeOfDay = 7.2; Sfx.cook(); toast('🌅 A new day', 'Day ' + S.day + ' in Embermere Vale');
    closeDialog(); saveGame();
  });
  mk('Brew ember potion (2 🌿)', () => {
    if ((S.inv.herb || 0) >= 2) { S.inv.herb -= 2; S.inv.potion = (S.inv.potion || 0) + 1; S.cooked++; Sfx.cook(); toast('🧪 Ember Potion brewed', 'Press Q to drink'); if (S.cooked >= 3) award('chef'); }
    else { Sfx.error(); toast('Not enough bitterroot', 'Gather 🌿 in Sunmeadow'); }
    closeDialog();
  });
  mk('Cook grilled trout (1 🐟)', () => {
    if ((S.inv.fish || 0) >= 1) { S.inv.fish--; S.inv.meal = (S.inv.meal || 0) + 1; S.cooked++; Sfx.cook(); toast('🍽️ Grilled Trout ready', 'Eat from inventory (I)'); if (S.cooked >= 3) award('chef'); }
    else { Sfx.error(); toast('No fish', 'Cast a line at the Mirror Lake dock'); }
    closeDialog();
  });
  mk('Leave the fire', closeDialog);
  $('dialogPanel').classList.remove('hidden');
}
function openChest() {
  if (S.chestOpened) { toast('The court chest', 'Empty but for dust and old glory.'); return; }
  if (!(S.inv.key > 0)) { toast('🔒 Locked', 'A brass keyhole. Someone hid the key near the windmill…'); Sfx.error(); return; }
  S.chestOpened = true;
  gainCoins(160); addItem('tonic', 2); gainXp(80);
  toast('💰 Court treasure!', '+160 coins · 2 frost tonics');
  Sfx.quest(); saveGame();
}
function startFishing() {
  if (R.fishing) return;
  R.fishing = { t: 0, biteAt: 1.6 + Math.random() * 2.6, state: 'wait' };
  toast('🎣 Line cast…', 'Press E the moment the ring closes / "!" appears');
  Sfx.splash();
}
function fishingPress() {
  const f = R.fishing; if (!f) return false;
  if (f.state === 'bite') {
    R.fishing = null; S.fishCaught++;
    addItem('fish', 1); Sfx.fish();
    if (S.fishCaught >= 5) award('angler');
    checkSideQuestItems();
  } else {
    R.fishing = null; toast('🎣 Too soon…', 'The trout laughs beneath the mirror. Cast again with E.');
    Sfx.error();
  }
  return true;
}

// ---------- combat ----------
function swordDamage() { return 16 + S.level * 2 + (S.inv.sword2 ? 8 : 0); }
function swingSword() {
  if (R.swingCd > 0 || R.paused || !R.playing || S.mounted) return;
  R.swingCd = 0.44; R.swingT = 0.34; R.pendingHit = 0.13;
  R.swingVariant = (R.swingVariant + 1) % 3;
  Sfx.swing();
  let lock = null, lockD = 7;
  for (const e of enemies) { if (!e.dead) { const d = dist2(S.x, S.z, e.x, e.z); if (d < lockD) { lockD = d; lock = e; } } }
  // Attack where you look (or at the locked enemy) — never behind the camera.
  S.heading = lock ? Math.atan2(lock.x - S.x, lock.z - S.z) : R.camYaw;
  if (lock) R.camTargetYaw = S.heading;
  // Small lunge into the swing.
  S.x += Math.sin(S.heading) * 0.55; S.z += Math.cos(S.heading) * 0.55;
}
function resolveSwingHit() {
  const fx = Math.sin(S.heading), fz = Math.cos(S.heading);
  let hitAny = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz);
    const reach = 3.9 + e.def.scale * 0.9;
    if (d < reach && (dx * fx + dz * fz) / (d || 1) > 0.1) {
      hurtEnemy(e, swordDamage() * (0.85 + Math.random() * 0.4) * (R.swingVariant === 2 ? 1.3 : 1), dx, dz);
      hitAny = true;
    }
  }
  if (hitAny) { R.hitStop = Math.max(R.hitStop || 0, 0.05); R.shake = Math.max(R.shake, 0.12); R.combo = (R.combo || 0) + 1; R.comboT = 2.6; if (R.combo % 6 === 0) toast('⚔️ ' + R.combo + '-hit combo!', 'The vale cheers you on'); gainXp(1); }
}
function shootBow() {
  if (!S.hasBow) { toast('🏹 No bow yet', 'Help Sella with the wolves in Pinewhisper Wood.'); Sfx.error(); return; }
  if (R.bowCd > 0 || R.paused || !R.playing) return;
  if (!(S.inv.arrow > 0)) { toast('🏹 No arrows', 'Buy arrows from Fenwick or Dain.'); Sfx.error(); return; }
  S.inv.arrow--; R.bowCd = 0.55; R.bowT = 0.38; S.heading = R.camYaw; Sfx.bow();
  const mesh = box(0.06, 0.06, 1.1, 0xd8c8a8, S.x, playerY() + 2.1, S.z);
  mesh.rotation.y = S.heading; scene.add(mesh);
  arrows.push({ mesh, x: S.x, y: playerY() + 2.1, z: S.z, vx: Math.sin(S.heading) * 52, vz: Math.cos(S.heading) * 52, vy: 2.2, life: 2.2 });
  particles.burst(S.x + Math.sin(S.heading) * 1.6, playerY() + 2.1, S.z + Math.cos(S.heading) * 1.6, 0xfff2c0, 6, 1.2, 0.6, 0.3);
  UI.refreshHud(S);
}
function hurtEnemy(e, dmg, dx, dz) {
  if (e.type === 'warden' && S.beaconsLit.length < 5) {
    toast('👹 The Warden is shielded by ash!', 'Light all five beacons to break his chains.');
    Sfx.error(); return;
  }
  e.hp -= dmg; e.hurtT = 0.25; e.state = 'chase';
  Sfx.hit();
  const ey = heightAt(e.x, e.z) + 2.2 * e.def.scale;
  particles.burst(e.x, ey, e.z, e.type === 'slime' ? 0x5ac86b : 0xffb03a, 14, 3, 3.6, 0.6);
  const scr = toScreen(e.x, ey + 1, e.z);
  if (scr) UI.damageNumber(scr.x, scr.y, Math.round(dmg), dmg > 30 ? '#ffd76e' : '#fff', dmg > 30);
  const d = Math.hypot(dx, dz) || 1;
  if (e.type !== 'warden' && e.type !== 'golem') { e.x += dx / d * 1.2; e.z += dz / d * 1.2; }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  R.hitStop = Math.max(R.hitStop || 0, e.type === 'warden' ? 0.3 : 0.09);
  e.dead = true; e.respawnT = e.type === 'warden' ? Infinity : 26;
  e.mesh.visible = false;
  S.kills[e.type] = (S.kills[e.type] || 0) + 1; S.totalKills++;
  const coins = e.def.coins[0] + Math.floor(Math.random() * (e.def.coins[1] - e.def.coins[0] + 1));
  gainCoins(coins); gainXp(e.def.xp);
  toast('⚔️ ' + e.def.name + ' defeated', '+' + coins + ' coins · +' + e.def.xp + ' XP');
  particles.burst(e.x, heightAt(e.x, e.z) + 1.6, e.z, 0xc39bff, 30, 3.6, 4.6, 0.9);
  if (S.totalKills >= 25) award('slayer');
  for (const q of SIDE_QUESTS) {
    if (sideQuestState(q.id) === 'active' && q.need.kill === e.type) {
      if ((S.kills[e.type] || 0) >= q.need.n) toast('📜 ' + q.title, 'Done — return to ' + NPCS.find(n => n.id === q.giver).name);
      else toast('📜 ' + q.title, questProgressText(q));
    }
  }
  if (e.type === 'warden') {
    S.wardenDead = true; R.bossActive = false;
    $('bossbar').classList.add('hidden');
    award('warden');
    particles.burst(e.x, heightAt(e.x, e.z) + 5, e.z, 0xffd76e, 140, 7, 9, 2);
    Sfx.beacon(); R.shake = 0.6;
    if (S.mainStage === 6) setMainStage(7);
  }
  UI.refreshHud(S); saveGame();
}
function toScreen(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
}

// ---------- save / load ----------
function saveGame() {
  if (SHOT) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage full/blocked */ }
  const btn = $('btnContinue'); if (btn) btn.classList.remove('hidden');
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.x !== 'number' || typeof parsed.mainStage !== 'number') return false;
    S = Object.assign(freshState(), parsed);
    S.inv = Object.assign({ potion: 0, arrow: 0 }, parsed.inv || {});
    return true;
  } catch (e) { return false; }
}
function syncWorldToState() {
  applyBeaconVisuals();
  for (const pk of pickups) {
    // Gathered pickups respawn between sessions except the brass key.
    if (pk.kind === 'key' && (S.inv.key > 0 || S.chestOpened)) { pk.taken = true; pk.mesh.visible = false; }
  }
  const warden = enemies.find(e => e.type === 'warden');
  if (S.wardenDead && warden) { warden.dead = true; warden.mesh.visible = false; }
  horse.position.set(S.horseX, heightAt(S.horseX, S.horseZ), S.horseZ);
  UI.refreshHud(S);
}

// ---------- input ----------
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  R.keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  if (!R.playing && !R.paused) return;
  if (k === 'escape') {
    if (!$('menuPanel').classList.contains('hidden')) closeMenu();
    else if (!$('dialogPanel').classList.contains('hidden')) closeDialog();
    else if (!$('shopPanel').classList.contains('hidden')) { $('shopPanel').classList.add('hidden'); R.paused = false; }
    else if (R.playing) openMenu('map');
    return;
  }
  if (R.paused) return;
  if (k === 'e') { if (!fishingPress()) interact(); }
  if (k === 'j') swingSword();
  if (k === 'k') shootBow();
  if (k === 'q') useItem('potion');
  if (k === 'f') toggleMount();
  if (k === 'r') dodgeRoll();
  if (k === 'c') R.camTargetYaw = S.heading;
  if (k === 'm') openMenu('map');
  if (k === 'i') openMenu('inv');
  if (k === 'l') openMenu('journal');
  if (k === 'h') $('hud').classList.toggle('hidden');
  if (k === '1') swingSword();
  if (k === '2') shootBow();
  if (k === '3') useItem('potion');
  if (k === '4') toggleMount();
});
addEventListener('keyup', e => { R.keys[e.key.toLowerCase()] = false; });
let dragging = false, lastPX = 0, lastPY = 0, dragMoved = 0;
canvas.addEventListener('pointerdown', e => {
  Sfx.unlock();
  if (e.button === 2) { shootBow(); return; }
  dragging = true; dragMoved = 0; lastPX = e.clientX; lastPY = e.clientY;
});
addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  if (dragMoved > 4) {
    R.camYaw -= dx * 0.0052 * settings.sensitivity;
    R.camPitch = clamp(R.camPitch + dy * 0.004 * settings.sensitivity * (settings.invertY ? -1 : 1), -0.12, 1.15);
  }
});
addEventListener('pointerup', e => {
  if (dragging && dragMoved <= 4 && e.target === canvas && R.playing && !R.paused) swingSword();
  dragging = false;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { R.camDist = clamp(R.camDist + Math.sign(e.deltaY) * 1.6, 7, 24); }, { passive: true });
function dodgeRoll() {
  if (R.rollT > 0 || S.mounted || S.stamina < 18 || R.paused || !R.playing) return;
  const k = R.keys;
  let ix = (k['d'] ? 1 : 0) - (k['a'] ? 1 : 0) + stick.x;
  let iz = (k['s'] ? 1 : 0) - (k['w'] ? 1 : 0) + stick.y;
  if (Math.hypot(ix, iz) > 0.2) {
    const sin = Math.sin(R.camYaw), cos = Math.cos(R.camYaw);
    R.rollDx = -iz * sin - ix * cos; R.rollDz = -iz * cos + ix * sin;
    const l = Math.hypot(R.rollDx, R.rollDz) || 1; R.rollDx /= l; R.rollDz /= l;
    S.heading = Math.atan2(R.rollDx, R.rollDz);
  } else { R.rollDx = Math.sin(S.heading); R.rollDz = Math.cos(S.heading); }
  R.rollT = 0.42; S.stamina -= 18; Sfx.swing();
  particles.burst(S.x, playerY() + 0.4, S.z, 0xd8c8a8, 10, 2, 1.4, 0.4);
}
function toggleMount() {
  if (S.mounted) {
    S.mounted = false;
    S.horseX = S.x - Math.sin(S.heading) * 2.4; S.horseZ = S.z - Math.cos(S.heading) * 2.4;
    toast('🐴 Biscuit waits here', 'Press F beside her to ride again');
  } else if (dist2(S.x, S.z, S.horseX, S.horseZ) < 6) {
    if (playerY() < WATER_Y + 0.4) { toast('🐴 Biscuit refuses', 'Horses have standards. No swimming.'); return; }
    S.mounted = true; award('rider');
    toast('🐴 Riding Biscuit', 'Shift gallops · Space hops · F dismounts');
    Sfx.pickup();
  } else {
    toast('🐴 Biscuit is elsewhere', 'She waits where you left her — check the map region you rode to.');
  }
  UI.refreshHud(S);
}
// Touch controls.
const stick = { x: 0, y: 0, id: null };
function bindTouch() {
  if ('ontouchstart' in window) document.body.classList.add('touch');
  const el = $('stick'), knob = $('stickKnob');
  const move = e => {
    const r = el.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    stick.x = dx; stick.y = dy;
    knob.style.transform = 'translate(calc(-50% + ' + dx * 34 + 'px), calc(-50% + ' + dy * 34 + 'px))';
  };
  el.addEventListener('pointerdown', e => { stick.id = e.pointerId; el.setPointerCapture(e.pointerId); move(e); Sfx.unlock(); });
  el.addEventListener('pointermove', e => { if (e.pointerId === stick.id) move(e); });
  const end = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = 'translate(-50%,-50%)'; } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); Sfx.unlock(); fn(); });
  tap('btnAtk', swingSword);
  tap('btnJump', () => { R.keys[' '] = true; setTimeout(() => R.keys[' '] = false, 140); });
  tap('btnAct', () => { if (!fishingPress()) interact(); });
  tap('btnMap', () => openMenu('map'));
  const bd = $('btnDodge'); if (bd) tap('btnDodge', dodgeRoll);
  const bc = $('btnCam'); if (bc) tap('btnCam', () => { R.camTargetYaw = S.heading; });
  tap('btnMenu', () => openMenu('journal'));
}
bindTouch();

// ---------- weather & time ----------
const WEATHERS = [
  { id: 'clear', label: 'Clear skies', w: 5 }, { id: 'cloudy', label: 'Drifting clouds', w: 3 },
  { id: 'rain', label: 'Rain over the vale', w: 2 }, { id: 'storm', label: '⛈ Storm!', w: 1 },
  { id: 'mist', label: 'Vale mist', w: 2 },
];
function rollWeather() {
  const total = WEATHERS.reduce((a, w) => a + w.w, 0);
  let r = Math.random() * total;
  for (const w of WEATHERS) { r -= w.w; if (r <= 0) { S.weather = w.id; S.weatherLabel = w.label; break; } }
  if (S.weather === 'storm') Sfx.thunder();
}
function updateSky(dt) {
  const t = S.timeOfDay;
  const sunA = (t - 6) / 12 * Math.PI;                    // sunrise 6h, sunset 18h
  const elev = Math.sin(sunA);
  const dayF = clamp(elev * 1.6 + 0.25, 0, 1);
  const duskF = clamp(1 - Math.abs(elev) * 3.2, 0, 1) * (t > 4 && t < 21 ? 1 : 0);
  const top = new THREE.Color(0x101c33).lerp(new THREE.Color(0x3a7bd5), dayF);
  const bottom = new THREE.Color(0x1c2a3d).lerp(new THREE.Color(0xcfe8f5), dayF)
    .lerp(new THREE.Color(0xff9a5c), duskF * 0.75);
  skyRefs.skyMat.uniforms.top.value.copy(top);
  skyRefs.skyMat.uniforms.bottom.value.copy(bottom);
  const sunPos = new THREE.Vector3(Math.cos(sunA) * 520, elev * 460 + 24, 190);
  skyRefs.sun.position.copy(sunPos).add(new THREE.Vector3(S.x, 0, S.z));
  skyRefs.sun.material.color.set(duskF > 0.4 ? 0xffb03a : 0xfff2c0);
  skyRefs.sun.visible = elev > -0.14;
  const moonA = ((t + 12) % 24 - 6) / 12 * Math.PI;
  skyRefs.moon.position.set(Math.cos(moonA) * 520 + S.x, Math.sin(moonA) * 430 + 30, -170 + S.z);
  skyRefs.moon.visible = elev < 0.25;
  skyRefs.stars.material.opacity = clamp(-elev * 1.8, 0, 0.95);
  skyRefs.sky.position.set(S.x, 0, S.z);
  skyRefs.stars.position.set(S.x, 0, S.z);
  sunLight.intensity = 0.14 + dayF * 1.02;
  sunLight.color.set(duskF > 0.4 ? 0xffb877 : 0xfff0d0);
  hemi.intensity = 0.32 + dayF * 0.5;
  const misty = S.weather === 'mist' || S.weather === 'rain' || S.weather === 'storm';
  scene.fog.color.copy(bottom);
  scene.fog.near = misty ? 34 : 95;
  scene.fog.far = misty ? 210 : 430;
  sunLight.position.set(S.x + Math.cos(sunA) * 150, Math.max(36, elev * 190), S.z + 70);
  sunLight.target.position.set(S.x, 0, S.z);
  for (const c of skyRefs.clouds) {
    c.position.x += dt * 1.7;
    if (c.position.x > 420) c.position.x = -420;
    c.children.forEach(p => { p.material.opacity = S.weather === 'clear' ? 0.55 : 0.92; });
  }
  // Rain / snow around the player.
  const inSnow = biomeAt(S.x, S.z, playerY()) === 'snow' || playerY() > 17;
  R.rain.visible = (S.weather === 'rain' || S.weather === 'storm') && !inSnow;
  R.snow.visible = inSnow && S.weather !== 'clear';
  for (const pts of [R.rain, R.snow]) {
    if (!pts.visible) continue;
    pts.position.set(S.x, playerY(), S.z);
    const pos = pts.geometry.attributes.position;
    const fall = pts === R.rain ? 34 : 7;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - fall * dt;
      if (y < 0) y = 42;
      pos.setY(i, y);
      if (pts === R.snow) pos.setX(i, pos.getX(i) + Math.sin(performance.now() * 0.001 + i) * dt * 1.6);
    }
    pos.needsUpdate = true;
  }
  if (waterMesh) waterMesh.position.y = WATER_Y + Math.sin(performance.now() * 0.0011) * 0.07;
}

// ---------- per-frame updates ----------
function updatePlayer(dt) {
  const k = R.keys;
  let ix = (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0) + stick.x;
  let iz = (k['s'] || k['arrowdown'] ? 1 : 0) - (k['w'] || k['arrowup'] ? 1 : 0) + stick.y;
  const len = Math.hypot(ix, iz);
  if (len > 1) { ix /= len; iz /= len; }
  const inWater = playerY() < WATER_Y + 0.25 && dist2(S.x, S.z, 150, 48) < 88;
  const sprint = (k['shift']) && S.stamina > 1 && len > 0.1;
  let speed = S.mounted ? (sprint ? 21 : 13.5) : (sprint ? 10.5 : 6.4);
  if (S.inv.boots) speed *= 1.15;
  if (inWater && !S.mounted) speed *= 0.45;
  if (R.rollT > 0) speed = 13;
  if (sprint && !S.mounted) S.stamina = Math.max(0, S.stamina - dt * 17);
  else S.stamina = Math.min(100, S.stamina + dt * (len > 0.1 ? 7 : 15));
  // Camera-relative movement. Forward = (sin,cos) of camYaw; screen-right
  // is (-cos, sin). (The old formula mirrored left/right — "navigasi ngaco".)
  const sin = Math.sin(R.camYaw), cos = Math.cos(R.camYaw);
  let mx = (-iz * sin - ix * cos), mz = (-iz * cos + ix * sin);
  const mag = Math.min(1, len);
  if (len > 0.001) { const ml = Math.hypot(mx, mz) || 1; mx = mx / ml * mag; mz = mz / ml * mag; }
  if (R.rollT > 0) { mx = R.rollDx; mz = R.rollDz; }
  const moving = len > 0.12 || R.rollT > 0;
  if (moving) {
    const targetHeading = Math.atan2(mx, mz);
    let dh = targetHeading - S.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    S.heading += dh * Math.min(1, dt * 15);
    S.x += mx * speed * dt; S.z += mz * speed * dt;
    R.walkPhase += dt * speed * 0.62;
    R.stepT -= dt * speed;
    if (R.stepT <= 0) { R.stepT = S.mounted ? 7.5 : 3.4; if (S.mounted) Sfx.gallop(); else if (!inWater) Sfx.step(); }
  }
  R.speedNow = moving ? speed * (R.rollT > 0 ? 1 : Math.max(0.35, mag)) : 0;
  S.x = clamp(S.x, -252, 252); S.z = clamp(S.z, -252, 252);
  for (const c of colliders) {
    const d = dist2(S.x, S.z, c.x, c.z);
    const min = c.r + 0.65;
    if (d < min && d > 0.001) { S.x = c.x + (S.x - c.x) / d * min; S.z = c.z + (S.z - c.z) / d * min; }
  }
  // Jump / gravity / swim bob.
  const groundY = Math.max(playerY(), inWater ? WATER_Y - 0.55 : -99);
  if (R.grounded && k[' '] && !inWater) { R.vy = S.mounted ? 8.2 : 7.4; R.grounded = false; Sfx.jump(); }
  if (!R.grounded) {
    R.vy -= 21 * dt;
    player.position.y += R.vy * dt;
    if (player.position.y <= groundY) {
      player.position.y = groundY; R.grounded = true; R.vy = 0; Sfx.land();
      particles.burst(S.x, groundY + 0.3, S.z, 0xd8c8a8, 8, 1.8, 1.6, 0.45);
    }
  } else {
    player.position.y = groundY + (inWater ? Math.sin(performance.now() * 0.003) * 0.14 : 0);
  }
  if (inWater) {
    R.swimT += dt;
    if (R.swimT > 9) award('swimmer');
    if (Math.random() < dt * 2.2) particles.burst(S.x, WATER_Y + 0.25, S.z, 0x9fd8ff, 5, 1.4, 1.6, 0.5);
  } else R.swimT = 0;
  player.position.x = S.x; player.position.z = S.z;
  player.rotation.y = S.heading;
  if (S.mounted) {
    S.horseX = S.x; S.horseZ = S.z;
    horse.position.set(S.x, player.position.y, S.z);
    horse.rotation.y = S.heading;
    player.position.y += 2.55;
    const p = player.userData.parts;
    p.legL.rotation.x = -0.85; p.legR.rotation.x = -0.85;
    p.armL.rotation.x = -0.5; p.armR.rotation.x = R.swingT > 0 ? -2.4 : -0.5;
    horse.userData.legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(R.walkPhase * 1.55 + (i % 2) * Math.PI + (i > 1 ? 0.7 : 0)) * clamp(R.speedNow / 16, 0, 1) * 0.8;
    });
    horse.userData.tail.rotation.z = Math.sin(performance.now() * 0.004) * 0.3;
  } else {
    horse.position.set(S.horseX, heightAt(S.horseX, S.horseZ), S.horseZ);
    horse.userData.legs.forEach(leg => leg.rotation.x *= 0.9);
    animateWalk(player, R.speedNow, R.walkPhase, R.swingT > 0 ? 0 : undefined);
    const pp = player.userData.parts;
    if (R.swingT > 0) {
      // Big readable swing: windup -> fast sweep -> follow-through, torso
      // twists with it, blade + crescent arc sweep together. 3 variants.
      const ph = 1 - R.swingT / 0.34;                       // 0..1
      const sweep = ph < 0.3 ? -(ph / 0.3) * 0.55 : -0.55 + Math.min(1, (ph - 0.3) / 0.42) * 1.55;
      const dir = R.swingVariant === 1 ? -1 : 1;
      if (R.swingVariant === 2) {                            // overhead chop
        pp.armR.rotation.x = -2.9 + Math.max(0, sweep + 0.55) * 2.1;
        pp.armR.rotation.z = -0.25;
        pp.torso.rotation.x = Math.max(0, sweep) * 0.34;
      } else {                                               // horizontal slash
        pp.armR.rotation.x = -1.55 + Math.abs(sweep) * 0.25;
        pp.armR.rotation.z = dir * (1.5 - (sweep + 0.55) * 1.9);
        pp.armR.rotation.y = dir * sweep * 0.8;
        pp.torso.rotation.y = dir * sweep * 0.55;
      }
      pp.armL.rotation.x = -0.9; pp.armL.rotation.z = 0.5;
      if (player.userData.sword) player.userData.sword.rotation.x = 0.1;
      const arcA = (sweep + 0.55) / 1.55;                    // 0..1 across body
      const show = ph > 0.24 && ph < 0.92;
      slashMesh.visible = slashCore.visible = show;
      if (show) {
        const fade = Math.sin(Math.min(1, (ph - 0.24) / 0.68) * Math.PI);
        slashMat.opacity = 0.42 * fade; slashCoreMat.opacity = 0.75 * fade;
        for (const m of [slashMesh, slashCore]) {
          m.position.set(S.x, player.position.y + 1.85, S.z);
          m.rotation.order = 'YXZ';
          m.rotation.y = S.heading + dir * (1.35 - arcA * 2.7) + 2.2;
          m.rotation.x = R.swingVariant === 2 ? 0.55 : 0.14;
          m.rotation.z = 0;
        }
      }
    } else {
      slashMesh.visible = slashCore.visible = false;
      pp.armR.rotation.z *= 0.7; pp.armR.rotation.y *= 0.7; pp.torso.rotation.x *= 0.7;
      if (player.userData.sword) player.userData.sword.rotation.x = 0.35;
    }
    if (R.bowT > 0 && player.userData.bowMesh) {
      // Bow raised in the left hand, right hand draws — then releases.
      const bp = 1 - R.bowT / 0.38;
      pp.armL.rotation.x = -1.5; pp.armL.rotation.z = 0.35;
      pp.armR.rotation.x = -1.35 + (bp > 0.55 ? (bp - 0.55) * 1.6 : -bp * 0.5);
      pp.armR.rotation.z = -0.9;
      player.userData.bowMesh.position.set(-0.55, 1.95, 0.75);
      player.userData.bowMesh.rotation.set(0, 0.15, 1.45);
    } else if (player.userData.bowMesh) {
      player.userData.bowMesh.position.set(0.18, 1.55, -0.42);
      player.userData.bowMesh.rotation.set(0.2, 0.3, 2.25);
    }
    if (player.userData.cloakMesh) player.userData.cloakMesh.rotation.x = 0.1 + clamp(R.speedNow / 9, 0, 1) * 0.34 + Math.sin(R.walkPhase * 2) * 0.05;
    if (R.rollT > 0) player.rotation.x = (0.42 - R.rollT) / 0.42 * Math.PI * 2;
    else player.rotation.x = 0;
    if (inWater) { const p = player.userData.parts; p.armL.rotation.x = Math.sin(performance.now() * 0.006) * 1.2; p.armR.rotation.x = -Math.sin(performance.now() * 0.006) * 1.2; }
  }
  if (player.userData.bowMesh) player.userData.bowMesh.visible = S.hasBow;
  // Camera.
  if (R.camTargetYaw !== null && R.camTargetYaw !== undefined) {
    let dy = R.camTargetYaw - R.camYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    R.camYaw += dy * Math.min(1, dt * 7);
    if (Math.abs(dy) < 0.02) R.camTargetYaw = null;
  }
  let camDistNow = R.camDist;
  for (let tStep = 1; tStep > 0.3; tStep -= 0.14) {   // pull in past houses/trees
    const tx = S.x - Math.sin(R.camYaw) * Math.cos(R.camPitch) * R.camDist * tStep;
    const tz = S.z - Math.cos(R.camYaw) * Math.cos(R.camPitch) * R.camDist * tStep;
    let blocked = false;
    for (const c of colliders) if (dist2(tx, tz, c.x, c.z) < c.r + 0.7) { blocked = true; break; }
    if (!blocked) { camDistNow = R.camDist * tStep; break; }
    camDistNow = R.camDist * 0.3;
  }
  const camY = playerY() + 3.2 + Math.sin(R.camPitch) * camDistNow;
  const camX = S.x - Math.sin(R.camYaw) * Math.cos(R.camPitch) * camDistNow;
  const camZ = S.z - Math.cos(R.camYaw) * Math.cos(R.camPitch) * camDistNow;
  const minCamY = heightAt(camX, camZ) + 1.4;
  camera.position.set(camX, Math.max(camY, minCamY), camZ);
  if (R.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * R.shake;
    camera.position.y += (Math.random() - 0.5) * R.shake;
    R.shake = Math.max(0, R.shake - dt * 1.6);
  }
  camera.lookAt(S.x, playerY() + 2.9, S.z);
  // Interact prompt.
  R.nearInteract = nearestInteractable();
  const prompt = $('prompt');
  if (R.nearInteract && !R.paused) {
    prompt.innerHTML = '<b>E</b>' + R.nearInteract.label();
    prompt.classList.remove('hidden');
  } else if (R.fishing) {
    prompt.innerHTML = R.fishing.state === 'bite' ? '<b>E</b>Strike! 🎣' : '🎣 Waiting for a bite…';
    prompt.classList.remove('hidden');
  } else prompt.classList.add('hidden');
  // Objective distance.
  const q = MAIN_QUESTS[S.mainStage];
  $('qdist').textContent = q.target
    ? '◆ ' + q.target.label + ' · ' + Math.round(dist2(S.x, S.z, q.target.x, q.target.z)) + 'm'
    : 'Free roam — the vale is yours';
  const camBearing = Math.atan2(Math.sin(R.camYaw), -Math.cos(R.camYaw));
  let objBearing = null;
  if (q.target) {
    objBearing = Math.atan2(q.target.x - S.x, -(q.target.z - S.z));
    const oy = heightAt(q.target.x, q.target.z);
    objPillar.visible = objDiamond.visible = dist2(S.x, S.z, q.target.x, q.target.z) > 9;
    objPillar.position.set(q.target.x, oy + 32, q.target.z);
    objDiamond.position.set(q.target.x, oy + 7.5 + Math.sin(performance.now() * 0.003) * 0.7, q.target.z);
    objDiamond.rotation.y += dt * 2.4;
    const arrow = $('qarrow');
    if (arrow) {
      let rel = objBearing - camBearing;
      arrow.style.transform = 'rotate(' + (rel * 180 / Math.PI) + 'deg)';
      arrow.style.opacity = dist2(S.x, S.z, q.target.x, q.target.z) > 9 ? 1 : 0.25;
    }
  } else { objPillar.visible = objDiamond.visible = false; }
  UI.updateCompass(camBearing, objBearing);
}
function updateNpcs(dt) {
  for (const a of npcActors) {
    a.mesh.visible = dist2(S.x, S.z, a.mesh.position.x, a.mesh.position.z) < 130;
    if (!a.mesh.visible) continue;
    const dPlayer = dist2(S.x, S.z, a.mesh.position.x, a.mesh.position.z);
    if (dPlayer < 5) {
      a.mesh.rotation.y = Math.atan2(S.x - a.mesh.position.x, S.z - a.mesh.position.z);
      a.speed = 0;
    } else {
      a.wanderT -= dt;
      if (a.wanderT <= 0) {
        a.wanderT = 4 + Math.random() * 7;
        a.tx = a.homeX + (Math.random() - 0.5) * 15;
        a.tz = a.homeZ + (Math.random() - 0.5) * 15;
      }
      const dx = a.tx - a.mesh.position.x, dz = a.tz - a.mesh.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        a.speed = 1.7;
        a.mesh.position.x += dx / d * a.speed * dt;
        a.mesh.position.z += dz / d * a.speed * dt;
        a.mesh.rotation.y = Math.atan2(dx, dz);
      } else a.speed = 0;
    }
    a.mesh.position.y = heightAt(a.mesh.position.x, a.mesh.position.z);
    if (a.marker) {
      const offers = SIDE_QUESTS.some(q => q.giver === a.def.id && sideQuestState(q.id) === 'none');
      const handIn = SIDE_QUESTS.some(q => sideQuestState(q.id) === 'active' &&
        ((q.giver === a.def.id && ((q.need.item && (S.inv[q.need.item] || 0) >= q.need.n) || (q.need.kill && (S.kills[q.need.kill] || 0) >= q.need.n))) || q.need.deliver === a.def.id));
      const mainTarget = a.def.id === 'maren' && (S.mainStage === 0 || S.mainStage === 7);
      a.marker.visible = offers || handIn || mainTarget;
      a.marker.position.y = 4.15 + Math.sin(performance.now() * 0.004 + a.homeX) * 0.14;
    }
    animateWalk(a.mesh, a.speed, performance.now() * 0.001 + a.homeX);
  }
}
function updateEnemies(dt) {
  const night = S.timeOfDay < 5.6 || S.timeOfDay > 19.4;
  for (const e of enemies) {
    if (e.dead) {
      if (e.respawnT !== Infinity) {
        e.respawnT -= dt;
        if (e.respawnT <= 0 && dist2(S.x, S.z, e.homeX, e.homeZ) > 55) {
          e.dead = false; e.hp = e.maxHp; e.x = e.homeX; e.z = e.homeZ; e.mesh.visible = true;
        }
      }
      continue;
    }
    const dPlayer = dist2(S.x, S.z, e.x, e.z);
    e.mesh.visible = dPlayer < 135;
    const aggroRange = e.type === 'warden' ? 46 : night ? 34 : 26;
    e.attackCd -= dt; e.hurtT = Math.max(0, e.hurtT - dt);
    if (!e.windup) e.mesh.scale.setScalar(e.def.scale * (1 + e.hurtT * 0.55));
    let moveX = 0, moveZ = 0;
    if (dPlayer < aggroRange && R.playing) {
      e.state = 'chase';
      if (e.type === 'warden' && !R.bossActive && S.beaconsLit.length === 5) {
        R.bossActive = true; $('bossbar').classList.remove('hidden'); Sfx.roar();
        toast('👹 THE ASH WARDEN', 'Break the old king. Dawn is watching.');
      }
      const reach = 2.3 + e.def.scale * 1.1;
      if (dPlayer > reach) { moveX = (S.x - e.x) / dPlayer; moveZ = (S.z - e.z) / dPlayer; e.speed = e.def.speed; }
      else {
        e.speed = 0;
        if (e.attackCd <= 0 && !e.windup) {
          e.windup = 0.42;   // telegraph: enemy rears back, eyes flare
          particles.burst(e.x, heightAt(e.x, e.z) + 2.4 * e.def.scale, e.z, 0xff5a3a, 6, 1.2, 1.6, 0.4);
        }
      }
      e.mesh.rotation.y = Math.atan2(S.x - e.x, S.z - e.z);
    } else {
      e.state = 'idle';
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 3 + Math.random() * 6;
        e.tx = e.homeX + (Math.random() - 0.5) * 26;
        e.tz = e.homeZ + (Math.random() - 0.5) * 26;
      }
      const dx = e.tx - e.x, dz = e.tz - e.z, d = Math.hypot(dx, dz);
      if (d > 1) { moveX = dx / d; moveZ = dz / d; e.speed = e.def.speed * 0.32; e.mesh.rotation.y = Math.atan2(dx, dz); }
      else e.speed = 0;
    }
    if (e.windup) {
      e.windup -= dt;
      e.mesh.scale.setScalar(e.def.scale * (1 + Math.sin((0.42 - e.windup) / 0.42 * Math.PI) * 0.09));
      if (e.windup <= 0) {
        e.windup = 0; e.mesh.scale.setScalar(e.def.scale);
        e.attackCd = e.type === 'warden' ? 1.5 : 1.15;
        if (dist2(S.x, S.z, e.x, e.z) < 3.6 + e.def.scale) damagePlayer(e.def.dmg * (0.85 + Math.random() * 0.35), e.x, e.z);
      }
    }
    e.x += moveX * e.speed * dt; e.z += moveZ * e.speed * dt;
    const gy = heightAt(e.x, e.z);
    e.mesh.position.set(e.x, gy, e.z);
    const t = performance.now() * 0.001 + e.phase;
    if (e.type === 'slime' && e.mesh.userData.body) {
      const squash = 1 + Math.sin(t * (e.speed > 0 ? 9 : 3)) * 0.16;
      e.mesh.userData.body.scale.set(2 - squash > 1.16 ? 1.16 : squash, 0.78 / squash, squash);
      e.mesh.position.y = gy + Math.abs(Math.sin(t * 4.5)) * (e.speed > 0 ? 0.35 : 0.08);
    }
    if (e.mesh.userData.legs) e.mesh.userData.legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(t * 11 + (i % 2) * Math.PI) * clamp(e.speed / 6, 0, 1) * 0.75;
    });
    if (e.mesh.userData.person) animateWalk(e.mesh.userData.person, e.speed, t, e.attackCd > 0.75 ? -2.2 : undefined);
    if (e.mesh.userData.arms) e.mesh.userData.arms.forEach((arm, i) => {
      arm.rotation.x = Math.sin(t * 2.6 + i * Math.PI) * clamp(e.speed / 3, 0, 1) * 0.55;
    });
    const showBar = e.hp < e.maxHp && dPlayer < 42;
    e.mesh.userData.barBg.visible = e.mesh.userData.barFg.visible = showBar;
    if (showBar) {
      const frac = clamp(e.hp / e.maxHp, 0, 1);
      e.mesh.userData.barFg.scale.x = 1.22 * frac;
      e.mesh.userData.barFg.position.x = -(1.22 - 1.22 * frac) / 2;
    }
    if (e.type === 'warden' && R.bossActive) {
      $('bossfill').style.width = clamp(e.hp / e.maxHp * 100, 0, 100) + '%';
      if (dPlayer > 70) { R.bossActive = false; $('bossbar').classList.add('hidden'); }
    }
  }
}
function updateArrows(dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i];
    a.life -= dt; a.vy -= 9.5 * dt;
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    a.mesh.position.set(a.x, a.y, a.z);
    if (Math.random() < 0.75) particles.burst(a.x, a.y, a.z, 0xffe9a8, 1, 0.15, 0.1, 0.28);
    a.mesh.rotation.x = -Math.atan2(a.vy, Math.hypot(a.vx, a.vz));
    let dead = a.life <= 0 || a.y < heightAt(a.x, a.z);
    if (!dead) for (const e of enemies) {
      if (e.dead) continue;
      if (dist2(a.x, a.z, e.x, e.z) < 1.5 + e.def.scale * 0.7 && Math.abs(a.y - (heightAt(e.x, e.z) + 1.6 * e.def.scale)) < 2.2) {
        hurtEnemy(e, 20 + S.level * 2, a.vx, a.vz); dead = true; break;
      }
    }
    if (dead) { scene.remove(a.mesh); arrows.splice(i, 1); }
  }
}
function updateAmbient(dt) {
  const t = performance.now() * 0.001;
  if (windmillBlades) windmillBlades.rotation.z += dt * 0.55;
  for (const p of animatedProps) {
    if (p.kind === 'flag') p.mesh.rotation.y = Math.sin(t * 2.2 + p.phase) * 0.4;
    if (p.kind === 'boat') { p.mesh.position.y = p.baseY + Math.sin(t * 1.3) * 0.14; p.mesh.rotation.z = Math.sin(t * 0.9) * 0.035; }
    if (p.kind === 'lamp') p.bulb.material.color.setHex(S.timeOfDay < 6.4 || S.timeOfDay > 18.2 ? 0xffc46e : 0xcfd8dc);
  }
  for (const b of BEACONS) {
    const v = beacons3d[b.id];
    if (!v.flame.visible) continue;
    const f = 1 + Math.sin(t * 11 + b.x) * 0.14;
    v.flame.scale.set(f, 1 + Math.sin(t * 13 + b.z) * 0.2, f);
    v.beam.material.opacity = 0.13 + Math.sin(t * 2.4) * 0.045;
    if (Math.random() < dt * 7) particles.burst(b.x, v.y + 15.5, b.z, 0xffa04a, 2, 0.7, 2.6, 1.3);
  }
  for (const fire of campfires) {
    fire.flame.scale.set(1 + Math.sin(t * 12 + fire.x) * 0.18, 1 + Math.sin(t * 15) * 0.24, 1);
    fire.light.intensity = 0.8 + Math.sin(t * 9 + fire.z) * 0.22;
    if (dist2(S.x, S.z, fire.x, fire.z) < 26 && Math.random() < dt * 5)
      particles.burst(fire.x, heightAt(fire.x, fire.z) + 1.6, fire.z, 0xffb03a, 1, 0.4, 1.8, 1.1);
  }
  for (const pk of pickups) {
    if (pk.taken) continue;
    pk.gem.rotation.y += dt * 2.2;
    pk.gem.position.y = 1.0 + Math.sin(t * 2.6 + pk.phase) * 0.18;
  }
  for (const bird of birds) {
    bird.a += dt * bird.sp;
    const x = bird.cx + Math.cos(bird.a) * bird.r, z = bird.cz + Math.sin(bird.a) * bird.r;
    bird.mesh.position.set(x, bird.h + Math.sin(t + bird.r) * 2.2, z);
    bird.mesh.rotation.y = -bird.a;
    const flap = Math.sin(t * 9 + bird.r) * 0.65;
    bird.mesh.userData.wl.rotation.z = flap; bird.mesh.userData.wr.rotation.z = -flap;
  }
  // Fireflies in the marsh and forest at night.
  if ((S.timeOfDay < 6 || S.timeOfDay > 18.6) && Math.random() < dt * 9) {
    const a = Math.random() * 6.28, d = 4 + Math.random() * 22;
    const x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d;
    motes.burst(x, heightAt(x, z) + 1 + Math.random() * 2.4, z, 0xd8ff9a, 1, 0.25, 0.35, 2.6);
  }
  motes.update(dt);
  particles.update(dt);
}
function updateWorldState(dt) {
  S.playSeconds += dt;
  S.timeOfDay += dt * (24 / 600);                    // a full day in 10 minutes
  if (S.timeOfDay >= 24) { S.timeOfDay -= 24; S.day++; toast('🌅 Day ' + S.day, 'The vale wakes again.'); }
  if (S.timeOfDay > 0.2 && S.timeOfDay < 2) R.nightOwlArmed = true;
  if (R.nightOwlArmed && S.timeOfDay > 6.2 && S.timeOfDay < 8) { R.nightOwlArmed = false; award('night'); }
  R.weatherT -= dt;
  if (R.weatherT <= 0) { R.weatherT = 75 + Math.random() * 90; rollWeather(); }
  // Zone discovery.
  const zone = nearestZone(S.x, S.z);
  if (zone.id !== R.zoneId && dist2(S.x, S.z, zone.x, zone.z) < zone.r + 18) {
    R.zoneId = zone.id;
    UI.zoneBanner(zone);
    if (!S.discovered.includes(zone.id)) {
      S.discovered.push(zone.id);
      gainXp(15);
      if (S.discovered.length >= 7) award('explorer');
    }
  }
  if (R.fishing) {
    R.fishing.t += dt;
    if (R.fishing.state === 'wait' && R.fishing.t >= R.fishing.biteAt) {
      R.fishing.state = 'bite'; R.fishing.t = 0;
      toast('🎣 !', 'Strike now — press E!');
      Sfx.fish();
      particles.burst(108, WATER_Y + 0.4, 70, 0x9fd8ff, 12, 1.8, 2.4, 0.6);
    } else if (R.fishing.state === 'bite' && R.fishing.t > 1.15) {
      R.fishing = null; toast('🎣 It slipped away…', 'Cast again with E.');
    }
  }
  R.swingCd = Math.max(0, R.swingCd - dt);
  R.swingT = Math.max(0, R.swingT - dt);
  if (R.pendingHit > 0) { R.pendingHit -= dt; if (R.pendingHit <= 0) resolveSwingHit(); }
  R.bowT = Math.max(0, R.bowT - dt);
  R.bowCd = Math.max(0, R.bowCd - dt);
  R.rollT = Math.max(0, R.rollT - dt);
  R.hurtT = Math.max(0, R.hurtT - dt);
  R.comboT = Math.max(0, (R.comboT || 0) - dt); if (R.comboT === 0) R.combo = 0;
  R.saveT -= dt;
  if (R.saveT <= 0) { R.saveT = 25; saveGame(); }
  // Gentle regen out of danger.
  if (S.hp > 0 && S.hp < S.maxHp) S.hp = Math.min(S.maxHp, S.hp + dt * 0.55);
  R.hudT = (R.hudT || 0) - dt;
  if (R.hudT <= 0) { R.hudT = 0.16; UI.refreshHud(S); }
}
let minimapT = 0;
function updateMinimap(dt) {
  minimapT -= dt;
  if (minimapT > 0) return;
  minimapT = 0.15;
  const cv = $('minimap');
  paintMap(cv.getContext('2d'), 336, S, { view: 150 });
}

// ---------- main loop ----------
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - lastT) / 1000);
  if (R.hitStop > 0) { R.hitStop -= dt; dt *= 0.12; }
  lastT = now;
  if (R.playing && !R.paused) {
    updatePlayer(dt);
    updateNpcs(dt);
    updateEnemies(dt);
    updateArrows(dt);
    updateWorldState(dt);
    updateMinimap(dt);
  } else if (R.playing) {
    updateAmbient(dt * 0.25);
  }
  updateAmbient(R.paused ? 0 : dt);
  updateSky(dt);
  renderer.render(scene, camera);
}
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- boot, title, screenshot states ----------
function startGame(continued) {
  if (!continued) { S = freshState(); localStorage.removeItem(SAVE_KEY); }
  syncWorldToState();
  $('titlePanel').classList.add('hidden');
  $('howPanel').classList.add('hidden');
  $('hud').classList.remove('hidden');
  R.playing = true; R.paused = false;
  R.camYaw = S.heading;
  UI.buildCompass();
  UI.refreshHud(S);
  Sfx.unlock(); Sfx.setVolume(settings.volume);
  if (!continued) {
    toast('🔥 Embermere Vale', 'Speak with Elder Maren by the well — follow the golden ◆');
    setTimeout(() => UI.zoneBanner(ZONES[0]), 900);
    setTimeout(() => toast('🧭 Find your way',
      ('ontouchstart' in window) ? 'Left stick moves · drag right side to look · ◆ marks your quest'
        : 'WASD moves · mouse drag looks · M map · J journal · ◆ marks your quest'), 4200);
  } else toast('🔥 Welcome back, Wren', 'Day ' + S.day + ' · ' + MAIN_QUESTS[S.mainStage].title);
  saveGame();
}
$('btnNew').onclick = () => startGame(false);
$('btnContinue').onclick = () => { if (loadGame()) startGame(true); };
$('btnHow').onclick = () => $('howPanel').classList.remove('hidden');
$('btnHowClose').onclick = () => $('howPanel').classList.add('hidden');
if (localStorage.getItem(SAVE_KEY)) $('btnContinue').classList.remove('hidden');
applyQuality();
resize();
syncWorldToState();
player.position.set(S.x, playerY(), S.z);
camera.position.set(S.x, playerY() + 16, S.z + 34);
camera.lookAt(0, 8, 60);
requestAnimationFrame(frame);

// Screenshot states (?shot=cover|map|combat|dawn): deterministic, HUD on,
// staged so each frame shows map, character, route, landmarks and a task.
function stageShot(name) {
  S = freshState();
  S.level = 6; S.maxHp = 160; S.hp = 138; S.coins = 264;
  S.inv = { potion: 3, arrow: 18, herb: 2, fish: 1, crystal: 1 };
  S.hasBow = true; S.discovered = ZONES.map(z => z.id);
  if (name === 'cover') {
    // v1.4 hero frame: rider big in foreground, road leading line through
    // the village to the golden objective pillar, tower + snow peak behind.
    // v1.5: three-quarter hero angle so horse + rider read in profile,
    // maypole dancers left, market crowd + sunflowers right, gate centred.
    S.x = -2.5; S.z = 133; S.heading = Math.PI; S.mainStage = 1;
    S.beaconsLit = []; S.timeOfDay = 16.35; S.weatherLabel = 'Clear skies';
    S.mounted = true; S.horseX = S.x; S.horseZ = S.z;
    R.camYaw = Math.PI + 0.24; R.camPitch = 0.17; R.camDist = 13.5;
  } else if (name === 'map') {
    S.x = 20; S.z = 60; S.heading = 2.6; S.mainStage = 4;
    S.beaconsLit = ['village', 'forest', 'lake']; S.timeOfDay = 15.6;
    R.camYaw = 2.6; R.camPitch = 0.36; R.camDist = 14;
    setTimeout(() => openMenu('map'), 350);
  } else if (name === 'combat') {
    S.x = -129; S.z = 27; S.heading = -2.55; S.mainStage = 2;
    S.beaconsLit = ['village']; S.timeOfDay = 16.2; S.weatherLabel = 'Drifting clouds'; S.weather = 'cloudy';
    R.camYaw = -2.55; R.camPitch = 0.22; R.camDist = 10;
    // Wolves close in around Wren for the action frame.
    let placed = 0;
    for (const e of enemies) {
      if (e.type !== 'wolf' || placed >= 4) continue;
      const a = placed * 1.65 + 0.6;
      e.x = S.x + Math.sin(a) * (4.6 + placed * 0.9); e.z = S.z + Math.cos(a) * (4.6 + placed * 0.9); e.heading = a + Math.PI;
      e.hp = e.maxHp * (0.45 + placed * 0.14); placed++;
    }
    setInterval(() => { R.swingT = 0.17; R.swingVariant = 0; }, 60); particles.burst(S.x - 3, playerY() + 2.2, S.z - 2, 0xffb03a, 26, 3.6, 4, 1.2);
    setTimeout(() => { UI.damageNumber(innerWidth * 0.46, innerHeight * 0.42, 34, '#ffd76e', true);
      UI.damageNumber(innerWidth * 0.58, innerHeight * 0.5, 27, '#fff', false); }, 900);
  } else if (name === 'dawn') {
    S.x = 143; S.z = -113; S.heading = 2.85; S.mainStage = 6;
    S.beaconsLit = ['village', 'forest', 'lake', 'snow', 'desert'];
    S.timeOfDay = 17.25; S.weatherLabel = 'Clear skies';
    R.camYaw = 2.85; R.camPitch = 0.17; R.camDist = 10.5;
    const warden = enemies.find(e => e.type === 'warden');
    if (warden) { warden.x = 150; warden.z = -128; warden.hp = warden.maxHp * 0.72; }
    // Keep the boss frame clean: skeletons flank wide, none on the camera.
    let flank = 0;
    for (const e of enemies) {
      if (e.type !== 'skeleton') continue;
      const side = flank % 2 ? 1 : -1;
      e.x = 150 + side * (11 + (flank >> 1) * 5); e.z = -122 - (flank >> 1) * 6; flank++;
    }
    setTimeout(() => { R.swingT = 0.17; R.swingVariant = 2; }, 500);
    setTimeout(() => { R.bossActive = true; $('bossbar').classList.remove('hidden'); $('bossfill').style.width = '72%'; }, 400);
  }
  syncWorldToState();
  $('titlePanel').classList.add('hidden');
  $('hud').classList.remove('hidden');
  R.playing = true; R.paused = false;
  UI.buildCompass(); UI.refreshHud(S);
  updatePlayer(0.016); updateEnemies(0.016); updateSky(0.016);
}
if (SHOT) stageShot(SHOT);

// Test/QA surface: lets automated playthroughs drive the real game.
window.__game = {
  get state() { return S; }, get runtime() { return R; },
  start: () => startGame(false),
  teleport(x, z) { S.x = x; S.z = z; },
  talk(id) { openDialog(NPCS.find(n => n.id === id)); },
  interact, swingSword, shootBow, lightBeacon, offerSideQuest, openMenu, closeMenu, closeDialog,
  saveGame, loadGame, freshState, enemies, npcActors, interactables, pickups,
  setStage(n) { S.mainStage = n; UI.refreshHud(S); },
  killAll(type) { enemies.filter(e => e.type === type && !e.dead).forEach(e => killEnemy(e)); },
  version: 'embermere-1.6-final-dawn', renderer, scene,
};
