// scene.js — سماء ليلية: نجوم، هلال، سحب وضباب، مدينة، ونخيل يتمايل مع الهوا
(function () {
  const cv = document.getElementById('sky'), ctx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, DPR, stars = [], clouds = [], city, shooting = null;

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w); c.height = Math.max(1, h);
    return c;
  }

  function makeCloud(w, h) {
    const c = canvas(w, h), g = c.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const r = h * (0.18 + rnd() * 0.28);
      const x = r + rnd() * (w - 2 * r), y = h / 2 + (rnd() - 0.5) * (h - 2 * r);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(190,200,255,.20)');
      gr.addColorStop(1, 'rgba(190,200,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    return c;
  }

  // ظل المدينة: قباب ومآذن ونوافذ منورة
  function makeCity() {
    const h = Math.round(H * 0.26), c = canvas(W, h), g = c.getContext('2d');
    const windows = [];
    let x = -20;
    while (x < W) {
      const w = 50 + rnd() * 80, bh = h * (0.18 + rnd() * 0.32), top = h - bh;
      g.fillStyle = '#0d0f33';
      g.fillRect(x, top, w, bh);
      const kind = rnd();
      if (kind < 0.35) {
        const r = w * 0.3, cx = x + w / 2;
        g.beginPath();
        g.moveTo(cx - r, top);
        g.bezierCurveTo(cx - r * 1.25, top - r * 0.9, cx - r * 0.2, top - r * 0.9, cx, top - r * 1.55);
        g.bezierCurveTo(cx + r * 0.2, top - r * 0.9, cx + r * 1.25, top - r * 0.9, cx + r, top);
        g.fill();
        g.fillRect(cx - 1, top - r * 1.85, 2, r * 0.35);
      } else if (kind < 0.55) {
        const mx = x + w * 0.5, mh = h * 0.34;
        g.fillRect(mx - 6, top - mh, 12, mh);
        g.fillRect(mx - 10, top - mh * 0.72, 20, 5);
        g.beginPath(); g.moveTo(mx - 7, top - mh); g.quadraticCurveTo(mx - 9, top - mh - 12, mx, top - mh - 24);
        g.quadraticCurveTo(mx + 9, top - mh - 12, mx + 7, top - mh); g.fill();
      }
      for (let wy = top + 12; wy < h - 14; wy += 22)
        for (let wx = x + 10; wx < x + w - 12; wx += 18)
          if (rnd() < 0.22) windows.push({ x: wx, y: wy, p: rnd() * 7 });
      x += w - 2;
    }
    return { c, h, windows };
  }

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    seed = 11;
    stars = Array.from({ length: Math.round(W * H / 7000) }, () => ({ x: rnd() * W, y: rnd() * H * 0.8, r: rnd() * 1.4 + 0.3, p: rnd() * 7, s: 0.6 + rnd() * 2 }));
    clouds = Array.from({ length: 4 }, (_, i) => {
      const w = Math.round(Math.max(360, W * 0.6) * (0.7 + rnd() * 0.5));
      return { img: makeCloud(w, Math.round(w * 0.32)), x: rnd() * W, y: H * (0.04 + i * 0.17), v: 7 + rnd() * 14 };
    });
    clouds.push({ img: makeCloud(Math.round(W * 1.4), 240), x: 0, y: H - 190, v: 10, fog: true });
    city = makeCity();
  }

  function moon(t) {
    const r = Math.max(30, Math.min(W, H) * 0.065);
    const x = Math.max(r * 2.2, W * 0.15), y = Math.max(r * 2.4, H * 0.17) + Math.sin(t * 0.5) * 5;
    const halo = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 4.2);
    halo.addColorStop(0, 'rgba(255,224,150,.38)'); halo.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = halo; ctx.fillRect(x - r * 4.2, y - r * 4.2, r * 8.4, r * 8.4);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(-0.5);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#fff7d6'); g.addColorStop(1, '#f0b64a');
    ctx.fillStyle = g; ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.32, Math.PI * 1.68, false);
    ctx.bezierCurveTo(-r * 0.35, -r * 0.55, -r * 0.35, r * 0.55, r * Math.cos(Math.PI * 0.32), r * Math.sin(Math.PI * 0.32));
    ctx.fill();
    ctx.restore();
  }

  // سعفة: عرق منحني عليه وريقات، وكل وريقة ترفرف وحدها
  function frond(x, y, ang, len, droop, t, phase, wind, shade) {
    const sway = Math.sin(t * 1.5 + phase) * 0.06 + wind * 0.11;
    const a = ang + sway;
    const cx = x + Math.cos(a) * len * 0.55, cy = y + Math.sin(a) * len * 0.55;
    const ex = x + Math.cos(a) * len + wind * len * 0.08, ey = y + Math.sin(a) * len + droop * len;
    const pt = u => [
      (1 - u) * (1 - u) * x + 2 * (1 - u) * u * cx + u * u * ex,
      (1 - u) * (1 - u) * y + 2 * (1 - u) * u * cy + u * u * ey];
    const tones = shade ? ['#0f4a34', '#14603f'] : ['#1d7a49', '#35a85a'];
    for (let i = 1; i < 30; i++) {
      const u = i / 30, [px, py] = pt(u), [qx, qy] = pt(u + 0.01);
      const dir = Math.atan2(qy - py, qx - px);
      const ll = len * 0.3 * Math.sin(Math.PI * (u * 0.82 + 0.12));
      for (const side of [-1, 1]) {
        const flutter = Math.sin(t * 4 + i * 0.6 + phase + side) * 0.07;
        const la = dir + side * (0.95 - u * 0.4) + flutter;
        const tx = px + Math.cos(la) * ll, ty = py + Math.sin(la) * ll + ll * 0.34;
        const mx = px + Math.cos(la) * ll * 0.55, my = py + Math.sin(la) * ll * 0.55;
        const nx = -Math.sin(la) * len * 0.017, ny = Math.cos(la) * len * 0.017;
        ctx.fillStyle = tones[side > 0 ? 1 : 0];
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(mx + nx, my + ny, tx, ty);
        ctx.quadraticCurveTo(mx - nx, my - ny, px, py);
        ctx.fill();
      }
    }
    ctx.strokeStyle = shade ? '#3d6b2e' : '#9bbf4a';
    ctx.lineWidth = Math.max(1.5, len * 0.018); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
  }

  function dates(x, y, s, t, phase) {
    const swing = Math.sin(t * 1.8 + phase) * s * 0.14;
    ctx.strokeStyle = '#d99a2b'; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y + s * 0.5, x + swing, y + s); ctx.stroke();
    for (let i = 0; i < 26; i++) {
      const row = i % 9, u = 0.4 + row / 12;
      const dx = x + swing * u + ((i * 37) % 11 - 5) * s * 0.055 * (1.2 - row / 12);
      const dy = y + s * u + (i % 3) * s * 0.07;
      const g = ctx.createRadialGradient(dx - s * 0.03, dy - s * 0.05, 0, dx, dy, s * 0.13);
      g.addColorStop(0, '#ffc463'); g.addColorStop(1, i % 4 ? '#a8481c' : '#6f2410');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(dx, dy, s * 0.07, s * 0.115, 0.15, 0, 7); ctx.fill();
    }
  }

  function palm(bx, height, lean, t, phase) {
    const wind = Math.sin(t * 0.8 + phase) * 0.6 + Math.sin(t * 2.1 + phase) * 0.22 + 0.18;
    const by = H + 12;
    const tx = bx + lean * height + wind * height * 0.035, ty = by - height;
    const cx = bx + lean * height * 0.05, cy = by - height * 0.55;
    const at = u => [
      (1 - u) * (1 - u) * bx + 2 * (1 - u) * u * cx + u * u * tx,
      (1 - u) * (1 - u) * by + 2 * (1 - u) * u * cy + u * u * ty];
    const L = height * 0.5;

    [[-2.85, .34], [-0.3, .34], [-2.0, .1], [-1.15, .12]].forEach(([a, d], i) =>
      frond(tx, ty, a, L * 0.85, d, t, phase + i * 1.7, wind, true));

    // الجذع: حلقات من قواعد الكرنيف
    const n = 24;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = at(i / n), [x2, y2] = at((i + 1.25) / n);
      const w = height * (0.062 - 0.028 * (i / n)) + (i < 3 ? (3 - i) * height * 0.009 : 0);
      const g = ctx.createLinearGradient(x1 - w, 0, x1 + w, 0);
      g.addColorStop(0, '#3a1f12'); g.addColorStop(0.55, '#a5672f'); g.addColorStop(1, '#4a2916');
      ctx.fillStyle = g; ctx.strokeStyle = '#2a150b'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1 - w * 0.78, y1);
      ctx.lineTo(x2 - w * 1.12, y2);
      ctx.quadraticCurveTo(x2 - w * 0.5, y2 + w * 0.5, x2, y2 + w * 0.1);
      ctx.quadraticCurveTo(x2 + w * 0.5, y2 + w * 0.5, x2 + w * 1.12, y2);
      ctx.lineTo(x1 + w * 0.78, y1);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    dates(tx - height * 0.035, ty, height * 0.14, t, phase);
    dates(tx + height * 0.045, ty, height * 0.12, t, phase + 2);
    [[-3.25, .52], [0.1, .52], [-2.55, .36], [-0.6, .36], [-1.75, .24], [-1.3, .26]].forEach(([a, d], i) =>
      frond(tx, ty, a, L, d, t, phase + i * 1.1, wind, false));
    ctx.fillStyle = '#6b4a20';
    ctx.beginPath(); ctx.ellipse(tx, ty + 2, height * 0.03, height * 0.04, 0, 0, 7); ctx.fill();
  }

  function draw(t, dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#05061c'); bg.addColorStop(0.55, '#151446'); bg.addColorStop(1, '#43235f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#fff';
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * s.s * 0.6 + s.p));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!shooting && Math.random() < dt * 0.14) shooting = { x: W * (0.3 + Math.random() * 0.7), y: H * Math.random() * 0.3, life: 0 };
    if (shooting) {
      shooting.life += dt;
      const x = shooting.x - shooting.life * 520, y = shooting.y + shooting.life * 230;
      const g = ctx.createLinearGradient(x, y, x + 110, y - 48);
      g.addColorStop(0, `rgba(255,240,200,${Math.max(0, 1 - shooting.life)})`); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 110, y - 48); ctx.stroke();
      if (shooting.life > 1) shooting = null;
    }

    moon(t);
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x > W) c.x = -c.img.width;
      if (!c.fog) ctx.drawImage(c.img, c.x, c.y);
    }
    ctx.drawImage(city.c, 0, H - city.h);
    ctx.fillStyle = '#ffc966';
    for (const w of city.windows) {
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(t * 1.3 + w.p);
      ctx.fillRect(w.x, H - city.h + w.y, 6, 9);
    }
    ctx.globalAlpha = 1;

    const narrow = W < 640;
    const size = narrow ? Math.min(H * 0.36, W * 0.7) : Math.min(H * 0.55, W * 0.45);
    palm(W * (narrow ? 1.04 : 0.97), size, -0.16, t, 0);
    palm(W * (narrow ? -0.05 : 0.02), size * 0.68, 0.13, t, 2.4);
    for (const c of clouds) if (c.fog) { ctx.drawImage(c.img, c.x, c.y); ctx.drawImage(c.img, c.x - c.img.width, c.y); }
  }

  let last = 0;
  function loop(ms) {
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
    draw(ms / 1000, dt);
    requestAnimationFrame(loop);
  }
  addEventListener('resize', () => { resize(); if (still) draw(1, 0); });
  resize();
  if (still) draw(1, 0); else requestAnimationFrame(loop);

  // فوانيس معلقة تتأرجح
  const holder = document.getElementById('lanterns');
  if (holder) {
    const lamp = (c1, c2) => `<svg viewBox="0 0 60 104" aria-hidden="true"><circle cx="30" cy="8" r="6" fill="none" stroke="#e9b44c" stroke-width="2.5"/>
<path d="M16 30Q30 4 44 30Z" fill="#c98a2b"/><rect x="13" y="29" width="34" height="6" rx="2" fill="#f2c566"/>
<path d="M17 35L8 56L18 82H42L52 56L43 35Z" fill="${c1}" stroke="#f2c566" stroke-width="2.5"/>
<path class="flame" d="M30 46C38 56 38 68 30 70C22 68 22 56 30 46Z" fill="${c2}"/>
<path d="M30 35V82M17 35L24 56L18 82M43 35L36 56L42 82M8 56H52" stroke="#f2c566" stroke-width="1.6" fill="none"/>
<path d="M14 82H46L40 90H20Z" fill="#c98a2b"/><path d="M30 90V102" stroke="#e9b44c" stroke-width="3"/></svg>`;
    const colors = [['#b8325a', '#ffe08a'], ['#1b8f8a', '#fff1a8'], ['#7a3fc4', '#ffd36b'], ['#c4642a', '#fff3b0'], ['#2b5fc0', '#ffe08a']];
    holder.innerHTML = colors.map((c, i) =>
      `<div class="lantern l${i}"><span class="cord"></span>${lamp(c[0], c[1])}</div>`).join('');
  }
})();
