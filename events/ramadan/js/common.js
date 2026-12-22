// common.js — الشريط العلوي، التحميل، وتسوية الماتشات المقطوعة (مشترك بين الصفحات)
window.App = (function () {
  const { $ } = UI;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function wallet() {
    const u = Account.user;
    $('wallet').hidden = !u;
    $('profile').hidden = !u;
    if (!u) return;
    $('w-coin').textContent = u.coin || 0;
    $('w-level').textContent = u.level || 0;
    $('p-name').textContent = u.name || 'حسابي';
    const src = normalizeImg(u.avatar_url), img = $('p-img');
    if (src && img.getAttribute('src') !== src) {
      img.onload = () => { img.hidden = false; $('p-ico').hidden = true; };
      img.src = src;
    }
  }

  // يفحص رمضان ويحمّل الحساب؛ يرجع false لو الصفحة هتتحول
  async function ready() {
    if (!await ramadanGate) return false;
    if (Account.user) {
      await Account.refresh();
      Account.settle();
      await Account.flush();
    }
    wallet();
    return true;
  }

  // انتقال بالفانوس قبل فتح صفحة أخرى
  function go(url) {
    Lamp.show();
    setTimeout(() => { location.href = url; }, 900);
  }

  const mute = $('mute');
  const icon = () => { mute.textContent = Sound.muted ? '🔇' : '🔊'; };
  mute.onclick = () => { Sound.toggle(); icon(); };
  icon();
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  return { wallet, ready, go, wait, home: () => go('main.html') };
})();
