// guard.js — يُحمَّل في <head> كل صفحة عامة: المحظور يُعاد توجيهه فوراً قبل ظهور المحتوى
(function () {
  try {
    if (localStorage.getItem('genius_blocked') === '1' && !/^\/blocked/.test(location.pathname)) {
      location.replace('/blocked');
    }
  } catch (e) {}
})();
