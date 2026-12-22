// play.js — صفحة اللعبة: شرح القواعد ثم بدء الماتش
(function () {
  const { $, modal } = UI;
  const name = document.querySelector('main').dataset.game;
  const game = name === 'fawazeer' ? Fawazeer : Quiz;
  const PER = window.RAMADAN_CONFIG.quizQuestionSeconds;
  const rules = name === 'fawazeer'
    ? '<h3>فوازير رمضان</h3><ul><li>١٤ فزورة، والجائزة لحد ١٠٠٠ كوين.</li><li>٤٥ ثانية لكل فزورة.</li><li>غلطة واحدة تنهي الماتش، ومحطات الأمان ١٠٠ و ٥٠٠.</li><li>تقدر تنسحب بكوينزك قبل ما تجاوب.</li><li>اتصال بصديق، تبديل، واستبعاد إجابة: مرتين لكل واحدة.</li></ul>'
    : `<h3>المسابقة الدينية</h3><ul><li>٣ دقايق، و${PER.toLocaleString('ar-EG')} ثانية لكل سؤال.</li><li>لو وقت السؤال خلص يتحسب غلط.</li><li>الصح أكتر: +١٠ صدارة و ٨٠ كوين.</li><li>الغلط أكتر: −٣ صدارة.</li><li>تعادل: صفر.</li></ul>`;

  function intro() {
    const done = Account.user && Account.playedToday(name);
    $('intro').innerHTML = rules + `<p class="muted">${done ? 'لعبت مباراة اليوم — عد غداً 🌙' : 'ليك ماتش واحد في اليوم، وقفل الصفحة أثناءه بينهيه.'}</p><div class="row"></div>`;
    const row = $('intro').querySelector('.row');
    const button = (text, kind, run) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + kind; b.textContent = text; b.onclick = run;
      row.appendChild(b);
    };
    if (!Account.user) button('سجّل دخولك للعب', 'gold', () => { location.href = '/'; });
    else if (!done) button('يلا نبدأ', 'gold', () => {
      Sound.unlock();
      if (Account.playedToday(name)) return intro();
      if (!game.start()) modal('<h3>تعذّر بدء الماتش</h3><p>افتح الصفحة في نافذة عادية وحاول تاني.</p>', [{ text: 'تمام' }]);
    });
    button('رجوع للفعاليات', '', App.home);
  }

  $('back').href = 'main.html';
  addEventListener('beforeunload', e => { if (game.playing) { e.preventDefault(); e.returnValue = ''; } });

  (async () => {
    Lamp.show();
    const started = Date.now();
    if (!await App.ready()) return;
    intro();
    await App.wait(Math.max(0, 1600 - (Date.now() - started)));
    Lamp.hide();
  })();
})();
