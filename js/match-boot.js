// match-boot.js — تشغيل صفحة المباراة المنفصلة
(async function bootMatch() {
  const bail = () => location.replace('/');

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
  if (!saved) return location.replace('/');
  currentUser = saved;

  // بيانات المباراة التي حفظتها الصفحة الرئيسية (الوضع الفردي فقط يعتمد عليها؛ الأونلاين يُقرأ من جدول matches)
  let m = null;
  try { m = JSON.parse(sessionStorage.getItem('genius_match') || 'null'); } catch (e) {}
  sessionStorage.removeItem('genius_match');
  const fresh_m = m && Date.now() - m.ts <= 120000;

  // تحديث بيانات اللاعب + فحص الحظر
  const fresh = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=*`, { method: 'GET' });
  if (fresh && fresh[0]) {
    currentUser = fresh[0];
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
    if (redirectIfBlocked(currentUser)) return;
  }

  // المباراة الأونلاين: الصف الحالي من الجدول (يعمل أيضاً عند إعادة تحميل الصفحة وسط المباراة)
  let row = null;
  if (!(fresh_m && m.mode === 'offline')) {
    MxApi.init(currentUser.id, {});
    const r = await MxApi.current();
    if (r.ok && r.row && r.row.id) row = r.row;
    if (!row) return bail();
  }

  await loadCharacters();      // الشخصيات الديناميكية
  FRIEND_CHARS = CHARS_DB;

  // الحظر: اشتراك Realtime على صفي بدل الاستطلاع الدوري
  rtSubscribe('blk', `id=eq.${currentUser.id}`, (rec) => { if (rec && rec.status === 'blocked') redirectIfBlocked(rec); });

  document.getElementById('match-loading').classList.add('hide');

  window.addEventListener('beforeunload', (e) => {
    if (isInMatch) { e.preventDefault(); e.returnValue = ''; }
  });

  if (!row) return startOfflineMatch();

  // الخصم من بيانات الصف (بدون أي fetch إضافي)
  const meIsP1 = Number(row.p1_id) === Number(currentUser.id);
  const oi = (meIsP1 ? row.p2_info : row.p1_info) || {};
  _mxRow0 = row;
  startMatch({
    id: meIsP1 ? row.p2_id : row.p1_id,
    name: (meIsP1 ? row.p2_name : row.p1_name) || 'الخصم',
    country: oi.country || '', avatar_url: oi.avatar_url || '', level: oi.level || 0
  });
})();
