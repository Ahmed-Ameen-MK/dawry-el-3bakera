// app-return.js — لو بدأ تسجيل الدخول من التطبيق ورجع على الموقع، نعيده للتطبيق
// يجب تحميله في <head> قبل أي كود يقرأ access_token
(function () {
  if (location.hash.indexOf('access_token=') < 0) return;
  var mark = null;
  try {
    mark = JSON.parse(localStorage.getItem('dawry_oauth_return') || 'null');
    localStorage.removeItem('dawry_oauth_return');
  } catch (e) {}
  if (!mark || Date.now() - mark.t > 10 * 60 * 1000) return;

  var hash = location.hash;
  if (mark.to === 'web') { location.replace('/app/main' + hash); return; }

  history.replaceState(null, '', location.pathname);   // حتى لا يسجّل الموقع الدخول هنا
  var link = 'dawry3bakera://auth' + hash;
  document.addEventListener('DOMContentLoaded', function () {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#070b1c;color:#fff;font-family:sans-serif;text-align:center';
    var title = document.createElement('b');
    title.textContent = 'تم تسجيل الدخول';
    var back = document.createElement('a');
    back.href = link;
    back.textContent = 'العودة إلى التطبيق';
    back.style.cssText = 'padding:14px 34px;border-radius:6px;background:#ffc61a;color:#1a1200;font-weight:700;text-decoration:none';
    box.appendChild(title); box.appendChild(back);
    document.body.appendChild(box);
    location.href = link;
  });
})();
