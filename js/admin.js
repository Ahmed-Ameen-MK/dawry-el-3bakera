// ══ admin.js — لوحة الإدارة ══
// يعتمد على core.js (sbFetch, normalizeImg, splitList ...)
// ملاحظة أمان: التحقق هنا من جهة المتصفح فقط — انظر README لتفعيل RLS في Supabase.

let ME = null;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => { try { return new Date(d).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };

function toast(msg, err) {
  const t = $('a-toast');
  t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3200);
}
function errText(res) {
  const m = (res && (res.message || res.hint || res.details)) || 'خطأ غير معروف';
  return /column|relation|does not exist|schema cache/i.test(m)
    ? m + ' — شغّل ملف supabase-setup.sql أولاً' : m;
}

// ───────────── البوابة: أدمن مسجّل الدخول فقط ─────────────
(async function gate() {
  const notFound = () => location.replace('/404');
  let u = null;
  try { u = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
  if (!u || !u.id) return notFound();
  const r = await sbFetch(`/rest/v1/system?id=eq.${u.id}&select=id,name,status`, { method: 'GET' });
  if (!Array.isArray(r) || !r[0] || r[0].status !== 'admin') return notFound();
  ME = r[0];
  $('me-name').textContent = ME.name || '';
  document.documentElement.classList.add('admin-ok');
  initAdmin();
})();

function initAdmin() {
  document.querySelectorAll('.side-nav .side-link').forEach(b => b.addEventListener('click', () => showSection(b.dataset.sec)));
  loadAccounts().then(() => renderInbox()); loadInbox(); loadNews(); loadChars();
  // تحديث الرسائل (علامات القراءة والرسائل الجديدة) كل 15 ثانية
  setInterval(() => { if (!document.hidden) loadInbox(true); }, 15000);
  // إعادة فحص الصلاحية كل 20 ثانية (إذا سُحبت منه الصلاحية يُطرد)
  setInterval(async () => {
    const r = await sbFetch(`/rest/v1/system?id=eq.${ME.id}&select=status`, { method: 'GET' });
    if (Array.isArray(r) && r[0] && r[0].status !== 'admin') location.replace('/404');
  }, 20000);
}

let CUR_SEC = 'accounts';
function showSection(sec) {
  CUR_SEC = sec;
  document.querySelectorAll('.side-nav .side-link').forEach(b => b.classList.toggle('active', b.dataset.sec === sec));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'sec-' + sec));
  if (sec === 'inbox') inboxOpened();
  window.scrollTo(0, 0);
}

// ═════════════ 1) الحسابات ═════════════
let ACC = [];
const SEL = new Set();

async function loadAccounts() {
  const rows = await sbFetch('/rest/v1/system?select=id,name,email,country,level,coin,status,avatar_url&order=level.desc.nullslast&limit=2000', { method: 'GET' });
  if (!Array.isArray(rows)) {
    $('acc-list').innerHTML = `<div class="empty">تعذّر تحميل الحسابات — ${esc(errText(rows))}</div>`; return;
  }
  ACC = rows.map(r => ({ ...r, status: r.status || 'user' }));
  renderAccounts();
}

function accFiltered() {
  const q = $('acc-search').value.trim().toLowerCase();
  if (!q) return ACC;
  return ACC.filter(a => [a.name, a.email, a.country].some(v => String(v || '').toLowerCase().includes(q)));
}

function renderAccounts() {
  const list = accFiltered();
  const stat = (n, l) => `<div class="stat-pill"><b>${n}</b><span>${l}</span></div>`;
  $('acc-stats').innerHTML = stat(ACC.length, 'حساب') + stat(ACC.filter(a => a.status === 'admin').length, 'أدمن') + stat(ACC.filter(a => a.status === 'blocked').length, 'محظور');
  if (!list.length) { $('acc-list').innerHTML = '<div class="empty">لا توجد نتائج</div>'; updateBulk(); return; }
  const stLabel = { user: 'مستخدم', admin: 'أدمن', blocked: 'محظور' };
  $('acc-list').innerHTML = list.map(a => {
    const rank = ACC.indexOf(a) + 1;
    const rk = rank <= 3 ? `<i class="fa-solid fa-medal"></i>` : rank;
    const init = esc((a.name || '?')[0].toUpperCase());
    const av = a.avatar_url ? `<img src="${esc(a.avatar_url)}" alt="" onerror="this.parentElement.textContent='${init}'">` : init;
    const me = a.id === ME.id ? ' <small>(أنت)</small>' : '';
    return `<div class="row${SEL.has(String(a.id)) ? ' sel' : ''}" data-id="${esc(a.id)}">
      <input type="checkbox" ${SEL.has(String(a.id)) ? 'checked' : ''}>
      <div class="rk t${rank}">${rk}</div>
      <div class="av">${av}</div>
      <div class="who"><b>${esc(a.name || 'لاعب')}${me}</b><small>${esc(a.email || '')} ${a.country ? '· ' + esc(a.country) : ''}</small></div>
      <div class="pts">${a.level || 0} <small>نقطة</small></div>
      <span class="st ${a.status}">${stLabel[a.status] || esc(a.status)}</span>
    </div>`;
  }).join('');
  updateBulk();
}

function updateBulk() {
  $('sel-count').textContent = SEL.size;
  $('bulkbar').hidden = SEL.size === 0;
  const vis = accFiltered();
  $('acc-all').checked = vis.length > 0 && vis.every(a => SEL.has(String(a.id)));
}

$('acc-list').addEventListener('click', (e) => {
  const row = e.target.closest('.row'); if (!row) return;
  const id = row.dataset.id;
  SEL.has(id) ? SEL.delete(id) : SEL.add(id);
  row.classList.toggle('sel', SEL.has(id));
  row.querySelector('input').checked = SEL.has(id);
  updateBulk();
});
$('acc-search').addEventListener('input', renderAccounts);
$('acc-all').addEventListener('change', (e) => {
  accFiltered().forEach(a => e.target.checked ? SEL.add(String(a.id)) : SEL.delete(String(a.id)));
  renderAccounts();
});
$('clear-sel').addEventListener('click', () => { SEL.clear(); renderAccounts(); });

$('bulkbar').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-act]'); if (!btn) return;
  const act = btn.dataset.act;                       // blocked | user | admin
  let ids = [...SEL];
  if (act !== 'admin' && ids.includes(String(ME.id))) {
    ids = ids.filter(i => i !== String(ME.id));
    toast('لا يمكنك حظر نفسك أو سحب صلاحيتك — تم استثناء حسابك', true);
  }
  if (!ids.length) return;
  const label = { blocked: 'حظر', user: 'تحويل إلى مستخدم عادي (رفع الحظر)', admin: 'ترقية إلى أدمن' }[act];
  if (!confirm(`تأكيد: ${label} لعدد ${ids.length} حساب؟`)) return;
  btn.disabled = true;
  const inList = ids.map(i => `"${i}"`).join(',');
  const res = await sbFetch(`/rest/v1/system?id=in.(${inList})`, { method: 'PATCH', body: JSON.stringify({ status: act }) });
  btn.disabled = false;
  if (!Array.isArray(res)) return toast('فشل التنفيذ: ' + errText(res), true);
  ACC.forEach(a => { if (ids.includes(String(a.id))) a.status = act; });
  ids.forEach(i => SEL.delete(i));
  renderAccounts();
  toast(`تم: ${label} (${res.length})`);
});

// ═════════════ 2) الرسائل (جدول contact) ═════════════
// الأعمدة: id · from · to · type(message|rating|web-sharing|purchase-offer) · content · created_at · read(null|'seen')
// message: دردشة بين المستخدم والإدارة (from/to = بريد المستخدم أو admin)
// rating: content = 5 أو 4 أو 3 أو 2 أو 1  ·  web-sharing: content = رابط القناة (read=null ← بانتظار المراجعة)
const ADMIN = 'admin';
let CONTACT = [], inboxTab = 'chats', activePeer = null, chatQuery = '';
const enc = encodeURIComponent;

async function loadInbox(silent) {
  const c = await sbFetch('/rest/v1/contact?select=*&order=created_at.desc&limit=1500', { method: 'GET' });
  if (!Array.isArray(c)) {
    if (!silent) $('chat-list').innerHTML = `<div class="empty">تعذّر تحميل الرسائل — ${esc(errText(c))}</div>`;
    return;
  }
  CONTACT = c;
  updateInboxCounts(); renderInbox();
  if (activePeer && CUR_SEC === 'inbox' && inboxTab === 'chats' && !document.hidden) markSeen(activePeer);
}

const isIncoming = (m) => m.to === ADMIN && !m.read;
function updateInboxCounts() {
  const un = (t) => CONTACT.filter(x => x.type === t && isIncoming(x)).length;
  const tot = (t) => CONTACT.filter(x => x.type === t).length;
  const set = (id, n, hot) => { const e = $(id); e.textContent = n; e.classList.toggle('hot', !!hot && n > 0); };
  set('c-chats', un('message'), true); set('c-rating', tot('rating')); set('c-purchase-offer', tot('purchase-offer'));
  set('c-web-sharing', un('web-sharing'), true);
  const pending = un('message') + un('rating') + un('purchase-offer') + un('web-sharing');
  $('badge-inbox').textContent = pending; $('badge-inbox').hidden = !pending;
}

function inboxOpened() {
  if (inboxTab === 'rating' || inboxTab === 'purchase-offer') markTypeSeen(inboxTab);
  if (activePeer && inboxTab === 'chats') markSeen(activePeer);
}

// التقييمات وعروض الشراء: تُعدّ مقروءة بمجرد فتح تبويبها
function markTypeSeen(type) {
  const un = CONTACT.filter(x => x.type === type && isIncoming(x));
  if (!un.length) return;
  un.forEach(x => x.read = 'seen'); updateInboxCounts();
  sbFetch(`/rest/v1/contact?type=eq.${type}&to=eq.${ADMIN}&read=is.null`, { method: 'PATCH', body: JSON.stringify({ read: 'seen' }) });
}
// رسائل مستخدم: تُقرأ عند فتح محادثته (تتحول علامته إلى ✓✓ خضراء عند المستخدم/الأدمن)
function markSeen(peer) {
  const un = CONTACT.filter(x => x.type === 'message' && x.from === peer && isIncoming(x));
  if (!un.length) return;
  un.forEach(x => x.read = 'seen'); updateInboxCounts(); renderChats(true);
  sbFetch(`/rest/v1/contact?type=eq.message&from=eq.${enc(peer)}&to=eq.${ADMIN}&read=is.null`, { method: 'PATCH', body: JSON.stringify({ read: 'seen' }) });
}

$('inbox-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.subtab'); if (!b) return;
  inboxTab = b.dataset.t;
  document.querySelectorAll('#inbox-tabs .subtab').forEach(x => x.classList.toggle('active', x === b));
  renderInbox(); inboxOpened();
});

function starsHtml(n) { n = Number(n) || 0; return `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(Math.max(0, 5 - n))}</span></span>`; }
const parseRating = (c) => { const n = parseInt(String(c || '').trim(), 10); return { stars: n >= 1 && n <= 5 ? n : 0, text: '' }; };
const accOf = (email) => ACC.find(a => a.email === email);
const nameOf = (email) => email === 'guest' ? 'زائر' : ((accOf(email) || {}).name || email);

function renderInbox() {
  const chats = inboxTab === 'chats';
  $('chat-view').hidden = !chats; $('inbox-list').hidden = chats; $('review-summary').innerHTML = '';
  if (chats) return renderChats();
  if (inboxTab === 'web-sharing') return renderShares();
  const items = CONTACT.filter(x => x.type === inboxTab);
  if (inboxTab === 'rating' && items.length) {
    const cnt = [0, 0, 0, 0, 0, 0]; let sum = 0;
    items.forEach(r => { const s = parseRating(r.content).stars; cnt[s]++; sum += s; });
    $('review-summary').innerHTML = `<div class="review-summary">
      <div class="avg"><b>${(sum / items.length).toFixed(1)}</b><small>من 5 · ${items.length} تقييم</small></div>
      <div class="bars">${[5, 4, 3, 2, 1].map(s => `<div class="bar-row"><span>${s}★</span><div class="bar"><i style="width:${cnt[s] / items.length * 100}%"></i></div><span>${cnt[s]}</span></div>`).join('')}</div></div>`;
  }
  if (!items.length) { $('inbox-list').innerHTML = '<div class="empty">لا يوجد شيء هنا بعد</div>'; return; }
  $('inbox-list').innerHTML = items.map(m => {
    const r = inboxTab === 'rating' ? parseRating(m.content) : null;
    const body = r ? r.text : m.content;
    const canChat = m.from !== 'guest';
    return `<div class="msg-card">
      <div class="msg-top"><b>${esc(nameOf(m.from))}</b>${r ? starsHtml(r.stars) : ''}
        <small>${fmtDate(m.created_at)}</small></div>
      <div class="msg-meta">${esc(m.from === 'guest' ? 'زائر بلا حساب' : m.from)}</div>
      <div class="msg-body">${esc(body) || (r ? '' : '<small style="color:var(--ink3)">—</small>')}</div>
      <div class="msg-actions">
        ${canChat ? `<button class="abtn primary" data-chat="${esc(enc(m.from))}"><i class="fa-solid fa-comments"></i> مراسلته</button>` : ''}
        <button class="abtn ghost" data-del="${esc(m.id)}"><i class="fa-solid fa-trash"></i> حذف</button></div>
    </div>`;
  }).join('');
}

// ───── الدردشات ─────
function buildConvs() {
  const map = new Map();
  CONTACT.filter(m => m.type === 'message').forEach(m => {
    const peer = m.from === ADMIN ? m.to : m.from;
    let c = map.get(peer); if (!c) { c = { peer, msgs: [], unread: 0 }; map.set(peer, c); }
    c.msgs.push(m); if (isIncoming(m)) c.unread++;
  });
  map.forEach(c => { c.msgs.sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.id - b.id); c.last = c.msgs[c.msgs.length - 1]; });
  return [...map.values()].sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
}
const avatarOf = (email) => {
  const a = accOf(email), init = esc(((a && a.name) || email || '?')[0].toUpperCase());
  return a && a.avatar_url ? `<img src="${esc(a.avatar_url)}" alt="" onerror="this.parentElement.textContent='${init}'">` : (email === 'guest' ? '<i class="fa-solid fa-user-secret"></i>' : init);
};
const tick = (m) => `<span class="tick${m.read ? ' on' : ''}" title="${m.read ? 'تمت القراءة' : 'لم تُقرأ بعد'}"><i class="fa-solid ${m.read ? 'fa-check-double' : 'fa-check'}"></i></span>`;
const fmtShort = (d) => { try { return new Date(d).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };

function renderChats(keepInput) {
  const q = chatQuery.trim().toLowerCase();
  const convs = buildConvs();
  const shown = convs.filter(c => !q || [nameOf(c.peer), c.peer].some(v => String(v).toLowerCase().includes(q)));
  let html = shown.map(c => `<button class="chat-item${c.peer === activePeer ? ' active' : ''}" data-peer="${esc(enc(c.peer))}">
      <span class="av">${avatarOf(c.peer)}</span>
      <span class="ci-body"><b>${esc(nameOf(c.peer))}</b>
        <small>${c.last.from === ADMIN ? 'أنت: ' : ''}${esc(String(c.last.content).slice(0, 60))}</small></span>
      <span class="ci-side"><small>${fmtShort(c.last.created_at)}</small>${c.unread ? `<em class="side-badge">${c.unread}</em>` : ''}</span>
    </button>`).join('');
  if (q) {
    const have = new Set(convs.map(c => c.peer));
    const more = ACC.filter(a => a.email && !have.has(a.email) && [a.name, a.email].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 15);
    if (more.length) html += `<div class="chat-sep">بدء محادثة جديدة</div>` + more.map(a => `<button class="chat-item" data-peer="${esc(enc(a.email))}">
        <span class="av">${avatarOf(a.email)}</span><span class="ci-body"><b>${esc(a.name || 'لاعب')}</b><small>${esc(a.email)}</small></span>
        <span class="ci-side"><i class="fa-solid fa-plus"></i></span></button>`).join('');
  }
  if (!html) html = `<div class="empty small">${q ? 'لا نتائج' : 'لا توجد محادثات — ابحث عن مستخدم لبدء محادثة'}</div>`;
  $('chat-list').innerHTML = html;

  const wrap = $('chat-view');
  wrap.classList.toggle('thread-open', !!activePeer);
  if (!activePeer) { $('chat-main').classList.add('idle'); $('chat-thread').innerHTML = ''; return; }
  $('chat-main').classList.remove('idle');
  const conv = convs.find(c => c.peer === activePeer);
  const msgs = conv ? conv.msgs : [];
  const guest = activePeer === 'guest', a = accOf(activePeer);
  $('chat-head-av').innerHTML = avatarOf(activePeer);
  $('chat-head-name').textContent = nameOf(activePeer);
  $('chat-head-sub').textContent = guest ? 'زائر بلا حساب — لا يمكن الرد عليه' : activePeer;
  $('chat-composer').hidden = guest;
  const box = $('chat-thread');
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.innerHTML = msgs.length ? msgs.map(m => `<div class="bubble ${m.from === ADMIN ? 'me' : 'them'}">
      <div class="b-text">${esc(m.content)}</div>
      <div class="b-meta"><span>${fmtShort(m.created_at)}</span>${tick(m)}
        <button class="b-del" data-del="${esc(m.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button></div>
    </div>`).join('') : '<div class="empty small">لا توجد رسائل بعد — اكتب أول رسالة</div>';
  if (!keepInput || atBottom) box.scrollTop = box.scrollHeight;
}

function openChat(peer) {
  activePeer = peer; renderChats();
  markSeen(peer);
  const box = $('chat-thread'); box.scrollTop = box.scrollHeight;
  if (window.innerWidth > 900) $('chat-input').focus();
}
$('chat-list').addEventListener('click', (e) => { const b = e.target.closest('[data-peer]'); if (b) openChat(decodeURIComponent(b.dataset.peer)); });
$('chat-search').addEventListener('input', (e) => { chatQuery = e.target.value; renderChats(true); });
$('chat-back').addEventListener('click', () => { activePeer = null; renderChats(); });

$('chat-composer').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ta = $('chat-input'), text = ta.value.trim();
  if (!text || !activePeer || activePeer === 'guest') return;
  const btn = $('chat-send'); btn.disabled = true;
  const res = await sbFetch('/rest/v1/contact', { method: 'POST', body: JSON.stringify({ from: ADMIN, to: activePeer, type: 'message', content: text }) });
  btn.disabled = false;
  if (!Array.isArray(res) || !res[0]) return toast('فشل الإرسال: ' + errText(res), true);
  CONTACT.unshift(res[0]); ta.value = ''; ta.style.height = '';
  updateInboxCounts(); renderChats();
});
$('chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 900) { e.preventDefault(); $('chat-composer').requestSubmit(); } });
$('chat-input').addEventListener('input', (e) => { const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 130) + 'px'; });

// ───── حذف رسالة / فتح محادثة من بطاقة ─────
document.addEventListener('click', async (e) => {
  const cb = e.target.closest('[data-chat]');
  if (cb) {
    inboxTab = 'chats';
    document.querySelectorAll('#inbox-tabs .subtab').forEach(x => x.classList.toggle('active', x.dataset.t === 'chats'));
    renderInbox(); return openChat(decodeURIComponent(cb.dataset.chat));
  }
  const db = e.target.closest('[data-del]');
  if (db) {
    if (!confirm('حذف هذه الرسالة نهائياً؟')) return;
    const id = db.dataset.del;
    const res = await sbFetch(`/rest/v1/contact?id=eq.${enc(id)}`, { method: 'DELETE' });
    if (res && res.__error) return toast('فشل الحذف: ' + errText(res), true);
    CONTACT = CONTACT.filter(x => String(x.id) !== String(id)); updateInboxCounts(); renderInbox(); toast('تم الحذف');
  }
});

// ───── مشاركات القنوات (web-sharing) ─────
function renderShares() {
  const items = CONTACT.filter(x => x.type === 'web-sharing');
  if (!items.length) { $('inbox-list').innerHTML = '<div class="empty">لا توجد مشاركات قنوات</div>'; return; }
  $('inbox-list').innerHTML = items.map(m => {
    const link = String(m.content || '').trim(), safe = /^https?:\/\//i.test(link) ? link : '#';
    const pending = !m.read;
    return `<div class="msg-card${pending ? '' : ' done'}">
      <div class="msg-top"><b>${esc(nameOf(m.from))}</b><small>${fmtDate(m.created_at)}</small>
        ${pending ? '' : '<span class="st user">تمت المراجعة</span>'}</div>
      <div>شارك الموقع على قناته:</div>
      <a class="share-link" href="${esc(safe)}" target="_blank" rel="noopener noreferrer nofollow">${esc(link)}</a>
      <div class="share-actions">
        ${pending ? `<input type="number" id="sp-${esc(m.id)}" min="50" max="450" step="10" value="50" title="النقاط (50 ~ 450)">
        <button class="abtn ok" data-share-ok="${esc(m.id)}"><i class="fa-solid fa-gift"></i> قبول ومنح النقاط</button>
        <button class="abtn danger" data-share-no="${esc(m.id)}"><i class="fa-solid fa-xmark"></i> رفض</button>` : ''}
        <button class="abtn ghost" data-del="${esc(m.id)}"><i class="fa-solid fa-trash"></i> حذف</button>
      </div></div>`;
  }).join('');
}

async function sendAdminMsg(to, content) {
  const r = await sbFetch('/rest/v1/contact', { method: 'POST', body: JSON.stringify({ from: ADMIN, to, type: 'message', content }) });
  if (Array.isArray(r) && r[0]) CONTACT.unshift(r[0]);
}

document.addEventListener('click', async (e) => {
  const ok = e.target.closest('[data-share-ok]'), no = e.target.closest('[data-share-no]');
  if (!ok && !no) return;
  const id = (ok || no).dataset.shareOk || (ok || no).dataset.shareNo;
  const row = CONTACT.find(x => String(x.id) === String(id)); if (!row) return;
  const btn = ok || no;
  if (no) {
    if (!confirm('رفض هذه المشاركة؟')) return;
    btn.disabled = true;
    const r = await sbFetch(`/rest/v1/contact?id=eq.${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ read: 'seen' }) });
    if (!Array.isArray(r)) { btn.disabled = false; return toast('فشل: ' + errText(r), true); }
    row.read = 'seen';
    await sendAdminMsg(row.from, 'نأسف، لم تُقبل مشاركتك للموقع على قناتك هذه المرة. تأكد أن الرابط صحيح وأن المشاركة ظاهرة للعامة ثم أعد المحاولة.');
  } else {
    const pts = Math.min(450, Math.max(50, parseInt($('sp-' + id).value) || 50));
    if (!confirm(`منح ${pts} نقطة صدارة؟`)) return;
    btn.disabled = true;
    const cur = await sbFetch(`/rest/v1/system?email=eq.${enc(row.from)}&select=id,level`, { method: 'GET' });
    if (!Array.isArray(cur) || !cur[0]) { btn.disabled = false; return toast('لم يُعثر على حساب بهذا البريد', true); }
    const lvl = parseInt(cur[0].level) || 0;
    const res = await sbFetch(`/rest/v1/system?id=eq.${enc(cur[0].id)}`, { method: 'PATCH', body: JSON.stringify({ level: lvl + pts }) });
    if (!Array.isArray(res)) { btn.disabled = false; return toast('فشل: ' + errText(res), true); }
    await sbFetch(`/rest/v1/contact?id=eq.${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ read: 'seen' }) });
    row.read = 'seen';
    const a = accOf(row.from); if (a) { a.level = lvl + pts; renderAccounts(); }
    await sendAdminMsg(row.from, `🎁 تمت الموافقة على مشاركتك للموقع على قناتك! أُضيفت ${pts} نقطة إلى رصيدك. شكراً لدعمك.`);
  }
  updateInboxCounts(); renderInbox(); toast(ok ? 'تم منح النقاط وإبلاغ المستخدم' : 'تم الرفض وإبلاغ المستخدم');
});

// ═════════════ 2-ب) الأخبار (جدول news: id · created_at · content) ═════════════
let NEWS = [], editingNews = null;

async function loadNews() {
  const rows = await sbFetch('/rest/v1/news?select=*&order=created_at.desc&limit=500', { method: 'GET' });
  if (!Array.isArray(rows)) { $('news-list').innerHTML = `<div class="empty">تعذّر تحميل الأخبار — ${esc(errText(rows))}</div>`; return; }
  NEWS = rows; renderNews();
}
function renderNews() {
  $('news-count').textContent = NEWS.length;
  if (!NEWS.length) { $('news-list').innerHTML = '<div class="empty">لا توجد أخبار — أضف أول خبر</div>'; return; }
  $('news-list').innerHTML = NEWS.map(n => `<div class="msg-card news-card">
      <div class="msg-body">${esc(n.content)}</div>
      <div class="msg-top"><small>${fmtDate(n.created_at)}</small></div>
      <div class="msg-actions">
        <button class="abtn primary" data-nedit="${esc(n.id)}"><i class="fa-solid fa-pen"></i> تعديل</button>
        <button class="abtn ghost" data-ndel="${esc(n.id)}"><i class="fa-solid fa-trash"></i> حذف</button></div>
    </div>`).join('');
}
function openNewsForm(row) {
  editingNews = row ? row.id : null;
  $('news-form').hidden = false;
  $('news-form-title').textContent = row ? 'تعديل الخبر' : 'إضافة خبر';
  $('n-content').value = row ? row.content || '' : '';
  $('n-content').focus(); $('news-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('new-news').addEventListener('click', () => openNewsForm(null));
$('news-cancel').addEventListener('click', () => { $('news-form').hidden = true; editingNews = null; });
$('news-list').addEventListener('click', async (e) => {
  const eb = e.target.closest('[data-nedit]'), db = e.target.closest('[data-ndel]');
  if (eb) return openNewsForm(NEWS.find(n => String(n.id) === eb.dataset.nedit));
  if (db) {
    if (!confirm('حذف هذا الخبر نهائياً؟ سيختفي من شريط الأخبار.')) return;
    const res = await sbFetch(`/rest/v1/news?id=eq.${enc(db.dataset.ndel)}`, { method: 'DELETE' });
    if (res && res.__error) return toast('فشل الحذف: ' + errText(res), true);
    NEWS = NEWS.filter(n => String(n.id) !== db.dataset.ndel); renderNews(); toast('تم الحذف');
  }
});
$('news-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const content = $('n-content').value.trim();
  if (!content) return toast('اكتب نص الخبر', true);
  const btn = $('news-save'); btn.disabled = true;
  const res = editingNews
    ? await sbFetch(`/rest/v1/news?id=eq.${enc(editingNews)}`, { method: 'PATCH', body: JSON.stringify({ content }) })
    : await sbFetch('/rest/v1/news', { method: 'POST', body: JSON.stringify({ content }) });
  btn.disabled = false;
  if (!Array.isArray(res)) return toast('فشل الحفظ: ' + errText(res), true);
  $('news-form').hidden = true; editingNews = null;
  await loadNews(); toast('تم حفظ الخبر');
});

// ═════════════ 3) الشخصيات ═════════════
let CHARS_ADMIN = [], editingId = null;

async function loadChars() {
  const rows = await sbFetch('/rest/v1/characters?select=*&order=id.asc', { method: 'GET' });
  if (!Array.isArray(rows)) { $('char-list').innerHTML = `<div class="empty">تعذّر تحميل الشخصيات — ${esc(errText(rows))}</div>`; return; }
  CHARS_ADMIN = rows; renderChars();
}

function renderChars() {
  if (!CHARS_ADMIN.length) { $('char-list').innerHTML = '<div class="empty">لا توجد شخصيات — أضف أول شخصية</div>'; return; }
  $('char-list').innerHTML = CHARS_ADMIN.map(r => {
    const c = normalizeChar(r);
    const img = c.img ? `<img src="${esc(c.img)}" alt="" onerror="this.style.visibility='hidden'">` : '<img alt="" style="visibility:hidden">';
    return `<div class="char-card">
      <div class="char-head">${img}<div><b>${esc(c.name)}</b><small>${esc(c.key)}</small></div></div>
      <div class="char-desc">${esc(c.desc)}</div>
      <div class="metrics"><span><b>${Math.round(c.correctRate * 100)}%</b>الإجابة</span><span><b>${c.thinkTime / 1000}ث</b>التفكير</span><span><b>${c.price}</b>السعر</span></div>
      <div class="tags">${c.features.map(f => `<span class="tag">${esc(f)}</span>`).join('')}${c.words.slice(0, 8).map(w => `<span class="tag w">${esc(w)}</span>`).join('')}${c.words.length > 8 ? `<span class="tag w">+${c.words.length - 8}</span>` : ''}</div>
      <div class="char-actions"><button class="abtn primary" data-edit="${esc(r.id)}"><i class="fa-solid fa-pen"></i> تعديل</button>
        <button class="abtn ghost" data-delchar="${esc(r.id)}"><i class="fa-solid fa-trash"></i> حذف</button></div>
    </div>`;
  }).join('');
}

function openForm(row) {
  editingId = row ? row.id : null;
  $('char-form').hidden = false;
  $('char-form-title').textContent = row ? 'تعديل: ' + row.name : 'إضافة شخصية';
  $('f-name').value = row ? row.name || '' : '';
  $('f-period').value = row ? row.period ?? 5 : 5;
  $('f-correct').value = row ? row.correct ?? 50 : 50;
  $('f-price').value = row ? row.price ?? 3 : 3;
  $('f-desc').value = row ? row.description || '' : '';
  $('f-words').value = row ? row.words || '' : '';
  $('f-image').value = row ? row.image || '' : '';
  $('f-features').value = row ? row.features || '' : '';
  updatePreview(); $('char-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function updatePreview() { const u = normalizeImg($('f-image').value); $('f-preview').src = u; }
$('f-image').addEventListener('input', updatePreview);
$('new-char').addEventListener('click', () => openForm(null));
$('char-cancel').addEventListener('click', () => { $('char-form').hidden = true; editingId = null; });

$('char-list').addEventListener('click', async (e) => {
  const eb = e.target.closest('[data-edit]'), db = e.target.closest('[data-delchar]');
  if (eb) return openForm(CHARS_ADMIN.find(r => String(r.id) === eb.dataset.edit));
  if (db) {
    const r = CHARS_ADMIN.find(x => String(x.id) === db.dataset.delchar);
    if (!confirm(`حذف الشخصية «${r.name}» نهائياً؟ سيختفي من المتجر والمباريات.`)) return;
    const res = await sbFetch(`/rest/v1/characters?id=eq.${r.id}`, { method: 'DELETE' });
    if (res && res.__error) return toast('فشل الحذف: ' + errText(res), true);
    CHARS_ADMIN = CHARS_ADMIN.filter(x => x.id !== r.id); renderChars(); toast('تم الحذف');
  }
});

$('char-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('f-name').value.trim();
  if (!name) return toast('اكتب اسم الشخصية', true);
  const clean = (s) => splitList(s).join(',');
  const body = {
    name,
    description: $('f-desc').value.trim(),
    period: Math.max(0, parseInt($('f-period').value) || 0),
    correct: Math.min(100, Math.max(0, parseInt($('f-correct').value) || 0)),
    price: Math.max(0, parseInt($('f-price').value) || 0),
    words: clean($('f-words').value),
    image: $('f-image').value.trim(),
    features: clean($('f-features').value)
  };
  const btn = $('char-save'); btn.disabled = true;
  let res;
  if (editingId) res = await sbFetch(`/rest/v1/characters?id=eq.${editingId}`, { method: 'PATCH', body: JSON.stringify(body) });
  else {
    const key = 'c' + Date.now().toString(36);
    res = await sbFetch('/rest/v1/characters', { method: 'POST', body: JSON.stringify({ ...body, key }) });
    if (Array.isArray(res)) {
      // أنشئ عموداً باسم الشخصية في جدول store لتسجيل عدد ممتلكيها
      const col = await sbFetch('/rest/v1/rpc/add_store_column', { method: 'POST', body: JSON.stringify({ col_name: key }) });
      if (col && col.__error) toast('حُفظت الشخصية لكن فشل إنشاء عمود store: ' + errText(col), true);
    }
  }
  btn.disabled = false;
  if (!Array.isArray(res)) return toast('فشل الحفظ: ' + errText(res), true);
  $('char-form').hidden = true; editingId = null;
  await loadChars(); toast('تم حفظ الشخصية');
});
