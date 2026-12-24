/**
 * Gemini-authored living-world layer (v1.5)
 * Comprehensive Merge: Fixed hierarchy, instancing counts, collider logic, and atmospheric depth.
 */
'use strict';

(function() {
    try {
        if (typeof THREE === 'undefined' || !scene || !S) return;

        const G = {
            npc: [], critters: [], butterflies: [], props: [], 
            vfx: { rings: [], flashes: [], pollen: [], mist: [] },
            instances: {}, lastTime: performance.now(), 
            rng: (typeof rng === 'function') ? rng : Math.random,
            prevHp: new WeakMap(),
            matCache: {}
        };

        const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
        const getH = (x, z) => (typeof heightAt === 'function') ? heightAt(x, z) : 0;
        const dist = (x1, z1, x2, z2) => Math.hypot(x2 - x1, z2 - z1);
        const lerpA = (a, b, t) => {
            let d = b - a;
            while (d < -Math.PI) d += Math.PI * 2;
            while (d > Math.PI) d -= Math.PI * 2;
            return a + d * t;
        };

        const getMat = (color, emissive = 0, opacity = 1) => {
            const key = `${color}_${emissive}_${opacity}`;
            if (!G.matCache[key]) {
                G.matCache[key] = new THREE.MeshLambertMaterial({ 
                    color, emissive, transparent: opacity < 1, opacity, side: THREE.DoubleSide 
                });
            }
            return G.matCache[key];
        };

        const box = (w, h, d, c, x=0, y=0, z=0) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? getMat(c) : c);
            m.position.set(x, y, z); return m;
        };
        const cyl = (rt, rb, h, c, x=0, y=0, z=0, s=6) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), typeof c === 'number' ? getMat(c) : c);
            m.position.set(x, y, z); return m;
        };
        const pushCol = (x, z, r) => { if (typeof colliders !== 'undefined') colliders.push({ x, z, r }); };

        // --- WORLD OBJECTS ---
        const createSign = (x, z, text, rot) => {
            const g = new THREE.Group();
            g.add(cyl(0.06, 0.06, 1.8, 0x554433, 0, 0.9, 0));
            const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 64;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#665544'; ctx.fillRect(0,0,128,64);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold ' + (text.length > 9 ? 15 : 20) + 'px serif'; ctx.textAlign = 'center';
            ctx.fillText(text, 64, 40);
            const board = box(0.9, 0.45, 0.06, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }), 0, 1.6, 0.05);
            g.add(board); g.position.set(x, getH(x,z), z); g.rotation.y = rot;
            scene.add(g); pushCol(x, z, 0.3);
        };

        const createBanners = (x1, z1, x2, z2) => {
            const midX = (x1+x2)/2, midZ = (z1+z2)/2, g = new THREE.Group();
            g.add(cyl(0.08, 0.08, 4, 0x443322, x1-midX, 2, z1-midZ));
            g.add(cyl(0.08, 0.08, 4, 0x443322, x2-midX, 2, z2-midZ));
            const count = 7, swayArr = [];
            for(let i=1; i<count; i++){
                const t = i/count, tx = (x1-midX) + (x2-x1)*t, tz = (z1-midZ) + (z2-z1)*t;
                const b = box(0.5, 0.7, 0.02, [0xaa3333, 0xdddddd, 0x3344aa][i%3], tx, 3.4, tz);
                b.rotation.y = Math.atan2(x2-x1, z2-z1);
                g.add(b); swayArr.push(b);
            }
            g.position.set(midX, getH(midX, midZ), midZ);
            g.userData.sway = swayArr; scene.add(g); G.props.push(g);
        };

        const setupInstances = () => {
            const gGeo = new THREE.ConeGeometry(0.05, 0.6, 3).translate(0, 0.3, 0);
            const fHeadGeo = new THREE.SphereGeometry(0.12, 4, 4);
            const fStemGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.4).translate(0, 0.2, 0);
            
            G.instances.grass = new THREE.InstancedMesh(gGeo, getMat(0x4a773c), 1200);
            G.instances.fHeads = new THREE.InstancedMesh(fHeadGeo, getMat(0xffffff), 400);
            G.instances.fStems = new THREE.InstancedMesh(fStemGeo, getMat(0x335522), 400);
            
            const dummy = new THREE.Object3D(), areas = [{x:0, z:96, r:40}, {x:-6, z:6, r:40}];
            let gi=0, fi=0;
            areas.forEach(a => {
                for(let i=0; i<600; i++){
                    const x = a.x + (G.rng()-0.5)*a.r*2, z = a.z + (G.rng()-0.5)*a.r*2, y = getH(x,z);
                    if (y < 0.8) continue;
                    dummy.position.set(x, y, z); dummy.rotation.y = G.rng()*6; dummy.scale.setScalar(0.6+G.rng()*0.8);
                    dummy.updateMatrix(); G.instances.grass.setMatrixAt(gi++, dummy.matrix);
                    if (G.rng() > 0.8 && fi < 400) {
                        dummy.scale.setScalar(1); dummy.updateMatrix();
                        G.instances.fStems.setMatrixAt(fi, dummy.matrix);
                        dummy.position.y += 0.35; dummy.updateMatrix();
                        G.instances.fHeads.setMatrixAt(fi, dummy.matrix);
                        G.instances.fHeads.setColorAt(fi++, new THREE.Color([0xffffff, 0xffea00, 0xff77aa, 0xaa77ff][Math.floor(G.rng()*4)]));
                    }
                }
            });
            G.instances.grass.count = gi; G.instances.fHeads.count = fi; G.instances.fStems.count = fi;
            [G.instances.grass, G.instances.fHeads, G.instances.fStems].forEach(m => {
                m.instanceMatrix.needsUpdate = true; if(m.instanceColor) m.instanceColor.needsUpdate = true;
                scene.add(m);
            });
        };

        const createStall = (x, z, r) => {
            const g = new THREE.Group();
            g.add(box(2.2, 0.1, 1.2, 0x554433, 0, 0.9, 0)); // Table
            [[-1,-0.5],[1,-0.5],[-1,0.5],[1,0.5]].forEach(p => g.add(box(0.1, 2.4, 0.1, 0x443322, p[0], 1.2, p[1]))); // Posts
            for(let i=0;i<8;i++){ const slat = box(0.32, 0.05, 1.7, i%2?0xaa3333:0xf2e8d2, -1.12+i*0.32, 2.42, 0); slat.rotation.x = 0.2; g.add(slat); } // striped awning (Muse fix)
            g.add(box(0.4,0.3,0.4,0x887766,-0.5,1.1,0.2)); g.add(box(0.35,0.25,0.35,0xb07a3a,0,1.08,-0.25));
            g.add(box(0.4, 0.3, 0.4, 0x665544, 0.5, 1.1, 0)); // Crate
            g.position.set(x, getH(x,z), z); g.rotation.y = r; scene.add(g); pushCol(x,z,1.4);
        };

        // --- ENTITIES ---
        const spawnVillager = (x, z) => {
            if (typeof makePerson !== 'function') return;
            const isChild = G.rng() > 0.8;
const p = makePerson({ // Muse fix: hats/cloaks so villagers are not bald mannequins
                skin: [0xdbac69, 0x8d5524, 0xc68642][Math.floor(G.rng()*3)],
                color: [0x445588, 0x885544, 0x557755, 0x774477][Math.floor(G.rng()*4)],
                hat: ['hood','cap','hair'][Math.floor(G.rng()*3)],
                cloak: G.rng() > 0.55 ? [0x96402e,0x3a6b5a,0x5a4632][Math.floor(G.rng()*3)] : null
            });
            if (typeof blobShadow === 'function') p.add(blobShadow(0.75));
            p.scale.setScalar(isChild ? 0.65 : 0.9 + G.rng()*0.2);
            Object.assign(p.userData, { home: V3(x,0,z), state: 'idle', timer: G.rng()*5, vel: V3(0,0,0), kind: 'npc' });
            p.position.set(x, getH(x,z), z); scene.add(p); G.npc.push(p);
        };

        const spawnSheep = (x, z) => {
            const g = new THREE.Group();
            g.add(box(0.7, 0.6, 1.0, 0xeeeeee, 0, 0.45, 0));
            const h = box(0.35, 0.35, 0.4, 0xdddddd, 0, 0.7, 0.45); g.add(h);
            Object.assign(g.userData, { home: V3(x,0,z), state: 'idle', timer: 2, vel: V3(0,0,0), kind: 'sheep', head: h });
            g.position.set(x, getH(x,z), z); scene.add(g); G.critters.push(g);
        };

        const spawnChicken = (x, z) => {
            const g = new THREE.Group();
            g.add(box(0.25, 0.25, 0.35, 0xffffff, 0, 0.2, 0));
            const h = box(0.12, 0.15, 0.12, 0xffffff, 0, 0.35, 0.15); g.add(h);
            Object.assign(g.userData, { home: V3(x,0,z), state: 'idle', timer: 1, vel: V3(0,0,0), kind: 'chicken', head: h });
            g.position.set(x, getH(x,z), z); scene.add(g); G.critters.push(g);
        };

        const initWorld = () => {
            setupInstances();
            createStall(7, 92, -0.4); createStall(-7, 105, 2.8);
            for(let i=0; i<6; i++) {
                const x = (i%2?5:-5), z = 75+i*13, y = getH(x,z), g = new THREE.Group();
                g.add(cyl(0.08, 0.1, 3.5, 0x222222, 0, 1.75, 0));
                const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), getMat(0xffcc44, 0xffaa00));
                bulb.position.y = 3.3; g.add(bulb); g.position.set(x, y, z);
                g.userData = { kind: 'lantern', bulb }; scene.add(g); G.props.push(g); pushCol(x, z, 0.35);
            }
            for(let i=0; i<10; i++){
                const fz = 70+i*6, fx = 8, fy = getH(fx, fz), g = new THREE.Group();
                g.add(box(0.2, 1.2, 0.2, 0x554433, 0, 0.6, 0));
                g.add(box(0.1, 0.1, 6, 0x554433, 0, 0.5, 3), box(0.1, 0.1, 6, 0x554433, 0, 0.9, 3));
                g.position.set(fx, fy, fz); scene.add(g);
            }
            for(let i=0; i<14; i++) spawnVillager((G.rng()-0.5)*15, 80+G.rng()*40);
            for(let i=0; i<6; i++) spawnSheep(-18+G.rng()*10, 20+G.rng()*20);
            for(let i=0; i<4; i++) spawnChicken(G.rng()*10, 80+G.rng()*10);
            
            createSign(2, 64, "Sunmeadow", 0); 
            createSign(30, 84, "Mirror Lake", 1.5);
            createSign(-28, 86, "Pinewhisper", -1.5);
            createBanners(-6, 88, 6, 88);
            for(let i=0;i<4;i++){ const hx=-14+i*4, hz=26+(i%2)*5; const bale=cyl(0.55,0.55,1.2,0xd2b48c,hx,getH(hx,hz)+0.55,hz,10); bale.rotation.z=Math.PI/2; scene.add(bale); } // hay bales (Muse fix)

            // VFX
            for(let i=0; i<15; i++) {
                const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 24).rotateX(Math.PI/2), getMat(0xff3300, 0, 0.5));
                r.visible = false; scene.add(r); G.vfx.rings.push(r);
                const f = new THREE.Mesh(new THREE.CircleGeometry(0.8, 12).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.8,side:THREE.DoubleSide,depthWrite:false})); // Muse fix: own material so opacity animates
                f.visible = false; f.userData = { t: 0 }; scene.add(f); G.vfx.flashes.push(f);
            }
            for(let i=0; i<20; i++) {
                const px = G.rng()*60-30, pz = 70+G.rng()*60, py = getH(px,pz)+2;
                const p = box(0.1, 0.1, 0.1, getMat(0xffffaa, 0, 0.6), px, py, pz);
                p.userData = { base: V3(px, py, pz), phase: G.rng()*10 };
                scene.add(p); G.vfx.pollen.push(p);
            }
            for(let i=0; i<8; i++) {
                const mx = -160 + G.rng()*40, mz = -90 + G.rng()*40;
                const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI/2), getMat(0xffffff, 0, 0.2));
                m.position.set(mx, getH(mx, mz)+0.6, mz); m.userData = { base: V3(mx, m.position.y, mz) };
                scene.add(m); G.vfx.mist.push(m);
            }
            for(let i=0; i<10; i++) {
                const b = new THREE.Group(), wL = box(0.2, 0.01, 0.15, 0xffcc00, -0.1, 0, 0), wR = box(0.2, 0.01, 0.15, 0xffcc00, 0.1, 0, 0);
                b.add(wL, wR); const bx = G.rng()*40-20, bz = G.rng()*40+20;
                b.userData = { home: V3(bx, getH(bx,bz)+1.5, bz), phase: G.rng()*10, wings: [wL, wR] };
                scene.add(b); G.butterflies.push(b);
            }
            // Beacons
            if (typeof BEACONS !== 'undefined') {
                BEACONS.forEach(b => {
                    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 26, 8, 1, true), getMat(0xffffff, 0, 0.08));
                    ray.position.set(b.x, getH(b.x, b.z)+13, b.z); scene.add(ray);
                });
            }
        };

        const update = () => {
            requestAnimationFrame(update);
            if (typeof R !== 'undefined' && (R.paused || !R.playing)) return;
            const now = performance.now(), dt = Math.min((now - G.lastTime)/1000, 0.1), time = now*0.001;
            G.lastTime = now;
            const px = S.x, pz = S.z, isDay = S.timeOfDay > 6 && S.timeOfDay < 18;

            const updateEntity = (m) => {
                const ud = m.userData, d = dist(m.position.x, m.position.z, px, pz);
                if (d > 100) { m.visible = false; return; } m.visible = true;
                ud.timer -= dt;
                if (ud.timer <= 0) {
                    const r = G.rng();
                    ud.state = r > 0.5 ? 'walk' : (ud.kind === 'npc' ? 'idle' : (ud.kind === 'chicken' ? 'peck' : 'graze'));
                    ud.timer = 1.5 + G.rng()*4;
                    const a = G.rng()*Math.PI*2; ud.vel.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(ud.state === 'walk' ? 1 : 0);
                }
                if (ud.state === 'walk') {
                    const nx = m.position.x + ud.vel.x*dt, nz = m.position.z + ud.vel.z*dt, h = getH(nx, nz);
                    const leash = ud.kind === 'npc' ? 26 : 14;
                    if (h < 0.85 || dist(nx, nz, ud.home.x, ud.home.z) > leash) ud.vel.multiplyScalar(-1);
                    else { m.position.set(nx, h, nz); m.rotation.y = lerpA(m.rotation.y, Math.atan2(ud.vel.x, ud.vel.z), 0.1); }
                    if (ud.kind === 'npc') animateWalk(m, 1.8, time);
                } else if (d < 5 && ud.kind === 'npc') {
                    m.rotation.y = lerpA(m.rotation.y, Math.atan2(px - m.position.x, pz - m.position.z), 0.1);
                }
                if (ud.head) {
                    const act = (ud.state === 'graze' || ud.state === 'peck');
                    ud.head.rotation.x = lerpA(ud.head.rotation.x, act ? 0.9 + Math.sin(time*6)*0.4 : 0, 0.1);
                    if (ud.kind === 'sheep') ud.head.position.y = lerpA(ud.head.position.y, act ? 0.45 : 0.7, 0.1);
                }
            };
            G.npc.forEach(updateEntity); G.critters.forEach(updateEntity);

            G.butterflies.forEach(b => {
                const ud = b.userData;
                b.position.set(ud.home.x + Math.sin(time*0.6+ud.phase)*5, ud.home.y + Math.sin(time*2+ud.phase)*0.5, ud.home.z + Math.cos(time*0.7+ud.phase)*5);
                ud.wings[0].rotation.z = Math.sin(time*22)*1.2; ud.wings[1].rotation.z = -Math.sin(time*22)*1.2;
            });

            G.props.forEach(p => {
                if(p.userData.kind === 'lantern') p.userData.bulb.material.emissiveIntensity = isDay ? 0 : 1.5;
                if(p.userData.sway) p.userData.sway.forEach((b,i) => b.rotation.x = Math.sin(time*1.2+i)*0.15);
            });

            G.vfx.pollen.forEach(p => { 
                p.position.x += Math.sin(time*0.5 + p.userData.phase)*0.4*dt;
                p.position.y = p.userData.base.y + Math.sin(time + p.userData.phase)*0.3;
                if (dist(p.position.x, p.position.z, p.userData.base.x, p.userData.base.z) > 25) p.position.x = p.userData.base.x;
            });

            G.vfx.mist.forEach(m => {
                m.position.x += dt * 0.2; m.rotation.z += dt * 0.05;
                if (m.position.x > m.userData.base.x + 20) m.position.x = m.userData.base.x - 20;
            });

            let rIdx = 0, fIdx = 0;
            if (typeof enemies !== 'undefined') {
                enemies.forEach(en => {
                    if (en.dead || dist(en.x, en.z, px, pz) > 50) return;
                    if (rIdx < G.vfx.rings.length) {
                        const r = G.vfx.rings[rIdx++]; r.visible = true;
                        r.position.set(en.x, getH(en.x, en.z)+0.15, en.z); r.scale.setScalar(1.2+Math.sin(time*4)*0.1);
                    }
                    const lastH = G.prevHp.get(en) || en.hp;
                    if (en.hp < lastH && fIdx < G.vfx.flashes.length) {
                        const f = G.vfx.flashes[fIdx++]; f.visible = true; f.userData.t = 0.3;
                        f.position.set(en.x, getH(en.x, en.z)+0.2, en.z);
                    }
                    G.prevHp.set(en, en.hp);
                });
            }
            while(rIdx < G.vfx.rings.length) G.vfx.rings[rIdx++].visible = false;
            G.vfx.flashes.forEach(f => { if(f.userData.t > 0){ f.userData.t -= dt; f.scale.setScalar(1.6-f.userData.t*2); f.material.opacity = Math.max(0, f.userData.t/0.3)*0.8; } else f.visible = false; });
        };

        initWorld(); update();
    } catch (e) { console.error("World Error", e); }
})();
