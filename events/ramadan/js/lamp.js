// lamp.js — هلال أبيض يرسم نفسه ثم يتحول لفانوس ثلاثي الأبعاد يدور
window.Lamp = (function () {
  const cv = document.getElementById('lamp3d'), ctx = cv.getContext('2d');
  const segs = [];
  const P = (r, y, k) => [Math.cos(k * Math.PI / 3) * r, y, Math.sin(k * Math.PI / 3) * r];
  const line = (a, b) => segs.push([a, b]);
  const rings = [[.22, -1.02], [.66, -.62], [.55, -.54], [.8, -.05], [.52, .66], [.68, .78], [.36, 1.02]];
  // الحلقة العلوية
  for (let i = 0; i < 14; i++) {
    const at = j => [Math.cos(j / 14 * 6.283) * .16, -1.4 + Math.sin(j / 14 * 6.283) * .16, 0];
    line(at(i), at(i + 1));
  }
  rings.forEach(([r, y]) => { for (let k = 0; k < 6; k++) line(P(r, y, k), P(r, y, k + 1)); });
  for (let k = 0; k < 6; k++) {
    line([0, -1.24, 0], P(.22, -1.02, k));
    line(P(.22, -1.02, k), P(.56, -.86, k)); line(P(.56, -.86, k), P(.66, -.62, k)); // القبة
    for (let i = 1; i < rings.length - 1; i++) line(P(...rings[i], k), P(...rings[i + 1], k));
    line(P(.36, 1.02, k), [0, 1.3, 0]);
    // شباك مقوّس في كل وجه
    const mix = (y, r, u) => { const a = P(r, y, k), b = P(r, y, k + 1); return a.map((v, i) => v + (b[i] - v) * u); };
    const w = [mix(.5, .57, .25), mix(-.05, .8, .25), mix(-.28, .7, .34), mix(-.42, .62, .5), mix(-.28, .7, .66), mix(-.05, .8, .75), mix(.5, .57, .75)];
    for (let i = 0; i < w.length - 1; i++) line(w[i], w[i + 1]);
    line(w[6], w[0]);
  }
  line([0, -1.4 + .16, 0], [0, -1.24, 0]);

  // نقاط على محيط الهلال (بداية التحول)
  const moon = (u) => {
    if (u < .5) { const a = .9 + u * 2 * (6.283 - 1.8); return [Math.cos(a) * 1.05, Math.sin(a) * 1.05]; }
    const t = (u - .5) * 2, a0 = 6.283 - .9, x0 = Math.cos(a0) * 1.05, y0 = Math.sin(a0) * 1.05;
    const c = -.45;
    return [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * c + t * t * x0, (1 - t) * y0 - t * y0];
  };

  let raf = 0, start = 0;
  const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  function frame(ms) {
    if (!start) start = ms;
    const t = (ms - start) / 1000;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const S = w * .34, cx = w / 2, cy = h / 2;
    const draw = Math.min(1, t / .6), morph = ease(Math.max(0, Math.min(1, (t - .65) / .8)));
    const spin = Math.max(0, t - .9) * 2.2;
    const project = ([x, y, z]) => {
      const rx = x * Math.cos(spin) - z * Math.sin(spin), rz = x * Math.sin(spin) + z * Math.cos(spin);
      const f = 4 / (4 + rz), ty = y - rz * .16;
      return [cx + rx * f * S, cy + ty * f * S, rz];
    };
    ctx.lineCap = 'round'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8;
    segs.forEach((s, i) => {
      const n = segs.length;
      if (i / n > draw) return;
      let a = project(s[0]), b = project(s[1]);
      const depth = (a[2] + b[2]) / 2;
      const ma = moon(i / n), mb = moon((i + 1) / n);
      const from = [cx + ma[0] * S, cy + ma[1] * S], to = [cx + mb[0] * S, cy + mb[1] * S];
      const l = (p, q) => [p[0] + (q[0] - p[0]) * morph, p[1] + (q[1] - p[1]) * morph];
      a = l(from, a); b = l(to, b);
      ctx.strokeStyle = `rgba(255,255,255,${1 - morph * (.35 + depth * .45)})`;
      ctx.lineWidth = 2.4 - morph * (.6 + depth * .5);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    });
    // نور الشمعة
    if (morph > .6) {
      const r = S * (.42 + Math.sin(t * 9) * .03), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${(morph - .6) * 1.1})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.shadowBlur = 0; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  const box = document.getElementById('trans');
  return {
    show() { if (box.classList.contains('on') && raf) return; box.classList.add('on'); cancelAnimationFrame(raf); start = 0; raf = requestAnimationFrame(frame); },
    hide() { box.classList.remove('on'); setTimeout(() => { if (!box.classList.contains('on')) { cancelAnimationFrame(raf); raf = 0; } }, 500); }
  };
})();
