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

  const hijri = t => {
    const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'Africa/Cairo', month: 'numeric', day: 'numeric', year: 'numeric' }).formatToParts(t);
    const get = k => parseInt(p.find(x => x.type === k).value, 10);
    return { m: get('month'), d: get('day'), y: get('year') };
  };
  // أول لحظة (منتصف ليل القاهرة) في يوم ميلادي معين
  function cairoMidnight(day) {
    let t = Date.parse(day + 'T00:00:00Z') - 4 * 3600000;
    while (cairoDay(t) < day) t += 15 * 60000;
    return t;
  }
  const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

  // حالة صندوق ليلة القدر: مفتوح الآن، أو متى يُفتح
  function boxState(t, boxDay) {
    const today = cairoDay(t);
    const manual = CFG.overrides.find(o => o.end >= today);
    if (manual && manual.start.slice(0, 4) === today.slice(0, 4)) {
      const from = addDays(manual.start, boxDay - 1);
      return { open: today >= from, at: cairoMidnight(from), season: manual.start.slice(0, 4) };
    }
    for (let i = 0; i < 420; i++) {
      const day = addDays(today, i), h = hijri(Date.parse(day + 'T12:00:00Z'));
      if (h.m === 9 && h.d >= boxDay) return { open: i === 0, at: cairoMidnight(day), season: String(h.y) };
    }
    return null;
  }

  window.RamadanClock = {
    box(day) { return boxState(this.now(), day); }, offset: 0, now() { return Date.now() + this.offset; }, day() { return cairoDay(this.now()); } };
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
