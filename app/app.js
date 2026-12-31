// app.js — منطق تطبيق دوري العباقرة
// يعيد استخدام ملفات الموقع: core.js و auth.js و match-api.js و index-boot.js و week-games.js
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUTH_DEEP_LINK = 'dawry3bakera://auth';   // لازم يطابق الـ intent-filter في تطبيق الأندرويد
let booted = false, hudTimer = null;
const AMEEN_MS = 15000;                          // مدة صفحة By Ahmed Ameen

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
}
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(t._timer); t._timer = setTimeout(() => t.classList.remove('show'), 3200);
}
function savedUser() {
  try { return JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) { return null; }
}

// ═════════ علامة التحميل ═════════
let loadSeq = 0;
async function withLoader(ready, min = 1800) {
  const seq = ++loadSeq, el = $('loader');
  el.classList.remove('on'); void el.getBoundingClientRect(); el.classList.add('on');
  await Promise.all([sleep(min), Promise.race([ready, sleep(12000)])]);
  if (seq === loadSeq) el.classList.remove('on');
}
function hideLoader() { loadSeq++; $('loader').classList.remove('on'); }

// ينتظر تحميل الصفحة وشاشة التحميل الداخلية لها (المتجر / المباراة)
function frameReady(frame, goHome) {
  return new Promise(done => {
    frame.classList.add('loading');
    const reveal = () => { frame.classList.remove('loading'); done(); };
    const wait = () => {
      let busy = false;
      try { busy = !!frame.contentDocument.querySelector('#store-preloader:not(.hidden), #match-loading:not(.hide)'); } catch (e) {}
      if (busy && frame.isConnected) setTimeout(wait, 150); else reveal();
    };
    frame.onload = () => { dressFrame(frame, goHome); wait(); };
    setTimeout(reveal, 12000);
  });
}

// ═════════ الإقلاع ═════════
async function boot() {
  AppCache.register();
  const returning = location.hash.includes('access_token');   // رجوع من التسجيل: بدون إعادة المقدمة الطويلة
  await sleep(1000);                       // أيقونة التطبيق لثانية
  show('s-intro');
  await sleep(900);                        // شاشة سوداء ودائرة التحميل
  for (const id of ['logo-ameen', 'logo-egytech']) {
    $(id).classList.add('show'); await sleep(id === 'logo-ameen' && !returning ? AMEEN_MS : 1700);
    $(id).classList.remove('show'); await sleep(500);
  }
  booted = true;
  if (await consumeAuthHash()) return;
  const user = savedUser();
  if (!user) return show('s-login');
  currentUser = user;
  enterApp();
}

// ═════════ تسجيل الدخول ═════════
// رجوع من Google / GitHub / Discord
async function consumeAuthHash() {
  const hash = location.hash;
  if (hash.includes('error_description')) {
    history.replaceState(null, '', location.pathname);
    show('s-login'); authMsg('تعذّر التسجيل، حاول مرة أخرى.', 'error');
    return true;
  }
  const token = new URLSearchParams(hash.slice(1)).get('access_token');
  if (!token) return false;
  show('s-login'); authMsg('جاري تسجيل الدخول…', 'info');
  await handleAuthCallback(token);         // من auth.js
  return true;
}
window.addEventListener('hashchange', () => { if (booted) consumeAuthHash(); });

// تحل محل دالة auth.js: الدخول يُفتح في متصفح خارجي (Google يرفض WebView)
function doOAuthLogin(provider) {
  const app = window.AndroidApp;
  if (app && app.openBrowser) return app.openBrowser(new URL('auth.html?provider=' + provider, location.href).href);
  const redirectTo = app ? AUTH_DEEP_LINK : location.href.split('?')[0].split('#')[0];
  const url = `${SB_URL}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectTo)}`;
  if (app) return app.openExternal(url);      // الإصدار 1 من التطبيق
  try { localStorage.setItem('dawry_oauth_return', JSON.stringify({ to: 'web', t: Date.now() })); } catch (e) {}
  location.href = url;
}

function showEmail(on) {
  $('login-methods').hidden = on;
  $('login-email').hidden = !on;
  $('auth-msg').innerHTML = '';
}

// auth.js ينادي showDashboard بعد نجاح الدخول
function showDashboard() {
  if (redirectIfBlocked(currentUser)) return;
  enterApp();
}

// ═════════ تحميل الملفات ثم الرئيسية ═════════
async function enterApp() {
  show('s-assets');
  const skip = $('dl-skip');
  const skipped = new Promise(res => { skip.onclick = res; });
  const skipTimer = setTimeout(() => { skip.hidden = false; }, 12000);
  const work = AppCache.download((done, total) => {
    const pct = Math.round(done / total * 100);
    $('dl-text').textContent = `جاري تحميل الملفات ${done}/${total}`;
    $('dl-pct').textContent = pct + '%';
    $('dl-fill').style.width = pct + '%';
  }).catch(e => console.warn(e));
  await Promise.race([work, skipped]);
  clearTimeout(skipTimer); skip.hidden = true;
  openHome();
  withLoader(refreshUser().catch(() => {}), 3200);
}

function openHome() {
  paintHud();
  show('s-home');
  document.querySelectorAll('video[data-src]').forEach(v => {
    if (!v.src) v.src = v.dataset.src;
    v.play().catch(() => {});
  });
  startTimeHeartbeat();
  startBlockWatch();
  checkNewMessages();                       // من index-boot.js
  if (!hudTimer) hudTimer = setInterval(refreshUser, 10000);
}

function paintHud() {
  const u = currentUser;
  if (!u) return;
  $('h-name').textContent = u.name || 'لاعب';
  $('rk-points').textContent = (u.level || 0) + ' نقطة صدارة';
  $('h-points').textContent = u.level || 0;
  $('h-coins').textContent = u.coin || 0;
  paintAvatar($('h-avatar'), u);
}

function paintAvatar(el, u) {
  const key = u.avatar_url || u.name || '';
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.textContent = (u.name || '؟')[0].toUpperCase();
  if (!u.avatar_url) return;
  const img = new Image();
  img.referrerPolicy = 'no-referrer'; img.alt = '';
  img.onload = () => { if (el.dataset.key === key) el.replaceChildren(img); };
  img.src = u.avatar_url;
}

async function refreshUser() {
  if (!currentUser || document.hidden) return;
  const id = currentUser.id;
  const rows = await sbFetch(`/rest/v1/system?id=eq.${id}&select=*`, { method: 'GET' });
  if (!currentUser || currentUser.id !== id || !Array.isArray(rows) || !rows[0]) return;
  if (redirectIfBlocked(rows[0])) return;
  currentUser = rows[0];
  localStorage.setItem('genius_user', JSON.stringify(currentUser));
  paintHud();
  const [all, online] = await Promise.all([
    sbFetch('/rest/v1/system?select=id&order=level.desc', { method: 'GET' }),
    sbFetch(`/rest/v1/system?time-in-web=gte.${encodeURIComponent(new Date(Date.now() - 12000).toISOString())}&select=id`, { method: 'GET' })
  ]);
  if (Array.isArray(all)) {
    const i = all.findIndex(u => u.id === id);
    if (i >= 0) $('h-rank').textContent = $('rk-pos').textContent = '#' + (i + 1);
  }
  if (Array.isArray(online)) $('online-count').textContent = online.length;
}

// ═════════ التبويبات ═════════
function openTab(name) {
  document.querySelectorAll('.bottombar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + name));
  const frame = document.querySelector(`#t-${name} iframe`);
  if (frame) {                               // المتجر والتسجيل يُعاد تحميلهما لعرض أحدث رصيد
    const ready = frameReady(frame, () => openTab('home'));
    frame.src = frame.dataset.src;
    withLoader(ready, 1400);
  } else hideLoader();
  closeSheets();
  if (name === 'rank') withLoader(loadRanks(), 1200);
  refreshUser();
}
document.querySelectorAll('.bottombar button').forEach(b => b.onclick = () => openTab(b.dataset.tab));

// ═════════ عارض صفحات الموقع ═════════
const SITE_ROOT = new URL('../', location.href).pathname;

// يخفي شريط الموقع وفوتره، ويعترض الرجوع لرئيسية الموقع
function dressFrame(frame, goHome) {
  let win, doc;
  try { win = frame.contentWindow; doc = win.document; } catch (e) { return; }
  if (!doc || win.location.href === 'about:blank') return;
  const path = win.location.pathname.slice(SITE_ROOT.length);
  if (path === '' || path === 'index' || path === 'index.html') return goHome();
  if (path.startsWith('blocked')) { location.href = '../blocked.html'; return; }
  const style = doc.createElement('style');
  style.textContent = '.topbar,.dc-header,.footer,.site-footer,.contact-fab,a.brand,a.ac-brand{display:none!important}';
  // الخصوصية ومن نحن داخل التبويب: بدون شريط الموقع العلوي
  if (frame.closest('.tab') && !path.startsWith('app/')) style.textContent += 'body>header,footer{display:none!important}';
  // مكان لزر البيت حتى لا يغطي أزرار الشطرنج
  style.textContent += '.cx-header{padding-left:3.2rem!important}';
  doc.head.appendChild(style);
}

function openPage(url, title) {
  closeSheets();
  const frame = document.createElement('iframe');
  frame.title = title;
  const ready = frameReady(frame, () => closePage(false));
  frame.src = url;
  $('web-holder').replaceChildren(frame);
  // صفحات التطبيق (بدون ../) فيها زر البيت الخاص بها
  $('webview').classList.toggle('own', !url.startsWith('../'));
  $('webview').hidden = false;
  withLoader(ready, url === 'match.html' ? 1000 : 1800);
  document.querySelectorAll('video').forEach(v => v.pause());
}

function closePage(ask) {
  const frame = $('web-holder').firstElementChild;
  let inMatch = false;
  try { inMatch = !!frame.contentWindow.eval('typeof isInMatch !== "undefined" && isInMatch'); } catch (e) {}
  if (ask && inMatch && !confirm('المباراة شغالة، الخروج يحتسب انسحاباً. تخرج؟')) return;
  $('web-holder').replaceChildren();
  $('webview').hidden = true;
  hideLoader();
  if ($('s-home').classList.contains('on')) {
    document.querySelectorAll('video[src]').forEach(v => v.play().catch(() => {}));
    refreshUser();
  }
}

// ═════════ المباريات (نفس منطق js/home.js) ═════════
const SEARCH_MAX = 60;
let searchRow = null, searchTick = null;

function searchUI(on) {
  $('m-search').classList.toggle('open', on);
  if (!on) { clearInterval(searchTick); $('offline-btn').hidden = true; }
}
async function startSearch() {
  if (!currentUser || $('m-search').classList.contains('open')) return;
  searchUI(true);
  let left = SEARCH_MAX;
  $('search-left').textContent = left;
  MxApi.init(currentUser.id, { row: onSearchRow });
  const r = await MxApi.findOrCreate(currentUser);
  const ok = r.ok && r.row && r.row.id;
  if (!$('m-search').classList.contains('open')) {          // ألغى المستخدم أثناء الطلب
    if (ok && r.row.status !== 'active') MxApi.cancelSearch(r.row.id);
    return;
  }
  if (!ok) { searchUI(false); return toast('تعذّر البدء، تحقق من الاتصال'); }
  if (r.row.status === 'active') return goMatch({ mode: 'online', row_id: r.row.id });
  searchRow = r.row.id;
  MxApi.attach(searchRow);
  clearInterval(searchTick);
  searchTick = setInterval(async () => {
    $('search-left').textContent = --left;
    if (left === SEARCH_MAX - 10) $('offline-btn').hidden = false;
    if (left <= 0) {
      clearInterval(searchTick);
      const found = await stopSearch();
      if (found) return goMatch({ mode: 'online', row_id: found.id });
      searchUI(false); toast('انتهى وقت البحث، حاول مرة أخرى');
    }
  }, 1000);
}
function onSearchRow(row) {
  if (!row || row.id !== searchRow) return;
  if (row.status === 'active') { searchRow = null; MxApi.detach(); goMatch({ mode: 'online', row_id: row.id }); }
  else if (row.status === 'finished') { searchRow = null; MxApi.detach(); searchUI(false); }
}
// يلغي الغرفة؛ لو انضم خصم قبل الإلغاء يرجع صف المباراة
async function stopSearch() {
  const id = searchRow;
  searchRow = null; MxApi.detach();
  if (!id) return null;
  const r = await MxApi.cancelSearch(id);
  return r.ok && r.row && r.row.status === 'active' ? r.row : null;
}
async function cancelSearch() {
  searchUI(false);
  const found = await stopSearch();
  if (found) goMatch({ mode: 'online', row_id: found.id });
}
async function startOfflineMatch() {
  searchUI(false);
  await stopSearch();
  goMatch({ mode: 'offline' });
}
function goMatch(info) {
  searchUI(false);
  sessionStorage.setItem('genius_match', JSON.stringify({ ...info, ts: Date.now() }));
  openPage('match.html', 'المباراة');
}
window.addEventListener('pagehide', () => { if (searchRow) MxApi.cancelSearchKeepalive(searchRow); });

// ═════════ ألعاب الأيام: تفتح داخل التطبيق ═════════
const WEEK_PAGES = { 'مغامرة السبت': '../week/suterday/game.html', 'مغامرة الأحد': '../week/sunday/game.html' };
$('wg-play').onclick = () => {
  const title = $('wg-title').textContent;
  if (window.isPhone()) { $('wg-msg').textContent = window.PHONE_MSG; return; }
  if (WEEK_PAGES[title]) openPage(WEEK_PAGES[title], title);   // الرسوم تُخصم داخل صفحة اللعبة
};

// ═════════ المتصدرين ═════════
let ranks = [];
async function loadRanks() {
  const get = p => sbFetch(p, { method: 'GET' });
  const [rows, m, c, x] = await Promise.all([
    get('/rest/v1/system?select=id,name,country,level,avatar_url,time-in-web,status&order=level.desc&limit=100'),
    get('/rest/v1/matches?status=eq.active&select=p1_id,p2_id'),
    get('/rest/v1/chess?status=eq.active&select=white_id,black_id'),
    get('/rest/v1/xo?status=eq.active&select=p1_id,p2_id')
  ]);
  if (!Array.isArray(rows)) { if (!ranks.length) $('rk-list').innerHTML = '<li class="empty">تعذّر تحميل المتصدرين</li>'; return; }
  const busy = new Set([m, c, x].flatMap(l => Array.isArray(l) ? l.flatMap(r => Object.values(r).map(Number)) : []));
  ranks = rows.filter(u => u.status !== 'blocked').map((u, i) => ({ ...u, rank: i + 1,
    state: busy.has(Number(u.id)) ? 'busy' : Date.now() - new Date(u['time-in-web'] || 0).getTime() <= 12000 ? 'on' : '' }));
  paintRanks();
}
function paintRanks() {
  const q = $('rk-search').value.trim().toLowerCase();
  const list = ranks.filter(u => !q || `${u.name || ''} ${u.country || ''}`.toLowerCase().includes(q));
  const rows = list.map(u => {
    const li = document.createElement('li');
    li.className = (u.rank <= 3 ? 'top top' + u.rank : '') + (currentUser && u.id === currentUser.id ? ' mine' : '');
    li.innerHTML = '<b class="pos"></b><span class="avatar"></span><div><strong></strong><small></small></div><em></em>';
    li.querySelector('.pos').textContent = u.rank;
    paintAvatar(li.querySelector('.avatar'), u);
    li.querySelector('strong').textContent = u.name || 'لاعب';
    li.querySelector('small').textContent = [u.country, u.state === 'busy' ? 'في مباراة' : u.state === 'on' ? 'متصل' : ''].filter(Boolean).join(' • ');
    li.querySelector('em').textContent = u.level || 0;
    return li;
  });
  $('rk-list').replaceChildren(...rows);
  if (!rows.length) $('rk-list').innerHTML = '<li class="empty">لا توجد نتائج</li>';
}

// ═════════ النوافذ: إعدادات ورسائل ═════════
const SITE_URL = new URL('../', location.href).href;
const STORE_URL = 'https://play.google.com/store/apps/details?id=com.egytech.dawry3bakera';

function closeSheets() { document.querySelectorAll('.modal:not(#m-search)').forEach(m => m.classList.remove('open')); }
function openSettings() {
  const u = currentUser;
  if (!u) return;
  $('set-name').textContent = u.name || 'لاعب';
  $('set-email').textContent = u.email || '';
  $('set-country').textContent = u.country || '';
  paintAvatar($('set-avatar'), u);
  closeSheets();
  $('m-settings').classList.add('open');
}
function openMessages() {
  closeSheets();
  $('msg-panel').classList.add('open');
  loadMyMessages();                          // من index-boot.js
}
document.querySelectorAll('.modal:not(#m-search)').forEach(m => m.addEventListener('click', e => {
  if (e.target === m) m.classList.remove('open');
}));

function openBrowser(url) {
  const app = window.AndroidApp;
  if (!app) return window.open(url, '_blank', 'noopener');
  if (app.openBrowser) app.openBrowser(url);
  else toast('حدّث التطبيق لفتح الرابط');
}
const visitSite = () => openBrowser(SITE_URL);
const rateApp = () => openBrowser(STORE_URL);

async function sendMessage(event) {
  event.preventDefault();
  const text = $('msg-text').value.trim();
  if (!text || !currentUser) return;
  $('msg-send').disabled = true;
  const res = await sbFetch('/rest/v1/contact', { method: 'POST',
    body: JSON.stringify({ from: currentUser.email, to: 'admin', type: 'message', content: text }) });
  $('msg-send').disabled = false;
  if (!Array.isArray(res)) return toast('تعذّر الإرسال، حاول مرة أخرى');
  $('msg-text').value = '';
  toast('تم إرسال رسالتك');
}

// نفس خطوات js/myaccount.js
async function uploadAvatar(input) {
  const file = input.files[0];
  input.value = '';
  if (!file || !currentUser) return;
  if (file.size > 2 * 1024 * 1024) return toast('حجم الصورة يجب ألا يتجاوز 2 ميغابايت');
  $('set-photo').disabled = true;
  toast('جاري رفع الصورة…');
  const name = `avatar_${currentUser.id}.${file.name.split('.').pop().toLowerCase()}`;
  try {
    const up = await fetch(`${SB_URL}/storage/v1/object/avatars/${name}`, { method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': file.type, 'x-upsert': 'true' }, body: file });
    if (!up.ok) throw new Error(up.status);
    const url = `${SB_URL}/storage/v1/object/public/avatars/${name}?v=${Date.now()}`;
    const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'PATCH', body: JSON.stringify({ avatar_url: url }) });
    if (!Array.isArray(res) || !res.length) throw new Error('save');
    currentUser.avatar_url = url;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
    paintHud(); paintAvatar($('set-avatar'), currentUser);
    toast('تم تغيير الصورة');
  } catch (e) { console.warn(e); toast('فشل رفع الصورة'); }
  $('set-photo').disabled = false;
}

// حذف فعلي (مثل صفحة حسابي في الموقع)
async function deleteAccount() {
  if (!currentUser || !confirm('حذف حسابك نهائياً؟ لا يمكن التراجع.')) return;
  if (!confirm('تأكيد أخير: ستُحذف بياناتك بشكل دائم. متابعة؟')) return;
  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method: 'DELETE' });
  if (!Array.isArray(res) || !res.length) return toast('تعذّر حذف الحساب، حاول لاحقاً');
  doLogout();
  toast('تم حذف الحساب');
}

// تحل محل دالة auth.js
function doLogout() {
  if (searchRow) cancelSearch();
  stopTimeHeartbeat();
  clearInterval(hudTimer); hudTimer = null;
  currentUser = null;
  localStorage.removeItem('genius_user');
  localStorage.removeItem('genius_sb_token');
  closeSheets(); closePage(false);
  openTabReset();
  showEmail(false);
  show('s-login');
}
function openTabReset() {
  document.querySelectorAll('.bottombar button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'home'));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 't-home'));
}

// زر الرجوع في أندرويد: يرجع 'exit' لو المفروض التطبيق يقفل
function appBack() {
  if (!$('webview').hidden) { closePage(true); return 'ok'; }
  if ($('m-search').classList.contains('open')) { cancelSearch(); return 'ok'; }
  if (document.querySelector('.modal.open')) { closeSheets(); return 'ok'; }
  if ($('s-login').classList.contains('on') && !$('login-email').hidden) { showEmail(false); return 'ok'; }
  if ($('s-home').classList.contains('on') && !$('t-home').classList.contains('on')) { openTab('home'); return 'ok'; }
  return 'exit';
}

boot();
