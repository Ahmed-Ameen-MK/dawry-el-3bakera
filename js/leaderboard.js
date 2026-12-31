const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
const Q_HEADERS = { 'Content-Type':'application/json', 'apikey':SB_KEY, 'Authorization':'Bearer '+SB_KEY };

async function sbFetch(path) {
  try {
    const res = await fetch(SB_URL + path, { headers: Q_HEADERS });
    const text = await res.text();
    return JSON.parse(text);
  } catch(e) { return null; }
}

let lbAllData = [];

// الحد الزمني: إذا كان آخر تحديث قبل أكثر من X ثانية → غير متصل
const ONLINE_THRESHOLD_SECS  = 12;  // time-in-web: كل 5 ث، نعطي هامش 12 ث
let inMatchIds = new Set();          // لاعبون في مباراة جارية الآن (من جدول matches)

function getStatusDot(u) {
  const nowSecs = Math.floor(Date.now() / 1000);

  // في مباراة جارية (جدول matches)
  if (inMatchIds.has(Number(u.id))) {
    return '<span class="status-dot in-match" title="في مباراة الآن"></span>';
  }

  // time-in-web (ISO timestamp) — متصل في الموقع
  const webTs = u['time-in-web'] ? Math.floor(new Date(u['time-in-web']).getTime() / 1000) : 0;
  if (webTs && (nowSecs - webTs) <= ONLINE_THRESHOLD_SECS) {
    return '<span class="status-dot online" title="متصل الآن"></span>';
  }

  // غير متصل → لا نقطة
  return '';
}

async function loadLeaderboard() {
  const [data, live, liveChess, liveXo] = await Promise.all([
    sbFetch('/rest/v1/system?select=id,name,country,level,avatar_url,time-in-web,status&order=level.desc&limit=100'),
    sbFetch('/rest/v1/matches?status=eq.active&select=p1_id,p2_id'),
    sbFetch('/rest/v1/chess?status=eq.active&select=white_id,black_id'),
    sbFetch('/rest/v1/xo?status=eq.active&select=p1_id,p2_id')
  ]);
  inMatchIds = new Set();
  if (Array.isArray(live)) live.forEach(m => { inMatchIds.add(Number(m.p1_id)); inMatchIds.add(Number(m.p2_id)); });
  if (Array.isArray(liveChess)) liveChess.forEach(m => { inMatchIds.add(Number(m.white_id)); inMatchIds.add(Number(m.black_id)); });
  if (Array.isArray(liveXo)) liveXo.forEach(m => { inMatchIds.add(Number(m.p1_id)); inMatchIds.add(Number(m.p2_id)); });
  const el = document.getElementById('lb-list');
  if (!data || data.length === 0) {
    el.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:40px">لا يوجد لاعبون بعد</div>';
    return;
  }
  lbAllData = data.filter(u => u.status !== 'blocked'); // المحظورون لا يظهرون
  document.getElementById('lb-search').value = '';
  renderLeaderboard(lbAllData);
}

function filterLeaderboard() {
  const q = document.getElementById('lb-search').value.trim().toLowerCase();
  if (!q) return renderLeaderboard(lbAllData);
  const filtered = lbAllData.filter(u => (u.name||'').toLowerCase().includes(q) || (u.country||'').toLowerCase().includes(q));
  renderLeaderboard(filtered, q);
}

function renderLeaderboard(data, highlight='') {
  const el = document.getElementById('lb-list');
  if (!data || data.length === 0) {
    el.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:40px">لا توجد نتائج مطابقة</div>';
    return;
  }
  const rankClass = ['gold','silver','bronze'];
  el.innerHTML = data.map((u) => {
    const globalRank = lbAllData.indexOf(u);
    const displayRank = globalRank + 1;
    let nameDisplay = u.name || 'لاعب';
    if (highlight) {
      const regex = new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`, 'gi');
      nameDisplay = nameDisplay.replace(regex, '<mark style="background:#fff3b0;border-radius:3px;padding:0 1px">$1</mark>');
    }
    const avatarContent = u.avatar_url
      ? `<img src="${u.avatar_url}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;display:block;" onerror="this.parentElement.textContent='${u.name?u.name[0].toUpperCase():'?'}'">` 
      : (u.name ? u.name[0].toUpperCase() : '?');
    const dot = getStatusDot(u);
    return `
    <div class="lb-row" style="cursor:pointer" onclick="window.location.href='/abqari/${(u.name||'').trim().replace(/\s+/g,'-')}'">
      <div class="lb-rank ${rankClass[globalRank]||''}">
        ${globalRank===0?'<i class="fa-solid fa-medal"></i>':globalRank===1?'<i class="fa-solid fa-medal" style="color:#aaa"></i>':globalRank===2?'<i class="fa-solid fa-medal" style="color:#b07d4a"></i>':displayRank}
      </div>
      <div class="lb-avatar-wrap">
        <div class="lb-avatar">${avatarContent}</div>
        ${dot}
      </div>
      <div class="lb-info">
        <div class="lb-name">${nameDisplay}</div>
        <div class="lb-country">${u.country||''}</div>
      </div>
      <div class="lb-pts">${u.level||0} <span style="font-size:11px;color:var(--ink3);font-weight:400">نقطة صدارة</span></div>
    </div>`;
  }).join('');
}

loadLeaderboard();
// تحديث كل 10 ثوانٍ لتحديث النقاط
setInterval(loadLeaderboard, 10000);

// نبضة الحضور: اللاعب المسجّل يظهر «متصل» وهو في صفحة المتصدرين (كل 5 ثوانٍ)
function sendWebHeartbeat() {
  let user = null;
  try { user = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
  if (!user || !user.id) return;
  fetch(SB_URL + '/rest/v1/system?id=eq.' + encodeURIComponent(user.id), {
    method: 'PATCH',
    headers: Object.assign({ Prefer: 'return=minimal' }, Q_HEADERS),
    body: JSON.stringify({ 'time-in-web': new Date().toISOString() })
  }).catch(() => {});
}
sendWebHeartbeat();
setInterval(sendWebHeartbeat, 5000);
