// myaccount.js — صفحة حسابي
const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
const SB_HEADERS = { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };

// أسماء الدول (نفس القائمة في core.js) لاستخراج كود العلم
const COUNTRY_AR = {
  AF:'أفغانستان',AL:'ألبانيا',DZ:'الجزائر',AD:'أندورا',AO:'أنغولا',AG:'أنتيغوا وبربودا',AR:'الأرجنتين',AM:'أرمينيا',AU:'أستراليا',AT:'النمسا',AZ:'أذربيجان',BS:'جزر البهاما',BH:'البحرين',BD:'بنغلاديش',BB:'بربادوس',BY:'بيلاروسيا',BE:'بلجيكا',BZ:'بليز',BJ:'بنين',BT:'بوتان',BO:'بوليفيا',BA:'البوسنة والهرسك',BW:'بوتسوانا',BR:'البرازيل',BN:'بروناي',BG:'بلغاريا',BF:'بوركينا فاسو',BI:'بوروندي',CV:'الرأس الأخضر',KH:'كمبوديا',CM:'الكاميرون',CA:'كندا',CF:'أفريقيا الوسطى',TD:'تشاد',CL:'تشيلي',CN:'الصين',CO:'كولومبيا',KM:'جزر القمر',CG:'الكونغو',CD:'الكونغو الديموقراطية',CR:'كوستاريكا',CI:"كوت ديفوار",HR:'كرواتيا',CU:'كوبا',CY:'قبرص',CZ:'التشيك',DK:'الدنمارك',DJ:'جيبوتي',DM:'دومينيكا',DO:'الدومينيكان',EC:'الإكوادور',EG:'مصر',SV:'السلفادور',GQ:'غينيا الاستوائية',ER:'إريتريا',EE:'إستونيا',SZ:'إسواتيني',ET:'إثيوبيا',FJ:'فيجي',FI:'فنلندا',FR:'فرنسا',GA:'الغابون',GM:'غامبيا',GE:'جورجيا',DE:'ألمانيا',GH:'غانا',GR:'اليونان',GD:'غرينادا',GT:'غواتيمالا',GN:'غينيا',GW:'غينيا بيساو',GY:'غيانا',HT:'هايتي',HN:'هندوراس',HU:'المجر',IS:'آيسلندا',IN:'الهند',ID:'إندونيسيا',IR:'إيران',IQ:'العراق',IE:'أيرلندا',IL:'إسرائيل',IT:'إيطاليا',JM:'جامايكا',JP:'اليابان',JO:'الأردن',KZ:'كازاخستان',KE:'كينيا',KI:'كيريباتي',KP:'كوريا الشمالية',KR:'كوريا الجنوبية',KW:'الكويت',KG:'قيرغيزستان',LA:'لاوس',LV:'لاتفيا',LB:'لبنان',LS:'ليسوتو',LR:'ليبيريا',LY:'ليبيا',LI:'ليختنشتاين',LT:'ليتوانيا',LU:'لوكسمبورغ',MG:'مدغشقر',MW:'ملاوي',MY:'ماليزيا',MV:'المالديف',ML:'مالي',MT:'مالطا',MH:'جزر مارشال',MR:'موريتانيا',MU:'موريشيوس',MX:'المكسيك',FM:'ميكرونيسيا',MD:'مولدوفا',MC:'موناكو',MN:'منغوليا',ME:'الجبل الأسود',MA:'المغرب',MZ:'موزمبيق',MM:'ميانمار',NA:'ناميبيا',NR:'ناورو',NP:'نيبال',NL:'هولندا',NZ:'نيوزيلندا',NI:'نيكاراغوا',NE:'النيجر',NG:'نيجيريا',MK:'مقدونيا الشمالية',NO:'النرويج',OM:'عُمان',PK:'باكستان',PW:'بالاو',PA:'بنما',PG:'بابوا غينيا الجديدة',PY:'باراغواي',PE:'بيرو',PH:'الفلبين',PL:'بولندا',PT:'البرتغال',QA:'قطر',RO:'رومانيا',RU:'روسيا',RW:'رواندا',KN:'سانت كيتس ونيفيس',LC:'سانت لوسيا',VC:'سانت فنسنت',WS:'ساموا',SM:'سان مارينو',ST:'ساو تومي وبرينسيب',SA:'السعودية',SN:'السنغال',RS:'صربيا',SC:'سيشيل',SL:'سيراليون',SG:'سنغافورة',SK:'سلوفاكيا',SI:'سلوفينيا',SB:'جزر سليمان',SO:'الصومال',ZA:'جنوب أفريقيا',SS:'جنوب السودان',ES:'إسبانيا',LK:'سريلانكا',SD:'السودان',SR:'سورينام',SE:'السويد',CH:'سويسرا',SY:'سوريا',TW:'تايوان',TJ:'طاجيكستان',TZ:'تنزانيا',TH:'تايلاند',TL:'تيمور الشرقية',TG:'توغو',TO:'تونغا',TT:'ترينيداد وتوباغو',TN:'تونس',TR:'تركيا',TM:'تركمانستان',TV:'توفالو',UG:'أوغندا',UA:'أوكرانيا',AE:'الإمارات',GB:'المملكة المتحدة',US:'الولايات المتحدة',UY:'أوروغواي',UZ:'أوزبكستان',VU:'فانواتو',VE:'فنزويلا',VN:'فيتنام',YE:'اليمن',ZM:'زامبيا',ZW:'زيمبابوي',PS:'فلسطين',XK:'كوسوفو',TF:'أراضي فرنسا الجنوبية',
};

const PRIZES = [
  { key: 'p1', name: 'المخ الفضي', img: '/store/p1.png' },
  { key: 'p2', name: 'المخ الذهبي', img: '/store/p2.png' },
  { key: 'p3', name: 'كأس العباقرة', img: '/store/p3.png' },
  { key: 'p4', name: 'إمبراطور العباقرة', img: '/store/p4.png' }
];
const TOOLS = [
  { key: 'exclusion', name: 'بطاقة الاستبعاد', img: '/store/exclusion.png' },
  { key: 'replace', name: 'بطاقة استبدال السؤال', img: '/store/replace.png' },
  { key: 'flip', name: 'بطاقة قلب السؤال', img: '/store/flip.png' }
];
const TABS = ['profile', 'messages', 'bag', 'settings'];

let currentUser = null;
let messages = [];

const $ = id => document.getElementById(id);
const all = sel => document.querySelectorAll(sel);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const num = v => Number(v || 0).toLocaleString('en-US');

// يرجع البيانات، أو null عند أي خطأ
async function sbFetch(path, opts = {}) {
  try {
    const res = await fetch(SB_URL + path, { ...opts, headers: { ...SB_HEADERS, 'Prefer': 'return=representation', ...(opts.headers || {}) } });
    if (!res.ok) { console.error('Supabase:', res.status, await res.text()); return null; }
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  } catch (e) { console.error(e); return null; }
}

function note(id, text, type = '') {
  $(id).innerHTML = text ? `<div class="ac-note ${type}">${esc(text)}</div>` : '';
}

function saveUser() {
  try { localStorage.setItem('genius_user', JSON.stringify(currentUser)); } catch (e) {}
}

// ── الرأس والإحصائيات ──
function renderUser() {
  const u = currentUser;
  const name = u.name || '—';
  all('[data-name]').forEach(el => el.textContent = name);
  all('[data-email]').forEach(el => el.textContent = u.email || '');
  all('[data-avatar]').forEach(el => {
    el.textContent = name[0].toUpperCase();
    if (!u.avatar_url) return;
    const img = new Image();
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => el.replaceChildren(img);
    img.src = u.avatar_url;
  });
  $('s-level').textContent = $('bag-level').textContent = num(u.level);
  $('s-coin').textContent = $('bag-coin').textContent = num(u.coin);
  $('s-like').textContent = num(u.like);
  $('s-dislike').textContent = num(u.dislike);
  renderCountry(u.country);
  renderStreak(u.calendar);

  const slug = name.trim().replace(/\s+/g, '-');
  const link = $('profile-link');
  link.href = '/abqari/' + encodeURIComponent(slug);
  link.textContent = location.host + '/abqari/' + slug;
}

// علم الدولة صورة من flagcdn.com — لو الدولة غير معروفة أو الصورة لم تُحمّل لا يظهر شيء
function renderCountry(country) {
  $('country').textContent = country && country !== 'غير معروف' ? country : '';
  const code = Object.keys(COUNTRY_AR).find(k => COUNTRY_AR[k] === country);
  const flag = $('flag');
  flag.hidden = true;
  if (!code) return;
  flag.onload = () => { flag.hidden = false; };
  flag.onerror = () => { flag.hidden = true; };
  flag.alt = 'علم ' + country;
  flag.src = `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
}

// عدد أيام الحضور المتتالية (نفس حساب صفحة التقويم بتوقيت القاهرة)
function calcStreak(raw) {
  let cal = raw;
  if (typeof cal === 'string') { try { cal = JSON.parse(cal); } catch (e) { cal = null; } }
  if (!cal || typeof cal !== 'object') return 0;
  const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
  const get = type => parseInt(parts.find(p => p.type === type).value, 10);
  const today = Date.UTC(get('year'), get('month') - 1, get('day'));
  const hasDay = back => {
    const d = new Date(today - back * 86400000);
    const days = cal[months[d.getUTCMonth()] + '-' + d.getUTCFullYear()];
    return Array.isArray(days) && days.map(Number).includes(d.getUTCDate());
  };
  let n = 0;
  for (let k = hasDay(0) ? 0 : 1; k < 4000 && hasDay(k); k++) n++;
  return n;
}

function renderStreak(calendar) {
  const n = calcStreak(calendar);
  $('flame-num').textContent = n;
}

function renderMatches() {
  let history = [];
  try { history = JSON.parse(localStorage.getItem('genius_match_history_' + currentUser.id) || '[]'); } catch (e) {}
  const count = results => history.filter(m => results.includes(m.result)).length;
  const c = { win: count(['win', 'win-forfeit']), lose: count(['lose']), draw: count(['draw']) };
  const total = c.win + c.lose + c.draw;
  const pct = n => total ? Math.round(n / total * 100) : 0;
  $('rate').textContent = pct(c.win) + '%';
  $('donut').style.setProperty('--p', pct(c.win));
  Object.keys(c).forEach(k => {
    $('n-' + k).textContent = c[k];
    $('bar-' + k).style.width = pct(c[k]) + '%';
  });
}

async function loadRank() {
  try {
    const res = await fetch(`${SB_URL}/rest/v1/system?level=gt.${parseInt(currentUser.level) || 0}&select=id`,
      { method: 'HEAD', headers: { ...SB_HEADERS, 'Prefer': 'count=exact' } });
    const total = parseInt((res.headers.get('content-range') || '').split('/')[1], 10);
    if (res.ok && !isNaN(total)) $('s-rank').textContent = '#' + (total + 1);
  } catch (e) {}
}

// ── الجوائز والحقيبة ──
function itemImg(src) {
  return `<img src="${esc(src)}" alt="" onerror="this.style.visibility='hidden'">`;
}

async function loadInventory() {
  const [store, chars] = await Promise.all([
    sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=*`),
    sbFetch('/rest/v1/characters?select=*&order=id.asc')
  ]);
  if (!store) {
    $('awards').innerHTML = $('bag-items').innerHTML = '<div class="ac-empty">تعذّر تحميل المشتريات</div>';
    return;
  }
  const row = store[0] || {};
  const owned = key => parseInt(row[key]) || 0;

  const prizes = PRIZES.filter(p => owned(p.key) > 0);
  $('awards').innerHTML = prizes.length
    ? prizes.map(p => `<div class="ac-award">${itemImg(p.img)}${p.name}</div>`).join('')
    : '<div class="ac-empty">لا توجد جوائز بعد — <a href="/store">المتجر</a></div>';

  const friends = (chars || []).map(c => ({ key: c.key || ('c' + c.id), name: c.name, img: c.image }));   // عمود الصورة اسمه image
  const items = [
    ...prizes.map(p => ({ ...p, label: 'جائزة' })),
    ...TOOLS.concat(friends).filter(i => owned(i.key) > 0).map(i => ({ ...i, label: '×' + owned(i.key) }))
  ];
  $('bag-items').innerHTML = items.length
    ? items.map(i => `<div class="ac-item">${itemImg(imgUrl(i.img))}${esc(i.name)}<em>${i.label}</em></div>`).join('')
    : '<div class="ac-empty">الحقيبة فارغة</div>';
}

// نفس normalizeImg في core.js: رابط بدون https يُكمَّل
function imgUrl(u) {
  u = String(u || '').trim();
  if (!u || /^(https?:)?\/\//i.test(u) || u.startsWith('/') || u.startsWith('data:')) return u;
  return 'https://' + u;
}

// ── الرسائل ──
const fmtDate = d => { try { return new Date(d).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };

async function loadMessages() {
  const email = encodeURIComponent(currentUser.email || '');
  const q = extra => `/rest/v1/contact?type=eq.message&select=id,from,to,content,created_at,read&order=created_at.desc&limit=50&${extra}`;
  const [sent, received] = await Promise.all([
    sbFetch(q(`from=eq.${email}&to=eq.admin`)),
    sbFetch(q(`from=eq.admin&to=eq.${email}`))
  ]);
  if (!sent || !received) { $('thread').innerHTML = '<div class="ac-empty">تعذّر تحميل الرسائل</div>'; return; }
  messages = sent.concat(received).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  renderMessages();
}

function renderMessages() {
  const unread = messages.filter(m => m.from === 'admin' && !m.read).length;
  $('unread').hidden = !unread;
  $('unread').textContent = unread;
  const thread = $('thread');
  thread.innerHTML = messages.length
    ? messages.map(m => `<div class="ac-msg ${m.from === 'admin' ? 'in' : 'out'}">${esc(m.content)}<small>${m.from === 'admin' ? 'الإدارة' : 'أنت'} • ${fmtDate(m.created_at)}</small></div>`).join('')
    : '<div class="ac-empty">لا توجد رسائل بعد</div>';
  thread.scrollTop = thread.scrollHeight;
  if (unread && !$('tab-messages').hidden) markRead();
}

async function markRead() {
  const res = await sbFetch(`/rest/v1/contact?type=eq.message&from=eq.admin&to=eq.${encodeURIComponent(currentUser.email)}&read=is.null`,
    { method: 'PATCH', body: JSON.stringify({ read: 'seen' }) });
  if (!res) return;
  messages.forEach(m => { if (m.from === 'admin') m.read = 'seen'; });
  $('unread').hidden = true;
}

async function sendMessage(event) {
  event.preventDefault();
  const text = $('msg-text').value.trim();
  if (!text) return note('msg-status', 'اكتب رسالتك أولاً', 'error');
  $('msg-send').disabled = true;
  const res = await sbFetch('/rest/v1/contact', { method: 'POST', body: JSON.stringify({ from: currentUser.email, to: 'admin', type: 'message', content: text }) });
  $('msg-send').disabled = false;
  if (!res) return note('msg-status', 'تعذّر إرسال الرسالة، حاول مرة أخرى', 'error');
  $('msg-text').value = '';
  note('msg-status', 'تم الإرسال', 'success');
  loadMessages();
}

// ── الإعدادات ──
async function uploadAvatar(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) return note('settings-status', 'حجم الصورة يجب ألا يتجاوز 2 ميغابايت', 'error');
  note('settings-status', 'جاري رفع الصورة...');
  const fileName = `avatar_${currentUser.id}.${file.name.split('.').pop().toLowerCase()}`;
  try {
    const up = await fetch(`${SB_URL}/storage/v1/object/avatars/${fileName}`, {
      method: 'POST',
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': file.type, 'x-upsert': 'true' },
      body: file
    });
    if (!up.ok) throw new Error(up.status);
    // ?v= حتى يظهر الجديد بدل النسخة المخزنة في المتصفح
    const url = `${SB_URL}/storage/v1/object/public/avatars/${fileName}?v=${Date.now()}`;
    if (!await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ avatar_url: url }) })) throw new Error('save');
    currentUser.avatar_url = url;
    saveUser();
    renderUser();
    note('settings-status', 'تم تغيير الصورة', 'success');
  } catch (e) {
    console.error(e);
    note('settings-status', 'فشل رفع الصورة، حاول مرة أخرى', 'error');
  }
}

function doLogout() {
  localStorage.removeItem('genius_user');
  localStorage.removeItem('genius_sb_token');
  location.href = '/';
}

async function deleteAccount() {
  if (!confirm('هل أنت متأكد من حذف حسابك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.')) return;
  if (!confirm('تأكيد أخير: سيتم حذف جميع بياناتك بشكل دائم. هل تريد المتابعة؟')) return;
  note('settings-status', 'جاري حذف الحساب...');
  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'DELETE' });
  if (!res || !res.length) return note('settings-status', 'حدث خطأ أثناء الحذف، حاول مرة أخرى', 'error');
  alert('تم حذف حسابك.');
  doLogout();
}

// ── التنقل ──
function openTab(tab) {
  if (!TABS.includes(tab)) tab = 'profile';
  TABS.forEach(t => { $('tab-' + t).hidden = t !== tab; });
  all('.ac-nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  history.replaceState(null, '', '#' + tab);
  if (tab === 'messages') {
    $('thread').scrollTop = $('thread').scrollHeight;
    if (messages.some(m => m.from === 'admin' && !m.read)) markRead();
  }
}

function bindEvents() {
  all('.ac-nav button').forEach(b => b.addEventListener('click', () => openTab(b.dataset.tab)));
  $('compose').addEventListener('submit', sendMessage);
  $('avatar-btn').addEventListener('click', () => $('avatar-file').click());
  $('avatar-file').addEventListener('change', uploadAvatar);
  $('logout-btn').addEventListener('click', doLogout);
  $('delete-btn').addEventListener('click', deleteAccount);
  $('email-help').addEventListener('click', () => {
    openTab('messages');
    if (!$('msg-text').value) $('msg-text').value = 'أريد تعديل بريدي الإلكتروني إلى: ';
    $('msg-text').focus();
  });
  $('copy-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('profile-link').href); $('copy-link').textContent = 'تم النسخ'; }
    catch (e) { $('copy-link').textContent = 'انسخ الرابط يدوياً'; }
    setTimeout(() => { $('copy-link').textContent = 'نسخ'; }, 2000);
  });
}

(async function init() {
  try { currentUser = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
  $('loading-state').hidden = true;
  if (!currentUser || !currentUser.id) { $('not-logged-in').hidden = false; return; }

  $('account-content').hidden = false;
  bindEvents();
  renderUser();
  renderMatches();
  openTab(location.hash.slice(1));

  // تحديث البيانات من الخادم
  const rows = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=*`);
  if (rows && rows[0]) {
    currentUser = rows[0];
    saveUser();
    if (currentUser.status === 'blocked') { localStorage.setItem('genius_blocked', '1'); location.replace('/blocked'); return; }
    renderUser();
  }
  loadRank();
  loadInventory();
  loadMessages();
})();
