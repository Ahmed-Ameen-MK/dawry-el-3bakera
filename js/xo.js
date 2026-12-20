// xo.js — إكس أو PvP بنظام Realtime كامل
// الحالة كلها في صف واحد بجدول xo (الدوال في xo/supabase-xo.sql) — يعتمد على core.js و xo-api.js

const MOVE_TIME   = 10;   // ثواني لكل حركة (يطابق xo_move_limit في SQL)
const WIN_ROUNDS  = 3;    // الجولات اللازمة للفوز (يطابق win_rounds في SQL)
const SEARCH_TIME = 60;   // مهلة البحث عن خصم
const BEAT_TIMEOUT = 7;   // ثواني بلا نبضة = انقطاع (يطابق xo_beat_timeout في SQL)
const HISTORY_MAX = 50;

// ════ STATE ════
let me = null;
const S = {
  game: null, mySym: null, oppSym: null, opp: null,
  inGame: false, ended: false, searching: false,
  hold: false, holdTimer: null, shownRound: 0,
  timer: null, searchTimer: null, searchLeft: SEARCH_TIME,
  netFails: 0, moving: false, rsTimer: null, rsKind: null
};

const $ = (id) => document.getElementById(id);

// ════ UTILS ════
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('screen-' + name).classList.add('active');
}

function xoToast(msg) {
  const n = $('xo-toast'); if (!n) return;
  n.textContent = msg; n.classList.add('on');
  clearTimeout(xoToast._t); xoToast._t = setTimeout(() => n.classList.remove('on'), 2800);
}

function setAvatar(el, url, name) {
  el.textContent = '';
  const initial = ((name || '?').trim()[0] || '?').toUpperCase();
  if (url) {
    const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer';
    im.onerror = () => { el.textContent = initial; };
    im.src = url; el.appendChild(im);
  } else el.textContent = initial;
}

function playSound(file) {
  try { const a = new Audio('voices/' + file); a.volume = 0.85; a.play().catch(() => {}); } catch (e) {}
}

function saveMe() { try { localStorage.setItem('genius_user', JSON.stringify(me)); } catch (e) {} }

// ════ INIT ════
function init() {
  try { me = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
  if (!me || !me.id) { showScreen('noauth'); return; }
  currentUser = me;                                   // متغير core.js المشترك
  XoApi.init(me.id, onRow, onNet);
  renderLobby();
  refreshStats();
  startTimeHeartbeat();                               // time-in-web: "متصل الآن" خارج المباراة
  showScreen('lobby');
  resumeIfAny();
}

function renderLobby() {
  setAvatar($('lobby-avatar'), me.avatar_url, me.name);
  $('lobby-name').textContent = me.name || 'لاعب';
  $('lobby-pts').textContent = me.level || 0;
  $('lobby-coin').textContent = me.coin || 0;
  renderHistory();
}

async function refreshStats() {
  const r = await sbFetch(`/rest/v1/system?id=eq.${me.id}&select=level,coin,avatar_url,name`, { method: 'GET' }, 1);
  if (Array.isArray(r) && r[0]) {
    me.level = r[0].level || 0; me.coin = r[0].coin || 0;
    me.avatar_url = r[0].avatar_url || '';
    if (r[0].name) me.name = r[0].name;
    saveMe();
  }
  if ($('screen-lobby').classList.contains('active')) renderLobby();
}

// مباراة جارية (إعادة تحميل الصفحة وسط المباراة) → استأنفها مباشرة
async function resumeIfAny() {
  const g = await XoApi.findMine();
  if (g && g.status === 'active' && !S.inGame && !S.searching) { S.game = g; enterGame(g, true); }
}

// ════ سجل المباريات (localStorage) — نفس مفتاح match.js لتظهر في "حسابي" أيضاً ════
function historyKey() { return 'genius_match_history_' + me.id; }
function readHistory() { try { return JSON.parse(localStorage.getItem(historyKey()) || '[]'); } catch (e) { return []; } }

function saveHistory(entry) {
  let h = readHistory();
  if (h.some(m => m.gid && m.gid === entry.gid)) return;     // لا تكرار لنفس المباراة
  h.unshift(entry);
  if (h.length > HISTORY_MAX) h = h.slice(0, HISTORY_MAX);
  try { localStorage.setItem(historyKey(), JSON.stringify(h)); } catch (e) {}
}

function renderHistory() {
  const box = $('lobby-history'); if (!box) return;
  const list = readHistory().filter(m => m.game === 'xo').slice(0, 5);
  box.textContent = '';
  if (!list.length) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  const title = document.createElement('div'); title.className = 'hist-title';
  title.innerHTML = '<i class="fa-solid fa-clock-rotate-left"></i> آخر مبارياتي';
  box.appendChild(title);
  list.forEach(m => {
    const row = document.createElement('div'); row.className = 'hist-row ' + m.result;
    const res = document.createElement('span'); res.className = 'hist-res'; res.textContent = m.result === 'win' ? 'فوز' : 'خسارة';
    const opp = document.createElement('span'); opp.className = 'hist-opp'; opp.textContent = (m.opp || 'خصم') + ' · ' + m.myPts + ':' + m.oppPts;
    const d = document.createElement('span'); d.className = 'hist-delta';
    const parts = [];
    if (m.levelDelta) parts.push((m.levelDelta > 0 ? '+' : '') + m.levelDelta + '⭐');
    if (m.coinDelta > 0) parts.push('+' + m.coinDelta + '🪙');
    d.textContent = parts.join(' ');
    row.append(res, opp, d); box.appendChild(row);
  });
}

// ════ SEARCH ════
async function startSearch() {
  if (!me || S.searching || S.inGame) return;
  S.searching = true; S.ended = false;
  $('btn-search').disabled = true;
  showScreen('searching');
  $('search-sec').textContent = SEARCH_TIME; $('search-fill').style.width = '100%';
  $('searching-title').textContent = 'جاري البحث عن خصم...';
  $('searching-sub').textContent = 'ننتظر لاعباً آخر يبحث عن مباراة';

  const r = await XoApi.findOrCreate();
  if (!r.ok) {
    S.searching = false; $('btn-search').disabled = false; showScreen('lobby');
    xoToast('تعذّر الاتصال بالخادم، حاول مرة أخرى'); return;
  }
  const g = r.row; S.game = g;
  XoApi.attach(g.id);                                  // Realtime + نبضات (تُبقي غرفة الانتظار حيّة)
  if (g.status === 'active') { enterGame(g); return; }

  S.searchLeft = SEARCH_TIME;
  clearInterval(S.searchTimer);
  S.searchTimer = setInterval(() => {
    S.searchLeft--;
    $('search-sec').textContent = Math.max(0, S.searchLeft);
    $('search-fill').style.width = (Math.max(0, S.searchLeft) / SEARCH_TIME * 100) + '%';
    if (S.searchLeft <= 0) cancelSearch();
  }, 1000);
}

async function cancelSearch() {
  clearInterval(S.searchTimer);
  const id = XoApi.gameId();
  if (id) {
    const r = await XoApi.cancelSearch(id);
    if (r.ok && r.row && r.row.status === 'active') { S.game = r.row; enterGame(r.row); return; }   // وجد خصماً في آخر لحظة
  }
  XoApi.detach();
  S.searching = false; S.game = null;
  $('btn-search').disabled = false;
  showScreen('lobby');
}

// ════ REALTIME ════
function onNet(info) { S.netFails = info.ok ? 0 : info.fails; updateConn(); }

function onRow(row) {
  if (!row || row.id !== XoApi.gameId()) return;
  if (S.game && S.game.id === row.id &&
      XoApi.parseTs(row.updated_at) < XoApi.parseTs(S.game.updated_at)) return;   // صف أقدم وصل متأخراً
  S.game = row;
  if (row.status === 'waiting') return;
  if (row.status === 'active') {
    if (!S.inGame) enterGame(row); else applyRow(row);
  } else if (row.status === 'finished') {
    if (S.inGame) finishGame(row);
    else if (S.searching) {                            // انتهت غرفة الانتظار (ألغتها دالة التنظيف)
      clearInterval(S.searchTimer); XoApi.detach(); S.searching = false; S.game = null;
      $('btn-search').disabled = false; showScreen('lobby');
    }
  }
}

// ════ GAME START ════
function enterGame(row, resumed) {
  clearInterval(S.searchTimer);
  S.searching = false; S.inGame = true; S.ended = false; S.hold = false; S.moving = false;
  clearTimeout(S.holdTimer);
  S.game = row;
  S.shownRound = resumed && row.last_round ? row.last_round.n : 0;   // عند الاستئناف لا نعيد عرض جولة قديمة
  isInMatch = true;                                                    // core.js: أوقف نبضة "متصل" أثناء المباراة

  const iAmP1 = Number(row.p1_id) === Number(me.id);
  S.mySym = iAmP1 ? 'X' : 'O'; S.oppSym = iAmP1 ? 'O' : 'X';
  S.opp = iAmP1 ? { id: row.p2_id, name: row.p2_name, avatar: row.p2_avatar }
                : { id: row.p1_id, name: row.p1_name, avatar: row.p1_avatar };

  setAvatar($('g-my-avatar'), me.avatar_url, me.name);
  $('g-my-name').textContent = me.name || 'أنا';
  $('g-my-role').textContent = S.mySym; $('g-my-role').className = 'ps-role ' + S.mySym.toLowerCase();
  $('g-my-score').className = 'ps-score ' + S.mySym.toLowerCase();

  setAvatar($('g-opp-avatar'), S.opp.avatar, S.opp.name);
  $('g-opp-name').textContent = S.opp.name || 'الخصم';
  $('g-opp-role').textContent = S.oppSym; $('g-opp-role').className = 'ps-role ' + S.oppSym.toLowerCase();
  $('g-opp-score').className = 'ps-score ' + S.oppSym.toLowerCase();

  $('g-round-result').style.display = 'none';
  $('g-opp-left').style.display = 'none';
  closeResult();
  showScreen('game');
  if (XoApi.gameId() !== row.id) XoApi.attach(row.id);
  paintBoard(row.board);
  applyRow(row);
  clearInterval(S.timer); S.timer = setInterval(tickTimer, 250);
}

// ════ APPLY ROW (يُستدعى عند كل تغيير يصل من السيرفر) ════
function applyRow(row) {
  S.game = row;
  const myW  = S.mySym === 'X' ? row.p1_wins : row.p2_wins;
  const oppW = S.mySym === 'X' ? row.p2_wins : row.p1_wins;
  $('g-my-score').textContent = myW; $('g-opp-score').textContent = oppW;

  const lr = row.last_round;
  if (lr && lr.n > S.shownRound) { S.shownRound = lr.n; showRoundResult(lr, row); }

  if (!S.hold) {
    paintBoard(row.board);
    $('g-round-badge').textContent = `جولة ${row.round}`;
  }
  renderTurnUI();
  updateConn();
}

function showRoundResult(lr, row) {
  paintBoard(lr.board, lr.combo);                      // أظهر اللوحة التي انتهت بها الجولة
  $('g-round-badge').textContent = `جولة ${lr.n}`;
  const el = $('g-round-result'); el.style.display = 'flex';
  if (lr.winner === 'draw') {
    el.className = 'round-result draw'; el.innerHTML = '<i class="fa-solid fa-handshake"></i> تعادل!';
  } else if (lr.winner === S.mySym) {
    el.className = 'round-result win'; el.innerHTML = '<i class="fa-solid fa-check-circle"></i> فزت بهذه الجولة!';
  } else {
    el.className = 'round-result lose'; el.innerHTML = '<i class="fa-solid fa-times-circle"></i> خسرت هذه الجولة';
  }
  const final = row.status === 'finished' || row.p1_wins >= WIN_ROUNDS || row.p2_wins >= WIN_ROUNDS;
  if (final) return;                                   // نهاية المباراة: finishGame تتولى الباقي
  S.hold = true;
  const wait = Math.max(900, XoApi.parseTs(row.turn_started_at) - XoApi.serverNow());
  clearTimeout(S.holdTimer);
  S.holdTimer = setTimeout(() => {
    S.hold = false; el.style.display = 'none';
    if (S.game && S.game.status === 'active') { paintBoard(S.game.board); $('g-round-badge').textContent = `جولة ${S.game.round}`; }
    renderTurnUI(); updateConn();
  }, Math.min(wait, 4000));
}

// ════ BOARD ════
function paintCell(cell, ch, win) {
  const c = $('cell-' + cell);
  if (c.dataset.v !== ch) {
    c.dataset.v = ch;
    if (ch === '-') { c.textContent = ''; c.className = 'cell'; }
    else {
      c.innerHTML = `<span class="cell-inner">${ch}</span>`;
      c.className = 'cell taken ' + (ch === 'X' ? 'x-mark' : 'o-mark');
    }
  }
  c.classList.toggle('win-cell', !!win);
}

function paintBoard(board, combo) {
  for (let i = 1; i <= 9; i++) paintCell(i, board[i - 1], combo && combo.includes(i));
}

function enableBoard(on) {
  for (let i = 1; i <= 9; i++) {
    const c = $('cell-' + i);
    const empty = c.dataset.v === '-' || !c.dataset.v;
    c.classList.toggle('disabled', !(on && empty));
  }
}

function renderTurnUI() {
  const g = S.game, txt = $('g-turn-text');
  if (!g || g.status !== 'active' || S.ended) { enableBoard(false); return; }
  if (S.hold) {
    txt.innerHTML = '<i class="fa-solid fa-circle" style="font-size:8px;margin-left:4px;color:var(--ink3)"></i> الجولة التالية بعد لحظات...';
    txt.className = 'turn-text opp-turn'; enableBoard(false); return;
  }
  if (g.turn === S.mySym) {
    txt.innerHTML = `<i class="fa-solid fa-circle" style="font-size:8px;margin-left:4px"></i> دورك (${S.mySym})`;
    txt.className = 'turn-text my-turn'; enableBoard(true);
  } else {
    txt.innerHTML = '<i class="fa-solid fa-circle" style="font-size:8px;margin-left:4px;color:var(--ink3)"></i> دور الخصم...';
    txt.className = 'turn-text opp-turn'; enableBoard(false);
  }
}

// ════ MOVE ════
async function makeMove(cell) {
  const g = S.game;
  if (!g || g.status !== 'active' || S.ended || S.hold || S.moving) return;
  if (g.turn !== S.mySym || g.board[cell - 1] !== '-') return;
  if (XoApi.serverNow() < XoApi.parseTs(g.turn_started_at)) return;
  S.moving = true;
  paintCell(cell, S.mySym); enableBoard(false);        // عرض فوري، والسيرفر هو المرجع
  const r = await XoApi.move(cell);
  S.moving = false;
  if (r.ok) { onRow(r.row, 'move'); return; }
  const row = await XoApi.fetchRow();                  // رفض (دور/خانة/انقطاع) → أعد المزامنة من السيرفر
  if (row) onRow(row, 'resync');
  else { paintBoard(g.board); renderTurnUI(); }
}

// ════ TIMER + اتصال الخصم ════
function tickTimer() {
  const g = S.game, tEl = $('g-turn-timer');
  if (!g || g.status !== 'active') return;
  const elapsed = (XoApi.serverNow() - XoApi.parseTs(g.turn_started_at)) / 1000;
  const sec = Math.ceil(Math.max(0, Math.min(MOVE_TIME, MOVE_TIME - elapsed)));
  tEl.textContent = sec;
  tEl.classList.toggle('urgent', !S.hold && sec <= 3);
  updateConn();
}

function updateConn() {
  const el = $('g-conn'), g = S.game;
  if (!el || !g || g.status !== 'active') return;
  if (S.netFails >= 2) { el.className = 'conn-line warn'; el.innerHTML = '<i class="fa-solid fa-wifi"></i> اتصالك ضعيف… جارٍ إعادة المحاولة'; return; }
  const oppBeat = XoApi.parseTs(S.mySym === 'X' ? g.p2_beat : g.p1_beat);
  const age = isNaN(oppBeat) ? 0 : (XoApi.serverNow() - oppBeat) / 1000;
  if (age > 4.5) {
    const left = Math.max(0, Math.ceil(BEAT_TIMEOUT - age));
    el.className = 'conn-line bad';
    el.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> الخصم غير متصل… تفوز بالمباراة خلال ${left} ث إن لم يعد`;
  } else {
    el.className = 'conn-line ok';
    el.innerHTML = '<i class="fa-solid fa-circle"></i> الخصم متصل';
  }
}

// ════ END MATCH ════
function finishGame(row) {
  if (S.ended) return;
  S.ended = true;
  clearInterval(S.timer); clearTimeout(S.holdTimer);
  XoApi.detach();
  isInMatch = false;
  S.game = row; S.hold = false;
  enableBoard(false);
  $('g-my-score').textContent  = S.mySym === 'X' ? row.p1_wins : row.p2_wins;
  $('g-opp-score').textContent = S.mySym === 'X' ? row.p2_wins : row.p1_wins;

  const iWon = Number(row.winner_id) === Number(me.id);
  const kind = (row.result === 'abandoned' || !row.winner_id) ? 'abandoned' : (iWon ? 'win' : 'lose');
  let delay = 0;
  const lr = row.last_round;
  if (lr && lr.n > S.shownRound) { S.shownRound = lr.n; showRoundResult(lr, row); delay = 1800; }
  if (row.end_reason === 'disconnect') {
    $('g-left-title').textContent = iWon ? 'انقطع اتصال الخصم' : 'انقطع اتصالك';
    $('g-left-sub').textContent = iWon ? 'فزت بسبب انقطاع الخصم' : 'خسرت المباراة بسبب الانقطاع';
    $('g-opp-left').style.display = 'block'; delay = Math.max(delay, 2200);
  }
  setTimeout(() => showFinal(row, kind), delay);
}

async function showFinal(row, kind) {
  await refreshStats();                                 // القيم الجديدة بعد تطبيق السيرفر للنقاط
  const rw = row.rewards && row.rewards[String(me.id)];
  const err = row.rewards && row.rewards.error;
  const dl = rw ? rw.level : 0, dc = rw ? rw.coin : 0;
  const myW  = S.mySym === 'X' ? row.p1_wins : row.p2_wins;
  const oppW = S.mySym === 'X' ? row.p2_wins : row.p1_wins;

  if (kind !== 'abandoned') {
    saveHistory({ date: new Date().toISOString(), result: kind, myPts: myW, oppPts: oppW,
                  coinDelta: dc, levelDelta: dl, opp: S.opp ? S.opp.name : '', game: 'xo', gid: row.id });
  }
  let reason = '';
  if (row.end_reason === 'score') reason = kind === 'win' ? `فزت بـ ${WIN_ROUNDS} جولات (${myW}:${oppW})` : `فاز الخصم بـ ${WIN_ROUNDS} جولات (${myW}:${oppW})`;
  else if (row.end_reason === 'disconnect') reason = kind === 'win' ? 'انقطع اتصال الخصم' : 'انقطع اتصالك';
  else if (kind === 'abandoned') reason = 'أُلغيت المباراة';

  showResultBox({ kind, reason, err, levelD: dl, coinD: dc,
                  oldLevel: Math.max(0, (me.level || 0) - dl), oldCoin: Math.max(0, (me.coin || 0) - dc) });
  S.inGame = false;
}

// ───────── شاشة النتيجة (نفس تصميم matches / chess) ─────────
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

function showResultBox({ kind, reason, err, levelD, coinD, oldLevel, oldCoin }) {
  const screen = $('result-screen'), header = $('rs-header'), title = $('rs-title');
  if (S.rsKind !== kind) {
    header.classList.remove('rs-win', 'rs-lose', 'rs-draw');
    header.classList.add(kind === 'win' ? 'rs-win' : kind === 'lose' ? 'rs-lose' : 'rs-draw');
    title.textContent = { win: 'النصر', lose: 'هزيمة', abandoned: 'أُلغيت المباراة' }[kind];
    const burst = $('rs-header-burst'), nb = burst.cloneNode(true); burst.parentNode.replaceChild(nb, burst);
    if (kind === 'win') playSound('vactory1.mp3');
    else if (kind === 'lose') playSound(['loss1.mp3', 'loss2.mp3'][Math.floor(Math.random() * 2)]);
  }
  S.rsKind = kind;
  $('rs-reason').textContent = reason || '';
  screen.classList.add('show');

  levelD = Math.max(levelD, -oldLevel);                 // لا ينزل تحت الصفر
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
  if (err) { note.textContent = 'تعذّر تحديث النقاط من الخادم: ' + err; console.error('[xo] rewards error:', err); }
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
      const av = document.createElement('div'); av.className = 'rs-lb-av'; setAvatar(av, r.avatar_url, r.name);
      const nm = document.createElement('div'); nm.className = 'rs-lb-name'; nm.textContent = r.name || '—';
      const pts = document.createElement('div'); pts.className = 'rs-lb-pts'; pts.innerHTML = (r.level || 0) + ' <i class="fa-solid fa-star" style="font-size:9px;opacity:0.5"></i>';
      row.append(rank, av, nm, pts); el.appendChild(row);
    });
    const meRow = el.querySelector('.me-row');
    if (meRow && levelD !== 0) setTimeout(() => { meRow.style.transform = levelD > 0 ? 'translateY(-5px) scale(1.03)' : 'translateY(5px)'; setTimeout(() => { meRow.style.transform = ''; }, 700); }, 950);
  } catch (e) { dash(); }
}

// ════ LOBBY ════
function goLobby() {
  closeResult();
  clearInterval(S.timer); clearInterval(S.searchTimer); clearTimeout(S.holdTimer);
  if (XoApi.gameId()) XoApi.detach();
  S.inGame = false; S.searching = false; S.ended = true; S.hold = false; S.game = null;
  isInMatch = false;
  $('btn-search').disabled = false;
  $('g-round-result').style.display = 'none'; $('g-opp-left').style.display = 'none';
  showScreen('lobby');
  renderLobby(); refreshStats();
}

function playAgain() { goLobby(); setTimeout(startSearch, 200); }

// خروج الصفحة أثناء البحث → ألغِ غرفة الانتظار (أثناء المباراة: نبضات الانقطاع تتولى الأمر)
window.addEventListener('pagehide', () => {
  const id = XoApi.gameId();
  if (S.searching && id && me) {
    try {
      fetch(SB_URL + '/rest/v1/rpc/xo_cancel_search', { method: 'POST', keepalive: true, headers: Q_HEADERS,
        body: JSON.stringify({ p_game: id, p_player: Number(me.id) }) });
    } catch (e) {}
  }
});

// ════ BOOT ════
document.addEventListener('DOMContentLoaded', init);
