// Embermere Vale v1.5 — "the living vale" layer (Muse).
// Screenshot-first density with real gameplay presence: a maypole dance and
// market crowd in the village, a dog that trots the green, laundry, carts and
// sunflowers by the gate road; boats and lily pads on Mirror Lake; a glowing
// mushroom fairy ring in Pinewhisper; a snowman and prayer flags at the
// Frostcrown camp; cacti, a ribcage and lit braziers in the Ashen Dunes;
// stilt lanterns and a plank walk in Lantern Marsh; wheat, a scarecrow and
// beehives in Sunmeadow. Every group is distance-culled, everything animated
// here also moves for a real player walking past. SFX only, no music.
(function () {
  'use strict';
  try {
    if (typeof THREE === 'undefined' || typeof scene === 'undefined' ||
        typeof heightAt !== 'function' || typeof makePerson !== 'function') return;
    let seed = 20261226;
    const rng = () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gy = (x, z) => heightAt(x, z);
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
    const groups = [];   // {g, x, z, r} distance-culled
    const dancers = [], wavers = [], boats = [], flames = [], cloths = [], clouds = [];
    let ribbons = null, dog = null, dogLegs = [], catTail = null, sparkles = null;

    function group(x, z, r) {
      const g = new THREE.Group(); scene.add(g);
      groups.push({ g, x, z, r: r || 175 });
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
    function person(parent, x, z, color, cloak, hat, ry, scale) {
      const p = makePerson({ color, cloak, hat: hat || 'hair', skin: 0xe8b48c });
      p.position.set(x, gy(x, z), z); p.rotation.y = ry || 0;
      if (scale) p.scale.setScalar(scale);
      parent.add(p); return p;
    }

    // ---------- village: maypole dance on the green ----------
    const village = group(0, 104, 190);
    {
      const mx = -15, mz = 98, my = gy(mx, mz);
      put(village, cyl(0.16, 0.22, 8.6, 0x8a6844, 0, 0, 0, 8), mx, my + 4.3, mz);
      put(village, ball(0.42, 0xd8a03a), mx, my + 8.9, mz);
      const wreath = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.17, 8, 20), mat(0x3f7a34));
      wreath.rotation.x = Math.PI / 2; put(village, wreath, mx, my + 7.6, mz);
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        put(village, ball(0.2, [0xe86a8a, 0xffd76e, 0xffffff, 0xb48ae8][i % 4]),
          mx + Math.cos(a) * 1.15, my + 7.6, mz + Math.sin(a) * 1.15);
      }
      ribbons = new THREE.Group(); ribbons.position.set(mx, my + 7.5, mz); village.add(ribbons);
      const ribbonCols = [0xe2483d, 0xffd76e, 0x4a90d8, 0xe86a8a, 0x7ac74f, 0xb48ae8, 0xff8a4a, 0x5ac8c0];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        const len = 6.4;
        const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.34, len),
          new THREE.MeshLambertMaterial({ color: ribbonCols[i], side: THREE.DoubleSide }));
        rib.position.set(Math.cos(a) * 1.9, -len / 2 + 0.4, Math.sin(a) * 1.9);
        rib.rotation.z = Math.cos(a) * 0.52; rib.rotation.x = -Math.sin(a) * 0.52;
        ribbons.add(rib);
      }
      const dancerCols = [0xc94f6d, 0x4a7ab8, 0xe0a83a, 0x5a9e4f, 0x8a5ac8, 0xd8734a, 0x3a9e9e, 0xb84a7a];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        const d = person(village, mx + Math.cos(a) * 3.9, mz + Math.sin(a) * 3.9,
          dancerCols[i], dancerCols[(i + 3) % 8], i % 2 ? 'hair' : 'cap', -a + Math.PI / 2, i % 3 === 2 ? 0.72 : 0.94);
        dancers.push({ p: d, a, x: mx, z: mz, baseY: d.position.y });
      }
      // Musician + drummer at the edge of the dance (visual only, no music).
      const mus = person(village, mx + 5.6, mz + 2.4, 0x7a4a8a, 0xd8a03a, 'cap', -2.2, 0.98);
      const lute = ball(0.42, 0xb8793a, 1, 1.25, 0.45);
      lute.position.set(0.15, 1.35, 0.42); lute.rotation.z = 0.5; mus.add(lute);
      mus.add(box(0.12, 0.95, 0.12, 0x6b4a2e, 0.62, 1.95, 0.42));
      wavers.push({ p: mus, phase: 0, arm: 'armR', amp: 0.55 });
      const drum = person(village, mx + 5.9, mz - 1.6, 0x4a6b8a, 0xe2483d, 'hair', -1.8, 0.9);
      const drumBody = cyl(0.46, 0.46, 0.5, 0xa8432f, 0, 1.15, 0.45, 12); drum.add(drumBody);
      wavers.push({ p: drum, phase: 2.1, arm: 'armL', amp: 0.7 });
      wavers.push({ p: drum, phase: 3.4, arm: 'armR', amp: 0.7 });
      if (typeof colliders !== 'undefined') colliders.push({ x: mx, z: mz, r: 0.7 });
    }

    // ---------- village: market crowd by the gate road ----------
    {
      const crowd = [
        [7.5, 112, 0xb85c3a, 0x4a7ab8, 'cap', -1.4], [8.6, 116, 0x5a8a4f, 0xe0a83a, 'hair', -1.7],
        [-7.8, 114, 0x8a5ac8, 0xffd76e, 'hair', 1.5], [-8.8, 119, 0x3a7a8a, 0xe86a8a, 'cap', 1.2],
        [7.2, 122, 0xd8734a, 0x5a9e4f, 'hair', -1.2], [-7.4, 108, 0x4a6b9e, 0xc94f6d, 'cap', 1.7],
        [10.5, 104, 0xe0a83a, 0x8a5ac8, 'hair', -2.4], [-11, 104, 0x9e4f4f, 0x3a9e9e, 'hair', 2.3],
      ];
      crowd.forEach(([x, z, c, cl, hat, ry], i) => {
        const p = person(village, x, z, c, cl, hat, ry, i === 4 ? 0.68 : 0.92 + (i % 3) * 0.05);
        if (i % 2 === 0) wavers.push({ p, phase: i * 1.3, arm: i % 4 ? 'armL' : 'armR', amp: 0.4 });
        // Baskets and bundles at their feet.
        put(village, cyl(0.34, 0.26, 0.42, 0xb8793a, 0, 0, 0, 9), x + 0.75, gy(x, z) + 0.21, z + 0.3);
        put(village, ball(0.3, [0xe2483d, 0xffd76e, 0xe86a8a][i % 3], 1, 0.7, 1), x + 0.75, gy(x, z) + 0.48, z + 0.3);
      });
      // Sunflower row framing the gate road (foreground in the cover frame).
      for (let i = 0; i < 9; i++) {
        const x = 6.4 + rng() * 2.6, z = 124 - i * 2.6 + rng() * 1.4, y = gy(x, z), h = 2.1 + rng() * 0.9;
        put(village, cyl(0.05, 0.07, h, 0x3f7a34, 0, 0, 0, 6), x, y + h / 2, z);
        const head = new THREE.Group(); head.position.set(x, y + h, z); head.rotation.y = rng() * 0.8 - 0.4;
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14), basic(0xffc93a, { side: THREE.DoubleSide }));
        const centre = new THREE.Mesh(new THREE.CircleGeometry(0.19, 12), basic(0x6b4a1e, { side: THREE.DoubleSide }));
        centre.position.z = 0.02; head.add(face); head.add(centre); village.add(head);
        put(village, ball(0.3, 0x4a8a3a, 1.3, 0.35, 0.6), x + 0.25, y + h * 0.55, z);
      }
      // Laundry line between two poles, cloth waving.
      const lx = -19, lz = 112, ly = gy(lx, lz);
      put(village, cyl(0.07, 0.09, 3.4, 0x8a6844, 0, 0, 0, 7), lx, ly + 1.7, lz);
      put(village, cyl(0.07, 0.09, 3.4, 0x8a6844, 0, 0, 0, 7), lx + 7, gy(lx + 7, lz) + 1.7, lz);
      const line = cyl(0.02, 0.02, 7, 0xf2e8d2, 0, 0, 0, 4);
      line.rotation.z = Math.PI / 2; put(village, line, lx + 3.5, ly + 3.25, lz);
      [0xffffff, 0xe86a8a, 0x7ab8e8, 0xffd76e, 0xb48ae8].forEach((c, i) => {
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.25),
          new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
        cloth.position.set(lx + 0.9 + i * 1.35, ly + 2.6, lz);
        village.add(cloth); cloths.push({ m: cloth, phase: i * 1.1 });
      });
      // Two laden carts parked off the road.
      [[9.5, 128, 0.5], [-10.5, 126, -0.4]].forEach(([x, z, ry]) => {
        const cart = new THREE.Group(); cart.position.set(x, gy(x, z), z); cart.rotation.y = ry;
        cart.add(box(2.4, 0.28, 1.5, 0x8a6844, 0, 0.95, 0));
        cart.add(box(2.4, 0.55, 0.14, 0x75552f, 0, 1.3, 0.72));
        cart.add(box(2.4, 0.55, 0.14, 0x75552f, 0, 1.3, -0.72));
        [-0.85, 0.85].forEach(wx => {
          const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.09, 7, 16), mat(0x5a4028));
          wheel.position.set(wx, 0.55, 0.82); cart.add(wheel);
          const wheel2 = wheel.clone(); wheel2.position.z = -0.82; cart.add(wheel2);
        });
        cart.add(cyl(0.42, 0.42, 0.85, 0xa8763e, -0.6, 1.5, 0, 10));
        cart.add(ball(0.44, 0xe07a2e, 1, 0.85, 1)).children;
        cart.children[cart.children.length - 1].position.set(0.55, 1.45, 0.2);
        const sack = ball(0.48, 0xcbb489, 1, 0.9, 1); sack.position.set(0.1, 1.42, -0.35); cart.add(sack);
        const shaft = box(0.12, 0.12, 2.0, 0x8a6844, -0.5, 0.75, 1.6); shaft.rotation.x = 0.25; cart.add(shaft);
        const shaft2 = box(0.12, 0.12, 2.0, 0x8a6844, 0.5, 0.75, 1.6); shaft2.rotation.x = 0.25; cart.add(shaft2);
        village.add(cart);
        if (typeof colliders !== 'undefined') colliders.push({ x, z, r: 1.7 });
      });
      // Pumpkin patch + cat on a fence post.
      for (let i = 0; i < 8; i++) {
        const x = -13 + rng() * 6, z = 122 + rng() * 5;
        put(village, ball(0.42 + rng() * 0.25, 0xe07a2e, 1, 0.8, 1), x, gy(x, z) + 0.34, z);
        put(village, cyl(0.06, 0.08, 0.3, 0x3f7a34, 0, 0, 0, 6), x, gy(x, z) + 0.78, z);
      }
      const cat = new THREE.Group();
      cat.add(ball(0.3, 0xe8e2d4, 1, 0.9, 1.25));
      const catHead = ball(0.22, 0xe8e2d4); catHead.position.set(0, 0.32, 0.3); cat.add(catHead);
      [-0.11, 0.11].forEach(ex => cat.add(cone(0.08, 0.2, 0xe8e2d4, ex, 0.55, 0.28, 5)));
      catTail = cyl(0.05, 0.07, 0.75, 0xd8cfbc, 0, 0.25, -0.42, 6);
      catTail.rotation.x = -0.7; cat.add(catTail);
      cat.position.set(6.2, gy(6.2, 118) + 1.25, 118); cat.rotation.y = 2.6;
      village.add(cat);
      put(village, cyl(0.11, 0.13, 1.25, 0x8a6844, 0, 0, 0, 7), 6.2, gy(6.2, 118) + 0.62, 118);
    }

    // ---------- dog trotting the green ----------
    {
      dog = new THREE.Group();
      const body = ball(0.42, 0xc9a06a, 0.85, 0.8, 1.5); body.position.y = 0.62; dog.add(body);
      const head = ball(0.3, 0xd8b47e); head.position.set(0, 0.92, 0.68); dog.add(head);
      const snout = ball(0.17, 0xe8d0a8, 0.9, 0.75, 1.2); snout.position.set(0, 0.84, 0.98); dog.add(snout);
      [-0.16, 0.16].forEach(ex => {
        const ear = ball(0.15, 0x8a6844, 0.6, 1.15, 0.8); ear.position.set(ex, 1.08, 0.58); dog.add(ear);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), basic(0x22201e));
        eye.position.set(ex * 0.75, 0.98, 0.92); dog.add(eye);
      });
      const tail = cyl(0.05, 0.08, 0.62, 0xc9a06a, 0, 0.92, -0.68, 6); tail.rotation.x = -0.85; dog.add(tail);
      dog.userData.tail = tail;
      [[-0.2, 0.38], [0.2, 0.38], [-0.2, -0.42], [0.2, -0.42]].forEach(([lx, lz]) => {
        const pivot = new THREE.Group(); pivot.position.set(lx, 0.48, lz);
        const leg = cyl(0.07, 0.055, 0.5, 0xb8905a, 0, -0.24, 0, 6); pivot.add(leg);
        dog.add(pivot); dogLegs.push(pivot);
      });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.055, 6, 14), mat(0xc0392b));
      collar.position.set(0, 0.86, 0.52); collar.rotation.x = 1.1; dog.add(collar);
      village.add(dog);
    }

    // ---------- Mirror Lake: boats, lilies, reeds ----------
    const lake = group(140, 56, 185);
    {
      [[126, 54, 0.7, 0xc94f4f], [142, 74, -0.5, 0x4a7ab8], [116, 72, 1.9, 0xe0a83a]].forEach(([x, z, ry, trim]) => {
        const boat = new THREE.Group(); boat.position.set(x, WATER_Y + 0.28, z); boat.rotation.y = ry;
        const hull = box(1.7, 0.75, 4.4, 0x8a6844, 0, 0, 0); boat.add(hull);
        const bow = cone(0.85, 1.7, 0x8a6844, 0, 0, 2.9, 4);
        bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.y = 1; boat.add(bow);
        boat.add(box(1.85, 0.22, 4.5, trim, 0, 0.42, 0));
        boat.add(cyl(0.07, 0.09, 4.6, 0x6b4a2e, 0, 2.4, 0.3, 7));
        const sailGeo = new THREE.BufferGeometry();
        sailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
          0, 4.5, 0.3, 0, 0.9, 0.3, 0, 0.9, -2.1]), 3));
        sailGeo.computeVertexNormals();
        const sail = new THREE.Mesh(sailGeo, new THREE.MeshLambertMaterial({ color: 0xf6efdc, side: THREE.DoubleSide }));
        boat.add(sail);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.4),
          new THREE.MeshLambertMaterial({ color: trim, side: THREE.DoubleSide }));
        flag.position.set(0, 4.75, -0.1); boat.add(flag);
        boat.add(cyl(0.34, 0.34, 0.7, 0xa8763e, 0.35, 0.75, -1.4, 9));
        lake.add(boat); boats.push({ g: boat, phase: rng() * 6, y: WATER_Y + 0.28, flag });
      });
      for (let i = 0; i < 26; i++) {
        const x = 112 + rng() * 62, z = 26 + rng() * 52;
        if (gy(x, z) > WATER_Y + 0.25) continue;
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.55 + rng() * 0.7, 10), mat(0x3f8a4a));
        pad.rotation.x = -Math.PI / 2; put(lake, pad, x, WATER_Y + 0.06, z);
        if (i % 4 === 0) put(lake, ball(0.2, 0xe86a9e, 1, 0.75, 1), x, WATER_Y + 0.22, z);
      }
      for (let i = 0; i < 40; i++) {
        const x = 104 + rng() * 22, z = 34 + rng() * 58, y = gy(x, z);
        if (y > WATER_Y + 1.6) continue;
        put(lake, cone(0.09, 1.9 + rng(), 0x4a7a3a, 0, 0, 0, 5), x, Math.max(y, WATER_Y) + 0.9, z);
        if (i % 5 === 0) put(lake, cyl(0.09, 0.09, 0.55, 0x7a4a2e, 0, 0, 0, 6), x, Math.max(y, WATER_Y) + 2.0, z);
      }
    }

    // ---------- Pinewhisper: glowing mushroom fairy ring ----------
    const forest = group(-140, 26, 185);
    {
      const fx = -146, fz = 14, fy = gy(fx, fz);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, x = fx + Math.cos(a) * 4.6, z = fz + Math.sin(a) * 4.6, y = gy(x, z);
        put(forest, cyl(0.16, 0.22, 0.75, 0xf2e8d2, 0, 0, 0, 8), x, y + 0.37, z);
        const cap = ball(0.44, i % 2 ? 0xc94f6d : 0x7a5ac8, 1, 0.55, 1);
        cap.material = new THREE.MeshLambertMaterial({ color: i % 2 ? 0xc94f6d : 0x7a5ac8, emissive: i % 2 ? 0x5a1226 : 0x2a1a5a });
        put(forest, cap, x, y + 0.82, z);
        put(forest, ball(0.1, 0xffffff), x + 0.22, y + 1.02, z + 0.12);
      }
      const log = cyl(0.55, 0.62, 6.5, 0x6b4a2e, 0, 0, 0, 9);
      log.rotation.z = Math.PI / 2; log.rotation.y = 0.6;
      put(forest, log, fx - 8, gy(fx - 8, fz + 6) + 0.55, fz + 6);
      for (let i = 0; i < 7; i++) {
        const x = fx - 10 + rng() * 20, z = fz - 8 + rng() * 16, y = gy(x, z);
        put(forest, ball(0.5 + rng() * 0.5, 0x8a9098, 1, 0.75, 1), x, y + 0.3, z);
        put(forest, ball(0.42, 0x4a7a3a, 1, 0.4, 1), x, y + 0.62, z);
      }
      // Firefly sparkles above the ring.
      const n = 70, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = fx + (rng() - 0.5) * 18;
        pos[i * 3 + 1] = fy + 1 + rng() * 3.4;
        pos[i * 3 + 2] = fz + (rng() - 0.5) * 18;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      sparkles = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xffe98a, size: 0.32, transparent: true, opacity: 0.9, depthWrite: false }));
      forest.add(sparkles);
    }

    // ---------- Frostcrown camp: snowman + prayer flags ----------
    const snow = group(-46, -140, 190);
    {
      const sx = -36, sz = -126, sy = gy(sx, sz);
      put(snow, ball(0.95, 0xffffff, 1, 0.9, 1), sx, sy + 0.8, sz);
      put(snow, ball(0.68, 0xffffff), sx, sy + 2.0, sz);
      put(snow, ball(0.46, 0xffffff), sx, sy + 2.95, sz);
      const carrot = cone(0.11, 0.55, 0xe07a2e, sx, sy + 2.92, sz + 0.55, 7);
      carrot.rotation.x = Math.PI / 2; snow.add(carrot);
      [-0.15, 0.15].forEach(ex => put(snow, ball(0.055, 0x22201e), sx + ex, sy + 3.08, sz + 0.42));
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 7, 16), mat(0xc0392b));
      scarf.rotation.x = Math.PI / 2; put(snow, scarf, sx, sy + 2.55, sz);
      [-1, 1].forEach(s => {
        const arm = cyl(0.045, 0.06, 1.5, 0x6b4a2e, 0, 0, 0, 6);
        arm.rotation.z = s * 1.05; put(snow, arm, sx + s * 0.95, sy + 2.25, sz);
      });
      put(snow, cyl(0.34, 0.36, 0.5, 0x3a3f4a, 0, 0, 0, 12), sx, sy + 3.55, sz);
      put(snow, cyl(0.55, 0.55, 0.08, 0x3a3f4a, 0, 0, 0, 14), sx, sy + 3.32, sz);
      // Prayer-flag strings between poles.
      const flagCols = [0x4a7ab8, 0xffffff, 0xc0392b, 0x5a9e4f, 0xffd76e];
      [[-48, -136, -34, -140], [-34, -140, -28, -128]].forEach(([x1, z1, x2, z2]) => {
        const y1 = gy(x1, z1), y2 = gy(x2, z2);
        put(snow, cyl(0.06, 0.08, 4.4, 0x6b4a2e, 0, 0, 0, 6), x1, y1 + 2.2, z1);
        put(snow, cyl(0.06, 0.08, 4.4, 0x6b4a2e, 0, 0, 0, 6), x2, y2 + 2.2, z2);
        for (let i = 1; i < 10; i++) {
          const t = i / 10, sag = Math.sin(t * Math.PI) * 0.85;
          const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.55),
            new THREE.MeshLambertMaterial({ color: flagCols[i % 5], side: THREE.DoubleSide }));
          flag.position.set(x1 + (x2 - x1) * t, y1 + 4.25 + (y2 - y1) * t - sag, z1 + (z2 - z1) * t);
          flag.rotation.y = Math.atan2(x2 - x1, z2 - z1) + Math.PI / 2;
          snow.add(flag); cloths.push({ m: flag, phase: i * 0.8 });
        }
      });
      for (let i = 0; i < 14; i++) {
        const x = -70 + rng() * 55, z = -150 + rng() * 42, y = gy(x, z);
        put(snow, cone(0.32, 1.1 + rng() * 1.3, 0xdcecf6, 0, 0, 0, 6), x, y + 0.55, z);
      }
    }

    // ---------- Ashen Dunes: cacti, ribcage, braziers ----------
    const desert = group(150, -128, 195);
    {
      for (let i = 0; i < 11; i++) {
        const x = 104 + rng() * 96, z = -96 - rng() * 78, y = gy(x, z), h = 2 + rng() * 1.8;
        if (Math.hypot(x - 150, z + 128) < 24) continue;
        const cactus = new THREE.Group(); cactus.position.set(x, y, z);
        cactus.add(cyl(0.34, 0.4, h, 0x3f7a4a, 0, h / 2, 0, 9));
        cactus.add(ball(0.34, 0x3f7a4a, 1, 0.7, 1)).children;
        cactus.children[cactus.children.length - 1].position.y = h;
        [-1, 1].forEach(s => {
          if (rng() < 0.3) return;
          const armH = cyl(0.17, 0.17, 0.85, 0x3f7a4a, s * 0.62, h * 0.55, 0, 7);
          armH.rotation.z = Math.PI / 2; cactus.add(armH);
          cactus.add(cyl(0.17, 0.19, 1.0, 0x3f7a4a, s * 1.0, h * 0.55 + 0.45, 0, 7));
        });
        put(cactus, ball(0.17, 0xe86a9e), 0, h + 0.28, 0);
        desert.add(cactus);
      }
      // Half-buried ribcage of some old dune beast.
      const rx = 128, rz = -108, ry = gy(rx, rz);
      for (let i = 0; i < 6; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(2.5 - Math.abs(i - 2.5) * 0.32, 0.14, 7, 18, Math.PI), mat(0xe8dfc8));
        rib.position.set(rx + (i - 2.5) * 1.25, ry + 0.15, rz);
        rib.rotation.y = Math.PI / 2; rib.castShadow = true;
        desert.add(rib);
      }
      put(desert, ball(0.85, 0xe8dfc8, 1, 0.85, 1.35), rx + 5.4, ry + 0.55, rz);
      [-0.32, 0.32].forEach(ex => put(desert, ball(0.17, 0x3a3428), rx + 5.4 + ex, ry + 0.75, rz + 0.95));
      // Lit braziers flanking the ruined court approach (boss-frame density).
      [[142, -116], [158, -116], [140, -128], [160, -128], [146, -106], [154, -106]].forEach(([x, z]) => {
        const y = gy(x, z);
        put(desert, cyl(0.16, 0.3, 1.7, 0x5a4a3a, 0, 0, 0, 8), x, y + 0.85, z);
        put(desert, cyl(0.62, 0.34, 0.45, 0x3a342c, 0, 0, 0, 10), x, y + 1.85, z);
        const flame = cone(0.34, 1.05, 0xe85d12, 0, 0, 0, 8);
        flame.material = basic(0xe85d12, { transparent: true, opacity: 0.95 });
        put(desert, flame, x, y + 2.65, z);
        const core = cone(0.17, 0.66, 0xffb03a, 0, 0, 0, 8);
        core.material = basic(0xffb03a);
        put(desert, core, x, y + 2.55, z);
        flames.push({ m: flame, core, phase: rng() * 6, y: y + 2.65 });
        if (typeof colliders !== 'undefined') colliders.push({ x, z, r: 0.65 });
      });
      // Broken columns with capitals.
      [[136, -138, 3.2], [164, -140, 4.6], [132, -120, 2.1]].forEach(([x, z, h]) => {
        const y = gy(x, z);
        put(desert, cyl(0.62, 0.7, h, 0xd8cdb2, 0, 0, 0, 11), x, y + h / 2, z);
        put(desert, box(1.65, 0.42, 1.65, 0xcbbd9c, 0, 0, 0), x, y + h + 0.21, z);
        put(desert, box(1.7, 0.4, 1.7, 0xcbbd9c, 0, 0, 0), x, y + 0.2, z);
        if (typeof colliders !== 'undefined') colliders.push({ x, z, r: 0.95 });
      });
    }

    // ---------- Lantern Marsh: stilt lanterns + plank walk ----------
    const marsh = group(-162, -92, 185);
    {
      for (let i = 0; i < 9; i++) {
        const t = i / 8, x = -146 + (-176 + 146) * t + Math.sin(t * 5) * 3, z = -72 + (-104 + 72) * t;
        const y = gy(x, z);
        put(marsh, cyl(0.09, 0.11, 3.1, 0x5a4630, 0, 0, 0, 7), x, y + 1.55, z);
        const lamp = ball(0.34, 0xffc93a, 1, 1.15, 1);
        lamp.material = new THREE.MeshLambertMaterial({ color: 0xffc93a, emissive: 0xa86a08 });
        put(marsh, lamp, x, y + 3.35, z);
        put(marsh, cone(0.52, 0.42, 0x8a4a3a, 0, 0, 0, 8), x, y + 3.85, z);
        flames.push({ m: lamp, core: null, phase: i * 0.9, y: y + 3.35, lamp: true });
      }
      for (let i = 0; i < 16; i++) {
        const t = i / 15, x = -148 + (-172 + 148) * t, z = -76 + (-100 + 76) * t;
        const plank = box(2.5, 0.16, 1.05, i % 2 ? 0x8a6844 : 0x75552f, 0, 0, 0);
        plank.rotation.y = Math.atan2(-24, -24) + (rng() - 0.5) * 0.14;
        put(marsh, plank, x, gy(x, z) + 0.55, z);
      }
      for (let i = 0; i < 30; i++) {
        const x = -196 + rng() * 68, z = -122 + rng() * 58, y = gy(x, z);
        put(marsh, cone(0.1, 1.7 + rng() * 1.2, 0x3a6b4a, 0, 0, 0, 5), x, y + 0.9, z);
        if (i % 4 === 0) put(marsh, ball(0.16, 0xb48ae8), x, y + 1.9, z);
      }
    }

    // ---------- Sunmeadow: wheat, scarecrow, beehives ----------
    const meadow = group(-6, 10, 185);
    {
      const wheatGeo = new THREE.ConeGeometry(0.3, 1.7, 6);
      const wheat = new THREE.InstancedMesh(wheatGeo, mat(0xd8a83a), 260);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
      let placedW = 0;
      for (let i = 0; i < 260; i++) {
        const x = -44 + rng() * 52, z = -6 + rng() * 44;
        if (Math.abs(x + 6) < 5 && z > 20) continue;   // keep the road clear
        e.set((rng() - 0.5) * 0.22, rng() * 3, (rng() - 0.5) * 0.22); q.setFromEuler(e);
        const s = 0.8 + rng() * 0.55;
        m4.compose(v.set(x, gy(x, z) + 0.8 * s, z), q, sc.set(s, s, s));
        wheat.setMatrixAt(placedW++, m4);
      }
      wheat.count = placedW; wheat.instanceMatrix.needsUpdate = true;
      meadow.add(wheat);
      const scx = -24, scz = 18, scy = gy(scx, scz);
      put(meadow, cyl(0.09, 0.11, 3.3, 0x6b4a2e, 0, 0, 0, 7), scx, scy + 1.65, scz);
      const cross = cyl(0.06, 0.06, 2.5, 0x6b4a2e, 0, 0, 0, 6);
      cross.rotation.z = Math.PI / 2 - 0.12; put(meadow, cross, scx, scy + 2.55, scz);
      put(meadow, ball(0.42, 0xe8d8a8), scx, scy + 3.35, scz);
      put(meadow, cyl(0.62, 0.62, 0.1, 0xd8a83a, 0, 0, 0, 14), scx, scy + 3.68, scz);
      put(meadow, cone(0.4, 0.55, 0xd8a83a, 0, 0, 0, 10), scx, scy + 3.95, scz);
      const shirt = box(1.15, 1.35, 0.5, 0x7a9e4f, 0, 0, 0); shirt.rotation.y = 0.4;
      put(meadow, shirt, scx, scy + 2.15, scz);
      put(meadow, ball(0.3, 0xd8c27a, 1, 1.3, 1), scx - 1.25, scy + 2.62, scz);
      put(meadow, ball(0.3, 0xd8c27a, 1, 1.3, 1), scx + 1.25, scy + 2.42, scz);
      const crow = ball(0.24, 0x2e2e36, 0.9, 0.9, 1.35);
      put(meadow, crow, scx + 0.95, scy + 2.95, scz + 0.1);
      put(meadow, cone(0.09, 0.34, 0xe0a83a, 0, 0, 0, 6), scx + 0.95, scy + 2.95, scz + 0.48).rotation.x = Math.PI / 2;
      [[16, 30], [19, 34], [13, 36]].forEach(([x, z]) => {
        const y = gy(x, z);
        put(meadow, cyl(0.55, 0.65, 0.5, 0xd8a83a, 0, 0, 0, 10), x, y + 0.55, z);
        put(meadow, cyl(0.46, 0.55, 0.45, 0xe0b84a, 0, 0, 0, 10), x, y + 1.0, z);
        put(meadow, cone(0.55, 0.5, 0xb8793a, 0, 0, 0, 10), x, y + 1.45, z);
        put(meadow, box(0.5, 0.5, 0.5, 0x8a6844, 0, 0, 0), x, y + 0.25, z);
      });
    }

    // ---------- drifting cloud puffs ----------
    {
      const sky = new THREE.Group(); scene.add(sky);
      groups.push({ g: sky, x: 0, z: 0, r: 10000 });
      for (let i = 0; i < 9; i++) {
        const cloud = new THREE.Group();
        const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
        for (let j = 0; j < 5; j++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(4.5 + rng() * 4, 10, 8), cm);
          puff.position.set(j * 5.2 - 10 + rng() * 3, rng() * 2.2, rng() * 5 - 2.5);
          puff.scale.y = 0.52; cloud.add(puff);
        }
        cloud.position.set(-240 + rng() * 480, 82 + rng() * 26, -240 + rng() * 480);
        sky.add(cloud); clouds.push({ g: cloud, speed: 0.55 + rng() * 0.7 });
      }
    }

    // ---------- animation ----------
    let t = 0, last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const st = (window.__game && window.__game.state) || { x: 0, z: 96 };
      for (const { g, x, z, r } of groups) g.visible = Math.hypot(st.x - x, st.z - z) < r;
      if (ribbons) ribbons.rotation.y = t * 0.55;
      for (const d of dancers) {
        const a = d.a + t * 0.55;
        d.p.position.set(d.x + Math.cos(a) * 3.9, d.baseY + Math.abs(Math.sin(t * 3.4 + d.a * 4)) * 0.22,
          d.z + Math.sin(a) * 3.9);
        d.p.rotation.y = -a + Math.PI / 2 + Math.PI;
        const parts = d.p.userData.parts;
        if (parts) {
          parts.armL.rotation.z = 2.5 + Math.sin(t * 3.4 + d.a * 4) * 0.25;
          parts.armR.rotation.z = -2.5 - Math.cos(t * 3.4 + d.a * 4) * 0.25;
          parts.legL.rotation.x = Math.sin(t * 6.8 + d.a * 4) * 0.45;
          parts.legR.rotation.x = -Math.sin(t * 6.8 + d.a * 4) * 0.45;
        }
      }
      for (const w of wavers) {
        const parts = w.p.userData.parts; if (!parts) continue;
        const arm = parts[w.arm]; if (!arm) continue;
        arm.rotation.x = -0.7 + Math.sin(t * 3.1 + w.phase) * w.amp;
        arm.rotation.z = (w.arm === 'armL' ? 0.5 : -0.5) + Math.cos(t * 2.3 + w.phase) * 0.18;
      }
      if (dog) {
        const a = t * 0.32, cx = -6, cz = 104, r = 11;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.72;
        dog.position.set(x, gy(x, z) + Math.abs(Math.sin(t * 7)) * 0.09, z);
        dog.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a) * 0.72) + Math.PI / 2;
        dogLegs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 9 + (i % 2) * Math.PI + (i > 1 ? Math.PI : 0)) * 0.65; });
        if (dog.userData.tail) dog.userData.tail.rotation.z = Math.sin(t * 11) * 0.45;
      }
      if (catTail) catTail.rotation.z = Math.sin(t * 1.8) * 0.35;
      for (const b of boats) {
        b.g.position.y = b.y + Math.sin(t * 1.15 + b.phase) * 0.14;
        b.g.rotation.z = Math.sin(t * 0.9 + b.phase) * 0.045;
        b.g.rotation.x = Math.cos(t * 0.75 + b.phase) * 0.03;
        if (b.flag) b.flag.rotation.y = Math.sin(t * 4 + b.phase) * 0.4;
      }
      for (const f of flames) {
        const s = 1 + Math.sin(t * 9 + f.phase) * 0.16 + Math.sin(t * 23 + f.phase * 2) * 0.07;
        f.m.scale.set(s, 2 - s > 0 ? 1 + (s - 1) * 1.6 : 1, s);
        if (f.core) f.core.scale.set(s, 1 + (s - 1) * 1.4, s);
        f.m.rotation.y = t * 2.2 + f.phase;
      }
      for (const c of cloths) {
        c.m.rotation.y = Math.sin(t * 2.4 + c.phase) * 0.38;
        c.m.rotation.x = Math.sin(t * 3.1 + c.phase) * 0.14;
      }
      for (const c of clouds) {
        c.g.position.x += c.speed * dt;
        if (c.g.position.x > 300) c.g.position.x = -300;
      }
      if (sparkles) {
        sparkles.rotation.y = t * 0.14;
        sparkles.material.opacity = 0.65 + Math.sin(t * 2.6) * 0.3;
      }
    }
    requestAnimationFrame(frame);
    window.__v15 = { dancers: dancers.length, groups: groups.length, boats: boats.length };
  } catch (err) {
    if (window.console) console.warn('v15 layer skipped', err);
  }
})();
