// common.js — المشترك بين ألعاب الأيام: اليوم، رسوم الدخول، القائمة الجانبية، النبضات، أعلى سكور، رصيد الجلسة
(function () {
  const SB = 'https://spbbtsrabohqaspqzsph.supabase.co/rest/v1/system';
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
  const FEE = 15, ONLINE_MS = 12000;
  const $ = id => document.getElementById(id);
  let me, col, pendingKey, best = 0, pending = 0, saveTimer = null, claiming = false;

  async function api(query, opts = {}) {
    const r = await fetch(SB + query, { cache: 'no-store', ...opts, headers: {
      apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' } });
    if (!r.ok) throw new Error('db ' + r.status);
    return r.json();
  }
  const mine = () => '?id=eq.' + encodeURIComponent(me.id);
  const patch = (query, body, extra) => api(query, { method: 'PATCH', body: JSON.stringify(body), ...extra });

  // يغيّر رصيد coin بأمان: لا يكتب إلا لو الرصيد لم يتغير من لحظة قراءته
  async function changeCoins(delta) {
    for (let i = 0; i < 4; i++) {
      const [row] = await api(mine() + '&select=coin');
      if (!row) throw new Error('no user');
      const old = row.coin, next = (old || 0) + delta;
      if (next < 0) return null;
      const done = await patch(mine() + '&coin=' + (old == null ? 'is.null' : 'eq.' + old) + '&select=coin', { coin: next });
      if (done.length) {
        me.coin = next;
        try { localStorage.setItem('genius_user', JSON.stringify(me)); } catch (e) {}
        return next;
      }
    }
    throw new Error('busy');
  }

  // اليوم بتوقيت القاهرة، والوقت من السيرفر حتى لا ينفع تغيير ساعة الجهاز
  async function cairoDay() {
    const r = await fetch(location.href, { method: 'HEAD', cache: 'no-store' });
    const now = new Date(Date.parse(r.headers.get('date')) + 1000 * (+r.headers.get('age') || 0));
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'Africa/Cairo' }).format(now);
  }

  function gate(text, buttons) {
    $('gate-text').textContent = text;
    $('gate-btns').replaceChildren(...buttons.map(([label, fn]) => {
      const b = document.createElement('button'); b.textContent = label; b.onclick = fn; return b;
    }));
    $('gate').hidden = false;
  }
  const home = ['الرجوع للرئيسية', () => { location.href = '/'; }];

  // ───── النبضات ─────
  function heartbeat() {
    fetch(SB + mine(), { method: 'PATCH', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ 'time-in-web': new Date().toISOString() }) }).catch(() => {});
  }

  // ───── ترتيب اللاعبين ─────
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function row(u, rank) {
    const li = el('li', (String(u.id) === String(me.id) ? 'me ' : '') + (rank === 1 ? 'first' : ''));
    const av = el('span', 'av', (u.name || '؟').trim().charAt(0).toUpperCase());
    if (u.avatar_url) {
      const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onload = () => { av.firstChild.textContent = ''; av.appendChild(img); };
      img.src = u.avatar_url;
    }
    if (rank === 1) av.appendChild(el('span', 'crown', '👑'));
    const t = u['time-in-web'] ? Date.parse(u['time-in-web']) : 0;
    if (t && Date.now() - t <= ONLINE_MS) { const d = el('span', 'dot'); d.title = 'متصل الآن'; av.appendChild(d); }
    li.append(el('b', 'rank', rank), av, el('span', 'name', u.name || 'لاعب'), el('span', 'pts', u[col]));
    return li;
  }
  async function refreshBoard() {
    try {
      const rows = await api(`?select=id,name,avatar_url,status,time-in-web,${col}&${col}=gt.0&order=${col}.desc&limit=50`);
      const list = rows.filter(u => u.status !== 'blocked');
      $('board').replaceChildren(...(list.length ? list.map((u, i) => row(u, i + 1)) : [el('li', 'empty', 'لسه مفيش نتائج.. ابدأ أنت!')]));
    } catch (e) { $('board').replaceChildren(el('li', 'empty', 'تعذّر تحميل الترتيب')); }
  }

  // ───── أعلى سكور ─────
  function saveBest(keepalive) {
    clearTimeout(saveTimer); saveTimer = null;
    // لا يكتب إلا لو أكبر من المحفوظ
    patch(mine() + `&${col}=lt.${best}&select=id`, { [col]: best }, { keepalive: !!keepalive }).then(refreshBoard).catch(() => {});
  }

  // ───── رصيد الجلسة ─────
  function paint() {
    $('claim-num').textContent = pending;
    $('claim').disabled = !pending || claiming;
    try { sessionStorage.setItem(pendingKey, pending); } catch (e) {}
  }
  async function claim() {
    if (!pending || claiming) return;
    const amount = pending; claiming = true; pending -= amount; paint();
    try { $('balance').textContent = await changeCoins(amount); }
    catch (e) { pending += amount; $('claim-note').textContent = 'تعذّر الإضافة، حاول تاني'; }
    claiming = false; paint();
  }

  // خصم كوينز أثناء اللعب: من رصيد الجلسة أولاً ثم من رصيد الحساب. يرجّع المبلغ المخصوم فعلاً
  // partial = true: يخصم الموجود حتى لو أقل من المطلوب (الغرامات)، وإلا المبلغ كامل أو لا شيء (الشراء)
  async function spend(n, partial) {
    const fromPending = Math.min(pending, n), rest = n - fromPending;
    if (!rest) { pending -= n; paint(); return n; }
    pending -= fromPending; paint(); // نحجزه حتى لا يتضاف للرصيد أثناء الخصم
    let taken = 0;
    try {
      let want = rest;
      if (partial) { const [u] = await api(mine() + '&select=coin'); want = Math.min(rest, (u && u.coin) || 0); }
      const left = want ? await changeCoins(-want) : null;
      if (left !== null) { taken = want; $('balance').textContent = left; }
    } catch (e) { $('claim-note').textContent = 'تعذّر الخصم، تأكد من الاتصال'; }
    if (!partial && taken < rest) { pending += fromPending; paint(); return 0; }
    return fromPending + taken;
  }

  window.Week = {
    get best() { return best; },
    earn(n) { pending += n; $('claim-note').textContent = ''; paint(); },
    spend,
    // بيانات اللاعب للتيشرت: الاسم والأفاتار وترتيبه في لعبة اليوم
    async player() {
      const [[u], above] = await Promise.all([api(mine() + '&select=name,avatar_url'), api(`?select=status&${col}=gt.${best}`)]);
      return { name: u.name || '', avatar: u.avatar_url, rank: above.filter(x => x.status !== 'blocked').length + 1 };
    },
    score(n) { if (n <= best) return; best = n; if (!saveTimer) saveTimer = setTimeout(saveBest, 800); },
    // يرجع وعداً لا يتحقق إلا بعد الدخول الفعلي للعبة
    enter({ key, day, dayName, free }) {
      col = key + '-highscore';
      return new Promise(async resolve => {
        try {
          if (window.isPhone()) return gate(window.PHONE_MSG, [home]); // قبل أي خصم
          try { me = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) { me = null; }
          if (!me || !me.id) return gate('سجّل الدخول أولاً لتلعب', [home]);
          const [u] = await api(mine() + `&select=coin,status,${col}`);
          if (!u || u.status === 'blocked') return gate('لا يمكنك دخول اللعبة', [home]);
          const local = ['localhost', '127.0.0.1'].includes(location.hostname);
          if (u.status !== 'admin' && !local && await cairoDay() !== day) return gate(`اللعبة تفتح يوم ${dayName} فقط 🔒`, [home]);
          best = u[col] || 0; me.coin = u.coin || 0;
          pendingKey = `week_pending2_${key}_${me.id}`;
          try { pending = +sessionStorage.getItem(pendingKey) || 0; } catch (e) {}
          $('balance').textContent = me.coin; $('claim').onclick = claim; paint();
          heartbeat(); setInterval(heartbeat, 5000);
          refreshBoard(); setInterval(refreshBoard, 5000);
          addEventListener('pagehide', () => { if (saveTimer) saveBest(true); });
          const pay = async () => {
            gate('جاري الدخول…', []);
            try {
              const left = fee ? await changeCoins(-fee) : me.coin;
              if (left === null) return gate(`محتاج ${FEE} coin للدخول. العب أي مباراة لكسب الكوينز 🎮`, [home]);
              $('balance').textContent = left; $('gate').hidden = true; resolve();
            } catch (e) { gate('تعذّر خصم الرسوم، حاول تاني', [['حاول تاني', pay], home]); }
          };
          const fee = free && free(me.id) ? 0 : FEE; // free: دخول بدون رسوم (تحدده اللعبة)
          if (me.coin < fee) return gate(`رصيدك ${me.coin} coin ومحتاج ${FEE} للدخول. العب أي مباراة لكسب الكوينز 🎮`, [home]);
          gate(fee ? `الدخول للعبة بـ ${fee} coin` : 'ادخل وموّن البنزين', [[fee ? `ادخل (${fee} coin)` : 'ادخل', pay], home]);
        } catch (e) { gate('تعذّر تشغيل اللعبة. تأكد من الاتصال ثم أعد تحميل الصفحة', [home]); }
      });
    }
  };
})();
