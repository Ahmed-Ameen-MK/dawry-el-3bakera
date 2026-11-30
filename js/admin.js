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
  loadAccounts(); loadInbox(); loadChars();
  // إعادة فحص الصلاحية كل 20 ثانية (إذا سُحبت منه الصلاحية يُطرد)
  setInterval(async () => {
    const r = await sbFetch(`/rest/v1/system?id=eq.${ME.id}&select=status`, { method: 'GET' });
    if (Array.isArray(r) && r[0] && r[0].status !== 'admin') location.replace('/404');
  }, 20000);
}

function showSection(sec) {
  document.querySelectorAll('.side-nav .side-link').forEach(b => b.classList.toggle('active', b.dataset.sec === sec));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'sec-' + sec));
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

// ═════════════ 2) الرسائل والتقييمات والمشاركات ═════════════
let CONTACT = [], SHARES = [], inboxTab = 'message';

async function loadInbox() {
  const [c, s] = await Promise.all([
    sbFetch('/rest/v1/contact?select=*&order=created_at.desc&limit=500', { method: 'GET' }),
    sbFetch('/rest/v1/system?web-sharing=not.is.null&select=id,name,level,web-sharing,avatar_url&limit=500', { method: 'GET' })
  ]);
  CONTACT = Array.isArray(c) ? c : [];
  SHARES = Array.isArray(s) ? s.filter(u => String(u['web-sharing'] || '').trim()) : [];
  if (!Array.isArray(c)) $('inbox-list').innerHTML = `<div class="empty">تعذّر تحميل الرسائل — ${esc(errText(c))}</div>`;
  updateInboxCounts();
  if (Array.isArray(c)) renderInbox();
}

function updateInboxCounts() {
  const n = (t) => CONTACT.filter(x => x.type === t).length;
  $('c-message').textContent = n('message'); $('c-review').textContent = n('review');
  $('c-buy-offer').textContent = n('buy-offer'); $('c-shares').textContent = SHARES.length;
  const pending = CONTACT.filter(x => (x.type === 'message' || x.type === 'buy-offer') && !x.reply).length + SHARES.length;
  $('badge-inbox').textContent = pending; $('badge-inbox').hidden = !pending;
}

$('inbox-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.subtab'); if (!b) return;
  inboxTab = b.dataset.t;
  document.querySelectorAll('#inbox-tabs .subtab').forEach(x => x.classList.toggle('active', x === b));
  renderInbox();
});

function starsHtml(n) { n = Number(n) || 0; return `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(Math.max(0, 5 - n))}</span></span>`; }

function renderInbox() {
  $('review-summary').innerHTML = '';
  if (inboxTab === 'shares') return renderShares();
  const items = CONTACT.filter(x => x.type === inboxTab);
  if (inboxTab === 'review' && items.length) {
    const cnt = [0, 0, 0, 0, 0, 0]; let sum = 0;
    items.forEach(r => { const s = Math.min(5, Math.max(0, Number(r.stars) || 0)); cnt[s]++; sum += s; });
    $('review-summary').innerHTML = `<div class="review-summary">
      <div class="avg"><b>${(sum / items.length).toFixed(1)}</b><small>من 5 · ${items.length} تقييم</small></div>
      <div class="bars">${[5, 4, 3, 2, 1].map(s => `<div class="bar-row"><span>${s}★</span><div class="bar"><i style="width:${items.length ? cnt[s] / items.length * 100 : 0}%"></i></div><span>${cnt[s]}</span></div>`).join('')}</div></div>`;
  }
  if (!items.length) { $('inbox-list').innerHTML = '<div class="empty">لا يوجد شيء هنا بعد</div>'; return; }
  $('inbox-list').innerHTML = items.map(m => {
    const canReply = inboxTab !== 'review';
    const reply = m.reply
      ? `<div class="reply-done"><i class="fa-solid fa-reply"></i> ${esc(m.reply)}<small>${m.replied_at ? fmtDate(m.replied_at) : ''}</small></div>` : '';
    const box = canReply ? `<div class="reply-box"><textarea id="rp-${esc(m.id)}" rows="1" placeholder="${m.reply ? 'تعديل الرد…' : 'اكتب ردك…'}"></textarea>
        <button class="abtn primary" data-reply="${esc(m.id)}"><i class="fa-solid fa-paper-plane"></i> ${m.reply ? 'تحديث' : 'إرسال'}</button></div>` : '';
    return `<div class="msg-card">
      <div class="msg-top"><b>${esc(m.sender || 'زائر')}</b>${m.type === 'review' ? starsHtml(m.stars) : ''}
        <small>${fmtDate(m.created_at)}${String(m.sender_id) === 'guest' ? ' · زائر' : ''}</small></div>
      <div class="msg-body">${esc(m.content) || '<small style="color:var(--ink3)">— بدون تعليق —</small>'}</div>
      ${reply}${box}
      <div class="msg-actions"><button class="abtn ghost" data-del="${esc(m.id)}"><i class="fa-solid fa-trash"></i> حذف</button></div>
    </div>`;
  }).join('');
}

$('inbox-list').addEventListener('click', async (e) => {
  const rb = e.target.closest('[data-reply]');
  if (rb) {
    const id = rb.dataset.reply, ta = $('rp-' + id), text = ta.value.trim();
    if (!text) return toast('اكتب الرد أولاً', true);
    rb.disabled = true;
    const res = await sbFetch(`/rest/v1/contact?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ reply: text, replied_at: new Date().toISOString() }) });
    rb.disabled = false;
    if (!Array.isArray(res)) return toast('فشل الإرسال: ' + errText(res), true);
    const row = CONTACT.find(x => String(x.id) === String(id)); if (row) { row.reply = text; row.replied_at = new Date().toISOString(); }
    updateInboxCounts(); renderInbox(); return toast('تم إرسال الرد');
  }
  const db = e.target.closest('[data-del]');
  if (db) {
    if (!confirm('حذف هذه الرسالة نهائياً؟')) return;
    const id = db.dataset.del;
    const res = await sbFetch(`/rest/v1/contact?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res && res.__error) return toast('فشل الحذف: ' + errText(res), true);
    CONTACT = CONTACT.filter(x => String(x.id) !== String(id)); updateInboxCounts(); renderInbox(); toast('تم الحذف');
  }
});

function renderShares() {
  if (!SHARES.length) { $('inbox-list').innerHTML = '<div class="empty">لا توجد مشاركات قنوات بانتظار المراجعة</div>'; return; }
  $('inbox-list').innerHTML = SHARES.map(u => {
    const link = String(u['web-sharing']).trim();
    const safe = /^https?:\/\//i.test(link) ? link : '#';
    return `<div class="msg-card">
      <div class="msg-top"><b>${esc(u.name || 'لاعب')}</b><small>نقاطه الحالية: ${u.level || 0}</small></div>
      <div>شارك الموقع على قناته:</div>
      <a class="share-link" href="${esc(safe)}" target="_blank" rel="noopener noreferrer nofollow">${esc(link)}</a>
      <div class="share-actions">
        <input type="number" id="sp-${esc(u.id)}" min="50" max="450" step="10" value="50" title="النقاط (50 ~ 450)">
        <button class="abtn ok" data-share-ok="${esc(u.id)}"><i class="fa-solid fa-gift"></i> قبول ومنح النقاط</button>
        <button class="abtn danger" data-share-no="${esc(u.id)}"><i class="fa-solid fa-xmark"></i> رفض</button>
      </div></div>`;
  }).join('');
}

async function clearShare(id) { return sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ 'web-sharing': '' }) }); }

document.addEventListener('click', async (e) => {
  const ok = e.target.closest('[data-share-ok]'), no = e.target.closest('[data-share-no]');
  if (!ok && !no) return;
  const id = (ok || no).dataset.shareOk || (ok || no).dataset.shareNo;
  if (no) {
    if (!confirm('رفض هذه المشاركة؟')) return;
    const r = await clearShare(id); if (!Array.isArray(r)) return toast('فشل: ' + errText(r), true);
  } else {
    const pts = Math.min(450, Math.max(50, parseInt($('sp-' + id).value) || 50));
    if (!confirm(`منح ${pts} نقطة صدارة؟`)) return;
    const cur = await sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(id)}&select=level`, { method: 'GET' });
    const lvl = (cur && cur[0] && parseInt(cur[0].level)) || 0;
    const res = await sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ level: lvl + pts, 'web-sharing': '' }) });
    if (!Array.isArray(res)) return toast('فشل: ' + errText(res), true);
    const a = ACC.find(x => String(x.id) === String(id)); if (a) { a.level = lvl + pts; renderAccounts(); }
  }
  SHARES = SHARES.filter(u => String(u.id) !== String(id));
  updateInboxCounts(); renderInbox(); toast(ok ? 'تم منح النقاط' : 'تم الرفض');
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
