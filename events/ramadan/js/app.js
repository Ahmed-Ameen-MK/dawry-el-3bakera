// app.js — شاشة التحميل ثم الصفحة الرئيسية للفعالية
window.App = (function () {
  const { $, show, modal } = UI;
  const GAMES = { fawazeer: Fawazeer, quiz: Quiz };

  function wallet() {
    const u = Account.user;
    $('wallet').hidden = !u;
    if (u) { $('w-coin').textContent = u.coin || 0; $('w-level').textContent = u.level || 0; }
    $('guest').hidden = !!u;
  }
  function cards() {
    for (const name of Object.keys(GAMES)) {
      const card = $('card-' + name), done = Account.user && Account.playedToday(name);
      card.classList.toggle('done', !!done);
      card.querySelector('.play').textContent = !Account.user ? 'سجّل دخولك للعب' : done ? 'لعبت مباراة اليوم — عد غداً' : 'ابدأ اللعب';
    }
  }
  function home() { show('view-home'); wallet(); cards(); }

  function open(name) {
    if (!Account.user) { location.href = '/'; return; }
    if (Account.playedToday(name)) {
      return modal('<h3>🌙 لعبت مباراة اليوم</h3><p>ليك ماتش واحد كل يوم، تعالى بكرة.</p>', [{ text: 'تمام', kind: 'gold' }]);
    }
    const rules = name === 'fawazeer'
      ? '<h3>فوازير رمضان</h3><ul><li>١٤ فزورة، والجائزة لحد ١٠٠٠ كوين.</li><li>٤٥ ثانية لكل فزورة.</li><li>غلطة واحدة تنهي الماتش، ومحطات الأمان ١٠٠ و ٥٠٠.</li><li>تقدر تنسحب بكوينزك قبل ما تجاوب.</li><li>اتصال بصديق، تبديل، واستبعاد إجابة: مرتين لكل واحدة.</li></ul>'
      : '<h3>المسابقة الدينية</h3><ul><li>٣ دقايق وأكبر عدد من الأسئلة.</li><li>الصح أكتر: +١٠ صدارة و ٨٠ كوين.</li><li>الغلط أكتر: −٣ صدارة.</li><li>تعادل: صفر.</li></ul>';
    modal(rules + '<p class="muted">ليك ماتش واحد في اليوم، وقفل الصفحة أثناءه بينهيه.</p>', [
      { text: 'يلا نبدأ', kind: 'gold', run() {
        Sound.unlock();
        if (Account.playedToday(name)) return home();
        if (!GAMES[name].start()) modal('<h3>تعذّر بدء الماتش</h3><p>افتح الصفحة في نافذة عادية وحاول تاني.</p>', [{ text: 'تمام' }]);
      } },
      { text: 'لسه' }
    ]);
  }

  async function boot() {
    const bar = $('load-bar'), enter = $('enter');
    const started = Date.now();
    const timer = setInterval(() => { bar.style.width = Math.min(92, (Date.now() - started) / 32) + '%'; }, 60);
    if (!await ramadanGate) return;
    if (Account.user) {
      await Account.refresh();
      Fawazeer.settle();
      Quiz.settle();
      await Account.flush();
    }
    await new Promise(r => setTimeout(r, Math.max(0, 3200 - (Date.now() - started))));
    clearInterval(timer);
    bar.style.width = '100%';
    home();
    enter.classList.add('ready');
    enter.disabled = false;
  }

  $('enter').onclick = () => { Sound.intro(); $('loader').classList.add('gone'); document.body.classList.add('entered'); };
  const mute = $('mute');
  const icon = () => { mute.textContent = Sound.muted ? '🔇' : '🔊'; };
  mute.onclick = () => { Sound.toggle(); icon(); };
  icon();
  document.querySelectorAll('[data-game]').forEach(c => { c.querySelector('.play').onclick = () => open(c.dataset.game); });
  addEventListener('beforeunload', e => { if (Fawazeer.playing || Quiz.playing) { e.preventDefault(); e.returnValue = ''; } });
  // يوم جديد والصفحة مفتوحة
  setInterval(() => { if ($('view-home').classList.contains('on')) cards(); }, 30000);

  boot();
  return { home, wallet };
})();
