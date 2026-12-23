// round.js — دور محدود بوقت (للألعاب المفتوحة): فوز أو خسارة، وأدوار بلا حدود
window.Round = function (name, opts) {
  const { $, show, modal, confetti } = UI;
  const SECONDS = 180;
  const { win: WIN, lose: LOSE } = window.RAMADAN_CONFIG.open;
  let m = null, tick = null, deadline = 0;

  const owns = () => { const s = Account.match(name) || {}; return !!m && s.id === m.id && !s.over; };
  function stop() { clearInterval(tick); m = null; }
  function run() {
    const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    $('r-time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    $('r-time').parentElement.style.setProperty('--p', s / SECONDS);
    $('r-time').parentElement.classList.toggle('hurry', s <= 20);
    if (!s) end(false);
  }
  function end(won) {
    if (!m) return;
    if (!owns()) { stop(); return App.home(); }
    Account.saveMatch(name, { ...m, over: true });
    stop();
    if (opts.reveal) opts.reveal(won);
    const prize = won ? WIN : LOSE;
    const saved = Account.reward(prize.coin, prize.level);
    if (won) { confetti(); Sound.win(); } else Sound.wrong();
    const gain = won ? `+${WIN.level} نقاط صدارة و +${WIN.coin} كوين` : `${LOSE.level} نقطة صدارة`;
    setTimeout(() => {
      modal(`<h3>${won ? '🏆 كسبت الدور!' : '⏰ خلص الوقت'}</h3><p class="gain"><bdi>${gain}</bdi></p><p id="r-save" class="muted"></p>`,
        [{ text: 'دور جديد', kind: 'gold', run: () => api.start() }, { text: 'رجوع للفعاليات', run: App.home }]);
      saved.then(ok => { if (!ok && $('r-save')) $('r-save').textContent = 'تعذّر الاتصال، النتيجة هتتسجل أول ما تفتح الصفحة تاني.'; App.wallet(); });
    }, won ? 600 : 1800);
  }

  const api = {
    start() {
      stop();
      m = { id: Date.now(), over: false };
      if (!Account.saveMatch(name, m)) { m = null; return false; }
      show('view-game');
      opts.deal();
      deadline = Date.now() + SECONDS * 1000;
      run();
      tick = setInterval(run, 250);
      return true;
    },
    win: () => end(true),
    get playing() { return !!m; },
    get alive() { if (m && !owns()) { stop(); App.home(); } return !!m; }
  };
  return api;
};
