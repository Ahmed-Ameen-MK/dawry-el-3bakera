// store-ui.js — عرض المتجر بتصميم التطبيق. الأسعار والشراء من ../js/store.js
const COIN = `<img src="../coin.png" alt="" onerror="this.outerHTML='🪙'">`;
const safe = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function card(item, { owned, note, onclick, locked, info }) {
  const canBuy = currentUser && !locked && (currentUser.coin || 0) >= item.price;
  return `<article class="card${owned ? ' owned' : ''}">
    <div class="pic"><img src="${safe(item.img)}" alt="" onerror="this.style.display='none'"></div>
    <h3>${safe(item.name)}${info || ''}</h3><small>${note}</small>
    <button class="buy" ${canBuy ? `onclick="${onclick}"` : 'disabled'}>${locked ? 'تمتلكها' : `${COIN} ${item.price}`}</button>
  </article>`;
}

renderBalance = () => {
  document.getElementById('balance-area').innerHTML =
    `<small>رصيدك من الكوينز</small><b>${currentUser ? currentUser.coin || 0 : 0}</b>`;
};
renderExclusion = () => {
  document.getElementById('exclusion-grid').innerHTML = TOOL_ITEMS.map(t => {
    const n = storeData ? parseInt(storeData[t.key]) || 0 : 0;
    return card(t, { owned: n > 0, note: n ? `لديك ${n} استخدام` : '+3 استخدامات', onclick: `openConfirm('${t.key}',false,'tool')` });
  }).join('');
};
renderChars = () => {
  document.getElementById('chars-grid').innerHTML = CHARS.map(c => {
    const n = getCharCount(storeData, c.key), key = safe(c.key);
    return card(c, { owned: n > 0, note: n ? `لديك ${n} استخدام` : '+3 استخدامات', onclick: `openConfirm('${key}',true)`,
      info: `<button class="info" onclick="showCharInfo('${key}')" aria-label="معلومات"><i class="fa-solid fa-circle-info"></i></button>` });
  }).join('');
};
renderPrizes = () => {
  document.getElementById('prizes-grid').innerHTML = PRIZES.map(p => {
    const owned = !!storeData && storeData[p.key] == 1;
    return card(p, { owned, locked: owned, note: p.section, onclick: `openConfirm('${p.key}',false)` });
  }).join('');
};
renderMyFriends = () => {};

// قبل الشراء نأخذ الرصيد الحقيقي من الخادم ونمنع الضغط المزدوج
const basePurchase = confirmPurchase;
confirmPurchase = async () => {
  const btn = document.getElementById('modal-confirm-btn');
  if (btn.disabled || !currentUser) return;
  btn.disabled = true;
  const rows = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=coin`, { method: 'GET' });
  if (!Array.isArray(rows) || !rows[0]) { btn.disabled = false; return showToast('تعذّر الاتصال', true); }
  currentUser.coin = rows[0].coin || 0;
  await loadStoreData();
  await basePurchase();
  btn.disabled = false;
  btn.textContent = 'تأكيد الشراء';
};

document.querySelectorAll('[data-shelf]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-shelf]').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.shelf').forEach(s => { s.hidden = s.id !== b.dataset.shelf; });
});
