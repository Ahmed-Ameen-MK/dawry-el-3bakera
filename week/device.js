// ألعاب الأيام لا تدعم الهاتف حالياً (اللوحي وسطح المكتب فقط)
window.PHONE_MSG = 'اللعبة لا تدعم الهاتف حالياً! العب على جهاز سطح مكتب أو لوحي. نعمل على إصدار للهاتف حالياً.';
window.isPhone = function () {
  const ua = navigator.userAgent;
  if (/iPhone|iPod|Windows Phone|Android.*Mobile/i.test(ua)) return true;
  // هاتف مفعّل عليه "موقع سطح المكتب": شاشة لمس وأصغر ضلع فيها أقل من 600
  return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
};
