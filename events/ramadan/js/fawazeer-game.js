// fawazeer-game.js — فوازير رمضان بنظام «من سيربح المليون»
window.Fawazeer = (function () {
  const { $, esc, show, modal, closeModal, confetti, options } = UI;
  const LADDER = [0, 10, 20, 50, 100, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];
  const SAFE = [4, 9];          // محطات الأمان: 100 و 500
  const SECONDS = 45;
  const FRIENDS = [
    { icon: '🥁', name: 'عم رمضان المسحراتي', rate: .6, say: 'وأنا بطبّل في الحارة سمعتها… أظن' },
    { icon: '👵', name: 'الحاجة أم أحمد', rate: .75, say: 'يا حبيبي دي فزورة قديمة، غالباً' },
    { icon: '🧔', name: 'الأستاذ نور الحكيم', rate: .9, say: 'فكّرت فيها كويس، وأرشّح' }
  ];
  let m = null, tick = null, deadline = 0, locked = false, item = null;

  const floor = step => step >= SAFE[1] ? LADDER[SAFE[1]] : step >= SAFE[0] ? LADDER[SAFE[0]] : 0;
  const owns = () => (Account.match('fawazeer') || {}).id === m.id;

  function ladder() {
    $('fz-ladder').innerHTML = LADDER.map((v, i) =>
      `<li class="${i === m.step ? 'now' : ''} ${i < m.step ? 'done' : ''} ${SAFE.includes(i) ? 'safe' : ''}"><span>${i}</span><b>${v}</b></li>`).reverse().join('');
    const now = $('fz-ladder').querySelector('.now');
    if (now) $('fz-ladder').scrollLeft += now.getBoundingClientRect().left - $('fz-ladder').getBoundingClientRect().left - $('fz-ladder').clientWidth / 2;
    $('fz-bank').textContent = LADDER[m.step];
  }
  function lifelines() {
    document.querySelectorAll('[data-life]').forEach(b => {
      const k = b.dataset.life;
      b.querySelector('em').textContent = m.lives[k];
      b.disabled = locked || !m.lives[k] || m.used[k];
    });
  }

  function nextQuestion() {
    const index = m.queue.shift();
    item = FAWAZEER[index];
    Account.markSeen('fawazeer', index);
    m.used = {};
    locked = false;
    $('fz-num').textContent = `الفزورة ${m.step + 1} من ${LADDER.length - 1} — على ${LADDER[m.step + 1]} كوين`;
    $('fz-q').textContent = item[0];
    $('fz-hint').innerHTML = '';
    options($('fz-options'), item, answer);
    ladder(); lifelines();
    Account.saveMatch('fawazeer', m);
    startTimer();
  }

  function startTimer(left = SECONDS) {
    clearInterval(tick);
    deadline = Date.now() + left * 1000;
    const run = () => {
      const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      $('fz-time').textContent = s;
      $('fz-time').parentElement.style.setProperty('--p', s / SECONDS);
      $('fz-time').parentElement.classList.toggle('hurry', s <= 10);
      if (!s) answer(null);
    };
    run();
    tick = setInterval(run, 250);
  }

  function answer(btn, opt) {
    if (locked) return;
    if (!owns()) return abort();
    locked = true;
    clearInterval(tick);
    closeModal();
    lifelines();
    const all = [...$('fz-options').children];
    all.forEach(b => { b.disabled = true; });
    if (btn) btn.classList.add('picked');
    Sound.click();
    setTimeout(() => {
      all.find(b => b.dataset.ok).classList.add('right');
      if (btn && opt.ok) {
        Sound.right();
        m.step++;
        ladder();
        Account.saveMatch('fawazeer', m);
        setTimeout(() => m.step === LADDER.length - 1 ? finish(LADDER[m.step], 'top') : nextQuestion(), 1500);
      } else {
        if (btn) btn.classList.add('bad');
        Sound.wrong();
        setTimeout(() => finish(floor(m.step), btn ? 'wrong' : 'time'), 2200);
      }
    }, btn ? 1100 : 0);
  }

  function finish(prize, why) {
    clearInterval(tick);
    if (!owns()) return abort();
    m.over = true;
    Account.saveMatch('fawazeer', m);
    const saved = Account.reward(prize, 0);
    const title = { top: '🏆 ختمت السلم كله!', wrong: 'إجابة غلط', time: '⏰ خلص الوقت', quit: 'انسحاب ذكي' }[why];
    if (prize) { confetti(); Sound.win(); }
    modal(`<h3>${title}</h3><p class="big-num">${prize}<small>كوين</small></p><p>انتهى ماتش اليوم، نشوفك بكرة 🌙</p><p id="fz-save" class="muted"></p>`,
      [{ text: 'رجوع للفعاليات', kind: 'gold', run: () => App.home() }]);
    saved.then(ok => { if (!ok && $('fz-save')) $('fz-save').textContent = 'تعذّر الاتصال، الجائزة هتتضاف أول ما تفتح الصفحة تاني.'; App.wallet(); });
    m = null;
  }
  function abort() { clearInterval(tick); m = null; App.home(); }

  const life = {
    swap() {
      const index = m.queue.shift();
      item = FAWAZEER[index];
      Account.markSeen('fawazeer', index);
      $('fz-q').textContent = item[0];
      $('fz-hint').innerHTML = '';
      m.used = { swap: true };
      options($('fz-options'), item, answer);
      startTimer();
    },
    remove() {
      const wrong = [...$('fz-options').children].filter(b => !b.dataset.ok && !b.classList.contains('gone'));
      const b = wrong[Math.floor(Math.random() * wrong.length)];
      b.classList.add('gone');
      b.disabled = true;
    },
    friend() {
      const left = Math.max(1, Math.ceil((deadline - Date.now()) / 1000));
      clearInterval(tick);
      modal('<h3>📞 تتصل بمين؟</h3>', FRIENDS.map(f => ({
        text: `${f.icon} ${f.name}`,
        run() {
          modal(`<div class="ring">${f.icon}</div><p>جاري الاتصال بـ ${esc(f.name)}…</p>`);
          const current = m;
          setTimeout(() => {
            if (m !== current || !m) return;
            const open = [...$('fz-options').children].filter(b => !b.classList.contains('gone'));
            const wrong = open.filter(b => !b.dataset.ok);
            const choice = Math.random() < f.rate ? open.find(b => b.dataset.ok) : wrong[Math.floor(Math.random() * wrong.length)];
            $('fz-hint').innerHTML = `${f.icon} <b>${esc(f.name)}:</b> ${esc(f.say)} «${esc(choice.querySelector('span').textContent)}»`;
            closeModal();
            startTimer(left);
          }, 1800);
        }
      })));
    }
  };

  function useLife(k) {
    if (!m || locked || !m.lives[k] || m.used[k]) return;
    if (!owns()) return abort();
    m.lives[k]--;
    Sound.click();
    life[k]();
    m.used[k] = true;
    Account.saveMatch('fawazeer', m);
    lifelines();
  }

  document.querySelectorAll('[data-life]').forEach(b => { b.onclick = () => useLife(b.dataset.life); });
  $('fz-quit').onclick = () => {
    if (!m || locked) return;
    modal(`<h3>تنسحب؟</h3><p>هتاخد <b>${LADDER[m.step]}</b> كوين وينتهي ماتش اليوم.</p>`, [
      { text: 'أيوه، انسحب', kind: 'gold', run: () => { if (m && !locked) { locked = true; finish(LADDER[m.step], 'quit'); } } },
      { text: 'أكمل اللعب' }
    ]);
  };

  return {
    start() {
      m = { id: Date.now(), day: RamadanClock.day(), step: 0, over: false, used: {}, lives: { friend: 2, swap: 2, remove: 2 },
            queue: Account.pick('fawazeer', FAWAZEER, LADDER.length + 2) };
      if (!Account.saveMatch('fawazeer', m)) { m = null; return false; }
      show('view-fawazeer');
      nextQuestion();
      return true;
    },
    // ماتش اتقفل في نصه → يتحسب على آخر محطة أمان
    settle() {
      const old = Account.match('fawazeer');
      if (old && !old.over) {
        Account.saveMatch('fawazeer', { ...old, over: true });
        Account.reward(floor(old.step), 0);
      }
    },
    get playing() { return !!m; }
  };
})();
