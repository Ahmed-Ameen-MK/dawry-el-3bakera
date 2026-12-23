// memory-game.js — ذاكرة السحور: طابق أزواج الأكلات قبل ما الوقت يخلص
window.Memory = (function () {
  const { $ } = UI;
  let open = [], found = 0, busy = false, wait = null;

  function deal() {
    clearTimeout(wait);
    open = []; found = 0; busy = false;
    const deck = FOODS.flatMap((_, i) => [i, i]);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const board = $('mem-board');
    board.innerHTML = '';
    deck.forEach(f => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'mem';
      card.dataset.food = f;
      card.setAttribute('aria-label', 'كارت مقلوب');
      card.innerHTML = `<span class="back">🌙</span><span class="face">${FOODS[f].art}<small>${FOODS[f].name}</small></span>`;
      card.onclick = () => flip(card);
      board.appendChild(card);
    });
    $('mem-found').textContent = '0';
  }

  function flip(card) {
    if (busy || !round.alive || card.classList.contains('up')) return;
    card.classList.add('up');
    card.setAttribute('aria-label', FOODS[card.dataset.food].name);
    Sound.click();
    open.push(card);
    if (open.length < 2) return;
    const [a, b] = open;
    open = [];
    if (a.dataset.food === b.dataset.food) {
      a.classList.add('match'); b.classList.add('match');
      $('mem-found').textContent = ++found;
      Sound.right();
      if (found === FOODS.length) round.win();
    } else {
      busy = true;
      wait = setTimeout(() => {
        [a, b].forEach(c => { c.classList.remove('up'); c.setAttribute('aria-label', 'كارت مقلوب'); });
        busy = false;
      }, 800);
    }
  }

  const round = Round('memory', { deal });
  return round;
})();
