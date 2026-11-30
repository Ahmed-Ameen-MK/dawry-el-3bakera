// calendar.js — مستخرج من calendar.html

// ============================================================
// CONFIG
// ============================================================
const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
const SB_HEADERS = {
  'apikey': SB_KEY,
  'Authorization': 'Bearer ' + SB_KEY,
  'Content-Type': 'application/json',
  'Prefer': 'return=representation'
};

async function sbFetch(path, opts = {}) {
  try {
    const res = await fetch(SB_URL + path, {
      ...opts, headers: { ...SB_HEADERS, ...(opts.headers||{}) }
    });
    const text = await res.text();
    try { return JSON.parse(text); } catch { return null; }
  } catch { return null; }
}

// أسماء الشخصيات للجوائز
const CHARS_NAMES = ['كودي','كونان','غاكوسي','ساكورا','دوو','أينشتاين'];
const CHARS_KEYS  = ['cody','conan','gakusei','sakura','duo','einstein'];
const TOOL_KEYS   = ['exclusion','replace','flip'];
const TOOL_NAMES  = {exclusion:'بطاقة الاستبعاد', replace:'بطاقة استبدال السؤال', flip:'بطاقة قلب السؤال'};

// ألوان عشوائية جذابة لمربعات الأيام
const DAY_COLORS = [
  'linear-gradient(135deg,#10b981,#059669)',
  'linear-gradient(135deg,#3b82f6,#6366f1)',
  'linear-gradient(135deg,#8b5cf6,#a855f7)',
  'linear-gradient(135deg,#ec4899,#ef4444)',
  'linear-gradient(135deg,#f59e0b,#f97316)',
  'linear-gradient(135deg,#06b6d4,#3b82f6)',
  'linear-gradient(135deg,#84cc16,#22c55e)',
  'linear-gradient(135deg,#f43f5e,#ec4899)',
  'linear-gradient(135deg,#14b8a6,#06b6d4)',
  'linear-gradient(135deg,#a855f7,#ec4899)',
  'linear-gradient(135deg,#22d3ee,#6366f1)',
  'linear-gradient(135deg,#fb923c,#f59e0b)',
];

// ============================================================
// STATE
// ============================================================
let currentUser = null;
let visitedDays = []; // أرقام الأيام من قاعدة البيانات
let calStreak = 0;
let giftClaimedToday = false;

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
  generateStars();
  generateLootBeams();

  // تحميل المستخدم من localStorage
  try {
    const saved = localStorage.getItem('genius_user');
    if (saved) currentUser = JSON.parse(saved);
  } catch {}

  if (currentUser) {
    // تحديث البيانات من Supabase
    const fresh = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=*`);
    if (fresh && fresh[0]) {
      currentUser = fresh[0];
      localStorage.setItem('genius_user', JSON.stringify(currentUser));
    }
    // سجّل اليوم
    await recordTodayLogin();
    // تحميل التقويم
    parseVisitedDays();
    renderSidebar();
    renderCalendar();
    checkGiftClaimed();
  } else {
    renderCalendar(); // بدون بيانات
  }
});

// ============================================================
// STARS
// ============================================================
function generateStars() {
  const layer = document.getElementById('stars-layer');
  for (let i = 0; i < 120; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 2.5 + 0.5;
    s.style.cssText = `
      width:${size}px;height:${size}px;
      left:${Math.random()*100}%;top:${Math.random()*100}%;
      background:rgba(255,255,255,${Math.random()*0.7+0.3});
      --d:${(Math.random()*3+2).toFixed(1)}s;
      --dl:${(Math.random()*4).toFixed(1)}s;
    `;
    layer.appendChild(s);
  }
}

function generateLootBeams() {
  ['loot-beams','loot-beams2'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    for (let i = 0; i < 8; i++) {
      const b = document.createElement('div');
      b.className = 'loot-beam';
      b.style.cssText = `
        left:${10+i*11}%;
        animation-delay:${(i*0.4).toFixed(1)}s;
        animation-duration:${(2.5+Math.random()).toFixed(1)}s;
        opacity:0.6;
      `;
      el.appendChild(b);
    }
  });
}

// ============================================================
// RECORD TODAY LOGIN
// ============================================================
async function recordTodayLogin() {
  if (!currentUser) return;
  const today = new Date().getDate(); // رقم اليوم فقط
  const raw = (currentUser.calendar || '').trim();
  const days = raw ? raw.split(',').map(d => parseInt(d.trim())).filter(n => !isNaN(n)) : [];

  if (!days.includes(today)) {
    days.push(today);
    days.sort((a,b)=>a-b);
    const newVal = days.join(',');
    await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ calendar: newVal })
    });
    currentUser.calendar = newVal;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
  }
}

// ============================================================
// PARSE VISITED DAYS
// ============================================================
function parseVisitedDays() {
  const raw = (currentUser.calendar || '').trim();
  visitedDays = raw ? raw.split(',').map(d => parseInt(d.trim())).filter(n => !isNaN(n)) : [];
}

// ============================================================
// CALCULATE STREAK (أيام متتالية حتى اليوم)
// ============================================================
function calcStreak() {
  const today = new Date().getDate();
  let streak = 0;
  for (let d = today; d >= 1; d--) {
    if (visitedDays.includes(d)) streak++;
    else break;
  }
  return streak;
}

// ============================================================
// SIDEBAR
// ============================================================
function renderSidebar() {
  if (!currentUser) return;

  document.getElementById('sidebar-guest-card').style.display = 'none';
  document.getElementById('sidebar-user-card').style.display = 'block';

  // Avatar
  const avEl = document.getElementById('sb-avatar');
  if (currentUser.avatar_url) {
    avEl.innerHTML = `<img src="${currentUser.avatar_url}" onerror="this.parentElement.textContent='${(currentUser.name||'?')[0].toUpperCase()}'">`;
  } else {
    avEl.textContent = (currentUser.name||'?')[0].toUpperCase();
  }
  document.getElementById('sb-name').textContent = currentUser.name || '—';
  document.getElementById('sb-coin').textContent = (currentUser.coin||0) + ' 🪙';

  // Streak
  calStreak = calcStreak();
  document.getElementById('streak-num').textContent = calStreak;
  const streakBar = Math.min(100, (calStreak / 30) * 100);
  setTimeout(() => {
    document.getElementById('streak-bar').style.width = streakBar + '%';
  }, 500);

  if (calStreak === 0) {
    document.getElementById('streak-desc').textContent = 'ابدأ سلسلتك اليوم!';
    document.getElementById('streak-hint').textContent = 'سجّل الدخول يومياً لزيادة جائزتك!';
  } else if (calStreak < 7) {
    document.getElementById('streak-desc').textContent = `${7-calStreak} أيام للوصول لأسبوع`;
    document.getElementById('streak-hint').textContent = '⚡ الأيام المتتالية تحسّن جودة الجوائز!';
  } else if (calStreak < 30) {
    document.getElementById('streak-desc').textContent = `رائع! ${30-calStreak} يوم للشهر الكامل`;
    document.getElementById('streak-hint').textContent = '🔥 أنت على المسار الصحيح! استمر!';
  } else {
    document.getElementById('streak-desc').textContent = 'شهر كامل! أسطوري 🏆';
    document.getElementById('streak-hint').textContent = '👑 حققت إنجاز الشهر الكامل!';
  }

  // Gift streak bonus
  if (calStreak >= 3) {
    document.getElementById('gift-streak-bonus').style.display = 'block';
    document.getElementById('gift-streak-val').textContent = calStreak;
  }
}

// ============================================================
// CHECK GIFT CLAIMED
// ============================================================
function checkGiftClaimed() {
  const todayKey = 'cal_gift_' + (currentUser ? currentUser.id : 'guest') + '_' + new Date().toISOString().split('T')[0];
  giftClaimedToday = !!localStorage.getItem(todayKey);
  const btn = document.getElementById('gift-open-btn');
  const statusEl = document.getElementById('gift-status-text');
  if (giftClaimedToday) {
    btn.classList.add('claimed');
    btn.innerHTML = '<span class="gift-icon-big" style="font-size:18px">✅</span><span>استلمت جائزتك اليوم</span>';
    if (statusEl) statusEl.textContent = 'عُد غداً لجائزة جديدة!';
  } else {
    if (statusEl) statusEl.textContent = 'تُجدَّد الجائزة كل يوم';
  }
}

function markGiftClaimed() {
  const todayKey = 'cal_gift_' + (currentUser ? currentUser.id : 'guest') + '_' + new Date().toISOString().split('T')[0];
  localStorage.setItem(todayKey, '1');
  giftClaimedToday = true;
}

// ============================================================
// CALENDAR RENDER
// ============================================================
function renderCalendar() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const totalDays = new Date(year, month + 1, 0).getDate();

  // اسم الشهر عربي
  const monthNames = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  document.getElementById('cal-month-name').textContent = monthNames[month] + ' ' + year;
  document.getElementById('total-days-badge').textContent = totalDays;
  document.getElementById('visited-count').textContent = visitedDays.length;

  // اليوم الأول من الشهر (0=أحد)
  const firstDay = new Date(year, month, 1).getDay();

  const grid = document.getElementById('cal-grid');
  grid.innerHTML = '';

  // خانات فارغة قبل اليوم الأول
  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement('div');
    empty.className = 'day-cell empty';
    grid.appendChild(empty);
  }

  // أيام الشهر
  for (let d = 1; d <= totalDays; d++) {
    const cell = document.createElement('div');
    cell.className = 'day-cell';

    const isVisited = visitedDays.includes(d);
    const isToday = d === today;
    const isFuture = d > today;

    if (isVisited) {
      cell.classList.add('visited');
      // لون فريد لكل يوم (بناءً على رقم اليوم)
      const colorIdx = (d - 1) % DAY_COLORS.length;
      cell.style.background = DAY_COLORS[colorIdx];
      cell.style.boxShadow = `0 4px 16px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.1)`;

      // sparkles
      cell.innerHTML = `
        <span class="sparkle s1">✦</span>
        <span class="sparkle s2">✦</span>
        <span class="sparkle s3">✦</span>
        <span class="day-num">${d}</span>
      `;

      // تأخير أنيميشن الدخول
      setTimeout(() => {
        cell.classList.add('animate-in');
      }, (d * 40));

    } else if (isFuture) {
      cell.classList.add('future');
      cell.innerHTML = `<span class="day-num">${d}</span>`;
    } else {
      // ماضٍ ولم يسجّل
      cell.classList.add('future');
      cell.style.opacity = '0.4';
      cell.innerHTML = `<span class="day-num" style="font-size:0.75em">${d}</span>`;
    }

    if (isToday) {
      cell.classList.add('today-cell');
      if (!isVisited) cell.classList.add('not-visited');
      // باج اليوم
      const badge = document.createElement('div');
      badge.className = 'today-badge';
      badge.textContent = 'اليوم';
      cell.appendChild(badge);
    }

    // tooltip بسيط عند النقر
    if (isVisited) {
      cell.title = `يوم ${d} - سجّلت الدخول ✓`;
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', () => showDayToast(d));
    }

    grid.appendChild(cell);
  }
}

function showDayToast(day) {
  showCalToast(`✅ يوم ${day} — سجّلت دخولك بنجاح!`);
}

// ============================================================
// TOAST
// ============================================================
function showCalToast(msg) {
  const t = document.getElementById('cal-toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ============================================================
// GIFT BOX OPEN
// ============================================================
function openGiftBox() {
  if (!currentUser) {
    showCalToast('يرجى تسجيل الدخول أولاً!');
    return;
  }
  if (giftClaimedToday) {
    showCalToast('لقد استلمت جائزتك اليوم! عُد غداً 🌙');
    return;
  }
  // إعادة الشاشات
  document.getElementById('gift-box-screen').style.display = 'block';
  document.getElementById('gift-result-screen').style.display = 'none';
  document.getElementById('gift-overlay').classList.remove('hidden');
}

function closeGiftOverlay() {
  document.getElementById('gift-overlay').classList.add('hidden');
}

// ============================================================
// GIFT BOX ANIMATION & PRIZE
// ============================================================
async function openGiftBoxAnimation() {
  // أنيميشن هزّ الصندوق
  const boxEl = document.querySelector('.gift-box-img');
  boxEl.style.animation = 'none';
  boxEl.textContent = '📦';
  setTimeout(() => {
    boxEl.style.animation = '';
    boxEl.textContent = '🎁';
  }, 50);

  // تأثير ضوء وهزّ
  boxEl.style.transition = 'transform 0.1s';
  boxEl.style.transform = 'scale(1.3) rotate(10deg)';
  setTimeout(() => { boxEl.style.transform = 'scale(0.9) rotate(-10deg)'; }, 150);
  setTimeout(() => { boxEl.style.transform = 'scale(1.2) rotate(5deg)'; }, 300);
  setTimeout(() => { boxEl.style.transform = 'scale(0.8) rotate(-5deg)'; }, 450);

  await new Promise(r => setTimeout(r, 600));

  // اختر الجائزة
  const prize = rollPrize();

  // تطبيق الجائزة
  await applyPrize(prize);

  // إظهار شاشة النتيجة
  showResultScreen(prize);

  // كونفيتي
  launchConfetti();

  // حفظ
  markGiftClaimed();
  checkGiftClaimed();
}

// ============================================================
// PRIZE ROLL
// ============================================================
function rollPrize() {
  const rand = Math.random() * 100;
  const streak = calStreak;

  // مكافأة التتابع: زيادة احتمال الجوائز الأفضل
  const bonusMult = 1 + Math.min(streak * 0.03, 0.5); // حتى +50% عند 17 يوم

  // 30% coin
  // 23% level points
  // 23% tool card
  // 23% friend char
  // 1%  golden brain (المخ الذهبي)

  if (rand < 1) {
    // 🏆 المخ الذهبي (1%)
    return { type: 'golden', icon: '🧠', label: 'المخ الذهبي', value: null, desc: 'فزت بجائزة المخ الذهبي النادرة! تحقق من ملفك الشخصي.' };
  }
  if (rand < 24) {
    // شخصية صديق (23%)
    const charIdx = Math.floor(Math.random() * CHARS_KEYS.length);
    const uses = Math.floor(Math.random() * 3) + 1; // 1-3
    return {
      type: 'char',
      icon: '🤖',
      label: 'استخدام صديق',
      charKey: CHARS_KEYS[charIdx],
      charName: CHARS_NAMES[charIdx],
      value: uses,
      desc: `${uses} استخدام${uses>1?'ات':''} لشخصية ${CHARS_NAMES[charIdx]}!`
    };
  }
  if (rand < 47) {
    // بطاقة أداة (23%)
    const toolIdx = Math.floor(Math.random() * TOOL_KEYS.length);
    const uses = Math.floor(Math.random() * 3) + 1;
    return {
      type: 'tool',
      icon: toolIdx===0?'🚫':toolIdx===1?'🔄':'🔀',
      label: 'بطاقة مباراة',
      toolKey: TOOL_KEYS[toolIdx],
      toolName: TOOL_NAMES[TOOL_KEYS[toolIdx]],
      value: uses,
      desc: `${uses} استخدام${uses>1?'ات':''} من ${TOOL_NAMES[TOOL_KEYS[toolIdx]]}!`
    };
  }
  if (rand < 70) {
    // نقاط الصدارة (23%)
    const pts = Math.floor(Math.random() * 10 + 1); // 1-10
    const bonus = streak >= 7 ? Math.floor(streak / 7) : 0;
    return { type: 'level', icon: '⭐', label: 'نقاط صدارة', value: pts + bonus, desc: `+${pts+bonus} نقطة صدارة أضيفت لرصيدك!${bonus>0?' (مكافأة تتابع)':''}` };
  }
  // coin (30%)
  const coins = Math.floor(Math.random() * 46 + 5); // 5-50
  const bonusCoins = streak >= 3 ? Math.floor(streak * 0.5) : 0;
  return { type: 'coin', icon: '🪙', label: 'عملات', value: coins + bonusCoins, desc: `+${coins+bonusCoins} عملة أضيفت لرصيدك!${bonusCoins>0?' (مكافأة تتابع)':''}` };
}

// ============================================================
// APPLY PRIZE
// ============================================================
async function applyPrize(prize) {
  if (!currentUser) return;
  try {
    if (prize.type === 'coin') {
      const newCoin = Math.max(0, (currentUser.coin||0) + prize.value);
      await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
        method:'PATCH', body: JSON.stringify({ coin: newCoin })
      });
      currentUser.coin = newCoin;
      localStorage.setItem('genius_user', JSON.stringify(currentUser));
      document.getElementById('sb-coin').textContent = newCoin + ' 🪙';

    } else if (prize.type === 'level') {
      const newLevel = Math.max(0, (currentUser.level||0) + prize.value);
      await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
        method:'PATCH', body: JSON.stringify({ level: newLevel })
      });
      currentUser.level = newLevel;
      localStorage.setItem('genius_user', JSON.stringify(currentUser));

    } else if (prize.type === 'tool') {
      // تحديث جدول store
      const storeRes = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=${prize.toolKey}`);
      const storeRow = storeRes && storeRes[0] ? storeRes[0] : null;
      const currentCount = storeRow ? (parseInt(storeRow[prize.toolKey])||0) : 0;
      if (storeRow) {
        await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}`, {
          method:'PATCH', body: JSON.stringify({ [prize.toolKey]: currentCount + prize.value })
        });
      } else {
        await sbFetch(`/rest/v1/store`, {
          method:'POST', body: JSON.stringify({ id: currentUser.id, [prize.toolKey]: prize.value })
        });
      }
      // تحديث localStorage
      const storeLocalRaw = localStorage.getItem('genius_store_' + currentUser.id);
      const storeLocal = storeLocalRaw ? JSON.parse(storeLocalRaw) : {};
      storeLocal[prize.toolKey] = currentCount + prize.value;
      localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(storeLocal));

    } else if (prize.type === 'char') {
      const storeRes = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=${prize.charKey}`);
      const storeRow = storeRes && storeRes[0] ? storeRes[0] : null;
      const currentCount = storeRow ? (parseInt(storeRow[prize.charKey])||0) : 0;
      if (storeRow) {
        await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}`, {
          method:'PATCH', body: JSON.stringify({ [prize.charKey]: currentCount + prize.value })
        });
      } else {
        await sbFetch(`/rest/v1/store`, {
          method:'POST', body: JSON.stringify({ id: currentUser.id, [prize.charKey]: prize.value })
        });
      }
      const storeLocalRaw = localStorage.getItem('genius_store_' + currentUser.id);
      const storeLocal = storeLocalRaw ? JSON.parse(storeLocalRaw) : {};
      storeLocal[prize.charKey] = currentCount + prize.value;
      localStorage.setItem('genius_store_' + currentUser.id, JSON.stringify(storeLocal));

    } else if (prize.type === 'golden') {
      // جائزة نادرة - يمكن إضافة منطق خاص
      const newCoin = (currentUser.coin||0) + 100;
      const newLevel = (currentUser.level||0) + 10;
      await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
        method:'PATCH', body: JSON.stringify({ coin: newCoin, level: newLevel })
      });
      currentUser.coin = newCoin; currentUser.level = newLevel;
      localStorage.setItem('genius_user', JSON.stringify(currentUser));
      prize.desc = `فزت بجائزة نادرة! +100 عملة و+10 نقاط صدارة! 🏆`;
    }
  } catch(e) {
    console.error('Prize apply error:', e);
  }
}

// ============================================================
// SHOW RESULT SCREEN
// ============================================================
function showResultScreen(prize) {
  document.getElementById('gift-box-screen').style.display = 'none';
  const rs = document.getElementById('gift-result-screen');
  rs.style.display = 'block';

  document.getElementById('result-icon').textContent = prize.icon;
  document.getElementById('result-type').textContent = prize.label;
  document.getElementById('result-desc').textContent = prize.desc;

  let valText = '';
  if (prize.type === 'coin') valText = '+' + prize.value + ' 🪙';
  else if (prize.type === 'level') valText = '+' + prize.value + ' ⭐';
  else if (prize.type === 'tool') valText = '×' + prize.value;
  else if (prize.type === 'char') valText = '×' + prize.value;
  else if (prize.type === 'golden') valText = '👑';
  document.getElementById('result-value').textContent = valText;

  // لون gradient للقيمة حسب النوع
  const gradients = {
    coin: 'linear-gradient(135deg,#f59e0b,#f97316)',
    level: 'linear-gradient(135deg,#3b82f6,#8b5cf6)',
    tool: 'linear-gradient(135deg,#10b981,#06b6d4)',
    char: 'linear-gradient(135deg,#ec4899,#8b5cf6)',
    golden: 'linear-gradient(135deg,#f59e0b,#ef4444,#8b5cf6)',
  };
  document.getElementById('result-value').style.backgroundImage = gradients[prize.type]||gradients.coin;
  document.getElementById('result-value').style['-webkitBackgroundClip'] = 'text';
  document.getElementById('result-value').style['webkitTextFillColor'] = 'transparent';
}

// ============================================================
// CONFETTI
// ============================================================
function launchConfetti() {
  const colors = ['#f59e0b','#ef4444','#ec4899','#8b5cf6','#3b82f6','#10b981','#f97316'];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const color = colors[Math.floor(Math.random() * colors.length)];
    piece.style.cssText = `
      left:${Math.random()*100}vw;
      top:-10px;
      background:${color};
      width:${Math.random()*8+4}px;
      height:${Math.random()*8+4}px;
      border-radius:${Math.random()>0.5?'50%':'2px'};
      --d:${(Math.random()*1.5+1).toFixed(1)}s;
      --dl:${(Math.random()*1.5).toFixed(1)}s;
    `;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 3500);
  }
}
