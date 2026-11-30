function showPage() { /* صفحة واحدة في الرئيسية الآن */ }
// ══ auth.js — تسجيل الدخول والتسجيل (الصفحة الرئيسية) ══
function switchAuthTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('login-form').style.display = tab === 'login' ? '' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? '' : 'none';
  // إعادة تحميل Turnstile عند تبديل التبويب
  if (window.turnstile) {
    try { window.turnstile.reset('#turnstile-login'); } catch(e){}
    try { window.turnstile.reset('#turnstile-register'); } catch(e){}
  }
}
// ==================== NAME TO URL HELPER ====================
function nameToPath(name) {
  // يحوّل الاسم إلى مسار URL: الفراغات → شرطة، مع الحفاظ على العربية والإنجليزية
  return name.trim().replace(/\s+/g, '-');
}

// ==================== AUTH ====================
async function doRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const pass = document.getElementById('reg-pass').value.trim();
  const msgEl = document.getElementById('reg-msg');
  if (!name || !email || !pass) return showMsg(msgEl, 'يرجى ملء جميع الحقول', 'error');
  // التحقق من Turnstile
  const turnstileToken = document.querySelector('#turnstile-register [name="cf-turnstile-response"]');
  if (!turnstileToken || !turnstileToken.value) return showMsg(msgEl, 'يرجى إتمام التحقق الأمني أولاً', 'error');
  // التحقق من صيغة البريد الإلكتروني
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return showMsg(msgEl, 'صيغة البريد الإلكتروني غير صحيحة (مثال: user@example.com)', 'error');
  // التحقق من الباسوورد: لا يحتوي على < : = >
  if (/[<:=>]/.test(pass)) return showMsg(msgEl, 'كلمة المرور لا يجب أن تحتوي على الرموز: < : = >', 'error');
  if (pass.length < 6) return showMsg(msgEl, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
  showMsg(msgEl, 'جاري إنشاء الحساب...', 'info');
  const country = await getCountry();
  const check = await sbFetch(`/rest/v1/system?email=eq.${encodeURIComponent(email)}&select=id`, { method: 'GET' });
  if (check && check.length > 0) return showMsg(msgEl, 'هذا البريد مسجل مسبقاً', 'error');
  const newId = Date.now() + Math.floor(Math.random() * 9999);
  const res = await sbFetch('/rest/v1/system', {
    method: 'POST',
    headers: { 'Prefer': 'return=representation' },
    body: JSON.stringify({ id: newId, name, email, password: pass, country, status: 'user', match: 'off', points: 0, question: 0, answer: 'none', 'match-message': '' })
  });
  if (res && res[0] && res[0].id) {
    showMsg(msgEl, 'تم إنشاء الحساب بنجاح!', 'success');
    setTimeout(() => { loginUser(res[0]); }, 1000);
  } else if (res && res.__error) {
    showMsg(msgEl, `خطأ: ${res.message || res.hint || JSON.stringify(res)}`, 'error');
  } else {
    showMsg(msgEl, `حدث خطأ: ${JSON.stringify(res)}`, 'error');
  }
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-pass').value.trim();
  const msgEl = document.getElementById('login-msg');
  if (!email || !pass) return showMsg(msgEl, 'يرجى ملء جميع الحقول', 'error');
  // التحقق من Turnstile
  const turnstileToken = document.querySelector('#turnstile-login [name="cf-turnstile-response"]');
  if (!turnstileToken || !turnstileToken.value) return showMsg(msgEl, 'يرجى إتمام التحقق الأمني أولاً', 'error');
  showMsg(msgEl, 'جاري التحقق...', 'info');
  const res = await sbFetch(`/rest/v1/system?email=eq.${encodeURIComponent(email)}&password=eq.${encodeURIComponent(pass)}&select=*`, { method: 'GET' });
  if (res && res.length > 0) { loginUser(res[0]); }
  else { showMsg(msgEl, 'البريد أو كلمة المرور غير صحيحة', 'error'); }
}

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

// ==================== GOOGLE AUTH (SUPABASE) ====================
function doGoogleLogin() {
  const redirectTo = window.location.href.split('?')[0].split('#')[0];
  window.location.href = `${SB_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
}

async function handleGoogleCallback(preToken) {
  // Check URL hash for access_token (Supabase OAuth callback)
  const hash = window.location.hash;
  if (!hash && !preToken) return false;
  const params = new URLSearchParams(hash ? hash.substring(1) : '');
  const accessToken = preToken || params.get('access_token');
  if (!accessToken) return false;

  // Clear hash from URL
  history.replaceState(null, '', window.location.pathname);

  // Get user info from Supabase
  const userRes = await fetch(`${SB_URL}/auth/v1/user`, {
    headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + accessToken }
  });
  if (!userRes.ok) return false;
  const userData = await userRes.json();

  // تحقق أن المزود هو Google
  const provider = userData.app_metadata?.provider || '';
  if (provider !== 'google') return false;

  const email = userData.email;
  const googleName = userData.user_metadata?.full_name || userData.user_metadata?.name || email.split('@')[0];
  const googleAvatar = userData.user_metadata?.avatar_url || userData.user_metadata?.picture || '';

  // Save token for later use
  localStorage.setItem('genius_sb_token', accessToken);

  // Check if user already exists in system table
  const existing = await sbFetch(`/rest/v1/system?email=eq.${encodeURIComponent(email)}&select=*`, { method: 'GET' });
  if (existing && existing.length > 0) {
    // Update avatar if from Google
    let user = existing[0];
    if (googleAvatar && !user.avatar_url) {
      await sbFetch(`/rest/v1/system?id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ avatar_url: googleAvatar })
      });
      user.avatar_url = googleAvatar;
    }
    loginUser(user);
    return true;
  }

  // New user — create record in system table
  const country = await getCountry();
  const newId = Date.now() + Math.floor(Math.random() * 9999);
  const newUser = {
    id: newId,
    name: googleName,
    email: email,
    password: 'google-oauth',
    country,
    avatar_url: googleAvatar,
    match: 'off',
    points: 0,
    question: 0,
    answer: 'none',
    'match-message': ''
  };
  const created = await sbFetch('/rest/v1/system', {
    method: 'POST',
    headers: { 'Prefer': 'return=representation' },
    body: JSON.stringify(newUser)
  });
  if (created && created[0]) {
    loginUser(created[0]);
    return true;
  }
  return false;
}

// ==================== GITHUB AUTH (SUPABASE) ====================
function doGithubLogin() {
  const redirectTo = window.location.href.split('?')[0].split('#')[0];
  window.location.href = `${SB_URL}/auth/v1/authorize?provider=github&redirect_to=${encodeURIComponent(redirectTo)}`;
}

async function handleGithubCallback(accessToken) {
  // Get user info from Supabase
  const userRes = await fetch(`${SB_URL}/auth/v1/user`, {
    headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + accessToken }
  });
  if (!userRes.ok) return false;
  const userData = await userRes.json();

  // تحقق أن المزود هو GitHub
  const provider = userData.app_metadata?.provider || '';
  if (provider !== 'github') return false;

  const email = userData.email || userData.user_metadata?.email || '';
  const githubName = userData.user_metadata?.full_name || userData.user_metadata?.user_name || userData.user_metadata?.name || (email ? email.split('@')[0] : 'مستخدم');
  const githubAvatar = userData.user_metadata?.avatar_url || '';

  localStorage.setItem('genius_sb_token', accessToken);

  // Check if user already exists
  const existing = await sbFetch(`/rest/v1/system?email=eq.${encodeURIComponent(email)}&select=*`, { method: 'GET' });
  if (existing && existing.length > 0) {
    let user = existing[0];
    if (githubAvatar && !user.avatar_url) {
      await sbFetch(`/rest/v1/system?id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ avatar_url: githubAvatar })
      });
      user.avatar_url = githubAvatar;
    }
    loginUser(user);
    return true;
  }

  // New GitHub user — create record
  const country = await getCountry();
  const newId = Date.now() + Math.floor(Math.random() * 9999);
  const newUser = {
    id: newId,
    name: githubName,
    email: email,
    password: 'github-oauth',
    country,
    avatar_url: githubAvatar,
    match: 'off',
    points: 0,
    question: 0,
    answer: 'none',
    'match-message': ''
  };
  const created = await sbFetch('/rest/v1/system', {
    method: 'POST',
    headers: { 'Prefer': 'return=representation' },
    body: JSON.stringify(newUser)
  });
  if (created && created[0]) {
    loginUser(created[0]);
    return true;
  }
  return false;
}
