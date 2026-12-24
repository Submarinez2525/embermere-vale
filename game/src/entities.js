// Embermere Vale — living things: Wren, the valefolk, Biscuit the mare,
// and everything that bites. Meshes are built from primitives with named
// limbs so walk cycles, swings and gallops can animate them.
'use strict';
function makePerson(opts) {
  const g = new THREE.Group();
  const skin = mat(opts.skin), cloth = mat(opts.color), dark = mat(0x3d3230);
  const torso = box(0.78, 1.05, 0.46, opts.color, 0, 1.42, 0); g.add(torso);
  g.add(box(0.84, 0.2, 0.5, 0x6b4a2e, 0, 0.98, 0));                       // belt
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), skin);
  head.position.y = 2.32; head.castShadow = true; g.add(head);
  // Eyes + smile: a face the camera can read.
  [-0.12, 0.12].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), mat(0x22201e));
    eye.position.set(ex, 2.38, 0.31); g.add(eye);
  });
  if (opts.hat === 'hood') {
    const hood = cone(0.46, 0.85, opts.color, 0, 2.62, -0.05, 9); g.add(hood);
  } else if (opts.hat === 'cap') {
    const cap = cyl(0.37, 0.39, 0.2, opts.color, 0, 2.6, 0, 10); g.add(cap);
    g.add(box(0.5, 0.07, 0.4, opts.color, 0, 2.52, 0.42));
  } else if (opts.hat === 'hair') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.37, 10, 8), mat(0x8a4a26));
    hair.position.set(0, 2.44, -0.06); hair.scale.set(1, 0.82, 1); g.add(hair);
  }
  const limb = (x, y, len, r, material) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 7), material);
    m.position.y = -len / 2; m.castShadow = true; pivot.add(m); g.add(pivot);
    return pivot;
  };
  const armL = limb(-0.52, 1.82, 0.95, 0.14, cloth);
  const armR = limb(0.52, 1.82, 0.95, 0.14, cloth);
  const legL = limb(-0.22, 0.95, 0.95, 0.17, dark);
  const legR = limb(0.22, 0.95, 0.95, 0.17, dark);
  [-0.52, 0.52].forEach((hx, i) => {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), skin);
    hand.position.y = -0.98; (i ? armR : armL).add(hand);
  });
  if (opts.cloak) {
    const cloak = box(0.85, 1.5, 0.1, opts.cloak, 0, 1.35, -0.32);
    cloak.rotation.x = 0.1; g.add(cloak);
  }
  if (opts.sword) {
    const sword = new THREE.Group();
    sword.add(box(0.07, 1.15, 0.16, 0xd8dee6, 0, -0.72, 0));
    sword.add(box(0.34, 0.08, 0.2, 0xd8a03a, 0, -0.16, 0));
    sword.add(cyl(0.05, 0.05, 0.3, 0x5a3d22, 0, 0, 0, 6));
    sword.position.set(0, -0.98, 0.05); sword.rotation.x = 0.5;
    armR.add(sword); g.userData.sword = sword;
  }
  if (opts.shield) {
    const shield = cyl(0.52, 0.52, 0.1, 0xb8543a, 0, -0.75, 0.22, 12);
    shield.rotation.x = Math.PI / 2; armL.add(shield);
  }
  if (opts.bow) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 6, 14, Math.PI * 1.15), mat(0x7a4a2e));
    bow.position.set(0, -0.95, -0.3); bow.rotation.z = Math.PI * 0.92;
    g.add(bow); g.userData.bowMesh = bow;
  }
  g.userData.parts = { armL, armR, legL, legR, head, torso };
  return g;
}
function animateWalk(person, speed, t, swingOverride) {
  const p = person.userData.parts; if (!p) return;
  const amp = clamp(speed / 7, 0, 1) * 0.75;
  const s = Math.sin(t * (4 + speed * 0.9));
  p.legL.rotation.x = s * amp; p.legR.rotation.x = -s * amp;
  p.armL.rotation.x = -s * amp * 0.8;
  if (swingOverride === undefined) p.armR.rotation.x = s * amp * 0.8;
  person.position.y += Math.abs(Math.cos(t * (4 + speed * 0.9))) * amp * 0.09;
}
function makeHorse() {
  const g = new THREE.Group();
  const coat = mat(0x8a5f3d), dark = mat(0x4a3524);
  const body = box(1.05, 1.15, 2.7, 0x8a5f3d, 0, 1.75, 0); g.add(body);
  const neck = box(0.62, 1.5, 0.8, 0x8a5f3d, 0, 2.55, 1.55); neck.rotation.x = -0.6; g.add(neck);
  const head = box(0.52, 0.62, 1.25, 0x96693f, 0, 3.05, 2.25); head.rotation.x = 0.35; g.add(head);
  [-0.2, 0.2].forEach(ex => g.add(cone(0.13, 0.42, 0x8a5f3d, ex, 3.55, 1.85, 5)));
  [-0.17, 0.17].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), mat(0x1e1a16));
    eye.position.set(ex * 1.6, 3.22, 2.45); g.add(eye);
  });
  const mane = box(0.18, 1.6, 0.7, 0x4a3524, 0, 2.8, 1.25); mane.rotation.x = -0.6; g.add(mane);
  const tail = box(0.24, 1.5, 0.24, 0x4a3524, 0, 1.9, -1.55); tail.rotation.x = 0.45; g.add(tail);
  g.add(box(1.15, 0.22, 1.25, 0xb8543a, 0, 2.42, -0.1));                 // saddle blanket
  g.add(box(0.85, 0.3, 1.0, 0x6b4a2e, 0, 2.62, -0.1));                   // saddle
  const legs = [];
  [[-0.38, 1.05], [0.38, 1.05], [-0.38, -1.05], [0.38, -1.05]].forEach(([lx, lz]) => {
    const pivot = new THREE.Group(); pivot.position.set(lx, 1.45, lz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 1.5, 7), coat);
    leg.position.y = -0.72; leg.castShadow = true; pivot.add(leg);
    const hoof = box(0.3, 0.2, 0.36, 0x3a3230, 0, -1.45, 0.05); pivot.add(hoof);
    g.add(pivot); legs.push(pivot);
  });
  g.userData.legs = legs; g.userData.tail = tail;
  return g;
}
function makeEnemyMesh(type) {
  const def = ENEMY_TYPES[type];
  const g = new THREE.Group();
  if (type === 'slime') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 9),
      new THREE.MeshPhongMaterial({ color: def.color, transparent: true, opacity: 0.82, shininess: 90 }));
    body.position.y = 0.62; body.scale.y = 0.78; body.castShadow = true; g.add(body);
    [-0.28, 0.28].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), mat(0x1e2a1e));
      eye.position.set(ex, 0.85, 0.72); g.add(eye);
    });
    g.userData.body = body;
  } else if (type === 'wolf') {
    g.add(box(0.72, 0.8, 1.7, def.color, 0, 0.95, 0));
    const head = box(0.55, 0.55, 0.85, 0x7d828c, 0, 1.35, 1.05); g.add(head);
    g.add(box(0.34, 0.3, 0.55, 0x5a5e66, 0, 1.22, 1.6));
    [-0.18, 0.18].forEach(ex => {
      g.add(cone(0.13, 0.4, def.color, ex, 1.82, 0.85, 5));
      const eye = new THREE.Mesh(new THREE.MeshBasicMaterial ? new THREE.SphereGeometry(0.06, 6, 6) : null, new THREE.MeshBasicMaterial({ color: 0xffcf4a }));
      eye.position.set(ex, 1.45, 1.42); g.add(eye);
    });
    const tail = box(0.2, 0.2, 0.95, def.color, 0, 1.25, -1.15); tail.rotation.x = -0.5; g.add(tail);
    const legs = [];
    [[-0.26, 0.62], [0.26, 0.62], [-0.26, -0.62], [0.26, -0.62]].forEach(([lx, lz]) => {
      const pivot = new THREE.Group(); pivot.position.set(lx, 0.72, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.78, 6), mat(def.color));
      leg.position.y = -0.36; pivot.add(leg); g.add(pivot); legs.push(pivot);
    });
    g.userData.legs = legs;
  } else if (type === 'skeleton' || type === 'warden') {
    const bone = type === 'warden' ? 0x4a3f3a : def.color;
    const p = makePerson({ color: bone, skin: bone, hat: 'none' });
    // Ribcage stripes + glowing eyes sell the undead.
    for (let i = 0; i < 3; i++) p.add(box(0.86, 0.1, 0.52, 0x2e2a26, 0, 1.25 + i * 0.28, 0));
    [-0.12, 0.12].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6),
        new THREE.MeshBasicMaterial({ color: type === 'warden' ? 0xff5a3a : 0x9fe8ff }));
      eye.position.set(ex, 2.38, 0.32); p.add(eye);
    });
    if (type === 'warden') {
      p.add(cyl(0.42, 0.46, 0.34, 0xd8a03a, 0, 2.78, 0, 9));
      for (let ci = 0; ci < 5; ci++) { const ca = ci / 5 * 6.28; p.add(cone(0.11, 0.5, 0xffd76e, Math.cos(ca) * 0.36, 3.15, Math.sin(ca) * 0.36, 5)); } // crown
      const cape = box(1.5, 2.6, 0.14, 0x6e1d1d, 0, 1.7, -0.5); cape.rotation.x = 0.12; p.add(cape);
      const blade = box(0.14, 2.6, 0.3, 0xff7a4a, 0, -1.6, 0);
      blade.material = new THREE.MeshBasicMaterial({ color: 0xff8a4a });
      p.userData.parts.armR.add(blade);
    } else {
      const rusty = box(0.06, 1.0, 0.14, 0x9aa0a8, 0, -1.45, 0);
      p.userData.parts.armR.add(rusty);
    }
    g.add(p); g.userData.person = p;
  } else if (type === 'golem') {
    g.add(box(1.7, 1.9, 1.1, def.color, 0, 1.9, 0));
    const head = box(0.85, 0.8, 0.85, 0xc4dcea, 0, 3.3, 0); g.add(head);
    [-0.2, 0.2].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: 0x6ec8ff }));
      eye.position.set(ex, 3.4, 0.44); g.add(eye);
    });
    g.add(cone(0.5, 1.4, 0xe8f4fa, 0, 4.3, 0, 6));
    const arms = [];
    [-1.25, 1.25].forEach(ax => {
      const pivot = new THREE.Group(); pivot.position.set(ax, 2.7, 0);
      const arm = box(0.62, 2.1, 0.62, def.color, 0, -1.0, 0); pivot.add(arm);
      pivot.add(box(0.8, 0.7, 0.8, 0xc4dcea, 0, -2.2, 0));
      g.add(pivot); arms.push(pivot);
    });
    [-0.45, 0.45].forEach(lx => g.add(box(0.66, 1.1, 0.66, 0x8fb4c8, lx, 0.55, 0)));
    g.userData.arms = arms;
  }
  g.scale.setScalar(def.scale);
  // Floating health bar (two sprites, scaled by hp fraction).
  const barBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.65 }));
  barBg.scale.set(1.7, 0.22, 1); barBg.position.y = { slime: 1.9, wolf: 2.35, skeleton: 3.15, golem: 5.1, warden: 3.9 }[type] || 3.1;
  const barFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xe2483d }));
  barFg.scale.set(1.62, 0.15, 1); barFg.position.y = barBg.position.y;
  barBg.visible = barFg.visible = false;
  g.add(barBg); g.add(barFg);
  g.userData.barBg = barBg; g.userData.barFg = barFg;
  return g;
}
// Where monsters live. Respawning keeps the vale dangerous; the Warden waits.
const ENEMY_SPAWNS = [
  ...Array.from({ length: 7 }, (_, i) => ({ type: 'slime', x: -168 + Math.cos(i * 2.4) * 34, z: -96 + Math.sin(i * 2.4) * 30 })),
  ...Array.from({ length: 3 }, (_, i) => ({ type: 'slime', x: 96 + i * 16, z: 96 - i * 9 })),
  ...Array.from({ length: 8 }, (_, i) => ({ type: 'wolf', x: -148 + Math.cos(i * 1.7) * 52, z: 26 + Math.sin(i * 1.7) * 46 })),
  ...Array.from({ length: 3 }, (_, i) => ({ type: 'wolf', x: -60 + i * 22, z: -30 - i * 14 })),
  ...Array.from({ length: 7 }, (_, i) => ({ type: 'skeleton', x: 150 + Math.cos(i * 1.9) * 26, z: -128 + Math.sin(i * 1.9) * 24 })),
  ...Array.from({ length: 4 }, (_, i) => ({ type: 'skeleton', x: 140 + i * 18, z: -84 - i * 10 })),
  ...Array.from({ length: 4 }, (_, i) => ({ type: 'golem', x: -64 + Math.cos(i * 2.8) * 44, z: -170 + Math.sin(i * 2.8) * 34 })),
  { type: 'warden', x: 150, z: -140 },
];
// Particle bursts: hits, sparkles, beacon fire, level-ups.
class Particles {
  constructor(scene, max) {
    this.max = max || 900; this.items = [];
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.max * 3);
    this.col = new Float32Array(this.max * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, opacity: 0.95 }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  burst(x, y, z, colorHex, n, speed, up, life) {
    const c = new THREE.Color(colorHex);
    for (let i = 0; i < (n || 14); i++) {
      if (this.items.length >= this.max) this.items.shift();
      const a = Math.random() * Math.PI * 2, r = Math.random() * (speed || 3);
      this.items.push({
        x, y, z, vx: Math.cos(a) * r, vz: Math.sin(a) * r,
        vy: Math.random() * (up || 3.4), life: (life || 0.7) * (0.6 + Math.random() * 0.7),
        r: c.r, g: c.g, b: c.b,
      });
    }
  }
  update(dt) {
    this.items = this.items.filter(p => (p.life -= dt) > 0);
    this.items.forEach((p, i) => {
      p.vy -= 5.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      this.pos.set([p.x, p.y, p.z], i * 3);
      this.col.set([p.r, p.g, p.b], i * 3);
    });
    this.geo.setDrawRange(0, this.items.length);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
