// gate.js — الصفحة لا تفتح إلا في رمضان (أو للأدمن)
(function () {
  const CFG = window.RAMADAN_CONFIG;
  const onWait = /\/wait(\.html)?$/.test(location.pathname);

  // وقت السيرفر حتى لا يؤثر تغيير ساعة الجهاز
  async function serverNow() {
    try {
      const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' });
      const d = Date.parse(r.headers.get('date'));
      if (d) return d;
    } catch (e) {}
    return Date.now();
  }
  const cairoDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);

  function isRamadan(t) {
    const day = cairoDay(t);
    const manual = CFG.overrides.filter(o => o.start.slice(0, 4) === day.slice(0, 4));
    if (manual.length) return manual.some(o => day >= o.start && day <= o.end);
    const month = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'Africa/Cairo', month: 'numeric' }).format(t);
    return parseInt(month, 10) === 9;
  }

  async function isAdmin() {
    let u = null;
    try { u = JSON.parse(localStorage.getItem('genius_user') || 'null'); } catch (e) {}
    if (!u || !u.id) return false;
    const r = await sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(u.id)}&select=status`, { method: 'GET' }, 1);
    return Array.isArray(r) && !!r[0] && r[0].status === 'admin';
  }

  window.RamadanClock = { offset: 0, now() { return Date.now() + this.offset; }, day() { return cairoDay(this.now()); } };
  window.ramadanGate = (async () => {
    const t = await serverNow();
    RamadanClock.offset = t - Date.now();
    const ramadan = isRamadan(t);
    if (onWait) {
      if (ramadan) location.replace('/events/ramadan/main.html');
      return !ramadan;
    }
    if (ramadan || await isAdmin()) {
      document.documentElement.classList.add('gate-ok');
      return true;
    }
    location.replace('/events/ramadan/wait.html');
    return false;
  })();
})();
