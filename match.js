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


// ==================== MATCH ====================
function startMatch(opp) {
  opponent = opp;
  myMatchPts = 0;
  oppMatchPts = 0;
  usedQIds = [];
  matchStartTime = Date.now();
  lastChatTs = Date.now();
  isInMatch = true;
  _matchResultShown = false; // إعادة تعيين لمنع تكرار شاشة النتيجة
  history.pushState(null, '', window.location.href); // لاعتراض زر الرجوع

  // ── تحضير سلسلة الأسئلة (تصفير النقاط والسلسلة ← اختيار من يضع السلسلة ← استلام الطرفين لها) ──
  _chainPrep = prepareMatchChain(opp);

  // ── شاشة البرق قبل بدء المباراة ──
  showMatchIntroScreen(opp, () => {
    _actuallyStartMatch(opp);
  });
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
    <div style="position:absolute;inset:0;background:url('/backgrounds/bg1.png') center/cover no-repeat;z-index:0"></div>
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
        <div id="mi-title" style="font-size:clamp(13px,3vw,15px);font-weight:700;color:#fff;margin-bottom:2px">جاري تحميل بيئة اللعب...</div>
        <div id="mi-sub" style="font-size:clamp(10px,2.5vw,12px);color:rgba(255,255,255,0.5)">تبدأ المباراة خلال ثوانٍ</div>
      </div>
    </div>
  `;

  document.body.appendChild(intro);

  // عد تنازلي من 10 إلى 0 — كل ثانية
  const ring   = intro.querySelector('#mi-ring');
  const count  = intro.querySelector('#mi-count');
  const total  = 10;
  const circum = 119.4;
  let remaining = total;

  // تحرك أول مباشرة
  ring.style.strokeDashoffset = circum * (remaining / total);

  const tick = setInterval(() => {
    remaining--;
    count.textContent = remaining;
    ring.style.strokeDashoffset = circum * (remaining / total);

    if (remaining <= 0) {
      clearInterval(tick);
      const t1 = intro.querySelector('#mi-title');
      if (t1) t1.textContent = 'جاري تجهيز الأسئلة...';
      // لا تبدأ المباراة قبل أن يستلم الطرفان السلسلة
      Promise.resolve(_chainPrep).then(ok => {
        if (!ok) { intro.remove(); _abortMatchStart('تعذّر تجهيز أسئلة المباراة، حاول مرة أخرى.'); return; }
        // اختفاء ناعم ثم تشغيل المباراة
        intro.style.animation = 'miExit 0.35s ease forwards';
        setTimeout(() => { intro.remove(); onDone(); }, 350);
      });
    }
  }, 1000);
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

  // Match total timer (5 minutes)
  matchTotalTimer = setInterval(() => {
    const elapsed = Date.now() - matchStartTime;
    const remaining = (5 * 60 * 1000) - elapsed;
    if (remaining <= 0) { endMatch('time'); return; }
    const h = Math.floor(remaining / 3600000);
    const m = Math.floor((remaining % 3600000) / 60000);
    const s = Math.floor((remaining % 60000) / 1000);
    document.getElementById('match-timer-display').textContent =
      `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }, 1000);

  // clear my match-message on start
  sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ 'match-message': '' }) });

  startChatPolling();
  startOpponentResultPolling();
  startOpponentCallFriendListener();
  startInternetMonitoring();
  startOppInternetWatcher();
  startOppTimeWatcher(); // كشف انقطاع اتصال الخصم عبر عمود time
  _myFlipSubscribed = false;
  _oppDisconnected = false;
  startFlipListener();

  // السلسلة وصلت للطرفين → ابدأ من أول سؤال (الاثنان يريان نفس السؤال)
  qPos = 0; qSeq = 0; _advancedFrom = -1;
  showChainQuestion();
}

// ==================== سلسلة الأسئلة (QUESTION CHAIN) ====================
// اللاعب صاحب الـ id الأصغر يختار 50 رقم سؤال ويكتبها في عمود question (مفصولة بفواصل)
// عند الطرفين دفعة واحدة، ثم يقرأها كل لاعب مرة واحدة ويتنقل محلياً بين الأسئلة بدون اتصال بالجدول.
const CHAIN_LEN = 50;
let matchChain = [];        // أرقام الأسئلة (السلسلة)
let qPos = 0;               // موضع السؤال الحالي داخل السلسلة (يعود للصفر بعد آخر سؤال)
let qSeq = 0;               // عدّاد الأسئلة المعروضة (للعرض ولمطابقة إجابات الخصم)
let _advancedFrom = -1;     // يمنع الانتقال مرتين من نفس السؤال
let _chainPrep = null;
let _answerResetP = null;
let _qById = null;

function _getQ(id) {
  if (!_qById) _qById = new Map(QUESTIONS.map(q => [q.id, q]));
  return _qById.get(Number(id)) || null;
}
function _parseChain(v) {
  if (v === null || v === undefined) return [];
  const str = String(v).trim();
  if (!str || str === '0') return [];
  return str.split(',').map(n => parseInt(n, 10)).filter(n => n > 0);
}
function _buildChain() {
  const ids = QUESTIONS.map(q => q.id);
  const n = Math.min(CHAIN_LEN, ids.length);
  for (let i = 0; i < n; i++) {               // خلط جزئي (Fisher–Yates) لأول n عنصر فقط
    const j = i + Math.floor(Math.random() * (ids.length - i));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n);
}
const _sleep = ms => new Promise(r => setTimeout(r, ms));
const _rowOf = r => (Array.isArray(r) && r[0]) ? r[0] : null;

function _setIntroText(t, sub) {
  const a = document.getElementById('mi-title'); if (a && t) a.textContent = t;
  const b = document.getElementById('mi-sub');   if (b && sub) b.textContent = sub;
}

function _isRowClean(row) {
  return !!row && (row.points || 0) === 0 && _parseChain(row.question).length === 0 && (!row.answer || row.answer === 'none');
}

// يرجع true عند نجاح التحضير
async function prepareMatchChain(opp) {
  matchChain = []; qPos = 0; qSeq = 0; _advancedFrom = -1;
  const me = currentUser.id, other = opp.id;
  const iAmHost = me < other;
  const rowQ = `select=points,question,answer`;
  try {
    // 1) تحقق من تصفير النقاط والسلسلة عندي وصفّرها إن لزم
    _setIntroText('جاري التحقق من النقاط...');
    let mine = _rowOf(await sbFetch(`/rest/v1/system?id=eq.${me}&${rowQ}`, { method: 'GET' }));
    if (!_isRowClean(mine)) {
      await sbFetch(`/rest/v1/system?id=eq.${me}`, {
        method: 'PATCH', body: JSON.stringify({ points: 0, question: '', answer: 'none' })
      });
    }
    currentUser.points = 0;

    if (iAmHost) {
      // 2) أنا من يضع السلسلة: انتظر حتى يصبح صف الخصم نظيفاً (نقاط 0 + بلا سلسلة قديمة)
      _setIntroText('جاري تهيئة المباراة...');
      let clean = false;
      for (let i = 0; i < 40 && !clean; i++) {            // حتى ~20 ثانية
        const theirs = _rowOf(await sbFetch(`/rest/v1/system?id=eq.${other}&${rowQ}`, { method: 'GET' }));
        clean = _isRowClean(theirs);
        if (!clean) await _sleep(500);
      }
      if (!clean) {                                       // الخصم لم يصفّر → صفّره أنا
        await sbFetch(`/rest/v1/system?id=eq.${other}`, {
          method: 'PATCH', body: JSON.stringify({ points: 0, question: '', answer: 'none' })
        });
        await _sleep(400);
      }

      // 3) اختر السلسلة وأرسلها للاثنين دفعة واحدة، وتأكد من وصولها
      _setIntroText('جاري تجهيز الأسئلة...');
      const chain = _buildChain();
      const body = JSON.stringify({ question: chain.join(','), answer: 'none' });
      let ok = false;
      for (let attempt = 0; attempt < 4 && !ok; attempt++) {
        await Promise.all([
          sbFetch(`/rest/v1/system?id=eq.${me}`,    { method: 'PATCH', body }),
          sbFetch(`/rest/v1/system?id=eq.${other}`, { method: 'PATCH', body })
        ]);
        const [a, b] = await Promise.all([
          sbFetch(`/rest/v1/system?id=eq.${me}&select=question`,    { method: 'GET' }),
          sbFetch(`/rest/v1/system?id=eq.${other}&select=question`, { method: 'GET' })
        ]);
        const ra = _rowOf(a), rb = _rowOf(b);
        ok = !!(ra && rb && _parseChain(ra.question).join(',') === chain.join(',') && _parseChain(rb.question).join(',') === chain.join(','));
        if (!ok) await _sleep(600);
      }
      if (!ok) return false;
      matchChain = chain;
      return true;
    }

    // 2') أنا الطرف الآخر: انتظر استلام السلسلة في صفي (حتى ~30 ثانية)
    _setIntroText('بانتظار تجهيز الأسئلة...');
    for (let i = 0; i < 60; i++) {
      const row = _rowOf(await sbFetch(`/rest/v1/system?id=eq.${me}&select=question`, { method: 'GET' }));
      const chain = row ? _parseChain(row.question) : [];
      if (chain.length) { matchChain = chain; return true; }
      await _sleep(500);
    }
    return false;
  } catch (e) {
    console.error('prepareMatchChain error', e);
    return false;
  }
}

async function _abortMatchStart(msg) {
  isInMatch = false;
  alert(msg);
  try {
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH', body: JSON.stringify({ match: 'off', question: '', answer: 'none', points: 0 })
    });
  } catch (e) {}
  location.replace('/');
}

// عرض السؤال الحالي من السلسلة (محلياً، بدون أي طلب لقراءة الأسئلة)
function showChainQuestion() {
  if (!matchChain.length) { endMatch('time'); return; }
  let q = null, tries = 0;
  while (!q && tries < matchChain.length) {
    q = _getQ(matchChain[qPos]);
    if (!q) qPos = (qPos + 1) % matchChain.length;
    tries++;
  }
  if (!q) { endMatch('time'); return; }
  qSeq++;
  currentQ = q;
  answered = false;
  replaceUsedThisQuestion = false;
  oppAnsweredIdx = null;
  renderQuestion(q);
  startQTimer();
  // أعد إجابتي إلى none للسؤال الجديد
  _answerResetP = sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ answer: 'none' }) });
  pollForOpponentAnswer();
}

function renderQuestion(q) {
  exclusionUsedThisQuestion = 0;
  const labels = ['أ', 'ب', 'ج', 'د'];
  document.getElementById('q-num').textContent = `السؤال ${isOfflineMatch ? usedQIds.length : qSeq}`;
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

function startQTimer() {
  clearInterval(qTimerInterval);
  _timeWarnPlayed = false;
  _remainingTimerSecs = 60; // إعادة ضبط الوقت فقط هنا (عند سؤال جديد حقيقي)
  let t = 60;
  document.getElementById('q-timer-text').textContent = t;
  document.getElementById('q-timer-bar').style.width = '100%';
  document.getElementById('q-timer-bar').style.background = 'var(--blue)';
  qTimerInterval = setInterval(() => {
    t--;
    _remainingTimerSecs = t; // نحفظ الوقت المتبقي دائماً
    document.getElementById('q-timer-text').textContent = t;
    document.getElementById('q-timer-bar').style.width = (t / 60 * 100) + '%';
    if (t <= 15) document.getElementById('q-timer-bar').style.background = 'var(--red)';
    if (t === 10 && !_timeWarnPlayed) { _timeWarnPlayed = true; playTimeWarningSound(); }
    if (t <= 0) {
      clearInterval(qTimerInterval);
      setStatus('⏱ انتهى وقت السؤال!', 'warn');
      disableOptions();
      const btns2 = document.querySelectorAll('.option-btn');
      if (btns2[currentQ.a]) btns2[currentQ.a].classList.add('correct');
      if (!answered) {
        answered = true;
        sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
          method: 'PATCH', body: JSON.stringify({ answer: 'timeout@' + qSeq })
        });
      }
      setTimeout(() => nextQuestion(), 2200);
    }
  }, 1000);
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


// حالة إجابة الخصم للسؤال الحالي (نحتاجها لتحديد متى ننتقل)
let oppAnsweredIdx = null; // index الإجابة التي اختارها الخصم أو null

async function answerQ(idx, btn) {
  if (answered) return;
  answered = true;
  clearInterval(qTimerInterval);
  disableOptions();

  const correct = idx === currentQ.a;
  btn.classList.add(correct ? 'correct' : 'wrong');
  try { await _answerResetP; } catch (e) {}   // تأكد أن تصفير الإجابة سبق كتابتها

  if (correct) {
    playCorrectSound();
    myMatchPts += 10;
    const myPtsEl = document.getElementById('my-pts-m');
    if (myPtsEl) { myPtsEl.textContent = myMatchPts; myPtsEl.classList.remove('bump'); void myPtsEl.offsetWidth; myPtsEl.classList.add('bump'); setTimeout(()=>myPtsEl.classList.remove('bump'),300); }
    setStatus('إجابة صحيحة! +10 نقاط ✓', 'good');
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH', body: JSON.stringify({ answer: 'correct@' + qSeq, points: (currentUser.points || 0) + 10 })
    });
    currentUser.points = (currentUser.points || 0) + 10;
    if (myMatchPts >= 100) { setTimeout(() => endMatch('win'), 1500); return; }
    // إذا الخصم أجاب بالفعل (صح أو غلط) → انتقل فوراً
    // إذا الخصم لم يجب بعد → انتقل فوراً لأن "أحد اللاعبين خطف السؤال"
    setTimeout(() => nextQuestion(), 1800);
  } else {
    playWrongSound();
    myMatchPts = Math.max(0, myMatchPts - 5);
    const myPtsEl2 = document.getElementById('my-pts-m');
    if (myPtsEl2) { myPtsEl2.textContent = myMatchPts; }
    // أظهر الإجابة الصحيحة والخيار الذي اخترته
    const btns = document.querySelectorAll('.option-btn');
    if (btns[currentQ.a]) btns[currentQ.a].classList.add('correct');
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH', body: JSON.stringify({ answer: `wrong:${idx}@${qSeq}`, points: Math.max(0, (currentUser.points || 0) - 5) })
    });
    currentUser.points = Math.max(0, (currentUser.points || 0) - 5);

    // هل الخصم أخطأ هو الآخر؟
    if (oppAnsweredIdx !== null && oppAnsweredIdx !== 'correct') {
      // كلانا أخطأ → انتقل للسؤال التالي
      setStatus('❌ كلاكما أخطأ! ننتقل للسؤال التالي...', 'bad');
      setTimeout(() => nextQuestion(), 2000);
    } else if (oppAnsweredIdx === null) {
      // الخصم لم يجب بعد → انتظر، وأخبر اللاعب
      setStatus('❌ أخطأت! انتظر خصمك...', 'bad');
      // الانتقال سيحدث عند pollForOpponentAnswer
    }
    // لو oppAnsweredIdx === 'correct' → الخصم أجاب صح قبلي، الانتقال سيحدث من pollForOpponentAnswer
  }
}

function pollForOpponentAnswer() {
  let tries = 0;
  oppAnsweredIdx = null;
  const watchedSeq = qSeq;
  const poll = setInterval(async () => {
    tries++;
    if (tries > 60) { clearInterval(poll); return; }
    if (qSeq !== watchedSeq) { clearInterval(poll); return; }
    const opp = await sbFetch(`/rest/v1/system?id=eq.${opponent.id}&select=answer,points`, { method: 'GET' });
    if (!opp || !opp[0] || !opp[0].answer || opp[0].answer === 'none') return;
    if (qSeq !== watchedSeq) { clearInterval(poll); return; }
    // الإجابة موسومة برقم السؤال: 'correct@3' أو 'wrong:1@3' أو 'timeout@3' — تجاهل أي إجابة لسؤال آخر
    const fullAns = String(opp[0].answer);
    const atPos = fullAns.lastIndexOf('@');
    if (atPos < 0 || Number(fullAns.slice(atPos + 1)) !== watchedSeq) return;
    clearInterval(poll);

    const rawAns = fullAns.slice(0, atPos); // 'correct' أو 'wrong:N' أو 'timeout'
    const oppCorrect = rawAns === 'correct';
    const oppTimeout = rawAns === 'timeout';
    const oppChoiceIdx = (!oppCorrect && !oppTimeout) ? parseInt(rawAns.split(':')[1]) : null;
    oppAnsweredIdx = oppCorrect ? 'correct' : (oppTimeout ? 'timeout' : oppChoiceIdx);

    // تحديث نقاط الخصم
    oppMatchPts = opp[0].points || 0;
    const oppPtsEl = document.getElementById('opp-pts-m');
    if (oppPtsEl) { oppPtsEl.textContent = oppMatchPts; oppPtsEl.classList.remove('bump'); void oppPtsEl.offsetWidth; oppPtsEl.classList.add('bump'); setTimeout(()=>oppPtsEl.classList.remove('bump'),300); }

    // تحقق من فوز الخصم بنقاط المباراة (100+)
    if (oppMatchPts >= 100) {
      clearInterval(poll);
      setTimeout(() => endMatch('lose'), 500);
      return;
    }

    if (oppCorrect) {
      if (!answered) {
        // خصمي أجاب صح وأنا لم أجب → خطف السؤال
        playHijackSound();
        setStatus('⚡ خصمك خطف السؤال!', 'warn');
        disableOptions();
        answered = true;
        clearInterval(qTimerInterval);
        const btns = document.querySelectorAll('.option-btn');
        if (btns[currentQ.a]) btns[currentQ.a].classList.add('correct');
        setTimeout(() => nextQuestion(), 2200);
      } else {
        // أنا أجبت خطأ قبله، والآن هو أجاب صح → انتقل للسؤال التالي
        setStatus('⚡ خصمك أجاب صحيحاً! ننتقل...', 'warn');
        setTimeout(() => nextQuestion(), 2000);
      }
    } else {
      // الخصم أخطأ → أظهر الإجابة التي اختارها
      const btns = document.querySelectorAll('.option-btn');
      if (!isNaN(oppChoiceIdx) && btns[oppChoiceIdx] && !btns[oppChoiceIdx].classList.contains('correct')) {
        btns[oppChoiceIdx].classList.add('opp-wrong');
      }

      if (!answered) {
        // أنا لم أجب بعد → أخبرني أن الخصم أخطأ، أنتظر إجابتي
        setStatus('❌ خصمك أخطأ!', 'good');
      } else {
        // أنا أجبت خطأ أيضاً → الاتنين أخطآ → انتقل
        setStatus('❌ كلاكما أخطأ! ننتقل للسؤال التالي...', 'bad');
        setTimeout(() => nextQuestion(), 2000);
      }
    }
  }, 1500);
}

function disableOptions() {
  document.querySelectorAll('.option-btn').forEach(b => b.disabled = true);
}

function nextQuestion() {
  clearInterval(qTimerInterval);
  if (_advancedFrom === qSeq) return;          // لا تنتقل مرتين من نفس السؤال
  _advancedFrom = qSeq;
  if (!matchChain.length) return;
  qPos = (qPos + 1) % matchChain.length;       // بعد آخر سؤال ترجع السلسلة من الأول
  showChainQuestion();
}

async function endMatch(reason) {
  isInMatch = false;
  clearInterval(matchTotalTimer);
  clearInterval(qTimerInterval);
  clearInterval(chatPollInterval);
  clearInterval(oppResultPollInterval);
  clearInterval(_internetInterval);
  clearInterval(_oppInternetInterval);
  stopOppTimeWatcher(); // إيقاف مراقبة وقت الخصم
  rtUnsubscribe('chat-listen');
  rtUnsubscribe('opp-call-friend');
  rtUnsubscribe('my-flip');
  _myFlipSubscribed = false;
  _oppDisconnected = false;
  hideOppCallingFriend();
  document.getElementById('match-chat').style.display = 'none';

  // حساب نتيجة لوحة الصدارة (level)
  let levelDelta = 0;
  let coinDelta = 0;
  let matchResult = ''; // 'win' | 'lose' | 'draw'

  if (reason === 'win') {
    matchResult = 'win';
    levelDelta = 3;
    coinDelta = 10;
  } else if (reason === 'disconnect-win') {
    matchResult = 'win';
    levelDelta = 3;
    coinDelta = 10;
  } else if (reason === 'lose') {
    matchResult = 'lose';
    levelDelta = -1;
    coinDelta = 0;
  } else {
    // انتهى الوقت
    if (myMatchPts > oppMatchPts) { matchResult = 'win'; levelDelta = 3; coinDelta = 10; }
    else if (myMatchPts === oppMatchPts) { matchResult = 'draw'; levelDelta = 2; coinDelta = 5; }
    else { matchResult = 'lose'; levelDelta = -1; coinDelta = 0; }
  }

  // حفظ القيم القديمة قبل التحديث (لعرضها في شاشة النتيجة)
  const oldLevel = Math.max(0, (currentUser.level || 0));
  const oldCoin  = Math.max(0, (currentUser.coin  || 0));

  const newLevel = Math.max(0, oldLevel + levelDelta);
  const newCoin  = Math.max(0, oldCoin  + coinDelta);

  // إعادة ضبط النقاط (points) بعد المباراة + تحديث level + coin
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ match: 'off', question: '', answer: 'none', 'match-message': '', points: 0, level: newLevel, coin: newCoin })
  });
  currentUser.points = 0;
  currentUser.level = newLevel;
  currentUser.coin = newCoin;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));

  // حفظ المباراة في local storage
  saveMatchHistory(matchResult, myMatchPts, oppMatchPts, coinDelta, levelDelta);

  // إشعار الخصم بنتيجته
  if (opponent) {
    const oppLevelDelta = matchResult === 'win' ? -2 : matchResult === 'lose' ? 3 : 1;
    const oppNewLevel = Math.max(0, (opponent.level || 0) + oppLevelDelta);
    const oppResult = matchResult === 'win' ? 'lose' : matchResult === 'lose' ? 'win' : 'draw';
    await sbFetch(`/rest/v1/system?id=eq.${opponent.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ match: 'off', question: '', answer: 'none', 'match-message': '', points: 0, level: oppNewLevel,
        'end-result': oppResult })
    });
  }

  showMatchResult(matchResult, oldLevel, oldCoin);
}

// متغير لمنع تكرار شاشة النتيجة
let _matchResultShown = false;

function showMatchResult(result, oldLevel, oldCoin) {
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
  clearInterval(oppResultPollInterval);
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

  clearInterval(matchTotalTimer);
  clearInterval(qTimerInterval);
  clearInterval(chatPollInterval);
  clearInterval(oppResultPollInterval);
  clearInterval(_internetInterval);
  clearInterval(_oppInternetInterval);
  rtUnsubscribe('chat-listen');
  rtUnsubscribe('opp-call-friend');
  rtUnsubscribe('my-flip');
  hideOppCallingFriend();

  const newLevel = Math.max(0, (currentUser.level || 0) - 1);

  // سجّل خسارتي + أبلغ الخصم بالفوز
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ match: 'off', question: '', answer: 'none', 'match-message': '', points: 0, level: newLevel })
  });
  currentUser.points = 0;
  currentUser.level = newLevel;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));

  saveMatchHistory('lose', myMatchPts, oppMatchPts, 0, -1);

  if (opponent) {
    const oppNewLevel = Math.max(0, (opponent.level || 0) + 3);
    await sbFetch(`/rest/v1/system?id=eq.${opponent.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        match: 'off', question: '', answer: 'none', 'match-message': '', points: 0,
        level: oppNewLevel, 'end-result': 'win-forfeit'
      })
    });
  }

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

// ==================== OPPONENT WIN DETECTION ====================
let oppResultPollInterval = null;
function startOpponentResultPolling() {
  clearInterval(oppResultPollInterval);
  oppResultPollInterval = setInterval(async () => {
    if (!currentUser || !opponent) return;
    const me = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=end-result`, { method: 'GET' });
    if (me && me[0] && me[0]['end-result']) {
      const rawResult = me[0]['end-result'];
      clearInterval(oppResultPollInterval);
      clearInterval(matchTotalTimer);
      clearInterval(qTimerInterval);
      clearInterval(chatPollInterval);
      isInMatch = false;
      document.getElementById('match-chat').style.display = 'none';
      // امسح نتيجة الخصم من قاعدة البيانات
      await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ 'end-result': '' })
      });
      // win-forfeit = فاز لأن خصمه انسحب
      const displayResult = rawResult === 'win-forfeit' ? 'win-forfeit' : rawResult;

      // حساب الدلتا وتحديث level وcoin قبل عرض النتيجة
      const _oldLevel = Math.max(0, (currentUser.level || 0));
      const _oldCoin  = Math.max(0, (currentUser.coin  || 0));
      let _levelD = 0, _coinD = 0;
      if (displayResult === 'win' || displayResult === 'win-forfeit') { _levelD = 3; _coinD = 10; }
      else if (displayResult === 'draw') { _levelD = 2; _coinD = 5; }
      else { _levelD = -1; _coinD = 0; }
      const _newLevel = Math.max(0, _oldLevel + _levelD);
      const _newCoin  = Math.max(0, _oldCoin  + _coinD);
      await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ match: 'off', points: 0, level: _newLevel, coin: _newCoin })
      });
      currentUser.points = 0;
      currentUser.level = _newLevel;
      currentUser.coin  = _newCoin;
      localStorage.setItem('genius_user', JSON.stringify(currentUser));
      saveMatchHistory(displayResult === 'win' || displayResult === 'win-forfeit' ? 'win' : displayResult, myMatchPts, oppMatchPts, _coinD, _levelD);

      showMatchResult(displayResult, _oldLevel, _oldCoin);
    }
  }, 2000);
}

// ==================== OPPONENT CALL FRIEND LISTENER (Realtime) ====================
let _oppCallFriendToast = null;

function startOpponentCallFriendListener() {
  if (!opponent || !opponent.id || opponent.id === 'cpu') return;
  rtUnsubscribe('opp-call-friend');

  rtSubscribe('opp-call-friend', `id=eq.${opponent.id}`, (record) => {
    const friendName = record && record['call_friend'];
    if (friendName) {
      showOppCallingFriend(friendName);
    } else {
      hideOppCallingFriend();
    }
  });
}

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
  if (!text || !opponent) return;
  input.value = '';

  // أضف الرسالة محلياً فوراً
  addChatBubble(text, true, currentUser.name);

  // أرسل عبر Supabase في عمود match-message للخصم
  await sbFetch(`/rest/v1/system?id=eq.${opponent.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ 'match-message': JSON.stringify({ from: currentUser.name, text, ts: Date.now() }) })
  });
}

function addChatBubble(text, mine, name) {
  const box = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'chat-bubble ' + (mine ? 'mine' : 'theirs');
  div.innerHTML = `<div class="cb-name">${name}</div>${text}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function startChatPolling() {
  clearInterval(chatPollInterval);
  rtUnsubscribe('chat-listen');

  rtSubscribe('chat-listen', `id=eq.${currentUser.id}`, async (record) => {
    const raw = record?.['match-message'];
    if (!raw) return;
    try {
      const msg = JSON.parse(raw);
      if (msg.ts && msg.ts > lastChatTs) {
        lastChatTs = msg.ts;
        addChatBubble(msg.text, false, msg.from);
        await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ 'match-message': '' })
        });
      }
    } catch(e) {}
  });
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

  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ call_friend: ch.name })
  });

  showFriendOverlay(ch, async () => {
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ call_friend: null })
    });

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
  const inChain = new Set(matchChain);
  const available = QUESTIONS.filter(q => !inChain.has(q.id) && q.id !== currentQ.id);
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

  // نستبدل رقم السؤال الحالي فقط داخل السلسلة (نفس الـ index) ونحدّث سلسلتي في الجدول
  matchChain[qPos] = newQ.id;
  sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH', body: JSON.stringify({ question: matchChain.join(',') })
  });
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
  document.getElementById('q-num').textContent = `السؤال ${isOfflineMatch ? usedQIds.length : qSeq}`;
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

let _remainingTimerSecs = 60;
function continueQTimer() {
  // احفظ الوقت المتبقي من المؤقت الحالي
  qTimerInterval = setInterval(() => {
    _remainingTimerSecs--;
    document.getElementById('q-timer-text').textContent = _remainingTimerSecs;
    document.getElementById('q-timer-bar').style.width = (_remainingTimerSecs / 60 * 100) + '%';
    if (_remainingTimerSecs <= 15) document.getElementById('q-timer-bar').style.background = 'var(--red)';
    if (_remainingTimerSecs === 10 && !_timeWarnPlayed) { _timeWarnPlayed = true; playTimeWarningSound(); }
    if (_remainingTimerSecs <= 0) {
      clearInterval(qTimerInterval);
      setStatus('⏱ انتهى وقت السؤال!', 'warn');
      disableOptions();
      const btns2 = document.querySelectorAll('.option-btn');
      if (btns2[currentQ.a]) btns2[currentQ.a].classList.add('correct');
      if (!answered) {
        answered = true;
        sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
          method: 'PATCH', body: JSON.stringify({ answer: 'timeout@' + qSeq })
        });
      }
      setTimeout(() => nextQuestion(), 2200);
    }
  }, 1000);
}

// ملاحظة: startQTimer يحفظ _remainingTimerSecs تلقائياً أثناء العمل
// بحيث لو استُبدل السؤال يكمل continueQTimer من الوقت المتبقي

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

  // أكتب "on" في عمود flip في system للخصم
  await sbFetch(`/rest/v1/system?id=eq.${opponent.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ flip: 'on' })
  });

  setStatus('🔀 تم قلب السؤال عند خصمك!', 'good');
  updateFlipBtn();
}

// مراقبة عمود flip الخاص بي وتطبيق القلب إذا كان "on"
let _myFlipSubscribed = false;
function startFlipListener() {
  if (_myFlipSubscribed || !currentUser) return;
  _myFlipSubscribed = true;
  rtSubscribe('my-flip', `id=eq.${currentUser.id}`, (record) => {
    if (record && record.flip === 'on') {
      playFlipSound();
      applyFlipToQuestion();
    }
  });
}

function applyFlipToQuestion() {
  const qEl = document.getElementById('q-text');
  if (!qEl) return;
  // اعكس النص حرفاً حرفاً
  qEl.textContent = qEl.textContent.split('').reverse().join('');
  // امسح flip من قاعدة البيانات
  sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ flip: null })
  });
}

// ابدأ الاستماع لـ flip عند بدء المباراة
const _origStartMatchForFlip = window.startMatch;
if (typeof startMatch === 'function') {
  const __smf = window.startMatch;
  window.startMatch = function(...args) {
    _myFlipSubscribed = false;
    startFlipListener();
    return __smf.apply(this, args);
  };
}

// امسح flip للخصم عند الانتقال للسؤال التالي (بعد انتهاء السؤال)
const _origNextQ = window.nextQuestion;
if (typeof nextQuestion === 'function') {
  const __nq = nextQuestion;
  window.nextQuestion = function(...args) {
    // امسح flip الخاص بالخصم إذا كان مفعلاً
    if (opponent && opponent.id && opponent.id !== 'cpu') {
      sbFetch(`/rest/v1/system?id=eq.${opponent.id}&select=flip`).then(res => {
        if (res && res[0] && res[0].flip === 'on') {
          sbFetch(`/rest/v1/system?id=eq.${opponent.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ flip: null })
          });
        }
      });
    }
    replaceUsedThisQuestion = false;
    updateReplaceBtn();
    updateFlipBtn();
    return __nq.apply(this, args);
  };
}

// ==================== OPPONENT TIME-BASED DISCONNECT WATCHER ====================
// يتحقق من عمود time للخصم: إذا توقف عن التحديث لـ 5 ثوانٍ → انقطع اتصاله

let _oppTimeWatchInterval = null;

function startOppTimeWatcher() {
  if (_oppTimeWatchInterval) clearInterval(_oppTimeWatchInterval);
  if (!opponent || opponent.id === 'cpu') return;

  let _oppDisconnectedByTime = false;

  _oppTimeWatchInterval = setInterval(async () => {
    if (!isInMatch || !opponent || opponent.id === 'cpu') {
      clearInterval(_oppTimeWatchInterval);
      return;
    }
    try {
      const res = await sbFetch(`/rest/v1/system?id=eq.${opponent.id}&select=time`, { method: 'GET' });
      if (!res || !res[0]) return;
      const oppTime = res[0].time;
      if (!oppTime) return;
      const nowSecs = Math.floor(Date.now() / 1000);
      const diff = nowSecs - Number(oppTime);

      if (diff >= 5 && !_oppDisconnectedByTime && !_oppDisconnected) {
        _oppDisconnectedByTime = true;
        _oppDisconnected = true;
        playDisconnectSound();

        // +3 نقاط للاعب الحالي
        myMatchPts += 3;
        const myPtsEl = document.getElementById('my-pts-m');
        if (myPtsEl) { myPtsEl.textContent = myMatchPts; myPtsEl.classList.add('bump'); setTimeout(() => myPtsEl.classList.remove('bump'), 300); }

        // -1 نقطة من الخصم
        oppMatchPts = Math.max(0, oppMatchPts - 1);
        const oppPtsEl = document.getElementById('opp-pts-m');
        if (oppPtsEl) oppPtsEl.textContent = oppMatchPts;

        // أيقونة wifi منقطعة
        updateWifiIcon('opp-wifi-indicator', 0);
        setStatus('📡 انقطع اتصال خصمك (واي فاي)! حصلت على +3 نقاط 🎉', 'good');

        setTimeout(() => {
          if (isInMatch) endMatch('disconnect-win');
        }, 2500);
      } else if (diff < 5) {
        _oppDisconnectedByTime = false;
        if (_oppDisconnected && !_oppDisconnectedByTime) _oppDisconnected = false;
      }
    } catch(e) {}
  }, 1000);
}

function stopOppTimeWatcher() {
  if (_oppTimeWatchInterval) {
    clearInterval(_oppTimeWatchInterval);
    _oppTimeWatchInterval = null;
  }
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
let _internetInterval = null;
let _oppInternetInterval = null;

let _lastBytesTime = null;
let _lastBytesVal = 0;

async function measureConnection() {
  try {
    // قياس زمن الاستجابة بـ ms مثل FC Mobile
    const start = performance.now();
    await fetch(SB_URL + '/rest/v1/', {
      method: 'GET',
      headers: { 'apikey': SB_KEY },
      cache: 'no-store'
    });
    const ms = Math.round(performance.now() - start);
    return Math.max(1, ms);
  } catch { return 0; }
}

async function startInternetMonitoring() {
  clearInterval(_internetInterval);
  _internetInterval = setInterval(async () => {
    if (!currentUser || !isInMatch) { clearInterval(_internetInterval); return; }
    const speed = await measureConnection();
    // احفظ في عمود internet في system
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ internet: speed })
    });
    // حدّث أيقونة wifi الخاصة بي
    updateWifiIcon('my-wifi-indicator', speed);
  }, 5000);
}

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

function startOppInternetWatcher() {
  clearInterval(_oppInternetInterval);
  if (!opponent || opponent.id === 'cpu') return;
  let offlineSince = null;
  let disconnectHandled = false;

  _oppInternetInterval = setInterval(async () => {
    if (!isInMatch || !opponent) { clearInterval(_oppInternetInterval); return; }
    const res = await sbFetch(`/rest/v1/system?id=eq.${opponent.id}&select=internet`, { method: 'GET' });
    if (!res || !res[0]) return;
    const speed = res[0].internet;
    updateWifiIcon('opp-wifi-indicator', speed);

    const isOffline = (speed === null || speed === undefined || speed === 0 || speed === '' || speed > 5000);

    if (isOffline) {
      if (!offlineSince) offlineSince = Date.now();
      const elapsed = Date.now() - offlineSince;

      if (elapsed >= 3000 && !disconnectHandled) {
        disconnectHandled = true;
        _oppDisconnected = true;

        playDisconnectSound();

        // +3 نقاط للاعب الحالي
        myMatchPts += 3;
        const myPtsEl = document.getElementById('my-pts-m');
        if (myPtsEl) myPtsEl.textContent = myMatchPts;

        // -1 نقطة من الخصم (لا تقل عن 0)
        oppMatchPts = Math.max(0, oppMatchPts - 1);
        const oppPtsEl = document.getElementById('opp-pts-m');
        if (oppPtsEl) oppPtsEl.textContent = oppMatchPts;

        // رسالة واضحة
        setStatus('📡 انقطع اتصال خصمك! حصلت على +3 نقاط 🎉', 'good');

        // انتهاء المباراة بفوزك
        setTimeout(() => {
          if (isInMatch) endMatch('disconnect-win');
        }, 2500);
      } else if (!disconnectHandled) {
        setStatus('📡 خصمك فقد الاتصال...', 'warn');
      }
    } else {
      offlineSince = null;
      disconnectHandled = false;
      _oppDisconnected = false;
    }
  }, 1000); // كل ثانية للدقة
}

let _oppDisconnected = false;

// عند انقطاع الخصم، لا نتوقف في pollForOpponentAnswer بل نتجاوز السؤال
const _origPollForOppAns = window.pollForOpponentAnswer;
if (typeof pollForOpponentAnswer === 'function') {
  const __poa = pollForOpponentAnswer;
  window.pollForOpponentAnswer = function(...args) {
    // نضيف مؤقتاً يتحقق من انقطاع الخصم كل ثانيتين
    const disconnectCheck = setInterval(() => {
      if (_oppDisconnected && !answered) {
        clearInterval(disconnectCheck);
        // الخصم منقطع → تجاوز السؤال مباشرة
        setTimeout(() => nextQuestion(), 1500);
      }
    }, 2000);
    return __poa.apply(this, args);
  };
}


