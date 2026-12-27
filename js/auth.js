function showPage() { /* صفحة واحدة في الرئيسية الآن */ }
// ══ auth.js — التسجيل (Google / GitHub / Discord / Facebook / رمز التحقق بالبريد) ══
// ==================== NAME TO URL HELPER ====================
function nameToPath(name) {
  // يحوّل الاسم إلى مسار URL: الفراغات → شرطة، مع الحفاظ على العربية والإنجليزية
  return name.trim().replace(/\s+/g, '-');
}

// ==================== AUTH ====================
function loginUser(user) {
  if (redirectIfBlocked(user)) return;
  currentUser = user;
  localStorage.setItem('genius_user', JSON.stringify(user));
  showDashboard();
}

function showDashboard() {
  if (redirectIfBlocked(currentUser)) return;
  document.getElementById('auth-section').style.display = 'none';
  const _hero = document.getElementById('hero-new'); if (_hero) _hero.style.display = 'none';
  document.getElementById('dashboard-section').style.display = 'block';
  document.getElementById('nav-profile').style.display = '';
  const u = currentUser;
  const initial = u.name ? u.name[0].toUpperCase() : '?';
  const dashAvatarEl = document.getElementById('dash-avatar');
  if (u.avatar_url) {
    dashAvatarEl.innerHTML = '';
    dashAvatarEl.style.background = 'none';
    dashAvatarEl.style.border = 'none';
    dashAvatarEl.style.padding = '0';
    const img = document.createElement('img');
    img.src = u.avatar_url;
    img.style.cssText = 'width:52px;height:52px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,0.3);display:block;';
    img.onerror = () => { dashAvatarEl.innerHTML = initial; dashAvatarEl.style.cssText = ''; };
    dashAvatarEl.appendChild(img);
  } else {
    dashAvatarEl.innerHTML = initial;
    dashAvatarEl.style.cssText = '';
  }
  document.getElementById('dash-name').textContent = u.name;
  document.getElementById('dash-email').textContent = u.email;
  document.getElementById('dash-country') && (document.getElementById('dash-country').textContent = u.country || '');
  document.getElementById('dash-points').textContent = u.level || 0;
  document.getElementById('stat-pts').textContent = u.level || 0;
  document.getElementById('stat-country').textContent = u.country || '';
  // تحديث coin الهيدر
  const navCoinEl = document.getElementById('nav-coin-count');
  if (navCoinEl) navCoinEl.textContent = u.coin || 0;
  // تحديث coin الداشبورد
  const dashCoinsEl = document.getElementById('dash-coins');
  if (dashCoinsEl) dashCoinsEl.textContent = u.coin || 0;
  loadRank();
  if (typeof updateDailyCheckinChip === 'function') updateDailyCheckinChip();
  updateNavAvatar();
  startLiveStats();
  startLeaderboardRealtime();
  loadMiniLeaderboard();
  // تهيئة المهام اليومية
  setTimeout(() => renderDailyTasks(), 100);
  // بدء heartbeat للوقت
  startTimeHeartbeat();
  startBlockWatch();
}

function updateNavAvatar() {
  const u = currentUser;
  if (!u) return;
  const navBtn = document.getElementById('nav-profile');
  if (!navBtn) return;
  if (u.avatar_url) {
    navBtn.innerHTML = `<img src="${u.avatar_url}" style="width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:middle;border:1.5px solid var(--line)"> <span class="nav-text">حسابي</span>`;
  } else {
    navBtn.innerHTML = `<i class="fa-solid fa-user"></i> <span class="nav-text">حسابي</span>`;
  }
  // إظهار coin الهيدر
  const coinPill = document.getElementById('nav-coin-pill');
  const coinCount = document.getElementById('nav-coin-count');
  if (coinPill) coinPill.style.display = 'flex';
  if (coinCount) coinCount.textContent = u.coin || 0;
}

async function loadRank() {
  const all = await sbFetch('/rest/v1/system?select=id,level&order=level.desc', { method: 'GET' });
  if (all) {
    const idx = all.findIndex(u => u.id === currentUser.id);
    document.getElementById('stat-rank').textContent = '#' + (idx + 1);
  }
}

function doLogout() {
  cancelSearch();
  stopTimeHeartbeat();
  currentUser = null;
  localStorage.removeItem('genius_user');
  localStorage.removeItem('genius_sb_token');
  document.getElementById('auth-section').style.display = '';
  document.getElementById('dashboard-section').style.display = 'none';
  document.getElementById('nav-profile').style.display = 'none';
  location.href = '/';
}

// ==================== OAUTH (SUPABASE) ====================
function doOAuthLogin(provider) {
  const redirectTo = window.location.href.split('?')[0].split('#')[0];
  window.location.href = `${SB_URL}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectTo)}`;
}

function authMsg(txt, type) {
  showMsg(document.getElementById('auth-msg'), txt, type);
}

// يبحث عن الحساب بالبريد (بدون حساسية لحالة الأحرف). يرجع null لو غير موجود، ويرمي خطأ لو فشل الاتصال
async function findUserByEmail(email) {
  const pattern = email.replace(/[\\%_]/g, '\\$&');
  const rows = await sbFetch(`/rest/v1/system?email=ilike.${encodeURIComponent(pattern)}&select=*&limit=1`, { method: 'GET' });
  if (!Array.isArray(rows)) throw new Error('lookup failed');
  return rows[0] || null;
}

// معالجة موحّدة لكل طرق الدخول بعد الحصول على access_token من Supabase
// لا نعتمد على app_metadata.provider لأن Supabase يدمج الحسابات التي لها نفس البريد
async function handleAuthCallback(accessToken, { allowCreate = true } = {}) {
  history.replaceState(null, '', window.location.pathname);
  try {
    const userRes = await fetch(`${SB_URL}/auth/v1/user`, {
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + accessToken }
    });
    if (!userRes.ok) throw new Error('user fetch failed');
    const userData = await userRes.json();
    const meta = userData.user_metadata || {};

    const email = (userData.email || '').trim().toLowerCase();
    if (!email) { authMsg('لم نستلم بريدك الإلكتروني من مزوّد الدخول. تأكد أن حسابك هناك له بريد موثّق.', 'error'); return false; }

    const name = meta.custom_claims?.global_name || meta.full_name || meta.user_name ||
                 (meta.name || '').replace(/#0$/, '') || email.split('@')[0];
    const avatar = meta.avatar_url || meta.picture || '';

    localStorage.setItem('genius_sb_token', accessToken);

    const existing = await findUserByEmail(email);
    if (existing) {
      if (avatar && !existing.avatar_url) {
        await sbFetch(`/rest/v1/system?id=eq.${existing.id}`, { method: 'PATCH', body: JSON.stringify({ avatar_url: avatar }) });
        existing.avatar_url = avatar;
      }
      loginUser(existing);
      return true;
    }
    if (!allowCreate) { authMsg('البريد غير مسجل!', 'error'); return false; }

    // حساب جديد
    const newUser = {
      id: Date.now() + Math.floor(Math.random() * 9999),
      name, email,
      country: await getCountry(),
      avatar_url: avatar,
      status: 'user'
    };
    const created = await sbFetch('/rest/v1/system', {
      method: 'POST',
      headers: { 'Prefer': 'return=representation' },
      body: JSON.stringify(newUser)
    });
    if (created && created[0]) { loginUser(created[0]); return true; }
    throw new Error('create failed');
  } catch (e) {
    console.error('auth callback:', e);
    authMsg('تعذّر إتمام التسجيل، حاول مرة أخرى.', 'error');
    return false;
  }
}

// ==================== EMAIL OTP (للحسابات المسجّلة فقط) ====================
const OTP_STORAGE_KEY = 'genius_otp_sent';
const OTP_COOLDOWN_MS = 60 * 60 * 1000; // ساعة = مدة صلاحية الرمز الافتراضية في Supabase

// آخر إرسال من هذا الجهاز، أو null لو انتهت المهلة
function getPendingOtp() {
  try {
    const p = JSON.parse(localStorage.getItem(OTP_STORAGE_KEY) || 'null');
    if (p && p.email && Date.now() - p.sentAt < OTP_COOLDOWN_MS) return p;
  } catch (e) {}
  return null;
}

function showOtpStep(step, email) {
  document.getElementById('otp-step-email').style.display = step === 'email' ? '' : 'none';
  document.getElementById('otp-step-code').style.display = step === 'code' ? '' : 'none';
  if (email) document.getElementById('otp-sent-to').textContent = email;
  document.getElementById('auth-msg').innerHTML = '';
}

function otpPost(path, body) {
  return fetch(`${SB_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: { 'apikey': SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

async function sendEmailOtp() {
  const email = document.getElementById('otp-email').value.trim().toLowerCase();
  if (!/^[^\s@*]+@[^\s@*]+\.[^\s@*]+$/.test(email)) return authMsg('صيغة البريد الإلكتروني غير صحيحة', 'error');

  // منع إعادة الإرسال من نفس الجهاز
  const pending = getPendingOtp();
  if (pending) {
    if (pending.email === email) {
      showOtpStep('code', email);
      return authMsg('سبق إرسال رمز لهذا البريد، استخدم آخر رمز وصلك.', 'info');
    }
    const mins = Math.ceil((OTP_COOLDOWN_MS - (Date.now() - pending.sentAt)) / 60000);
    return authMsg(`تم إرسال رمز من هذا الجهاز بالفعل، حاول بعد ${mins} دقيقة.`, 'error');
  }

  const captcha = document.querySelector('#turnstile-otp [name="cf-turnstile-response"]');
  if (!captcha || !captcha.value) return authMsg('يرجى إتمام التحقق الأمني أولاً', 'error');

  const btn = document.getElementById('otp-send-btn');
  btn.disabled = true;
  authMsg('جاري الإرسال...', 'info');
  try {
    if (!(await findUserByEmail(email))) return authMsg('البريد غير مسجل!', 'error');

    // create_user: true لأن الحسابات القديمة موجودة في جدول system وليست في Supabase Auth.
    // إنشاء حسابات جديدة ممنوع بالفحص أعلاه وبعد التحقق (allowCreate: false)
    const res = await otpPost('otp', { email, create_user: true, gotrue_meta_security: { captcha_token: captcha.value } });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.error('otp send:', res.status, err);
      return authMsg(res.status === 429 ? 'تم تجاوز حد إرسال الرسائل، حاول لاحقاً.' : 'تعذّر إرسال الرمز، حاول لاحقاً.', 'error');
    }
    localStorage.setItem(OTP_STORAGE_KEY, JSON.stringify({ email, sentAt: Date.now() }));
    showOtpStep('code', email);
    authMsg('تم إرسال الرمز، افحص بريدك (وصندوق الرسائل غير المرغوبة).', 'success');
  } catch (e) {
    console.error('otp send:', e);
    authMsg('تعذّر الاتصال، تحقق من الإنترنت وحاول مرة أخرى.', 'error');
  } finally {
    btn.disabled = false;
    try { window.turnstile.reset('#turnstile-otp'); } catch (e) {} // رمز التحقق الأمني يُستخدم مرة واحدة
  }
}

async function verifyEmailOtp() {
  const email = document.getElementById('otp-sent-to').textContent;
  // تحويل الأرقام العربية/الفارسية إلى إنجليزية
  const code = document.getElementById('otp-code').value
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0)
    .replace(/\s/g, '');
  if (!/^\d{6,10}$/.test(code)) return authMsg('أدخل رمز التحقق كاملاً', 'error');

  const btn = document.getElementById('otp-verify-btn');
  btn.disabled = true;
  authMsg('جاري التحقق...', 'info');
  try {
    const res = await otpPost('verify', { type: 'email', email, token: code });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) return authMsg('الرمز غير صحيح أو انتهت صلاحيته', 'error');
    localStorage.removeItem(OTP_STORAGE_KEY); // الرمز استُخدم
    await handleAuthCallback(data.access_token, { allowCreate: false });
  } catch (e) {
    console.error('otp verify:', e);
    authMsg('تعذّر الاتصال، حاول مرة أخرى.', 'error');
  } finally {
    btn.disabled = false;
  }
}

// لو الصفحة أُعيد تحميلها بعد الإرسال → ارجع لخانة الرمز
(function restoreOtpStep() {
  const pending = getPendingOtp();
  if (pending) {
    document.getElementById('otp-email').value = pending.email;
    showOtpStep('code', pending.email);
  }
  document.getElementById('otp-email').addEventListener('keydown', e => { if (e.key === 'Enter') sendEmailOtp(); });
  document.getElementById('otp-code').addEventListener('keydown', e => { if (e.key === 'Enter') verifyEmailOtp(); });
})();
