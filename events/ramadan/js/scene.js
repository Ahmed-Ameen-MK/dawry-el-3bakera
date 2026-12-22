(async () => {
  if (!CFG.isAdmin(CFG.user())) {
    let now = new Date();
    try { const h = (await fetch(location.href, { method: 'HEAD', cache: 'no-store' })).headers.get('date'); if (h) now = new Date(h); } catch {}
    now.setDate(now.getDate() + CFG.hijriOffset);
    const m = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'Africa/Cairo' }).format(now);
    if (parseInt(m) !== 9) return location.replace('wait.html');
  }
  document.body.hidden = false;
})();

// النخلة: جذع بحلقات وسعف بوريقات وبلح
let s = '';
for (let i = 0; i < 17; i++) {
  const y = 420 - i * 17, x = 110 + Math.sin(i / 11) * 45, w = 25 - i * .6;
  s += `<path d="M${x-w} ${y}Q${x} ${y+9} ${x+w} ${y}L${x+w-4} ${y-20}Q${x} ${y-12} ${x-w+4} ${y-20}Z" fill="${i%2?'#8a5a2b':'#6f4420'}" stroke="#3d2410"/>`;
}
s += '<g class="crown">';
[[-135,-10],[-110,-85],[-40,-115],[50,-105],[120,-60],[140,30],[-120,60]].forEach(([dx,dy], n) => {
  const cx = 150 + dx*.45, cy = 130 + dy - 30, ex = 150 + dx, ey = 130 + dy;
  s += `<path d="M150 130Q${cx} ${cy} ${ex} ${ey}" stroke="#4f8a2b" stroke-width="4" fill="none"/>`;
  for (let t = .12; t < 1; t += .07) {
    const x = (1-t)**2*150 + 2*(1-t)*t*cx + t*t*ex, y = (1-t)**2*130 + 2*(1-t)*t*cy + t*t*ey, l = 38*(1-t*.6);
    s += `<path d="M${x} ${y}q${dx/12-7} ${l/3} ${dx/6-5} ${l}q12 ${-l/2} 5 ${-l}" fill="${n%2?'#2f7d32':'#3e9b3a'}"/>`;
  }
});
for (let i = 0; i < 18; i++) s += `<ellipse cx="${135+(i%6)*6}" cy="${138+Math.floor(i/6)*10}" rx="4" ry="6" fill="#c9761d"/>`;
document.getElementById('palm').innerHTML = s + '</g>';

function tone(f, t = 0, d = .4) {
  const c = tone.c ||= new AudioContext(), o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t;
  o.frequency.value = f; g.gain.setValueAtTime(.12, at); g.gain.exponentialRampToValueAtTime(.001, at + d);
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + d);
}
document.getElementById('enter').onclick = () => {
  [392,440,523,587,523,659].forEach((f,i) => tone(f, i*.22, .6));
  document.getElementById('loader').classList.add('out');
};
