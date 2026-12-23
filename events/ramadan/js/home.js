// home.js — الصفحة الرئيسية للفعالية: البداية، الكروت، وصندوق ليلة القدر
(function () {
  const { $, modal, confetti } = UI;
  const BOX = window.RAMADAN_CONFIG.box;
  const AR = n => Number(n).toLocaleString('ar-EG', { useGrouping: false });
  let opening = false;

  function cards() {
    for (const card of document.querySelectorAll('.game-card')) {
      const done = Account.user && 'daily' in card.dataset && Account.playedToday(card.dataset.game);
      card.classList.toggle('done', !!done);
      card.querySelector('.play').textContent = !Account.user ? 'سجّل دخولك للعب' : done ? 'لعبت مباراة اليوم — عد غداً' : 'ابدأ اللعب';
    }
    $('guest').hidden = !!Account.user;
  }

  function box() {
    const s = RamadanClock.box(BOX.day);
    if (!s) return;
    const opened = Account.user && Account.boxOpened(s.season);
    let left = Math.max(0, Math.floor((s.at - RamadanClock.now()) / 1000));
    if (s.open) left = 0;
    $('cd-d').textContent = Math.floor(left / 86400);
    $('cd-h').textContent = String(Math.floor(left / 3600) % 24).padStart(2, '0');
    $('cd-m').textContent = String(Math.floor(left / 60) % 60).padStart(2, '0');
    $('cd-s').textContent = String(left % 60).padStart(2, '0');
    $('qadr').classList.toggle('opened', !!opened);
    const btn = $('qadr-open');
    btn.hidden = !s.open || !!opened;     // لا يظهر أي زر قبل الموعد
    btn.disabled = opening;
    const img = $('qadr-img'), src = `/events/ramadan/files/${s.open ? 'opened' : 'closed'}-box.png?v=1`;
    if (img.getAttribute('src') !== src) img.src = src;
    $('countdown').hidden = s.open;
    $('qadr-note').textContent = opened ? 'فتحت الصندوق، تقبّل الله منكم ✨' : s.open ? 'الصندوق جاهز للفتح!' : `يفتح يوم ${AR(BOX.day)} رمضان، باقي على فتحه:`;
    $('qadr-cost').textContent = AR(BOX.cost);
  }

  async function openBox() {
    const s = RamadanClock.box(BOX.day);
    if (opening || !s.open || Account.boxOpened(s.season)) return;
    opening = true; box();
    const res = await Account.spend(BOX.cost, BOX.coin, BOX.level);
    opening = false;
    App.wallet();
    if (res === 'ok') {
      Account.setBoxOpened(s.season);
      confetti(); Sound.unlock(); Sound.win();
      const gain = [BOX.level && `+${BOX.level} نقطة صدارة`, BOX.coin && `+${BOX.coin} كوين`].filter(Boolean).join(' و ');
      modal(`<h3>✨ ليلة مباركة</h3><p>فتحت صندوق ليلة القدر</p><p class="big-num"><bdi>${gain}</bdi></p>`, [{ text: 'تمام', kind: 'gold' }]);
    } else {
      modal(res === 'poor' ? `<h3>رصيدك مش كفاية</h3><p>محتاج ${AR(BOX.cost)} كوين لفتح الصندوق.</p>` : '<h3>تعذّر الاتصال</h3><p>ما اتخصمش أي كوين، حاول تاني.</p>', [{ text: 'تمام', kind: 'gold' }]);
    }
    box();
  }

  $('qadr-open').onclick = () => {
    if (!Account.user) { location.href = '/'; return; }
    modal(`<h3>تفتح الصندوق؟</h3><p>هيتخصم ${AR(BOX.cost)} كوين من رصيدك.</p>`, [{ text: 'افتح', kind: 'gold', run: openBox }, { text: 'لسه' }]);
  };
  document.querySelectorAll('.game-card .play').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      const card = a.closest('[data-game]');
      if (!Account.user) { location.href = '/'; return; }
      if ('daily' in card.dataset && Account.playedToday(card.dataset.game)) return modal('<h3>🌙 لعبت مباراة اليوم</h3><p>ليك ماتش واحد كل يوم، تعالى بكرة.</p>', [{ text: 'تمام', kind: 'gold' }]);
      App.go(a.getAttribute('href'));
    };
  });

  async function boot() {
    let seen = false;
    try { seen = sessionStorage.getItem('rmd_splash') === '1'; } catch (e) {}
    const splash = $('splash'), trans = $('trans');
    if (seen) splash.remove();
    else {
      // المرحلة ١: صورة التصميم، المرحلة ٢: تعتيم وفانوس
      document.body.classList.add('splashing');
      trans.classList.remove('on');
      await App.wait(2000);
    }
    Lamp.show();
    const started = Date.now();
    if (!await App.ready()) return;
    cards(); box();
    setInterval(box, 1000);
    setInterval(cards, 30000);
    await App.wait(Math.max(0, (seen ? 900 : 2800) - (Date.now() - started)));
    Lamp.hide();
    if (seen) return;
    // تفتح الصفحة على طول؛ والصوت مع أول لمسة لأن المتصفح يمنعه قبلها
    splash.classList.add('gone');
    addEventListener('pointerdown', () => Sound.intro(), { once: true });
    try { sessionStorage.setItem('rmd_splash', '1'); } catch (e) {}
  }
  boot();
})();
