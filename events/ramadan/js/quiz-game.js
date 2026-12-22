// quiz-game.js — المسابقة الدينية: ٣ دقائق، الصح ضد الغلط
window.Quiz = (function () {
  const { $, show, modal, confetti, options } = UI;
  const SECONDS = 180;
  const PER = window.RAMADAN_CONFIG.quizQuestionSeconds;
  const GAP = 850;
  const WIN = { coin: 80, level: 10 }, LOSE = { coin: 0, level: -3 };
  let m = null, tick = null, deadline = 0, qEnd = 0, locked = false;

  const owns = () => { const s = Account.match('quiz') || {}; return s.id === m.id && !s.over; };
  // الأسئلة التي فات وقتها والصفحة متوقفة أو مقفولة تُحسب غلط
  const missed = (from, to) => to > from ? Math.floor((to - from) / (PER * 1000 + GAP)) : 0;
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
    qEnd = Date.now() + PER * 1000;
    m.qEnd = qEnd;
    Account.saveMatch('quiz', m);
    run();
  }
  function answer(btn, opt) {
    if (locked || !m) return;
    if (!owns()) return abort();
    locked = true;
    [...$('qz-options').children].forEach(b => { b.disabled = true; if (b.dataset.ok) b.classList.add('right'); });
    if (opt && opt.ok) { m.right++; Sound.right(); } else { m.wrong++; if (btn) btn.classList.add('bad'); Sound.wrong(); }
    score();
    Account.saveMatch('quiz', m);
    const current = m;
    setTimeout(() => { if (m === current) nextQuestion(); }, 850);
  }
  function run() {
    if (!m) return;
    const now = Date.now();
    const s = Math.max(0, Math.ceil((deadline - now) / 1000));
    $('qz-time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    $('qz-time').parentElement.style.setProperty('--p', s / SECONDS);
    $('qz-time').parentElement.classList.toggle('hurry', s <= 20);
    if (!locked) {
      const left = Math.max(0, qEnd - now);
      $('qz-qtime').textContent = Math.ceil(left / 1000);
      $('qz-qbar').style.width = left / (PER * 1000) * 100 + '%';
      $('qz-qbar').classList.toggle('hurry', left <= 5000);
      if (!left) {
        m.wrong += missed(qEnd, Math.min(now, deadline));
        answer(null, null);
      }
    }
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
      show('view-game');
      score();
      deadline = Date.now() + SECONDS * 1000;
      m.deadline = deadline;
      nextQuestion();
      tick = setInterval(run, 250);
      return true;
    },
    get playing() { return !!m; }
  };
})();
