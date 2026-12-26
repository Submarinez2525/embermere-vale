// Embermere Vale — everything the player reads: HUD, compass, minimap,
// the big parchment map with its golden route, journal, inventory, honours.
'use strict';
const $ = id => document.getElementById(id);
const UI = {
  toastTimer: 0, zoneTimer: 0,
  toast(title, sub) {
    const t = $('toast');
    t.querySelector('.tt').textContent = title;
    t.querySelector('.ts').textContent = sub || '';
    t.style.opacity = 1;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.style.opacity = 0; }, 3400);
  },
  zoneBanner(zone) {
    const z = $('zoneLabel');
    z.querySelector('.zname').textContent = zone.name;
    z.querySelector('.zsub').textContent = zone.sub;
    z.style.opacity = 1;
    clearTimeout(this.zoneTimer);
    this.zoneTimer = setTimeout(() => { z.style.opacity = 0; }, 3600);
  },
  damageNumber(x, y, text, color, big) {
    const d = document.createElement('div');
    d.className = 'dmg'; d.textContent = text;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.style.color = color || '#fff'; d.style.fontSize = (big ? 30 : 20) + 'px';
    $('hud').appendChild(d);
    let life = 0;
    const tick = () => {
      life += 16;
      d.style.top = (y - life * 0.055) + 'px';
      d.style.opacity = String(1 - life / 850);
      if (life < 850) requestAnimationFrame(tick); else d.remove();
    };
    requestAnimationFrame(tick);
  },
  refreshHud(S) {
    $('plv').textContent = S.level;
    $('ptitle').textContent = S.level >= 10 ? '· Legend' : S.level >= 5 ? '· Seasoned' : '';
    $('hpfill').style.width = clamp(S.hp / S.maxHp * 100, 0, 100) + '%';
    $('stfill').style.width = clamp(S.stamina, 0, 100) + '%';
    const need = xpForLevel(S.level);
    $('xpfill').style.width = clamp(S.xp / need * 100, 0, 100) + '%';
    $('coins').innerHTML = '◉ ' + S.coins + ' &nbsp;·&nbsp; <span id="beaconCount">Beacons ' +
      S.beaconsLit.length + '/5</span>';
    const q = MAIN_QUESTS[S.mainStage];
    $('qtitle').textContent = q.title;
    $('qdesc').textContent = q.desc;
    const hours = Math.floor(S.timeOfDay), mins = Math.floor((S.timeOfDay % 1) * 60);
    const icon = S.timeOfDay > 6 && S.timeOfDay < 18.5 ? '☀' : S.timeOfDay > 18.5 && S.timeOfDay < 20 ? '🌇' : '☾';
    $('clock').textContent = icon + ' Day ' + S.day + ' · ' + String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    $('weather').textContent = S.weatherLabel;
    this.refreshHotbar(S);
  },
  refreshHotbar(S) {
    const slots = [
      { icon: '🗡️', label: 'Sword', sel: true },
      { icon: '🏹', label: S.hasBow ? 'Bow ×' + (S.inv.arrow || 0) : 'Bow 🔒', sel: false },
      { icon: '🧪', label: 'Potion ×' + (S.inv.potion || 0), sel: false },
      { icon: '🐴', label: S.mounted ? 'Riding' : 'Horse', sel: S.mounted },
    ];
    $('hotbar').innerHTML = slots.map(s =>
      '<div class="slot' + (s.sel ? ' sel' : '') + '"><div class="ic">' + s.icon + '</div>' + s.label + '</div>').join('');
  },
  buildCompass() {
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let html = '';
    for (let r = 0; r < 3; r++) for (const n of names) html += '<span>' + n + '</span>';
    $('compassStrip').innerHTML = html;
  },
  updateCompass(bearingRad, objectiveBearingRad) {
    // bearingRad: 0 = north (-z), clockwise (east = +90deg). Strip repeats 480px.
    const deg = ((bearingRad * 180 / Math.PI) % 360 + 360) % 360;
    const px = 480 + deg / 360 * 480;
    const wrap = $('compass').clientWidth;
    $('compassStrip').style.transform = 'translateX(' + (wrap / 2 - px) + 'px)';
    const tick = $('compassObj');
    if (tick) {
      if (objectiveBearingRad === null || objectiveBearingRad === undefined) tick.style.display = 'none';
      else {
        let rel = ((objectiveBearingRad - bearingRad) * 180 / Math.PI % 360 + 540) % 360 - 180;
        const half = wrap / 2 - 14;
        tick.style.display = 'block';
        tick.style.left = (wrap / 2 + clamp(rel / 90, -1, 1) * half) + 'px';
        tick.style.opacity = Math.abs(rel) > 100 ? 0.35 : 1;
      }
    }
  },
};
// Map painting shared by minimap + big map. World [-260,260] -> canvas.
function paintMap(ctx, size, S, opts) {
  opts = opts || {};
  // Zoomed minimap: north-up window centred on the player (opts.view = metres across).
  const view = opts.view || (WORLD_SIZE + 40);
  const scale = size / view;
  const cx = opts.view ? S.x : 0, cz = opts.view ? S.z : 0;
  const px = x => (x - cx) * scale + size / 2;
  const pz = z => (z - cz) * scale + size / 2;
  // Terrain blocks sampled from the same height/biome functions as the 3D world.
  const cell = opts.detailed ? 52 : 26;
  const step = view / cell;
  for (let i = 0; i < cell; i++) for (let j = 0; j < cell; j++) {
    const x = cx - view / 2 + (i + 0.5) * step;
    const z = cz - view / 2 + (j + 0.5) * step;
    const h = heightAt(x, z);
    const bc = BIOME_COLORS[biomeAt(x, z, h)].clone(); if (opts.view) bc.offsetHSL(0, -0.05, 0.13);
    let col = '#' + bc.getHexString();
    if (h < WATER_Y && dist2(x, z, 150, 48) < 88) col = '#2e7fb8';
    ctx.fillStyle = col;
    ctx.fillRect(i * size / cell, j * size / cell, size / cell + 1, size / cell + 1);
  }
  // Roads.
  ctx.strokeStyle = 'rgba(240,220,170,0.95)'; ctx.lineWidth = Math.max(2, size / (opts.view ? 40 : 190));
  ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, z], i) => i ? ctx.lineTo(px(x), pz(z)) : ctx.moveTo(px(x), pz(z)));
    ctx.stroke();
  }
  // Golden route to the current objective.
  const q = MAIN_QUESTS[S.mainStage];
  if (q && q.target && opts.route !== false) {
    ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = Math.max(2.5, size / (opts.view ? 34 : 150));
    ctx.setLineDash([size / 55, size / 70]);
    ctx.beginPath(); ctx.moveTo(px(S.x), pz(S.z));
    // Route via nearest road nodes for a believable path.
    const via = nearestRoadPoint(q.target.x, q.target.z);
    ctx.quadraticCurveTo(px((S.x + q.target.x) / 2 + 14), pz((S.z + q.target.z) / 2 - 10), px(q.target.x), pz(q.target.z));
    ctx.stroke(); ctx.setLineDash([]);
    // Objective diamond (clamped to the rim on the zoomed minimap).
    let ox = px(q.target.x), oz = pz(q.target.z);
    const r = size / (opts.view ? 19 : 42);
    if (opts.view) {
      const dx = ox - size / 2, dz = oz - size / 2, dd = Math.hypot(dx, dz), maxR = size / 2 - r - 4;
      if (dd > maxR) { ox = size / 2 + dx / dd * maxR; oz = size / 2 + dz / dd * maxR; }
    }
    ctx.fillStyle = '#ffd76e'; ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ox, oz - r); ctx.lineTo(ox + r * 0.7, oz); ctx.lineTo(ox, oz + r); ctx.lineTo(ox - r * 0.7, oz);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (opts.detailed && !BEACONS.some(b => b.name === q.target.label)) {
      ctx.fillStyle = '#fff8e6'; ctx.font = 'bold ' + Math.round(size / 34) + 'px Georgia';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 5;
      ctx.fillText('◆ ' + q.target.label, ox, oz - r - 6);
      ctx.shadowBlur = 0;
    }
  }
  // Beacons.
  for (const b of BEACONS) {
    const lit = S.beaconsLit.includes(b.id);
    ctx.fillStyle = lit ? '#ffb03a' : 'rgba(60,60,66,0.85)';
    ctx.strokeStyle = '#fff2d0'; ctx.lineWidth = 1.6;
    const bx = px(b.x), bz = pz(b.z), r = size / 52;
    ctx.beginPath(); ctx.arc(bx, bz, r, 0, 6.29); ctx.fill(); ctx.stroke();
    if (lit) { ctx.fillStyle = '#fff3c8'; ctx.beginPath(); ctx.arc(bx, bz, r * 0.45, 0, 6.29); ctx.fill(); }
    if (opts.detailed) {
      ctx.fillStyle = '#fff8e6'; ctx.font = Math.round(size / 40) + 'px Georgia'; ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText((lit ? '🔥 ' : '') + b.name, bx, bz + r + size / 36);
      ctx.shadowBlur = 0;
    }
  }
  if (opts.detailed) {
    ctx.textAlign = 'center';
    for (const lm of LANDMARKS.filter(l => !['Embermere Village','Pinewhisper Heart','Mirror Lake Dock','Lantern Marsh','Frostcrown Camp'].includes(l.name))) {
      ctx.fillStyle = 'rgba(255,248,230,0.92)';
      ctx.font = Math.round(size / 42) + 'px Georgia';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText(lm.icon + ' ' + lm.name, px(lm.x), pz(lm.z) - 8);
      ctx.shadowBlur = 0;
    }
    for (const zone of ZONES) {
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = 'italic bold ' + Math.round(size / 34) + 'px Georgia';
      ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 5;
      const zOff = { 'Mirror Lake': -size / 11, 'Sunmeadow': size / 13, 'Frostcrown Peak': size / 7,
        'The Ashen Dunes': size / 11, 'Lantern Marsh': size / 16, 'Pinewhisper Wood': size / 10,
        'Embermere Village': size / 9 }[zone.name] || size / 9;
      const zxOff = { 'The Ashen Dunes': -size / 16, 'Lantern Marsh': size / 22,
        'Frostcrown Peak': size / 30 }[zone.name] || 0;
      ctx.fillText(zone.name.toUpperCase(), px(zone.x) + zxOff, pz(zone.z) + zOff);
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(size / 30) + 'px Georgia';
    ctx.textAlign = 'right'; ctx.fillText('N ↑', size - 12, size / 22);
  }
  if (opts.view) {
    ctx.fillStyle = '#fff8e6'; ctx.font = 'bold ' + Math.round(size / 9) + 'px Georgia';
    ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText('N', size / 2, size / 11); ctx.shadowBlur = 0;
  }
  // Player arrow.
  const ax = px(S.x), az = pz(S.z), ar = size / (opts.view ? 13 : 40);
  ctx.save(); ctx.translate(ax, az); ctx.rotate(Math.atan2(Math.sin(S.heading), -Math.cos(S.heading)));
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -ar); ctx.lineTo(ar * 0.62, ar * 0.8); ctx.lineTo(0, ar * 0.35); ctx.lineTo(-ar * 0.62, ar * 0.8);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  return { px, pz };
}
function nearestRoadPoint(x, z) {
  let best = null, bd = 1e9;
  for (const road of ROADS) for (const [rx, rz] of road) {
    const d = dist2(x, z, rx, rz); if (d < bd) { bd = d; best = [rx, rz]; }
  }
  return best;
}
function xpForLevel(level) { return 80 + (level - 1) * 55; }
