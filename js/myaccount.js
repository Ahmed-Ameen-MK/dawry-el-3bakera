// myaccount.js — مستخرج من myaccount.html

const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
const Q_HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SB_KEY,
  'Authorization': 'Bearer ' + SB_KEY,
  'Prefer': 'return=representation'
};

let currentUser = null;

// ── sbFetch ──────────────────────────────
async function sbFetch(path, opts = {}, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(SB_URL + path, {
        ...opts,
        headers: { ...Q_HEADERS, ...(opts.headers || {}) },
      });
      const text = await res.text();
      try { return JSON.parse(text); } catch { return null; }
    } catch (e) {
      if (i === retries) return null;
    }
  }
}

// ── helpers ──────────────────────────────
function showMsg(el, txt, type) {
  if (!el) return;
  el.innerHTML = `<div class="msg ${type}">${txt}</div>`;
}

function getMatchHistory() {
  if (!currentUser) return [];
  const key = 'genius_match_history_' + currentUser.id;
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}

function getWinRate() {
  const h = getMatchHistory();
  if (!h.length) return 0;
  return Math.round((h.filter(m => m.result === 'win').length / h.length) * 100);
}

// ── loadProfile ──────────────────────────
async function loadProfile() {
  if (!currentUser) return;

  const avatarUrl = currentUser.avatar_url || '';
  const avatarHtml = avatarUrl
    ? `<img src="${avatarUrl}" style="width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid var(--line)">`
    : `<div style="width:60px;height:60px;border-radius:50%;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700">${currentUser.name[0].toUpperCase()}</div>`;

  const history  = getMatchHistory();
  const winRate  = getWinRate();
  const coins    = currentUser.coin || 0;

  // سجل المباريات
  const historyHtml = history.length === 0
    ? `<div style="text-align:center;color:var(--ink3);padding:24px;font-size:14px"><i class="fa-solid fa-gamepad" style="font-size:24px;display:block;margin-bottom:8px;opacity:0.4"></i>لم تلعب أي مباراة بعد</div>`
    : history.slice(0, 50).map(m => {
        const d = new Date(m.date);
        const dateStr = d.toLocaleDateString('ar-EG', { month:'short', day:'numeric' });
        const icons  = { win:'🏆', lose:'😔', draw:'🤝' };
        const colors = { win:'var(--green)', lose:'var(--red)', draw:'var(--gold)' };
        const labels = { win:'فوز', lose:'خسارة', draw:'تعادل' };
        return `
          <div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line2)">
            <span style="font-size:20px">${icons[m.result]||'❓'}</span>
            <div style="flex:1">
              <div style="font-size:13px;font-weight:600;color:${colors[m.result]||'var(--ink)'}">${labels[m.result]||m.result}</div>
              <div style="font-size:11px;color:var(--ink3)">${m.opp?'ضد: '+m.opp:''} • ${dateStr}</div>
            </div>
            <div style="text-align:left;font-size:12px;color:var(--ink3)">
              ${m.coinDelta>0?`<span style="color:var(--gold)">+${m.coinDelta}🪙</span>`:''}
              ${m.levelDelta!==0?`<span style="color:${m.levelDelta>0?'var(--green)':'var(--red)'};margin-right:4px">${m.levelDelta>0?'+':''}${m.levelDelta}⭐</span>`:''}
            </div>
          </div>`;
      }).join('');

  // جوائز المتجر
  const storeRaw  = localStorage.getItem('genius_store_' + currentUser.id);
  const storeData = storeRaw ? JSON.parse(storeRaw) : {};
  const prizes = [];
  if ((storeData.exclusion||0) > 0) prizes.push({ icon:'🚫', name:'بطاقة استبعاد', count:storeData.exclusion });
  if ((storeData.replace  ||0) > 0) prizes.push({ icon:'🔄', name:'بطاقة استبدال', count:storeData.replace });
  if ((storeData.flip     ||0) > 0) prizes.push({ icon:'🔀', name:'بطاقة قلب',     count:storeData.flip });
  if ((storeData.friend   ||0) > 0) prizes.push({ icon:'📞', name:'اتصل بصديق',    count:storeData.friend });

  const prizesHtml = prizes.length === 0
    ? `<div style="text-align:center;color:var(--ink3);padding:16px;font-size:13px"><i class="fa-solid fa-store" style="font-size:20px;display:block;margin-bottom:6px;opacity:0.4"></i>لم تشترِ أي جوائز من المتجر بعد</div>`
    : prizes.map(p => `
        <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line2)">
          <span style="font-size:24px">${p.icon}</span>
          <div style="flex:1;font-size:14px;font-weight:600;color:var(--ink)">${p.name}</div>
          <div style="font-size:13px;font-weight:700;color:var(--blue)">×${p.count}</div>
        </div>`).join('');

  document.getElementById('profile-info').innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:24px">
      <div class="profile-avatar-wrap" onclick="document.getElementById('avatar-file-input').click()" title="تغيير الصورة الشخصية">
        ${avatarHtml}
        <div class="profile-avatar-overlay"><i class="fa-solid fa-camera"></i></div>
      </div>
      <input type="file" id="avatar-file-input" accept="image/*" style="display:none" onchange="uploadAvatar(event)">
      <div>
        <div style="font-size:20px;font-weight:700;color:var(--ink)">${currentUser.name}</div>
        <div style="color:var(--ink3);font-size:14px">${currentUser.email}</div>
        <div style="color:var(--ink3);font-size:12px;margin-top:4px"><i class="fa-solid fa-camera" style="margin-left:4px"></i>انقر على الصورة لتغييرها</div>
      </div>
    </div>
    <div id="avatar-upload-msg"></div>

    <!-- إحصائيات -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="num">${currentUser.level||0}</div>
        <div class="lbl"><i class="fa-solid fa-ranking-star" style="font-size:10px;color:var(--blue);margin-left:3px"></i> نقاط الصدارة</div>
      </div>
      <div class="stat-card">
        <div class="num" id="profile-rank">#-</div>
        <div class="lbl"><i class="fa-solid fa-trophy" style="font-size:10px;color:var(--gold);margin-left:3px"></i> ترتيبك</div>
      </div>
      <div class="stat-card">
        <div class="num" style="display:flex;align-items:center;justify-content:center;gap:4px">
          <img src="/coin.png" style="width:22px;height:22px;object-fit:contain" onerror="this.outerHTML='🪙'">
          ${coins}
        </div>
        <div class="lbl">عملتي</div>
      </div>
      <div class="stat-card">
        <div class="num">${currentUser.country||'🌍'}</div>
        <div class="lbl">البلد</div>
      </div>
      <div class="stat-card">
        <div class="num">${winRate}%</div>
        <div class="lbl">نسبة الفوز</div>
      </div>
    </div>

    <!-- رف الجوائز -->
    <div style="margin-top:20px">
      <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;color:var(--ink);margin-bottom:12px">
        <i class="fa-solid fa-trophy" style="color:var(--gold)"></i> رف الجوائز
      </div>
      <div style="background:var(--bg2);border:1px solid var(--line);border-radius:var(--radius-sm);padding:8px 16px;">${prizesHtml}</div>
    </div>

    <!-- المباريات الأخيرة -->
    <div style="margin-top:20px">
      <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;color:var(--ink);margin-bottom:12px">
        <i class="fa-solid fa-gamepad" style="color:var(--blue)"></i> المباريات الأخيرة
      </div>
      <div style="background:var(--bg2);border:1px solid var(--line);border-radius:var(--radius-sm);padding:8px 16px;max-height:310px;overflow-y:auto;">${historyHtml}</div>
    </div>
  `;

  loadProfileRank();
}

async function loadProfileRank() {
  const all = await sbFetch('/rest/v1/system?select=id,level&order=level.desc');
  if (all) {
    const idx = all.findIndex(u => u.id === currentUser.id);
    const el = document.getElementById('profile-rank');
    if (el) el.textContent = '#' + (idx + 1);
  }
}

// ── uploadAvatar ──────────────────────────
async function uploadAvatar(event) {
  const file = event.target.files[0];
  if (!file) return;
  const msgEl = document.getElementById('avatar-upload-msg');
  if (file.size > 2 * 1024 * 1024) return showMsg(msgEl, 'حجم الصورة يجب أن لا يتجاوز 2 ميغابايت', 'error');

  showMsg(msgEl, 'جاري رفع الصورة...', 'info');
  const fileExt  = file.name.split('.').pop();
  const fileName = `avatar_${currentUser.id}.${fileExt}`;

  const uploadRes = await fetch(`${SB_URL}/storage/v1/object/avatars/${fileName}`, {
    method: 'POST',
    headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': file.type, 'x-upsert': 'true' },
    body: file
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.json().catch(() => ({}));
    return showMsg(msgEl, `فشل رفع الصورة: ${err.message || uploadRes.status}`, 'error');
  }

  const publicUrl = `${SB_URL}/storage/v1/object/public/avatars/${fileName}`;
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method:'PATCH', body:JSON.stringify({ avatar_url: publicUrl }) });
  currentUser.avatar_url = publicUrl;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));
  showMsg(msgEl, 'تم حفظ الصورة بنجاح! ✓', 'success');
  loadProfile();
}

// ── saveProfileEdit ───────────────────────
async function saveProfileEdit() {
  const newEmail = document.getElementById('edit-email').value.trim();
  const newPass  = document.getElementById('edit-pass').value.trim();
  const msgEl    = document.getElementById('edit-msg');
  if (!newEmail && !newPass) return showMsg(msgEl, 'أدخل بريداً أو كلمة مرور جديدة للتعديل', 'error');

  if (newEmail) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) return showMsg(msgEl, 'صيغة البريد الإلكتروني غير صحيحة (مثال: user@example.com)', 'error');
    const check = await sbFetch(`/rest/v1/system?email=eq.${encodeURIComponent(newEmail)}&select=id`);
    if (check && check.length > 0 && check[0].id !== currentUser.id) return showMsg(msgEl, 'هذا البريد مستخدم من قبل حساب آخر', 'error');
  }
  if (newPass) {
    if (/[<:=>]/.test(newPass)) return showMsg(msgEl, 'كلمة المرور لا يجب أن تحتوي على الرموز: < : = >', 'error');
    if (newPass.length < 6) return showMsg(msgEl, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
  }

  showMsg(msgEl, 'جاري الحفظ...', 'info');
  const updates = {};
  if (newEmail) updates.email = newEmail;
  if (newPass)  updates.password = newPass;

  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method:'PATCH', body:JSON.stringify(updates) });
  if (res !== null) {
    if (newEmail) currentUser.email = newEmail;
    localStorage.setItem('genius_user', JSON.stringify(currentUser));
    showMsg(msgEl, 'تم حفظ التعديلات بنجاح!', 'success');
    document.getElementById('edit-email').value = '';
    document.getElementById('edit-pass').value = '';
    loadProfile();
  } else {
    showMsg(msgEl, 'حدث خطأ أثناء الحفظ، حاول مرة أخرى', 'error');
  }
}

// ── doLogout ──────────────────────────────
function doLogout() {
  currentUser = null;
  localStorage.removeItem('genius_user');
  localStorage.removeItem('genius_sb_token');
  window.location.href = '/';
}

// ── confirmDeleteAccount ──────────────────
async function confirmDeleteAccount() {
  const first = confirm('هل أنت متأكد من حذف حسابك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.');
  if (!first) return;
  const second = confirm('تأكيد أخير: سيتم حذف جميع بياناتك بشكل دائم. هل تريد المتابعة؟');
  if (!second) return;

  const msgEl = document.getElementById('delete-account-msg');
  showMsg(msgEl, 'جاري حذف الحساب...', 'info');

  const res = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, { method:'DELETE' });
  if (res !== null) {
    currentUser = null;
    localStorage.removeItem('genius_user');
    localStorage.removeItem('genius_sb_token');
    alert('تم حذف حسابك بنجاح.');
    window.location.href = '/';
  } else {
    showMsg(msgEl, 'حدث خطأ أثناء الحذف، حاول مرة أخرى', 'error');
  }
}

// ── INIT ──────────────────────────────────
(function init() {
  const raw = localStorage.getItem('genius_user');
  document.getElementById('loading-state').style.display = 'none';
  if (!raw) {
    document.getElementById('not-logged-in').style.display = '';
    return;
  }
  try { currentUser = JSON.parse(raw); } catch { document.getElementById('not-logged-in').style.display = ''; return; }
  if (!currentUser || !currentUser.id) { document.getElementById('not-logged-in').style.display = ''; return; }
  document.getElementById('account-content').style.display = '';
  loadProfile();
})();
