// app.js — منطق تطبيق دوري العباقرة
// يعيد استخدام ملفات الموقع: core.js و auth.js و match-api.js و index-boot.js و week-games.js
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUTH_DEEP_LINK = 'dawry3bakera://auth';   // لازم يطابق الـ intent-filter في تطبيق الأندرويد
let booted = false, hudTimer = null;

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

// ═════════ الإقلاع ═════════
async function boot() {
  AppCache.register();
  await sleep(1000);                       // أيقونة التطبيق لثانية
  show('s-intro');
  await sleep(900);                        // شاشة سوداء ودائرة التحميل
  for (const id of ['logo-ameen', 'logo-egytech']) {
    $(id).classList.add('show'); await sleep(1700);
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

// تحل محل دالة auth.js: داخل التطبيق يُفتح الدخول في متصفح خارجي (Google يرفض WebView)
function doOAuthLogin(provider) {
  const native = window.AndroidApp && window.AndroidApp.openExternal;
  const redirectTo = native ? AUTH_DEEP_LINK : location.href.split('?')[0].split('#')[0];
  const url = `${SB_URL}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectTo)}`;
  if (native) return window.AndroidApp.openExternal(url);
  if (provider === 'google' && /; wv\)/.test(navigator.userAgent)) {
    return authMsg('دخول Google يحتاج تحديث التطبيق، استخدم البريد الإلكتروني حالياً.', 'error');
  }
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
  refreshUser();
  checkNewMessages();                       // من index-boot.js
  if (!hudTimer) hudTimer = setInterval(refreshUser, 10000);
}

function paintHud() {
  const u = currentUser;
  if (!u) return;
  $('h-name').textContent = u.name || 'لاعب';
  $('h-points').textContent = u.level || 0;
  $('h-coins').textContent = u.coin || 0;
  const av = $('h-avatar');
  if (av.dataset.key === (u.avatar_url || u.name)) return;
  av.dataset.key = u.avatar_url || u.name;
  av.textContent = (u.name || '؟')[0].toUpperCase();
  if (u.avatar_url) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer'; img.alt = '';
    img.onload = () => av.replaceChildren(img);
    img.src = u.avatar_url;
  }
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
    if (i >= 0) $('h-rank').textContent = '#' + (i + 1);
  }
  if (Array.isArray(online)) $('online-count').textContent = online.length;
}

// ═════════ التبويبات ═════════
function openTab(name) {
  document.querySelectorAll('.bottombar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + name));
  const frame = document.querySelector(`#t-${name} iframe`);
  if (frame) {                               // المتجر والتسجيل يُعاد تحميلهما لعرض أحدث رصيد
    frame.onload = () => dressFrame(frame, () => openTab('home'));
    frame.src = frame.dataset.src;
  }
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
  // المتجر والتسجيل داخل التبويبات: تصغير وإخفاء المقدمة الكبيرة لتناسب ارتفاع الهاتف
  if (frame.closest('.tab')) style.textContent += '.store-hero{display:none!important}body{zoom:.75}';
  doc.head.appendChild(style);
}

function openPage(url, title) {
  closeSheets();
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.onload = () => dressFrame(frame, () => closePage(false));
  frame.src = url;
  $('web-holder').replaceChildren(frame);
  $('web-title').textContent = title;
  $('webview').hidden = false;
  document.querySelectorAll('video').forEach(v => v.pause());
}

function closePage(ask) {
  const frame = $('web-holder').firstElementChild;
  let inMatch = false;
  try { inMatch = !!frame.contentWindow.eval('typeof isInMatch !== "undefined" && isInMatch'); } catch (e) {}
  if (ask && inMatch && !confirm('المباراة شغالة، الخروج يحتسب انسحاباً. تخرج؟')) return;
  $('web-holder').replaceChildren();
  $('webview').hidden = true;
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
  openPage('../match.html', 'المباراة');
}
window.addEventListener('pagehide', () => { if (searchRow) MxApi.cancelSearchKeepalive(searchRow); });

// ═════════ ألعاب الأيام: تفتح داخل التطبيق ═════════
const WEEK_PAGES = { 'مغامرة السبت': '../week/suterday/game.html', 'مغامرة الأحد': '../week/sunday/game.html' };
$('wg-play').onclick = () => {
  const title = $('wg-title').textContent;
  if (window.isPhone()) { $('wg-msg').textContent = window.PHONE_MSG; return; }
  if (WEEK_PAGES[title]) openPage(WEEK_PAGES[title], title);   // الرسوم تُخصم داخل صفحة اللعبة
};

// ═════════ النوافذ: إعدادات ورسائل ═════════
function openSheet(name) { $('m-' + name).classList.add('open'); }
function closeSheets() { document.querySelectorAll('.modal:not(#m-search)').forEach(m => m.classList.remove('open')); }
function openMessages() { $('msg-panel').classList.add('open'); loadMyMessages(); }   // من index-boot.js
document.querySelectorAll('.modal:not(#m-search)').forEach(m => m.addEventListener('click', e => {
  if (e.target === m) m.classList.remove('open');
}));

async function redownload() {
  closeSheets();
  await AppCache.clear();
  enterApp();
}

// Google Play يشترط وسيلة داخل التطبيق لطلب حذف الحساب
async function requestDelete() {
  if (!currentUser || !confirm('إرسال طلب حذف حسابك وبياناته للإدارة؟')) return;
  const res = await sbFetch('/rest/v1/contact', { method: 'POST',
    body: JSON.stringify({ from: currentUser.email, to: 'admin', type: 'message', content: 'طلب حذف الحساب وكل بياناته (من التطبيق)' }) });
  closeSheets();
  toast(Array.isArray(res) ? 'تم إرسال طلب الحذف' : 'تعذّر الإرسال، حاول لاحقاً');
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
