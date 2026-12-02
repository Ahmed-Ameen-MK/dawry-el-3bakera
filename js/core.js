// ══ core.js — إعدادات Supabase + Realtime + أدوات مشتركة (تُحمَّل في كل الصفحات) ══
const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';

const Q_HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SB_KEY,
  'Authorization': 'Bearer ' + SB_KEY,
  'Prefer': 'return=representation'
};

// ==================== SUPABASE REALTIME (native WebSocket — no library) ====================
// يتصل مباشرة بـ Supabase Realtime WebSocket بدون أي مكتبة خارجية
const RT_URL = SB_URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0';

let _rtSocket = null;       // WebSocket الرئيسي المشترك
let _rtChannels = {};       // { channelKey: { topic, filter, callback, ref } }
let _rtRef = 1;             // رقم متسلسل للرسائل
let _rtPingInterval = null; // heartbeat

let _rtEverOpened = false;
function rtConnect(onReady) {
  if (_rtSocket && _rtSocket.readyState === WebSocket.OPEN) {
    if (onReady) onReady();
    return;
  }
  // الاتصال قيد الفتح → لا نفتح socket ثانياً؛ كل القنوات المسجّلة تنضم تلقائياً في onopen
  if (_rtSocket && _rtSocket.readyState === WebSocket.CONNECTING) return;

  _rtSocket = new WebSocket(RT_URL);

  _rtSocket.onopen = () => {
    clearInterval(_rtPingInterval);
    // heartbeat كل 25 ثانية
    _rtPingInterval = setInterval(() => {
      if (_rtSocket.readyState === WebSocket.OPEN)
        _rtSocket.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(_rtRef++) }));
    }, 25000);
    // انضم لكل القنوات المسجّلة (أول مرة أو بعد إعادة الاتصال)
    Object.values(_rtChannels).forEach(ch => _rtJoin(ch));
    // بعد إعادة الاتصال قد تضيع أحداث → اطلب مزامنة من الصفحة
    if (_rtEverOpened && typeof window.onRtResync === 'function') {
      try { window.onRtResync(); } catch (e) {}
    }
    _rtEverOpened = true;
  };

  _rtSocket.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      // Supabase Realtime: postgres_changes جاية في payload.data.record
      const data = msg.payload && msg.payload.data;
      if (!data || data.type !== 'UPDATE') return;
      const record = data.record;
      if (!record) return;
      Object.values(_rtChannels).forEach(ch => {
        if (ch.topic === msg.topic) ch.callback(record);
      });
    } catch(err) {}
  };

  _rtSocket.onclose = () => {
    clearInterval(_rtPingInterval);
    // إعادة الاتصال بعد ثانيتين
    setTimeout(() => rtConnect(), 2000);
  };
  _rtSocket.onerror = () => _rtSocket.close();
}

function _rtJoin(ch) {
  if (!_rtSocket || _rtSocket.readyState !== WebSocket.OPEN) return;
  const payload = {
    config: {
      broadcast: { self: false },
      presence: { key: '' },
      postgres_changes: [{ event: 'UPDATE', schema: 'public', table: 'system', filter: ch.filter }]
    }
  };
  _rtSocket.send(JSON.stringify({ topic: ch.topic, event: 'phx_join', payload, ref: String(_rtRef++) }));
}

// اشترك في تغييرات صف معيّن
// filter مثال: "id=eq.12345"
// callback(record) تستقبل الصف الجديد
// كل المستمعين على صف المستخدم نفسه يُدمجون في channel واحد
// callbacks مخزّنة هنا بدلاً من channels منفصلة
let _myRowCallbacks = {}; // { key: callback }
let _myRowJoined = false;

function rtSubscribe(key, filter, callback) {
  // إذا كان filter لصف المستخدم نفسه → استخدم channel مشترك
  if (currentUser && filter === 'id=eq.' + currentUser.id) {
    _myRowCallbacks[key] = callback;
    if (!_myRowJoined) {
      _myRowJoined = true; // القناة المشتركة تُنشأ مرة واحدة فقط
      const topic = 'realtime:public:system:id=eq.' + currentUser.id;
      const ch = {
        key: '__myrow__',
        topic,
        filter,
        callback: (record) => Object.values(_myRowCallbacks).forEach(cb => cb(record))
      };
      _rtChannels['__myrow__'] = ch;
      rtConnect(() => _rtJoin(ch));
    }
    return;
  }
  // غير ذلك → channel مستقل
  const topic = 'realtime:public:system:' + filter;
  const ch = { key, topic, filter, callback };
  _rtChannels[key] = ch;
  rtConnect(() => _rtJoin(ch));
}

function rtUnsubscribe(key) {
  if (_myRowCallbacks[key]) {
    delete _myRowCallbacks[key];
    // لا نغلق الـ channel المشترك إلا إذا فرغ تماماً
    if (Object.keys(_myRowCallbacks).length === 0) {
      const ch = _rtChannels['__myrow__'];
      if (ch && _rtSocket && _rtSocket.readyState === WebSocket.OPEN) {
        _rtSocket.send(JSON.stringify({ topic: ch.topic, event: 'phx_leave', payload: {}, ref: String(_rtRef++) }));
      }
      delete _rtChannels['__myrow__'];
      _myRowJoined = false;
    }
    return;
  }
  const ch = _rtChannels[key];
  if (ch && _rtSocket && _rtSocket.readyState === WebSocket.OPEN) {
    _rtSocket.send(JSON.stringify({ topic: ch.topic, event: 'phx_leave', payload: {}, ref: String(_rtRef++) }));
  }
  delete _rtChannels[key];
}

// QUESTIONS loaded from questions.js (included before this script)


// ==================== STATE (مشترك) ====================
let currentUser = null;
let isInMatch = false;
let searchPollInterval = null;
let searchTimerInterval = null;
let opponent = null;
let isOfflineMatch = false;
// ==================== UTILS ====================
async function sbFetch(path, opts={}, retries=2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(SB_URL + path, {
        ...opts,
        headers: { ...Q_HEADERS, ...(opts.headers||{}) },
        signal: controller.signal
      });
      clearTimeout(timer);
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        if (!res.ok) { console.error('Supabase Error:', res.status, json); return { __error: true, status: res.status, ...json }; }
        return json;
      } catch(e) { console.error('Parse error:', text); return null; }
    } catch(e) {
      console.error('Fetch error attempt ' + (attempt+1) + ':', e);
      if (attempt < retries) await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  return null;
}

// خريطة رموز البلدان إلى أسماء عربية
const COUNTRY_AR = {
  AF:'أفغانستان',AL:'ألبانيا',DZ:'الجزائر',AD:'أندورا',AO:'أنغولا',AG:'أنتيغوا وبربودا',AR:'الأرجنتين',AM:'أرمينيا',AU:'أستراليا',AT:'النمسا',AZ:'أذربيجان',BS:'جزر البهاما',BH:'البحرين',BD:'بنغلاديش',BB:'بربادوس',BY:'بيلاروسيا',BE:'بلجيكا',BZ:'بليز',BJ:'بنين',BT:'بوتان',BO:'بوليفيا',BA:'البوسنة والهرسك',BW:'بوتسوانا',BR:'البرازيل',BN:'بروناي',BG:'بلغاريا',BF:'بوركينا فاسو',BI:'بوروندي',CV:'الرأس الأخضر',KH:'كمبوديا',CM:'الكاميرون',CA:'كندا',CF:'أفريقيا الوسطى',TD:'تشاد',CL:'تشيلي',CN:'الصين',CO:'كولومبيا',KM:'جزر القمر',CG:'الكونغو',CD:'الكونغو الديموقراطية',CR:'كوستاريكا',CI:"كوت ديفوار",HR:'كرواتيا',CU:'كوبا',CY:'قبرص',CZ:'التشيك',DK:'الدنمارك',DJ:'جيبوتي',DM:'دومينيكا',DO:'الدومينيكان',EC:'الإكوادور',EG:'مصر',SV:'السلفادور',GQ:'غينيا الاستوائية',ER:'إريتريا',EE:'إستونيا',SZ:'إسواتيني',ET:'إثيوبيا',FJ:'فيجي',FI:'فنلندا',FR:'فرنسا',GA:'الغابون',GM:'غامبيا',GE:'جورجيا',DE:'ألمانيا',GH:'غانا',GR:'اليونان',GD:'غرينادا',GT:'غواتيمالا',GN:'غينيا',GW:'غينيا بيساو',GY:'غيانا',HT:'هايتي',HN:'هندوراس',HU:'المجر',IS:'آيسلندا',IN:'الهند',ID:'إندونيسيا',IR:'إيران',IQ:'العراق',IE:'أيرلندا',IL:'إسرائيل',IT:'إيطاليا',JM:'جامايكا',JP:'اليابان',JO:'الأردن',KZ:'كازاخستان',KE:'كينيا',KI:'كيريباتي',KP:'كوريا الشمالية',KR:'كوريا الجنوبية',KW:'الكويت',KG:'قيرغيزستان',LA:'لاوس',LV:'لاتفيا',LB:'لبنان',LS:'ليسوتو',LR:'ليبيريا',LY:'ليبيا',LI:'ليختنشتاين',LT:'ليتوانيا',LU:'لوكسمبورغ',MG:'مدغشقر',MW:'ملاوي',MY:'ماليزيا',MV:'المالديف',ML:'مالي',MT:'مالطا',MH:'جزر مارشال',MR:'موريتانيا',MU:'موريشيوس',MX:'المكسيك',FM:'ميكرونيسيا',MD:'مولدوفا',MC:'موناكو',MN:'منغوليا',ME:'الجبل الأسود',MA:'المغرب',MZ:'موزمبيق',MM:'ميانمار',NA:'ناميبيا',NR:'ناورو',NP:'نيبال',NL:'هولندا',NZ:'نيوزيلندا',NI:'نيكاراغوا',NE:'النيجر',NG:'نيجيريا',MK:'مقدونيا الشمالية',NO:'النرويج',OM:'عُمان',PK:'باكستان',PW:'بالاو',PA:'بنما',PG:'بابوا غينيا الجديدة',PY:'باراغواي',PE:'بيرو',PH:'الفلبين',PL:'بولندا',PT:'البرتغال',QA:'قطر',RO:'رومانيا',RU:'روسيا',RW:'رواندا',KN:'سانت كيتس ونيفيس',LC:'سانت لوسيا',VC:'سانت فنسنت',WS:'ساموا',SM:'سان مارينو',ST:'ساو تومي وبرينسيب',SA:'السعودية',SN:'السنغال',RS:'صربيا',SC:'سيشيل',SL:'سيراليون',SG:'سنغافورة',SK:'سلوفاكيا',SI:'سلوفينيا',SB:'جزر سليمان',SO:'الصومال',ZA:'جنوب أفريقيا',SS:'جنوب السودان',ES:'إسبانيا',LK:'سريلانكا',SD:'السودان',SR:'سورينام',SE:'السويد',CH:'سويسرا',SY:'سوريا',TW:'تايوان',TJ:'طاجيكستان',TZ:'تنزانيا',TH:'تايلاند',TL:'تيمور الشرقية',TG:'توغو',TO:'تونغا',TT:'ترينيداد وتوباغو',TN:'تونس',TR:'تركيا',TM:'تركمانستان',TV:'توفالو',UG:'أوغندا',UA:'أوكرانيا',AE:'الإمارات',GB:'المملكة المتحدة',US:'الولايات المتحدة',UY:'أوروغواي',UZ:'أوزبكستان',VU:'فانواتو',VE:'فنزويلا',VN:'فيتنام',YE:'اليمن',ZM:'زامبيا',ZW:'زيمبابوي',PS:'فلسطين',XK:'كوسوفو',TF:'أراضي فرنسا الجنوبية',
};

async function getCountry() {
  try {
    const r = await fetch('https://ipapi.co/json/');
    const d = await r.json();
    const cc = (d.country_code || '').toUpperCase();
    return COUNTRY_AR[cc] || d.country_name || 'غير معروف';
  } catch { return 'غير معروف'; }
}

function showMsg(el, txt, type) {
  el.innerHTML = `<div class="msg ${type}">${txt}</div>`;
}

// ==================== TIME HEARTBEAT SYSTEM ====================
// كل لاعب مسجّل الدخول يرسل الوقت الحالي (Unix seconds) إلى عمود time في جدول system
// هذا يتيح كشف انقطاع اتصال الخصم بدقة خلال 5 ثوانٍ

let _timeHeartbeatInterval = null;
let _webHeartbeatInterval = null;

function startTimeHeartbeat() {
  if (!currentUser) return;
  stopTimeHeartbeat();
  // أرسل فوراً
  _sendTimeHeartbeat();
  _sendWebHeartbeat();
  // time: كل ثانية (للمباراة فقط)
  _timeHeartbeatInterval = setInterval(_sendTimeHeartbeat, 1000);
  // time-in-web: كل 5 ثوانٍ (طالما الصفحة مفتوحة وخارج مباراة)
  _webHeartbeatInterval = setInterval(_sendWebHeartbeat, 5000);
}

async function _sendTimeHeartbeat() {
  if (!currentUser) { stopTimeHeartbeat(); return; }
  // أرسل time فقط عندما يكون اللاعب في مباراة
  if (!isInMatch) return;
  const nowSecs = Math.floor(Date.now() / 1000);
  try {
    await sbFetch('/rest/v1/system?id=eq.' + currentUser.id, {
      method: 'PATCH',
      body: JSON.stringify({ time: nowSecs })
    });
  } catch(e) {}
}

async function _sendWebHeartbeat() {
  if (!currentUser) return;
  // أرسل time-in-web فقط خارج المباراة
  if (isInMatch) return;
  const nowIso = new Date().toISOString();
  try {
    // fetch مباشر بـ return=minimal لتجنب مشكلة sbFetch مع Prefer header
    await fetch(SB_URL + '/rest/v1/system?id=eq.' + currentUser.id, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ 'time-in-web': nowIso })
    });
  } catch(e) {}
}

function stopTimeHeartbeat() {
  if (_timeHeartbeatInterval) {
    clearInterval(_timeHeartbeatInterval);
    _timeHeartbeatInterval = null;
  }
  if (_webHeartbeatInterval) {
    clearInterval(_webHeartbeatInterval);
    _webHeartbeatInterval = null;
  }
}

// ==================== MATCH HISTORY (LocalStorage) ====================
function saveMatchHistory(result, myPts, oppPts, coinDelta, levelDelta) {
  if (!currentUser) return;
  const key = 'genius_match_history_' + currentUser.id;
  let history = [];
  try { history = JSON.parse(localStorage.getItem(key) || '[]'); } catch(e) {}
  const entry = {
    date: new Date().toISOString(),
    result,
    myPts,
    oppPts,
    coinDelta,
    levelDelta,
    opp: opponent ? opponent.name : ''
  };
  history.unshift(entry);
  // احتفظ بآخر 50 مباراة
  if (history.length > 50) history = history.slice(0, 50);
  localStorage.setItem(key, JSON.stringify(history));
}

function getMatchHistory() {
  if (!currentUser) return [];
  const key = 'genius_match_history_' + currentUser.id;
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch(e) { return []; }
}

function getWinRate() {
  const history = getMatchHistory();
  if (!history.length) return 0;
  const wins = history.filter(m => m.result === 'win').length;
  return Math.round((wins / history.length) * 100);
}

// ==================== COIN SYSTEM ====================
function getUserCoins() {
  if (!currentUser) return 0;
  return currentUser.coin || 0;
}

async function addCoins(amount) {
  if (!currentUser) return;
  const newCoin = Math.max(0, (currentUser.coin || 0) + amount);
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ coin: newCoin })
  });
  currentUser.coin = newCoin;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));
  // تحديث عرض الcoin في الهيدر
  const navCoinEl = document.getElementById('nav-coin-count');
  if (navCoinEl) navCoinEl.textContent = newCoin;
  return newCoin;
}
function showToast(msg, type='info') {
  const colors = { success:'var(--green)', error:'var(--red)', info:'var(--blue)', warn:'var(--gold)' };
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed;top:70px;left:50%;transform:translateX(-50%);
    background:${colors[type]||colors.info};color:#fff;
    padding:10px 24px;border-radius:28px;font-family:'Cairo',sans-serif;
    font-size:14px;font-weight:700;z-index:9999;
    box-shadow:0 8px 32px rgba(0,0,0,0.25);
    animation:slideDown 0.4s cubic-bezier(0.34,1.56,0.64,1);
    white-space:nowrap;
  `;
  toast.textContent = msg;
  if (!document.getElementById('opp-call-style')) {
    const s = document.createElement('style');
    s.id = 'opp-call-style';
    s.textContent = `@keyframes slideDown{from{opacity:0;transform:translateX(-50%) translateY(-20px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}`;
    document.head.appendChild(s);
  }
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ==================== STORE / CHARACTERS HELPERS ====================
// الأعمدة القديمة في جدول store تبقى كما هي، أما الشخصيات الجديدة فتُخزَّن في عمود chars (jsonb)
const LEGACY_STORE_KEYS = ['cody','conan','gakusei','sakura','duo','einstein','exclusion','replace','flip','p1','p2','p3','p4'];

function getCharCount(storeRow, key) {
  return storeRow ? (parseInt(storeRow[key]) || 0) : 0;   // لكل شخصية عمود باسم key في جدول store
}
function setCharCount(storeRow, key, n) {
  storeRow[key] = n;
  return { [key]: n };
}

function normalizeImg(u) {
  u = (u || '').trim();
  if (!u) return '';
  if (/^(https?:)?\/\//i.test(u) || u.startsWith('/') || u.startsWith('data:')) return u;
  return 'https://' + u;
}

function splitList(s) { return String(s || '').split(/[,،]/).map(x => x.trim()).filter(Boolean); }

function normalizeChar(r) {
  return {
    id: r.id,
    key: r.key || ('c' + r.id),
    name: r.name || '—',
    desc: r.description || '',
    thinkTime: Math.max(0, Number(r.period) || 3) * 1000,   // period بالثواني
    correctRate: Math.min(100, Math.max(0, Number(r.correct) || 0)) / 100, // correct بالنسبة المئوية
    words: splitList(r.words),
    features: splitList(r.features),
    img: normalizeImg(r.image),
    price: Number(r.price) || 3,
    active: r.active !== false
  };
}

let CHARS_DB = [];
async function loadCharacters() {
  const rows = await sbFetch('/rest/v1/characters?select=*&order=id.asc', { method: 'GET' });
  CHARS_DB = Array.isArray(rows) ? rows.map(normalizeChar).filter(c => c.active) : [];
  return CHARS_DB;
}

// ==================== BLOCK GUARD ====================
// إذا كان الحساب محظوراً → احفظ ذلك محلياً وحوّل لصفحة blocked
function redirectIfBlocked(user) {
  if (user && user.status === 'blocked') {
    try { localStorage.setItem('genius_blocked', '1'); } catch(e) {}
    location.replace('/blocked');
    return true;
  }
  return false;
}
let _blockWatchTimer = null;
function startBlockWatch() {
  if (_blockWatchTimer || !currentUser) return;
  const check = async () => {
    if (!currentUser) return;
    const r = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=status`, { method: 'GET' });
    if (r && r[0]) {
      if (r[0].status === 'blocked') redirectIfBlocked({ status: 'blocked' });
      else if (currentUser.status !== r[0].status) {
        currentUser.status = r[0].status || 'user';
        localStorage.setItem('genius_user', JSON.stringify(currentUser));
      }
    }
  };
  _blockWatchTimer = setInterval(check, 10000);
}
