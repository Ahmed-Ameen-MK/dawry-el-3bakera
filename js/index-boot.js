// index-boot.js — تهيئة إضافية للصفحة الرئيسية (ردود الإدارة)
async function loadMyReplies() {
  const el = document.getElementById('my-replies-list');
  if (!el) return;
  if (!currentUser) { el.innerHTML = '<div class="msg info">سجّل الدخول لرؤية الردود</div>'; return; }
  el.innerHTML = '<div class="msg info">جاري التحميل...</div>';
  const rows = await sbFetch(`/rest/v1/contact?sender_id=eq.${currentUser.id}&type=eq.message&select=*&order=created_at.desc&limit=20`, { method: 'GET' });
  if (!Array.isArray(rows) || !rows.length) { el.innerHTML = '<div class="msg info">لا توجد رسائل سابقة</div>'; return; }
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  el.innerHTML = rows.map(r => `
    <div class="reply-item">
      <div class="reply-q">${esc(r.content)}</div>
      ${r.reply ? `<div class="reply-a"><i class="fa-solid fa-reply"></i> ${esc(r.reply)}</div>` : '<div class="reply-wait">بانتظار الرد…</div>'}
    </div>`).join('');
}
const _origSwitchContactTab = switchContactTab;
window.switchContactTab = function (tab) {
  _origSwitchContactTab(tab);
  if (tab === 'replies') loadMyReplies();
};
