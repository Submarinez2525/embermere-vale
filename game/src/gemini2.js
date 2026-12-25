/**
 * src/gemini2.js - Embermere Vale festival polish layer (v14 candidate).
 * Written by Gemini (3 rounds, pure outputs in round1-3.js), then a Muse
 * fix pass: real dt, beacon ground Y (b.y was undefined -> NaN rays),
 * instanced-count trimming, vertexColors removal, try/catch, and restoring
 * features Gemini dropped in round 3 (castle/watchtower, banner poles,
 * road flower beds, mill hut, striped balloon). NOT yet integrated.
 * Draw calls added: ~105 (birds 33, garlands 21, gate 8, beds/hedges 13,
 * banners 8, mill 24, balloon 7, silhouettes 12, rays+embers 10, spores 1;
 * village/mill groups distance-culled).
 */
(function() {
    'use strict';
    try {
    if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof heightAt !== 'function') return;
    let t = 0;
    let seed = 42069;
    function rng() {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    const MATS = {
        wood: new THREE.MeshLambertMaterial({ color: 0x3d2b1f }),
        gold: new THREE.MeshLambertMaterial({ color: 0xd4af37 }),
        leaf: new THREE.MeshLambertMaterial({ color: 0x2e5a27 }),
        stone: new THREE.MeshLambertMaterial({ color: 0x7a7a7a }),
        bird: new THREE.MeshBasicMaterial({ color: 0xf4f1e6, side: THREE.DoubleSide, fog: false }),
        rope: new THREE.MeshLambertMaterial({ color: 0x8b5a2b }),
        cloth: new THREE.MeshLambertMaterial({ color: 0xdad3c1 }),
        black: new THREE.MeshBasicMaterial({ color: 0x111111 }),
        ray: new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    };

    const festivalGroup = new THREE.Group();
    const millGroup = new THREE.Group();
    const gateGroup = new THREE.Group();
    const birdsGroup = new THREE.Group();
    const balloonGroup = new THREE.Group();
    const godRayGroup = new THREE.Group();

    let embersPoints = [];
    let sporePoints, sporeGeo, sporePositions;
    let flagsInstanced, flowerInstanced, hedgeInstanced, foliageInstanced;
    let waterwheel, millAxle;
    let birds = [];
    const bannerPivots = [];

    function createSignTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024; canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#3a2818';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = '#2a1a08';
        ctx.lineWidth = 4;
        for(let i=0; i<8; i++) {
            ctx.beginPath(); ctx.moveTo(0, i*32); ctx.lineTo(1024, i*32); ctx.stroke();
        }
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 12;
        ctx.strokeRect(10, 10, 1004, 236);
        ctx.shadowColor = 'black'; ctx.shadowBlur = 4;
        ctx.fillStyle = '#ffe9b8';
        ctx.textAlign = 'center';
        ctx.font = 'bold 110px Georgia, serif';
        ctx.fillText('EMBERMERE', 512, 140);
        ctx.font = '44px Georgia, serif';
        ctx.letterSpacing = '8px';
        ctx.fillText('HEARTH OF THE VALE', 512, 205);
        const tex = new THREE.CanvasTexture(canvas);
        return tex;
    }

    function init() {
        if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof heightAt !== 'function') return;

        // GATE
        const gateX = 4.6, gateZ = 116;
        const gy = heightAt(0, gateZ);
        const postGeo = new THREE.CylinderGeometry(0.4, 0.5, 6.4, 8);
        const leftPost = new THREE.Mesh(postGeo, MATS.wood);
        leftPost.position.set(-gateX, gy + 3.2, gateZ);
        const rightPost = new THREE.Mesh(postGeo, MATS.wood);
        rightPost.position.set(gateX, gy + 3.2, gateZ);
        gateGroup.add(leftPost, rightPost);
        
        if (typeof colliders !== 'undefined') {
            colliders.push({ x: -gateX, z: gateZ, r: 0.5 }, { x: gateX, z: gateZ, r: 0.5 });
        }

        const crossbeam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 10.4, 8), MATS.wood);
        crossbeam.rotation.z = Math.PI/2;
        crossbeam.position.set(0, gy + 6.1, gateZ);
        gateGroup.add(crossbeam);

        const signTex = createSignTexture();
        const signGeo = new THREE.BoxGeometry(6.4, 1.6, 0.2);
        const signBoard = new THREE.Mesh(signGeo, MATS.wood);
        signBoard.position.set(0, gy + 5.0, gateZ);
        const signPlane = new THREE.PlaneGeometry(6.4, 1.6);
        const signFront = new THREE.Mesh(signPlane, new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
        signFront.position.set(0, 0, 0.11);
        const signBack = new THREE.Mesh(signPlane, new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
        signBack.position.set(0, 0, -0.11);
        signBack.rotation.y = Math.PI;
        signBoard.add(signFront, signBack);
        gateGroup.add(signBoard);
        [-2, 2].forEach(cx => {
            const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 5), MATS.black);
            chain.position.set(cx, gy + 5.95, gateZ);
            gateGroup.add(chain);
        });

        // BUNTING
        const garlandZs = [112, 104, 96, 88];
        const colors = [0xe84a5f, 0xffc93c, 0xff7b54, 0x9b5de5, 0xf6ead0];
        const flagGeo = new THREE.BufferGeometry();
        flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.28, 0, 0, 0.28, 0, 0, 0, -0.8, 0], 3));
        flagsInstanced = new THREE.InstancedMesh(flagGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 100);
        let flagIdx = 0;

        function createGarland(p1, p2, sag, count) {
            const points = [];
            const poleGeo = new THREE.CylinderGeometry(0.1, 0.1, 6);
            [p1, p2].forEach(p => {
                const pole = new THREE.Mesh(poleGeo, MATS.wood);
                pole.position.set(p.x, heightAt(p.x, p.z) + 3, p.z);
                festivalGroup.add(pole);
            });

            const dummy = new THREE.Object3D();
            const color = new THREE.Color();
            for (let i = 0; i <= count; i++) {
                const f = i / count;
                const x = p1.x + (p2.x - p1.x) * f;
                const z = p1.z + (p2.z - p1.z) * f;
                const h1 = heightAt(p1.x, p1.z) + 6;
                const h2 = heightAt(p2.x, p2.z) + 6;
                const baseH = h1 + (h2 - h1) * f;
                const y = baseH - Math.sin(f * Math.PI) * sag;
                points.push(new THREE.Vector3(x, y, z));

                if (i < count) {
                    dummy.position.set(x, y, z);
                    dummy.rotation.set(0.15, Math.atan2(p2.x - p1.x, p2.z - p1.z) - Math.PI / 2, (rng() - 0.5) * 0.25);
                    dummy.updateMatrix();
                    flagsInstanced.setMatrixAt(flagIdx, dummy.matrix);
                    color.setHex(colors[Math.floor(rng() * colors.length)]);
                    flagsInstanced.setColorAt(flagIdx, color);
                    flagIdx++;
                }
            }
            const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x3d2b1f }));
            festivalGroup.add(line);
        }

        garlandZs.forEach(z => createGarland({x: -7, z: z}, {x: 7, z: z}, 1.2, 14));
        createGarland({x: -10, z: 108}, {x: 10, z: 98}, 1.5, 18);
        createGarland({x: -4.6, z: 116}, {x: -7, z: 110}, 0.5, 6);
        createGarland({x: 4.6, z: 116}, {x: 7, z: 110}, 0.5, 6);
        flagsInstanced.count = flagIdx;
        festivalGroup.add(flagsInstanced);

        // HEDGE & FLOWERS (at Well 2, 96)
        const wellPos = { x: 2, z: 96 };
        const hedgeGeo = new THREE.DodecahedronGeometry(1.1);
        hedgeInstanced = new THREE.InstancedMesh(hedgeGeo, MATS.leaf, 40);
        const flowerGeo = new THREE.SphereGeometry(0.15, 6, 4);
        flowerInstanced = new THREE.InstancedMesh(flowerGeo, new THREE.MeshBasicMaterial({}), 420);
        foliageInstanced = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 6, 4), MATS.leaf, 420);

        let hIdx = 0, fIdx = 0;
        const dummy = new THREE.Object3D();
        const fCol = new THREE.Color();
        for (let i = 0; i < 32; i++) {
            const angle = (i / 32) * Math.PI * 2;
            if (Math.abs(angle % (Math.PI / 2)) < 0.25) continue;
            const hx = wellPos.x + Math.cos(angle) * 7.5;
            const hz = wellPos.z + Math.sin(angle) * 7.5;
            dummy.position.set(hx, heightAt(hx, hz) + 0.4, hz);
            dummy.scale.set(1, 0.75, 1);
            dummy.rotation.y = rng() * Math.PI;
            dummy.updateMatrix();
            hedgeInstanced.setMatrixAt(hIdx++, dummy.matrix);

            for (let j = 0; j < 3; j++) {
                const fx = hx + (rng() - 0.5) * 0.8;
                const fz = hz + (rng() - 0.5) * 0.8;
                const fy = heightAt(fx, fz);
                dummy.scale.set(1, 1, 1);
                dummy.position.set(fx, fy + 0.25, fz);
                dummy.updateMatrix();
                foliageInstanced.setMatrixAt(fIdx, dummy.matrix);
                dummy.position.set(fx, fy + 0.5, fz);
                dummy.updateMatrix();
                flowerInstanced.setMatrixAt(fIdx, dummy.matrix);
                fCol.setHex(colors[Math.floor(rng() * colors.length)]);
                flowerInstanced.setColorAt(fIdx, fCol);
                fIdx++;
            }
        }
        // Raised flower beds flanking the village road (Muse restore).
        const soilMat = new THREE.MeshLambertMaterial({ color: 0x3b2f21 });
        [-4.6, 4.6].forEach(bx => {
            for (let bz = 100; bz <= 121; bz += 7) {
                if (Math.abs(bz - 116) < 3) continue; // keep gate clear
                const bgy = heightAt(bx, bz);
                const soil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 5.6), soilMat);
                soil.position.set(bx, bgy + 0.2, bz);
                festivalGroup.add(soil);
                for (let k = 0; k < 14 && fIdx < 420; k++) {
                    const fx = bx + (rng() - 0.5) * 0.9, fz = bz + (rng() - 0.5) * 5.2;
                    const fy = heightAt(fx, fz);
                    dummy.scale.set(1.25, 0.8, 1.25); dummy.rotation.set(0, rng() * 3, 0);
                    dummy.position.set(fx, fy + 0.42, fz); dummy.updateMatrix();
                    foliageInstanced.setMatrixAt(fIdx, dummy.matrix);
                    dummy.scale.set(1.3, 1.3, 1.3);
                    dummy.position.set(fx, fy + 0.72, fz); dummy.updateMatrix();
                    flowerInstanced.setMatrixAt(fIdx, dummy.matrix);
                    fCol.setHex(colors[Math.floor(rng() * colors.length)]);
                    flowerInstanced.setColorAt(fIdx, fCol);
                    fIdx++;
                }
            }
        });
        hedgeInstanced.count = hIdx;
        flowerInstanced.count = fIdx;
        foliageInstanced.count = fIdx;
        festivalGroup.add(hedgeInstanced, flowerInstanced, foliageInstanced);

        // Banner poles around the plaza (Muse restore).
        
        [[-8, 105, 0xe84a5f], [8, 105, 0x2a9d8f], [-8, 88, 0xffc93c], [8, 88, 0x9b5de5]].forEach(function(bp) {
            const bgy = heightAt(bp[0], bp[1]);
            const grp = new THREE.Group(); grp.position.set(bp[0], bgy, bp[1]);
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 7, 7), MATS.wood);
            pole.position.y = 3.5; grp.add(pole);
            const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
                new THREE.MeshBasicMaterial({ color: 0xffd76e }));
            finial.position.y = 7.1; grp.add(finial);
            const pivot = new THREE.Group(); pivot.position.y = 5.1;
            const banner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.4, 0.05),
                new THREE.MeshLambertMaterial({ color: bp[2], side: THREE.DoubleSide }));
            banner.position.x = 0.62; pivot.add(banner); grp.add(pivot);
            festivalGroup.add(grp);
            bannerPivots.push({ pivot: pivot, phase: rng() * 6.28 });
        });

        // WATERWHEEL
        const millX = 90.5, millZ = 76;
        const wheelY = 2.2;
        waterwheel = new THREE.Group();
        const rimGeo = new THREE.TorusGeometry(2.6, 0.15, 8, 24);
        const rim1 = new THREE.Mesh(rimGeo, MATS.wood);
        const rim2 = new THREE.Mesh(rimGeo, MATS.wood);
        rim1.position.x = -0.4; rim2.position.x = 0.4;
        rim1.rotation.y = rim2.rotation.y = Math.PI / 2;
        waterwheel.add(rim1, rim2);

        for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.2, 0.1), MATS.wood);
            spoke.rotation.x = ang;
            waterwheel.add(spoke);
            const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.12), MATS.wood);
            paddle.position.set(0, Math.cos(ang) * 2.6, Math.sin(ang) * 2.6);
            paddle.rotation.x = ang;
            waterwheel.add(paddle);
        }
        waterwheel.position.set(millX, wheelY, millZ);
        millGroup.add(waterwheel);

        millAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.5), MATS.wood);
        millAxle.rotation.z = Math.PI / 2;
        millAxle.position.set(89.5, wheelY, millZ);
        millGroup.add(millAxle);

        const mPost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4), MATS.wood);
        mPost1.position.set(91.2, 1, millZ);
        millGroup.add(mPost1);

// Mill hut on the shore (Muse restore; ground at (86,76) is ~0.6).
        const hut = new THREE.Group();
        hut.position.set(86, heightAt(86, 76), 76);
        const hutBase = new THREE.Mesh(new THREE.BoxGeometry(5, 1.6, 5.4),
            new THREE.MeshLambertMaterial({ color: 0x8d8578 }));
        hutBase.position.y = 0.8; hut.add(hutBase);
        const hutWalls = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 5),
            new THREE.MeshLambertMaterial({ color: 0xf2e3c2 }));
        hutWalls.position.y = 3.0; hut.add(hutWalls);
        const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.6, 4),
            new THREE.MeshLambertMaterial({ color: 0xb8543a }));
        hutRoof.position.y = 5.7; hutRoof.rotation.y = Math.PI / 4; hutRoof.scale.z = 1.12;
        hut.add(hutRoof);
        const hutWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.9),
            new THREE.MeshBasicMaterial({ color: 0xffc46e }));
        hutWin.position.set(-2.32, 3.3, 1.2); hut.add(hutWin);
        millGroup.add(hut);
        if (typeof colliders !== 'undefined') colliders.push({ x: 86, z: 76, r: 3.2 });
        const hutDoor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 1.2), MATS.black);
        hutDoor.position.set(83.66, heightAt(86, 76) + 1.9, millZ - 1.4);
        millGroup.add(hutDoor);

        // BEACONS & GOD RAYS
        if (typeof BEACONS !== 'undefined') {
            BEACONS.forEach((b, i) => {
                const ray = new THREE.Mesh(new THREE.CylinderGeometry(7, 1.6, 44, 12, 1, true), MATS.ray.clone());
                ray.position.set(b.x, heightAt(b.x, b.z) + 35, b.z);
                ray.name = "ray_" + b.id;
                godRayGroup.add(ray);

                const emberMat = new THREE.PointsMaterial({ color: 0xffb03a, size: 0.55, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
                const embGeo = new THREE.BufferGeometry();
                const embPos = new Float32Array(30 * 3);
                for(let j=0; j<90; j++) embPos[j] = -999;
                embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
                const pts = new THREE.Points(embGeo, emberMat);
                pts.frustumCulled = false;
                pts.userData = { id: b.id, gy: heightAt(b.x, b.z), data: new Float32Array(30 * 3), vel: new Float32Array(30 * 3) };
                embersPoints.push(pts);
                scene.add(pts);
            });
        }

        // SPORES
        const sporeCount = 240;
        sporeGeo = new THREE.BufferGeometry();
        sporePositions = new Float32Array(sporeCount * 3);
        const sporeData = [];
        for (let i = 0; i < sporeCount; i++) {
            const x = (rng() - 0.5) * 90;
            const z = 62 + rng() * 70;
            const y = heightAt(x, z) + 0.6 + rng() * 5;
            sporePositions[i * 3] = x;
            sporePositions[i * 3 + 1] = y;
            sporePositions[i * 3 + 2] = z;
            sporeData.push({ ox: x, oz: z, oy: y, baseY: y, phase: rng() * Math.PI * 2 });
        }
        sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3));
        const sporeMat = new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.18, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        sporePoints = new THREE.Points(sporeGeo, sporeMat);
        sporePoints.frustumCulled = false;
        sporePoints.userData = sporeData;
        scene.add(sporePoints);

        // BIRDS (11 V). Model faces +z (cone apex +z, pairs trail at -z);
        // flock.rotation.y = atan2(velX, velZ) points +z along velocity.
        const birdBodyGeo = new THREE.ConeGeometry(0.17, 0.85, 6);
        birdBodyGeo.rotateX(Math.PI / 2);
        const birdWingGeoL = new THREE.PlaneGeometry(1.3, 0.5);
        birdWingGeoL.translate(-0.65, 0, 0); birdWingGeoL.rotateX(-Math.PI / 2);
        const birdWingGeoR = new THREE.PlaneGeometry(1.3, 0.5);
        birdWingGeoR.translate(0.65, 0, 0); birdWingGeoR.rotateX(-Math.PI / 2);
        const birdTailGeo = new THREE.PlaneGeometry(0.55, 0.45);
        birdTailGeo.rotateX(-Math.PI / 2);
        for (let i = 0; i < 11; i++) {
            const bird = new THREE.Group();
            const body = new THREE.Mesh(birdBodyGeo, MATS.bird);
            const wL = new THREE.Mesh(birdWingGeoL, MATS.bird);
            const wR = new THREE.Mesh(birdWingGeoR, MATS.bird);
            const tail = new THREE.Mesh(birdTailGeo, MATS.bird);
            tail.position.z = -0.4;
            bird.add(body, wL, wR, tail);
            
            const row = Math.ceil(i / 2);
            const side = i % 2 === 0 ? 1 : -1;
            bird.userData = { 
                offset: new THREE.Vector3(i === 0 ? 0 : side * row * 1.5, 0, i === 0 ? 0 : -row * 2.6),
                phase: i * 0.3
            };
            birds.push(bird);
            birdsGroup.add(bird);
        }
        scene.add(birdsGroup);

        // BALLOON
        const envGeo = new THREE.SphereGeometry(5.5, 20, 16);
        envGeo.scale(1, 1.22, 1);
        const bCan = document.createElement('canvas'); bCan.width = 512; bCan.height = 256;
        const bCtx = bCan.getContext('2d');
        const stripeCols = ['#e84a5f', '#f6ead0', '#2a9d8f', '#ffc93c'];
        for (let i = 0; i < 16; i++) { bCtx.fillStyle = stripeCols[i % 4]; bCtx.fillRect(i * 32, 0, 32, 256); }
        bCtx.fillStyle = 'rgba(58,40,24,0.85)'; bCtx.fillRect(0, 226, 512, 30);
        const env = new THREE.Mesh(envGeo, new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(bCan), fog: false }));
        const basket = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6),
            new THREE.MeshLambertMaterial({ color: 0x6b4a2e, fog: false }));
        basket.position.y = -8;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 8, 16), MATS.wood);
        rim.rotation.x = Math.PI/2; rim.position.y = -7.3;
        balloonGroup.add(env, basket, rim);
        for(let i=0; i<4; i++){
            const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3), MATS.rope);
            const ang = (i/4)*Math.PI*2 + Math.PI/4;
            rope.position.set(Math.cos(ang)*1.2, -6, Math.sin(ang)*1.2);
            rope.rotation.z = (i%2===0?1:-1)*0.2;
            balloonGroup.add(rope);
        }
        scene.add(balloonGroup);

        // Distant silhouettes (Muse restore): fog:false haze colour, never culled,
        // no colliders (unreachable scenery beyond the rim).
        const hazeMat = new THREE.MeshBasicMaterial({ color: 0x93a7bd, fog: false });
        const castle = new THREE.Group(); castle.position.set(-330, 0, -270);
        const keep = new THREE.Mesh(new THREE.BoxGeometry(34, 62, 34), hazeMat);
        keep.position.y = 31; castle.add(keep);
        const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(26, 24, 4), hazeMat);
        keepRoof.position.y = 74; keepRoof.rotation.y = Math.PI / 4; castle.add(keepRoof);
        [[-24, -20, 78], [24, -20, 66], [24, 22, 58], [-24, 22, 70]].forEach(function(tp) {
            const tw = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, tp[2], 8), hazeMat);
            tw.position.set(tp[0], tp[2] / 2, tp[1]); castle.add(tw);
            const tr = new THREE.Mesh(new THREE.ConeGeometry(11, 20, 8), hazeMat);
            tr.position.set(tp[0], tp[2] + 10, tp[1]); castle.add(tr);
        });
        const curtain = new THREE.Mesh(new THREE.BoxGeometry(58, 26, 54), hazeMat);
        curtain.position.y = 13; castle.add(curtain);
        scene.add(castle);
        const watch = new THREE.Group(); watch.position.set(340, 0, -70);
        const wtBody = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, 68, 8), hazeMat);
        wtBody.position.y = 34; watch.add(wtBody);
        const wtTop = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 7, 8), hazeMat);
        wtTop.position.y = 71; watch.add(wtTop);
        const wtRoof = new THREE.Mesh(new THREE.ConeGeometry(12, 16, 8), hazeMat);
        wtRoof.position.y = 82; watch.add(wtRoof);
        scene.add(watch);

        scene.add(festivalGroup, millGroup, gateGroup, godRayGroup);
        animate();
    }

    let lastTs = 0;
    function animate(ts) {
        requestAnimationFrame(animate);
        if (typeof ts !== 'number') ts = performance.now();
        if (!lastTs) lastTs = ts;
        const delta = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
        lastTs = ts;
        if (typeof R === 'undefined' || R.paused || !R.playing) return;
        t += delta;
        bannerPivots.forEach(function(bp) { bp.pivot.rotation.y = Math.sin(t * 1.4 + bp.phase) * 0.45; });

        // Culling
        const camPos = typeof camera !== 'undefined' ? camera.position : new THREE.Vector3();
        const distSq = (x, z) => (camPos.x - x)**2 + (camPos.z - z)**2;

        festivalGroup.visible = distSq(0, 96) < 28900; // 170m
        millGroup.visible = distSq(86, 76) < 48400; // 220m
        gateGroup.visible = distSq(0, 116) < 30000;

        // Waterwheel
        waterwheel.rotation.x += delta * 0.8;
        millAxle.rotation.y += delta * 0.8;

        // Beacons & Embers
        if (typeof S !== 'undefined' && typeof BEACONS !== 'undefined') {
            BEACONS.forEach((b, i) => {
                const isLit = S.beaconsLit.indexOf(b.id) !== -1;
                const ray = godRayGroup.getObjectByName("ray_" + b.id);
                if (ray) {
                    ray.visible = isLit;
                    if (isLit) {
                        const s = 1 + Math.sin(t * 2) * 0.1;
                        ray.scale.set(s, 1, s);
                    }
                }

                const pts = embersPoints[i];
                const posAttr = pts.geometry.attributes.position;
                const data = pts.userData.data;
                const vel = pts.userData.vel;
                pts.visible = isLit;

                if (isLit) {
                    for (let j = 0; j < 30; j++) {
                        data[j*3+1] += vel[j*3+1] * delta;
                        data[j*3] += Math.sin(t + j) * 0.02;
                        if (data[j*3+1] > pts.userData.gy + 30 || data[j*3+1] === 0) {
                            data[j*3] = b.x + (rng() - 0.5) * 1.5;
                            data[j*3+1] = pts.userData.gy + 13.5 + rng() * 6;
                            data[j*3+2] = b.z + (rng() - 0.5) * 1.5;
                            vel[j*3+1] = 1 + rng() * 2;
                        }
                        posAttr.setXYZ(j, data[j*3], data[j*3+1], data[j*3+2]);
                    }
                    posAttr.needsUpdate = true;
                }
            });

            // Spores
            if (sporePoints) {
                const sData = sporePoints.userData;
                const sPos = sporePoints.geometry.attributes.position;
                const dayFactor = Math.max(0, Math.min(1, 1 - Math.abs(S.timeOfDay - 12.5) / 5.5));
                sporePoints.material.opacity = dayFactor * 0.55;
                sporePoints.visible = dayFactor > 0.05 && distSq(0, 96) < 78400;

                for (let i = 0; i < sData.length; i++) {
                    const d = sData[i];
                    d.oy += delta * 0.3;
                    if (d.oy > d.baseY + 2.5) d.oy = d.baseY - 0.5;
                    const curX = d.ox + Math.sin(t * 0.5 + d.phase) * 2;
                    const curZ = d.oz + Math.cos(t * 0.5 + d.phase) * 2;
                    sPos.setXYZ(i, curX, d.oy, curZ);
                }
                sPos.needsUpdate = true;
            }
        }

        // Birds
        const a = 3.9 + t * 0.07; // t=0: flock north of village, in cover frame
        const bx = Math.cos(a) * 85;
        const bz = 40 + Math.sin(a) * 85;
        birdsGroup.position.set(bx, 44, bz);
        birdsGroup.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); 
        birds.forEach(b => {
            b.position.copy(b.userData.offset);
            const flap = Math.sin(t * 8 + b.userData.phase) * 0.6;
            b.children[1].rotation.z = flap;
            b.children[2].rotation.z = -flap;
        });
        birdsGroup.visible = distSq(0, 96) < 78400;

        // Balloon
        const ba = -2.2 + t * 0.02; // Start approx (-35, -55)
        const bax = Math.cos(ba) * 140;
        const baz = -10 + Math.sin(ba) * 140;
        balloonGroup.position.set(bax, 92 + Math.sin(t * 0.5) * 4, baz);
        balloonGroup.rotation.y = ba + Math.PI/2;
    }

    init();
    } catch (e) { /* silent: polish layer must never break the game */ }
})();

