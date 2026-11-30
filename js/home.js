// ══ home.js — لوحة اللاعب: البحث عن خصم، الصدارة، الهدايا، المهام اليومية، التواصل ══
// ==================== MATCHMAKING ====================
const SEARCH_MAX = 60;

async function startSearch() {
  if (!currentUser) return;
  document.getElementById('play-btn').disabled = true;
  document.getElementById('searching-anim').classList.add('show');
  document.getElementById('cancel-btn').style.display = '';
  document.getElementById('search-msg').innerHTML = '';

  // ── إعادة ضبط نقاط المباراة (points) إلى 0 عند بدء البحث ──
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ match: 'searching', points: 0 })
  });

  // ── Realtime: استمع لتغيير حقل match في صفي ──
  rtSubscribe('match-listen', `id=eq.${currentUser.id}`, async (record) => {
    const newMatch = record?.match;
    if (!newMatch || newMatch === 'searching' || newMatch === 'off') return;
    // وجدنا خصماً!
    clearInterval(searchTimerInterval);
    clearInterval(searchPollInterval);
    rtUnsubscribe('match-listen');
    const opp = await sbFetch(`/rest/v1/system?id=eq.${newMatch}&select=id,name,country,points,level,avatar_url`, { method: 'GET' });
    if (opp && opp[0]) startMatch(opp[0]);
  });

  // countdown
  let timeLeft = SEARCH_MAX;
  document.getElementById('search-countdown-num').textContent = timeLeft;
  document.getElementById('search-bar-fill').style.width = '100%';

  searchTimerInterval = setInterval(() => {
    timeLeft--;
    document.getElementById('search-countdown-num').textContent = timeLeft;
    document.getElementById('search-bar-fill').style.width = (timeLeft / SEARCH_MAX * 100) + '%';

    if (timeLeft === SEARCH_MAX - 10) {
      const offlineBtn = document.getElementById('offline-mode-btn');
      if (offlineBtn) { offlineBtn.style.display = 'inline-flex'; offlineBtn.style.animation = 'fadeInBtn 0.4s ease'; }
    }

    if (timeLeft <= 0) {
      clearInterval(searchTimerInterval);
      clearInterval(searchPollInterval);
      rtUnsubscribe('match-listen');
      if (currentUser) sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ match: 'off' }) });
      document.getElementById('searching-anim').classList.remove('show');
      document.getElementById('play-btn').disabled = false;
      document.getElementById('cancel-btn').style.display = 'none';
      const offBtn = document.getElementById('offline-mode-btn');
      if (offBtn) offBtn.style.display = 'none';
      document.getElementById('search-countdown-num').textContent = SEARCH_MAX;
      document.getElementById('search-bar-fill').style.width = '100%';
      document.getElementById('search-text').textContent = 'جاري البحث عن خصم...';
      document.getElementById('search-msg').innerHTML = '<div class="msg error"><i class="fa-solid fa-clock" style="margin-left:6px"></i>انتهى وقت البحث، حاول مرة أخرى</div>';
    }
  }, 1000);

  // polling خفيف كل 4 ثوانٍ فقط للتزاوج (اللاعب الأول يُعيِّن الخصم لكليهما)
  const countEl = document.getElementById('search-text');
  searchPollInterval = setInterval(async () => {
    countEl.textContent = 'جاري البحث عن خصم...';
    await matchMake();
  }, 4000);
}

async function matchMake() {
  // أولاً: تحقق من حالتي في قاعدة البيانات مباشرةً
  const meData = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=match`, { method: 'GET' });
  if (!meData || !meData[0]) return;

  const myMatchVal = meData[0].match;

  // إذا تغيّر حقل match إلى معرّف خصم (ليس searching وليس off) → ابدأ المباراة فوراً
  if (myMatchVal && myMatchVal !== 'searching' && myMatchVal !== 'off') {
    clearInterval(searchPollInterval);
    clearInterval(searchTimerInterval);
    const oppId = myMatchVal;
    const opp = await sbFetch(`/rest/v1/system?id=eq.${oppId}&select=id,name,country,points,level,avatar_url`, { method: 'GET' });
    if (opp && opp[0]) startMatch(opp[0]);
    return;
  }

  // ما زلت searching → تحقق من قائمة المنتظرين وحاول التزاوج
  const searchers = await sbFetch(`/rest/v1/system?match=eq.searching&select=id,name,country,points,level,avatar_url&order=id.asc`, { method: 'GET' });
  if (!searchers) return;
  const myIdx = searchers.findIndex(u => u.id === currentUser.id);
  if (myIdx === -1 || myIdx % 2 !== 0) return; // انتظر دورك أو لست في قائمة

  const partner = searchers[myIdx + 1];
  if (!partner) return;

  // أنا الطرف الزوجي → أُعيِّن الخصم لكلينا
  clearInterval(searchPollInterval);
  clearInterval(searchTimerInterval);
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ match: String(partner.id) }) });
  await sbFetch(`/rest/v1/system?id=eq.${partner.id}`, { method: 'PATCH', body: JSON.stringify({ match: String(currentUser.id) }) });
  startMatch(partner);
}


async function cancelSearch() {
  clearInterval(searchPollInterval);
  clearInterval(searchTimerInterval);
  rtUnsubscribe('match-listen');
  if (currentUser) {
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ match: 'off' }) });
  }
  document.getElementById('searching-anim').classList.remove('show');
  document.getElementById('play-btn').disabled = false;
  document.getElementById('cancel-btn').style.display = 'none';
  const offlineBtnC = document.getElementById('offline-mode-btn');
  if (offlineBtnC) offlineBtnC.style.display = 'none';
  document.getElementById('search-countdown-num').textContent = SEARCH_MAX;
  document.getElementById('search-bar-fill').style.width = '100%';
}



// ── الانتقال لصفحة المباراة المنفصلة ──
function startMatch(opp) {
  try { sessionStorage.setItem('genius_match', JSON.stringify({ mode: 'online', opp, ts: Date.now() })); } catch(e) {}
  location.href = '/match';
}
function startOfflineMatch() {
  clearInterval(searchPollInterval);
  clearInterval(searchTimerInterval);
  rtUnsubscribe('match-listen');
  if (currentUser) sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ match: 'off' }) });
  try { sessionStorage.setItem('genius_match', JSON.stringify({ mode: 'offline', ts: Date.now() })); } catch(e) {}
  location.href = '/match';
}
// ==================== SIDEBAR LEADERBOARD ====================
function startLeaderboardRealtime() {
  rtSubscribe('lb-changes', 'level=gte.0', () => {
    loadMiniLeaderboard();
  });
}

async function loadMiniLeaderboard() {
  const data = await sbFetch('/rest/v1/system?select=id,name,country,level,avatar_url,coin&order=level.desc&limit=5', { method: 'GET' });
  const el = document.getElementById('side-lb-list');
  if (!el) return;
  if (!data || data.length === 0) {
    el.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:24px;font-size:13px">لا يوجد لاعبون بعد</div>';
    return;
  }
  const rankClass = ['r1','r2','r3'];
  const rankIcon = [
    '<i class="fa-solid fa-medal" style="color:#c9a227;font-size:16px"></i>',
    '<i class="fa-solid fa-medal" style="color:#909090;font-size:16px"></i>',
    '<i class="fa-solid fa-medal" style="color:#b07d4a;font-size:16px"></i>'
  ];
  el.innerHTML = data.map((u, i) => {
    const initial = u.name ? u.name[0].toUpperCase() : '?';
    const isMe = currentUser && u.id === currentUser.id;
    const avatarHtml = u.avatar_url
      ? `<img src="${u.avatar_url}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;display:block;" onerror="this.parentElement.textContent='${initial}'">`
      : initial;
    const rankHtml = i < 3 ? rankIcon[i] : `<span class="side-lb-rank ${rankClass[i]||''}">${i+1}</span>`;
    const coinHtml = u.coin ? `<span style="font-size:10px;color:var(--gold);display:block;margin-top:2px"><img src="coin.png" style="width:11px;height:11px;object-fit:contain;vertical-align:middle" onerror="this.outerHTML='🪙'"> ${u.coin}</span>` : '';
    return `
      <div class="side-lb-row${isMe ? ' me-row' : ''}">
        <div class="side-lb-rank ${rankClass[i]||''}">${rankHtml}</div>
        <div class="side-lb-avatar">${avatarHtml}</div>
        <div class="side-lb-info">
          <div class="side-lb-name">${u.name || 'لاعب'}${isMe ? ' <span style="font-size:10px;color:var(--blue)">(أنت)</span>' : ''}</div>
          <div class="side-lb-country">${u.country || ''}</div>
        </div>
        <div style="text-align:left">
          <div class="side-lb-pts">${u.level || 0}</div>
          ${coinHtml}
        </div>
      </div>
    `;
  }).join('');
}


let liveStatsInterval = null;

async function fetchLiveStats() {
  try {
    const nowIso = new Date().toISOString();
    // المتصلون: time-in-web >= منذ 12 ثانية
    const since = new Date(Date.now() - 12000).toISOString();
    const [onlineRes, matchRes] = await Promise.all([
      sbFetch(`/rest/v1/system?time-in-web=gte.${encodeURIComponent(since)}&select=id`, { method: 'GET' }),
      sbFetch('/rest/v1/system?match=not.is.null&select=id,match', { method: 'GET' })
    ]);

    const onlineCount = Array.isArray(onlineRes) ? onlineRes.length : 0;

    // Active matches: rows where match column has an opponent player id
    let activeMatchIds = new Set();
    if (Array.isArray(matchRes)) {
      matchRes.forEach(row => {
        if (row.match && String(row.match).trim() !== '') {
          activeMatchIds.add(row.match);
        }
      });
    }
    const activeMatches = Math.floor(activeMatchIds.size);

    updateLiveStatsPills(onlineCount, activeMatches);
  } catch(e) {
    // silently fail
  }
}

function updateLiveStatsPills(searching, matches) {
  const sPill = document.getElementById('searching-pill');
  const mPill = document.getElementById('matches-pill');
  const sDot = document.getElementById('searching-dot');
  const mDot = document.getElementById('matches-dot');
  const sCount = document.getElementById('searching-count');
  const mCount = document.getElementById('matches-count');

  if (!sPill || !mPill) return;

  if (sCount) sCount.textContent = searching;
  if (mCount) mCount.textContent = matches;

  // Color: green if >0, red if 0
  [sPill, sDot].forEach(el => {
    if (!el) return;
    if (searching > 0) {
      sPill.classList.remove('red-state'); sPill.classList.add('green');
      sDot.classList.remove('red-dot'); sDot.classList.add('green-dot');
    } else {
      sPill.classList.remove('green'); sPill.classList.add('red-state');
      sDot.classList.remove('green-dot'); sDot.classList.add('red-dot');
    }
  });

  if (matches > 0) {
    mPill.classList.remove('red-state'); mPill.classList.add('green');
    mDot.classList.remove('red-dot'); mDot.classList.add('green-dot');
  } else {
    mPill.classList.remove('green'); mPill.classList.add('red-state');
    mDot.classList.remove('green-dot'); mDot.classList.add('red-dot');
  }
}

function startLiveStats() {
  fetchLiveStats();
  if (!liveStatsInterval) {
    liveStatsInterval = setInterval(fetchLiveStats, 4000);
  }
}

function stopLiveStats() {
  if (liveStatsInterval) {
    clearInterval(liveStatsInterval);
    liveStatsInterval = null;
  }
}

function shareWebsite() {
  const shareData = {
    title: 'دوري العباقرة',
    text: 'تحدّى أسئلة المعرفة مع لاعبين حقيقيين من حول العالم! العب الآن 🧠',
    url: window.location.href
  };
  if (navigator.share) {
    navigator.share(shareData).catch(() => {});
  } else {
    navigator.clipboard.writeText(window.location.href).then(() => {
      const btn = document.querySelector('.btn-share');
      if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check"></i> تم نسخ الرابط!';
        setTimeout(() => { btn.innerHTML = orig; }, 2000);
      }
    }).catch(() => {
      prompt('انسخ الرابط:', window.location.href);
    });
  }
}


// ==================== GIFTS ====================
async function openAdModal() {
  if (!currentUser) { alert('يجب تسجيل الدخول أولاً'); return; }
  // أضف نقطة صدارة فوراً
  const newLevel = (currentUser.level || 0) + 1;
  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ level: newLevel })
  });
  if (res && !res.__error) {
    currentUser.level = newLevel;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
    // حدّث العرض
    const el = document.getElementById('dash-points');
    if (el) el.textContent = newLevel;
    const el2 = document.getElementById('stat-pts');
    if (el2) el2.textContent = newLevel;
    // افتح رابط الإعلان
    window.open('https://compassionpersonify.com/itiwsytjz?key=8d8cc90db7cbab3815688ec5a02959ab', '_blank');
    document.getElementById('modal-ad').classList.add('show');
  }
}

function openWhatsappModal() {
  if (!currentUser) { alert('يجب تسجيل الدخول أولاً'); return; }
  document.getElementById('modal-whatsapp').classList.add('show');
}

function openLegendModal() {
  if (!currentUser) { alert('يجب تسجيل الدخول أولاً'); return; }
  document.getElementById('modal-legend').classList.add('show');
  document.getElementById('legend-msg').innerHTML = '';
  document.getElementById('legend-channel-url').value = '';
}

async function shareWhatsapp() {
  const url = encodeURIComponent(window.location.href);
  const text = encodeURIComponent('العب معي في دوري العباقرة! اختبر معرفتك في مسابقات مباشرة مع لاعبين من حول العالم');
  window.open(`https://wa.me/?text=${text}%20${url}`, '_blank');
  document.getElementById('modal-whatsapp').classList.remove('show');
  // أضف 5 نقاط بعد الضغط
  if (!currentUser) return;
  const newLevel = (currentUser.level || 0) + 5;
  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ level: newLevel })
  });
  if (res && !res.__error) {
    currentUser.level = newLevel;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
    const el = document.getElementById('dash-points');
    if (el) el.textContent = newLevel;
    const el2 = document.getElementById('stat-pts');
    if (el2) el2.textContent = newLevel;
  }
}

async function submitLegend() {
  const channelUrl = document.getElementById('legend-channel-url').value.trim();
  const msgEl = document.getElementById('legend-msg');
  if (!channelUrl) {
    msgEl.innerHTML = '<span style="color:var(--red)"><i class="fa-solid fa-circle-exclamation" style="margin-left:4px"></i>يرجى إدخال رابط القناة</span>';
    return;
  }
  if (!channelUrl.startsWith('http')) {
    msgEl.innerHTML = '<span style="color:var(--red)"><i class="fa-solid fa-circle-exclamation" style="margin-left:4px"></i>يرجى إدخال رابط صحيح يبدأ بـ https://</span>';
    return;
  }
  if (!currentUser) {
    msgEl.innerHTML = '<span style="color:var(--red)"><i class="fa-solid fa-circle-exclamation" style="margin-left:4px"></i>يجب تسجيل الدخول أولاً</span>';
    return;
  }
  msgEl.innerHTML = '<span style="color:var(--blue)"><i class="fa-solid fa-spinner fa-spin" style="margin-left:4px"></i>جاري الإرسال...</span>';
  // نحدّث عمود web-sharing في صف المستخدم في جدول system
  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
    body: JSON.stringify({ 'web-sharing': channelUrl })
  });
  if (res !== null && !res?.__error) {
    msgEl.innerHTML = '<span style="color:var(--green)"><i class="fa-solid fa-circle-check" style="margin-left:4px"></i>تم الإرسال! سيراجع فريقنا مشاركة الموقع في قناتك، ثم ستحصل على هديتك قريباً.</span>';
    setTimeout(() => { document.getElementById('modal-legend').classList.remove('show'); }, 3500);
  } else {
    msgEl.innerHTML = '<span style="color:var(--red)"><i class="fa-solid fa-circle-exclamation" style="margin-left:4px"></i>حدث خطأ، يرجى المحاولة مرة أخرى</span>';
    console.error('web-sharing error:', res);
  }
}

// Close modals on overlay click
['modal-ad','modal-whatsapp','modal-legend'].forEach(id => {
  document.getElementById(id).addEventListener('click', function(e) {
    if (e.target === this) this.classList.remove('show');
  });
});


// ==================== CONTACT FAB ====================
let contactFabOpen = false;
let selectedStars = 0;

function toggleContactFab() {
  contactFabOpen = !contactFabOpen;
  const popup = document.getElementById('contact-popup');
  const btn = document.getElementById('contact-fab-btn');
  popup.classList.toggle('open', contactFabOpen);
  btn.classList.toggle('open', contactFabOpen);
}

// Close when clicking outside
document.addEventListener('click', function(e) {
  if (!document.getElementById('contact-fab').contains(e.target)) {
    contactFabOpen = false;
    document.getElementById('contact-popup').classList.remove('open');
    document.getElementById('contact-fab-btn').classList.remove('open');
  }
});

function switchContactTab(tab) {
  ['message','review','buy'].forEach(t => {
    document.getElementById('ctab-' + t).classList.toggle('active', t === tab);
    document.getElementById('cpanel-' + t).classList.toggle('active', t === tab);
  });
}

function setStars(n) {
  selectedStars = n;
  document.querySelectorAll('#star-rating span').forEach((s, i) => {
    s.style.color = i < n ? 'var(--gold)' : 'var(--line)';
  });
}

async function sendContactMessage() {
  const text = document.getElementById('contact-msg-text').value.trim();
  const resultEl = document.getElementById('contact-msg-result');
  if (!text) { resultEl.innerHTML = '<div class="msg error">يرجى كتابة رسالتك أولاً</div>'; return; }
  resultEl.innerHTML = '<div class="msg info"><i class="fa-solid fa-spinner fa-spin" style="margin-left:6px"></i> جاري الإرسال...</div>';
  const sender = currentUser ? currentUser.name : 'زائر';
  const senderId = currentUser ? String(currentUser.id) : 'guest';
  const payload = { type: 'message', sender, sender_id: senderId, content: text, created_at: new Date().toISOString() };
  try {
    const res = await fetch(SB_URL + '/rest/v1/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      resultEl.innerHTML = '<div class="contact-success"><i class="fa-solid fa-check-circle" style="font-size:20px;margin-bottom:6px;display:block"></i>تم إرسال رسالتك بنجاح! شكراً لتواصلك معنا.</div>';
      document.getElementById('contact-msg-text').value = '';
    } else {
      const errBody = await res.json().catch(() => ({}));
      console.error('contact error:', res.status, errBody);
      resultEl.innerHTML = `<div class="msg error"><i class="fa-solid fa-triangle-exclamation" style="margin-left:6px"></i>حدث خطأ (${res.status}): ${errBody.message || errBody.hint || 'تحقق من إعدادات جدول contact في Supabase'}</div>`;
    }
  } catch(e) {
    resultEl.innerHTML = '<div class="msg error"><i class="fa-solid fa-wifi" style="margin-left:6px"></i>تعذّر الاتصال بالخادم، تحقق من الاتصال بالإنترنت</div>';
  }
}

async function sendContactReview() {
  const text = document.getElementById('contact-review-text').value.trim();
  const resultEl = document.getElementById('contact-review-result');
  if (!selectedStars) { resultEl.innerHTML = '<div class="msg error">يرجى اختيار تقييم بالنجوم أولاً</div>'; return; }
  resultEl.innerHTML = '<div class="msg info"><i class="fa-solid fa-spinner fa-spin" style="margin-left:6px"></i> جاري الإرسال...</div>';
  const sender = currentUser ? currentUser.name : 'زائر';
  const senderId = currentUser ? String(currentUser.id) : 'guest';
  const payload = { type: 'review', sender, sender_id: senderId, stars: selectedStars, content: text || '', created_at: new Date().toISOString() };
  try {
    const res = await fetch(SB_URL + '/rest/v1/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      resultEl.innerHTML = '<div class="contact-success"><i class="fa-solid fa-star" style="color:var(--gold);font-size:20px;margin-bottom:6px;display:block"></i>تم إرسال تقييمك! شكراً لك.</div>';
      document.getElementById('contact-review-text').value = '';
      setStars(0);
    } else {
      const errBody = await res.json().catch(() => ({}));
      console.error('review error:', res.status, errBody);
      resultEl.innerHTML = `<div class="msg error"><i class="fa-solid fa-triangle-exclamation" style="margin-left:6px"></i>حدث خطأ (${res.status}): ${errBody.message || errBody.hint || 'تحقق من إعدادات جدول contact في Supabase'}</div>`;
    }
  } catch(e) {
    resultEl.innerHTML = '<div class="msg error"><i class="fa-solid fa-wifi" style="margin-left:6px"></i>تعذّر الاتصال بالخادم، تحقق من الاتصال بالإنترنت</div>';
  }
}

async function sendBuyOffer() {
  const price = document.getElementById('buy-price').value.trim();
  const currency = document.getElementById('buy-currency').value;
  const note = document.getElementById('buy-note').value.trim();
  const resultEl = document.getElementById('contact-buy-result');
  if (!price || isNaN(price) || Number(price) <= 0) { resultEl.innerHTML = '<div class="msg error">يرجى إدخال سعر صحيح</div>'; return; }
  resultEl.innerHTML = '<div class="msg info"><i class="fa-solid fa-spinner fa-spin" style="margin-left:6px"></i> جاري إرسال عرضك...</div>';
  const sender = currentUser ? currentUser.name : 'زائر';
  const senderId = currentUser ? String(currentUser.id) : 'guest';
  const payload = { type: 'buy-offer', sender, sender_id: senderId, content: `${price} ${currency}${note ? ' — ' + note : ''}`, created_at: new Date().toISOString() };
  try {
    const res = await fetch(SB_URL + '/rest/v1/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      resultEl.innerHTML = '<div class="contact-success"><i class="fa-solid fa-handshake" style="color:var(--green);font-size:20px;margin-bottom:6px;display:block"></i>تم إرسال عرضك! سيراجع فريقنا عرضك وسيردّ عليك قريباً.</div>';
      document.getElementById('buy-price').value = '';
      document.getElementById('buy-note').value = '';
    } else {
      const errBody = await res.json().catch(() => ({}));
      console.error('buy-offer error:', res.status, errBody);
      resultEl.innerHTML = `<div class="msg error"><i class="fa-solid fa-triangle-exclamation" style="margin-left:6px"></i>حدث خطأ (${res.status}): ${errBody.message || errBody.hint || 'تحقق من إعدادات جدول contact في Supabase'}</div>`;
    }
  } catch(e) {
    resultEl.innerHTML = '<div class="msg error"><i class="fa-solid fa-wifi" style="margin-left:6px"></i>تعذّر الاتصال بالخادم، تحقق من الاتصال بالإنترنت</div>';
  }
}

const saved = localStorage.getItem('genius_user');

// Handle OAuth callback (Google or GitHub) — both use same hash params from Supabase
if (window.location.hash && window.location.hash.includes('access_token')) {
  const _hashParams = new URLSearchParams(window.location.hash.substring(1));
  const _accessToken = _hashParams.get('access_token');

  // Try GitHub first (checks provider in user metadata), then fallback to Google
  handleGithubCallback(_accessToken).then(ok => {
    if (ok) return;
    return handleGoogleCallback(_accessToken).then(ok2 => {
      if (!ok2 && saved) {
        try { currentUser = JSON.parse(saved); showDashboard(); }
        catch(e) { localStorage.removeItem('genius_user'); }
      }
    });
  });
} else if (saved) {
  try {
    currentUser = JSON.parse(saved);
    sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=*`, { method: 'GET' }).then(res => {
      if (res && res[0]) { currentUser = res[0]; localStorage.setItem('genius_user', JSON.stringify(currentUser)); }
      showDashboard();
    });
  } catch(e) { localStorage.removeItem('genius_user'); }
}

// ==================== DAILY TASKS ====================
function getDailyTasksKey() {
  const today = new Date().toISOString().split('T')[0];
  return 'genius_daily_' + (currentUser ? currentUser.id : 'guest') + '_' + today;
}

function getDailyTasks() {
  try { return JSON.parse(localStorage.getItem(getDailyTasksKey()) || '{}'); } catch(e) { return {}; }
}

function saveDailyTasks(tasks) {
  localStorage.setItem(getDailyTasksKey(), JSON.stringify(tasks));
}

function markTaskDone(taskKey) {
  const tasks = getDailyTasks();
  tasks[taskKey] = true;
  saveDailyTasks(tasks);
  renderDailyTasks();
  checkAllTasksDone();
}

function isAllTasksDone() {
  const tasks = getDailyTasks();
  return tasks.task1 && tasks.task2 && tasks.task3;
}

function isDailyRewardClaimed() {
  const tasks = getDailyTasks();
  return !!tasks.rewardClaimed;
}

function checkAllTasksDone() {
  const allDone = isAllTasksDone();
  const giftBtn = document.getElementById('daily-gift-btn');
  if (!giftBtn) return;
  if (allDone && !isDailyRewardClaimed()) {
    giftBtn.classList.add('active');
    giftBtn.title = 'اضغط لاستلام جائزتك!';
  } else if (isDailyRewardClaimed()) {
    giftBtn.classList.add('active');
    giftBtn.classList.add('claimed');
    giftBtn.title = 'تم استلام الجائزة اليوم ✓';
  } else {
    giftBtn.classList.remove('active');
    giftBtn.title = 'أكمل جميع المهام أولاً';
  }
}

function renderDailyTasks() {
  const container = document.getElementById('daily-tasks-container');
  if (!container) return;
  const tasks = getDailyTasks();

  container.innerHTML = `
    <div class="daily-task ${tasks.task1 ? 'done' : ''}" onclick="handleTask1()">
      <div class="task-icon"><i class="fa-solid fa-circle-question"></i></div>
      <div class="task-body">
        <div class="task-title">حل سؤال اليوم</div>
        <div class="task-sub">سؤال عشوائي من بنك الأسئلة</div>
      </div>
      <div class="task-status">${tasks.task1 ? '<i class="fa-solid fa-check-circle" style="color:var(--green)"></i>' : '<i class="fa-regular fa-circle"></i>'}</div>
    </div>
    <div class="daily-task ${tasks.task2 ? 'done' : ''}" onclick="handleTask2()">
      <div class="task-icon"><i class="fa-brands fa-playstation"></i></div>
      <div class="task-body">
        <div class="task-title">العب مباراة واحدة</div>
        <div class="task-sub">تحدّ لاعباً حقيقياً</div>
      </div>
      <div class="task-status">${tasks.task2 ? '<i class="fa-solid fa-check-circle" style="color:var(--green)"></i>' : '<i class="fa-regular fa-circle"></i>'}</div>
    </div>
    <div class="daily-task ${tasks.task3 ? 'done' : ''}" onclick="handleTask3()">
      <div class="task-icon"><i class="fa-solid fa-tv"></i></div>
      <div class="task-body">
        <div class="task-title">شاهد إعلاناً</div>
        <div class="task-sub">ادعم الموقع وأكسب المكافأة</div>
      </div>
      <div class="task-status">${tasks.task3 ? '<i class="fa-solid fa-check-circle" style="color:var(--green)"></i>' : '<i class="fa-regular fa-circle"></i>'}</div>
    </div>
  `;
  checkAllTasksDone();
}

// ── معالجة المهام ──
let dailyQuestionModal = null;

function handleTask1() {
  const tasks = getDailyTasks();
  if (tasks.task1) return;
  if (!currentUser) { alert('يجب تسجيل الدخول أولاً'); return; }
  // فتح مودال سؤال عشوائي
  openDailyQuestionModal();
}

function handleTask2() {
  const tasks = getDailyTasks();
  if (tasks.task2) return;
  if (!currentUser) { alert('يجب تسجيل الدخول أولاً'); return; }
  // ابدأ البحث عن مباراة
  startSearch();
  markTaskDone('task2');
}

function handleTask3() {
  const tasks = getDailyTasks();
  if (tasks.task3) return;
  if (!currentUser) { alert('يجب تسجيل الدخول أولاً'); return; }
  // مودال الإعلان
  openDailyAdModal();
}

function openDailyAdModal() {
  // إنشاء مودال مؤقت
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay show';
  overlay.id = 'daily-ad-modal';
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-close" onclick="document.getElementById('daily-ad-modal').remove()"><i class="fa-solid fa-xmark"></i></div>
      <div class="modal-icon"><i class="fa-solid fa-tv"></i></div>
      <div class="modal-title" id="daily-ad-title">جاري تحميل الإعلان...</div>
      <div class="modal-body" id="daily-ad-body"></div>
      <button class="btn-watch-ad" id="daily-ad-btn" style="display:none" onclick="completeDailyAd()">
        <i class="fa-solid fa-check"></i> تم مشاهدة الإعلان
      </button>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', function(e) { if (e.target === this) this.remove(); });

  // محاكاة الإعلان
  setTimeout(() => {
    const titleEl = document.getElementById('daily-ad-title');
    const bodyEl = document.getElementById('daily-ad-body');
    const btnEl = document.getElementById('daily-ad-btn');
    if (titleEl) titleEl.textContent = 'لا توجد إعلانات متاحة الآن';
    if (bodyEl) bodyEl.textContent = 'سيتم وضع الإعلان لاحقاً — شكراً لدعمك!';
    if (btnEl) btnEl.style.display = '';
  }, 1500);
}

function completeDailyAd() {
  document.getElementById('daily-ad-modal')?.remove();
  markTaskDone('task3');
  showToast('تم مشاهدة الإعلان ✓', 'success');
}

let _dailyQAttempts = 0;
let _dailyQCurrent = null;

function openDailyQuestionModal() {
  const qs = (typeof QUESTIONS !== 'undefined' && QUESTIONS && QUESTIONS.length) ? QUESTIONS
           : (typeof window.QUESTIONS !== 'undefined' && window.QUESTIONS && window.QUESTIONS.length) ? window.QUESTIONS
           : null;
  if (!qs) {
    showToast('جاري تحميل الأسئلة...', 'info');
    setTimeout(() => {
      const qs2 = (typeof QUESTIONS !== 'undefined' && QUESTIONS && QUESTIONS.length) ? QUESTIONS
                : (typeof window.QUESTIONS !== 'undefined' && window.QUESTIONS && window.QUESTIONS.length) ? window.QUESTIONS
                : null;
      if (qs2) {
        _dailyQAttempts = 0;
        _dailyQCurrent = qs2[Math.floor(Math.random() * qs2.length)];
        _renderDailyQModal();
      } else {
        showToast('تعذّر تحميل الأسئلة، أعد تحميل الصفحة', 'error');
      }
    }, 1500);
    return;
  }
  _dailyQAttempts = 0;
  _dailyQCurrent = qs[Math.floor(Math.random() * qs.length)];
  _renderDailyQModal();
}

function _renderDailyQModal() {
  document.getElementById('daily-q-modal')?.remove();
  const q = _dailyQCurrent;
  const labels = ['أ', 'ب', 'ج', 'د'];
  const attemptsLeft = 3 - _dailyQAttempts;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay show';
  overlay.id = 'daily-q-modal';
  overlay.innerHTML = `
    <div class="modal-box" style="max-width:480px;width:92vw">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        <div style="display:flex;align-items:center;gap:10px">
          <div style="font-size:26px;color:var(--blue)"><i class="fa-solid fa-circle-question"></i></div>
          <div style="font-size:16px;font-weight:800;color:var(--ink)">سؤال اليوم</div>
        </div>
        <div style="font-size:12px;color:var(--ink3);font-weight:600;background:var(--bg2);border:1px solid var(--line);padding:3px 10px;border-radius:20px">
          ${attemptsLeft === 3 ? '3 محاولات' : attemptsLeft === 2 ? 'محاولتان' : 'محاولة أخيرة'}
        </div>
      </div>
      <div style="display:flex;gap:5px;margin-bottom:14px">
        ${[0,1,2].map(i => `<div style="height:4px;flex:1;border-radius:4px;background:${i < _dailyQAttempts ? 'var(--red)' : 'var(--line)'}"></div>`).join('')}
      </div>
      <div style="font-size:16px;font-weight:600;color:var(--ink);margin-bottom:18px;line-height:1.7">${q.q}</div>
      <div id="daily-q-options" style="display:grid;gap:9px">
        ${q.opts.map((opt, i) => `
          <button class="option-btn" onclick="answerDailyQ(${i})" style="text-align:right;padding:12px 16px">
            <span class="option-label">${labels[i]}</span>${opt}
          </button>
        `).join('')}
      </div>
      <div id="daily-q-result" style="margin-top:14px;text-align:center;font-size:15px;font-weight:700;min-height:28px"></div>
    </div>
  `;
  document.body.appendChild(overlay);
}

function answerDailyQ(idx) {
  const q = _dailyQCurrent;
  if (!q) return;
  const allBtns = document.querySelectorAll('#daily-q-options .option-btn');
  allBtns.forEach(b => b.disabled = true);
  const resultEl = document.getElementById('daily-q-result');
  const correctIdx = q.a;

  if (idx === correctIdx) {
    allBtns[idx]?.classList.add('correct');
    if (resultEl) resultEl.innerHTML = '<span style="color:var(--green)">✅ إجابة صحيحة! أحسنت!</span>';
    setTimeout(() => {
      document.getElementById('daily-q-modal')?.remove();
      markTaskDone('task1');
      showToast('أحسنت! تم إنجاز سؤال اليوم ✓', 'success');
    }, 1600);
  } else {
    _dailyQAttempts++;
    allBtns[idx]?.classList.add('wrong');
    if (_dailyQAttempts >= 3) {
      // آخر محاولة - أظهر الإجابة الصحيحة
      allBtns[correctIdx]?.classList.add('correct');
      if (resultEl) resultEl.innerHTML = '<span style="color:var(--red)">❌ نفدت المحاولات! جرب غداً</span>';
      setTimeout(() => {
        document.getElementById('daily-q-modal')?.remove();
      }, 2500);
    } else {
      const remaining = 3 - _dailyQAttempts;
      const msg = remaining === 2 ? 'محاولتان متبقيتان' : 'محاولة أخيرة!';
      if (resultEl) resultEl.innerHTML = `<span style="color:var(--gold)">❌ خطأ! ${msg}</span>`;
      setTimeout(() => _renderDailyQModal(), 1600);
    }
  }
}

// ── نافذة جائزة المهام اليومية ──
let giftSpinInterval = null;
let giftCurrentNum = 1;

function openDailyGiftModal() {
  if (!isAllTasksDone()) {
    showToast('أكمل جميع المهام أولاً!', 'error');
    return;
  }
  if (isDailyRewardClaimed()) {
    showToast('لقد استلمت جائزتك اليوم بالفعل!', 'warn');
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay show';
  overlay.id = 'gift-spin-modal';
  overlay.innerHTML = `
    <div class="modal-box" style="text-align:center;max-width:360px">
      <div class="modal-close" onclick="closeGiftModal()"><i class="fa-solid fa-xmark"></i></div>
      <div style="font-size:36px;margin-bottom:10px">🎁</div>
      <div style="font-size:18px;font-weight:800;color:var(--ink);margin-bottom:6px">جائزتك اليومية</div>
      <div style="font-size:13px;color:var(--ink3);margin-bottom:20px">اضغط "إيقاف" للحصول على عدد coins!</div>
      <div id="gift-spin-card" style="
        background:linear-gradient(135deg,#6c4cff,#005bbf);
        color:#fff;border-radius:20px;
        padding:28px 0;margin-bottom:20px;
        box-shadow:0 8px 32px rgba(108,76,255,0.4);
        position:relative;overflow:hidden;
      ">
        <div style="position:absolute;inset:0;background:linear-gradient(135deg,rgba(255,255,255,0.15),transparent);pointer-events:none"></div>
        <div style="font-size:12px;font-weight:600;opacity:0.8;margin-bottom:4px;letter-spacing:1px"><img src="coin.png" style="width:18px;height:18px;object-fit:contain;vertical-align:middle" onerror="this.outerHTML='🪙'"> coin</div>
        <div id="gift-spin-num" style="font-size:72px;font-weight:900;letter-spacing:-2px;line-height:1">1</div>
      </div>
      <button id="gift-stop-btn" onclick="stopGiftSpin()" style="
        background:var(--blue);color:#fff;border:none;border-radius:50px;
        padding:14px 48px;font-family:'Cairo',sans-serif;
        font-size:17px;font-weight:700;cursor:pointer;
        box-shadow:0 4px 18px rgba(108,76,255,0.4);
        transition:all 0.15s;width:100%;
      ">⏸ إيقاف</button>
    </div>
  `;
  document.body.appendChild(overlay);

  // بدء الدوران بسرعة عالية جداً
  giftCurrentNum = 1;
  giftSpinInterval = setInterval(() => {
    giftCurrentNum = (giftCurrentNum % 50) + 1;
    const el = document.getElementById('gift-spin-num');
    if (el) el.textContent = giftCurrentNum;
  }, 30); // سرعة عالية جداً
}

async function stopGiftSpin() {
  if (giftSpinInterval) {
    clearInterval(giftSpinInterval);
    giftSpinInterval = null;
  }
  const won = giftCurrentNum;
  const numEl = document.getElementById('gift-spin-num');
  if (numEl) numEl.textContent = won;

  const btn = document.getElementById('gift-stop-btn');
  if (btn) {
    btn.textContent = `🎉 حصلت على ${won} coin!`;
    btn.disabled = true;
    btn.style.background = 'var(--green)';
  }

  // إضافة العملات
  await addCoins(won);

  // حفظ أن الجائزة اليومية استُلمت
  const tasks = getDailyTasks();
  tasks.rewardClaimed = true;
  saveDailyTasks(tasks);
  checkAllTasksDone();

  setTimeout(() => closeGiftModal(), 2500);
}

function closeGiftModal() {
  if (giftSpinInterval) { clearInterval(giftSpinInterval); giftSpinInterval = null; }
  document.getElementById('gift-spin-modal')?.remove();
}

// ── Toast notification ──
