// sound.js — يشغل files/intro.mp3 إن وُجد، وإلا يعزف نغمة رمضانية مولّدة، مع مؤثرات اللعبة
window.Sound = (function () {
  let ac = null, muted = false, track = null, trackOk = false;
  try { muted = localStorage.getItem('rmd_muted') === '1'; } catch (e) {}
  const a = new Audio(window.RAMADAN_CONFIG.sound);
  a.preload = 'auto';
  a.addEventListener('canplaythrough', () => { trackOk = true; }, { once: true });
  track = a;

  function unlock() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!ac && C) ac = new C();
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function tone(freq, start, dur, vol = 0.12, type = 'sine') {
    if (muted || !ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + start;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  const fx = {
    intro() {
      if (muted) return;
      unlock();
      if (trackOk) { track.currentTime = 0; track.play().catch(() => {}); return; }
      // مقام حجاز
      [[294, 0], [311, .35], [370, .7], [392, 1.05], [440, 1.5], [392, 2], [370, 2.35], [311, 2.7], [294, 3.1]]
        .forEach(([f, t]) => { tone(f, t, 1.1, 0.14, 'triangle'); tone(f * 2, t, 0.7, 0.04); });
      tone(147, 0, 4.2, 0.07);
    },
    click() { tone(520, 0, 0.09, 0.07); },
    right() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.35)); },
    wrong() { [220, 185].forEach((f, i) => tone(f, i * 0.18, 0.4, 0.09, 'sawtooth')); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.4, 0.12, 'triangle')); },
    toggle() {
      muted = !muted;
      if (muted) track.pause();
      try { localStorage.setItem('rmd_muted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    },
    unlock,
    get muted() { return muted; }
  };
  return fx;
})();
