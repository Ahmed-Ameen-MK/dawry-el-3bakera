/* ══ chess-app.js — تدفق اللعبة: لوبي ← بحث ← مباراة ← نتيجة ══ */
(function () {
  const OPP_TIMEOUT = 7;                       // نفس chess_beat_timeout في SQL (بالثواني)
  const REWARDS = { win: '+3 نقاط و +10 عملات', lose: '-2 نقاط', draw: '+2 نقاط و +5 عملات' };  // للعرض فقط — القيم الفعلية في SQL
  const REASONS = {
    checkmate: 'كش مات', resign: 'استسلام', disconnect: 'انقطاع اتصال', stalemate: 'تعادل بالجمود (Stalemate)',
    repetition: 'تعادل بتكرار الوضع', insufficient: 'تعادل لعدم كفاية القطع', fifty: 'تعادل بقاعدة الخمسين نقلة',
    agreement: 'تعادل بالاتفاق', draw: 'تعادل', cancelled: 'أُلغي البحث', left: 'غادر الخصم'
  };

  const $ = (id) => document.getElementById(id);
  let me = null;
  const S = { row: null, game: null, myColor: 'w', started: false, ended: false, selected: null, targets: [], pending: false,
              oppBeatVal: null, oppBeatAt: 0, net: { ok: true, fails: 0 }, searchId: null, promo: null, sound: true };

  // ───────── صوت بسيط ─────────
  let ac = null;
  function beep(freq, dur, vol) {
    if (!S.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = freq; o.type = 'triangle'; g.gain.value = vol || 0.06;
      o.connect(g); g.connect(ac.destination); o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur); o.stop(ac.currentTime + dur);
    } catch (e) {}
  }
  const sndMove = () => beep(420, 0.07), sndCap = () => beep(260, 0.12, 0.09), sndEnd = () => { beep(520, .15); setTimeout(() => beep(390, .25), 150); };

  function show(id) { ['screen-lobby', 'screen-search', 'screen-game'].forEach(s => $(s).classList.toggle('hidden', s !== id)); }
  function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => n.classList.remove('on'), 2800); }

  // ───────── البداية ─────────
  function init() {
    if (init.done) return; init.done = true;
    try { me = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
    if (!me || !me.id) { location.href = '/'; return; }
    currentUser = me;                                   // متغير core.js المشترك
    CxApi.init(me.id, onRow, onNet);
    $('lobby-name').textContent = me.name || 'لاعب';
    $('rw-win').textContent = REWARDS.win; $('rw-lose').textContent = REWARDS.lose; $('rw-draw').textContent = REWARDS.draw;
    refreshStats();
    $('btn-play').onclick = startSearch;
    $('btn-cancel').onclick = cancelSearch;
    $('btn-resign').onclick = () => { if (confirm('هل تريد الاستسلام؟ ستخسر المباراة.')) CxApi.resign().then(handleRpc); };
    $('btn-draw').onclick = () => { CxApi.draw('offer').then(handleRpc); toast('تم إرسال عرض التعادل'); };
    $('draw-accept').onclick = () => CxApi.draw('accept').then(handleRpc);
    $('draw-decline').onclick = () => CxApi.draw('decline').then(handleRpc);
    $('btn-again').onclick = () => { $('result-overlay').classList.add('hidden'); resetState(); refreshStats(); startSearch(); };
    $('btn-sound').onclick = (e) => { S.sound = !S.sound; e.currentTarget.innerHTML = S.sound ? '<i class="fa-solid fa-volume-high"></i>' : '<i class="fa-solid fa-volume-xmark"></i>'; };
    window.addEventListener('beforeunload', (e) => { if (S.started && !S.ended) { e.preventDefault(); e.returnValue = ''; } });
    setInterval(uiTick, 500);
    show('screen-lobby');
    // لو لدي مباراة جارية (إعادة تحميل الصفحة) → استأنفها تلقائياً
    resumeIfAny();
  }

  async function resumeIfAny() {
    const r = await sbFetch(`/rest/v1/chess?status=in.(active)&or=(white_id.eq.${me.id},black_id.eq.${me.id})&select=*&order=created_at.desc&limit=1`, { method: 'GET' }, 1);
    if (Array.isArray(r) && r[0]) { toast('استئناف مباراتك الجارية…'); const x = await CxApi.findOrCreate(me.name); if (x.ok) enter(x.row); }
  }

  async function refreshStats() {
    const r = await sbFetch(`/rest/v1/system?id=eq.${me.id}&select=level,coin`, { method: 'GET' }, 1);
    if (Array.isArray(r) && r[0]) { me.level = r[0].level || 0; me.coin = r[0].coin || 0; localStorage.setItem('genius_user', JSON.stringify(me)); }
    $('lobby-level').textContent = me.level || 0;
    $('lobby-coin').textContent = me.coin || 0;
  }

  function resetState() {
    CxApi.detach();
    Object.assign(S, { row: null, game: null, started: false, ended: false, selected: null, targets: [], pending: false, oppBeatVal: null, searchId: null, promo: null });
    $('chat-moves').innerHTML = ''; $('draw-banner').classList.add('hidden'); $('opp-banner').classList.add('hidden'); $('net-banner').classList.add('hidden');
    show('screen-lobby');
  }

  // ───────── البحث ─────────
  async function startSearch() {
    show('screen-search');
    const r = await CxApi.findOrCreate(me.name);
    if (!r.ok) { toast('تعذّر البدء، حاول مرة أخرى'); show('screen-lobby'); return; }
    enter(r.row);
  }
  async function cancelSearch() {
    if (S.searchId) await CxApi.cancelSearch(S.searchId);
    resetState();
  }
  function enter(row) { S.searchId = row.id; CxApi.attach(row.id); onRow(row, 'init'); }

  // ───────── استقبال الصف (Realtime أو نبضة) ─────────
  function onNet(n) { S.net = n; }
  function onRow(row, src) {
    if (!row || !row.id || row.id !== CxApi.gameId() || S.ended) return;
    // أحداث Realtime قد تحمل الأعمدة المتغيرة فقط → ادمجها مع آخر نسخة
    if (S.row && S.row.id === row.id) row = Object.assign({}, S.row, row);
    S.row = row;
    S.myColor = Number(row.white_id) === Number(me.id) ? 'w' : 'b';

    // تتبع نبض الخصم (محلياً — لا نقارن ساعات الأجهزة)
    const ob = S.myColor === 'w' ? row.black_beat : row.white_beat;
    if (ob !== S.oppBeatVal) { S.oppBeatVal = ob; S.oppBeatAt = Date.now(); }

    if (row.status === 'waiting') { show('screen-search'); return; }
    if (!S.started) startGame(row);
    syncMoves(row);
    drawOfferUI(row);
    if (row.status === 'finished') endGame(row);
  }

  function startGame(row) {
    S.started = true; S.game = new Chess();
    S.searchId = null;
    const white = S.myColor === 'w';
    $('me-name').textContent = me.name || 'أنا';
    $('opp-name').textContent = (white ? row.black_name : row.white_name) || 'الخصم';
    $('me-color').className = 'dot-color ' + (white ? 'w' : 'b');
    $('opp-color').className = 'dot-color ' + (white ? 'b' : 'w');
    CxBoard.mount($('board'), onSquare, !white);
    show('screen-game');
    S.oppBeatAt = Date.now();
    toast(white ? 'أنت الأبيض — ابدأ!' : 'أنت الأسود');
  }

  function syncMoves(row) {
    const mv = row.moves || [], g = S.game;
    let hist = g.history();
    // اختلاف في البداية → أعد البناء من السيرفر
    for (let i = 0; i < Math.min(hist.length, mv.length); i++) if (hist[i] !== mv[i]) { g.reset(); hist = []; break; }
    let played = false, cap = false;
    for (let i = hist.length; i < mv.length; i++) {
      const m = g.move(mv[i], { sloppy: true });
      if (!m) { g.reset(); mv.forEach(s => g.move(s, { sloppy: true })); break; }
      played = true; cap = cap || !!m.captured;
    }
    if (played && !S.pending) { cap ? sndCap() : sndMove(); S.selected = null; S.targets = []; }
    S.promo = null; $('promo').classList.add('hidden');
    render();
  }

  function lastMove() {
    const h = S.game.history({ verbose: true });
    return h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null;
  }

  function render() {
    const g = S.game;
    CxBoard.render({ game: g, selected: S.selected, targets: S.targets, last: lastMove() });
    const myTurn = g.turn() === S.myColor && S.row && S.row.status === 'active';
    $('turn-label').textContent = S.ended ? 'انتهت المباراة' : (myTurn ? '⬤ دورك' : '○ دور الخصم');
    $('turn-label').className = 'turn ' + (myTurn ? 'mine' : '');
    $('me-bar').classList.toggle('active', !!myTurn);
    $('opp-bar').classList.toggle('active', !myTurn && !S.ended);
    // قائمة النقلات
    const mv = g.history(), box = $('chat-moves');
    let html = '';
    for (let i = 0; i < mv.length; i += 2)
      html += `<div class="mv"><b>${i / 2 + 1}.</b><span>${mv[i]}</span><span>${mv[i + 1] || ''}</span></div>`;
    box.innerHTML = html; box.scrollTop = box.scrollHeight;
    // المأكولات
    const cap = { w: [], b: [] };
    g.history({ verbose: true }).forEach(m => { if (m.captured) cap[m.color].push(m.captured); });
    const order = 'qrbnp', val = { q: 9, r: 5, b: 3, n: 3, p: 1 };
    const fmt = (arr, color) => arr.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(t => `<span class="cp ${color}">${CxBoard.glyph(t)}</span>`).join('');
    const mine = cap[S.myColor], theirs = cap[S.myColor === 'w' ? 'b' : 'w'];
    const diff = mine.reduce((s, t) => s + val[t], 0) - theirs.reduce((s, t) => s + val[t], 0);
    $('me-capt').innerHTML = fmt(mine.slice(), S.myColor === 'w' ? 'b' : 'w') + (diff > 0 ? `<em>+${diff}</em>` : '');
    $('opp-capt').innerHTML = fmt(theirs.slice(), S.myColor) + (diff < 0 ? `<em>+${-diff}</em>` : '');
  }

  // ───────── اللمس / النقر ─────────
  function onSquare(sq) {
    const g = S.game;
    if (!g || S.ended || S.pending || !S.row || S.row.status !== 'active' || g.turn() !== S.myColor) return;
    const target = S.targets.find(t => t.to === sq);
    if (S.selected && target) return tryMove(S.selected, sq);
    const p = g.get(sq);
    if (p && p.color === S.myColor) {
      S.selected = sq;
      S.targets = g.moves({ square: sq, verbose: true }).map(m => ({ to: m.to, capture: !!m.captured || m.flags.includes('e') }));
    } else { S.selected = null; S.targets = []; }
    render();
  }

  function tryMove(from, to) {
    const g = S.game;
    const cands = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!cands.length) return;
    if (cands[0].promotion) { return askPromotion(from, to); }
    doMove({ from, to });
  }

  function askPromotion(from, to) {
    const box = $('promo-opts'); box.innerHTML = '';
    ['q', 'r', 'b', 'n'].forEach(t => {
      const b = document.createElement('button');
      b.className = 'pc ' + (S.myColor === 'w' ? 'white' : 'black'); b.textContent = CxBoard.glyph(t);
      b.onclick = () => { $('promo').classList.add('hidden'); doMove({ from, to, promotion: t }); };
      box.appendChild(b);
    });
    $('promo').classList.remove('hidden');
  }

  async function doMove(mv) {
    const g = S.game;
    const m = g.move(mv);                       // تطبيق متفائل محلياً
    if (!m) return;
    S.pending = true; S.selected = null; S.targets = [];
    m.captured ? sndCap() : sndMove();
    render();
    let over = null;
    if (g.in_checkmate()) over = 'checkmate';
    else if (g.in_stalemate()) over = 'stalemate';
    else if (g.insufficient_material()) over = 'insufficient';
    else if (g.in_threefold_repetition()) over = 'repetition';
    else if (g.in_draw()) over = 'fifty';
    const r = await CxApi.move({ from: m.from, to: m.to, promotion: m.promotion, san: m.san }, g.fen(), over);
    S.pending = false;
    if (!r.ok) {                                // رفضها السيرفر → تراجع ثم مزامنة
      g.undo(); render(); toast('تعذّر إرسال النقلة'); CxApi.beatNow(); return;
    }
    onRow(r.row, 'move');
  }

  function handleRpc(r) { if (r && r.ok) onRow(r.row, 'rpc'); else toast('تعذّر تنفيذ الطلب'); }

  // ───────── عرض التعادل ─────────
  function drawOfferUI(row) {
    const offer = row.draw_offer, active = row.status === 'active';
    $('draw-banner').classList.toggle('hidden', !(active && offer && offer !== S.myColor));
    $('btn-draw').disabled = !!(active && offer === S.myColor);
    $('btn-draw').title = offer === S.myColor ? 'بانتظار رد الخصم' : 'عرض تعادل';
  }

  // ───────── إشعارات الاتصال ─────────
  function uiTick() {
    if (!S.started || S.ended) return;
    const age = (Date.now() - S.oppBeatAt) / 1000;
    const ob = $('opp-banner');
    if (age > 2.5) { ob.classList.remove('hidden'); ob.textContent = `📡 خصمك يفقد الاتصال… تنتهي المباراة لصالحك بعد ${Math.max(0, Math.ceil(OPP_TIMEOUT - age))} ث`; }
    else ob.classList.add('hidden');
    const nb = $('net-banner');
    if (S.net.fails >= 2) { nb.classList.remove('hidden'); nb.textContent = '⚠️ اتصالك بالإنترنت ضعيف — قد تخسر المباراة بالانقطاع'; }
    else nb.classList.add('hidden');
    $('opp-dot').className = 'live ' + (age > 2.5 ? 'bad' : 'ok');
    $('me-dot').className = 'live ' + (S.net.fails >= 2 ? 'bad' : 'ok');
    $('ping').textContent = S.net.ms ? S.net.ms + ' ms' : '';
  }

  // ───────── النهاية ─────────
  async function endGame(row) {
    if (S.ended) return;
    S.ended = true; render();
    CxApi.detach();
    sndEnd();
    const iWon = Number(row.winner_id) === Number(me.id);
    const kind = row.result === 'draw' ? 'draw' : (row.result === 'abandoned' ? 'abandoned' : (iWon ? 'win' : 'lose'));
    const ov = $('result-overlay');
    ov.className = 'overlay ' + kind;
    $('res-title').textContent = { win: 'النصر 🎉', lose: 'هزيمة', draw: 'تعادل 🤝', abandoned: 'أُلغيت المباراة' }[kind];
    let reason = REASONS[row.end_reason] || '';
    if (row.end_reason === 'disconnect') reason = iWon ? 'انقطع اتصال الخصم' : 'انقطع اتصالك';
    if (row.end_reason === 'resign') reason = iWon ? 'استسلم الخصم' : 'استسلمت';
    $('res-reason').textContent = reason;
    const rw = row.rewards && row.rewards[String(me.id)];
    const fmt = (n) => (n > 0 ? '+' : '') + n;
    $('res-level').textContent = rw ? fmt(rw.level) : '0';
    $('res-coin').textContent = rw ? fmt(rw.coin) : '0';
    $('res-rewards').classList.toggle('hidden', !rw);
    ov.classList.remove('hidden');
    await refreshStats();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
