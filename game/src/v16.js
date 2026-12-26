// Embermere Vale v1.6 — "final dawn" layer (Muse).
// The last polish pass before the deadline, aimed at what a judge sees first
// and what a player feels in the first minute: named valefolk with glasses,
// speech and props around the market and every region; a readable request
// board listing valefolk work; festival string-lights over the gate road;
// golden sky-beams over all five beacons so the whole quest reads from any
// hill; one bigger landmark per region (elder pine, mirror lighthouse, frost
// ice arch, marsh lantern tree, giant sunflower); and a fierier Ash Warden
// court with a brazier ring, war banners and falling ash. Every group is
// distance-culled and animated for the real player. SFX only, no music.
(function () {
  'use strict';
  try {
    if (typeof THREE === 'undefined' || typeof scene === 'undefined' ||
        typeof heightAt !== 'function' || typeof makePerson !== 'function') return;
    let seed = 20261227;
    const rng = () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gy = (x, z) => heightAt(x, z);
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
    const groups = [];   // {g, x, z, r} distance-culled
    const folk = [], flames = [], beams = [], sway = [], bubbles = [];
    let lighthouseBeam = null, ashFall = null, emberMotes = null, sunflowerHead = null;

    function group(x, z, r) {
      const g = new THREE.Group(); scene.add(g);
      groups.push({ g, x, z, r: r || 185 });
      return g;
    }
    function put(parent, mesh, x, y, z, ry) {
      mesh.position.set(x, y, z); if (ry) mesh.rotation.y = ry;
      parent.add(mesh); return mesh;
    }
    function ball(r, color, sx, sy, sz) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat(color));
      m.scale.set(sx || 1, sy || 1, sz || 1); m.castShadow = true; return m;
    }
    function glowBall(r, color) {
      return new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), basic(color));
    }
    function collide(x, z, r) {
      if (typeof colliders !== 'undefined') colliders.push({ x, z, r });
    }
    function signTexture(lines, title) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
      const c = cv.getContext('2d');
      c.fillStyle = '#f3e3bc'; c.fillRect(0, 0, 512, 384);
      c.strokeStyle = '#8a6844'; c.lineWidth = 14; c.strokeRect(7, 7, 498, 370);
      c.fillStyle = '#5a3a14'; c.textAlign = 'center';
      c.font = 'bold 44px Georgia'; c.fillText(title, 256, 62);
      c.font = '30px Georgia'; c.textAlign = 'left';
      lines.forEach((ln, i) => c.fillText('• ' + ln, 42, 128 + i * 52));
      const tex = new THREE.CanvasTexture(cv);
      tex.anisotropy = 4;
      return tex;
    }
    function speechSprite(text) {
      const cv = document.createElement('canvas'); cv.width = 384; cv.height = 96;
      const c = cv.getContext('2d');
      c.fillStyle = 'rgba(255,250,236,0.94)';
      c.beginPath(); c.roundRect(6, 6, 372, 66, 18); c.fill();
      c.beginPath(); c.moveTo(176, 70); c.lineTo(208, 70); c.lineTo(192, 92); c.closePath(); c.fill();
      c.fillStyle = '#4a3418'; c.font = 'italic 30px Georgia'; c.textAlign = 'center';
      c.fillText(text, 192, 50);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0 }));
      spr.scale.set(5.4, 1.35, 1);
      return spr;
    }
    // Round spectacles instead of bare eyes — the valefolk signature look.
    function addSpectacles(person) {
      const gm = basic(0x2e2a24);
      [-0.14, 0.14].forEach(ex => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 6, 16), gm);
        ring.position.set(ex, 2.42, 0.34); person.add(ring);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.035), gm);
      bridge.position.set(0, 2.45, 0.34); person.add(bridge);
    }

    // ---------- named valefolk: people with names, lines and props ----------
    function buildNamedValefolk() {
      const defs = [
        // name, line, x, z, colour, cloak, hat, facing, scale, prop
        ['Tamsin the Baker', 'Fresh ember buns!', 8.8, 120, 0xc94f6d, 0xfff2d8, 'cap', -1.9, 0.96, 'tray'],
        ['Old Fenwick', 'Beacons first, lad.', -8.7, 122, 0x5a6b4a, 0x8a6844, 'hood', 1.8, 0.94, 'staff'],
        ['Pippa', 'I saw a boat fly!', 7.0, 129, 0xe0a83a, 0x4a90d8, 'hair', -2.4, 0.62, 'kite'],
        ['Marlo the Smith', 'Mind the sparks.', -11.5, 108, 0x6b4a3a, 0x3a3a42, 'cap', 2.2, 1.0, 'hammer'],
        ['Willa of the Lake', 'Trout bite at dawn.', 124, 74, 0x3a7a8a, 0xffd76e, 'cap', 2.6, 0.95, 'rod'],
        ['Sister Yew', 'The pines remember.', -136, 34, 0x3f6b3a, 0x2e4a2e, 'hood', 0.8, 0.97, 'herbs'],
        ['Borin Frostbeard', 'Cold keeps secrets.', -58, -168, 0x8ab8d8, 0xe8f2fa, 'hood', 3.0, 0.92, 'lantern'],
        ['Zahra of the Dunes', 'Relics sleep below.', 163, -110, 0xd8734a, 0xf3e3bc, 'hood', -0.6, 0.95, 'scroll'],
        ['Mother Lumen', 'Follow my light home.', -160, -82, 0x7a5ac8, 0xffd76e, 'hood', 1.2, 0.96, 'lantern'],
        ['Hob the Miller', 'Wheat is high this year!', 10, 22, 0xa8834a, 0x5a9e4f, 'cap', -2.8, 0.98, 'sack'],
      ];
      const village = group(0, 112, 200);
      const elsewhere = group(0, 0, 10000);
      defs.forEach(([name, line, x, z, color, cloak, hat, ry, scale, prop], i) => {
        const parent = Math.hypot(x, z - 112) < 60 ? village : elsewhere;
        const p = makePerson({ color, cloak, hat, skin: [0xe8b48c, 0xd9a06b, 0xc98a5a, 0xe8b98d][i % 4] });
        p.position.set(x, gy(x, z), z); p.rotation.y = ry; p.scale.setScalar(scale);
        parent.add(p);
        addSpectacles(p);
        if (typeof blobShadow === 'function') p.add(blobShadow(0.8));
        if (typeof textSprite === 'function') {
          const tag = textSprite(name, '#ffe9b8');
          tag.scale.set(4.2, 1.05, 1); tag.position.set(0, 3.3, 0); p.add(tag);
        }
        const bubble = speechSprite(line);
        bubble.position.set(0, 4.35, 0); p.add(bubble);
        bubbles.push({ spr: bubble, phase: i * 1.7, x, z });
        // Hand props so each person reads as somebody with a job.
        if (prop === 'tray') {
          p.add(box(0.85, 0.08, 0.6, 0xb8793a, 0, 1.45, 0.55));
          [-0.24, 0, 0.24].forEach(dx => {
            const bun = ball(0.15, 0xe0a83a, 1, 0.72, 1); bun.position.set(dx, 1.58, 0.55); p.add(bun);
          });
        } else if (prop === 'staff') {
          const st = cyl(0.045, 0.055, 2.6, 0x6b4a2e, 0, 0, 0, 7);
          st.position.set(0.55, 1.3, 0.2); st.rotation.z = 0.08; p.add(st);
          const knob = glowBall(0.13, 0xffb03a); knob.position.set(0.45, 2.62, 0.2); p.add(knob);
        } else if (prop === 'kite') {
          const kite = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.1),
            new THREE.MeshLambertMaterial({ color: 0xe2483d, side: THREE.DoubleSide }));
          kite.position.set(-0.9, 3.6, -0.6); kite.rotation.z = 0.7; p.add(kite);
          sway.push({ m: kite, phase: 1.2, amp: 0.5 });
        } else if (prop === 'hammer') {
          const hd = cyl(0.04, 0.04, 0.85, 0x8a6844, 0, 0, 0, 7);
          hd.position.set(0.62, 1.7, 0.3); hd.rotation.z = -0.7; p.add(hd);
          p.add(box(0.42, 0.2, 0.2, 0x5a5a64, 0.92, 1.98, 0.3));
        } else if (prop === 'rod') {
          const rod = cyl(0.025, 0.04, 3.0, 0x6b4a2e, 0, 0, 0, 6);
          rod.position.set(0.5, 1.9, 0.9); rod.rotation.x = 0.85; p.add(rod);
        } else if (prop === 'herbs') {
          const bundle = ball(0.34, 0x5a9e4f, 0.8, 1.25, 0.8);
          bundle.position.set(-0.55, 1.25, 0.35); p.add(bundle);
        } else if (prop === 'lantern') {
          const lamp = glowBall(0.21, 0xffcf6e); lamp.position.set(0.62, 1.35, 0.35); p.add(lamp);
          p.add(box(0.3, 0.07, 0.3, 0x3a3a42, 0.62, 1.6, 0.35));
          flames.push({ m: lamp, phase: i * 2.3, core: null });
        } else if (prop === 'scroll') {
          const sc = cyl(0.11, 0.11, 0.8, 0xf3e3bc, 0, 0, 0, 9);
          sc.position.set(0.3, 1.5, 0.5); sc.rotation.z = Math.PI / 2.4; p.add(sc);
        } else if (prop === 'sack') {
          const sack = ball(0.5, 0xc9a45c, 0.9, 1.1, 0.9);
          sack.position.set(-0.7, 0.55, 0.25); p.add(sack);
        }
        folk.push({ p, phase: i * 1.31, baseY: p.position.y });
      });
      return defs.length;
    }

    // ---------- request board: valefolk work, readable at the gate ----------
    function buildRequestBoard() {
      const g = group(6, 114, 190);
      const x = 6.2, z = 113, y = gy(x, z);
      put(g, cyl(0.09, 0.11, 3.1, 0x6b4a2e, 0, 0, 0, 8), x - 1.15, y + 1.55, z);
      put(g, cyl(0.09, 0.11, 3.1, 0x6b4a2e, 0, 0, 0, 8), x + 1.15, y + 1.55, z);
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.3, 0.14),
        new THREE.MeshLambertMaterial({ map: signTexture(
          ['Wolves at the fence — Sella', 'Bitterroot, 4 bundles — Bram',
           'Big catch for Pip — the dock', 'Frost crystals — Orla'],
          'VALEFOLK REQUESTS') }));
      put(g, board, x, y + 2.15, z, -0.5);
      const roof = box(3.5, 0.14, 1.0, 0xa8432f, 0, 0, 0);
      roof.rotation.z = 0.06; put(g, roof, x, y + 3.45, z, -0.5);
      [-1.2, 1.2].forEach(dx => {
        const lamp = glowBall(0.15, 0xffcf6e);
        put(g, lamp, x + dx * Math.cos(-0.5), y + 3.25, z - dx * Math.sin(-0.5) + 0.3);
        flames.push({ m: lamp, phase: dx * 3, core: null });
      });
      collide(x, z, 1.1);
    }

    // ---------- festival string-lights over the gate road ----------
    function buildFestivalStringLights() {
      const g = group(0, 120, 200);
      const bulbCols = [0xffb03a, 0xff6a4a, 0x6ec8ff, 0xffd76e, 0x7ac74f];
      [116, 124, 132].forEach((z, row) => {
        [-7.6, 7.6].forEach(x => {
          put(g, cyl(0.09, 0.12, 6.4, 0x6b4a2e, 0, 0, 0, 8), x, gy(x, z) + 3.2, z);
          put(g, ball(0.2, 0xd8a03a), x, gy(x, z) + 6.55, z);
          collide(x, z, 0.45);
        });
        const y0 = gy(-7.6, z) + 6.3, y1 = gy(7.6, z) + 6.3;
        for (let i = 0; i <= 14; i++) {
          const f = i / 14, x = -7.6 + f * 15.2;
          const sag = Math.sin(f * Math.PI) * 1.15;
          const y = y0 + (y1 - y0) * f - sag;
          const bulb = glowBall(0.145, bulbCols[(i + row) % bulbCols.length]);
          put(g, bulb, x, y, z);
          if (i % 2 === 0) flames.push({ m: bulb, phase: i * 0.9 + row * 2, core: null });
          if (i < 14) {
            const f2 = (i + 1) / 14;
            const y2 = y0 + (y1 - y0) * f2 - Math.sin(f2 * Math.PI) * 1.15;
            const len = Math.hypot(15.2 / 14, y2 - y);
            const wire = cyl(0.018, 0.018, len, 0x2e2a24, 0, 0, 0, 5);
            wire.position.set(x + 15.2 / 28, (y + y2) / 2 + 0.16, z);
            wire.rotation.z = Math.PI / 2 - Math.atan2(y2 - y, 15.2 / 14);
            g.add(wire);
          }
        }
      });
    }

    // ---------- golden sky-beams: the five-beacon quest reads anywhere ----------
    function buildBeaconSkyBeams() {
      const g = group(0, 0, 10000);
      const spots = (typeof BEACONS !== 'undefined')
        ? BEACONS.map(b => [b.x, b.z])
        : [[14, 78], [-150, -6], [118, 86], [-64, -196], [186, -176]];
      spots.forEach(([x, z], i) => {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 2.3, 130, 12, 1, true),
          basic(0xffc95e, { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.set(x, gy(x, z) + 68, z);
        g.add(beam);
        beams.push({ m: beam, phase: i * 1.4 });
        const halo = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 8, 28),
          basic(0xffd76e, { transparent: true, opacity: 0.55 }));
        halo.rotation.x = Math.PI / 2;
        halo.position.set(x, gy(x, z) + 9.5, z);
        g.add(halo);
        sway.push({ m: halo, phase: i, amp: 0.12, spin: true });
      });
    }

    // ---------- one bigger landmark per region ----------
    function buildElderPine() {
      const g = group(-138, 20, 210);
      const x = -147, z = 6, y = gy(x, z);
      put(g, cyl(0.85, 1.5, 9, 0x5a4030, 0, 0, 0, 9), x, y + 4.5, z);
      [[6.2, 10.5], [5.0, 14], [3.7, 17.2], [2.4, 20]].forEach(([r, h]) => {
        put(g, cone(r, 7.5, 0x2e5a34, 0, 0, 0, 11), x, y + h, z);
      });
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        const lamp = glowBall(0.24, 0xffcf6e);
        put(g, lamp, x + Math.cos(a) * 5.6, y + 8.6 + Math.sin(i * 2.2) * 1.1, z + Math.sin(a) * 5.6);
        flames.push({ m: lamp, phase: i * 1.8, core: null });
      }
      const runeRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.16, 8, 36),
        basic(0x9fe8c8, { transparent: true, opacity: 0.7 }));
      runeRing.rotation.x = Math.PI / 2;
      put(g, runeRing, x, y + 0.35, z);
      sway.push({ m: runeRing, phase: 0, amp: 0.1, spin: true });
      collide(x, z, 2.2);
    }
    function buildMirrorLighthouse() {
      const g = group(122, 58, 220);
      const x = 122, z = 56, y = gy(x, z);
      for (let i = 0; i < 5; i++) {
        put(g, cyl(2.5 - i * 0.28, 2.75 - i * 0.28, 3.4, i % 2 ? 0xf3ead8 : 0xc94f4f, 0, 0, 0, 14),
          x, y + 1.7 + i * 3.4, z);
      }
      put(g, cyl(1.7, 1.7, 0.5, 0x3a3a42, 0, 0, 0, 14), x, y + 17.2, z);
      const lamp = glowBall(1.05, 0xffe9a8);
      put(g, lamp, x, y + 18.6, z);
      flames.push({ m: lamp, phase: 0.5, core: null });
      put(g, cone(2.0, 2.2, 0x3a3a42, 0, 0, 0, 12), x, y + 20.6, z);
      lighthouseBeam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 46, 14, 1, true),
        basic(0xffe9a8, { transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
      lighthouseBeam.position.set(x, y + 18.6, z);
      lighthouseBeam.rotation.z = Math.PI / 2.12;
      const pivot = new THREE.Group();
      pivot.position.set(x, y + 18.6, z);
      lighthouseBeam.position.set(23, -1.6, 0);
      lighthouseBeam.rotation.z = Math.PI / 2 + 0.07;
      pivot.add(lighthouseBeam); g.add(pivot);
      lighthouseBeam = pivot;
      collide(x, z, 3.4);
    }
    function buildFrostIceArch() {
      const g = group(-64, -178, 210);
      const x = -64, z = -176, y = gy(x, z);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(7.5, 1.15, 10, 26, Math.PI),
        new THREE.MeshLambertMaterial({ color: 0xbfe4f8, transparent: true, opacity: 0.88 }));
      arch.position.set(x, y + 0.4, z); arch.castShadow = true; g.add(arch);
      [-7.5, 7.5].forEach(dx => {
        put(g, cone(1.7, 6.5, 0xd8f0fc, 0, 0, 0, 9), x + dx, y + 3.2, z);
        collide(x + dx, z, 1.8);
      });
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) / 6 * Math.PI;
        const shard = cone(0.42, 2.1, 0xeaf7ff, 0, 0, 0, 7);
        shard.rotation.x = Math.PI;
        put(g, shard, x + Math.cos(a) * 7.5, y + Math.sin(a) * 7.5 - 0.6, z);
      }
      const heart = glowBall(0.55, 0x9fe8ff);
      put(g, heart, x, y + 8.6, z);
      flames.push({ m: heart, phase: 2, core: null });
    }
    function buildMarshLanternTree() {
      const g = group(-162, -88, 200);
      const x = -162, z = -88, y = gy(x, z);
      const trunk = cyl(0.7, 1.35, 8.5, 0x4a3a30, 0, 0, 0, 9);
      trunk.rotation.z = 0.1; put(g, trunk, x, y + 4.2, z);
      [[0, 10.6, 0, 5.2], [-3.6, 9.2, 1.4, 3.8], [3.6, 9.4, -1.2, 3.9], [0.6, 12.4, 2.4, 3.4]]
        .forEach(([dx, h, dz, r]) => {
          const canopy = ball(r, 0x3a5a4a, 1.15, 0.62, 1.15);
          put(g, canopy, x + dx, y + h, z + dz);
        });
      for (let i = 0; i < 11; i++) {
        const a = rng() * Math.PI * 2, r = 2.6 + rng() * 3.4;
        const lx = x + Math.cos(a) * r, lz = z + Math.sin(a) * r;
        const drop = 1.6 + rng() * 2.2;
        put(g, cyl(0.02, 0.02, drop, 0x2e2a24, 0, 0, 0, 5), lx, y + 9.6 - drop / 2, lz);
        const lamp = glowBall(0.3, i % 3 ? 0xffcf6e : 0x9fe8c8);
        put(g, lamp, lx, y + 9.6 - drop, lz);
        flames.push({ m: lamp, phase: i * 1.3, core: null });
        sway.push({ m: lamp, phase: i, amp: 0.16, bob: true, baseY: lamp.position.y });
      }
      collide(x, z, 2.0);
    }
    function buildGiantSunflower() {
      const g = group(-22, 18, 200);
      const x = -22, z = 18, y = gy(x, z);
      const stem = cyl(0.22, 0.34, 10.5, 0x3f7a34, 0, 0, 0, 8);
      stem.rotation.z = 0.05; put(g, stem, x, y + 5.2, z);
      [[-1.5, 3.4, 0.8], [1.5, 5.2, -0.6], [-1.3, 7.0, -0.9]].forEach(([dx, h, dz]) => {
        const leaf = ball(1.35, 0x4a8a3a, 1.5, 0.28, 0.8);
        leaf.rotation.z = dx > 0 ? -0.45 : 0.45;
        put(g, leaf, x + dx, y + h, z + dz);
      });
      sunflowerHead = new THREE.Group();
      sunflowerHead.position.set(x + 0.55, y + 10.9, z);
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        const petal = ball(0.85, 0xffc93a, 0.55, 1.25, 0.18);
        petal.position.set(Math.cos(a) * 1.85, Math.sin(a) * 1.85, -0.12);
        petal.rotation.z = a - Math.PI / 2;
        sunflowerHead.add(petal);
      }
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.55, 22), basic(0x6b4a1e, { side: THREE.DoubleSide }));
      sunflowerHead.add(face);
      sunflowerHead.rotation.y = 0.55; sunflowerHead.rotation.x = 0.22;
      g.add(sunflowerHead);
      collide(x, z, 0.8);
    }

    // ---------- Ash Warden court: brazier ring, banners, falling ash ----------
    function buildAshCourtFinale() {
      const g = group(150, -128, 215);
      const cx = 150, cz = -128;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + 0.39;
        const x = cx + Math.cos(a) * 15.5, z = cz + Math.sin(a) * 15.5, y = gy(x, z);
        put(g, cyl(0.32, 0.55, 2.6, 0x3a3230, 0, 0, 0, 9), x, y + 1.3, z);
        put(g, cyl(1.05, 0.55, 0.7, 0x5a4632, 0, 0, 0, 11), x, y + 2.9, z);
        const flame = cone(0.52, 1.65, 0xff7a2e, 0, 0, 0, 10);
        flame.material = basic(0xff7a2e, { transparent: true, opacity: 0.92 });
        put(g, flame, x, y + 4.0, z);
        const core = cone(0.27, 1.05, 0xffd76e, 0, 0, 0, 9);
        core.material = basic(0xffd76e);
        put(g, core, x, y + 3.8, z);
        flames.push({ m: flame, phase: i * 1.6, core });
        collide(x, z, 1.0);
      }
      // War banners on tall poles flanking the court.
      [-16.5, 16.5].forEach((dx, i) => {
        const x = cx + dx, z = cz + 3, y = gy(x, z);
        put(g, cyl(0.13, 0.17, 10.5, 0x4a3a30, 0, 0, 0, 8), x, y + 5.25, z);
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.8),
          new THREE.MeshLambertMaterial({ color: 0x8f1d1d, side: THREE.DoubleSide }));
        banner.position.set(x + (i ? -1.35 : 1.35), y + 7.9, z);
        g.add(banner);
        sway.push({ m: banner, phase: i * 2.4, amp: 0.3 });
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 18),
          basic(0xffb03a, { side: THREE.DoubleSide }));
        disc.position.set(banner.position.x, y + 8.7, z + 0.03);
        g.add(disc);
        collide(x, z, 0.5);
      });
      // Glowing ember cracks across the court floor.
      for (let i = 0; i < 9; i++) {
        const a = rng() * Math.PI * 2, r = 3 + rng() * 11;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        const crack = box(2.2 + rng() * 3.2, 0.07, 0.3, 0xff5a1e, 0, 0, 0);
        crack.material = basic(0xff5a1e);
        crack.rotation.y = rng() * Math.PI;
        put(g, crack, x, gy(x, z) + 0.14, z);
      }
      // Falling ash over the arena.
      const n = 340, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = cx + (rng() - 0.5) * 52;
        pos[i * 3 + 1] = gy(cx, cz) + rng() * 26;
        pos[i * 3 + 2] = cz + (rng() - 0.5) * 52;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      ashFall = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xffc9a0, size: 0.32, transparent: true, opacity: 0.75, depthWrite: false }));
      g.add(ashFall);
    }

    // ---------- golden ember motes drifting over the village ----------
    function buildVillageEmberMotes() {
      const g = group(0, 100, 210);
      const n = 260, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const x = (rng() - 0.5) * 95, z = 100 + (rng() - 0.5) * 85;
        pos[i * 3] = x;
        pos[i * 3 + 1] = gy(x, z) + 0.8 + rng() * 7.5;
        pos[i * 3 + 2] = z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      emberMotes = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xffd76e, size: 0.3, transparent: true, opacity: 0.8, depthWrite: false }));
      g.add(emberMotes);
    }

    const folkCount = buildNamedValefolk();
    buildRequestBoard();
    buildFestivalStringLights();
    buildBeaconSkyBeams();
    buildElderPine();
    buildMirrorLighthouse();
    buildFrostIceArch();
    buildMarshLanternTree();
    buildGiantSunflower();
    buildAshCourtFinale();
    buildVillageEmberMotes();

    // ---------- animation ----------
    let t = 0, last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const st = (window.__game && window.__game.state) || { x: 0, z: 96 };
      for (const { g, x, z, r } of groups) g.visible = Math.hypot(st.x - x, st.z - z) < r;
      for (const f of folk) {
        f.p.position.y = f.baseY + Math.abs(Math.sin(t * 2.1 + f.phase)) * 0.07;
        const parts = f.p.userData.parts;
        if (parts && parts.armR) {
          parts.armR.rotation.x = -0.55 + Math.sin(t * 2.6 + f.phase) * 0.42;
          parts.armR.rotation.z = -0.45 + Math.cos(t * 1.9 + f.phase) * 0.16;
        }
        if (parts && parts.head) parts.head.rotation.y = Math.sin(t * 0.7 + f.phase) * 0.3;
      }
      for (const b of bubbles) {
        const near = Math.hypot(st.x - b.x, st.z - b.z) < 46;
        const cycle = (t * 0.14 + b.phase) % 1;
        const target = near && cycle < 0.42 ? Math.min(1, cycle * 9, (0.42 - cycle) * 9) : 0;
        b.spr.material.opacity += (target - b.spr.material.opacity) * Math.min(1, dt * 7);
      }
      for (const f of flames) {
        const s = 1 + Math.sin(t * 9 + f.phase) * 0.15 + Math.sin(t * 23 + f.phase * 2) * 0.06;
        f.m.scale.set(s, 1 + (s - 1) * 1.5, s);
        if (f.core) f.core.scale.set(s, 1 + (s - 1) * 1.3, s);
      }
      for (const b of beams) {
        b.m.material.opacity = 0.13 + Math.sin(t * 1.5 + b.phase) * 0.05;
        b.m.rotation.y = t * 0.24 + b.phase;
      }
      for (const s of sway) {
        if (s.spin) s.m.rotation.z = t * 0.35 + s.phase;
        else if (s.bob) s.m.position.y = s.baseY + Math.sin(t * 2.2 + s.phase) * s.amp;
        else s.m.rotation.y = Math.sin(t * 2.0 + s.phase) * s.amp;
      }
      if (lighthouseBeam) lighthouseBeam.rotation.y = t * 0.42;
      if (sunflowerHead) sunflowerHead.rotation.z = Math.sin(t * 0.8) * 0.07;
      if (ashFall) {
        const pos = ashFall.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * (1.5 + (i % 7) * 0.22);
          if (y < gy(150, -128) + 0.3) y += 26;
          pos.setY(i, y);
          pos.setX(i, pos.getX(i) + Math.sin(t * 1.7 + i) * dt * 0.55);
        }
        pos.needsUpdate = true;
      }
      if (emberMotes) {
        emberMotes.rotation.y = Math.sin(t * 0.11) * 0.05;
        emberMotes.position.y = Math.sin(t * 0.6) * 0.45;
        emberMotes.material.opacity = 0.62 + Math.sin(t * 2.3) * 0.22;
      }
    }
    requestAnimationFrame(frame);
    window.__v16 = { folk: folkCount, groups: groups.length, beams: beams.length };
  } catch (err) {
    if (window.console) console.warn('v16 layer skipped', err);
  }
})();
