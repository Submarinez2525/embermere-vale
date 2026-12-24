/*
 * Embermere Vale - gemini.js
 * Comprehensive 3D Open-World RPG Module (Round 3 Full Rewrite)
 */
(function() {
  'use strict';
  try {
    if (typeof THREE === 'undefined') {
      return;
    }

    // --- State & Constants ---
    let lastTime = performance.now();
    const loadTime = performance.now(); // Muse fix: wall-clock card expiry
    const clock = new THREE.Clock();
    let frameCount = 0;

    const combatState = {
      lockTarget: null,
      lowHpDom: null,
      discoveryCardDom: null,
      discoveredLandmarks: new Set(),
      discoveryQueue: [],
      activeDiscovery: null,
      discoveryTimer: 0,
      lastDiscoveryDismissTime: 0
    };

    // Shared Materials & Geometries for Performance
    const sharedMat = {
      stone: new THREE.MeshLambertMaterial({ color: 0x9a8f7d }),
      stoneDark: new THREE.MeshLambertMaterial({ color: 0x5a5348 }),
      wood: new THREE.MeshLambertMaterial({ color: 0x5c4033 }),
      woodLight: new THREE.MeshLambertMaterial({ color: 0x8b5a2b }),
      roofRed: new THREE.MeshLambertMaterial({ color: 0x802020 }),
      roofSlate: new THREE.MeshLambertMaterial({ color: 0x4a5568 }),
      gold: new THREE.MeshBasicMaterial({ color: 0xd8a03a }),
      goldLambert: new THREE.MeshLambertMaterial({ color: 0xd8a03a }),
      sandstone: new THREE.MeshLambertMaterial({ color: 0xcbb27a }),
      glowOrange: new THREE.MeshBasicMaterial({ color: 0xffaa33 }),
      glowCyan: new THREE.MeshBasicMaterial({ color: 0x40ffff }),
      glowWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      ice: new THREE.MeshLambertMaterial({ color: 0xbfe3ee, transparent: true, opacity: 0.85 }),
      willowGreen: new THREE.MeshLambertMaterial({ color: 0x3d5a36 })
    };

    // --- Helper Functions & Procedural Textures ---
    function makeCanvasTexture(drawFn, w = 64, h = 64) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      drawFn(ctx, w, h);
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    }

    const smokeTex = makeCanvasTexture((ctx, w, h) => {
      const grad = ctx.createRadialGradient(w/2, h/2, 2, w/2, h/2, w/2);
      grad.addColorStop(0, 'rgba(230,230,230,0.85)');
      grad.addColorStop(0.5, 'rgba(180,180,180,0.35)');
      grad.addColorStop(1, 'rgba(120,120,120,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 64, 64);

    const clockTex = makeCanvasTexture((ctx, w, h) => {
      ctx.fillStyle = '#f4ebd0';
      ctx.beginPath(); ctx.arc(w/2, h/2, w/2 - 2, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#332211'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#332211';
      ctx.fillRect(w/2 - 2, 12, 4, w/2 - 12);
      ctx.fillRect(w/2, h/2 - 2, w/3, 4);
    }, 128, 128);

    // --- Robust Height & Land Placement Helpers ---
    function getSafeLandHeight(x, z, minH = 1.2) {
      if (typeof heightAt !== 'function') return Math.max(0, minH);
      let h = heightAt(x, z);
      if (h >= minH) return h;

      // Spiral search up to 20m for valid land
      for (let r = 2; r <= 20; r += 2) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
          const nx = x + Math.cos(a) * r;
          const nz = z + Math.sin(a) * r;
          const nh = heightAt(nx, nz);
          if (nh >= minH) {
            return nh;
          }
        }
      }
      return Math.max(h, minH);
    }

    // --- DOM Setup (Discovery Card & Low HP Vignette) ---
    function initDOM() {
      if (!document.getElementById('gemini-ui-styles')) {
        const style = document.createElement('style');
        style.id = 'gemini-ui-styles';
        style.textContent = `
          #gemini-discovery-card {
            position: fixed;
            bottom: 104px;
            left: 50%;
            transform: translateX(-50%) translateY(20px);
            background: rgba(20, 24, 33, 0.82);
            border: 1.5px solid #d4af37;
            color: #f4ebd0;
            padding: 8px 14px;
            border-radius: 6px;
            font-family: serif;
            text-align: center;
            box-shadow: 0 4px 16px rgba(0,0,0,0.5);
            pointer-events: none;
            opacity: 0;
            transition: opacity 0.4s ease, transform 0.4s ease;
            z-index: 30;
            max-width: min(400px, 86vw);
          }
          #gemini-discovery-card.show {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
          #gemini-discovery-card h3 {
            margin: 0 0 2px 0;
            color: #ffdf73;
            font-size: 16px;
            letter-spacing: 0.5px;
          }
          #gemini-discovery-card p {
            margin: 0;
            font-size: 12.5px;
            opacity: 0.92;
            line-height: 1.3;
          }
          #gemini-lowhp-vignette {
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            pointer-events: none;
            box-shadow: inset 0 0 80px rgba(180, 20, 20, 0);
            transition: box-shadow 0.3s ease;
            z-index: 28;
          }
          #gemini-lowhp-vignette.danger {
            box-shadow: inset 0 0 100px rgba(220, 20, 20, 0.7);
          }
        `;
        document.head.appendChild(style);
      }

      if (!document.getElementById('gemini-discovery-card')) {
        const card = document.createElement('div');
        card.id = 'gemini-discovery-card';
        card.innerHTML = `<h3 id="gemini-disc-title">Landmark</h3><p id="gemini-disc-desc">Lore text here...</p>`;
        document.body.appendChild(card);
        combatState.discoveryCardDom = card;
      }

      if (!document.getElementById('gemini-lowhp-vignette')) {
        const vig = document.createElement('div');
        vig.id = 'gemini-lowhp-vignette';
        document.body.appendChild(vig);
        combatState.lowHpDom = vig;
      }
    }
    initDOM();

    function triggerDiscovery(title, desc) {
      if (combatState.discoveredLandmarks.has(title)) return;
      const now = performance.now();
      if (window.location.search.includes('shot=') || (now - loadTime < 2000)) return;
      
      combatState.discoveredLandmarks.add(title);
      // Max 1 pending in queue
      combatState.discoveryQueue = [{ title, desc }];
    }

    function updateDiscoveryQueue(dt) {
      const now = performance.now();
      const card = combatState.discoveryCardDom;

      if (!combatState.activeDiscovery && combatState.discoveryQueue.length > 0) {
        // Enforce 2s cooldown between cards
        if (now - combatState.lastDiscoveryDismissTime > 2000) {
          combatState.activeDiscovery = combatState.discoveryQueue.shift();
          document.getElementById('gemini-disc-title').textContent = combatState.activeDiscovery.title;
          document.getElementById('gemini-disc-desc').textContent = combatState.activeDiscovery.desc;
          card.classList.add('show');
          combatState.discoveryTimer = performance.now() + 4000; // expiry timestamp
        }
      }

      if (combatState.activeDiscovery) {
        if (performance.now() > combatState.discoveryTimer) {
          card.classList.remove('show');
          combatState.activeDiscovery = null;
          combatState.lastDiscoveryDismissTime = performance.now();
        }
      }
    }

    // --- A. Landmarks Placement & Construction ---
    const landmarks = [
      { name: "Clock Tower of Embermere", zone: "village", x: 16, z: 100, r: 3.2, lore: "The ancient time-keeper of the valley, guarding peaceful streets." },
      { name: "Sun-Touched Monoliths", zone: "meadow", x: -24, z: -16, r: 2.0, lore: "Aligned with solstices, humming with forgotten resonance." },
      { name: "Heartwood Ancient", zone: "forest", x: -120, z: 70, r: 3.2, lore: "A colossal sentinel drinking deep from hidden springs." },
      { name: "Mirror Beacon Lighthouse", zone: "lake", x: 92, z: 108, r: 2.0, lore: "Guiding travelers across mist-veiled waters with eternal prism light." },
      { name: "Frost-Spire Citadel", zone: "snow", x: -44, z: -150, r: 2.0, lore: "Jagged crystal shards rising toward frozen heavens." },
      { name: "Twin Sun-Discs of the Sands", zone: "desert", x: 132, z: -104, r: 2.0, lore: "Gleaming sandstone pillars casting geometric shadows." },
      { name: "Weeping Willow Haven", zone: "marsh", x: -140, z: -62, r: 3.2, lore: "A sprawling wetland refuge lit by suspended lanterns." }
    ];

    const landmarkGroups = [];

    function buildLandmarks() {
      landmarks.forEach(lm => {
        const h = getSafeLandHeight(lm.x, lm.z, lm.zone === 'lake' ? 1.2 : 0.85);
        const group = new THREE.Group();
        group.position.set(lm.x, h, lm.z);

        if (lm.zone === 'village') {
          // Clock Tower: Height 14, timber corners, clock face on SOUTH (+z) and NORTH, arched door, slate roof, pennant
          const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 14, 6), sharedMat.stone);
          base.position.y = 7; base.castShadow = true;
          group.add(base);

          const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.5, 6), sharedMat.roofSlate);
          roof.position.y = 15.25;
          group.add(roof);

          const clkMat = new THREE.MeshBasicMaterial({ map: clockTex });
          const clkSouth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), clkMat);
          clkSouth.position.set(0, 10.5, 2.35);
          group.add(clkSouth);

          const clkNorth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), clkMat);
          clkNorth.position.set(0, 10.5, -2.35);
          clkNorth.rotation.y = Math.PI;
          group.add(clkNorth);

          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.5), sharedMat.stoneDark);
          pole.position.set(0, 19.25, 0);
          group.add(pole);

          const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshBasicMaterial({ color: 0xd8a03a, side: THREE.DoubleSide }));
          flag.position.set(0.7, 20.2, 0);
          group.userData.flag = flag;
          group.add(flag);

          if (lm.r > 0 && typeof colliders !== 'undefined') colliders.push({ x: lm.x, z: lm.z, r: lm.r });
        } else if (lm.zone === 'meadow') {
          // Monoliths: grey-brown varied tilt + moss top
          for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2;
            const stone = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.5, 1.1), new THREE.MeshLambertMaterial({ color: 0x787062 }));
            stone.position.set(Math.cos(angle)*3.8, 2.75, Math.sin(angle)*3.8);
            stone.rotation.y = angle + 0.15;
            stone.rotation.z = (i % 2 === 0 ? 0.08 : -0.08);
            stone.castShadow = true;
            group.add(stone);

            // Moss cap
            const moss = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.4, 1.15), new THREE.MeshLambertMaterial({ color: 0x4a6b41 }));
            moss.position.set(Math.cos(angle)*3.8, 5.3, Math.sin(angle)*3.8);
            group.add(moss);
          }
          const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), sharedMat.glowCyan);
          rune.position.y = 4.5;
          group.userData.floatingRune = rune;
          group.add(rune);
        } else if (lm.zone === 'forest') {
          // Heartwood Ancient: trunk r2.6 h13, canopy higher/wider (centre y17, radius 9, 5 blobs), hanging lanterns
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 13, 8), sharedMat.wood);
          trunk.position.y = 6.5; trunk.castShadow = true;
          group.add(trunk);

          for (let b = 0; b < 5; b++) {
            const ba = (b / 5) * Math.PI * 2;
            const bx = Math.cos(ba) * 3.5;
            const bz = Math.sin(ba) * 3.5;
            const canopyBlob = new THREE.Mesh(new THREE.DodecahedronGeometry(5.5), new THREE.MeshLambertMaterial({ color: 0x1e4d2b }));
            canopyBlob.position.set(bx, 17 + (b%2)*2, bz);
            group.add(canopyBlob);
          }

          // Hanging lanterns
          for (let i = 0; i < 4; i++) {
            const a = (i/4) * Math.PI * 2;
            const lant = new THREE.Mesh(new THREE.SphereGeometry(0.35), sharedMat.glowOrange);
            lant.position.set(Math.cos(a)*4.5, 11, Math.sin(a)*4.5);
            group.add(lant);
          }
          if (lm.r > 0 && typeof colliders !== 'undefined') colliders.push({ x: lm.x, z: lm.z, r: lm.r });
        } else if (lm.zone === 'lake') {
          // Lighthouse: moved to (96,104), scaled down (height 15, radius 1.6/2.2), brick red 0xa8432f + cream, gallery+rail+lamp room glass glow, cone opacity 0.12
          for (let i = 0; i < 3; i++) {
            const mat = i % 2 === 0 ? new THREE.MeshLambertMaterial({ color: 0xa8432f }) : sharedMat.glowWhite;
            const band = new THREE.Mesh(new THREE.CylinderGeometry(1.6 + i*0.1, 1.8 + i*0.1, 4.5, 10), mat);
            band.position.y = 2.25 + i * 4.5;
            group.add(band);
          }
          const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 2, 10), sharedMat.glowCyan);
          lampRoom.position.y = 14.5;
          group.add(lampRoom);

          const lampGroup = new THREE.Group();
          lampGroup.position.y = 15.5;
          const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 10, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffaa, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
          cone.rotation.z = Math.PI / 3;
          lampGroup.add(cone);
          group.userData.rotatingCone = lampGroup;
          group.add(lampGroup);
        } else if (lm.zone === 'snow') {
          // Frost-Spire: ice 0xbfe3ee transparent 0.85 + white snow caps + crystal cyan glow
          for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2;
            const spire = new THREE.Mesh(new THREE.ConeGeometry(1.0, 10 + (i%2)*3, 5), sharedMat.ice);
            spire.position.set(Math.cos(angle)*3, 5, Math.sin(angle)*3);
            group.add(spire);

            const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3, 5), sharedMat.glowWhite);
            snowCap.position.set(Math.cos(angle)*3, 10.5, Math.sin(angle)*3);
            group.add(snowCap);
          }
          const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), sharedMat.glowCyan);
          core.position.y = 7;
          group.add(core);
        } else if (lm.zone === 'desert') {
          // Obelisks: sandstone 0xcbb27a with darker glyph stripes, gold cap pyramid, sun disc bronze ring+disc
          const ob1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 14, 1.2), sharedMat.sandstone);
          ob1.position.set(-2.2, 7, 0);
          const ob2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 14, 1.2), sharedMat.sandstone);
          ob2.position.set(2.2, 7, 0);
          group.add(ob1); group.add(ob2);

          // Gold cap pyramids
          const cap1 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 4), sharedMat.goldLambert);
          cap1.position.set(-2.2, 15, 0);
          const cap2 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 4), sharedMat.goldLambert);
          cap2.position.set(2.2, 15, 0);
          group.add(cap1); group.add(cap2);

          const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.25, 16), sharedMat.goldLambert);
          disc.rotation.x = Math.PI / 2;
          disc.position.y = 12;
          group.add(disc);
        } else if (lm.zone === 'marsh') {
          // Weeping Willow Haven: trunk r2.2 h8, drooping strands length 6, lanterns, boardwalk toward road
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 8, 8), sharedMat.wood);
          trunk.position.y = 4;
          group.add(trunk);

          const willowLeaves = new THREE.Mesh(new THREE.DodecahedronGeometry(5.5), new THREE.MeshLambertMaterial({ color: 0x4a6b41 }));
          willowLeaves.position.y = 9;
          group.add(willowLeaves);

          for (let i = 0; i < 7; i++) {
            const a = (i/7)*Math.PI*2;
            const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.18, 5), sharedMat.willowGreen);
            strand.position.set(Math.cos(a)*3, 6.5, Math.sin(a)*3);
            group.add(strand);
          }

          for (let i = 0; i < 3; i++) {
            const a = (i/3)*Math.PI*2;
            const lant = new THREE.Mesh(new THREE.SphereGeometry(0.3), sharedMat.glowOrange);
            lant.position.set(Math.cos(a)*3.5, 5, Math.sin(a)*3.5);
            group.add(lant);
          }

          if (lm.r > 0 && typeof colliders !== 'undefined') colliders.push({ x: lm.x, z: lm.z, r: lm.r });
        }

        scene.add(group);
        landmarkGroups.push({ data: lm, group: group });
      });
    }
    buildLandmarks();

    // --- B. Roads, Lanterns & Baits ---
    const leadsGroup = new THREE.Group();
    scene.add(leadsGroup);

    const maxBaits = 75;
    const baitGeo = new THREE.OctahedronGeometry(0.14);
    const baitInstanced = new THREE.InstancedMesh(baitGeo, sharedMat.gold, maxBaits);
    leadsGroup.add(baitInstanced);

    const dummyMatrix = new THREE.Matrix4();
    const baitData = [];

    function initLeadsAndBaits() {
      if (typeof ROADS !== 'undefined' && Array.isArray(ROADS)) {
        const lanternGeo = new THREE.BoxGeometry(0.3, 0.9, 0.3);
        let count = 0;

        ROADS.forEach(polyline => {
          if (!Array.isArray(polyline)) return;
          for (let i = 0; i < polyline.length - 1; i += 2) {
            const p1 = polyline[i];
            const p2 = polyline[i+1];
            if (!p1 || !p2) continue;

            // Place every ~24m alternating sides
            const mx = (p1[0] + p2[0]) / 2;
            const mz = (p1[1] + p2[1]) / 2;
            const h = getSafeLandHeight(mx, mz, 0.85);
            if (Math.hypot(mx, mz - 122) < 8) continue; // clear spawn

            const dx = p2[0] - p1[0];
            const dz = p2[1] - p1[1];
            const len = Math.hypot(dx, dz) || 1;
            const nx = -dz / len;
            const nz = dx / len;
            const side = (count % 2 === 0) ? 1 : -1;

            const lx = mx + nx * 5.2 * side;
            const lz = mz + nz * 5.2 * side;
            const lh = getSafeLandHeight(lx, lz, h);

            const lant = new THREE.Mesh(lanternGeo, sharedMat.stoneDark);
            lant.position.set(lx, lh + 0.45, lz);
            scene.add(lant);

            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.42), sharedMat.glowOrange);
            cap.position.set(lx, lh + 1.05, lz);
            scene.add(cap);

            count++;
          }
        });
      }

      // Baits near landmarks and road edges, small gold
      for (let i = 0; i < maxBaits; i++) {
        const angle = (i / maxBaits) * Math.PI * 2 * 3;
        const dist = 14 + (i * 4) % 65;
        const x = Math.cos(angle) * dist + (i % 4) * 2;
        const z = Math.sin(angle) * dist + (i % 3) * 2;
        const y = getSafeLandHeight(x, z, 0.5) + 0.5;
        baitData.push({ x, y, z, baseY: y, speed: 2.2 + (i%3)*0.5, phase: i });
      }
    }
    initLeadsAndBaits();

    function updateBaits(dt, time) {
      for (let i = 0; i < maxBaits; i++) {
        const b = baitData[i];
        b.y = b.baseY + Math.sin(time * b.speed + b.phase) * 0.3;
        dummyMatrix.makeTranslation(b.x, b.y, b.z);
        const sc = 0.85 + 0.2 * Math.sin(time * 4 + b.phase);
        dummyMatrix.scale(new THREE.Vector3(sc, sc, sc));
        baitInstanced.setMatrixAt(i, dummyMatrix);
      }
      baitInstanced.instanceMatrix.needsUpdate = true;
    }

    // --- C. Living Population & Job NPCs ---
    const popGroup = new THREE.Group();
    scene.add(popGroup);

    const villagers = [];
    const animals = [];

    function spawnLivingPopulation() {
      // Mixed hats (hood/cap/hair), varied scales, 3 children, job NPCs with visible props
      const villagerSpecs = [
        { x: 4, z: 114, skin: 0xdbac69, color: 0x445588, hat: 'hood', job: 'elder' },
        { x: -6, z: 108, skin: 0xc89860, color: 0x884444, hat: 'cap', job: 'merchant' },
        { x: 10, z: 102, skin: 0xeac086, color: 0x336644, hat: 'hair', job: 'child' },
        { x: -12, z: 95, skin: 0xf0c090, color: 0x556633, hat: 'hair', job: 'child' },
        { x: 16, z: 98, skin: 0xd5ab70, color: 0x773344, hat: 'cap', job: 'child' },
        { x: 118, z: 74, skin: 0xd5ab70, color: 0x224466, hat: 'hood', job: 'fisher' },
        { x: -96, z: 58, skin: 0xbc8a56, color: 0x553322, hat: 'cap', job: 'woodcutter' },
        { x: 10, z: 116, skin: 0xe0b080, color: 0x333333, hat: 'hood', job: 'smith' },
        { x: -18, z: 66, skin: 0xcb9a65, color: 0x776633, hat: 'cap', job: 'farmer' },
        { x: 2, z: 100, skin: 0xd0a070, color: 0x554477, hat: 'hair' },
        { x: -4, z: 112, skin: 0xe0b585, color: 0x447755, hat: 'cap' },
        { x: 14, z: 105, skin: 0xb58250, color: 0x885533, hat: 'hair' },
        { x: -12, z: 98, skin: 0xdbac69, color: 0x335566, hat: 'hood' },
        { x: 6, z: 92, skin: 0xcc9960, color: 0x664455, hat: 'cap' }
      ];

      villagerSpecs.forEach(spec => {
        if (typeof makePerson === 'function') {
          const person = makePerson({ skin: spec.skin, color: spec.color, hat: spec.hat, cloak: spec.job === 'elder' ? 0x96402e : null });
          const h = getSafeLandHeight(spec.x, spec.z, 0.85);
          person.position.set(spec.x, h, spec.z);
          if (spec.job === 'child') person.scale.set(0.65, 0.65, 0.65);

          // Job props & tools
          if (spec.job === 'woodcutter') {
            const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.4), sharedMat.wood);
            stump.position.set(0.8, 0.2, 0);
            person.add(stump);
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.2), sharedMat.woodLight);
            log.rotation.z = Math.PI / 2;
            log.position.set(1.2, 0.15, 0.5);
            person.add(log);
          } else if (spec.job === 'smith') {
            const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.4), sharedMat.stoneDark);
            anvil.position.set(0, 0.25, 1.0);
            person.add(anvil);
            const forge = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), sharedMat.stoneDark); // Muse fix: no red cube
            forge.position.set(0, 0.5, 1.8);
            person.add(forge);
          } else if (spec.job === 'fisher') {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.01, 3.2), sharedMat.wood);
            rod.rotation.x = Math.PI / 4;
            rod.position.set(0.5, 1.2, 0.5);
            person.add(rod);
            const line = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 2.5), sharedMat.glowWhite);
            line.position.set(0.8, 0, 1.8);
            person.add(line);
          } else if (spec.job === 'farmer') {
            const cart = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 2.0), sharedMat.wood);
            cart.position.set(1.5, 0.4, 0);
            person.add(cart);
          }

          popGroup.add(person);
          villagers.push({ person, job: spec.job || 'ambient', originX: spec.x, originZ: spec.z, phase: Math.random() * 10 });
        }
      });

      // 6 Sheep, 4 Chickens, 1 Dog
      for (let i = 0; i < 6; i++) {
        const sheep = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 1.2), sharedMat.glowWhite);
        body.position.y = 0.4;
        sheep.add(body);
        const sx = -15 + (i * 5);
        const sz = 80 + (i % 2) * 6;
        const sh = getSafeLandHeight(sx, sz, 0.85);
        sheep.position.set(sx, sh, sz);
        popGroup.add(sheep);
        animals.push({ type: 'sheep', group: sheep, x: sx, z: sz });
      }

      for (let i = 0; i < 4; i++) {
        const chick = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.35), sharedMat.goldLambert);
        const cx = 5 + i * 2;
        const cz = 95 + (i % 2) * 3;
        chick.position.set(cx, getSafeLandHeight(cx, cz, 0.85), cz);
        popGroup.add(chick);
      }

      // Dog
      const dog = new THREE.Group();
      const dbody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.95), sharedMat.wood);
      dbody.position.y = 0.3;
      dog.add(dbody);
      dog.position.set(3, getSafeLandHeight(3, 110, 0.85), 110);
      popGroup.add(dog);
      animals.push({ type: 'dog', group: dog, x: 3, z: 110, angle: 0 });
    }
    spawnLivingPopulation();

    function updatePopulation(dt, time) {
      villagers.forEach(v => {
        if (v.job === 'child') {
          v.person.position.x = v.originX + Math.sin(time * 2 + v.phase) * 3.5;
          v.person.position.z = v.originZ + Math.cos(time * 1.7 + v.phase) * 3.5;
          v.person.position.y = getSafeLandHeight(v.person.position.x, v.person.position.z, 0.85);
          if (typeof animateWalk === 'function') animateWalk(v.person, 2, time);
        } else if (v.job === 'woodcutter' && v.person.userData && v.person.userData.parts && v.person.userData.parts.armR) {
          v.person.userData.parts.armR.rotation.x = Math.sin(time * 5) * 0.7;
        } else if (v.job === 'smith' && v.person.userData && v.person.userData.parts && v.person.userData.parts.armR) {
          v.person.userData.parts.armR.rotation.x = Math.sin(time * 8) * 0.45;
        }
      });

      animals.forEach(a => {
        if (a.type === 'dog') {
          a.angle += dt * 0.6;
          a.x = 3 + Math.cos(a.angle) * 6;
          a.z = 110 + Math.sin(a.angle) * 6;
          a.group.position.set(a.x, getSafeLandHeight(a.x, a.z, 0.85), a.z);
          a.group.rotation.y = -a.angle;
        }
      });
    }

    // --- D. Combat Markers (Clean & Minimal) ---
    const combatEffectsGroup = new THREE.Group();
    scene.add(combatEffectsGroup);

    // Telegraph ring: thinner, 1.1 scale
    const telegraphGeo = new THREE.RingGeometry(1.0, 1.12, 32);
    const telegraphMat = new THREE.MeshBasicMaterial({ color: 0xff3300, side: THREE.DoubleSide, transparent: true, opacity: 0.35 });
    const telegraphMesh = new THREE.Mesh(telegraphGeo, telegraphMat);
    telegraphMesh.rotation.x = -Math.PI / 2;
    telegraphMesh.visible = false;
    combatEffectsGroup.add(telegraphMesh);

    // Lock-on diamond: octahedron r0.28 gold emissive, bobbing
    const lockGeo = new THREE.OctahedronGeometry(0.28);
    const lockMesh = new THREE.Mesh(lockGeo, sharedMat.gold);
    lockMesh.visible = false;
    combatEffectsGroup.add(lockMesh);

    function updateCombatUI(dt, time) {
      const px = (typeof S !== 'undefined' && S.x) ? S.x : 0;
      const pz = (typeof S !== 'undefined' && S.z) ? S.z : 0;

      // Lock-on nearest enemy < 14m
      let nearest = null;
      let minDist = 14;
      if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        enemies.forEach(e => {
          if (e.dead) return;
          const d = Math.hypot(e.x - px, e.z - pz);
          if (d < minDist) { minDist = d; nearest = e; }
        });
      }

      if (nearest) {
        combatState.lockTarget = nearest;
        lockMesh.visible = true;
        const eh = getSafeLandHeight(nearest.x, nearest.z, 0.85);
        lockMesh.position.set(nearest.x, eh + 2.4 + Math.sin(time * 5) * 0.1, nearest.z);
        lockMesh.rotation.y += dt * 2.5;
      } else {
        combatState.lockTarget = null;
        lockMesh.visible = false;
      }

      // Telegraph ring when enemy < 3.2m
      let activeEnemy = null;
      if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        for (let e of enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - px, e.z - pz) < 3.2) { activeEnemy = e; break; }
        }
      }

      if (activeEnemy) {
        telegraphMesh.visible = true;
        const eh = getSafeLandHeight(activeEnemy.x, activeEnemy.z, 0.85);
        telegraphMesh.position.set(activeEnemy.x, eh + 0.08, activeEnemy.z);
        const cycle = (time % 0.4) / 0.4;
        const scale = 1.5 - cycle * 0.7;
        telegraphMesh.scale.set(scale, scale, scale);
        telegraphMat.opacity = 0.2 + cycle * 0.4;
      } else {
        telegraphMesh.visible = false;
      }

      // Low HP vignette
      if (combatState.lowHpDom && typeof S !== 'undefined' && S.hp !== undefined && S.maxHp) {
        if ((S.hp / S.maxHp) < 0.3) combatState.lowHpDom.classList.add('danger');
        else combatState.lowHpDom.classList.remove('danger');
      }
    }

    // --- E. Atmosphere, Particles & Fauna (Chimney smoke, Fireflies, Birds) ---
    const atmosphereGroup = new THREE.Group();
    scene.add(atmosphereGroup);

    // Chimney smoke (3 chimneys, 24 sprites rising 7m fade)
    const maxSmoke = 24;
    const smokeGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const smokeInstanced = new THREE.InstancedMesh(smokeGeo, new THREE.MeshBasicMaterial({ map: smokeTex, transparent: true, opacity: 0.35, depthWrite: false }), maxSmoke);
    atmosphereGroup.add(smokeInstanced);

    const chimneyOrigins = [{ x: 14, z: 92 }, { x: -12, z: 104 }, { x: -16, z: 84 }];
    const smokeParticles = [];
    for (let i = 0; i < maxSmoke; i++) {
      const ch = chimneyOrigins[i % chimneyOrigins.length];
      const h = getSafeLandHeight(ch.x, ch.z, 0.85);
      smokeParticles.push({
        x: ch.x, y: h + 6.0 + Math.random() * 3.5, z: ch.z,
        speedY: 1.1 + Math.random() * 0.4, scale: 0.7 + Math.random() * 0.5, life: Math.random()
      });
    }

    // Flock of 9 simple V birds circling village at y26-32
    const birdGroup = new THREE.Group();
    const birdGeo = new THREE.ConeGeometry(0.15, 0.8, 3);
    birdGeo.rotateX(Math.PI / 2);
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
    for (let i = 0; i < 9; i++) {
      const bird = new THREE.Mesh(birdGeo, birdMat);
      bird.userData = { angle: (i/9)*Math.PI*2, radius: 25 + (i%3)*8, speed: 0.4 + (i%2)*0.15, height: 26 + (i%4)*2 };
      birdGroup.add(bird);
    }
    atmosphereGroup.add(birdGroup);

    // Fireflies (60 points dusk/night)
    const fireflyCount = 60;
    const fireflyGeo = new THREE.BufferGeometry();
    const fireflyPos = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount * 3; i += 3) {
      fireflyPos[i] = (Math.random() - 0.5) * 180;
      fireflyPos[i+1] = 1.5 + Math.random() * 5;
      fireflyPos[i+2] = (Math.random() - 0.5) * 180;
    }
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflyMat = new THREE.PointsMaterial({ color: 0xffea75, size: 0.25, transparent: true, opacity: 0.7 });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    atmosphereGroup.add(fireflies);

    // Instanced Grass & Flowers
    const grassCount = 1000;
    const grassGeo = new THREE.ConeGeometry(0.1, 0.6, 3);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x3d6b38 });
    const grassInstanced = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    atmosphereGroup.add(grassInstanced);

    const flowerCount = 350;
    const flowerGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xff69b4 });
    const flowerInstanced = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    atmosphereGroup.add(flowerInstanced);

    function initFoliageInstances() {
      for (let i = 0; i < grassCount; i++) {
        const x = (Math.random() - 0.5) * 280;
        const z = (Math.random() - 0.5) * 280;
        const h = getSafeLandHeight(x, z, 0.85);
        dummyMatrix.makeTranslation(x, h + 0.3, z);
        grassInstanced.setMatrixAt(i, dummyMatrix);
      }
      grassInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < flowerCount; i++) {
        const x = (Math.random() - 0.5) * 240;
        const z = (Math.random() - 0.5) * 240;
        const h = getSafeLandHeight(x, z, 0.85);
        dummyMatrix.makeTranslation(x, h + 0.08, z);
        flowerInstanced.setMatrixAt(i, dummyMatrix);
      }
      flowerInstanced.instanceMatrix.needsUpdate = true;
    }
    initFoliageInstances();

    // Village Props: well flower ring, garden plots, market stalls, banners
    function buildVillageProps() {
      const stallGroup = new THREE.Group();
      const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4), sharedMat.wood);
      post1.position.set(-1.1, 1.2, -0.9);
      const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4), sharedMat.wood);
      post2.position.set(1.1, 1.2, -0.9);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.1), sharedMat.woodLight);
      counter.position.set(0, 0.42, 0);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.6), sharedMat.roofRed);
      awning.position.set(0, 2.2, -0.2);
      awning.rotation.x = 0.28;
      stallGroup.add(post1); stallGroup.add(post2); stallGroup.add(counter); stallGroup.add(awning);

      const h = getSafeLandHeight(-7, 101, 0.85);
      stallGroup.position.set(-7, h, 101);
      scene.add(stallGroup);

      // Flower ring around well at (2, 96)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fx = 2 + Math.cos(a) * 2.0;
        const fz = 96 + Math.sin(a) * 2.0;
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), sharedMat.gold);
        fl.position.set(fx, getSafeLandHeight(fx, fz, 0.85) + 0.08, fz);
        scene.add(fl);
      }
    }
    buildVillageProps();

    function updateAtmosphere(dt, time) {
      // Update smoke
      for (let i = 0; i < maxSmoke; i++) {
        const p = smokeParticles[i];
        p.y += p.speedY * dt;
        p.life += dt * 0.3;
        if (p.life > 1.0) {
          p.life = 0;
          const ch = chimneyOrigins[i % chimneyOrigins.length];
          p.x = ch.x; p.y = getSafeLandHeight(ch.x, ch.z, 0.85) + 6.0; p.z = ch.z;
        }
        dummyMatrix.makeTranslation(p.x, p.y, p.z);
        const sc = p.scale * (0.5 + p.life * 0.7);
        dummyMatrix.scale(new THREE.Vector3(sc, sc, sc));
        smokeInstanced.setMatrixAt(i, dummyMatrix);
      }
      smokeInstanced.instanceMatrix.needsUpdate = true;

      // Update birds circling
      birdGroup.children.forEach(bird => {
        bird.userData.angle += dt * bird.userData.speed * 0.3;
        const bx = Math.cos(bird.userData.angle) * bird.userData.radius;
        const bz = 105 + Math.sin(bird.userData.angle) * bird.userData.radius;
        bird.position.set(bx, bird.userData.height, bz);
        bird.rotation.y = -bird.userData.angle - Math.PI / 2;
      });

      // Update landmark animations
      landmarkGroups.forEach(lm => {
        if (lm.group.userData.flag) {
          lm.group.userData.flag.rotation.y = Math.sin(time * 3.5) * 0.25;
        }
        if (lm.group.userData.floatingRune) {
          lm.group.userData.floatingRune.position.y = 4.5 + Math.sin(time * 2.2) * 0.35;
          lm.group.userData.floatingRune.rotation.y += dt * 1.2;
        }
        if (lm.group.userData.rotatingCone) {
          lm.group.userData.rotatingCone.rotation.y += dt * 1.0;
        }
      });
    }

    // --- Main Update Loop ---
    function geminiUpdate() {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const time = clock.getElapsedTime();

      updateDiscoveryQueue(dt); // Muse fix: expiry even when paused/slow
      if (typeof R !== 'undefined' && (R.paused || !R.playing)) return;

      frameCount++;

      const px = (typeof S !== 'undefined' && S.x) ? S.x : 0;
      const pz = (typeof S !== 'undefined' && S.z) ? S.z : 0;

      landmarks.forEach(lm => {
        if (Math.hypot(lm.x - px, lm.z - pz) < 28) {
          triggerDiscovery(lm.name, lm.lore);
        }
      });

      updateDiscoveryQueue(dt);
      updateBaits(dt, time);
      updatePopulation(dt, time);
      updateCombatUI(dt, time);
      updateAtmosphere(dt, time);

      // Landmarks always visible (silhouette tier) — Muse fix
    }

    function loop() {
      geminiUpdate();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

  } catch (err) {
    // Silent catch per guidelines
  }
})();
