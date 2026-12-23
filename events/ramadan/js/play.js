// play.js — صفحة اللعبة: شرح القواعد ثم بدء الماتش
(function () {
  const { $, modal } = UI;
  const name = document.querySelector('main').dataset.game;
  const game = { fawazeer: window.Fawazeer, quiz: window.Quiz, memory: window.Memory, words: window.Words }[name];
  const daily = name === 'fawazeer' || name === 'quiz';
  const PER = window.RAMADAN_CONFIG.quizQuestionSeconds;
  const { win, lose } = window.RAMADAN_CONFIG.open;
  const prize = `<li>الفوز: +${win.level} نقاط صدارة و ${win.coin} كوين.</li><li>لو الوقت خلص: ${lose.level} نقطة صدارة.</li><li>أدوار بلا حدود.</li>`;
  const rules = {
    fawazeer: '<h3>فوازير رمضان</h3><ul><li>١٤ فزورة، والجائزة لحد ١٠٠٠ كوين.</li><li>٤٥ ثانية لكل فزورة.</li><li>غلطة واحدة تنهي الماتش، ومحطات الأمان ١٠٠ و ٥٠٠.</li><li>تقدر تنسحب بكوينزك قبل ما تجاوب.</li><li>اتصال بصديق، تبديل، واستبعاد إجابة: مرتين لكل واحدة.</li></ul>',
    quiz: `<h3>المسابقة الدينية</h3><ul><li>٣ دقايق، و${PER.toLocaleString('ar-EG')} ثانية لكل سؤال.</li><li>لو وقت السؤال خلص يتحسب غلط.</li><li>الصح أكتر: +١٠ صدارة و ٨٠ كوين.</li><li>الغلط أكتر: −٣ صدارة.</li><li>تعادل: صفر.</li></ul>`,
    memory: `<h3>ذاكرة السحور</h3><ul><li>اقلب كارتين وطابق كل أكلة مع أختها.</li><li>عندك ٣ دقايق للدور.</li><bdi></bdi>${prize}</ul>`,
    words: `<h3>دوّر على رمضان</h3><ul><li>كلمة «رمضان» مستخبية مرة واحدة: أفقي أو رأسي أو مايل، وممكن معكوسة.</li><li>اسحب من أول حرف لآخره، أو المس أول حرف ثم آخر حرف.</li>${prize}</ul>`
  }[name].replace('<bdi></bdi>', '');

  function intro() {
    const done = daily && Account.user && Account.playedToday(name);
    $('intro').innerHTML = rules + `<p class="muted">${done ? 'لعبت مباراة اليوم — عد غداً 🌙' : daily ? 'ليك ماتش واحد في اليوم، وقفل الصفحة أثناءه بينهيه.' : 'لو خرجت في نص الدور يتحسب خسارة.'}</p><div class="row"></div>`;
    const row = $('intro').querySelector('.row');
    const button = (text, kind, run) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + kind; b.textContent = text; b.onclick = run;
      row.appendChild(b);
    };
    if (!Account.user) button('سجّل دخولك للعب', 'gold', () => { location.href = '/'; });
    else if (!done) button('يلا نبدأ', 'gold', () => {
      Sound.unlock();
      if (daily && Account.playedToday(name)) return intro();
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
