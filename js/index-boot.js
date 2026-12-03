// index-boot.js — رسائل الإدارة (زر الرسائل في الشريط العلوي) + شريط الأخبار
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const fmtMsgDate = d => { try { return new Date(d).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };

// ═════════ الرسائل: من admin إلى بريدي ═════════
function myAdminMsgsPath(extra) {
  return `/rest/v1/contact?from=eq.admin&to=eq.${encodeURIComponent(currentUser.email)}&type=eq.message${extra || ''}`;
}

async function fetchMyMessages() {
  if (!currentUser || !currentUser.email) return null;
  const rows = await sbFetch(myAdminMsgsPath('&select=id,content,created_at,read&order=created_at.desc&limit=50'), { method: 'GET' });
  return Array.isArray(rows) ? rows : [];
}

function setMsgDot(unread) {
  const dot = document.getElementById('nav-msg-dot');
  if (dot) dot.style.display = unread > 0 ? 'block' : 'none';
}

async function loadMyMessages() {
  const el = document.getElementById('my-replies-list');
  if (!el) return;
  if (!currentUser) { el.innerHTML = '<div class="msg info">سجّل الدخول لرؤية رسائلك</div>'; return; }
  el.innerHTML = '<div class="msg info">جاري التحميل...</div>';
  const rows = await fetchMyMessages();
  if (!rows || !rows.length) { el.innerHTML = '<div class="msg info">لا توجد رسائل</div>'; return; }
  el.innerHTML = rows.map(r => `
    <div class="reply-item${r.read ? '' : ' unread'}">
      <div class="reply-from"><i class="fa-solid fa-shield-halved"></i> الإدارة<small>${fmtMsgDate(r.created_at)}</small></div>
      <div class="reply-q">${esc(r.content)}</div>
    </div>`).join('');
  // فتح اللوحة = قراءة الرسائل (يتحوّل ✓ عند الأدمن إلى ✓✓ خضراء)
  setMsgDot(0);
  if (rows.some(r => !r.read)) {
    sbFetch(myAdminMsgsPath('&read=is.null'), { method: 'PATCH', body: JSON.stringify({ read: 'seen' }) });
  }
}

function toggleMsgPanel(e) {
  if (e) e.stopPropagation();
  const panel = document.getElementById('msg-panel');
  const open = !panel.classList.contains('open');
  panel.classList.toggle('open', open);
  if (open) loadMyMessages();
}

document.addEventListener('click', e => {
  const panel = document.getElementById('msg-panel');
  if (!panel || !panel.classList.contains('open')) return;
  if (!panel.contains(e.target) && !e.target.closest('#nav-msg-btn')) panel.classList.remove('open');
});

// نقطة التنبيه: عدد رسائل الإدارة غير المقروءة
async function checkNewMessages() {
  try {
    if (!currentUser || !currentUser.email) return;
    const rows = await sbFetch(myAdminMsgsPath('&read=is.null&select=id&limit=1'), { method: 'GET' });
    const panel = document.getElementById('msg-panel');
    if (Array.isArray(rows) && !(panel && panel.classList.contains('open'))) setMsgDot(rows.length);
  } catch {}
}
window.addEventListener('load', () => { setTimeout(checkNewMessages, 800); setInterval(checkNewMessages, 30000); });

// ═════════ شريط الأخبار (الأحدث → الأقدم، تتابع دائم يفصل بينها أيقونة الموقع) ═════════
async function loadNewsTicker() {
  const bar = document.getElementById('news-ticker');
  if (!bar) return;
  const rows = await sbFetch('/rest/v1/news?select=id,content,created_at&order=created_at.desc&limit=30', { method: 'GET' });
  const items = Array.isArray(rows) ? rows.filter(r => String(r.content || '').trim()) : [];
  if (!items.length) { bar.hidden = true; return; }
  const sep = '<img class="news-sep" src="/icon.png" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'i\'),{className:\'fa-solid fa-crown news-sep\'}))">';
  const set = items.map(r => `<span class="news-item">${esc(r.content)}</span>${sep}`).join('');
  const track = document.getElementById('news-track');
  bar.hidden = false;
  // نكرّر المجموعة حتى تغطي عرض الشاشة، ثم نضاعف الكل لحلقة سلسة بلا فراغ
  track.innerHTML = `<div class="news-unit">${set}</div>`;
  const unit = track.firstElementChild;
  const need = Math.max(1, Math.ceil(bar.clientWidth / Math.max(1, unit.scrollWidth)));
  unit.innerHTML = set.repeat(need);
  const w = unit.scrollWidth;
  track.innerHTML = `<div class="news-unit">${unit.innerHTML}</div><div class="news-unit" aria-hidden="true">${unit.innerHTML}</div>`;
  track.style.setProperty('--shift', w + 'px');
  track.style.setProperty('--dur', Math.max(12, w / 70) + 's');   // ~70px في الثانية
}
window.addEventListener('load', loadNewsTicker);
let _newsResize; window.addEventListener('resize', () => { clearTimeout(_newsResize); _newsResize = setTimeout(loadNewsTicker, 400); });
