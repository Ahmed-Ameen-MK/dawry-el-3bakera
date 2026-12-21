// store.js — المتجر (الشخصيات ديناميكية من جدول characters)

// ── بطاقة الاستبعاد ──
const EXCLUSION_ITEM = {
  key: 'exclusion',
  name: 'بطاقة الاستبعاد',
  section: 'أدوات المباراة',
  desc: 'استبعد اختياراً خاطئاً من بين الأربعة خيارات! يمنحك ×٣ استخدامات، ويمكن استخدامها ٣ مرات في السؤال الواحد.',
  price: 15,
  img: '/store/exclusion.png',
  badge: 'مميز',
  badgeClass: 'badge-char',
  isExclusion: true
};

// ── بطاقة استبدال السؤال ──
const REPLACE_ITEM = {
  key: 'replace',
  name: 'بطاقة استبدال السؤال',
  section: 'أدوات المباراة',
  desc: 'استبدل السؤال الحالي بسؤال جديد من قائمة الأسئلة. الوقت لا يُعاد! السؤال الجديد يُرى فقط من طرفك.',
  price: 10,
  img: '/store/replace.png',
  badge: 'استبدال',
  badgeClass: 'badge-char',
  isReplace: true
};

// ── بطاقة قلب السؤال للخصم ──
const FLIP_ITEM = {
  key: 'flip',
  name: 'بطاقة قلب السؤال',
  section: 'أدوات المباراة',
  desc: 'اقلب نص السؤال عند خصمك! تظهر الحروف معكوسة لديه فقط. تُزال تلقائياً بعد انتهاء السؤال.',
  price: 17,
  img: '/store/flip.png',
  badge: 'فوضى',
  badgeClass: 'badge-legendary',
  isFlip: true
};

const TOOL_ITEMS = [EXCLUSION_ITEM, REPLACE_ITEM, FLIP_ITEM];

// ── الجوائز الأربع ──
const PRIZES = [
  { key:'p1', vid:'/store/prize1vid.mp4', name:'المخ الفضي', section:'جوائز الصدارة', desc:'جائزة نادرة تُكلِّل العباقرة الذين يتجاوزون المستوى الفضي.', price:150, img:'/store/p1.png', badge:'نادر', badgeClass:'badge-rare' },
  { key:'p2', vid:'/store/prize2vid.mp4', name:'المخ الذهبي', section:'جوائز الصدارة', desc:'لقب ذهبي يُعلِن تفوقك على أغلب المنافسين في الدوري.', price:550, img:'/store/p2.png', badge:'ذهبي', badgeClass:'badge-rare' },
  { key:'p3', vid:'/store/prize3vid.mp4', name:'كأس العباقرة', section:'ألقاب أسطورية', desc:'الكأس الأسطورية التي تمنح حاملها مكانة مرموقة في لوحة الصدارة.', price:2500, img:'/store/p3.png', badge:'أسطوري', badgeClass:'badge-legendary' },
  { key:'p4', vid:'/store/prize4vid.mp4', name:'إمبراطور العباقرة', section:'ألقاب أسطورية', desc:'اللقب الأعلى. للعباقرة الحقيقيين الذين يسودون الدوري بلا منازع.', price:5000, img:'/store/p4.png', badge:'إمبراطور', badgeClass:'badge-legendary' }
];

// ── الشخصيات: ديناميكية من جدول characters ──
let CHARS = [];
function buildDetails(c) {
  const d = [`نسبة الإجابة الصحيحة: ${Math.round(c.correctRate * 100)}%`];
  if (c.words.length) d.push(`ترتفع النسبة إلى 90% عند وجود: ${c.words.slice(0, 12).join('، ')}`);
  d.push(`مدة التفكير: ${Math.round(c.thinkTime / 1000)} ثانية`);
  return d;
}
function toStoreChar(c) {
  return { key: c.key, name: c.name, nameEn: '', img: c.img, price: c.price, priceType: 'normal',
    badge: c.features[0] || 'صديق', badgeClass: 'badge-char', props: c.features, desc: c.desc, details: buildDetails(c) };
}
async function loadCharsFromDb() {
  const list = await loadCharacters();
  CHARS = list.map(toStoreChar);
}

// ── أدوات التنسيق والتسعير ──
const fmt = n => Number(n || 0).toLocaleString('en-US');
const coinImg = (cls = '') => `<img class="coin-ico ${cls}" src="/coin.png" alt="" onerror="this.outerHTML='🪙'">`;

// السعر يتضاعف حسب ما يملكه المستخدم: أكثر من 3 → ×2 ، أكثر من 6 → ×4
function priceMult(n) { return n > 6 ? 4 : n > 3 ? 2 : 1; }
function ownedOf(item) {
  if (PRIZES.includes(item)) return 0;           // الجوائز تُشترى مرة واحدة
  return getCharCount(storeData, item.key);
}
function getPrice(item) { return item.price * priceMult(ownedOf(item)); }
function priceHtml(item, prefix = '') {
  const m = priceMult(ownedOf(item));
  const extra = m > 1
    ? `<span class="price-mult" title="السعر الأصلي ${fmt(item.price)}">×${m}</span>`
    : '';
  return `<div class="item-price">${prefix}${coinImg()}<span class="price-num">${fmt(getPrice(item))}</span>${extra}</div>`;
}

let storeData = null;
let pendingItem = null;
let pendingIsChar = false;

function loadUser() {
  try {
    const saved = localStorage.getItem('genius_user');
    if (saved) currentUser = JSON.parse(saved);
  } catch {}
}

function renderBalance() {
  const el = document.getElementById('balance-area');
  if (!currentUser) {
    el.innerHTML = `<div class="not-logged"><i class="fa-solid fa-circle-info" style="margin-left:6px;color:var(--blue)"></i> يجب <a href="/">تسجيل الدخول</a> لتتمكن من الشراء</div>`;
    return;
  }
  const coins = currentUser.coin || 0;
  el.innerHTML = `
    <div class="balance-card">
      <div>
        <div class="lbl">رصيدك من العملات</div>
        <div class="pts">${coinImg('coin-lg')}<span>${fmt(coins)}</span></div>
        <div class="user-name">${currentUser.name || ''}</div>
      </div>
      <i class="fa-solid fa-wallet balance-wallet"></i>
    </div>`;
}

async function loadStoreData() {
  if (!currentUser) return null;
  const res = await sbFetch(`/rest/v1/store?id=eq.${currentUser.id}&select=*`);
  storeData = (res && res[0]) ? res[0] : null;
  return storeData;
}

// ── رسم أدوات المباراة (استبعاد + استبدال + قلب) ──
function renderExclusion() {
  const grid = document.getElementById('exclusion-grid');
  const coins = currentUser ? (currentUser.coin || 0) : 0;
  grid.innerHTML = TOOL_ITEMS.map(item => {
    const count = storeData ? (parseInt(storeData[item.key]) || 0) : 0;
    const canAfford = coins >= getPrice(item);
    const ownedSection = count > 0 ? `<div class="item-owned-count"><i class="fa-solid fa-circle-check"></i> لديك ${count} استخدام</div>` : '';
    let btnHtml = '';
    if (!currentUser) {
      btnHtml = `<button class="buy-btn no-funds" onclick="window.location.href='/'"><i class="fa-solid fa-arrow-right-to-bracket"></i> سجّل الدخول</button>`;
    } else if (canAfford) {
      btnHtml = `<button class="buy-btn available" onclick="openConfirm('${item.key}',false,'tool')"><i class="fa-solid fa-bag-shopping"></i> شراء (+3 استخدامات)</button>`;
    } else {
      btnHtml = `<button class="buy-btn no-funds"><i class="fa-solid fa-lock"></i> نقاط غير كافية</button>`;
    }
    const icon = item.key === 'exclusion' ? 'fa-ban' : item.key === 'replace' ? 'fa-arrows-rotate' : 'fa-rotate';
    const iconColor = item.key === 'exclusion' ? '#e74c3c' : item.key === 'replace' ? '#0071e3' : '#7b2ff7';
    return `
    <div class="item-card${count>0?' owned':''}">
      <div class="item-img-wrap">
        <img src="${item.img}" alt="${item.name}" onerror="this.style.display='none';this.parentElement.style.background='linear-gradient(135deg,#e8e8ed,#f5f5f7)';this.parentElement.style.minHeight='120px'">
        <span class="item-badge ${item.badgeClass}">${item.badge}</span>
        <div class="item-section-label"><i class="fa-solid ${icon}" style="margin-left:5px;font-size:10px;opacity:0.85"></i>${item.section}</div>
      </div>
      <div class="item-body">
        <div class="item-name"><i class="fa-solid ${icon}" style="color:${iconColor};font-size:13px"></i> ${item.name}</div>
        <div class="item-desc">${item.desc}</div>
        ${ownedSection}
        ${priceHtml(item)}
        ${btnHtml}
      </div>
    </div>`;
  }).join('');
}


function renderPrizes() {
  const grid = document.getElementById('prizes-grid');
  const coins = currentUser ? (currentUser.coin || 0) : 0;
  grid.innerHTML = PRIZES.map(item => {
    const owned = storeData && storeData[item.key] == 1;
    const canAfford = coins >= getPrice(item);
    let btnHtml = '';
    if (owned) {
      btnHtml = `<button class="buy-btn already-owned"><i class="fa-solid fa-check-circle"></i> تمتلكها بالفعل</button>`;
    } else if (!currentUser) {
      btnHtml = `<button class="buy-btn no-funds" onclick="window.location.href='/'"><i class="fa-solid fa-arrow-right-to-bracket"></i> سجّل الدخول</button>`;
    } else if (canAfford) {
      btnHtml = `<button class="buy-btn available" onclick="openConfirm('${item.key}',false)"><i class="fa-solid fa-bag-shopping"></i> شراء</button>`;
    } else {
      btnHtml = `<button class="buy-btn no-funds"><i class="fa-solid fa-lock"></i> نقاط غير كافية</button>`;
    }
    return `
    <div class="item-card${owned?' owned':''}">
      <div class="item-img-wrap">
        <img src="${item.img}" alt="${item.name}" onerror="this.style.display='none';this.parentElement.style.background='linear-gradient(135deg,#e8e8ed,#f5f5f7)';this.parentElement.style.minHeight='120px'">
        <span class="item-badge ${owned?'badge-owned':item.badgeClass}">${owned?'✓ تمتلكها':item.badge}</span>
        <div class="item-section-label"><i class="fa-solid fa-trophy" style="margin-left:5px;font-size:10px;opacity:0.85"></i>${item.section}</div>
      </div>
      <div class="item-body">
        <div class="item-name">${item.name}</div>
        <div class="item-desc">${item.desc}</div>
        ${priceHtml(item)}
        ${btnHtml}
      </div>
    </div>`;
  }).join('');
}

// ── رسم الشخصيات ──
function renderChars() {
  const grid = document.getElementById('chars-grid');
  const coins = currentUser ? (currentUser.coin || 0) : 0;
  grid.innerHTML = CHARS.map(ch => {
    const count = getCharCount(storeData, ch.key);
    const canAfford = coins >= getPrice(ch);
    const priceLabel = ch.priceType === 'upgrade'
      ? `<span style="font-size:11px;color:var(--blue);background:rgba(0,113,227,0.08);border:1px solid rgba(0,113,227,0.2);border-radius:12px;padding:1px 7px;margin-right:4px">ترقية</span>`
      : '';
    let btnHtml = '';
    if (!currentUser) {
      btnHtml = `<button class="buy-btn no-funds" onclick="window.location.href='/'"><i class="fa-solid fa-arrow-right-to-bracket"></i> سجّل الدخول</button>`;
    } else if (canAfford) {
      btnHtml = `<button class="buy-btn available" onclick="openConfirm('${ch.key}',true)"><i class="fa-solid fa-bag-shopping"></i> شراء (+3 استخدامات)</button>`;
    } else {
      btnHtml = `<button class="buy-btn no-funds"><i class="fa-solid fa-lock"></i> نقاط غير كافية</button>`;
    }
    const ownedSection = count > 0 ? `<div class="item-owned-count"><i class="fa-solid fa-circle-check"></i> لديك ${count} استخدام</div>` : '';
    const propsHtml = ch.props.map(p=>`<span class="char-prop-tag">${p}</span>`).join('');
    return `
    <div class="item-card${count>0?' owned':''}">
      <div class="char-img-container">
        <video class="char-bg-video" autoplay muted loop playsinline src="/store/card-bg.mp4"></video>
        <img src="${ch.img}" alt="${ch.name}" onerror="this.style.display='none'">
        <span class="item-badge ${ch.badgeClass}" style="position:absolute;top:12px;right:12px;z-index:2">${ch.badge}</span>
        <div class="item-section-label" style="z-index:2"><i class="fa-solid fa-user-graduate" style="margin-left:5px;font-size:10px;opacity:0.85"></i>${ch.name}</div>
      </div>
      <div class="item-body">
        <div class="item-name">
          ${ch.name}
          <button class="help-btn" onclick="showCharInfo('${ch.key}')" title="معلومات الشخصية"><i class="fa-solid fa-circle-question"></i></button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px">${propsHtml}</div>
        <div class="item-desc">${ch.desc}</div>
        ${ownedSection}
        ${priceHtml(ch, priceLabel)}
        ${btnHtml}
      </div>
    </div>`;
  }).join('');
}

// ── عرض معلومات شخصية ──
function showCharInfo(key) {
  const ch = CHARS.find(c=>c.key===key);
  if (!ch) return;
  document.getElementById('charinfo-img').src = ch.img || '';
  document.getElementById('charinfo-name').textContent = `${ch.name}`;
  document.getElementById('charinfo-props').innerHTML = ch.props.map(p=>`<span class="char-prop-tag">${p}</span>`).join('');
  document.getElementById('charinfo-list').innerHTML = ch.details.map(d=>`<li>${d}</li>`).join('');
  document.getElementById('modal-char-info').classList.add('show');
}
function closeCharInfo() { document.getElementById('modal-char-info').classList.remove('show'); }

// ── رسم قسم أصدقائي ──
function renderMyFriends() {
  if (!currentUser || !storeData) return;
  const section = document.getElementById('my-friends-section');
  const list = document.getElementById('my-friends-list');
  const friends = CHARS.filter(ch => {
    const count = getCharCount(storeData, ch.key);
    return count > 0;
  });
  if (friends.length === 0) {
    section.style.display = 'none';
    return;
  }
  section.style.display = 'block';
  list.innerHTML = `<div class="friends-list">${friends.map(ch=>{
    const count = getCharCount(storeData, ch.key);
    return `<div class="friend-card">
      <div class="friend-avatar"><img src="${ch.img}" alt="${ch.name}" onerror="this.parentElement.textContent='${ch.name[0]}'"></div>
      <div class="friend-info">
        <div class="friend-name">${ch.name}</div>
        <div class="friend-count-badge"><i class="fa-solid fa-bolt" style="font-size:9px"></i> ${count} استخدام</div>
      </div>
    </div>`;
  }).join('')}</div>`;
}

// ── فتح modal التأكيد ──
function openConfirm(key, isChar, type) {
  if (!currentUser) return;
  pendingIsChar = isChar;
  const pendingType = type || (isChar ? 'char' : 'prize');
  window._pendingType = pendingType;
  let item;
  if (pendingType === 'tool') {
    item = TOOL_ITEMS.find(t => t.key === key);
  } else if (pendingType === 'exclusion') {
    item = EXCLUSION_ITEM;
  } else {
    item = isChar ? CHARS.find(c=>c.key===key) : PRIZES.find(p=>p.key===key);
  }
  if (!item) return;
  pendingItem = item;
  const coins = currentUser.coin || 0;
  document.getElementById('modal-item-img').src = item.img;
  document.getElementById('modal-item-name').textContent = item.name;
  document.getElementById('modal-item-sub').textContent = (isChar || pendingType === 'exclusion')
    ? 'سيتم إضافة 3 استخدامات لهذه البطاقة.'
    : 'هل أنت متأكد من شراء هذه الجائزة؟';
  const price = getPrice(item);
  document.getElementById('modal-before').innerHTML = `${coinImg()} ${fmt(coins)}`;
  document.getElementById('modal-after').innerHTML = `${coinImg()} ${fmt(coins - price)}`;
  document.getElementById('modal-cost').textContent = fmt(price);
  document.getElementById('modal-confirm').classList.add('show');
}

function closeModal() {
  document.getElementById('modal-confirm').classList.remove('show');
  pendingItem = null;
}

// ── تنفيذ الشراء ──
async function confirmPurchase() {
  if (!currentUser || !pendingItem) return;
  const item = pendingItem;
  const isChar = pendingIsChar;
  const coins = currentUser.coin || 0;
  const price = getPrice(item);   // السعر المتضاعف حسب ما يملكه المستخدم الآن
  if (coins < price) { showToast('عملات غير كافية!', true); closeModal(); return; }

  const btn = document.getElementById('modal-confirm-btn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري الشراء...';

  const newCoins = coins - price;

  // 1) خصم العملات من جدول system
  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ coin: newCoins })
  });

  // 2) حساب القيمة الجديدة للعمود
  let storeUpdate = {};
  const pendingType = window._pendingType || (isChar ? 'char' : 'prize');
  const dynamicChar = isChar && !LEGACY_STORE_KEYS.includes(item.key);
  if (dynamicChar) {
    // شخصية جديدة → تُخزَّن داخل عمود chars (jsonb)
    if (!storeData) storeData = { id: currentUser.id, name: currentUser.name };
    storeUpdate = setCharCount(storeData, item.key, getCharCount(storeData, item.key) + 3);
  } else if (isChar || pendingType === 'exclusion' || pendingType === 'tool') {
    const currentCount = storeData ? (parseInt(storeData[item.key]) || 0) : 0;
    storeUpdate[item.key] = currentCount + 3;
  } else {
    storeUpdate[item.key] = 1;
  }

  // 3) upsert في جدول store (ينشئ أو يحدّث تلقائياً)
  await sbFetch(`/rest/v1/store`, {
    method: 'POST',
    headers: { 'Prefer': 'resolution=merge-duplicates' },
    body: JSON.stringify({ id: currentUser.id, name: currentUser.name, ...storeUpdate })
  });
  if (!storeData) storeData = { id: currentUser.id, name: currentUser.name };

  // 4) تحديث الحالة المحلية (مرة واحدة فقط)
  currentUser.coin = newCoins;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));

  if (dynamicChar) {
    /* storeData.chars حُدِّث مسبقاً */
  } else if (isChar || pendingType === 'exclusion' || pendingType === 'tool') {
    storeData[item.key] = storeUpdate[item.key];
  } else {
    storeData[item.key] = 1;
  }

  closeModal();
  renderBalance();
  renderExclusion();
  renderPrizes();
  renderChars();
  renderMyFriends();
  const pendingTypeLocal = window._pendingType || (isChar ? 'char' : 'prize');
  showToast(
    pendingTypeLocal === 'exclusion' ? `تم شراء بطاقة الاستبعاد! +3 استخدامات 🎉` :
    pendingTypeLocal === 'tool' ? `تم شراء ${item.name}! +3 استخدامات 🎉` :
    isChar ? `تم شراء ${item.name}! +3 استخدامات 🎉` :
    `تم شراء "${item.name}" بنجاح! 🎉`
  );
  btn.disabled = false;
  btn.innerHTML = '<i class="fa-solid fa-check"></i> تأكيد الشراء';

  // فيديو الجائزة بعد شراء كأس/جائزة (مرة واحدة)
  if (!isChar && pendingTypeLocal === 'prize' && item.vid) playPrizeVideo(item.vid);
}

// ── فيديو الجائزة: إخفاء كل الصفحة → خلفية سوداء → تشغيل الفيديو مرة واحدة → إرجاع كل شيء ──
function playPrizeVideo(src) {
  if (!src) return;
  const body = document.body, html = document.documentElement;
  // 1) إخفاء كل عناصر الـ body (display:none) مع حفظ حالتها
  const hidden = [];
  Array.from(body.children).forEach(el => {
    hidden.push([el, el.style.display]);
    el.style.setProperty('display', 'none', 'important');
  });
  const prev = { bodyBg: body.style.background, htmlBg: html.style.background, ov: body.style.overflow };
  // 2) body أسود
  body.style.setProperty('background', '#000', 'important');
  html.style.setProperty('background', '#000', 'important');
  body.style.overflow = 'hidden';
  // 3) الفيديو
  const v = document.createElement('video');
  v.setAttribute('playsinline', '');
  v.setAttribute('webkit-playsinline', '');
  v.playsInline = true;
  v.loop = false;
  v.controls = false;
  v.preload = 'auto';
  v.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;object-fit:contain;background:#000;display:block;opacity:1;visibility:visible;z-index:2147483647';
  v.src = src;
  body.appendChild(v);
  let done = false;
  const restore = () => {
    if (done) return; done = true;
    try { v.pause(); } catch (e) {}
    v.remove();
    hidden.forEach(([el, d]) => { el.style.display = d; });
    body.style.background = prev.bodyBg;
    html.style.background = prev.htmlBg;
    body.style.overflow = prev.ov;
  };
  v.addEventListener('ended', restore);
  v.addEventListener('error', restore);
  v.addEventListener('click', restore);
  const pr = v.play();
  if (pr && pr.catch) pr.catch(() => { v.muted = true; v.play().catch(restore); });
}

function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  t.querySelector('i').className = isError ? 'fa-solid fa-circle-xmark' : 'fa-solid fa-check-circle';
  t.querySelector('i').style.color = isError ? '#f87171' : '#4ade80';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

document.getElementById('modal-confirm').addEventListener('click', function(e) { if (e.target===this) closeModal(); });
document.getElementById('modal-char-info').addEventListener('click', function(e) { if (e.target===this) closeCharInfo(); });

async function init() {
  // جمع كل روابط الصور في المتجر لتحميلها مسبقاً
  await loadCharsFromDb();
  const allImgs = [
    ...PRIZES.map(p => p.img),
    ...CHARS.map(c => c.img).filter(Boolean),
    ...TOOL_ITEMS.map(t => t.img)
  ];

  // بدء التحميل المسبق
  const preloadPromises = allImgs.map(src => new Promise(resolve => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = src;
  }));

  // تحميل بيانات المستخدم والمتجر بالتوازي مع الصور
  loadUser();
  renderBalance();
  const [storeResult] = await Promise.all([
    loadStoreData(),
    Promise.all(preloadPromises)
  ]);

  // رسم المحتوى
  renderExclusion();
  renderPrizes();
  renderChars();
  renderMyFriends();

  // إخفاء شاشة التحميل بعد كل شيء
  const preloader = document.getElementById('store-preloader');
  preloader.classList.add('hidden');
  setTimeout(() => preloader.remove(), 450);
}
init();

// ── تصدير بيانات الشخصيات للاستخدام من index.html ──

