// game.js — ربط صفحات ألعاب التطبيق بالرئيسية. يُحمَّل بعد ملفات ../js
(function () {
  const app = () => (window.parent !== window && window.parent.closePage) ? window.parent : null;

  // زر البيت: أثناء المباراة يطلب التأكيد (closePage(true))
  window.appHome = () => app() ? app().closePage(true) : location.assign('main.html');
  const leave = () => app() ? app().closePage(false) : location.assign('main.html');
  window.goHome = leave;                                  // أزرار «الرئيسية» في نهاية اللعبة
  if (typeof window.closeMatch === 'function') window.closeMatch = leave;   // زر «متابعة» بعد المباراة
  // ملفات الأصوات في المجلد الرئيسي
  if (typeof window.playSound === 'function') {
    window.playSound = file => { try { const a = new Audio('../voices/' + file); a.volume = 0.85; a.play().catch(() => {}); } catch (e) {} };
  }
})();
