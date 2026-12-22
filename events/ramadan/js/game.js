const LADDER = [0,10,20,50,100,200,250,300,400,500,600,700,800,900,1000];
const box = document.getElementById('game'), menu = document.getElementById('menu');
const mix = a => a.map(v => [Math.random(), v]).sort((x,y) => x[0]-y[0]).map(v => v[1]);
const el = (tag, text, parent = box, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; parent.append(e); return e; };

async function reward(coins, points) {
  const u = CFG.user(); if (!CFG.url || !u[CFG.id] || (!coins && !points)) return;
  const q = `${CFG.url}/rest/v1/${CFG.table}?${CFG.id}=eq.${encodeURIComponent(u[CFG.id])}`;
  const headers = { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json' };
  try {
    const [row] = await (await fetch(q, { headers })).json();
    const r = await fetch(q, { method: 'PATCH', headers, body: JSON.stringify({ [CFG.coins]: (row[CFG.coins]||0) + coins, [CFG.points]: (row[CFG.points]||0) + points }) });
    if (!r.ok) throw 0;
  } catch { el('p', 'تعذر حفظ المكافأة، ابعت صورة النتيجة للإدارة'); }
}

function start(type) {
  const key = `rmd_${type}_${CFG.user()[CFG.id] || 'guest'}_${new Date().toLocaleDateString('en-CA')}`;
  box.hidden = false; box.textContent = '';
  if (localStorage.getItem(key)) return el('p', 'لعبت مباراة اليوم، تعال بكرة');
  localStorage.setItem(key, 1); menu.hidden = true;
  const quiz = type === 'quiz', bank = mix(quiz ? QUESTIONS : FAWAZEER);
  const help = { call: 2, swap: 2, cut: 2 };
  let level = 0, right = 0, wrong = 0, i = 0, done = false, left = 180, timer, clock;

  function end() {
    if (done) return; done = true; clearInterval(timer); box.textContent = ''; menu.hidden = false;
    if (!quiz) { el('h2', `كسبت ${LADDER[level]} كوين`); return reward(LADDER[level], 0); }
    const [c, p, t] = right > wrong ? [80, 10, 'فزت'] : right < wrong ? [0, -3, 'خسرت'] : [0, 0, 'تعادل'];
    el('h2', t); el('p', `صح ${right} مقابل غلط ${wrong}`); reward(c, p);
  }
  function show() {
    if (done) return;
    if (!bank[i] || (!quiz && level === 14)) return end();
    box.textContent = '';
    const [q, ans, ...bad] = bank[i];
    if (quiz) { clock = el('p', ''); tick(); el('p', `صح ${right} | غلط ${wrong}`); }
    else { const l = el('div', '', box, 'ladder'); LADDER.forEach((v,n) => el('b', v, l, n === level ? 'on' : '')); }
    el('h3', q);
    const opts = el('div', '', box, 'opts');
    const btns = mix([ans, ...bad]).map(o => {
      const b = el('button', o, opts);
      b.onclick = () => {
        if (done) return;
        box.querySelectorAll('button').forEach(x => x.disabled = true);
        const ok = o === ans; b.className = ok ? 'ok' : 'no'; tone(ok ? 660 : 150);
        ok ? (right++, level++) : wrong++;
        setTimeout(() => { if (!ok && !quiz) return end(); i++; show(); }, 900);
      };
      return b;
    });
    const lifeline = (k, name, fn) => { const b = el('button', `${name} (${help[k]})`); b.disabled = !help[k]; b.onclick = () => { help[k]--; b.disabled = true; b.textContent = `${name} (${help[k]})`; fn(); }; };
    lifeline('call', 'اتصال بصديق', () => el('p', 'صديقك: أظن إنها ' + (Math.random() < .75 ? ans : mix(bad)[0])));
    lifeline('swap', 'استبدال السؤال', () => { i++; show(); });
    lifeline('cut', 'استبعاد إجابة', () => { const b = mix(btns.filter(b => b.textContent !== ans && !b.disabled))[0]; if (b) b.disabled = true; });
  }
  function tick() { clock.textContent = `الوقت ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`; }
  if (quiz) { const stop = Date.now() + 180000; timer = setInterval(() => { left = Math.max(0, Math.ceil((stop - Date.now())/1000)); tick(); if (!left) end(); }, 250); }
  show();
}
menu.querySelectorAll('button').forEach(b => b.onclick = () => start(b.dataset.g));
