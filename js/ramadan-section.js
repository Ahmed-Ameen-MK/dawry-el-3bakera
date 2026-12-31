// قسم رمضان في الرئيسية: يظهر قبله بـ10 أيام (عد تنازلي) ويفتح طول الشهر ويختفي بعده
(function () {
  const sec = document.getElementById('ramadan-home'), CFG = window.RAMADAN_CONFIG || { overrides: [] };
  if (!sec) return;
  const fmt = (t, o, loc) => new Intl.DateTimeFormat(loc || 'en-CA', Object.assign({ timeZone: 'Africa/Cairo' }, o)).format(t);
  const dayOf = t => fmt(t, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  // نفس منطق events/ramadan/js/gate.js
  function isRamadan(day) {
    const manual = CFG.overrides.filter(o => o.start.slice(0, 4) === day.slice(0, 4));
    if (manual.length) return manual.some(o => day >= o.start && day <= o.end);
    return parseInt(fmt(Date.parse(day + 'T12:00:00Z'), { month: 'numeric' }, 'en-u-ca-islamic-umalqura'), 10) === 9;
  }
  function midnight(day) {
    let t = Date.parse(day + 'T00:00:00Z') - 4 * 3600000;
    while (dayOf(t) < day) t += 15 * 60000;
    return t;
  }
  let offset = 0, cache = {};
  function tick() {
    const now = Date.now() + offset, today = dayOf(now);
    if (cache.today !== today) {
      let n = -1;
      for (let i = 0; i <= 10 && n < 0; i++) if (isRamadan(addDays(today, i))) n = i;
      cache = { today, n, at: n > 0 ? midnight(addDays(today, n)) : 0 };
    }
    sec.hidden = cache.n < 0;
    if (cache.n < 0) return;
    const open = cache.n === 0, link = document.getElementById('rm-link');
    open ? link.setAttribute('href', '/events/ramadan/main') : link.removeAttribute('href');
    link.textContent = open ? 'ادخل فعاليات رمضان' : '🔒 يفتح أول يوم رمضان';
    document.getElementById('rm-title').textContent = open ? 'رمضان كريم 🌙' : 'رمضان قرّب 🌙';
    const box = document.getElementById('rm-count');
    box.hidden = open;
    if (!open) {
      const s = Math.max(0, Math.floor((cache.at - now) / 1000));
      box.innerHTML = [[s / 86400, 'يوم'], [s % 86400 / 3600, 'ساعة'], [s % 3600 / 60, 'دقيقة'], [s % 60, 'ثانية']]
        .map(([v, l]) => `<span><b>${String(Math.floor(v)).padStart(2, '0')}</b><small>${l}</small></span>`).join('');
    }
  }
  tick();
  setInterval(tick, 1000);
  fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(r => {
    const t = Date.parse(r.headers.get('date'));
    if (t) { offset = t + 1000 * (+r.headers.get('age') || 0) - Date.now(); cache = {}; tick(); }
  }).catch(() => {});
})();
