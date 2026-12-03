/* ══ chess-app.js — تدفق اللعبة: لوبي ← بحث ← مباراة ← نتيجة ══ */
(function () {
  const OPP_TIMEOUT = 7;                       // نفس chess_beat_timeout في SQL (بالثواني)
  const TURN_LIMIT = 60;                       // نفس chess_turn_limit في SQL — مهلة كل نقلة (بالثواني)
  const LOW_AT = 10;                           // يتحوّل العدّاد للأحمر عند هذا الحد
  const PRESENCE_MS = 5000;                    // نبضة time-in-web (الحضور في الموقع)                       // نفس chess_beat_timeout في SQL (بالثواني)
  const REWARDS = { win: '+3 نقاط و +10 عملات', lose: '-2 نقاط', draw: '+2 نقاط و +5 عملات' };  // للعرض فقط — القيم الفعلية في SQL
  const REASONS = {
    checkmate: 'كش مات', resign: 'استسلام', disconnect: 'انقطاع اتصال', stalemate: 'تعادل بالجمود (Stalemate)',
    repetition: 'تعادل بتكرار الوضع', insufficient: 'تعادل لعدم كفاية القطع', fifty: 'تعادل بقاعدة الخمسين نقلة',
    timeout: 'انتهى وقت الدور (60 ثانية)', agreement: 'تعادل بالاتفاق', draw: 'تعادل', cancelled: 'أُلغي البحث', left: 'غادر الخصم'
  };

  const $ = (id) => document.getElementById(id);
  let me = null;
  const S = { row: null, game: null, myColor: 'w', started: false, ended: false, selected: null, targets: [], pending: false,
              oppBeatVal: null, oppBeatAt: 0, turnLocalAt: 0, moveCount: -1, msgSeen: '', timedOut: false, rsKind: null, rsTimer: null, net: { ok: true, fails: 0 }, searchId: null, promo: null, sound: true };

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
    renderAvatar();
    refreshStats();
    startPresence();
    pollOnline(); setInterval(pollOnline, 5000);
    $('btn-rules').onclick = () => $('rules-overlay').classList.remove('hidden');
    $('rules-close').onclick = () => $('rules-overlay').classList.add('hidden');
    $('rules-overlay').addEventListener('click', (e) => { if (e.target.id === 'rules-overlay') $('rules-overlay').classList.add('hidden'); });
    $('chat-send').addEventListener('click', sendChat);
    $('chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendChat(e); } });
    $('msg-close').onclick = () => { $('msg-banner').classList.add('hidden'); };
    $('btn-play').onclick = startSearch;
    $('btn-cancel').onclick = cancelSearch;
    $('btn-resign').onclick = () => { if (confirm('هل تريد الاستسلام؟ ستخسر المباراة.')) CxApi.resign().then(handleRpc); };
    $('btn-draw').onclick = () => { CxApi.draw('offer').then(handleRpc); toast('تم إرسال عرض التعادل'); };
    $('draw-accept').onclick = () => CxApi.draw('accept').then(handleRpc);
    $('draw-decline').onclick = () => CxApi.draw('decline').then(handleRpc);
    $('btn-continue').onclick = () => { if ($('btn-continue').disabled) return; closeResult(); resetState(); refreshStats(); };
    $('btn-again').onclick = () => { if ($('btn-again').disabled) return; closeResult(); resetState(); refreshStats(); startSearch(); };
    $('btn-sound').onclick = (e) => { S.sound = !S.sound; e.currentTarget.innerHTML = S.sound ? '<i class="fa-solid fa-volume-high"></i>' : '<i class="fa-solid fa-volume-xmark"></i>'; };
    window.addEventListener('beforeunload', (e) => { if (S.started && !S.ended) { e.preventDefault(); e.returnValue = ''; } });
    CxSettings.init(() => { if (S.game && S.started) render(); });   // إعادة رسم فورية عند تغيير الإعدادات
    setInterval(uiTick, 250);
    show('screen-lobby');
    // لو لدي مباراة جارية (إعادة تحميل الصفحة) → استأنفها تلقائياً
    resumeIfAny();
  }

  async function resumeIfAny() {
    const r = await sbFetch(`/rest/v1/chess?status=in.(active)&or=(white_id.eq.${me.id},black_id.eq.${me.id})&select=*&order=created_at.desc&limit=1`, { method: 'GET' }, 1);
    if (Array.isArray(r) && r[0]) { toast('استئناف مباراتك الجارية…'); const x = await CxApi.findOrCreate(me.name); if (x.ok) enter(x.row); }
  }

  // الأفاتار: من عمود avatar_url في صف اللاعب بجدول system (يُحدَّث في refreshStats)
  function renderAvatar() {
    const box = $('lobby-avatar'); box.innerHTML = '';
    const initial = ((me.name || '؟').trim()[0] || '؟').toUpperCase();
    const fallback = () => { box.innerHTML = ''; box.textContent = initial; };
    if (me.avatar_url) {
      const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onerror = fallback; img.src = me.avatar_url; box.appendChild(img);
    } else fallback();
  }

  async function refreshStats() {
    const r = await sbFetch(`/rest/v1/system?id=eq.${me.id}&select=level,coin,avatar_url,name`, { method: 'GET' }, 1);
    if (Array.isArray(r) && r[0]) {
      me.level = r[0].level || 0; me.coin = r[0].coin || 0;
      me.avatar_url = r[0].avatar_url || '';
      if (r[0].name) me.name = r[0].name;
      try { localStorage.setItem('genius_user', JSON.stringify(me)); } catch (e) {}
      $('lobby-name').textContent = me.name || 'لاعب';
      renderAvatar();
    }
    $('lobby-level').textContent = me.level || 0;
    $('lobby-coin').textContent = me.coin || 0;
  }

  // ───────── الحضور: نبضة time-in-web ما دام اللاعب في صفحة الشطرنج (تستمر أثناء المباراة) ─────────
  // نفس دالة الصفحة الرئيسية (core.js → _sendWebHeartbeat) لكن بمؤقت Worker حتى لا يتباطأ في الخلفية
  function sendPresence() {
    try { currentUser = me; _sendWebHeartbeat(); } catch (e) { console.error('[chess] presence', e); }
  }
  function startPresence() {
    sendPresence();
    try {
      const blob = new Blob(['setInterval(function(){postMessage(1)},' + PRESENCE_MS + ')'], { type: 'text/javascript' });
      const w = new Worker(URL.createObjectURL(blob)); w.onmessage = sendPresence;
    } catch (e) { setInterval(sendPresence, PRESENCE_MS); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sendPresence(); });
  }
  // عدد المتصلين بالموقع كله = من نبضت time-in-web خلال آخر 12 ثانية (نفس منطق الصفحة الرئيسية)
  async function pollOnline() {
    if (S.started && !S.ended) return;
    const since = new Date(Date.now() - 12000).toISOString();
    const r = await sbFetch(`/rest/v1/system?time-in-web=gte.${encodeURIComponent(since)}&select=id`, { method: 'GET' }, 0);
    if (Array.isArray(r)) $('online-count').textContent = Math.max(r.length, 1);
  }

  function resetState() {
    CxApi.detach();
    Object.assign(S, { row: null, game: null, started: false, ended: false, timedOut: false, turnLocalAt: 0, moveCount: -1, msgSeen: '', selected: null, targets: [], pending: false, oppBeatVal: null, searchId: null, promo: null });
    $('chat-moves').innerHTML = ''; $('msg-banner').classList.add('hidden'); $('chat-input').value = ''; $('draw-banner').classList.add('hidden'); $('opp-banner').classList.add('hidden'); $('net-banner').classList.add('hidden');
    show('screen-lobby');
  }

  // ───────── البحث ─────────
  async function startSearch() {
    show('screen-search');
    const r = await CxApi.findOrCreate(me.name);
    if (!r.ok) { toast(errText('تعذّر البدء، حاول مرة أخرى', r)); show('screen-lobby'); return; }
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
    msgUI(row);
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
    S.oppBeatAt = Date.now(); S.turnLocalAt = Date.now();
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
    if (mv.length !== S.moveCount) { S.moveCount = mv.length; S.turnLocalAt = Date.now(); }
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
    const fmt = (arr, color) => arr.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(t => `<span class="cp ${color}">${CxBoard.glyph(t, color)}</span>`).join('');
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
      b.className = 'pc ' + (S.myColor === 'w' ? 'white' : 'black'); b.textContent = CxBoard.glyph(t, S.myColor);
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
      g.undo(); render(); toast(errText('تعذّر إرسال النقلة', r)); CxApi.beatNow(); return;
    }
    onRow(r.row, 'move');
  }

  // يُظهر سبب الفشل الفعلي القادم من السيرفر (يساعد في التشخيص) ويطبعه في الكونسول
  function errText(base, r) {
    const why = r && r.error && r.error !== 'network' ? r.error : '';
    if (r && !r.ok) console.error('[chess]', base, r);
    return why ? base + ' — ' + String(why).slice(0, 80) : base;
  }
  function handleRpc(r) { if (r && r.ok) onRow(r.row, 'rpc'); else toast(errText('تعذّر تنفيذ الطلب', r)); }

  // ───────── عرض التعادل ─────────
  function drawOfferUI(row) {
    const offer = row.draw_offer, active = row.status === 'active';
    $('draw-banner').classList.toggle('hidden', !(active && offer && offer !== S.myColor));
    $('btn-draw').disabled = !!(active && offer === S.myColor);
    $('btn-draw').title = offer === S.myColor ? 'بانتظار رد الخصم' : 'عرض تعادل';
  }

  // ───────── رسائل الخصم (آخر رسالة فقط — تظهر عند المستلِم ولا تظهر عند المُرسِل) ─────────
  function msgUI(row) {
    const m = row.message, box = $('msg-banner');
    const fromOpp = m && m.text && Number(m.from) !== Number(me.id);
    if (!(row.status === 'active' && fromOpp)) { box.classList.add('hidden'); return; }
    const key = (m.n || 0) + '|' + m.text;
    if (key === S.msgSeen) return;                       // نفس الرسالة (تحديثات أخرى للصف) — لا نعيد إظهارها بعد إغلاقها
    S.msgSeen = key;
    $('msg-from').textContent = (m.name || 'الخصم') + ': ';
    $('msg-text').textContent = m.text;
    box.classList.remove('hidden');
    beep(660, 0.09, 0.05);
  }
  let chatBusy = false;
  async function sendChat(e) {
    if (e && e.preventDefault) e.preventDefault();
    const inp = $('chat-input'), text = inp.value.trim();
    if (!text || chatBusy || !S.started || S.ended) return;
    chatBusy = true; inp.value = ''; $('chat-send').disabled = true;
    const r = await CxApi.say(text);
    if (r.ok) onRow(r.row, 'say'); else { inp.value = text; toast(errText('تعذّر إرسال الرسالة', r)); }
    setTimeout(() => { chatBusy = false; $('chat-send').disabled = false; }, 800);
  }

  // ───────── مهلة الدور (60 ثانية) ─────────
  function turnLeft() {
    const row = S.row;
    const start = row ? CxApi.parseTs(row.turn_started_at) : NaN;
    if (!isNaN(start) && CxApi.clockReady()) return TURN_LIMIT - (CxApi.serverNow() - start) / 1000;
    return TURN_LIMIT - (Date.now() - S.turnLocalAt) / 1000;      // احتياط: من لحظة رؤية النقلة محلياً
  }
  function timerUI() {
    const active = S.row && S.row.status === 'active';
    const left = active ? Math.min(TURN_LIMIT, turnLeft()) : TURN_LIMIT;
    const myTurn = S.game && S.game.turn() === S.myColor;
    $('timer-num').textContent = Math.max(0, Math.ceil(left));
    $('turn-timer').className = 'timer ' + (myTurn ? 'mine ' : '') + (left <= LOW_AT ? 'low' : '');
    $('timer-fill').style.width = Math.max(0, Math.min(100, left / TURN_LIMIT * 100)) + '%';
    $('timer-bar').className = 'timer-bar ' + (myTurn ? 'mine ' : '') + (left <= LOW_AT ? 'low' : '');
    // انتهت مهلتي → أُقطع الاتصال (أوقف النبضات) فيخسر السيرفر المباراة بالتايم أوت/الانقطاع
    if (active && myTurn && !S.pending && !S.promo && left <= 0 && !S.timedOut) selfTimeout();
  }
  async function selfTimeout() {
    S.timedOut = true; S.ended = true;
    const id = CxApi.gameId();
    CxApi.detach();                       // لا مزيد من النبضات ولا Realtime
    S.selected = null; S.targets = []; $('promo').classList.add('hidden');
    render(); sndEnd();
    showResultBox({ kind: 'lose', reason: 'انتهى وقت دورك (60 ثانية) وقُطع اتصالك', rewards: null, expected: true, oldLevel: me.level || 0, oldCoin: me.coin || 0 });
    $('btn-again').disabled = true; $('btn-continue').disabled = true;
    // اجلب الصف النهائي (يُنهيه السيرفر عبر نبضات الخصم) لعرض النقاط الفعلية
    for (let i = 0; i < 14; i++) {
      await new Promise(r => setTimeout(r, 1800));
      const row = await CxApi.fetchRow(id);
      if (row && row.status === 'finished') { await showResult(row); break; }
    }
    $('btn-again').disabled = false; $('btn-continue').disabled = false;
  }

  // ───────── إشعارات الاتصال ─────────
  function uiTick() {
    if (!S.started || S.ended) return;
    timerUI();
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
    await showResult(row);
  }

  async function showResult(row) {
    const iWon = Number(row.winner_id) === Number(me.id);
    const kind = row.result === 'draw' ? 'draw' : (row.result === 'abandoned' ? 'abandoned' : (iWon ? 'win' : 'lose'));
    let reason = REASONS[row.end_reason] || '';
    if (row.end_reason === 'disconnect') reason = iWon ? 'انقطع اتصال الخصم' : 'انقطع اتصالك';
    if (row.end_reason === 'resign') reason = iWon ? 'استسلم الخصم' : 'استسلمت';
    if (row.end_reason === 'timeout') reason = iWon ? 'انتهى وقت الخصم (60 ثانية) وقُطع اتصاله' : 'انتهى وقتك (60 ثانية) وقُطع اتصالك';
    const rw = row.rewards && row.rewards[String(me.id)];
    const err = row.rewards && row.rewards.error;
    await refreshStats();                                   // القيم الجديدة بعد تطبيق السيرفر للنقاط
    const dl = rw ? rw.level : 0, dc = rw ? rw.coin : 0;
    showResultBox({ kind, reason, rewards: rw || null, err, oldLevel: Math.max(0, (me.level || 0) - dl), oldCoin: Math.max(0, (me.coin || 0) - dc) });
  }

  // ───────── شاشة النتيجة (نفس تصميم showMatchResult في match.js) ─────────
  function closeResult() { clearTimeout(S.rsTimer); S.rsKind = null; $('result-screen').classList.remove('show'); }

  function animateCounter(el, from, to, duration, onDone) {
    const start = performance.now(), range = to - from;
    function step(now) {
      const t = Math.min((now - start) / duration, 1), ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      el.textContent = Math.round(from + range * ease);
      if (t < 1) requestAnimationFrame(step); else { el.textContent = to; if (onDone) onDone(); }
    }
    requestAnimationFrame(step);
  }

  function showResultBox({ kind, reason, rewards, err, expected, oldLevel, oldCoin }) {
    const screen = $('result-screen'), header = $('rs-header'), title = $('rs-title');
    if (S.rsKind !== kind) {                                // أول ظهور أو تغيّر النتيجة → أعد التأثير
      header.classList.remove('rs-win', 'rs-lose', 'rs-draw');
      header.classList.add(kind === 'win' ? 'rs-win' : kind === 'lose' ? 'rs-lose' : 'rs-draw');
      title.textContent = { win: 'النصر', lose: 'هزيمة', draw: 'تعادل', abandoned: 'أُلغيت المباراة' }[kind];
      const burst = $('rs-header-burst'), nb = burst.cloneNode(true); burst.parentNode.replaceChild(nb, burst);
    }
    S.rsKind = kind;
    $('rs-reason').textContent = reason || '';
    screen.classList.add('show');

    // الدلتا: الفعلية من السيرفر، أو المتوقعة مؤقتاً (مهلة)، وإلا صفر
    let levelD = 0, coinD = 0;
    if (rewards) { levelD = rewards.level; coinD = rewards.coin; }
    else if (expected) { levelD = kind === 'win' ? 3 : kind === 'draw' ? 2 : -2; coinD = kind === 'win' ? 10 : kind === 'draw' ? 5 : 0; }
    levelD = Math.max(levelD, -oldLevel);                   // لا ينزل تحت الصفر

    const coinArr = $('rs-coin-arr'), levelArr = $('rs-level-arr'), coinVal = $('rs-coin-val'), levelVal = $('rs-level-val');
    coinArr.className = coinD > 0 ? 'fa-solid fa-arrow-up rs-arr-up' : 'rs-arr-hide';
    levelArr.className = levelD > 0 ? 'fa-solid fa-arrow-up rs-arr-up' : levelD < 0 ? 'fa-solid fa-arrow-down rs-arr-down' : 'rs-arr-hide';
    coinVal.textContent = oldCoin; levelVal.textContent = oldLevel;
    clearTimeout(S.rsTimer);
    S.rsTimer = setTimeout(() => {
      if (coinD !== 0) animateCounter(coinVal, oldCoin, oldCoin + coinD, 800, () => { coinArr.className = 'rs-arr-hide'; });
      if (levelD !== 0) animateCounter(levelVal, oldLevel, oldLevel + levelD, 800, () => { if (levelD > 0) levelArr.className = 'rs-arr-hide'; });
    }, 1200);

    const note = $('res-note'); note.classList.toggle('hidden', !err);
    if (err) { note.textContent = 'تعذّر تحديث النقاط من الخادم: ' + err; console.error('[chess] rewards error:', err); }
    loadResultLeaderboard(levelD);
  }

  async function loadResultLeaderboard(levelD) {
    const el = $('rs-lb-content');
    const dash = () => { el.innerHTML = '<div style="text-align:center;padding:14px;font-size:11px;color:rgba(255,255,255,0.35)">—</div>'; };
    try {
      const rows = await sbFetch('/rest/v1/system?select=id,name,avatar_url,level&order=level.desc&limit=20', { method: 'GET' }, 1);
      if (!Array.isArray(rows) || !rows.length) return dash();
      const myIdx = rows.findIndex(r => Number(r.id) === Number(me.id));
      let start = Math.max(0, myIdx - 1), end = Math.min(rows.length, start + 4); start = Math.max(0, end - 4);
      el.innerHTML = '';
      rows.slice(start, end).forEach((r, i) => {
        const row = document.createElement('div'); row.className = 'rs-lb-row' + (Number(r.id) === Number(me.id) ? ' me-row' : '');
        const rank = document.createElement('div'); rank.className = 'rs-lb-rank'; rank.textContent = start + i + 1;
        const av = document.createElement('div'); av.className = 'rs-lb-av';
        const initial = ((r.name || '?')[0] || '?').toUpperCase();
        if (r.avatar_url) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onerror = () => { av.textContent = initial; }; im.src = r.avatar_url; av.appendChild(im); } else av.textContent = initial;
        const nm = document.createElement('div'); nm.className = 'rs-lb-name'; nm.textContent = r.name || '—';
        const pts = document.createElement('div'); pts.className = 'rs-lb-pts'; pts.innerHTML = (r.level || 0) + ' <i class="fa-solid fa-star" style="font-size:9px;opacity:0.5"></i>';
        row.append(rank, av, nm, pts); el.appendChild(row);
      });
      const meRow = el.querySelector('.me-row');
      if (meRow && levelD !== 0) setTimeout(() => { meRow.style.transform = levelD > 0 ? 'translateY(-5px) scale(1.03)' : 'translateY(5px)'; setTimeout(() => { meRow.style.transform = ''; }, 700); }, 950);
    } catch (e) { dash(); }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
