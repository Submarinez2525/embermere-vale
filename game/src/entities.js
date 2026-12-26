// Embermere Vale — living things: Wren, the valefolk, Biscuit the mare,
// and everything that bites. Meshes are built from primitives with named
// limbs so walk cycles, swings and gallops can animate them.
'use strict';
function makePerson(opts) {
  const g = new THREE.Group();
  const skin = mat(opts.skin), cloth = mat(opts.color), dark = mat(0x3a2f2b);
  // Tapered tunic torso + shoulders + skirt flare: a readable silhouette,
  // not a crate. All primitives, named pivots for animation.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1.05, 9), cloth);
  torso.position.y = 1.42; torso.scale.z = 0.72; torso.castShadow = true; g.add(torso);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 7), cloth);
  shoulders.position.y = 1.88; shoulders.scale.set(1.15, 0.55, 0.75); shoulders.castShadow = true; g.add(shoulders);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.42, 9, 1, true), cloth);
  skirt.position.y = 0.98; skirt.scale.z = 0.75; g.add(skirt);
  g.add(box(0.72, 0.16, 0.44, 0x5a3d22, 0, 1.12, 0));                       // belt
  g.add(box(0.2, 0.14, 0.06, 0xd8a03a, 0, 1.12, 0.24));                     // buckle
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.11, 7, 12), mat(opts.cloak || 0xc9a45c));
  scarf.position.y = 2.02; scarf.rotation.x = Math.PI / 2.25; g.add(scarf);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 11), skin);
  head.position.y = 2.34; head.castShadow = true; g.add(head);
  [-0.12, 0.12].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), mat(0x22201e));
    eye.position.set(ex, 2.4, 0.32); g.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(0xe89a7a));
    cheek.position.set(ex * 1.7, 2.27, 0.29); cheek.scale.z = 0.4; g.add(cheek);
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), skin);
  nose.position.set(0, 2.31, 0.36); g.add(nose);
  if (opts.hat === 'hood') {
    const hood = cone(0.47, 0.9, opts.color, 0, 2.66, -0.07, 10); hood.rotation.x = -0.16; g.add(hood);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 7, 14), cloth);
    brim.position.set(0, 2.42, 0.04); brim.rotation.x = Math.PI / 2.4; g.add(brim);
  } else if (opts.hat === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 11, 7), cloth);
    cap.position.y = 2.52; cap.scale.y = 0.62; g.add(cap);
    g.add(box(0.52, 0.06, 0.42, opts.color, 0, 2.5, 0.44));
  } else if (opts.hat === 'hair') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.39, 12, 9), mat(0x6e3a1e));
    hair.position.set(0, 2.47, -0.08); hair.scale.set(1, 0.85, 1); g.add(hair);
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 7), mat(0x7d4526));
    fringe.position.set(0, 2.56, 0.1); fringe.scale.set(1, 0.5, 0.8); g.add(fringe);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 7), mat(0x6e3a1e));
    bun.position.set(0, 2.72, -0.3); g.add(bun);
  }
  const limb = (x, y, len, r, material) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.78, len, 8), material);
    m.position.y = -len / 2; m.castShadow = true; pivot.add(m); g.add(pivot);
    return pivot;
  };
  const armL = limb(-0.54, 1.86, 0.92, 0.15, cloth);
  const armR = limb(0.54, 1.86, 0.92, 0.15, cloth);
  const legL = limb(-0.22, 0.95, 0.92, 0.17, dark);
  const legR = limb(0.22, 0.95, 0.92, 0.17, dark);
  [-0.54, 0.54].forEach((hx, i) => {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), skin);
    hand.position.y = -0.95; (i ? armR : armL).add(hand);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.18, 8), mat(0x5a3d22));
    cuff.position.y = -0.8; (i ? armR : armL).add(cuff);
  });
  [legL, legR].forEach(leg => leg.add(box(0.3, 0.18, 0.46, 0x4a3220, 0, -0.92, 0.09))); // boots
  if (opts.cloak) {
    // Tapered, flattened cone cloak that flares at the hem.
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 1.55, 10, 1, true),
      new THREE.MeshLambertMaterial({ color: opts.cloak, side: THREE.DoubleSide }));
    cloak.position.set(0, 1.3, -0.3); cloak.scale.set(0.78, 1, 0.42); cloak.rotation.x = 0.1;
    cloak.castShadow = true; g.add(cloak); g.userData.cloakMesh = cloak;
  }
  if (opts.sword) {
    // Big, bright blade: readable from the gameplay camera, with a glowing
    // edge strip so the swing arc reads even at phone size.
    const sword = new THREE.Group();
    const bladeMat = new THREE.MeshPhongMaterial({ color: 0xe8eef5, shininess: 140, specular: 0xffffff });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.5, 0.24), bladeMat);
    blade.position.y = -0.95; blade.castShadow = true; sword.add(blade);
    const tip = cone(0.15, 0.42, 0xe8eef5, 0, -1.9, 0, 4);
    tip.material = bladeMat; tip.rotation.x = Math.PI; tip.scale.z = 0.55; sword.add(tip);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.45, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xbfe6ff }));
    edge.position.set(0, -0.95, 0.14); sword.add(edge);
    sword.add(box(0.46, 0.1, 0.26, 0xd8a03a, 0, -0.18, 0));                 // guard
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 7), mat(0xd8a03a));
    pommel.position.y = 0.22; sword.add(pommel);
    sword.add(cyl(0.055, 0.055, 0.34, 0x4a2f1a, 0, 0.02, 0, 7));           // grip
    sword.position.set(0, -0.95, 0.06); sword.rotation.x = 0.35;
    armR.add(sword); g.userData.sword = sword;
  }
  if (opts.shield) {
    const shield = new THREE.Group();
    const face = cyl(0.56, 0.56, 0.1, 0xa8432f, 0, 0, 0, 14);
    face.rotation.x = Math.PI / 2; shield.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 7, 20), mat(0xd8a03a));
    shield.add(rim);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 7), mat(0xd8a03a));
    boss.position.z = 0.08; shield.add(boss);
    shield.position.set(-0.12, -0.72, 0.26); shield.rotation.y = 0.25;
    armL.add(shield);
  }
  if (opts.bow) {
    const bow = new THREE.Group();
    const limbArc = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 7, 18, Math.PI * 1.2), mat(0x7a4a2e));
    bow.add(limbArc);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.32, 4), mat(0xf2e8d2));
    string.position.set(0.34, 0, 0); string.rotation.z = 0.12; bow.add(string);
    bow.position.set(0.18, 1.55, -0.42); bow.rotation.set(0.2, 0.3, 2.25);
    g.add(bow); g.userData.bowMesh = bow;
  }
  // Satchel + bedroll: the back view (what the camera sees) reads as a traveller.
  const satchel = box(0.52, 0.58, 0.26, 0x8a5f3d, 0.34, 1.28, -0.42); satchel.rotation.z = 0.14; g.add(satchel);
  g.add(box(0.54, 0.2, 0.28, 0x6b4a2e, 0.34, 1.52, -0.42));
  g.add(box(0.16, 0.13, 0.05, 0xd8a03a, 0.34, 1.42, -0.57));
  const bedroll = cyl(0.17, 0.17, 0.85, 0x7a8a5a, -0.1, 1.78, -0.42, 9);
  bedroll.rotation.z = Math.PI / 2; g.add(bedroll);
  const strap = box(0.13, 1.15, 0.05, 0x5a3d22, 0.05, 1.62, -0.4); strap.rotation.z = 0.62; g.add(strap);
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
  if (p.torso) p.torso.rotation.y = s * amp * 0.14;
}
function makeHorse() {
  const g = new THREE.Group();
  const coat = mat(0x8a5f3d), dark = mat(0x4a3524);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.02, 16, 12), coat);
  body.position.set(0, 1.78, 0); body.scale.set(0.62, 0.66, 1.42); body.castShadow = true; g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.62, 13, 10), coat);
  chest.position.set(0, 1.82, 1.18); chest.scale.set(0.82, 0.95, 0.9); chest.castShadow = true; g.add(chest);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.66, 13, 10), coat);
  rump.position.set(0, 1.88, -1.18); rump.scale.set(0.88, 0.98, 0.92); rump.castShadow = true; g.add(rump);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.8, 13, 10), mat(0x9c7148));
  belly.position.set(0, 1.52, 0); belly.scale.set(0.66, 0.6, 1.5); g.add(belly);
  const neck = box(0.62, 1.5, 0.8, 0x8a5f3d, 0, 2.55, 1.55); neck.rotation.x = -0.6; g.add(neck);
  const head = box(0.52, 0.62, 1.25, 0x96693f, 0, 3.05, 2.25); head.rotation.x = 0.35; g.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.34, 11, 9), mat(0xb08154));
  muzzle.position.set(0, 2.86, 2.82); muzzle.scale.set(0.82, 0.78, 1.15); g.add(muzzle);
  [-0.14, 0.14].forEach(nx => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), mat(0x3a2a1e));
    nostril.position.set(nx, 2.8, 3.12); g.add(nostril);
  });
  const blaze = box(0.2, 0.72, 0.06, 0xf2e8d2, 0, 3.18, 2.78); blaze.rotation.x = 0.35; g.add(blaze);
  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 16), mat(0x5a3d22));
  bridle.position.set(0, 2.92, 2.68); bridle.rotation.x = 0.5; g.add(bridle);
  [-0.3, 0.3].forEach(rx => {
    const rein = box(0.05, 0.05, 1.9, 0x5a3d22, rx, 2.95, 1.55); rein.rotation.x = -0.18; g.add(rein);
  });
  const forelock = box(0.3, 0.55, 0.5, 0x4a3524, 0, 3.5, 2.05); forelock.rotation.x = 0.4; g.add(forelock);
  [-0.2, 0.2].forEach(ex => g.add(cone(0.13, 0.42, 0x8a5f3d, ex, 3.55, 1.85, 5)));
  [-0.17, 0.17].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), mat(0x1e1a16));
    eye.position.set(ex * 1.6, 3.22, 2.45); g.add(eye);
  });
  const mane = box(0.18, 1.6, 0.7, 0x4a3524, 0, 2.8, 1.25); mane.rotation.x = -0.6; g.add(mane);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.3, 1.65, 8), dark);
  tail.position.set(0, 1.85, -1.72); tail.rotation.x = 0.42; tail.castShadow = true; g.add(tail);
  g.add(box(1.15, 0.22, 1.25, 0xb8543a, 0, 2.42, -0.1));                 // saddle blanket
  g.add(box(0.85, 0.3, 1.0, 0x6b4a2e, 0, 2.62, -0.1));                   // saddle
  g.add(box(1.22, 0.14, 1.32, 0xd8a03a, 0, 2.3, -0.1));                   // blanket gold trim
  [-0.62, 0.62].forEach(bx => {
    g.add(box(0.34, 0.62, 0.72, 0x7a5230, bx, 2.05, -0.72));              // saddlebags
    g.add(box(0.36, 0.18, 0.74, 0x5f3f24, bx, 2.32, -0.72));
  });
  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 6, 18), mat(0x5a3d22));
  girth.position.set(0, 1.78, 0.28); girth.scale.set(0.92, 1, 1); g.add(girth);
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
    const wbody = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 11), mat(def.color));
    wbody.position.set(0, 0.98, 0); wbody.scale.set(0.58, 0.62, 1.32); wbody.castShadow = true; g.add(wbody);
    const saddleMark = new THREE.Mesh(new THREE.SphereGeometry(0.66, 13, 10), mat(0x4e535c));
    saddleMark.position.set(0, 1.14, -0.12); saddleMark.scale.set(0.56, 0.52, 1.28); g.add(saddleMark);
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 9), mat(0x9aa0a8));
    ruff.position.set(0, 1.18, 0.78); ruff.scale.set(0.95, 0.95, 0.8); g.add(ruff);
    const chestW = new THREE.Mesh(new THREE.SphereGeometry(0.44, 11, 9), mat(0xb8bec6));
    chestW.position.set(0, 0.88, 0.72); chestW.scale.set(0.8, 0.9, 0.8); g.add(chestW);
    const head = box(0.55, 0.55, 0.85, 0x7d828c, 0, 1.35, 1.05); g.add(head);
    g.add(box(0.34, 0.3, 0.55, 0x5a5e66, 0, 1.22, 1.6));
    [-0.18, 0.18].forEach(ex => {
      g.add(cone(0.13, 0.4, def.color, ex, 1.82, 0.85, 5));
      const eye = new THREE.Mesh(new THREE.MeshBasicMaterial ? new THREE.SphereGeometry(0.06, 6, 6) : null, new THREE.MeshBasicMaterial({ color: 0xffcf4a }));
      eye.position.set(ex, 1.45, 1.42); g.add(eye);
    });
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 1.05, 8), mat(0x5a5e66));
    tail.position.set(0, 1.22, -1.22); tail.rotation.x = -0.62; g.add(tail);
    [-0.11, 0.11].forEach(fx => {
      const fang = cone(0.045, 0.2, 0xffffff, fx, 1.02, 1.78, 5);
      fang.rotation.x = Math.PI; g.add(fang);
    });
    g.add(box(0.2, 0.14, 0.1, 0x22201e, 0, 1.3, 1.9));                    // nose
    const legs = [];
    [[-0.26, 0.62], [0.26, 0.62], [-0.26, -0.62], [0.26, -0.62]].forEach(([lx, lz]) => {
      const pivot = new THREE.Group(); pivot.position.set(lx, 0.72, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.78, 6), mat(def.color));
      leg.position.y = -0.36; pivot.add(leg);
      pivot.add(box(0.2, 0.13, 0.34, 0x4e535c, 0, -0.72, 0.07));           // paw
      g.add(pivot); legs.push(pivot);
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
      const cape = box(1.7, 2.9, 0.14, 0x6e1d1d, 0, 1.62, -0.55); cape.rotation.x = 0.12; p.add(cape);
      [-0.72, 0.72].forEach(px => {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 9), mat(0x5a4a3a));
        pauldron.position.set(px*0.92, 2.0, 0); pauldron.scale.set(1, 0.72, 1); pauldron.castShadow = true; p.add(pauldron);
        const spike = cone(0.13, 0.62, 0xd8a03a, px * 1.12, 2.42, 0, 6);
        spike.rotation.z = px > 0 ? -0.5 : 0.5; p.add(spike);
        const horn = cone(0.12, 0.78, 0xe8dfc8, px * 0.62, 3.05, -0.05, 6);
        horn.rotation.z = px > 0 ? -0.85 : 0.85; p.add(horn);
      });
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.19), new THREE.MeshBasicMaterial({ color: 0xff7a3a }));
      emblem.position.set(0, 1.72, 0.42); emblem.scale.set(1, 1.35, 0.45); p.add(emblem);
      p.add(box(0.95, 0.2, 0.55, 0xd8a03a, 0, 1.08, 0));                   // war belt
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
  barBg.scale.set(1.3, 0.18, 1); barBg.position.y = { slime: 1.9, wolf: 2.35, skeleton: 3.15, golem: 5.1, warden: 3.9 }[type] || 3.1;
  const barFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xe2483d }));
  barFg.scale.set(1.22, 0.12, 1); barFg.position.y = barBg.position.y;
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
