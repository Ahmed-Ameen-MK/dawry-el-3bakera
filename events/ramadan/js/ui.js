// ui.js — أدوات الواجهة المشتركة
window.UI = (function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function show(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === view));
    scrollTo(0, 0);
  }
  function modal(html, buttons = []) {
    const m = $('modal');
    $('modal-body').innerHTML = html;
    const bar = $('modal-actions');
    bar.innerHTML = '';
    buttons.forEach(b => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'btn ' + (b.kind || '');
      el.textContent = b.text;
      el.onclick = () => { m.classList.remove('on'); if (b.run) b.run(); };
      bar.appendChild(el);
    });
    m.classList.add('on');
  }
  const closeModal = () => $('modal').classList.remove('on');

  function confetti() {
    const box = $('confetti'), colors = ['#f2c566', '#ff6f91', '#4fd1c5', '#a78bfa', '#fff3c4'];
    box.innerHTML = Array.from({ length: 90 }, (_, i) =>
      `<i style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random()}s;animation-duration:${2.2 + Math.random() * 2}s"></i>`).join('');
    setTimeout(() => { box.innerHTML = ''; }, 5500);
  }

  // يبني خيارات السؤال مخلوطة
  function options(box, item, onPick) {
    const opts = item.slice(1).map((text, i) => ({ text, ok: i === 0 }));
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    box.innerHTML = '';
    opts.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'option';
      b.innerHTML = `<b>${'أبجد'[i]}</b><span>${esc(o.text)}</span>`;
      b.dataset.ok = o.ok ? '1' : '';
      b.style.animationDelay = i * 70 + 'ms';
      b.onclick = () => onPick(b, o);
      box.appendChild(b);
    });
  }

  return { $, esc, show, modal, closeModal, confetti, options };
})();
