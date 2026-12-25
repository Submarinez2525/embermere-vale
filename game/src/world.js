// Embermere Vale — the world itself: analytic terrain with five biomes,
// roads that stitch the regions together, and every landmark a traveller
// navigates by. Deterministic: the same seed grows the same vale.
'use strict';
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry(20261224);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (x1, z1, x2, z2) => Math.hypot(x1 - x2, z1 - z2);
function gauss(x, z, cx, cz, r, h) { const d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); return h * Math.exp(-d2); }
function noise2(x, z) {
  return Math.sin(x * 0.021 + z * 0.013) * 1.6 + Math.sin(x * 0.055 - z * 0.041) * 0.8 + Math.sin((x + z) * 0.11) * 0.35;
}
// Analytic ground height — placement, physics and the map all agree on it.
function heightAt(x, z) {
  let h = 2.2 + noise2(x, z);
  h += gauss(x, z, -64, -196, 95, 46);          // Frostcrown Peak
  h += gauss(x, z, -150, -170, 70, 20);        // western shoulder
  h += gauss(x, z, 210, -60, 80, 14);          // eastern ridge
  h += gauss(x, z, -215, 90, 75, 12);          // forest hills
  h -= gauss(x, z, 150, 48, 62, 9.5);          // Mirror Lake basin
  h -= gauss(x, z, -168, -96, 58, 4.2);        // Lantern Marsh dip
  const desert = clamp((x - 70) / 90, 0, 1) * clamp((-z - 40) / 80, 0, 1);
  h += desert * (Math.sin(x * 0.09 + z * 0.05) * 1.8 + 2.5);   // dunes
  const villageFlat = clamp(1 - dist2(x, z, 0, 96) / 62, 0, 1);
  h = lerp(h, 3.1, villageFlat * 0.92);        // village terrace
  const courtFlat = clamp(1 - dist2(x, z, 150, -128) / 46, 0, 1);
  h = lerp(h, 6.4, courtFlat * 0.9);           // ruined court plateau
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > 238) h += (edge - 238) * 0.55;    // rim mountains keep you in
  return h;
}
const WATER_Y = 0.4;
function biomeAt(x, z, h) {
  if (h < WATER_Y + 0.55 && dist2(x, z, 150, 48) < 85) return 'sand';
  if (h > 24) return 'snow';
  if (h > 15) return 'rock';
  const desert = clamp((x - 70) / 90, 0, 1) * clamp((-z - 40) / 80, 0, 1);
  if (desert > 0.45) return 'desert';
  if (dist2(x, z, -168, -96) < 62) return 'marsh';
  if (dist2(x, z, -148, 26) < 92) return 'forest';
  return 'meadow';
}
const BIOME_COLORS = {
  meadow: new THREE.Color(0x3d6b32), forest: new THREE.Color(0x254a29),
  sand: new THREE.Color(0xdcc491), desert: new THREE.Color(0xcfa15e),
  snow: new THREE.Color(0xeef3f8), rock: new THREE.Color(0x7e8288),
  marsh: new THREE.Color(0x40604a),
};
// Roads: polylines the route ribbon and the map both draw.
const ROADS = [
  [[0, 140], [0, 96], [-6, 52], [-30, 30], [-70, 34], [-104, 44], [-132, 22], [-150, -6]],      // village -> pine
  [[0, 96], [34, 78], [64, 52], [88, 62], [104, 64], [118, 86]],                                 // village -> lake
  [[-6, 52], [-14, 6], [-26, -44], [-36, -92], [-40, -132], [-54, -168], [-64, -196]],           // meadow -> frost
  [[64, 52], [86, 8], [104, -38], [118, -80], [118, -104], [140, -118], [150, -128], [172, -152], [186, -176]], // lake -> dunes
  [[-104, 44], [-128, -6], [-146, -48], [-150, -72]],                                            // pine -> marsh
  [[0, 140], [6, 180], [0, 220]],                                                                // south gate road
];
const colliders = [];   // {x,z,r} circles the player and horse cannot enter
const interactables = []; // filled by world + entities: {x,z,r,label,action,data}
const pickups = [];     // gatherables {mesh,x,z,kind,taken}
const beacons3d = {};   // id -> {group, flame, light, beam}
const campfires = [];
let windmillBlades = null, waterMesh = null;
const animatedProps = [];

const _matCache = {}, _geoCache = {};
function mat(color, rough) {
  if (!_matCache[color]) _matCache[color] = new THREE.MeshLambertMaterial({ color });
  return _matCache[color];
}
// Procedural canvas textures: detail without a single downloaded asset.
function canvasTexture(size, draw, repeat) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (repeat) tex.repeat.set(repeat, repeat);
  tex.anisotropy = 2;
  return tex;
}
const TEX = {};
function buildTextures() {
  if (TEX.ground) return TEX;
  const trng = mulberry(777);
  TEX.ground = canvasTexture(256, (c, n) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 5200; i++) {
      const g = 205 + trng() * 50 | 0;
      c.fillStyle = 'rgb(' + (g - 38) + ',' + g + ',' + (g - 52) + ')';
      c.fillRect(trng() * n, trng() * n, 2, 3 + trng() * 5);
    }
    for (let i = 0; i < 110; i++) {
      c.fillStyle = 'rgba(120,96,58,' + (0.04 + trng() * 0.1) + ')';
      c.beginPath(); c.arc(trng() * n, trng() * n, 2 + trng() * 7, 0, 7); c.fill();
    }
  }, 90);
  TEX.road = canvasTexture(256, (c, n) => {
    c.fillStyle = '#a37c4f'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = 'rgba(' + (105 + trng() * 55 | 0) + ',' + (80 + trng() * 42 | 0) + ',46,' + (0.14 + trng() * 0.3) + ')';
      c.beginPath(); c.arc(trng() * n, trng() * n, 1 + trng() * 2.6, 0, 7); c.fill();
    }
    c.fillStyle = 'rgba(70,50,28,0.28)';
    c.fillRect(n * 0.16, 0, n * 0.09, n); c.fillRect(n * 0.75, 0, n * 0.09, n); // wheel ruts
  }, 1);
  TEX.wood = canvasTexture(256, (c, n) => {
    c.fillStyle = '#8a6844'; c.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 36) {
      c.fillStyle = 'rgba(60,40,20,0.55)'; c.fillRect(x, 0, 3, n);
      for (let i = 0; i < 26; i++) {
        c.strokeStyle = 'rgba(70,48,24,' + (0.15 + trng() * 0.3) + ')';
        c.beginPath(); const gx = x + 4 + trng() * 30;
        c.moveTo(gx, 0); c.bezierCurveTo(gx + 3, n * 0.3, gx - 3, n * 0.6, gx + 2, n); c.stroke();
      }
    }
  }, 1);
  TEX.plaster = canvasTexture(256, (c, n) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = 'rgba(150,128,96,' + (0.05 + trng() * 0.16) + ')';
      c.beginPath(); c.arc(trng() * n, trng() * n, 1 + trng() * 6, 0, 7); c.fill();
    }
  }, 1);
  TEX.roof = canvasTexture(256, (c, n) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 30) {
      c.fillStyle = 'rgba(40,22,14,0.5)'; c.fillRect(0, y + 24, n, 6);
      for (let x = (y / 30 % 2) * 22; x < n; x += 44) c.fillRect(x, y, 3, 30);
      c.fillStyle = 'rgba(255,235,210,0.18)'; c.fillRect(0, y, n, 5);
    }
  }, 2);
  TEX.stone = canvasTexture(256, (c, n) => {
    c.fillStyle = '#9a968c'; c.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 42) for (let x = -30; x < n; x += 64) {
      const ox = x + (y / 42 % 2) * 32;
      c.fillStyle = 'rgb(' + (138 + trng() * 36 | 0) + ',' + (132 + trng() * 30 | 0) + ',' + (118 + trng() * 26 | 0) + ')';
      c.fillRect(ox + 3, y + 3, 58, 36);
    }
  }, 2);
  return TEX;
}
function box(w, h, d, color, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cone(r, h, color, x, y, z, seg) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 7), mat(color));
  m.position.set(x, y, z); m.castShadow = true; return m;
}
function cyl(rt, rb, h, color, x, y, z, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 9), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}

function buildTerrain(scene) {
  const SEG = 112, SIZE = WORLD_SIZE + 160;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const biome = biomeAt(x, z, h);
    c.copy(BIOME_COLORS[biome]);
    // v1.4 patchwork meadow: dry straw patches break up the flat green.
    if (biome === 'meadow' || biome === 'forest') {
      const patch = Math.sin(x * 0.045 + 1.7) * Math.cos(z * 0.052 - 0.6) + Math.sin((x + z) * 0.021);
      if (patch > 0.85) c.lerp(new THREE.Color(0xb7a45e), Math.min(0.45, (patch - 0.85) * 0.8));
      else if (patch < -1.05) c.lerp(new THREE.Color(0x2e5d33), Math.min(0.4, (-patch - 1.05) * 0.7));
    }
    const v = 0.85 + 0.26 * ((Math.sin(x * 0.34 + 2) * Math.cos(z * 0.29) + Math.sin(x * 0.07 - z * 0.11) + 2) / 4);
    colors[i * 3] = c.r * v; colors[i * 3 + 1] = c.g * v; colors[i * 3 + 2] = c.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  buildTextures();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: TEX.ground }));
  ground.receiveShadow = true;
  scene.add(ground);
  waterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(88, 40),
    new THREE.MeshPhongMaterial({ color: 0x1f6f9e, transparent: true, opacity: 0.82, shininess: 220, specular: 0xbfe6ff }));
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(150, WATER_Y, 48);
  scene.add(waterMesh);
  const marshWater = waterMesh.clone();
  marshWater.scale.setScalar(0.62); marshWater.position.set(-168, 0.15, -96);
  marshWater.material = waterMesh.material.clone(); marshWater.material.color.set(0x2e6b5c);
  scene.add(marshWater);
  const foam = new THREE.Mesh(new THREE.RingGeometry(80, 88, 44),
    new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(150, WATER_Y + 0.06, 48); scene.add(foam);
}
function buildRoads(scene) {
  buildTextures();
  const roadMat = new THREE.MeshLambertMaterial({ map: TEX.road, side: THREE.DoubleSide });
  const roadEdgeMat = new THREE.MeshLambertMaterial({ color: 0x6e5636, side: THREE.DoubleSide });
  for (const road of ROADS) {
    const pts = [];
    for (let i = 0; i < road.length - 1; i++) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const steps = Math.max(2, Math.ceil(dist2(x1, z1, x2, z2) / 4));
      for (let s = 0; s < steps; s++) pts.push([lerp(x1, x2, s / steps), lerp(z1, z2, s / steps)]);
    }
    pts.push(road[road.length - 1]);
    const verts = [], idx = [];
    pts.forEach(([x, z], i) => {
      const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)], [px, pz] = pts[Math.max(i - 1, 0)];
      let dx = nx - px, dz = nz - pz; const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      const w = 3.3;
      verts.push(x - dz * w, heightAt(x - dz * w, z + dx * w) + 0.34, z + dx * w);
      verts.push(x + dz * w, heightAt(x + dz * w, z - dx * w) + 0.34, z - dx * w);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const uvs = [];
    pts.forEach((pt, i) => { uvs.push(0, i * 0.34, 1, i * 0.34); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const edge = new THREE.Mesh(g, roadEdgeMat);
    edge.scale.set(1, 1, 1); edge.position.y = -0.07; edge.receiveShadow = true; scene.add(edge);
    const m = new THREE.Mesh(g, roadMat); m.receiveShadow = true; scene.add(m);
  }
}
function scatter(scene, geo, material, count, place) {
  const inst = new THREE.InstancedMesh(geo, material, count);
  const dummy = new THREE.Object3D(); let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 30) {
    const p = place();
    if (!p) continue;
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
    dummy.scale.setScalar(p.s || 1);
    if (p.sy) dummy.scale.y = p.sy;
    dummy.updateMatrix();
    inst.setMatrixAt(placed++, dummy.matrix);
  }
  inst.count = placed; inst.castShadow = false; inst.receiveShadow = true;
  scene.add(inst);
  return inst;
}
function randomInZone(cx, cz, r) { const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * r; return [cx + Math.cos(a) * d, cz + Math.sin(a) * d]; }
function clearOfRoads(x, z, pad) {
  for (const road of ROADS) for (const [rx, rz] of road) if (dist2(x, z, rx, rz) < (pad || 7)) return false;
  return dist2(x, z, 0, 96) > 52 && dist2(x, z, 150, -128) > 30;
}
function buildVegetation(scene) {
  // Pines: instanced trunks + two canopy cones sharing placements.
  const pineSpots = [];
  let guard = 0;
  while (pineSpots.length < 420 && guard++ < 9000) {
    const zone = rng();
    const [x, z] = zone < 0.55 ? randomInZone(-148, 26, 95) : zone < 0.75 ? randomInZone(-168, -96, 66)
      : zone < 0.9 ? randomInZone(-40, -120, 90) : randomInZone(-30, 30, 130);
    const h = heightAt(x, z);
    if (h < WATER_Y + 0.6 || h > 26 || !clearOfRoads(x, z)) continue;
    if (biomeAt(x, z, h) === 'desert') continue;
    pineSpots.push({ x, z, h, s: 0.8 + rng() * 0.9, ry: rng() * 6.28 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6);
  const canopyGeo = new THREE.ConeGeometry(1.9, 5.2, 7);
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(0x6b4a2e), pineSpots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, mat(0x23502b), pineSpots.length);
  const canopies2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 3.6, 7), mat(0x2d6036), pineSpots.length);
  const canopies3 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.8, 2.4, 7), mat(0x387243), pineSpots.length);
  const dummy = new THREE.Object3D();
  pineSpots.forEach((p, i) => {
    dummy.rotation.set(0, p.ry, 0); dummy.scale.setScalar(p.s);
    dummy.position.set(p.x, p.h + 1.2 * p.s, p.z); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, p.h + (2.4 + 2.4) * p.s, p.z); dummy.updateMatrix(); canopies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, p.h + (2.4 + 4.6) * p.s, p.z); dummy.updateMatrix(); canopies2.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, p.h + (2.4 + 6.4) * p.s, p.z); dummy.updateMatrix(); canopies3.setMatrixAt(i, dummy.matrix);
    if (p.s > 1.15) colliders.push({ x: p.x, z: p.z, r: 0.7 });
  });
  [trunks, canopies, canopies2, canopies3].forEach(m => { m.castShadow = true; scene.add(m); });
  // Round meadow trees.
  const leafSpots = [];
  guard = 0;
  while (leafSpots.length < 130 && guard++ < 5000) {
    const [x, z] = rng() < 0.6 ? randomInZone(-10, 30, 120) : randomInZone(90, 90, 80);
    const h = heightAt(x, z);
    if (h < WATER_Y + 0.6 || h > 14 || !clearOfRoads(x, z) || biomeAt(x, z, h) !== 'meadow') continue;
    leafSpots.push({ x, z, h, s: 0.9 + rng() * 0.8, ry: rng() * 6.28 });
  }
  const lTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 3, 6), mat(0x7a5636), leafSpots.length);
  const lCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 9, 7), mat(0x427a35), leafSpots.length);
  const lCrowns2 = new THREE.InstancedMesh(new THREE.SphereGeometry(1.7, 8, 6), mat(0x508a3e), leafSpots.length);
  leafSpots.forEach((p, i) => {
    dummy.rotation.set(0, p.ry, 0); dummy.scale.setScalar(p.s);
    dummy.position.set(p.x, p.h + 1.5 * p.s, p.z); dummy.updateMatrix(); lTrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, p.h + 4.4 * p.s, p.z); dummy.scale.set(p.s, p.s * 0.82, p.s); dummy.updateMatrix(); lCrowns.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x + 1.3 * p.s, p.h + 5.3 * p.s, p.z + 0.5 * p.s); dummy.scale.setScalar(p.s); dummy.updateMatrix(); lCrowns2.setMatrixAt(i, dummy.matrix);
    colliders.push({ x: p.x, z: p.z, r: 0.8 });
  });
  [lTrunks, lCrowns, lCrowns2].forEach(m => { m.castShadow = true; scene.add(m); });
  // Bushes with berry dots, instanced.
  scatter(scene, new THREE.SphereGeometry(0.95, 8, 6), mat(0x33682e), 190, () => {
    const [x, z] = randomInZone(-20, 30, 190); const h = heightAt(x, z);
    const b = biomeAt(x, z, h);
    if (h < WATER_Y + 0.5 || (b !== 'meadow' && b !== 'forest') || !clearOfRoads(x, z, 5)) return null;
    return { x, y: h + 0.55, z, s: 0.7 + rng() * 1.1, sy: 0.75, ry: rng() * 6.28 };
  });
  // Palms at the lake, cacti in the dunes, rocks everywhere, flowers.
  scatter(scene, new THREE.CylinderGeometry(0.18, 0.3, 4.6, 6), mat(0x8a6b42), 46, () => {
    const [x, z] = randomInZone(150, 48, 78); const h = heightAt(x, z);
    if (h < WATER_Y + 0.2 || h > 4.5) return null;
    return { x, y: h + 2.2, z, s: 0.8 + rng() * 0.5, rz: (rng() - 0.5) * 0.35, ry: rng() * 6.28 };
  });
  scatter(scene, new THREE.SphereGeometry(2.2, 7, 5), mat(0x3f9a52), 46, () => {
    const [x, z] = randomInZone(150, 48, 78); const h = heightAt(x, z);
    if (h < WATER_Y + 0.2 || h > 4.5) return null;
    return { x, y: h + 4.9, z, s: 0.8 + rng() * 0.5, sy: 0.4, ry: rng() * 6.28 };
  });
  scatter(scene, new THREE.CylinderGeometry(0.42, 0.5, 3.2, 7), mat(0x4a8a52), 90, () => {
    const [x, z] = randomInZone(165, -140, 95); const h = heightAt(x, z);
    if (biomeAt(x, z, h) !== 'desert' || !clearOfRoads(x, z, 6)) return null;
    return { x, y: h + 1.5, z, s: 0.7 + rng() * 0.9, ry: rng() * 6.28 };
  });
  scatter(scene, new THREE.DodecahedronGeometry(1.1), mat(0x8d9096), 240, () => {
    const x = (rng() - 0.5) * 480, z = (rng() - 0.5) * 480; const h = heightAt(x, z);
    if (h < WATER_Y + 0.3 || !clearOfRoads(x, z, 5)) return null;
    return { x, y: h + 0.3, z, s: 0.4 + rng() * 1.7, ry: rng() * 6.28, rx: rng() * 3 };
  });
  const flowerColors = [0xffd76e, 0xff8ab0, 0xffffff, 0xb08aff];
  flowerColors.forEach(col => {
    scatter(scene, new THREE.SphereGeometry(0.17, 6, 5), mat(col), 110, () => {
      const [x, z] = randomInZone(-10, 40, 150); const h = heightAt(x, z);
      if (h < WATER_Y + 0.6 || biomeAt(x, z, h) !== 'meadow') return null;
      return { x, y: h + 0.42, z, s: 0.8 + rng() * 0.7 };
    });
  });
  scatter(scene, new THREE.ConeGeometry(0.3, 1.05, 5), mat(0x4a7836), 650, () => {
    const x = (rng() - 0.5) * 470, z = (rng() - 0.5) * 470; const h = heightAt(x, z);
    const b = biomeAt(x, z, h);
    if (h < WATER_Y + 0.5 || (b !== 'meadow' && b !== 'forest')) return null;
    return { x, y: h + 0.45, z, s: 0.7 + rng() * 1.1, ry: rng() * 6.28 };
  });
}
function buildHouse(scene, x, z, ry, wallColor, roofColor, w, d, hgt) {
  buildTextures();
  const g = new THREE.Group();
  const y = heightAt(x, z);
  g.position.set(x, y, z); g.rotation.y = ry;
  const wallMat = new THREE.MeshLambertMaterial({ color: wallColor, map: TEX.plaster });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), wallMat);
  walls.position.y = hgt / 2 + 0.5; walls.castShadow = true; walls.receiveShadow = true; g.add(walls);
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.65, d + 0.35),
    new THREE.MeshLambertMaterial({ map: TEX.stone }));
  base.position.y = 0.32; base.receiveShadow = true; g.add(base);
  // Timber framing on the front face.
  const beam = 0x5a4028;
  [-w / 2 + 0.15, 0, w / 2 - 0.15].forEach(bx => g.add(box(0.24, hgt, 0.1, beam, bx, hgt / 2 + 0.5, d / 2 + 0.04)));
  g.add(box(w, 0.26, 0.1, beam, 0, hgt + 0.42, d / 2 + 0.04));
  g.add(box(w, 0.22, 0.1, beam, 0, 0.72, d / 2 + 0.04));
  const roof = cone(Math.max(w, d) * 0.84, hgt * 0.92, roofColor, 0, hgt + 0.5 + hgt * 0.44, 0, 4);
  roof.material = new THREE.MeshLambertMaterial({ color: roofColor, map: TEX.roof });
  roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  g.add(roof);
  const ridge = cyl(0.14, 0.14, Math.min(w, d) * 0.9, 0x6e4a30, 0, hgt + 0.5 + hgt * 0.9, 0, 6);
  ridge.rotation.z = Math.PI / 2; g.add(ridge);
  // Arched door + step + lantern.
  g.add(box(1.15, 2.2, 0.16, 0x4e341e, 0, 1.55, d / 2 + 0.06));
  const arch = cyl(0.58, 0.58, 0.16, 0x4e341e, 0, 2.65, d / 2 + 0.06, 10);
  arch.rotation.x = Math.PI / 2; g.add(arch);
  g.add(box(1.7, 0.22, 0.9, 0x9a958c, 0, 0.55, d / 2 + 0.5));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), mat(0xd8a03a));
  knob.position.set(0.38, 1.55, d / 2 + 0.18); g.add(knob);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  [[-w / 4, d / 2 + 0.06], [w / 4, d / 2 + 0.06]].forEach(([wx, wz]) => {
    g.add(box(1.06, 1.16, 0.08, beam, wx, hgt * 0.62 + 0.5, wz - 0.02));
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.95), winMat);
    win.position.set(wx, hgt * 0.62 + 0.5, wz + 0.03); g.add(win);
    g.add(box(0.07, 0.95, 0.05, beam, wx, hgt * 0.62 + 0.5, wz + 0.05));
    g.add(box(0.42, 1.0, 0.06, 0x3a6b52, wx - 0.78, hgt * 0.62 + 0.5, wz));
    g.add(box(0.42, 1.0, 0.06, 0x3a6b52, wx + 0.78, hgt * 0.62 + 0.5, wz));
    g.add(box(1.1, 0.24, 0.3, 0x7a4a2e, wx, hgt * 0.62 - 0.08, wz + 0.1));   // flower box
  });
  g.add(box(0.55, 1.6, 0.55, 0x8d8578, w * 0.3, hgt + 0.9, -d * 0.2));
  g.add(box(0.72, 0.22, 0.72, 0x6e6558, w * 0.3, hgt + 1.75, -d * 0.2));
  g.traverse(o => { if (o.isMesh && o !== walls && o !== roof) o.castShadow = false; });
  scene.add(g);
  colliders.push({ x, z, r: Math.max(w, d) * 0.62 });
  return g;
}
function buildVillage(scene) {
  const houses = [
    [-20, 108, 0.4, 0xf2e3c2, 0xb8543a], [24, 116, -0.3, 0xe8d8b8, 0x8a5a8c], [-30, 92, 1.2, 0xf6ead0, 0x3a7a8c],
    [34, 84, -1.1, 0xe2cfae, 0xb8543a], [-12, 74, 2.8, 0xf2e3c2, 0x6b8a3a], [16, 132, 3.0, 0xe8d8b8, 0x8c6b3a],
    [-38, 118, 0.9, 0xf6ead0, 0xb8543a], [42, 104, -0.7, 0xf2e3c2, 0x3a7a8c], [-24, 130, 0.1, 0xe2cfae, 0x8a5a8c],
    [8, 62, 3.14, 0xf6ead0, 0xb8543a],
  ];
  houses.forEach(([x, z, ry, wall, roof], i) =>
    buildHouse(scene, x, z, ry, wall, roof, 6 + (i % 3), 5.5 + (i % 2), 3.6 + (i % 3) * 0.5));
  // Well at the village heart.
  const wy = heightAt(2, 96);
  const well = new THREE.Group(); well.position.set(2, wy, 96);
  well.add(cyl(1.5, 1.7, 1.1, 0x9a958c, 0, 0.55, 0, 10));
  well.add(box(0.22, 2.6, 0.22, 0x6b4a2e, -1.4, 1.3, 0)); well.add(box(0.22, 2.6, 0.22, 0x6b4a2e, 1.4, 1.3, 0));
  const wroof = cone(2.3, 1.3, 0xb8543a, 0, 3.2, 0, 4); wroof.rotation.y = Math.PI / 4; well.add(wroof);
  scene.add(well); colliders.push({ x: 2, z: 96, r: 1.9 });
  // Market stalls, fences, lamps, hay bales, crates.
  [[18, 104], [26, 100], [-18, 98]].forEach(([x, z], i) => {
    const y = heightAt(x, z); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = i * 1.1;
    g.add(box(3.4, 1.0, 1.8, 0x8a6b42, 0, 0.8, 0));
    const awn = box(3.9, 0.14, 2.5, [0xc24a3a, 0x3a7a8c, 0xd8a03a][i], 0, 2.5, 0); awn.rotation.z = 0.12; g.add(awn);
    [[-1.7, -1], [1.7, -1], [-1.7, 1], [1.7, 1]].forEach(([px, pz]) => g.add(box(0.14, 2.5, 0.14, 0x6b4a2e, px, 1.25, pz)));
    g.add(box(0.7, 0.7, 0.7, 0xd8a03a, -0.9, 1.65, 0)); g.add(box(0.6, 0.6, 0.6, 0xc24a3a, 0.6, 1.6, 0.3));
    scene.add(g); colliders.push({ x, z, r: 2.1 });
  });
  for (let i = 0; i < 16; i++) {
    const a = (i / 26) * Math.PI * 2, x = Math.cos(a) * 46, z = 96 + Math.sin(a) * 42;
    if (Math.abs(x) < 6 && z > 96) continue;
    const y = heightAt(x, z);
    const post = box(0.18, 1.15, 0.18, 0x7a5a36, x, y + 0.55, z, a);
    scene.add(post);
  }
  [[-8, 88], [12, 100], [-4, 112], [20, 88], [-16, 84]].forEach(([x, z]) => buildLamp(scene, x, z));
  scatter(scene, new THREE.CylinderGeometry(1.0, 1.0, 1.5, 9), mat(0xd8b85a), 16, () => {
    const [x, z] = randomInZone(-30, 60, 70); const h = heightAt(x, z);
    if (biomeAt(x, z, h) !== 'meadow') return null;
    return { x, y: h + 0.8, z, rz: Math.PI / 2, ry: rng() * 6.28, s: 0.9 + rng() * 0.5 };
  });
  // Stable near Willa.
  buildHouse(scene, -32, 76, 0.8, 0xc9a876, 0x7a4a2e, 9, 6, 3.2);
}
function buildLamp(scene, x, z, color) {
  const y = heightAt(x, z);
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(cyl(0.09, 0.12, 3.4, 0x3a3f46, 0, 1.7, 0, 6));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8),
    new THREE.MeshBasicMaterial({ color: color || 0xffc46e }));
  bulb.position.y = 3.55; g.add(bulb);
  g.add(cone(0.6, 0.5, 0x3a3f46, 0, 3.95, 0, 6));
  scene.add(g);
  animatedProps.push({ kind: 'lamp', bulb, x, z });
  return g;
}
function buildBeacon(scene, b) {
  const y = heightAt(b.x, b.z);
  const g = new THREE.Group(); g.position.set(b.x, y, b.z);
  g.add(cyl(3.4, 4.2, 1.2, 0x8d8578, 0, 0.6, 0, 10));
  const tower = cyl(1.1, 1.9, 9.5, 0xa89a82, 0, 5.9, 0, 8);
  buildTextures(); tower.material = new THREE.MeshLambertMaterial({ map: TEX.stone }); g.add(tower);
  g.add(cyl(2.0, 1.4, 1.1, 0x8d8578, 0, 11.1, 0, 8));
  const bowl = cyl(1.7, 0.8, 1.0, 0x5a4632, 0, 12.1, 0, 8); g.add(bowl);
  const flame = cone(1.15, 3.4, 0xff8a3a, 0, 14.2, 0, 8);
  flame.material = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.92 });
  flame.visible = false; g.add(flame);
  const core = cone(0.6, 2.2, 0xffd76e, 0, 13.9, 0, 8);
  core.material = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  core.visible = false; g.add(core);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.5, 90, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc46e, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 57; beam.visible = false; g.add(beam);
  const light = new THREE.PointLight(0xffa04a, 0, 42); light.position.y = 14; g.add(light);
  // Banner poles in beacon colours.
  [[-3.6, 0], [3.6, 0]].forEach(([px, pz]) => {
    g.add(cyl(0.09, 0.09, 6.5, 0x6b4a2e, px, 3.25, pz, 6));
    const flag = box(1.5, 2.2, 0.08, 0xc24a3a, px + (px < 0 ? -0.8 : 0.8), 5.2, pz);
    g.add(flag); animatedProps.push({ kind: 'flag', mesh: flag, phase: rng() * 6 });
  });
  scene.add(g);
  colliders.push({ x: b.x, z: b.z, r: 3.2 });
  beacons3d[b.id] = { group: g, flame, core, beam, light, x: b.x, z: b.z, y };
  interactables.push({ x: b.x, z: b.z, r: 7.5, kind: 'beacon', id: b.id, label: () => 'Light the ' + b.name });
}
function buildLandmarks(scene) {
  BEACONS.forEach(b => buildBeacon(scene, b));
  // Windmill on Windmill Hill.
  const wx = -52, wz = 38, wy = heightAt(wx, wz);
  const mill = new THREE.Group(); mill.position.set(wx, wy, wz); mill.rotation.y = 0.7;
  mill.add(cyl(2.2, 3.2, 11, 0xe8dcc2, 0, 5.5, 0, 9));
  mill.add(cone(3.0, 3.4, 0x8a5a3a, 0, 12.6, 0, 9));
  windmillBlades = new THREE.Group(); windmillBlades.position.set(0, 10.6, 2.6);
  for (let i = 0; i < 4; i++) {
    const blade = box(0.5, 6.4, 0.12, 0xf2e8d2, 0, 3.4, 0);
    const holder = new THREE.Group(); holder.rotation.z = (i / 4) * Math.PI * 2; holder.add(blade);
    windmillBlades.add(holder);
  }
  mill.add(windmillBlades); scene.add(mill);
  colliders.push({ x: wx, z: wz, r: 3.6 });
  // Mirror Lake dock + boat.
  const dock = new THREE.Group(); dock.position.set(104, 0, 60); dock.rotation.y = -0.5;
  for (let i = 0; i < 7; i++) dock.add(box(3.2, 0.24, 1.7, 0x8a6b42, 0, 1.15, i * 1.75));
  [[-1.4, 0], [1.4, 0], [-1.4, 10], [1.4, 10]].forEach(([px, pz]) => dock.add(cyl(0.16, 0.16, 2.4, 0x6b4a2e, px, 0.2, pz, 6)));
  scene.add(dock);
  const boat = new THREE.Group(); boat.position.set(112, WATER_Y + 0.25, 74); boat.rotation.y = 0.9;
  boat.add(box(2.2, 0.9, 5.2, 0x7a4a2e, 0, 0.3, 0));
  boat.add(box(1.8, 0.5, 4.6, 0xa8763e, 0, 0.85, 0));
  boat.add(cyl(0.09, 0.09, 4.6, 0x6b4a2e, 0, 2.6, 0, 6));
  const sail = box(0.08, 3.2, 2.4, 0xf6ead0, 0, 3.1, 1.2); boat.add(sail);
  scene.add(boat); animatedProps.push({ kind: 'boat', mesh: boat, baseY: WATER_Y + 0.25 });
  interactables.push({ x: 106, z: 66, r: 6, kind: 'fish', label: () => 'Fish from the dock' });
  // Old Stone Bridge over the east stream hollow.
  const bx = 64, bz = 30;
  for (let i = -4; i <= 4; i++) {
    const t = i / 4, x = bx + t * 13, z = bz - t * 8;
    const deck = box(3.4, 0.7, 6.4, 0x9a958c, x, heightAt(x, z) + 2.6 - Math.abs(t) * 1.4, z, 0.55);
    scene.add(deck);
    scene.add(box(3.4, 0.9, 0.5, 0x8d8578, x, heightAt(x, z) + 3.4 - Math.abs(t) * 1.4, z - 3, 0.55));
  }
  // Ruined court: broken pillars, arch, throne, chest.
  const court = new THREE.Group(); const cy = heightAt(150, -128);
  court.position.set(150, cy, -128);
  court.add(cyl(17, 18, 0.8, 0xb8a888, 0, 0.4, 0, 24));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, px = Math.cos(a) * 14.5, pz = Math.sin(a) * 14.5;
    const broken = i % 3 === 0;
    court.add(cyl(0.85, 1.0, broken ? 3.2 : 8.5, 0xcbb894, px, (broken ? 3.2 : 8.5) / 2 + 0.8, pz, 9));
    colliders.push({ x: 150 + px, z: -128 + pz, r: 1.3 });
  }
  court.add(box(4.4, 3.4, 1.6, 0x8d7a5e, 0, 2.5, -10));            // throne
  court.add(box(3.2, 4.6, 0.8, 0xa8946e, 0, 4.4, -11.2));
  court.add(cone(1.1, 2.4, 0xd8a03a, 0, 7.8, -11.2, 6));           // golden sun disc spike
  const chest = box(1.7, 1.0, 1.1, 0x7a4a2e, 6.5, 1.3, -8, 0.4);
  court.add(chest);
  court.add(box(1.75, 0.34, 1.15, 0xd8a03a, 6.5, 1.95, -8, 0.4));
  scene.add(court);
  interactables.push({ x: 156.5, z: -136, r: 4, kind: 'chest', label: () => 'Open the court chest' });
  // Pyramid tombs + obelisks in the dunes.
  [[196, -120, 16], [128, -182, 12], [205, -195, 20]].forEach(([x, z, s]) => {
    const p = cone(s, s * 0.72, 0xd8b878, x, heightAt(x, z) + s * 0.34, z, 4);
    p.rotation.y = Math.PI / 4; scene.add(p);
    colliders.push({ x, z, r: s * 0.62 });
  });
  [[168, -108], [132, -148], [176, -160]].forEach(([x, z]) => {
    const y = heightAt(x, z);
    scene.add(box(1.6, 11, 1.6, 0xcbb894, x, y + 5.5, z, rng()));
    scene.add(cone(1.5, 2.2, 0xd8a03a, x, y + 12.1, z, 4));
    colliders.push({ x, z, r: 1.6 });
  });
  // Frostcrown camp: tents + totem.
  [[-44, -128], [-36, -136], [-46, -140]].forEach(([x, z], i) => {
    const y = heightAt(x, z);
    const tent = cone(3.0, 3.6, [0xb8543a, 0x3a7a8c, 0xd8a03a][i], x, y + 1.8, z, 6);
    scene.add(tent); colliders.push({ x, z, r: 2.8 });
  });
  // Marsh lanterns: amber (safe) and blue (lying) lights on poles.
  for (let i = 0; i < 16; i++) {
    const [x, z] = randomInZone(-168, -96, 58);
    if (heightAt(x, z) < 0.1) continue;
    buildLamp(scene, x, z, i % 3 === 0 ? 0x6ec8ff : 0xffc46e);
  }
  // Campfires: rest, cook, brew. One per region.
  [[-8, 86], [-104, 52], [100, 56], [-40, -126], [120, -98], [-146, -66], [-52, 30]].forEach(([x, z]) => {
    const y = heightAt(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.42), mat(0x8d9096)));
      g.children[i].position.set(Math.cos(a) * 1.25, 0.3, Math.sin(a) * 1.25);
    }
    const flame = cone(0.65, 1.7, 0xff8a3a, 0, 0.95, 0, 7);
    flame.material = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.9 });
    g.add(flame);
    const light = new THREE.PointLight(0xffa04a, 0.9, 17); light.position.y = 1.6; g.add(light);
    g.add(cyl(0.16, 0.16, 2.6, 0x6b4a2e, 1.9, 0.45, 0.6, 6)).children;
    scene.add(g);
    campfires.push({ x, z, flame, light });
    interactables.push({ x, z, r: 4.2, kind: 'campfire', label: () => 'Rest / cook at campfire' });
  });
  // Signposts at road forks.
  [[-6, 52, 'Pine ← · Frost ↑'], [64, 52, 'Lake → · Dunes ↑'], [-4.5, 118, 'Embermere']].forEach(([x, z]) => {
    const y = heightAt(x, z);
    scene.add(cyl(0.11, 0.13, 3.0, 0x6b4a2e, x, y + 1.5, z, 6));
    scene.add(box(2.4, 0.55, 0.1, 0xa8763e, x, y + 2.6, z, rng() * 0.8));
    scene.add(box(2.0, 0.55, 0.1, 0x8a6b42, x, y + 1.95, z, rng() * 0.8 + 2.4));
  });
}
function buildPickups(scene) {
  const defs = [
    { kind: 'herb', color: 0x7ad86b, spots: () => randomInZone(-16, 34, 85), n: 16, icon: '🌿' },
    { kind: 'crystal', color: 0x9fe8ff, spots: () => randomInZone(-64, -168, 62), n: 12, icon: '💎' },
    { kind: 'relic', color: 0xffd76e, spots: () => randomInZone(162, -142, 72), n: 12, icon: '☀️' },
  ];
  for (const def of defs) {
    let placed = 0, guard = 0;
    while (placed < def.n && guard++ < 600) {
      const [x, z] = def.spots(); const h = heightAt(x, z);
      if (h < WATER_Y + 0.4) continue;
      if (def.kind === 'crystal' && h < 12) continue;
      const g = new THREE.Group(); g.position.set(x, h, z);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55),
        new THREE.MeshBasicMaterial({ color: def.color }));
      gem.position.y = 1.0; g.add(gem);
      scene.add(g);
      const pk = { mesh: g, gem, x, z, kind: def.kind, taken: false, phase: rng() * 6.28 };
      pickups.push(pk);
      interactables.push({ x, z, r: 3.4, kind: 'pickup', pickup: pk, label: () => 'Gather ' + ITEMS[def.kind].name });
      placed++;
    }
  }
  // A brass key hidden by the windmill, for the court chest.
  const kx = -48, kz = 44, kh = heightAt(kx, kz);
  const keyMesh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 14),
    new THREE.MeshBasicMaterial({ color: 0xffd76e }));
  keyMesh.position.set(kx, kh + 1.1, kz); scene.add(keyMesh);
  const keyPk = { mesh: keyMesh, gem: keyMesh, x: kx, z: kz, kind: 'key', taken: false, phase: 1 };
  pickups.push(keyPk);
  interactables.push({ x: kx, z: kz, r: 3.4, kind: 'pickup', pickup: keyPk, label: () => 'Take the Brass Key' });
}
function buildSky(scene) {
  const skyGeo = new THREE.SphereGeometry(620, 24, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a7bd5) }, bottom: { value: new THREE.Color(0xcfe8f5) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP;' +
      'void main(){ float t = clamp(normalize(vP).y * 1.6 + 0.25, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, t), 1.0); }',
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(17, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false }));
  scene.add(sun);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(11, 14, 10), new THREE.MeshBasicMaterial({ color: 0xe8eef5, fog: false }));
  scene.add(moon);
  // Clouds: flattened white blobs drifting slowly.
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
    const puffs = 3 + (rng() * 3 | 0);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(6 + rng() * 7, 8, 6), cm);
      s.position.set(p * 7 - puffs * 3.5, rng() * 2.4, rng() * 5 - 2.5);
      s.scale.y = 0.42; g.add(s);
    }
    g.position.set((rng() - 0.5) * 760, 105 + rng() * 45, (rng() - 0.5) * 760);
    scene.add(g); clouds.push(g);
  }
  // Stars, visible at night.
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 700; i++) {
    const a = rng() * Math.PI * 2, e = Math.asin(rng() * 0.95);
    starPos.push(Math.cos(a) * Math.cos(e) * 580, Math.sin(e) * 580 + 10, Math.sin(a) * Math.cos(e) * 580);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  scene.add(stars);
  return { sky, skyMat, sun, moon, clouds, stars };
}
function buildRimMountains(scene) {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rng() * 0.16;
    const r = 335 + rng() * 70;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 62 + rng() * 66;
    const m = cone(58 + rng() * 44, h, i % 3 ? 0x6b7f92 : 0x7d8fa3, x, h / 2 - 6, z, 6);
    m.castShadow = false; scene.add(m);
    const cap = cone(20 + rng() * 12, h * 0.34, 0xf2f6fa, x, h - h * 0.17 - 6, z, 6);
    cap.castShadow = false; scene.add(cap);
  }
}
function buildWorld(scene) {
  buildTerrain(scene);
  buildRimMountains(scene);
  buildRoads(scene);
  buildVegetation(scene);
  buildVillage(scene);
  buildLandmarks(scene);
  buildPickups(scene);
  return buildSky(scene);
}
