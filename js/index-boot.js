// index-boot.js — الرسائل وردود الإدارة (زر الرسائل في الشريط العلوي)
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const SEEN_KEY = 'genius_seen_replies';

async function fetchMyMessages() {
  if (!currentUser) return null;
  const rows = await sbFetch(`/rest/v1/contact?sender_id=eq.${currentUser.id}&type=eq.message&select=*&order=created_at.desc&limit=20`, { method: 'GET' });
  return Array.isArray(rows) ? rows : [];
}

async function loadMyReplies() {
  const el = document.getElementById('my-replies-list');
  if (!el) return;
  if (!currentUser) { el.innerHTML = '<div class="msg info">سجّل الدخول لرؤية الرسائل والردود</div>'; return; }
  el.innerHTML = '<div class="msg info">جاري التحميل...</div>';
  const rows = await fetchMyMessages();
  if (!rows || !rows.length) { el.innerHTML = '<div class="msg info">لا توجد رسائل سابقة</div>'; return; }
  el.innerHTML = rows.map(r => `
    <div class="reply-item">
      <div class="reply-q">${esc(r.content)}</div>
      ${r.reply ? `<div class="reply-a"><i class="fa-solid fa-reply"></i> ${esc(r.reply)}</div>` : '<div class="reply-wait">بانتظار الرد…</div>'}
    </div>`).join('');
  // اعتبر كل الردود الحالية مقروءة
  try { localStorage.setItem(SEEN_KEY, String(rows.filter(r => r.reply).length)); } catch {}
  const dot = document.getElementById('nav-msg-dot');
  if (dot) dot.style.display = 'none';
}

function toggleMsgPanel(e) {
  if (e) e.stopPropagation();
  const panel = document.getElementById('msg-panel');
  const open = !panel.classList.contains('open');
  panel.classList.toggle('open', open);
  if (open) loadMyReplies();
}

document.addEventListener('click', e => {
  const panel = document.getElementById('msg-panel');
  if (!panel || !panel.classList.contains('open')) return;
  if (!panel.contains(e.target) && !e.target.closest('#nav-msg-btn')) panel.classList.remove('open');
});

// نقطة تنبيه عند وجود رد جديد
async function checkNewReplies() {
  try {
    if (!currentUser) return;
    const rows = await fetchMyMessages();
    if (!rows) return;
    const replied = rows.filter(r => r.reply).length;
    const seen = parseInt(localStorage.getItem(SEEN_KEY) || '0', 10);
    const dot = document.getElementById('nav-msg-dot');
    if (dot && replied > seen) dot.style.display = 'block';
  } catch {}
}
window.addEventListener('load', () => setTimeout(checkNewReplies, 800));
