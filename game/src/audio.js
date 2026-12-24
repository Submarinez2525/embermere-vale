// Embermere Vale — synthesised sound effects only. No music, ever:
// every sound is a short WebAudio blip shaped for the action it marks.
'use strict';
const Sfx = (() => {
  let ctx = null, master = null, volume = 0.8;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    } catch (e) { return false; }
    return true;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (!ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const len = Math.max(1, (ctx.sampleRate * dur) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 800; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  const api = {
    unlock: ensure,
    setVolume(v) { volume = v; if (master) master.gain.value = v; },
    swing()  { noise(0.16, 0.16, 1600); },
    hit()    { noise(0.12, 0.3, 420); tone(140, 0.12, 'triangle', 0.25, 70); },
    hurt()   { tone(220, 0.18, 'sawtooth', 0.16, 110); },
    bow()    { noise(0.1, 0.14, 2400); tone(620, 0.14, 'sine', 0.08, 240); },
    pickup() { tone(660, 0.1, 'sine', 0.16); tone(990, 0.16, 'sine', 0.16, null, 0.07); },
    coin()   { tone(1240, 0.08, 'square', 0.07); tone(1660, 0.14, 'square', 0.07, null, 0.06); },
    quest()  { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.11)); },
    beacon() { noise(0.9, 0.2, 300); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.7, 'triangle', 0.16, null, i * 0.16)); },
    levelup(){ [440, 554, 659, 880].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, null, i * 0.1)); },
    jump()   { tone(300, 0.14, 'sine', 0.1, 520); },
    land()   { noise(0.09, 0.14, 300); },
    splash() { noise(0.35, 0.22, 900); },
    step()   { noise(0.05, 0.05, 500); },
    gallop() { noise(0.07, 0.12, 260); },
    talk()   { tone(480, 0.07, 'sine', 0.08, 560); },
    ui()     { tone(740, 0.06, 'sine', 0.08); },
    error()  { tone(180, 0.16, 'square', 0.1, 140); },
    fish()   { tone(500, 0.12, 'sine', 0.12, 900); noise(0.2, 0.15, 1100, 0.1); },
    cook()   { noise(0.5, 0.16, 700); tone(880, 0.2, 'triangle', 0.12, null, 0.3); },
    death()  { tone(320, 0.8, 'triangle', 0.2, 60); },
    roar()   { tone(90, 0.9, 'sawtooth', 0.3, 55); noise(0.8, 0.2, 220); },
    thunder(){ noise(1.1, 0.3, 140); },
    achieve(){ [784, 988, 1175].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, null, i * 0.1)); },
  };
  return api;
})();
