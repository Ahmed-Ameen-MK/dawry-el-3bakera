// calendar.js — التسجيل اليومي
// يعتمد على core.js (sbFetch / SB_URL / currentUser)
//
// شكل العمود system.calendar (jsonb):
// {
//   "december-2026": [1,2,3,5,8],        ← أيام التسجيل في كل شهر
//   "january-2027":  [1],
//   "rewards": { "december-2026": ["m10","m15"] },   ← مكافآت الشهر المستلمة
//   "log": [ { "d":"2026-12-21", "n":"حضور اليوم", "coin":10, "level":0, "t":"" } ]   ← آخر المكافآت
// }

// ══════════════ إعدادات المكافآت (عدّل الأرقام من هنا) ══════════════
const DAILY_COIN = 10;                       // مكافأة كل يوم عادي
const CHEST_REWARD = { level: 10 };          // الأيام 7 و14 و21 و28 من الشهر (صندوق)
const MILESTONES = [                         // أيام التسجيل داخل الشهر الواحد
  { id: 'm10',   days: 10,     title: 'مكافأة 10 أيام',  reward: { level: 50 },             label: '+50 نقطة صدارة', icon: 'gift' },
  { id: 'm15',   days: 15,     title: 'مكافأة 15 يوماً', reward: { coin: 500 },             label: '500 كوينز', icon: 'gift' },
  { id: 'm20',   days: 20,     title: 'مكافأة 20 يوماً', reward: { chest: true },           label: 'صندوق مفاجآت', icon: 'chest' },
  { id: 'mfull', days: 'full', title: 'مكافأة الشهر',    reward: { coin: 1000, level: 100 }, label: 'صندوق الأبطال', icon: 'chest', grand: true }
];
const LOG_MAX = 15;
const TZ = 'Africa/Cairo';

const MONTH_KEYS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const MONTH_AR   = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const TOOL_KEYS  = ['exclusion','replace','flip'];
const TOOL_NAMES = { exclusion:'بطاقة الاستبعاد', replace:'بطاقة استبدال السؤال', flip:'بطاقة قلب السؤال' };
const CHAR_KEYS  = ['cody','conan','gakusei','sakura','duo','einstein'];
const CHAR_NAMES = ['كودي','كونان','غاكوسي','ساكورا','دوو','أينشتاين'];

// ══════════════ أدوات ══════════════
const fmt = n => Number(n || 0).toLocaleString('en-US');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const coinImg = () => `<img src="/coin.png" alt="" onerror="this.outerHTML='🪙'">`;
const boxImg = open => `<img src="/store/${open ? 'opened' : 'closed'}-box.png" alt="" onerror="this.outerHTML='<span class=&quot;emo&quot;>${open ? '💰' : '📦'}</span>'">`;
const $ = id => document.getElementById(id);

function cairoParts(date) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const g = t => parseInt(p.find(x => x.type === t).value, 10);
  return { y: g('year'), m: g('month'), d: g('day') };
}
const monthKey = (y, m) => MONTH_KEYS[m - 1] + '-' + y;
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad = n => String(n).padStart(2, '0');
function shiftDay(t, k) {
  const dt = new Date(Date.UTC(t.y, t.m - 1, t.d - k));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

// تاريخ اليوم: نحاول أخذه من ترويسة Date في رد Supabase (لا يتأثر بساعة الجهاز)، وإلا نستخدم ساعة الجهاز
async function getToday() {
  try {
    const r = await fetch(SB_URL + '/rest/v1/', { method: 'HEAD', headers: { apikey: SB_KEY } });
    const h = r.headers.get('date');
    if (h) { const d = new Date(h); if (!isNaN(d)) return cairoParts(d); }
  } catch (e) {}
  return cairoParts(new Date());
}

// ══════════════ نموذج البيانات ══════════════
function parseCal(raw) {
  let c = raw;
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = null; } }
  if (!c || typeof c !== 'object' || Array.isArray(c)) c = {};
  const out = { rewards: {}, log: [] };
  Object.keys(c).forEach(k => {
    if (k === 'rewards') out.rewards = (c.rewards && typeof c.rewards === 'object') ? c.rewards : {};
    else if (k === 'log') out.log = Array.isArray(c.log) ? c.log : [];
    else if (Array.isArray(c[k])) out[k] = c[k].map(Number).filter(n => n > 0);
  });
  return out;
}
const hasDay = (cal, t) => { const a = cal[monthKey(t.y, t.m)]; return Array.isArray(a) && a.includes(t.d); };
const monthDays = (cal, t) => (cal[monthKey(t.y, t.m)] || []).length;

function calcStreak(cal, today) {
  const todayDone = hasDay(cal, today);
  let n = 0;
  for (let k = todayDone ? 0 : 1; k < 4000; k++) {
    if (hasDay(cal, shiftDay(today, k))) n++; else break;
  }
  return { streak: n, todayDone };
}

// مكافأة اليوم تعتمد على رقم اليوم في الشهر: 7/14/21/28 صندوق، وغيرها كوينز
const isChestDay = d => d % 7 === 0;
const dayReward = d => isChestDay(d) ? { ...CHEST_REWARD } : { coin: DAILY_COIN };

function milestoneNeed(m, today) { return m.days === 'full' ? daysInMonth(today.y, today.m) : m.days; }

// ══════════════ الحالة ══════════════
let user = null;        // صف system الحالي
let cal = parseCal(null);
let today = null;
let busy = false;

// ══════════════ التهيئة ══════════════
document.addEventListener('DOMContentLoaded', init);

async function init() {
  today = await getToday();
  $('hdr-sub').textContent = MONTH_AR[today.m - 1] + ' ' + today.y;

  try { const s = localStorage.getItem('genius_user'); if (s) user = JSON.parse(s); } catch (e) {}
  if (user) {
    const fresh = await fetchUser();
    if (fresh) user = fresh;
    if (redirectIfBlocked && redirectIfBlocked(user)) return;
  }
  cal = parseCal(user && user.calendar);
  renderAll();
  loadHeroes();
}

async function fetchUser() {
  if (!user) return null;
  const r = await sbFetch(`/rest/v1/system?id=eq.${user.id}&select=*`, { method: 'GET' });
  if (r && r[0] && !r.__error) {
    try { localStorage.setItem('genius_user', JSON.stringify(r[0])); } catch (e) {}
    return r[0];
  }
  return null;
}

// ══════════════ الرسم ══════════════
function renderAll() {
  renderHeader();
  renderHero();
  renderWeek();
  renderMilestones();
  renderLog();
}

function renderHeader() {
  const coinEl = $('hdr-coin'), userEl = $('hdr-user'), loginEl = $('hdr-login');
  if (!user) { coinEl.style.display = 'none'; userEl.style.display = 'none'; loginEl.style.display = ''; return; }
  loginEl.style.display = 'none';
  coinEl.style.display = 'flex';
  coinEl.innerHTML = `${coinImg()}<span>${fmt(user.coin)}</span>`;
  userEl.style.display = 'flex';
  const initial = esc((user.name || '?').trim()[0] || '?').toUpperCase();
  const av = user.avatar_url
    ? `<img src="${esc(user.avatar_url)}" alt="" onerror="this.parentElement.textContent='${initial}'">`
    : initial;
  userEl.innerHTML = `<span class="av">${av}</span><span class="txt">صدارة<br>${fmt(user.level)}</span>`;
}

function nextMilestone() {
  const claimed = cal.rewards[monthKey(today.y, today.m)] || [];
  const count = monthDays(cal, today);
  let ready = null, upcoming = null;
  for (const m of MILESTONES) {
    if (claimed.includes(m.id)) continue;
    const need = milestoneNeed(m, today);
    if (count >= need) { if (!ready) ready = { m, need }; }
    else if (!upcoming) upcoming = { m, need };
  }
  return { ready, upcoming, count };
}

function renderHero() {
  const { streak, todayDone } = user ? calcStreak(cal, today) : { streak: 0, todayDone: false };
  $('flame-num').textContent = streak;
  $('streak-big').textContent = streak;
  $('streak-unit').textContent = streak === 0 ? 'يوم متتالٍ' : streak === 1 ? 'يوم متتالٍ' : streak === 2 ? 'يومان متتاليان' : streak <= 10 ? 'أيام متتالية' : 'يوماً متتالياً';
  $('flame-box').classList.toggle('cold', streak === 0);

  $('hero-desc').textContent = !user
    ? 'سجّل الدخول لتبدأ شعلتك وتحصل على مكافآت يومية!'
    : streak === 0 ? 'سجّل حضورك اليوم لتشعل شعلتك!'
    : todayDone ? 'أحسنت! عُد غداً لتحافظ على الشعلة مشتعلة 🔥'
    : 'استمر في تسجيل حضورك اليومي وحافظ على الشعلة!';

  const nm = nextMilestone();
  const banner = $('nr-title');
  if (!user) { banner.textContent = 'سجّل الدخول لمعرفة مكافآتك'; }
  else if (nm.ready) { banner.textContent = `${nm.ready.m.label} — جاهزة للاستلام!`; }
  else if (nm.upcoming) {
    const left = nm.upcoming.need - nm.count;
    banner.textContent = `${nm.upcoming.m.label} بعد ${left} ${left === 1 ? 'يوم' : left === 2 ? 'يومين' : left <= 10 ? 'أيام' : 'يوماً'}`;
  } else { banner.textContent = 'استلمت كل مكافآت هذا الشهر 🎉'; }

  let pct = 0;
  if (user) {
    if (nm.upcoming) pct = (nm.count / nm.upcoming.need) * 100;
    else pct = 100;
  }
  setTimeout(() => { $('hero-bar-fill').style.width = Math.min(100, pct) + '%'; }, 100);
}

function renderWeek() {
  const track = $('week-track');
  const total = daysInMonth(today.y, today.m);
  const doneDays = user ? (cal[monthKey(today.y, today.m)] || []) : [];
  let html = '';
  for (let d = 1; d <= total; d++) {
    const rw = dayReward(d);
    const rwHtml = rw.coin
      ? `<span>+${fmt(rw.coin)}</span>${coinImg()}`
      : `<span>+${fmt(rw.level)} نقطة صدارة</span>`;
    const done = doneDays.includes(d);
    if (d === today.d && !done) {
      const btn = user
        ? `<button class="btn-checkin" id="btn-checkin" onclick="checkIn()"><i class="fa-regular fa-calendar-check"></i> سجل حضورك اليوم</button>`
        : `<button class="btn-checkin" onclick="location.href='/'"><i class="fa-solid fa-arrow-right-to-bracket"></i> سجّل الدخول</button>`;
      html += `<div class="day-card today" data-today="1">
        <div class="d-title">اليوم ${d} <span>(اليوم)</span></div>
        <div class="d-chest">${boxImg(true)}</div>
        <div class="d-rw">${rwHtml}</div>
        ${btn}
      </div>`;
    } else if (done) {
      const isT = d === today.d;
      html += `<div class="day-card ${isT ? 'done-today' : ''}" ${isT ? 'data-today="1"' : ''}>
        <div class="d-title">اليوم ${d}${isT ? ' <span style="color:var(--o2)">(اليوم)</span>' : ''}</div>
        <div class="d-check"><i class="fa-solid fa-check"></i></div>
        <div class="d-rw">${rwHtml}</div>
        <div class="d-state">تم التسجيل</div>
      </div>`;
    } else if (d < today.d) {
      html += `<div class="day-card missed">
        <div class="d-title">اليوم ${d}</div>
        <div class="d-check"><i class="fa-solid fa-xmark"></i></div>
        <div class="d-rw">${rwHtml}</div>
        <div class="d-state">فاتك</div>
      </div>`;
    } else {
      html += `<div class="day-card future">
        <div class="d-title">اليوم ${d}</div>
        <div class="d-check"><i class="fa-solid fa-lock"></i></div>
        <div class="d-rw">${rwHtml}</div>
        <div class="d-state">قادم</div>
      </div>`;
    }
  }
  track.innerHTML = html;

  // مرّر داخل الشريط فقط لبطاقة اليوم (بدون تحريك الصفحة)
  const t = track.querySelector('[data-today]') || track.children[Math.max(0, today.d - 1)];
  if (t) setTimeout(() => {
    const tr = track.getBoundingClientRect(), er = t.getBoundingClientRect();
    track.scrollLeft += (er.left + er.width / 2) - (tr.left + tr.width / 2);
  }, 60);
  updateArrow();
}

function updateArrow() {
  const track = $('week-track'), arrow = $('week-arrow');
  arrow.classList.toggle('show', track.scrollWidth > track.clientWidth + 8);
}
window.addEventListener('resize', () => { if ($('week-track')) updateArrow(); });
document.addEventListener('DOMContentLoaded', () => {
  $('week-arrow').addEventListener('click', () => {
    const track = $('week-track');
    // في RTL السهم الأيسر يقود إلى الأيام التالية (يسار الشاشة)
    track.scrollBy({ left: -Math.max(240, track.clientWidth * 0.6), behavior: 'smooth' });
  });
});

function renderMilestones() {
  const el = $('miles');
  const key = monthKey(today.y, today.m);
  const claimed = cal.rewards[key] || [];
  const count = user ? monthDays(cal, today) : 0;
  el.innerHTML = MILESTONES.map(m => {
    const need = milestoneNeed(m, today);
    const isClaimed = claimed.includes(m.id);
    const isReady = !isClaimed && count >= need;
    const cls = ['mile', m.grand ? 'grand' : '', isClaimed ? 'claimed' : '', isReady ? 'ready' : ''].join(' ');
    const sub = m.days === 'full' ? `${need} يوماً` : '';
    const rwLine = m.reward.coin && !m.reward.level
      ? `<div class="m-rw">${coinImg()}<span>${fmt(m.reward.coin)} كوينز</span></div>`
      : `<div class="m-rw">${esc(m.label)}</div>`;
    const isChest = m.icon === 'chest';
    const iconHtml = isChest ? boxImg(isReady || isClaimed) : '<span class="emo gift">🎁</span>';
    const lock = (isChest && !isReady) ? `<span class="lock"><i class="fa-solid ${isClaimed ? 'fa-check' : 'fa-lock'}"></i></span>` : '';
    let foot;
    if (isClaimed) foot = `<div class="m-foot"><span><i class="fa-solid fa-circle-check"></i>تم الاستلام</span></div>`;
    else if (isReady) foot = `<button class="btn-claim" onclick="claimMilestone('${m.id}', this)"><i class="fa-solid fa-gift"></i> استلم المكافأة</button>`;
    else foot = `<div class="m-bar"><i style="width:${Math.min(100, (count / need) * 100)}%"></i></div>
                 <div class="m-foot"><span><i class="fa-solid fa-lock"></i>مقفل</span><span>${count}/${need}</span></div>`;
    return `<div class="${cls}">
      <div class="mile-top">
        <div class="mile-ico">${iconHtml}${lock}</div>
        <div>
          <h4>${esc(m.title)}</h4>
          ${sub ? `<div class="m-sub">${sub}</div>` : ''}
          ${rwLine}
        </div>
      </div>
      ${foot}
    </div>`;
  }).join('');
}

function renderLog() {
  const el = $('log-list');
  const items = (cal.log || []).slice().reverse().slice(0, 8);
  if (!user) { el.innerHTML = '<div class="empty">سجّل الدخول لترى مكافآتك</div>'; return; }
  if (!items.length) { el.innerHTML = '<div class="empty">لا توجد مكافآت بعد — سجّل حضورك اليوم!</div>'; return; }
  el.innerHTML = items.map(it => {
    const parts = [];
    if (it.coin) parts.push(`<span class="log-amt">+${fmt(it.coin)} ${coinImg()}</span>`);
    if (it.level) parts.push(`<span class="log-amt">+${fmt(it.level)} <i class="fa-solid fa-ranking-star"></i></span>`);
    if (it.t) parts.push(`<span class="log-amt">${esc(it.t)}</span>`);
    const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(it.d || '');
    const dateTxt = dm ? `${parseInt(dm[3], 10)} ${MONTH_AR[parseInt(dm[2], 10) - 1]}` : '';
    return `<div class="log-item">
      <div class="log-ico"><i class="fa-solid ${it.k === 'daily' ? 'fa-calendar-check' : 'fa-gift'}"></i></div>
      <div class="log-body"><b>${esc(it.n)}</b><small>${dateTxt}</small></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">${parts.join('')}</div>
    </div>`;
  }).join('');
}

// ══════════════ أبطال الشعلة هذا الشهر ══════════════
async function loadHeroes() {
  const el = $('heroes-list');
  const key = monthKey(today.y, today.m);
  let rows = null;

  // 1) استعلام مباشر على مفتاح الشهر داخل JSON
  const r1 = await sbFetch(`/rest/v1/system?select=id,name,avatar_url,days:calendar->${key}&calendar->${key}=not.is.null&limit=300`, { method: 'GET' }, 0);
  if (Array.isArray(r1)) {
    rows = r1.map(r => ({ id: r.id, name: r.name, avatar_url: r.avatar_url, n: Array.isArray(r.days) ? r.days.length : 0 }));
  } else {
    // 2) احتياطي: جلب عمود calendar كاملاً وفرزه هنا
    const r2 = await sbFetch(`/rest/v1/system?select=id,name,avatar_url,calendar&calendar=not.is.null&limit=500`, { method: 'GET' }, 0);
    if (Array.isArray(r2)) {
      rows = r2.map(r => { const c = parseCal(r.calendar); return { id: r.id, name: r.name, avatar_url: r.avatar_url, n: (c[key] || []).length }; });
    }
  }
  if (!rows) { el.innerHTML = '<div class="empty">تعذّر تحميل الأبطال، حاول لاحقاً</div>'; return; }

  rows = rows.filter(r => r.n > 0).sort((a, b) => b.n - a.n || String(a.name).localeCompare(String(b.name)));
  if (!rows.length) { el.innerHTML = '<div class="empty">كن أول بطل في هذا الشهر! 🔥</div>'; return; }

  const rowHtml = (r, i) => {
    const initial = esc((r.name || '?').trim()[0] || '?').toUpperCase();
    const av = r.avatar_url ? `<img src="${esc(r.avatar_url)}" alt="" onerror="this.parentElement.textContent='${initial}'">` : initial;
    const me = user && r.id === user.id;
    const rk = i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1);
    return `<div class="hero-row${me ? ' me' : ''}">
      <div class="hr-rank r${i + 1}">${rk}</div>
      <div class="hr-av">${av}</div>
      <div class="hr-name">${esc(r.name || 'لاعب')}${me ? '<em>أنت</em>' : ''}</div>
      <div class="hr-days"><i class="fa-solid fa-fire"></i>${r.n} ${r.n === 1 ? 'يوم' : r.n <= 10 ? 'أيام' : 'يوماً'}</div>
    </div>`;
  };
  let html = rows.slice(0, 5).map(rowHtml).join('');
  if (user) {
    const idx = rows.findIndex(r => r.id === user.id);
    if (idx >= 5) html += '<div class="empty" style="padding:2px">···</div>' + rowHtml(rows[idx], idx);
  }
  el.innerHTML = html;
}

// ══════════════ تطبيق المكافآت ══════════════
function rollChest() {
  const r = Math.random();
  if (r < 0.5) return { coin: 100 + Math.floor(Math.random() * 201) };            // 100–300 كوين
  if (r < 0.75) return { level: 20 + Math.floor(Math.random() * 41) };            // 20–60 نقطة صدارة
  if (r < 0.9) { const k = TOOL_KEYS[Math.floor(Math.random() * TOOL_KEYS.length)]; return { store: k, uses: 3, name: TOOL_NAMES[k] }; }
  const i = Math.floor(Math.random() * CHAR_KEYS.length);
  return { store: CHAR_KEYS[i], uses: 3, name: 'صديق: ' + CHAR_NAMES[i] };
}

async function addStoreUses(key, n) {
  const row = await sbFetch(`/rest/v1/store?id=eq.${user.id}&select=${key}`, { method: 'GET' });
  if (row && row.__error) return false;
  if (Array.isArray(row) && row[0]) {
    const cur = parseInt(row[0][key]) || 0;
    const r = await sbFetch(`/rest/v1/store?id=eq.${user.id}`, { method: 'PATCH', body: JSON.stringify({ [key]: cur + n }) });
    return !(r && r.__error);
  }
  const r = await sbFetch(`/rest/v1/store`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify({ id: user.id, name: user.name, [key]: n }) });
  return !(r && r.__error);
}

// يحفظ التقويم + الرصيد في طلب واحد؛ لا يغيّر الحالة المحلية إلا عند النجاح
async function commit(newCal, reward) {
  const patch = { calendar: serializeCal(newCal) };
  if (reward.coin) patch.coin = (user.coin || 0) + reward.coin;
  if (reward.level) patch.level = (user.level || 0) + reward.level;
  const r = await sbFetch(`/rest/v1/system?id=eq.${user.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  if (!r || r.__error || (Array.isArray(r) && !r.length)) return false;
  if (reward.store) await addStoreUses(reward.store, reward.uses || 3);
  user = Array.isArray(r) && r[0] ? r[0] : { ...user, ...patch };
  try { localStorage.setItem('genius_user', JSON.stringify(user)); } catch (e) {}
  cal = newCal;
  return true;
}

function serializeCal(c) {
  const out = {};
  Object.keys(c).forEach(k => { if (k !== 'rewards' && k !== 'log') out[k] = c[k]; });
  out.rewards = c.rewards || {};
  out.log = (c.log || []).slice(-LOG_MAX);
  return out;
}
const cloneCal = c => parseCal(JSON.parse(JSON.stringify(c)));
const dateStr = t => `${t.y}-${pad(t.m)}-${pad(t.d)}`;

// ── تسجيل حضور اليوم ──
async function checkIn() {
  if (busy || !user) return;
  busy = true;
  const btn = $('btn-checkin');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري التسجيل...'; }

  today = await getToday();
  const fresh = await fetchUser();
  if (!fresh) { toast('تعذّر الاتصال، حاول مرة أخرى', true); busy = false; renderAll(); return; }
  user = fresh;
  cal = parseCal(user.calendar);

  if (hasDay(cal, today)) { toast('سجّلت حضورك اليوم بالفعل'); busy = false; renderAll(); return; }

  const reward = dayReward(today.d);

  const next = cloneCal(cal);
  const key = monthKey(today.y, today.m);
  next[key] = (next[key] || []).concat(today.d).sort((a, b) => a - b);
  next.log.push({ d: dateStr(today), k: 'daily', n: isChestDay(today.d) ? `صندوق يوم ${today.d}` : `حضور يوم ${today.d}`, coin: reward.coin || 0, level: reward.level || 0 });

  const ok = await commit(next, reward);
  busy = false;
  if (!ok) { toast('تعذّر حفظ التسجيل، حاول مرة أخرى', true); renderAll(); return; }

  renderAll();
  loadHeroes();
  showReward({ title: isChestDay(today.d) ? `🎉 صندوق يوم ${today.d}!` : 'تم تسجيل حضورك!', big: isChestDay(today.d), items: rewardItems(reward) });
}

// ── استلام مكافأة الشهر ──
async function claimMilestone(id, btnEl) {
  if (busy || !user) return;
  const m = MILESTONES.find(x => x.id === id);
  if (!m) return;
  busy = true;
  if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'; }

  today = await getToday();
  const fresh = await fetchUser();
  if (!fresh) { toast('تعذّر الاتصال، حاول مرة أخرى', true); busy = false; renderAll(); return; }
  user = fresh;
  cal = parseCal(user.calendar);

  const key = monthKey(today.y, today.m);
  const claimed = cal.rewards[key] || [];
  if (claimed.includes(id)) { toast('استلمت هذه المكافأة من قبل'); busy = false; renderAll(); return; }
  if (monthDays(cal, today) < milestoneNeed(m, today)) { toast('لم تصل لهذه المكافأة بعد', true); busy = false; renderAll(); return; }

  const reward = m.reward.chest ? rollChest() : { ...m.reward };
  const next = cloneCal(cal);
  next.rewards[key] = claimed.concat(id);
  next.log.push({ d: dateStr(today), k: id, n: m.title, coin: reward.coin || 0, level: reward.level || 0, t: reward.store ? `${reward.name} ×${reward.uses}` : '' });

  const ok = await commit(next, reward);
  busy = false;
  if (!ok) { toast('تعذّر حفظ المكافأة، حاول مرة أخرى', true); renderAll(); return; }

  renderAll();
  showReward({ title: m.title, big: true, items: rewardItems(reward) });
}

function rewardItems(rw) {
  const out = [];
  if (rw.coin) out.push(`<div class="rw-item">+${fmt(rw.coin)} ${coinImg()}<small>كوينز</small></div>`);
  if (rw.level) out.push(`<div class="rw-item">+${fmt(rw.level)} <i class="fa-solid fa-ranking-star"></i><small>نقطة صدارة</small></div>`);
  if (rw.store) out.push(`<div class="rw-item">×${rw.uses || 3}<small>${esc(rw.name || rw.store)}</small></div>`);
  return out.join('');
}

// ══════════════ نافذة المكافأة + قصاصات ══════════════
function showReward({ title, items, big }) {
  $('rw-title').textContent = title;
  $('rw-items').innerHTML = items;
  $('rw-overlay').classList.add('show');
  confetti(big ? 70 : 36);
}
function closeReward() { $('rw-overlay').classList.remove('show'); }
document.addEventListener('DOMContentLoaded', () => {
  $('rw-overlay').addEventListener('click', e => { if (e.target === $('rw-overlay')) closeReward(); });
});

function confetti(n) {
  const colors = ['#ffa43a', '#ff6a2b', '#ffd36b', '#6c4cff', '#22d3ee', '#ff5fa2', '#14a06b'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'confetti';
    p.style.cssText = `left:${Math.random() * 100}vw;width:${5 + Math.random() * 7}px;height:${5 + Math.random() * 9}px;background:${colors[i % colors.length]};border-radius:${Math.random() > .5 ? '50%' : '2px'};--d:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--dl:${(Math.random() * .6).toFixed(2)}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 4000);
  }
}

let _toastT;
function toast(msg, isErr) {
  const t = $('dc-toast');
  t.textContent = msg;
  t.classList.toggle('err', !!isErr);
  t.classList.add('show');
  clearTimeout(_toastT);
  _toastT = setTimeout(() => t.classList.remove('show'), 2800);
}
