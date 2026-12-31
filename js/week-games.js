// week-games.js — قسم ألعاب المهارة اليومية في الصفحة الرئيسية (لإضافة لعبة جديدة: املأ url و sim في يومها)
(function () {
  const DAYS = [
    { id: 'Saturday', name: 'مغامرة السبت', url: '/week/suterday/game', sim: 'sat' },
    { id: 'Sunday', name: 'مغامرة الأحد', url: '/week/sunday/game', sim: 'sun' },
    { id: 'Monday', name: 'مغامرة الاثنين', url: '/week/monday/game', sim: 'mon' },
    { id: 'Tuesday', name: 'مغامرة الثلاثاء', url: '/week/tuesday/game', sim: 'tue' },
    { id: 'Wednesday', name: 'مغامرة الأربعاء' },
    { id: 'Thursday', name: 'مغامرة الخميس' },
    { id: 'Friday', name: 'مغامرة الجمعة' }
  ];
  const FEE = 15, $ = id => document.getElementById(id);
  let offset = 0, shown = null, stop = null, visible = false;

  // الساعة بتوقيت القاهرة (مصححة بوقت السيرفر)
  function cairo() {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', weekday: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(Date.now() + offset)).forEach(x => p[x.type] = x.value);
    return { day: DAYS.findIndex(d => d.id === p.weekday), secs: p.hour * 3600 + p.minute * 60 + +p.second };
  }
  const pad = n => String(n).padStart(2, '0');

  function tick() {
    const now = cairo(), today = shown === now.day;
    let left = today ? 86400 - now.secs : ((shown - now.day + 7) % 7) * 86400 - now.secs;
    const d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600), m = Math.floor(left % 3600 / 60), s = left % 60;
    $('wg-timer-label').textContent = today ? 'تنتهي خلال' : 'تفتح بعد';
    // كل وحدة في مربع، ومربع الأيام يظهر فقط لو باقي يوم أو أكتر
    const units = [[h, 'ساعة'], [m, 'دقيقة'], [s, 'ثانية']];
    if (d) units.unshift([d, 'يوم']);
    $('wg-timer').innerHTML = units.map(([v, name]) => `<span class="wg-box"><b>${pad(v)}</b><small>${name}</small></span>`).join('<i>:</i>');
    const game = DAYS[shown], play = $('wg-play');
    play.disabled = !game.url || !today; // الأدمن يدخل أي يوم من رابط اللعبة مباشرة
    play.textContent = !game.url ? 'قريباً' : today ? `ادخل اللعبة • ${FEE} coin` : '🔒 مقفولة';
  }

  function runSim() {
    if (stop) { stop(); stop = null; }
    const c = $('wg-sim'), sim = DAYS[shown].sim && window.WeekSim && window.WeekSim[DAYS[shown].sim];
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    if (sim && visible) stop = sim(c);
  }

  function show(i) {
    shown = (i + 7) % 7;
    $('wg-title').textContent = DAYS[shown].name;
    $('wg-sub').textContent = DAYS[shown].url ? 'نافس على أعلى سكور واجمع كوينز' : 'قريباً';
    $('wg-msg').textContent = '';
    tick(); runSim();
  }

  $('wg-left').onclick = () => show(shown + 1);   // الأيسر: اليوم التالي
  $('wg-right').onclick = () => show(shown - 1);  // الأيمن: اليوم السابق
  $('wg-play').onclick = async () => {
    const msg = $('wg-msg'), btn = $('wg-play');
    if (window.isPhone()) { msg.textContent = window.PHONE_MSG; return; }
    if (typeof currentUser === 'undefined' || !currentUser) { msg.textContent = 'سجّل الدخول أولاً لتلعب'; return; }
    btn.disabled = true;
    const r = await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=coin`, { method: 'GET' });
    btn.disabled = false;
    if (!Array.isArray(r) || !r[0]) { msg.textContent = 'تعذّر الاتصال، حاول تاني'; return; }
    if ((r[0].coin || 0) < FEE) { msg.textContent = `محتاج ${FEE} coin. العب أي مباراة لكسب الكوينز 🎮`; return; }
    location.href = DAYS[shown].url; // الخصم يتم داخل صفحة اللعبة
  };

  show(cairo().day);
  setInterval(tick, 1000);
  fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(r => {
    const t = Date.parse(r.headers.get('date'));
    if (t) { offset = t + 1000 * (+r.headers.get('age') || 0) - Date.now(); show(cairo().day); }
  }).catch(() => {});
  // المحاكاة تشتغل بس لما القسم يكون ظاهر
  new IntersectionObserver(e => { visible = e[0].isIntersecting; runSim(); }).observe($('wg-card'));
})();
