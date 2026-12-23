// word-game.js — دوّر على كلمة «رمضان» في جدول الحروف
window.Words = (function () {
  const { $ } = UI;
  const COLS = 12, ROWS = 14;
  const WORD = 'رمضان';
  const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // أغلب الحشو من حروف الكلمة نفسها عشان البحث يبقى أصعب
  const FILL = 'رررمممضضضاااننن' + 'زوصطظعغفقيبتثلكهدذسشح';
  let grid = [], answer = [], anchor = null, last = '';
  const rand = n => Math.floor(Math.random() * n);

  // كل أماكن ظهور الكلمة في الاتجاهات الثمانية
  function occurrences() {
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of DIRS) {
      const cells = [];
      for (let i = 0; i < WORD.length; i++) {
        const y = r + dr * i, x = c + dc * i;
        if (y < 0 || y >= ROWS || x < 0 || x >= COLS || grid[y * COLS + x] !== WORD[i]) break;
        cells.push(y * COLS + x);
      }
      if (cells.length === WORD.length) out.push(cells);
    }
    return out;
  }

  function build() {
    let r, c, dr, dc;
    do {
      [dr, dc] = DIRS[rand(8)];
      r = rand(ROWS); c = rand(COLS);
    } while (r + dr * 4 < 0 || r + dr * 4 >= ROWS || c + dc * 4 < 0 || c + dc * 4 >= COLS || `${r},${c},${dr},${dc}` === last);
    last = `${r},${c},${dr},${dc}`;
    answer = [...WORD].map((_, i) => (r + dr * i) * COLS + c + dc * i);
    grid = Array.from({ length: COLS * ROWS }, () => FILL[rand(FILL.length)]);
    answer.forEach((cell, i) => { grid[cell] = WORD[i]; });
    // نكسر أي ظهور ثانٍ للكلمة
    let extra;
    while ((extra = occurrences().find(o => o.join() !== answer.join()))) {
      const free = extra.filter(i => !answer.includes(i));
      grid[free[rand(free.length)]] = FILL[rand(FILL.length)];
    }
  }

  const cells = () => $('word-board').children;
  function deal() {
    build();
    anchor = null;
    $('word-board').innerHTML = grid.map((ch, i) => `<button type="button" data-i="${i}">${ch}</button>`).join('');
  }
  function clear() {
    anchor = null;
    [...cells()].forEach(b => b.classList.remove('sel'));
  }

  // يرجّع خانات الخط المستقيم بين خانتين
  function line(a, b) {
    const r1 = Math.floor(a / COLS), c1 = a % COLS, r2 = Math.floor(b / COLS), c2 = b % COLS;
    const h = r2 - r1, w = c2 - c1, n = Math.max(Math.abs(h), Math.abs(w));
    if (!n || (h && w && Math.abs(h) !== Math.abs(w))) return null;
    return Array.from({ length: n + 1 }, (_, i) => (r1 + Math.sign(h) * i) * COLS + c1 + Math.sign(w) * i);
  }

  function check(a, b) {
    const path = line(a, b);
    clear();
    if (!path) return;
    const text = path.map(i => grid[i]).join('');
    if (text === WORD || [...text].reverse().join('') === WORD) {
      path.forEach(i => cells()[i].classList.add('hit'));
      round.win();
    } else {
      path.forEach(i => cells()[i].classList.add('miss'));
      Sound.wrong();
      setTimeout(() => path.forEach(i => cells()[i] && cells()[i].classList.remove('miss')), 450);
    }
  }

  const cellAt = e => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    return el && el.parentElement === $('word-board') ? Number(el.dataset.i) : null;
  };
  // اختيار بالسحب، أو بلمسة على أول حرف ثم آخر حرف
  let down = null;
  const board = $('word-board');
  if (board) {
    board.addEventListener('pointerdown', e => {
      if (!round.alive) return;
      down = cellAt(e);
      e.preventDefault();
    });
    addEventListener('pointerup', e => {
      if (down === null || !round.alive) return;
      const up = cellAt(e), from = down;
      down = null;
      if (up === null) return;
      if (up !== from) return check(from, up);
      if (anchor === null) { anchor = up; cells()[up].classList.add('sel'); Sound.click(); }
      else if (anchor === up) clear();
      else check(anchor, up);
    });
    // للوحة المفاتيح
    board.addEventListener('click', e => {
      if (e.detail !== 0 || !e.target.dataset.i || !round.alive) return;
      const i = Number(e.target.dataset.i);
      if (anchor === null) { anchor = i; e.target.classList.add('sel'); } else check(anchor, i);
    });
  }

  const round = Round('words', { deal, reveal: won => { if (!won) answer.forEach(i => cells()[i].classList.add('hit')); } });
  return round;
})();
