// match-boot.js — تشغيل صفحة المباراة المنفصلة
(async function bootMatch() {
  const bail = async () => {
    try {
      const u = JSON.parse(localStorage.getItem('genius_user') || 'null');
      if (u) await sbFetch(`/rest/v1/system?id=eq.${u.id}`, { method: 'PATCH', body: JSON.stringify({ match: 'off' }) });
    } catch (e) {}
    location.replace('/');
  };

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
  if (!saved) return location.replace('/');
  currentUser = saved;

  // بيانات المباراة التي حفظتها الصفحة الرئيسية
  let m = null;
  try { m = JSON.parse(sessionStorage.getItem('genius_match') || 'null'); } catch (e) {}
  sessionStorage.removeItem('genius_match');
  if (!m || Date.now() - m.ts > 120000) return bail();

  // تحديث بيانات اللاعب + فحص الحظر
  const fresh = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=*`, { method: 'GET' });
  if (fresh && fresh[0]) {
    currentUser = fresh[0];
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
    if (redirectIfBlocked(currentUser)) return;
  }

  await loadCharacters();      // الشخصيات الديناميكية
  FRIEND_CHARS = CHARS_DB;

  startTimeHeartbeat();
  startBlockWatch();
  document.getElementById('match-loading').classList.add('hide');

  window.addEventListener('beforeunload', (e) => {
    if (isInMatch) { e.preventDefault(); e.returnValue = ''; }
  });

  if (m.mode === 'offline') startOfflineMatch();
  else if (m.opp) startMatch(m.opp);
  else bail();
})();
