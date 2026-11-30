// blocked.js — يراقب حالة الحساب؛ إذا لم يعد blocked يرفع الحظر ويرجع للرئيسية
(function () {
  const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
  const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';

  let user = null;
  try { user = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}

  function unblock(newStatus) {
    try {
      localStorage.removeItem('genius_blocked');
      if (user) { user.status = newStatus || 'user'; localStorage.setItem('genius_user', JSON.stringify(user)); }
    } catch (e) {}
    location.replace('/');
  }

  // لا يوجد مستخدم محفوظ → لا شيء نتحقق منه
  if (!user || !user.id) return unblock();

  async function check() {
    try {
      const res = await fetch(`${SB_URL}/rest/v1/system?id=eq.${user.id}&select=status`, {
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }
      });
      const rows = await res.json();
      if (Array.isArray(rows)) {
        if (!rows[0]) return unblock();                       // الحساب محذوف
        if (rows[0].status !== 'blocked') return unblock(rows[0].status);
      }
    } catch (e) { /* خطأ شبكة: نعيد المحاولة */ }
  }
  check();
  setInterval(check, 4000);
})();
