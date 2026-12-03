/* ══ chess-settings.js — إعدادات الشطرنج: شكل القطع + لون المربعات (تُحفظ في localStorage) ══ */
const CxSettings = (() => {
  const KEY = 'cx_settings_v1';
  const VS = '\uFE0E';
  const SOLID  = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
  const HOLLOW = { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' };

  // أشكال القطع (الشكل البصري في chess.css عبر data-pieces)
  const PIECE_SETS = [
    { id: 'classic',     name: 'كلاسيك',        hollowWhite: false },
    { id: 'traditional', name: 'تقليدي (مفرّغ)', hollowWhite: true  },
    { id: 'neon',        name: 'نيون',          hollowWhite: false },
    { id: 'royal',       name: 'ملكي',          hollowWhite: false },
    { id: 'wood',        name: 'خشبي',          hollowWhite: false },
    { id: 'duo',         name: 'أزرق / أحمر',   hollowWhite: false }
  ];

  // ألوان المربعات الجاهزة
  const BOARD_PRESETS = [
    { id: 'purple', name: 'بنفسجي', light: '#efeaff', dark: '#8e79e6' },
    { id: 'green',  name: 'أخضر',   light: '#eeeed2', dark: '#769656' },
    { id: 'wood',   name: 'خشبي',   light: '#f0d9b5', dark: '#b58863' },
    { id: 'blue',   name: 'أزرق',   light: '#dee3e6', dark: '#8ca2ad' },
    { id: 'gray',   name: 'رمادي',  light: '#e8e8e8', dark: '#8a8a8a' },
    { id: 'rose',   name: 'وردي',   light: '#fde8ef', dark: '#d9779b' },
    { id: 'night',  name: 'ليلي',   light: '#9aa5c4', dark: '#3b4466' }
  ];

  const DEFAULTS = { pieces: 'classic', preset: 'purple', light: '#efeaff', dark: '#8e79e6' };
  const HEX = /^#[0-9a-f]{6}$/i;
  let cfg = Object.assign({}, DEFAULTS);
  let onChange = () => {};

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') {
        if (PIECE_SETS.some(p => p.id === s.pieces)) cfg.pieces = s.pieces;
        if (HEX.test(s.light) && HEX.test(s.dark)) { cfg.light = s.light; cfg.dark = s.dark; cfg.preset = s.preset || 'custom'; }
      }
    } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }

  function apply() {
    const r = document.documentElement;
    r.setAttribute('data-pieces', cfg.pieces);
    r.style.setProperty('--sq-l', cfg.light);
    r.style.setProperty('--sq-d', cfg.dark);
  }

  function glyph(type, color) {
    const set = PIECE_SETS.find(p => p.id === cfg.pieces) || PIECE_SETS[0];
    return ((set.hollowWhite && color === 'w') ? HOLLOW[type] : SOLID[type]) + VS;
  }

  function set(patch) { Object.assign(cfg, patch); apply(); save(); renderPanel(); onChange(); }

  // ───────── واجهة النافذة ─────────
  function panelEl() { return document.getElementById('settings-overlay'); }

  function renderPanel() {
    const box = panelEl(); if (!box) return;
    const pcs = box.querySelector('#set-pieces'), brd = box.querySelector('#set-boards');
    pcs.innerHTML = PIECE_SETS.map(p => `
      <button type="button" class="opt ${cfg.pieces === p.id ? 'on' : ''}" data-piece="${p.id}" data-pieces="${p.id}">
        <span class="pv"><span class="pvsq l"><span class="pc white">${(p.hollowWhite ? HOLLOW : SOLID).k + VS}</span></span><span class="pvsq d"><span class="pc black">${SOLID.n + VS}</span></span></span>
        <b>${p.name}</b>
      </button>`).join('');
    brd.innerHTML = BOARD_PRESETS.map(b => `
      <button type="button" class="opt ${cfg.preset === b.id ? 'on' : ''}" data-board="${b.id}">
        <span class="pv"><span class="pvsq" style="background:${b.light}"></span><span class="pvsq" style="background:${b.dark}"></span></span>
        <b>${b.name}</b>
      </button>`).join('');
    box.querySelector('#set-light').value = cfg.light;
    box.querySelector('#set-dark').value = cfg.dark;
  }

  function open()  { renderPanel(); panelEl().classList.remove('hidden'); }
  function close() { panelEl().classList.add('hidden'); }

  function bindPanel() {
    const box = panelEl(); if (!box) return;
    box.addEventListener('click', (e) => {
      if (e.target === box) return close();
      const p = e.target.closest('[data-piece]'), b = e.target.closest('[data-board]');
      if (p) set({ pieces: p.dataset.piece });
      if (b) { const x = BOARD_PRESETS.find(z => z.id === b.dataset.board); if (x) set({ preset: x.id, light: x.light, dark: x.dark }); }
    });
    box.querySelector('#set-light').addEventListener('input', (e) => set({ preset: 'custom', light: e.target.value }));
    box.querySelector('#set-dark').addEventListener('input',  (e) => set({ preset: 'custom', dark: e.target.value }));
    box.querySelector('#set-reset').addEventListener('click', () => set(Object.assign({}, DEFAULTS)));
    box.querySelector('#set-close').addEventListener('click', close);
    const btn = document.getElementById('btn-settings'); if (btn) btn.addEventListener('click', open);
  }

  load(); apply();   // تطبيق فوري قبل رسم أي شيء
  return {
    glyph, open, close,
    init(cb) { onChange = cb || (() => {}); bindPanel(); }
  };
})();
