// ══ match.js — محرك المباراة (صفحة match.html): أسئلة، دردشة، شخصيات، أدوات ══
function showPage() { /* صفحة المباراة ثابتة */ }
let matchInterval = null;
let qTimerInterval = null;
let matchData = null;
let currentQ = null;
let answered = false;
let myMatchPts = 0;
let oppMatchPts = 0;
let matchStartTime = null;
let usedQIds = [];
let matchTotalTimer = null;
let chatPollInterval = null;
let lastChatTs = 0;
// ==================== OFFLINE MODE ====================

function startOfflineMatch() {
  // ابدأ مباراة offline محلية
  isOfflineMatch = true;
  _matchResultShown = false; // إعادة تعيين لمنع تكرار شاشة النتيجة
  opponent = { id: 'cpu', name: 'النمط الفردي', country: '🤖', level: 0, avatar_url: '' };
  myMatchPts = 0;
  oppMatchPts = 0;
  usedQIds = [];
  matchStartTime = Date.now();
  isInMatch = true;
  history.pushState(null, '', window.location.href);

  document.getElementById('my-name-m').textContent = currentUser ? currentUser.name : 'أنت';
  document.getElementById('my-pts-m').textContent = '0';
  document.getElementById('my-country-m').textContent = currentUser ? (currentUser.country || '') : '';
  document.getElementById('opp-name-m').textContent = 'النمط الفردي';
  document.getElementById('opp-pts-m').textContent = '-';
  document.getElementById('opp-country-m').textContent = '🤖';

  const myAvatarEl = document.getElementById('my-avatar-m');
  if (myAvatarEl && currentUser) {
    if (currentUser.avatar_url) {
      myAvatarEl.innerHTML = `<img src="${currentUser.avatar_url}" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentElement.textContent='${currentUser.name ? currentUser.name[0].toUpperCase() : '?'}'">`;
    } else {
      myAvatarEl.textContent = currentUser.name ? currentUser.name[0].toUpperCase() : '?';
    }
  }
  const oppAvatarEl = document.getElementById('opp-avatar-m');
  if (oppAvatarEl) oppAvatarEl.innerHTML = '<i class="fa-solid fa-robot" style="font-size:20px;color:rgba(255,255,255,0.7)"></i>';

  // أخفِ الدردشة
  document.getElementById('match-chat').style.display = 'none';

  showPage('match');

  // Match total timer: 5 minutes
  matchTotalTimer = setInterval(() => {
    const elapsed = Date.now() - matchStartTime;
    const remaining = (5 * 60 * 1000) - elapsed;
    if (remaining <= 0) { endOfflineMatch('time'); return; }
    const h = Math.floor(remaining / 3600000);
    const m = Math.floor((remaining % 3600000) / 60000);
    const s = Math.floor((remaining % 60000) / 1000);
    document.getElementById('match-timer-display').textContent =
      `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }, 1000);

  loadNextOfflineQuestion();
}

function loadNextOfflineQuestion() {
  const available = QUESTIONS.filter(q => !usedQIds.includes(q.id));
  if (!available.length) { endOfflineMatch('time'); return; }
  const q = available[Math.floor(Math.random() * available.length)];
  usedQIds.push(q.id);
  currentQ = q;
  answered = false;
  renderQuestion(q);
  startOfflineQTimer();
}

function startOfflineQTimer() {
  clearInterval(qTimerInterval);
  let t = 30; // 30 ثانية بدلاً من 60
  document.getElementById('q-timer-text').textContent = t;
  document.getElementById('q-timer-bar').style.width = '100%';
  document.getElementById('q-timer-bar').style.background = 'var(--blue)';
  qTimerInterval = setInterval(() => {
    t--;
    document.getElementById('q-timer-text').textContent = t;
    document.getElementById('q-timer-bar').style.width = (t / 30 * 100) + '%';
    if (t <= 10) document.getElementById('q-timer-bar').style.background = 'var(--red)';
    if (t <= 0) {
      clearInterval(qTimerInterval);
      setStatus('⏱ انتهى وقت السؤال!', 'warn');
      disableOptions();
      const btns2 = document.querySelectorAll('.option-btn');
      if (btns2[currentQ.a]) btns2[currentQ.a].classList.add('correct');
      setTimeout(() => loadNextOfflineQuestion(), 2200);
    }
  }, 1000);
}

async function answerOfflineQ(idx, btn) {
  if (answered) return;
  answered = true;
  clearInterval(qTimerInterval);
  disableOptions();

  const correct = idx === currentQ.a;
  btn.classList.add(correct ? 'correct' : 'wrong');

  if (correct) {
    playCorrectSound();
    myMatchPts += 10;
    document.getElementById('my-pts-m').textContent = myMatchPts;
    setStatus('إجابة صحيحة! +10 نقاط ✓', 'good');
    if (myMatchPts >= 100) { setTimeout(() => endOfflineMatch('win'), 1500); return; }
    setTimeout(() => loadNextOfflineQuestion(), 1800);
  } else {
    playWrongSound();
    myMatchPts = Math.max(0, myMatchPts - 5);
    document.getElementById('my-pts-m').textContent = myMatchPts;
    const btns = document.querySelectorAll('.option-btn');
    if (btns[currentQ.a]) btns[currentQ.a].classList.add('correct');
    setStatus('❌ إجابة خاطئة!', 'bad');
    setTimeout(() => loadNextOfflineQuestion(), 2200);
  }
}

async function endOfflineMatch(reason) {
  isInMatch = false;
  isOfflineMatch = false;
  clearInterval(matchTotalTimer);
  clearInterval(qTimerInterval);

  let matchResult = '';
  let levelDelta = 0;

  if (reason === 'win') {
    matchResult = 'win';
    levelDelta = 1; // نقطة واحدة فقط في الوضع الفردي
  } else {
    matchResult = myMatchPts >= 50 ? 'draw' : 'lose';
    levelDelta = myMatchPts >= 50 ? 1 : 0;
  }

  if (currentUser && levelDelta > 0) {
    const newLevel = Math.max(0, (currentUser.level || 0) + levelDelta);
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ level: newLevel })
    });
    currentUser.level = newLevel;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
  }

  // اعرض نتيجة مخصصة للوضع الفردي
  showMatchResult(matchResult);
}


// ==================== MATCH (Realtime على جدول matches) ====================
// الحقيقة كلها في صف المباراة: السؤال الحالي، النقاط، الإجابات، موعد السؤال التالي، النتيجة.
// العميل يرسم ما في الصف فقط، والعدّادات تُحسب من ساعة السيرفر (MxApi.serverNow) فيراها اللاعبان متطابقة.
let _mxRow0 = null;          // الصف الذي جاء من صفحة البحث/الاستئناف
let _mx = null;              // أحدث صف وصل
let _mxRank = -1;
let _myIs = 1;               // أنا p1 أم p2
let _mxIntroOver = false, _mxStarted = false, _mxIntroOverAt = 0, _mxAttachAt = 0;
let _chainAsked = false, _finishing = false, _sockOpen = true;
let _lastMsgN = 0, _lastFxN = 0, _oppSeenSeq = 0, _closedSeq = 0;
let _oppLastHb = 0, _oppMs = 0, _goneTries = 0, _goneAt = 0;
let _tickBusy = false, _lastTickCall = 0, _tickTimer = null, _wifiAt = 0;

function _mxTs(t) { return MxApi.parseTs(t); }

// ترتيب الحالات: صف أقدم يصل متأخراً (RPC مقابل Realtime) لا يُرجع الشاشة للخلف
function _mxRankOf(r) {
  if (r.status === 'finished') return 1e9;
  const ans = (r.p1_ans ? 1 : 0) + (r.p2_ans ? 1 : 0);
  return (r.q_seq || 0) * 1000 + (r.q_closed ? 500 : 0) + ans * 100;
}

function startMatch(opp) {
  opponent = opp;
  myMatchPts = 0; oppMatchPts = 0; usedQIds = [];
  isInMatch = true; _matchResultShown = false; _finishing = false;
  _mxIntroOver = false; _mxStarted = false; _mxRank = -1; _chainAsked = false;
  _oppSeenSeq = 0; _closedSeq = 0; qSeq = 0; qChain = []; oppAnsweredIdx = null;
  _lastMsgN = (_mxRow0.message && _mxRow0.message.n) || 0;
  _lastFxN  = (_mxRow0.fx && _mxRow0.fx.n) || 0;
  _oppLastHb = Date.now(); _mxAttachAt = Date.now(); _goneTries = 0; _goneAt = 0; _sockOpen = true;
  history.pushState(null, '', window.location.href); // لاعتراض زر الرجوع
  resetChainState();

  MxApi.init(currentUser.id, { row: onMatchRow, hb: onOppHb, sec: matchSecond, sock: onMxSock });
  MxApi.attach(_mxRow0.id);
  onMatchRow(_mxRow0, 'boot');

  // شاشة البرق حتى لحظة play_at (بتوقيت السيرفر — واحدة للاعبين)
  showMatchIntroScreen(opp, () => { _mxIntroOver = true; _mxIntroOverAt = Date.now(); tryBeginMatch(); });
}

// سلسلة الأسئلة: أول عميل يفتح الصفحة يكتبها، والسيرفر يقبلها مرة واحدة فقط
function _ensureChain(row) {
  if (row.chain || _chainAsked || typeof QUESTIONS === 'undefined') return;
  _chainAsked = true;
  MxApi.setChain(buildQuestionChain().join(','));
}

function onMxSock(s) {
  _sockOpen = !!s.open;
  if (s.open) { _oppLastHb = Date.now(); _goneTries = 0; }   // لا أحكم على الخصم وأنا كنت مقطوعاً
}
function onOppHb(p) { _oppLastHb = Date.now(); _oppMs = Number(p.ms) || 1; _goneTries = 0; }

function onMatchRow(row, src) {
  if (!row || !row.id || row.id !== MxApi.gameId()) return;
  const rk = _mxRankOf(row);
  if (rk < _mxRank) return;                      // نسخة أقدم
  _mxRank = rk; _mx = row;
  _myIs = Number(row.p1_id) === Number(currentUser.id) ? 1 : 2;
  if (!isInMatch) return;

  handleMsgFromRow(row);
  handleFxFromRow(row);
  if (row.status === 'finished') { onMatchFinished(row); return; }
  _ensureChain(row);
  tryBeginMatch();
  if (_mxStarted) syncFromRow(row);
}

function tryBeginMatch() {
  if (_mxStarted || !_mxIntroOver || !_mx || !_mx.chain || _mx.status !== 'active') return;
  _mxStarted = true;
  qChain = parseChain(_mx.chain);
  _actuallyStartMatch(opponent);
  syncFromRow(_mx);
  _scheduleTickFor(_mx);
}

function _setPts(elId, val, prev) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = val;
  if (val !== prev) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 300); }
}

function syncFromRow(row) {
  const my = _myIs === 1 ? 'p1' : 'p2', op = _myIs === 1 ? 'p2' : 'p1';
  const mp = row[my + '_pts'] || 0, opp = row[op + '_pts'] || 0;
  if (mp !== myMatchPts)  { _setPts('my-pts-m', mp, myMatchPts);  myMatchPts = mp; }
  if (opp !== oppMatchPts) { _setPts('opp-pts-m', opp, oppMatchPts); oppMatchPts = opp; }
  currentUser.points = mp;

  if (row.q_seq && row.q_seq !== qSeq) showRowQuestion(row);
  if (!currentQ) return;
  handleAnswersFromRow(row, my, op);
  if (row.q_closed && _closedSeq !== qSeq) {
    _closedSeq = qSeq;
    disableOptions();
    answered = true;
    const btns = document.querySelectorAll('.option-btn');
    if (btns[currentQ.a]) btns[currentQ.a].classList.add('correct');
    const a1 = row.p1_ans, a2 = row.p2_ans;
    if (a1 === 'timeout' || a2 === 'timeout') setStatus('⏱ انتهى وقت السؤال!', 'warn');
  }
  _scheduleTickFor(row);
}

// عرض سؤال الصف الحالي (يُحدَّد بـ q_idx داخل السلسلة، والاثنان يريان نفس السؤال)
function showRowQuestion(row) {
  if (!qChain.length) return;
  let idx = Number(row.q_idx) || 0, guard = 0, q = null;
  while (guard++ < qChain.length) {
    q = QUESTIONS.find(x => Number(x.id) === Number(qChain[idx % qChain.length]));
    if (q) break;
    idx++;                                           // id غير موجود → تخطَّ (نفس السلوك عند الاثنين)
  }
  if (!q) return;
  qSeq = row.q_seq;
  qChainIdx = idx % qChain.length;
  usedQIds.push(q.id);
  currentQ = q;
  answered = false;
  oppAnsweredIdx = null;
  _timeWarnPlayed = false;
  _replaceUsed(false);
  hideOppCallingFriend();
  renderQuestion(q);
  updateQTimerUI();
}

function handleAnswersFromRow(row, my, op) {
  const myAns = row[my + '_ans'], oppAns = row[op + '_ans'];

  // إجابتي موجودة في الصف ولم أضغط في هذه الجلسة (استئناف بعد إعادة تحميل)
  if (myAns && !answered) { answered = true; disableOptions(); }

  // إجابة الخصم (تُعالَج مرة واحدة لكل سؤال)
  if (oppAns && oppAns !== 'timeout' && _oppSeenSeq !== qSeq) {
    _oppSeenSeq = qSeq;
    const btns = document.querySelectorAll('.option-btn');
    if (oppAns === 'correct') {
      oppAnsweredIdx = 'correct';
      if (!myAns) {
        playHijackSound();
        setStatus('⚡ خصمك خطف السؤال!', 'warn');
        disableOptions(); answered = true;
      } else {
        setStatus('⚡ خصمك أجاب صحيحاً! ننتقل...', 'warn');
      }
    } else {
      const ci = parseInt(String(oppAns).split(':')[1]);
      oppAnsweredIdx = isNaN(ci) ? -1 : ci;
      if (!isNaN(ci) && btns[ci] && !btns[ci].classList.contains('correct')) btns[ci].classList.add('opp-wrong');
      if (!myAns) setStatus('❌ خصمك أخطأ!', 'good');
      else setStatus('❌ كلاكما أخطأ! ننتقل للسؤال التالي...', 'bad');
    }
  }
}

// ───────── المؤقتات (من ساعة السيرفر) ─────────
function updateQTimerUI(now) {
  if (!_mx || !currentQ) return;
  if (answered || _mx.q_closed) return;                      // يتجمّد عند الإجابة/إغلاق السؤال
  now = now || MxApi.serverNow();
  const left = Math.max(0, Math.ceil((_mxTs(_mx.q_started_at) + 60000 - now) / 1000));
  const t = document.getElementById('q-timer-text'), bar = document.getElementById('q-timer-bar');
  if (t) t.textContent = left;
  if (bar) { bar.style.width = Math.min(100, left / 60 * 100) + '%'; bar.style.background = left <= 15 ? 'var(--red)' : 'var(--blue)'; }
  if (left === 10 && !_timeWarnPlayed) { _timeWarnPlayed = true; playTimeWarningSound(); }
}
function continueQTimer() { updateQTimerUI(); }

function updateTotalTimerUI(now) {
  const rem = Math.max(0, _mxTs(_mx.ends_at) - now);
  const h = Math.floor(rem / 3600000), m = Math.floor((rem % 3600000) / 60000), s = Math.floor((rem % 60000) / 1000);
  const el = document.getElementById('match-timer-display');
  if (el) el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

// ───────── تقدّم الزمن: السيرفر هو من يغلق السؤال ويفتح التالي — نستدعيه عند حدود الوقت فقط ─────────
function _nextBoundary(row) {
  const ends = _mxTs(row.ends_at);
  let due = row.q_closed ? _mxTs(row.next_at) : _mxTs(row.q_started_at) + 60000;
  if (!isFinite(due)) due = ends;
  return Math.min(due, ends);
}
function _scheduleTickFor(row) {
  clearTimeout(_tickTimer);
  if (!row || row.status !== 'active') return;
  const wait = Math.max(0, _nextBoundary(row) - MxApi.serverNow()) + 40;
  _tickTimer = setTimeout(doMatchTick, wait);
}
async function doMatchTick() {
  if (!isInMatch || _tickBusy || !_mx || _mx.status !== 'active') return;
  _tickBusy = true; _lastTickCall = Date.now();
  try { await MxApi.tick(); } finally { _tickBusy = false; }
  if (_mx && _mx.status === 'active') _scheduleTickFor(_mx);   // لو رجع الصف بدون تغيير (فرق ساعة بسيط) نعيد المحاولة
}

// تُستدعى كل ثانية من Worker (لا تتباطأ في الخلفية)
function matchSecond() {
  if (!isInMatch || !_mx || isOfflineMatch) return;
  const now = MxApi.serverNow();
  if (_mxStarted) { updateTotalTimerUI(now); updateQTimerUI(now); }

  // نسخة احتياطية للمؤقت: لو فات موعد الحد بأكثر من ثانية ولم يتقدّم الصف → استدعِ tick
  if (_mx.status === 'active' && now >= _mxTs(_mx.play_at) && now > _nextBoundary(_mx) + 1000 && Date.now() - _lastTickCall > 1500) doMatchTick();

  // لم تصل السلسلة بعد شاشة التحميل → إلغاء
  if (_mxIntroOver && !_mxStarted && Date.now() - _mxIntroOverAt > 8000) { abortMatchNoChain(); return; }

  // انقطاع الخصم: غابت نبضات القناة ≥ 8 ث (وأنا متصل) → اطلب الفوز، والسيرفر يتحقق
  if (_sockOpen && Date.now() - _mxAttachAt > 12000 && _mx.status === 'active') {
    const silent = Date.now() - _oppLastHb;
    if (silent >= 8000) {
      updateWifiIcon('opp-wifi-indicator', 0);
      setStatus('📡 خصمك فقد الاتصال...', 'warn');
      if (Date.now() - _goneAt > 3000 && _goneTries < 6) { _goneAt = Date.now(); _goneTries++; MxApi.claimGone(); }
    }
  }

  // أيقونات الواي فاي (زمن استجابة الـ WebSocket) — كل 5 ثوانٍ
  if (Date.now() - _wifiAt > 5000) {
    _wifiAt = Date.now();
    updateWifiIcon('my-wifi-indicator', _sockOpen ? (MxApi.myRtt() || 1) : 0);
    if (Date.now() - _oppLastHb < 8000) updateWifiIcon('opp-wifi-indicator', _oppMs || 1);
  }
}

function abortMatchNoChain() {
  isInMatch = false;
  MxApi.resign().finally(() => { MxApi.detach(); alert('تعذّر تحميل أسئلة المباراة، سيتم الرجوع للرئيسية.'); location.replace('/'); });
}

// ───────── الدردشة والمؤثرات (من الصف) ─────────
function handleMsgFromRow(row) {
  const m = row.message;
  if (!m || !m.n || m.n <= _lastMsgN) return;
  _lastMsgN = m.n;
  if (Number(m.from) !== Number(currentUser.id)) addChatBubble(m.text, false, m.name || '');
}
function handleFxFromRow(row) {
  const fx = row.fx;
  if (!fx || !fx.n || fx.n <= _lastFxN) return;
  _lastFxN = fx.n;
  if (Number(fx.from) === Number(currentUser.id)) return;
  if (fx.k === 'call') showOppCallingFriend(fx.name || '');
  else if (fx.k === 'call_end') hideOppCallingFriend();
  else if (fx.k === 'flip' && _mxStarted && fx.seq === qSeq && !answered && !row.q_closed) { playFlipSound(); applyFlipToQuestion(); }
}

// ==================== QUESTION CHAIN (سلسلة الأسئلة) ====================
const CHAIN_LENGTH = 50;
let qChain = [];      // مصفوفة أرقام الأسئلة (50 id)
let qChainIdx = 0;    // الـ index الحالي داخل السلسلة
let qSeq = 0;         // رقم تسلسلي للسؤال المعروض (لا يرجع للصفر عند إعادة السلسلة)

function resetChainState() { qChain = []; qChainIdx = 0; qSeq = 0; }


function buildQuestionChain() {
  const ids = QUESTIONS.map(q => Number(q.id));
  for (let i = ids.length - 1; i > 0; i--) {            // Fisher–Yates
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, Math.min(CHAIN_LENGTH, ids.length));
}

function parseChain(raw) {
  if (raw === null || raw === undefined) return [];
  return String(raw).split(',').map(x => Number(x.trim())).filter(n => Number.isFinite(n) && n > 0);
}

function showMatchIntroScreen(opp, onDone) {
  const myAvSrc   = currentUser?.avatar_url || '';
  const myInitial = (currentUser?.name || '?')[0].toUpperCase();
  const oppAvSrc  = opp?.avatar_url || '';
  const oppInitial= (opp?.name || '?')[0].toUpperCase();
  const myName    = currentUser?.name  || 'أنا';
  const oppName   = opp?.name          || 'الخصم';

  const intro = document.createElement('div');
  intro.id = 'match-intro-overlay';
  intro.style.cssText = 'position:fixed;inset:0;z-index:10000;overflow:hidden;font-family:"Cairo",sans-serif;';

  intro.innerHTML = `
    <style>
      @keyframes miPlayerIn { from{opacity:0;transform:translateY(-12px)} to{opacity:1;transform:translateY(0)} }
      @keyframes miFooterIn { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      @keyframes miExit { from{opacity:1} to{opacity:0} }
      @keyframes miRingFill {
        from { stroke-dashoffset: 282; }
        to   { stroke-dashoffset: 0; }
      }
    </style>

    <!-- خلفية الصورة -->
    <div style="position:absolute;inset:0;background:#14112e url('/backgrounds/bg${Math.floor(Math.random() * 10) + 1}.png') center/cover no-repeat;z-index:0"></div>
    <!-- طبقة تعتيم فوق الخلفية -->
    <div style="position:absolute;inset:0;background:rgba(0,0,0,0.52);z-index:1"></div>

    <!-- أسماء اللاعبين + vs في الأعلى -->
    <div style="
      position:absolute;top:0;left:0;right:0;
      display:flex;align-items:center;justify-content:center;gap:14px;
      padding:clamp(16px,4vh,32px) 20px 0;
      z-index:2;
      animation:miPlayerIn 0.5s 0.1s ease both;
    ">
      <!-- أنا -->
      <div style="display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0">
        <div style="
          width:clamp(40px,10vw,54px);height:clamp(40px,10vw,54px);
          border-radius:50%;overflow:hidden;
          border:2px solid rgba(255,255,255,0.35);
          background:rgba(255,255,255,0.12);
          display:flex;align-items:center;justify-content:center;
          font-size:clamp(16px,4vw,22px);font-weight:700;color:#fff;
          flex-shrink:0;
        ">
          ${myAvSrc ? `<img src="${myAvSrc}" style="width:100%;height:100%;object-fit:cover" onerror="this.parentElement.textContent='${myInitial}'">` : myInitial}
        </div>
        <div style="font-size:clamp(11px,2.5vw,14px);font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:90px;text-align:center;letter-spacing:0.2px">${myName}</div>
      </div>

      <!-- VS badge -->
      <div style="
        background:rgba(255,255,255,0.12);
        border:1.5px solid rgba(255,255,255,0.3);
        border-radius:8px;
        padding:4px 12px;
        font-size:clamp(12px,3vw,16px);font-weight:900;
        color:#fff;letter-spacing:2px;
        flex-shrink:0;
      ">VS</div>

      <!-- الخصم -->
      <div style="display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0">
        <div style="
          width:clamp(40px,10vw,54px);height:clamp(40px,10vw,54px);
          border-radius:50%;overflow:hidden;
          border:2px solid rgba(255,255,255,0.35);
          background:rgba(255,255,255,0.12);
          display:flex;align-items:center;justify-content:center;
          font-size:clamp(16px,4vw,22px);font-weight:700;color:#fff;
          flex-shrink:0;
        ">
          ${oppAvSrc ? `<img src="${oppAvSrc}" style="width:100%;height:100%;object-fit:cover" onerror="this.parentElement.textContent='${oppInitial}'">` : oppInitial}
        </div>
        <div style="font-size:clamp(11px,2.5vw,14px);font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:90px;text-align:center;letter-spacing:0.2px">${oppName}</div>
      </div>
    </div>

    <!-- Footer: دائرة تحميل + عد تنازلي -->
    <div id="mi-footer" style="
      position:absolute;bottom:0;left:0;right:0;
      background:rgba(0,0,0,0.55);
      backdrop-filter:blur(8px);
      padding:clamp(12px,3vh,22px) 28px clamp(16px,4vh,28px);
      display:flex;align-items:center;gap:16px;
      z-index:2;
      animation:miFooterIn 0.4s 0.2s ease both;
      border-top:1px solid rgba(255,255,255,0.1);
    ">
      <!-- دائرة SVG تتملأ من 0 إلى 10 -->
      <div style="position:relative;width:46px;height:46px;flex-shrink:0">
        <svg width="46" height="46" viewBox="0 0 46 46" style="transform:rotate(-90deg)">
          <circle cx="23" cy="23" r="19" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="3"/>
          <circle id="mi-ring" cx="23" cy="23" r="19" fill="none" stroke="#fff" stroke-width="3"
            stroke-linecap="round"
            stroke-dasharray="119.4"
            stroke-dashoffset="119.4"
            style="transition:stroke-dashoffset 0.9s linear;"/>
        </svg>
        <!-- الرقم في وسط الدائرة -->
        <div id="mi-count" style="
          position:absolute;inset:0;
          display:flex;align-items:center;justify-content:center;
          font-size:17px;font-weight:900;color:#fff;
          font-family:'Cairo',sans-serif;
        ">10</div>
      </div>

      <!-- نص -->
      <div style="flex:1;min-width:0">
        <div style="font-size:clamp(13px,3vw,15px);font-weight:700;color:#fff;margin-bottom:2px">جاري تحميل بيئة اللعب...</div>
        <div style="font-size:clamp(10px,2.5vw,12px);color:rgba(255,255,255,0.5)">تبدأ المباراة خلال ثوانٍ</div>
      </div>
    </div>
  `;

  document.body.appendChild(intro);

  // عد تنازلي من 10 إلى 0 — كل ثانية
  const ring   = intro.querySelector('#mi-ring');
  const count  = intro.querySelector('#mi-count');
  const total  = 10;
  const circum = 119.4;
  const playAtMs = _mx ? _mxTs(_mx.play_at) : Date.now() + total * 1000;
  // ننتظر مزامنة ساعة السيرفر (حتى 4 ث) قبل الحساب، حتى لا يختلف العدّاد بين اللاعبين بسبب ساعة الجهاز
  const calcRem = () => (MxApi.clockReady() || Date.now() - _mxAttachAt > 4000)
    ? Math.max(0, Math.ceil((playAtMs - MxApi.serverNow()) / 1000)) : total;
  let remaining = Math.min(total, calcRem());
  count.textContent = remaining;
  ring.style.strokeDashoffset = circum * (remaining / total);

  const tick = setInterval(() => {
    const r = calcRem();
    if (r !== remaining) {
      remaining = r;
      count.textContent = remaining;
      ring.style.strokeDashoffset = circum * (remaining / total);
    }
    if (remaining <= 0) {
      clearInterval(tick);
      intro.style.animation = 'miExit 0.35s ease forwards';   // اختفاء ناعم
      setTimeout(() => intro.remove(), 350);
      onDone();                                               // تبدأ المباراة في لحظة play_at بتوقيت السيرفر
    }
  }, 200);
}

function _actuallyStartMatch(opp) {
  document.getElementById('my-name-m').textContent = currentUser.name;
  document.getElementById('my-pts-m').textContent = '0';
  document.getElementById('my-country-m').textContent = currentUser.country || '';
  document.getElementById('opp-name-m').textContent = opp.name;
  document.getElementById('opp-pts-m').textContent = '0';
  document.getElementById('opp-country-m').textContent = opp.country || '';

  // set avatars in match header
  const myAvatarEl = document.getElementById('my-avatar-m');
  if (myAvatarEl) {
    if (currentUser.avatar_url) {
      myAvatarEl.innerHTML = `<img src="${currentUser.avatar_url}" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentElement.textContent='${currentUser.name ? currentUser.name[0].toUpperCase() : '?'}'">`;
    } else {
      myAvatarEl.textContent = currentUser.name ? currentUser.name[0].toUpperCase() : '?';
    }
  }
  const oppAvatarEl = document.getElementById('opp-avatar-m');
  if (oppAvatarEl) {
    if (opp.avatar_url) {
      oppAvatarEl.innerHTML = `<img src="${opp.avatar_url}" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentElement.textContent='${opp.name ? opp.name[0].toUpperCase() : '?'}'">`;
    } else {
      oppAvatarEl.textContent = opp.name ? opp.name[0].toUpperCase() : '?';
    }
  }

  // clear chat
  document.getElementById('chat-messages').innerHTML = '';
  document.getElementById('match-chat').style.display = 'block';

  showPage('match');
}

function renderQuestion(q) {
  exclusionUsedThisQuestion = 0;
  const labels = ['أ', 'ب', 'ج', 'د'];
  document.getElementById('q-num').textContent = `السؤال ${usedQIds.length}`;
  document.getElementById('q-text').textContent = q.q;
  setStatus('', '');
  const grid = document.getElementById('options-grid');
  grid.innerHTML = '';
  q.opts.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `<span class="option-label">${labels[i]}</span>${opt}`;
    btn.onclick = () => isOfflineMatch ? answerOfflineQ(i, btn) : answerQ(i, btn);
    grid.appendChild(btn);
  });
  updateExclusionBtn();
  if (typeof updateReplaceBtn === 'function') updateReplaceBtn();
  if (typeof updateFlipBtn === 'function') updateFlipBtn();
}

function setStatus(text, cls='') {
  const el = document.getElementById('match-status');
  el.textContent = text;
  el.className = 'status-bar' + (cls ? ' ' + cls : '');
}

// ==================== SOUND EFFECTS (mp3 files) ====================
function playSound(file) {
  try {
    const audio = new Audio('voices/' + file);
    audio.volume = 0.85;
    audio.play().catch(() => {});
  } catch(e) {}
}

function playCorrectSound() {
  const options = ['correct1.mp3', 'correct2.mp3', 'correct3.mp3', 'correct4.mp3'];
  playSound(options[Math.floor(Math.random() * options.length)]);
}

function playWrongSound() {
  const options = ['incorrect1.mp3', 'incorrect2.mp3', 'incorrect3.mp3'];
  playSound(options[Math.floor(Math.random() * options.length)]);
}

function playDisconnectSound() { playSound('disconnect.mp3'); }
function playFlipSound()       { playSound('flip.mp3'); }
function playTimeWarningSound() { playSound('time.mp3'); }
function playHijackSound()     { playSound('hijack.mp3'); }
function playVictorySound()    { playSound('vactory1.mp3'); }
function playLossSound()       {
  const options = ['loss1.mp3', 'loss2.mp3'];
  playSound(options[Math.floor(Math.random() * options.length)]);
}

// صوت البحث عن خصم - يُولَّد بـ Web Audio API (مشابه FC Mobile)
function playSearchSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    function beep(freq, startT, dur, vol=0.4) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startT);
      gain.gain.setValueAtTime(0, startT);
      gain.gain.linearRampToValueAtTime(vol, startT + 0.02);
      gain.gain.linearRampToValueAtTime(0, startT + dur);
      osc.start(startT); osc.stop(startT + dur + 0.05);
    }
    const now = ctx.currentTime;
    // نغمة صاعدة ثم هبوطية مثل FC Mobile matchmaking
    beep(440, now, 0.12, 0.35);
    beep(550, now + 0.15, 0.12, 0.35);
    beep(660, now + 0.30, 0.18, 0.45);
    beep(550, now + 0.55, 0.10, 0.25);
    beep(660, now + 0.70, 0.22, 0.50);
  } catch(e) {}
}

// تشغيل صوت "وقت ينفد" عند 10 ثوانٍ - نتتبع لتجنب التكرار
let _timeWarnPlayed = false;


// حالة إجابة الخصم للسؤال الحالي
let oppAnsweredIdx = null; // 'correct' | رقم الخيار الخاطئ | null

async function answerQ(idx, btn) {
  if (answered || !_mx || _mx.status !== 'active' || !currentQ) return;
  answered = true;
  disableOptions();

  const correct = idx === currentQ.a;
  const seq = qSeq;
  btn.classList.add(correct ? 'correct' : 'wrong');

  if (correct) {
    playCorrectSound();
    setStatus('إجابة صحيحة! +10 نقاط ✓', 'good');
  } else {
    playWrongSound();
    const btns = document.querySelectorAll('.option-btn');
    if (btns[currentQ.a]) btns[currentQ.a].classList.add('correct');
    if (oppAnsweredIdx === null) setStatus('❌ أخطأت! انتظر خصمك...', 'bad');
  }

  // السيرفر يحسب النقاط ويغلق السؤال، والنتيجة تصل للاعبين عبر Realtime
  const r = await MxApi.answer(seq, idx, correct);
  if (!r.ok && qSeq === seq && _mx && !_mx.q_closed) {
    answered = false;
    document.querySelectorAll('.option-btn').forEach(b => { b.disabled = false; b.classList.remove('correct', 'wrong'); });
    setStatus('تعذّر إرسال إجابتك، حاول مرة أخرى', 'bad');
  }
}

function disableOptions() {
  document.querySelectorAll('.option-btn').forEach(b => b.disabled = true);
}

function nextQuestion() { /* التقدّم بين الأسئلة يقرره السيرفر (matches_tick) ويصل عبر Realtime */ }

// ───────── نهاية المباراة: السيرفر أنهاها وحسب المكافآت، والعميل يعرض النتيجة فقط ─────────
function onMatchFinished(row) {
  if (_finishing) return;
  _finishing = true;
  clearTimeout(_tickTimer);

  const myId = Number(currentUser.id);
  const my = _myIs === 1 ? 'p1' : 'p2', op = _myIs === 1 ? 'p2' : 'p1';
  const mp = row[my + '_pts'] || 0, opp = row[op + '_pts'] || 0;
  if (mp !== myMatchPts)  { _setPts('my-pts-m', mp, myMatchPts);  myMatchPts = mp; }
  if (opp !== oppMatchPts) { _setPts('opp-pts-m', opp, oppMatchPts); oppMatchPts = opp; }

  if (row.result === 'abandoned' || !row.result) { isInMatch = false; MxApi.detach(); location.replace('/'); return; }

  let result = 'draw';
  if (row.result !== 'draw') result = Number(row.winner_id) === myId ? 'win' : 'lose';
  const reason = row.end_reason;
  let display = result;
  if (result === 'win' && reason === 'resign') display = 'win-forfeit';

  disableOptions();
  let delay = 700;
  if (reason === 'points') delay = 1500;
  if (reason === 'disconnect') {
    delay = 2500;
    if (result === 'win') { playDisconnectSound(); setStatus('📡 انقطع اتصال خصمك! حصلت على +3 نقاط 🎉', 'good'); }
  }

  setTimeout(() => {
    isInMatch = false;
    MxApi.detach();
    hideOppCallingFriend();
    document.getElementById('match-chat').style.display = 'none';

    const rw = (row.rewards && row.rewards[String(myId)]) || { level: 0, coin: 0 };
    const oldLevel = Math.max(0, currentUser.level || 0);
    const oldCoin  = Math.max(0, currentUser.coin  || 0);
    currentUser.level = Math.max(0, oldLevel + (rw.level || 0));
    currentUser.coin  = Math.max(0, oldCoin  + (rw.coin  || 0));
    currentUser.points = 0;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));

    saveMatchHistory(result, myMatchPts, oppMatchPts, rw.coin || 0, rw.level || 0);
    showMatchResult(display, oldLevel, oldCoin, { level: rw.level || 0, coin: rw.coin || 0 });
  }, delay);
}

// متغير لمنع تكرار شاشة النتيجة
let _matchResultShown = false;

function showMatchResult(result, oldLevel, oldCoin, deltas) {
  // منع عرض شاشة النتيجة أكثر من مرة
  if (_matchResultShown) return;
  _matchResultShown = true;

  const screen  = document.getElementById('result-screen');
  const header  = document.getElementById('rs-header');
  const title   = document.getElementById('rs-title');

  // إزالة كلاسات النتائج السابقة
  header.classList.remove('rs-win','rs-lose','rs-draw');

  if (result === 'win' || result === 'win-forfeit') {
    header.classList.add('rs-win');
    title.textContent = 'النصر';
    playVictorySound();
  } else if (result === 'lose') {
    header.classList.add('rs-lose');
    title.textContent = 'هزيمة';
    playLossSound();
  } else {
    header.classList.add('rs-draw');
    title.textContent = 'تعادل';
  }

  // إعادة تشغيل أنيميشن البورست
  const burst = document.getElementById('rs-header-burst');
  const newBurst = burst.cloneNode(true);
  burst.parentNode.replaceChild(newBurst, burst);

  screen.classList.add('show');

  // القيم قبل الدلتا — تُمرَّر كمعاملات (أو تُحسب من currentUser إذا لم تُمرَّر)
  if (oldLevel === undefined) oldLevel = Math.max(0, (currentUser.level || 0));
  if (oldCoin  === undefined) oldCoin  = Math.max(0, (currentUser.coin  || 0));

  // الدلتا
  let coinD = 0, levelD = 0;
  if      (result === 'win' || result === 'win-forfeit') { coinD = 10; levelD = 3; }
  else if (result === 'draw')                             { coinD = 5;  levelD = 2; }
  else                                                    { coinD = 0;  levelD = -1; }
  if (deltas) { coinD = deltas.coin || 0; levelD = deltas.level || 0; }   // القيم الفعلية من السيرفر

  const coinArr  = document.getElementById('rs-coin-arr');
  const levelArr = document.getElementById('rs-level-arr');
  const coinVal  = document.getElementById('rs-coin-val');
  const levelVal = document.getElementById('rs-level-val');

  // السهم — عملات
  if (coinD > 0) {
    coinArr.className = 'fa-solid fa-arrow-up rs-arr-up';
  } else {
    coinArr.className = 'rs-arr-hide';
  }

  // السهم — نقاط الصدارة
  if (levelD > 0)      levelArr.className = 'fa-solid fa-arrow-up rs-arr-up';
  else if (levelD < 0) levelArr.className = 'fa-solid fa-arrow-down rs-arr-down';
  else                 levelArr.className = 'rs-arr-hide';

  // القيم الأولية — تظهر فوراً
  coinVal.textContent  = oldCoin;
  levelVal.textContent = oldLevel;

  // العداد يبدأ بعد ٢ ثانية من ظهور الشاشة
  setTimeout(() => {
    if (coinD !== 0) {
      _animateCounter(coinVal, oldCoin, oldCoin + coinD, 800, () => {
        coinArr.className = 'rs-arr-hide';
      });
    }
    if (levelD !== 0) {
      _animateCounter(levelVal, oldLevel, oldLevel + levelD, 800, () => {
        if (levelD > 0) levelArr.className = 'rs-arr-hide';
      });
    }
  }, 2000);

  // لوحة الصدارة
  _loadResultLeaderboard(result, levelD);
}

function _animateCounter(el, from, to, duration, onDone) {
  const start = performance.now();
  const range = to - from;
  function step(now) {
    const t    = Math.min((now - start) / duration, 1);
    const ease = t < 0.5 ? 2*t*t : -1+(4-2*t)*t;
    el.textContent = Math.round(from + range * ease);
    if (t < 1) requestAnimationFrame(step);
    else { el.textContent = to; if (onDone) onDone(); }
  }
  requestAnimationFrame(step);
}

async function _loadResultLeaderboard(result, levelDelta) {
  const lbEl = document.getElementById('rs-lb-content');
  try {
    const rows = await sbFetch(
      '/rest/v1/system?select=id,name,avatar_url,level&order=level.desc&limit=20',
      { method: 'GET' }
    );
    if (!rows || !rows.length) {
      lbEl.innerHTML = '<div style="text-align:center;padding:14px;font-size:11px;color:rgba(255,255,255,0.35)">—</div>';
      return;
    }
    const myId  = currentUser.id;
    const myIdx = rows.findIndex(r => r.id === myId);

    // 4 صفوف مركزها اللاعب
    let start = Math.max(0, myIdx - 1);
    let end   = Math.min(rows.length, start + 4);
    start = Math.max(0, end - 4);
    const slice = rows.slice(start, end);

    lbEl.innerHTML = slice.map((r, i) => {
      const rank    = start + i + 1;
      const isMe    = r.id === myId;
      const initial = (r.name || '?')[0].toUpperCase();
      const av      = r.avatar_url
        ? `<img src="${r.avatar_url}" style="width:100%;height:100%;object-fit:cover" onerror="this.parentElement.textContent='${initial}'">`
        : initial;
      return `
        <div class="rs-lb-row${isMe ? ' me-row' : ''}">
          <div class="rs-lb-rank">${rank}</div>
          <div class="rs-lb-av">${av}</div>
          <div class="rs-lb-name">${r.name || '—'}</div>
          <div class="rs-lb-pts">${r.level || 0} <i class="fa-solid fa-star" style="font-size:9px;opacity:0.5"></i></div>
        </div>`;
    }).join('');

    // حركة صعود عند الفوز
    if (levelDelta > 0 && myIdx > 0) {
      setTimeout(() => {
        const me = lbEl.querySelector('.me-row');
        if (me) {
          me.style.transform = 'translateY(-5px) scale(1.03)';
          setTimeout(() => { me.style.transform = ''; }, 700);
        }
      }, 950);
    }
    // حركة نزول عند الخسارة
    if (levelDelta < 0) {
      setTimeout(() => {
        const me = lbEl.querySelector('.me-row');
        if (me) {
          me.style.transform = 'translateY(5px)';
          setTimeout(() => { me.style.transform = ''; }, 700);
        }
      }, 950);
    }
  } catch(e) {
    lbEl.innerHTML = '<div style="text-align:center;padding:14px;font-size:11px;color:rgba(255,255,255,0.35)">—</div>';
  }
}

function closeMatch() {
  _matchResultShown = false;
  clearInterval(matchTotalTimer);
  clearInterval(qTimerInterval);
  clearInterval(chatPollInterval);
  isInMatch = false;
  isOfflineMatch = false;
  opponent = null;
  document.getElementById('result-screen').classList.remove('show');
  location.href = '/';
}

// ==================== FORFEIT / BACK DURING MATCH ====================

function confirmForfeit() {
  if (!confirm('هل تريد الانسحاب؟ ستُعدّ خاسراً وسيُخبَر خصمك بالفوز.')) return;
  forfeitMatch();
}

async function forfeitMatch() {
  if (!isInMatch || !opponent) return;
  isInMatch = false;
  _finishing = true;
  clearTimeout(_tickTimer);
  hideOppCallingFriend();

  // السيرفر يسجّل الخسارة عندي والفوز للخصم (ويطبّق المكافآت)
  await MxApi.resign();
  MxApi.detach();

  const newLevel = Math.max(0, (currentUser.level || 0) - 1);
  currentUser.points = 0;
  currentUser.level = newLevel;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));
  saveMatchHistory('lose', myMatchPts, oppMatchPts, 0, -1);

  document.getElementById('match-chat').style.display = 'none';
  document.getElementById('result-screen').classList.remove('show');
  location.href = '/';
}

// اعتراض أزرار التنقل أثناء المباراة
function safeShowPage(name) {
  if (isInMatch && name !== 'match') {
    if (!confirm('أنت في مباراة! الخروج سيُعدّك خاسراً. هل تريد المتابعة؟')) return;
    forfeitMatch();
    return;
  }
  showPage(name);
}

// اعتراض زر الرجوع في المتصفح
window.addEventListener('popstate', function(e) {
  if (isInMatch) {
    history.pushState(null, '', window.location.href);
    if (confirm('أنت في مباراة! الرجوع سيُعدّك خاسراً. هل تريد المتابعة؟')) {
      forfeitMatch();
    }
  }
});

// ==================== OPPONENT CALL FRIEND LISTENER (Realtime) ====================
let _oppCallFriendToast = null;

function showOppCallingFriend(friendName) {
  hideOppCallingFriend();
  const toast = document.createElement('div');
  toast.id = 'opp-call-friend-toast';
  toast.style.cssText = `
    position:fixed;top:70px;left:50%;transform:translateX(-50%);
    background:linear-gradient(135deg,#1d1d1f,#3d3d3f);
    color:#fff;padding:10px 22px;border-radius:28px;
    font-family:'Cairo',sans-serif;font-size:14px;font-weight:700;
    z-index:8000;display:flex;align-items:center;gap:10px;
    box-shadow:0 8px 32px rgba(0,0,0,0.35);
    animation:slideDown 0.4s cubic-bezier(0.34,1.56,0.64,1);
    white-space:nowrap;
  `;
  toast.innerHTML = `
    <i class="fa-solid fa-phone-volume" style="color:#4ade80;font-size:16px"></i>
    <span>خصمك يتصل بـ: <strong style="color:#f0c040">${friendName}</strong></span>
  `;
  if (!document.getElementById('opp-call-style')) {
    const s = document.createElement('style');
    s.id = 'opp-call-style';
    s.textContent = `@keyframes slideDown{from{opacity:0;transform:translateX(-50%) translateY(-20px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}`;
    document.head.appendChild(s);
  }
  document.body.appendChild(toast);
  _oppCallFriendToast = toast;
}

function hideOppCallingFriend() {
  if (_oppCallFriendToast) {
    _oppCallFriendToast.remove();
    _oppCallFriendToast = null;
  }
  const existing = document.getElementById('opp-call-friend-toast');
  if (existing) existing.remove();
}

// ==================== MATCH CHAT ====================
async function sendChatMsg() {
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text || !opponent || !isInMatch) return;
  input.value = '';
  addChatBubble(text, true, currentUser.name);     // تظهر عندي فوراً، وتُخزَّن في عمود message فتصل للخصم لحظياً
  await MxApi.say(text);
}

function addChatBubble(text, mine, name) {
  const box = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'chat-bubble ' + (mine ? 'mine' : 'theirs');
  const nm = document.createElement('div');
  nm.className = 'cb-name';
  nm.textContent = name || '';                     // textContent: لا يُنفَّذ HTML قادم من الخصم
  div.appendChild(nm);
  div.appendChild(document.createTextNode(text));
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

// ==================== EXCLUSION SYSTEM ====================
let exclusionUsedThisQuestion = 0; // عدد مرات الاستخدام في السؤال الحالي
const EXCLUSION_MAX_PER_Q = 3;

function updateExclusionBtn() {
  const btn = document.getElementById('exclusion-btn');
  const badge = document.getElementById('exclusion-count-badge');
  if (!btn || !badge) return;

  const storeRaw = localStorage.getItem('genius_store_' + (currentUser ? currentUser.id : ''));
  const storeData = storeRaw ? JSON.parse(storeRaw) : null;
  const count = storeData ? (parseInt(storeData['exclusion']) || 0) : 0;

  badge.textContent = count;

  if (count <= 0 || exclusionUsedThisQuestion >= EXCLUSION_MAX_PER_Q || answered) {
    btn.disabled = true;
    btn.style.opacity = '0.45';
  } else {
    btn.disabled = false;
    btn.style.opacity = '1';
  }
}

async function useExclusion() {
  if (!currentUser || !currentQ || answered) return;
  if (exclusionUsedThisQuestion >= EXCLUSION_MAX_PER_Q) {
    setStatus('استخدمت بطاقة الاستبعاد ٣ مرات في هذا السؤال!', 'bad');
    return;
  }

  // تحقق من الرصيد
  const res = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=exclusion`);
  const storeRow = res && res[0] ? res[0] : null;
  const count = storeRow ? (parseInt(storeRow['exclusion']) || 0) : 0;
  if (count <= 0) {
    setStatus('ليس لديك بطاقات استبعاد! اشترِ من المتجر.', 'bad');
    updateExclusionBtn();
    return;
  }

  // إيجاد الخيارات الخاطئة غير المخفية
  const btns = document.querySelectorAll('.option-btn');
  const wrongVisible = [];
  btns.forEach((btn, i) => {
    if (i !== currentQ.a && !btn.disabled && !btn.classList.contains('excluded-option')) {
      wrongVisible.push({ btn, i });
    }
  });

  if (wrongVisible.length === 0) {
    setStatus('لا يوجد خيارات يمكن استبعادها!', 'bad');
    return;
  }

  // اختر خياراً خاطئاً عشوائياً للاستبعاد
  const pick = wrongVisible[Math.floor(Math.random() * wrongVisible.length)];
  pick.btn.disabled = true;
  pick.btn.style.opacity = '0.35';
  pick.btn.classList.add('excluded-option');
  pick.btn.style.textDecoration = 'line-through';

  // خصم استخدام
  await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ exclusion: count - 1 })
  });
  const storeRaw = localStorage.getItem('genius_store_' + currentUser.id);
  const storeLocal = storeRaw ? JSON.parse(storeRaw) : {};
  storeLocal['exclusion'] = count - 1;
  localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(storeLocal));

  exclusionUsedThisQuestion++;
  updateExclusionBtn();
  setStatus(`✂️ تم استبعاد خيار خاطئ! (${EXCLUSION_MAX_PER_Q - exclusionUsedThisQuestion} استخدام متبقٍ في هذا السؤال)`, 'good');
}

// إعادة ضبط عداد الاستبعاد عند كل سؤال جديد
const _origRenderQuestion = window.renderQuestion;
if (typeof renderQuestion === 'function') {
  const __rq = renderQuestion;
  window.renderQuestion = function(...args) {
    exclusionUsedThisQuestion = 0;
    __rq.apply(this, args);
    updateExclusionBtn();
  };
}

// ==================== CALL A FRIEND SYSTEM ====================

// الشخصيات تُحمَّل من جدول characters (انظر loadCharacters في core.js)
let FRIEND_CHARS = CHARS_DB;

let friendCallingTimeout = null;
let friendCallInProgress = false; // منع الاتصال المتزامن فقط

function openCallFriend() {
  const panel = document.getElementById('call-friend-panel');
  const listEl = document.getElementById('call-friend-list');
  panel.style.display = 'block';

  // جلب بيانات store من localStorage أو من قاعدة البيانات
  const storeRaw = localStorage.getItem('genius_store_' + (currentUser ? currentUser.id : ''));
  let storeData = storeRaw ? JSON.parse(storeRaw) : null;

  if (!storeData && currentUser) {
    // حاول جلب من DB
    sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=*`).then(res => {
      const data = res && res[0] ? res[0] : null;
      if (data) localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(data));
      renderFriendList(listEl, data);
    });
  } else {
    renderFriendList(listEl, storeData);
  }
}

function renderFriendList(listEl, storeData) {
  FRIEND_CHARS = CHARS_DB;
  const available = FRIEND_CHARS.filter(ch => getCharCount(storeData, ch.key) > 0);

  if (available.length === 0) {
    listEl.innerHTML = `
      <div class="friend-empty">
        <i class="fa-solid fa-users-slash"></i>
        <strong>لا يوجد لديك أصدقاء، اذهب للمتجر للشراء</strong><br>
        <a href="/store"><i class="fa-solid fa-store"></i> المتجر</a>
      </div>`;
    return;
  }

  listEl.innerHTML = `<div class="friend-grid">` +
    available.map(ch => {
      const count = getCharCount(storeData, ch.key);
      const img = ch.img ? `<img src="${ch.img}" alt="" onerror="this.style.display='none'">` : '';
      return `<button class="friend-btn" onclick="callFriend('${ch.key}')">
        ${img}
        <div class="fb-name">${ch.name}</div>
        <div class="fb-count">${count} استخدام</div>
      </button>`;
    }).join('') + '</div>';
}

function closeCallFriend() {
  document.getElementById('call-friend-panel').style.display = 'none';
  if (friendCallingTimeout) { clearTimeout(friendCallingTimeout); friendCallingTimeout = null; }
}

// ── أنيميشن الشخصية: تفكر في المنتصف ثم تنزلق لأقصى اليمين والبابل تملأ باقي الشاشة ──
function showFriendOverlay(ch, onThinkDone, thinkTime) {
  const old = document.getElementById('friend-overlay');
  if (old) old.remove();

  // حجم الشخصية – نسبي حسب عرض الشاشة
  const vw = window.innerWidth;
  const charSize = Math.min(120, Math.max(72, vw * 0.18)); // 18vw بين 72-120px
  const labelH  = 44; // ارتفاع تسمية الاسم

  const overlay = document.createElement('div');
  overlay.id = 'friend-overlay';
  overlay.style.cssText = `
    position:fixed;inset:0;z-index:9999;
    background:rgba(0,0,0,0.6);
    backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
    pointer-events:none;
    overflow:hidden;
  `;

  // ── الشخصية: تبدأ في المنتصف ثم تنتقل لأقصى اليمين ──
  // نضعها في مركز الشاشة بـ position:absolute
  const charWrap = document.createElement('div');
  charWrap.id = 'friend-char-wrap';
  charWrap.style.cssText = `
    position:absolute;
    display:flex;flex-direction:column;align-items:center;gap:10px;
    width:${charSize + 24}px;
    top:50%;
    left:50%;
    transform:translate(-50%,-50%);
    transition:transform 0.65s cubic-bezier(0.34,1.1,0.64,1),
               left 0.65s cubic-bezier(0.34,1.1,0.64,1);
    will-change:transform,left;
  `;
  charWrap.innerHTML = `
    <img src="${ch.img}" alt="${ch.name}" style="
      width:${charSize}px;height:${charSize}px;border-radius:50%;
      border:4px solid rgba(255,255,255,0.3);
      background:rgba(255,255,255,0.08);
      object-fit:contain;
      box-shadow:0 8px 40px rgba(0,0,0,0.5);
      display:block;
    " onerror="this.style.display='none'">
    <div style="
      background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.22);
      color:#fff;border-radius:20px;padding:6px 16px;
      font-size:clamp(11px,3vw,14px);font-weight:700;
      font-family:'Cairo',sans-serif;
      display:flex;align-items:center;gap:8px;white-space:nowrap;
    ">
      <span>${ch.name}</span>
      <span id="think-dots" style="letter-spacing:3px;font-size:10px">●●●</span>
    </div>
  `;
  overlay.appendChild(charWrap);
  document.body.appendChild(overlay);

  // أنيميشن نقاط التفكير
  const dotsEl = charWrap.querySelector('#think-dots');
  let dotState = 0;
  const dotsAnim = setInterval(() => {
    const s = ['●○○','○●○','○○●','●●●'];
    dotsEl.textContent = s[dotState++ % s.length];
  }, 380);

  // بعد وقت التفكير → انقل الشخصية لأقصى اليمين
  friendCallingTimeout = setTimeout(() => {
    clearInterval(dotsAnim);
    dotsEl.textContent = '';
    const w = charWrap.offsetWidth;
    const screenW = window.innerWidth;
    // ننقلها لأقصى اليمين: left = 100% - charWidth - 8px padding
    charWrap.style.left = (screenW - w - 8) + 'px';
    charWrap.style.transform = 'translate(0,-50%)';
    setTimeout(() => onThinkDone(), 680);
  }, thinkTime);
}

function showFriendAnswer(ch, answerText, onClose) {
  const overlay = document.getElementById('friend-overlay');
  if (!overlay) { onClose(); return; }

  overlay.style.pointerEvents = 'all';

  const charWrap = document.getElementById('friend-char-wrap');
  const charW = charWrap ? charWrap.offsetWidth + 8 : 140;
  const screenW = window.innerWidth;
  const bubbleW = screenW - charW - 24; // باقي الشاشة مع هامش

  const bubble = document.createElement('div');
  bubble.id = 'friend-answer-bubble';
  bubble.style.cssText = `
    position:absolute;
    left:12px;
    top:50%;
    width:${bubbleW}px;
    max-width:${bubbleW}px;
    transform:translateY(-50%) translateX(-28px);
    background:#fff;
    border-radius:20px;
    padding:clamp(16px,4vw,28px) clamp(14px,4vw,26px);
    box-shadow:0 12px 56px rgba(0,0,0,0.3);
    font-family:'Cairo',sans-serif;
    opacity:0;
    transition:opacity 0.4s ease, transform 0.4s ease;
    box-sizing:border-box;
  `;
  bubble.innerHTML = `
    <div style="font-size:clamp(11px,3vw,13px);color:#6e6e73;margin-bottom:10px;
      display:flex;align-items:center;gap:6px;flex-wrap:wrap">
      <img src="${ch.img}" style="
        width:clamp(18px,5vw,24px);height:clamp(18px,5vw,24px);
        border-radius:50%;object-fit:contain;background:#f5f5f7;flex-shrink:0
      " onerror="this.style.display='none'">
      <span>${ch.name} يقترح:</span>
    </div>
    <div style="
      font-size:clamp(14px,4vw,19px);font-weight:700;color:#1d1d1f;
      line-height:1.55;margin-bottom:18px;word-break:break-word;
    ">
      ${answerText}
    </div>
    <button onclick="closeFriendOverlay()" style="
      width:100%;padding:clamp(9px,2.5vw,13px);
      border:none;border-radius:12px;
      background:#6c4cff;color:#fff;
      font-family:'Cairo',sans-serif;
      font-size:clamp(13px,3.5vw,16px);font-weight:700;
      cursor:pointer;transition:background 0.15s;
    " onmouseover="this.style.background='#5a3ae8'" onmouseout="this.style.background='#6c4cff'">
      <i class="fa-solid fa-check" style="margin-left:5px"></i> حسناً
    </button>
  `;
  overlay.appendChild(bubble);

  requestAnimationFrame(() => requestAnimationFrame(() => {
    bubble.style.opacity = '1';
    bubble.style.transform = 'translateY(-50%) translateX(0)';
  }));

  window._friendOverlayCloseCallback = onClose;
}

function closeFriendOverlay() {
  const overlay = document.getElementById('friend-overlay');
  if (overlay) overlay.remove();
  if (window._friendOverlayCloseCallback) {
    window._friendOverlayCloseCallback();
    window._friendOverlayCloseCallback = null;
  }
}

async function callFriend(charKey) {
  if (!currentUser) return;
  if (friendCallInProgress) return;
  const ch = CHARS_DB.find(c => c.key === charKey);
  if (!ch) return;

  const res = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=*`);
  const storeData = res && res[0] ? res[0] : null;
  const count = getCharCount(storeData, charKey);
  if (count <= 0) {
    setStatus('انتهت استخدامات هذه الشخصية!', 'bad');
    closeCallFriend();
    return;
  }

  // خصم استخدام واحد
  const patch = setCharCount(storeData, charKey, count - 1);
  await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(storeData));

  friendCallInProgress = true;
  closeCallFriend();

  if (!isOfflineMatch) await MxApi.fx('call', ch.name);      // يظهر عند الخصم لحظياً عبر Realtime

  showFriendOverlay(ch, async () => {
    if (!isOfflineMatch) await MxApi.fx('call_end');

    if (!currentQ) { friendCallInProgress = false; return; }
    const qText = (currentQ.q || '').toLowerCase();
    // إذا وُجدت إحدى كلمات/رموز الشخصية داخل السؤال → ترتفع النسبة إلى 90%
    const hit = ch.words.some(w => qText.includes(w.toLowerCase()));
    const rate = hit ? Math.max(ch.correctRate, 0.90) : ch.correctRate;

    const willAnswer = Math.random() < rate;
    const answerIdx = willAnswer
      ? currentQ.a
      : (() => { const w = currentQ.opts.map((_,i)=>i).filter(i=>i!==currentQ.a); return w[Math.floor(Math.random()*w.length)]; })();
    showFriendAnswer(ch, currentQ.opts[answerIdx], () => { friendCallInProgress = false; });
  }, ch.thinkTime);
}

// إعادة تعيين callFriend عند بدء مباراة جديدة
const _origStartMatch = window.startMatch;
if (typeof startMatch === 'function') {
  const __sm = startMatch;
  window.startMatch = function(...args) {
    friendCallInProgress = false;
    const cfBtn = document.getElementById('call-friend-btn');
    if (cfBtn) { cfBtn.disabled = false; cfBtn.style.opacity = '1'; }
    if (friendCallingTimeout) { clearTimeout(friendCallingTimeout); friendCallingTimeout = null; }
    closeFriendOverlay();
    document.getElementById('call-friend-panel').style.display = 'none';
    // جلب store data وتخزينها
    if (currentUser) {
      sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=*`).then(res => {
        if (res && res[0]) localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(res[0]));
      });
    }
    return __sm.apply(this, args);
  };
}

// إعادة تعيين عند المباراة الفردية أيضاً
const _origStartOffline = window.startOfflineMatch;
if (typeof startOfflineMatch === 'function') {
  const __sof = startOfflineMatch;
  window.startOfflineMatch = function(...args) {
    friendCallInProgress = false;
    const cfBtn = document.getElementById('call-friend-btn');
    if (cfBtn) { cfBtn.disabled = false; cfBtn.style.opacity = '1'; }
    closeFriendOverlay();
    document.getElementById('call-friend-panel').style.display = 'none';
    if (currentUser) {
      sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=*`).then(res => {
        if (res && res[0]) localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(res[0]));
      });
    }
    return __sof.apply(this, args);
  };
}

// ==================== REPLACE QUESTION SYSTEM ====================
let replaceUsedThisQuestion = false;
function _replaceUsed(v) { replaceUsedThisQuestion = v; }

function updateReplaceBtn() {
  const btn = document.getElementById('replace-btn');
  const badge = document.getElementById('replace-count-badge');
  if (!btn || !badge) return;
  const storeRaw = localStorage.getItem('genius_store_' + (currentUser ? currentUser.id : ''));
  const sd = storeRaw ? JSON.parse(storeRaw) : null;
  const count = sd ? (parseInt(sd['replace']) || 0) : 0;
  badge.textContent = count;
  if (count <= 0 || replaceUsedThisQuestion || answered || isOfflineMatch) {
    btn.disabled = true;
    btn.style.opacity = '0.45';
  } else {
    btn.disabled = false;
    btn.style.opacity = '1';
  }
}

async function useReplace() {
  if (!currentUser || !currentQ || answered || replaceUsedThisQuestion || isOfflineMatch) return;
  const res = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=replace`);
  const storeRow = res && res[0] ? res[0] : null;
  const count = storeRow ? (parseInt(storeRow['replace']) || 0) : 0;
  if (count <= 0) {
    setStatus('ليس لديك بطاقات استبدال! اشترِ من المتجر.', 'bad');
    updateReplaceBtn();
    return;
  }

  // اختر سؤالاً جديداً غير مستخدم وغير نفس السؤال الحالي
  const available = QUESTIONS.filter(q => !qChain.includes(Number(q.id)) && !usedQIds.includes(q.id) && q.id !== currentQ.id);
  if (!available.length) {
    setStatus('لا يوجد أسئلة بديلة متاحة!', 'bad');
    return;
  }
  const newQ = available[Math.floor(Math.random() * available.length)];

  // خصم استخدام
  await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ replace: count - 1 })
  });
  const storeRaw = localStorage.getItem('genius_store_' + currentUser.id);
  const storeLocal = storeRaw ? JSON.parse(storeRaw) : {};
  storeLocal['replace'] = count - 1;
  localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(storeLocal));

  // نضيف id السؤال الجديد بدلاً من القديم
  usedQIds.pop();                       // استبدل آخر سؤال معروض فقط
  usedQIds.push(newQ.id);
  qChain[qChainIdx] = Number(newQ.id);  // استبدل الـ index الحالي فقط داخل السلسلة (محلياً)
  currentQ = newQ;
  replaceUsedThisQuestion = true;

  // أوقف المؤقت الحالي وأعد رسم السؤال بدون إعادة الوقت
  clearInterval(qTimerInterval);
  renderQuestionNoTimerReset(newQ);
  updateReplaceBtn();
  setStatus('🔄 تم استبدال السؤال!', 'good');
}

function renderQuestionNoTimerReset(q) {
  // رسم السؤال بدون إعادة ضبط المؤقت
  exclusionUsedThisQuestion = 0;
  const labels = ['أ', 'ب', 'ج', 'د'];
  document.getElementById('q-num').textContent = `السؤال ${usedQIds.length}`;
  document.getElementById('q-text').textContent = q.q;
  setStatus('', '');
  const grid = document.getElementById('options-grid');
  grid.innerHTML = '';
  q.opts.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `<span class="option-label">${labels[i]}</span>${opt}`;
    btn.onclick = () => isOfflineMatch ? answerOfflineQ(i, btn) : answerQ(i, btn);
    grid.appendChild(btn);
  });
  // أعد تشغيل المؤقت من حيث توقف (نحتفظ بالوقت المتبقي)
  continueQTimer();
  updateExclusionBtn();
  updateReplaceBtn();
  updateFlipBtn();
}

// ==================== FLIP QUESTION SYSTEM ====================
function updateFlipBtn() {
  const btn = document.getElementById('flip-btn');
  const badge = document.getElementById('flip-count-badge');
  if (!btn || !badge) return;
  const storeRaw = localStorage.getItem('genius_store_' + (currentUser ? currentUser.id : ''));
  const sd = storeRaw ? JSON.parse(storeRaw) : null;
  const count = sd ? (parseInt(sd['flip']) || 0) : 0;
  badge.textContent = count;
  if (count <= 0 || answered || isOfflineMatch || !opponent || opponent.id === 'cpu') {
    btn.disabled = true;
    btn.style.opacity = '0.45';
  } else {
    btn.disabled = false;
    btn.style.opacity = '1';
  }
}

async function useFlip() {
  if (!currentUser || !currentQ || answered || isOfflineMatch || !opponent || opponent.id === 'cpu') return;
  const res = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=flip`);
  const storeRow = res && res[0] ? res[0] : null;
  const count = storeRow ? (parseInt(storeRow['flip']) || 0) : 0;
  if (count <= 0) {
    setStatus('ليس لديك بطاقات قلب! اشترِ من المتجر.', 'bad');
    updateFlipBtn();
    return;
  }

  // خصم استخدام
  await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ flip: count - 1 })
  });
  const storeRaw = localStorage.getItem('genius_store_' + currentUser.id);
  const storeLocal = storeRaw ? JSON.parse(storeRaw) : {};
  storeLocal['flip'] = count - 1;
  localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(storeLocal));

  await MxApi.fx('flip');      // يصل للخصم عبر Realtime ويُطبَّق عند سؤاله الحالي

  setStatus('🔀 تم قلب السؤال عند خصمك!', 'good');
  updateFlipBtn();
}

function applyFlipToQuestion() {
  const qEl = document.getElementById('q-text');
  if (!qEl) return;
  // اعكس النص حرفاً حرفاً
  qEl.textContent = qEl.textContent.split('').reverse().join('');
}

// ==================== FULLSCREEN ON LOAD ====================
// محاولة فتح الموقع بكامل الشاشة (تخفي شريط الرابط)
function tryFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
  if (req) {
    req.call(el).catch(() => {}); // تجاهل الرفض (يحتاج إيماءة المستخدم)
  }
}
// نحاول عند أول تفاعل من المستخدم (click أو touch)
function _onFirstInteraction() {
  tryFullscreen();
  document.removeEventListener('click', _onFirstInteraction);
  document.removeEventListener('touchstart', _onFirstInteraction);
}
document.addEventListener('click', _onFirstInteraction, { once: true });
document.addEventListener('touchstart', _onFirstInteraction, { once: true, passive: true });
function updateWifiIcon(elId, speed) {
  const el = document.getElementById(elId);
  if (!el) return;
  let color, label;
  if (speed === null || speed === undefined || speed <= 0) {
    color = '#aaa'; label = 'منقطع';
  } else if (speed > 200) {
    color = '#e74c3c'; label = speed + ' ms';
  } else if (speed > 80) {
    color = '#e67e22'; label = speed + ' ms';
  } else {
    color = '#27ae60'; label = speed + ' ms';
  }
  el.innerHTML = `
    <i class="fa-solid fa-wifi" style="color:${color};font-size:11px"></i>
    <span style="font-size:9px;color:${color};display:block;line-height:1">${label}</span>
  `;
  el.title = speed <= 0 ? 'لا يوجد اتصال' : `زمن الاستجابة: ${speed} ms`;
}
