// quiz-game.js — المسابقة الدينية: ٣ دقائق، الصح ضد الغلط
window.Quiz = (function () {
  const { $, show, modal, confetti, options } = UI;
  const SECONDS = 180;
  const WIN = { coin: 80, level: 10 }, LOSE = { coin: 0, level: -3 };
  let m = null, tick = null, deadline = 0, locked = false;

  const owns = () => (Account.match('quiz') || {}).id === m.id;
  const outcome = s => s.right > s.wrong ? 'win' : s.right < s.wrong ? 'lose' : 'draw';
  const prize = r => r === 'win' ? WIN : r === 'lose' ? LOSE : { coin: 0, level: 0 };

  function score() {
    $('qz-right').textContent = m.right;
    $('qz-wrong').textContent = m.wrong;
    const total = m.right + m.wrong;
    $('qz-balance').style.width = (total ? m.right / total * 100 : 50) + '%';
  }
  function nextQuestion() {
    if (!m) return;
    if (!m.queue.length) return finish();
    const index = m.queue.shift();
    const item = RAMADAN_QUESTIONS[index];
    Account.markSeen('quiz', index);
    locked = false;
    $('qz-num').textContent = `السؤال ${m.right + m.wrong + 1}`;
    $('qz-q').textContent = item[0];
    options($('qz-options'), item, answer);
  }
  function answer(btn, opt) {
    if (locked || !m) return;
    if (!owns()) return abort();
    locked = true;
    [...$('qz-options').children].forEach(b => { b.disabled = true; if (b.dataset.ok) b.classList.add('right'); });
    if (opt.ok) { m.right++; Sound.right(); } else { m.wrong++; btn.classList.add('bad'); Sound.wrong(); }
    score();
    Account.saveMatch('quiz', m);
    const current = m;
    setTimeout(() => { if (m === current) nextQuestion(); }, 850);
  }
  function run() {
    const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    $('qz-time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    $('qz-time').parentElement.style.setProperty('--p', s / SECONDS);
    $('qz-time').parentElement.classList.toggle('hurry', s <= 20);
    if (!s) finish();
  }
  function finish() {
    clearInterval(tick);
    if (!m) return;
    if (!owns()) return abort();
    const result = outcome(m), p = prize(result);
    m.over = true;
    Account.saveMatch('quiz', m);
    const saved = Account.reward(p.coin, p.level);
    if (result === 'win') { confetti(); Sound.win(); }
    const title = { win: '🏆 مبروك، كسبت!', lose: 'خسرت المرة دي', draw: 'تعادل' }[result];
    const gain = { win: `+${WIN.level} نقاط صدارة و +${WIN.coin} كوين`, lose: `${LOSE.level} نقاط صدارة`, draw: 'لا مكسب ولا خسارة' }[result];
    modal(`<h3>${title}</h3>
      <div class="versus"><div class="ok"><b>${m.right}</b><small>صح</small></div><span>×</span><div class="no"><b>${m.wrong}</b><small>غلط</small></div></div>
      <p class="gain"><bdi>${gain}</bdi></p><p>انتهى ماتش اليوم، نشوفك بكرة 🌙</p><p id="qz-save" class="muted"></p>`,
      [{ text: 'رجوع للفعاليات', kind: 'gold', run: () => App.home() }]);
    saved.then(ok => { if (!ok && $('qz-save')) $('qz-save').textContent = 'تعذّر الاتصال، النتيجة هتتسجل أول ما تفتح الصفحة تاني.'; App.wallet(); });
    m = null;
  }
  function abort() { clearInterval(tick); m = null; App.home(); }

  return {
    start() {
      m = { id: Date.now(), day: RamadanClock.day(), right: 0, wrong: 0, over: false,
            queue: Account.pick('quiz', RAMADAN_QUESTIONS, 120) };
      if (!Account.saveMatch('quiz', m)) { m = null; return false; }
      show('view-quiz');
      score();
      nextQuestion();
      deadline = Date.now() + SECONDS * 1000;
      run();
      tick = setInterval(run, 250);
      return true;
    },
    settle() {
      const old = Account.match('quiz');
      if (old && !old.over) {
        Account.saveMatch('quiz', { ...old, over: true });
        const p = prize(outcome(old));
        Account.reward(p.coin, p.level);
      }
    },
    get playing() { return !!m; }
  };
})();
