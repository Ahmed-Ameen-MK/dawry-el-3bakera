/* ══ chess-board.js — رسم الرقعة (بدون أي منطق شبكة) ══ */
const CxBoard = (() => {
  const GLYPH = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };   // نفس الرمز المصمت للّونين
  const VS = '\uFE0E';                                                  // يمنع تحوّل ♟ إلى emoji
  const FILES = 'abcdefgh';
  let el = null, flipped = false, onClick = () => {};

  function sqName(r, f) { return FILES[f] + (8 - r); }

  function build() {
    el.innerHTML = '';
    for (let vr = 0; vr < 8; vr++) {
      for (let vf = 0; vf < 8; vf++) {
        const r = flipped ? 7 - vr : vr, f = flipped ? 7 - vf : vf;
        const d = document.createElement('div');
        d.className = 'sq ' + ((r + f) % 2 === 0 ? 'light' : 'dark');
        d.dataset.sq = sqName(r, f);
        if (vf === 0) { const n = document.createElement('i'); n.className = 'coord rank'; n.textContent = 8 - r; d.appendChild(n); }
        if (vr === 7) { const n = document.createElement('i'); n.className = 'coord file'; n.textContent = FILES[f]; d.appendChild(n); }
        d.addEventListener('click', () => onClick(d.dataset.sq));
        el.appendChild(d);
      }
    }
  }

  return {
    mount(node, clickHandler, isFlipped) { el = node; onClick = clickHandler; flipped = !!isFlipped; build(); },
    /* state: { game, selected, targets:[{to,capture}], last:{from,to}, } */
    render(state) {
      const g = state.game, b = g.board();
      const checkSq = g.in_check() ? findKing(b, g.turn()) : null;
      el.querySelectorAll('.sq').forEach(d => {
        const sq = d.dataset.sq, f = FILES.indexOf(sq[0]), r = 8 - Number(sq[1]);
        const p = b[r][f];
        d.classList.toggle('sel', state.selected === sq);
        d.classList.toggle('last', !!state.last && (state.last.from === sq || state.last.to === sq));
        d.classList.toggle('check', checkSq === sq);
        const t = (state.targets || []).find(x => x.to === sq);
        d.classList.toggle('target', !!t && !t.capture);
        d.classList.toggle('target-cap', !!t && t.capture);
        let pc = d.querySelector('.pc');
        if (p) {
          if (!pc) { pc = document.createElement('span'); d.appendChild(pc); }
          pc.className = 'pc ' + (p.color === 'w' ? 'white' : 'black');
          pc.textContent = CxSettings.glyph(p.type, p.color);
        } else if (pc) pc.remove();
      });
    },
    glyph(type, color) { return CxSettings.glyph(type, color); }
  };

  function findKing(b, color) {
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++)
      if (b[r][f] && b[r][f].type === 'k' && b[r][f].color === color) return sqName(r, f);
    return null;
  }
})();
