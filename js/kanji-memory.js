// kanji-memory.js — مستخرج من kanji-memory.html

// ============================================================
// SUPABASE CONFIG
// ============================================================
const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
const Q_HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SB_KEY,
  'Authorization': 'Bearer ' + SB_KEY,
  'Prefer': 'return=representation'
};

async function sbFetch(path, opts = {}) {
  try {
    const res = await fetch(SB_URL + path, { ...opts, headers: { ...Q_HEADERS, ...(opts.headers || {}) } });
    const text = await res.text();
    try { return JSON.parse(text); } catch { return null; }
  } catch { return null; }
}

// ============================================================
// KANJI DATA — 40 pairs available
// ============================================================
const ALL_KANJI = [
  { char: '火', meaning: 'نار' },
  { char: '水', meaning: 'ماء' },
  { char: '木', meaning: 'شجرة' },
  { char: '金', meaning: 'ذهب' },
  { char: '土', meaning: 'تراب' },
  { char: '日', meaning: 'شمس' },
  { char: '月', meaning: 'قمر' },
  { char: '山', meaning: 'جبل' },
  { char: '川', meaning: 'نهر' },
  { char: '風', meaning: 'ريح' },
  { char: '雨', meaning: 'مطر' },
  { char: '雪', meaning: 'ثلج' },
  { char: '花', meaning: 'زهرة' },
  { char: '鳥', meaning: 'طير' },
  { char: '魚', meaning: 'سمكة' },
  { char: '犬', meaning: 'كلب' },
  { char: '猫', meaning: 'قطة' },
  { char: '馬', meaning: 'حصان' },
  { char: '空', meaning: 'سماء' },
  { char: '海', meaning: 'بحر' },
  { char: '心', meaning: 'قلب' },
  { char: '夢', meaning: 'حلم' },
  { char: '光', meaning: 'ضوء' },
  { char: '愛', meaning: 'حب' },
  { char: '力', meaning: 'قوة' },
  { char: '道', meaning: 'طريق' },
  { char: '星', meaning: 'نجمة' },
  { char: '雷', meaning: 'رعد' },
  { char: '森', meaning: 'غابة' },
  { char: '石', meaning: 'حجر' },
];

// ============================================================
// DIFFICULTY CONFIG
// ============================================================
const DIFFICULTIES = [
  { id: 'easy',   name: 'سهل',    icon: 'fa-solid fa-seedling',           pairs: 6,  cols: 4, time: 90,  pts_req: 0,  color: 'diff-easy',   desc: '6 أزواج — للمبتدئين' },
  { id: 'medium', name: 'متوسط',  icon: 'fa-solid fa-brain',              pairs: 10, cols: 5, time: 120, pts_req: 15, color: 'diff-medium', desc: '10 أزواج — تحدٍّ متوازن' },
  { id: 'hard',   name: 'صعب',    icon: 'fa-solid fa-skull',              pairs: 16, cols: 6, time: 150, pts_req: 40, color: 'diff-hard',   desc: '16 زوجاً — اختبار حقيقي' },
  { id: 'expert', name: 'خبير',   icon: 'fa-solid fa-fire-flame-curved',  pairs: 24, cols: 8, time: 180, pts_req: 80, color: 'diff-expert', desc: '24 زوجاً — بدون رحمة' },
];

function getDiffForLevel(pts) {
  if (pts >= 80) return 'expert';
  if (pts >= 40) return 'hard';
  if (pts >= 15) return 'medium';
  return 'easy';
}

function getLevelMessage(pts) {
  if (pts >= 80) return { title: '<i class="fa-solid fa-fire-flame-curved"></i> أنت على مستوى الخبراء!', sub: '24 زوجاً في انتظارك — تحدٍّ لمن يثق بذاكرته.' };
  if (pts >= 40) return { title: '<i class="fa-solid fa-skull"></i> مستوى صعب — أنت تتقدم!', sub: '16 زوجاً تحتاج تركيزاً كاملاً. هل أنت مستعد؟' };
  if (pts >= 15) return { title: '<i class="fa-solid fa-brain"></i> مستوى متوسط — مستمر في التطور!', sub: '10 أزواج لاختبار ذاكرتك. استمر!' };
  return { title: '<i class="fa-solid fa-seedling"></i> مرحباً بك في لعبة الذاكرة!', sub: 'ابدأ بـ 6 أزواج وارفع مستواك مع كل فوز. +3 نقاط لكل انتصار!' };
}

// ============================================================
// STATE
// ============================================================
let currentUser = null;
let selectedDiff = null;
let cards = [];           // array of {id, kanji, pairId, flipped, matched}
let flippedCards = [];    // max 2 at a time
let lockBoard = false;
let matchedPairs = 0;
let totalPairs = 0;
let timerInterval = null;
let timeLeft = 0;
let gameActive = false;

// ============================================================
// INIT
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('genius_user');
  if (!saved) {
    document.getElementById('not-logged-in').style.display = 'block';
    return;
  }
  try {
    currentUser = JSON.parse(saved);
    sbFetch(`/rest/v1/system?id=eq.${currentUser.id}&select=*`, { method: 'GET' }).then(res => {
      if (res && res[0]) {
        currentUser = res[0];
        localStorage.setItem('genius_user', JSON.stringify(currentUser));
      }
      initUI();
    });
  } catch {
    document.getElementById('not-logged-in').style.display = 'block';
  }
});

function initUI() {
  const pill = document.getElementById('user-pill');
  pill.style.display = 'flex';
  const av = document.getElementById('pill-avatar');
  if (currentUser.avatar_url) {
    av.innerHTML = `<img src="${currentUser.avatar_url}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
  } else {
    av.textContent = (currentUser.name || '?')[0].toUpperCase();
  }
  document.getElementById('pill-name').textContent = currentUser.name || '';
  document.getElementById('pill-pts').textContent = currentUser.level || 0;
  showStartScreen();
}

// ============================================================
// START SCREEN
// ============================================================
function showStartScreen() {
  document.getElementById('start-screen').style.display = 'block';
  document.getElementById('game-area').style.display = 'none';
  document.getElementById('not-logged-in').style.display = 'none';

  const pts = currentUser ? (currentUser.level || 0) : 0;
  const lvl = getLevelMessage(pts);
  document.getElementById('level-msg').innerHTML = `<strong>${lvl.title}</strong> ${lvl.sub}`;

  const diffId = getDiffForLevel(pts);
  selectedDiff = diffId;
  renderAutoDiffCard(pts, diffId);
}

function renderAutoDiffCard(pts, diffId) {
  const wrap = document.getElementById('auto-diff-wrap');
  const d = DIFFICULTIES.find(x => x.id === diffId);
  if (!wrap || !d) return;
  wrap.innerHTML = `
    <div class="diff-preview">
      <div class="dp-icon"><i class="${d.icon}"></i></div>
      <h3>${d.name}</h3>
      <p>${d.desc}</p>
      <div class="dp-meta">
        <span><i class="fa-solid fa-clock"></i> ${d.time} ثانية</span>
        <span><i class="fa-solid fa-layer-group"></i> ${d.pairs} زوجاً</span>
        <span><i class="fa-solid fa-ranking-star"></i> ${pts} نقطة</span>
      </div>
    </div>
  `;
}

// ============================================================
// START GAME
// ============================================================
function startGame() {
  const diff = DIFFICULTIES.find(d => d.id === selectedDiff);
  if (!diff) return;

  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('game-area').style.display = 'block';

  const pts = currentUser ? (currentUser.level || 0) : 0;
  document.getElementById('game-diff-name').textContent = diff.name;
  document.getElementById('game-diff-badge').innerHTML = `<div class="diff-badge ${diff.color}"><i class="${diff.icon}"></i> ${diff.name}</div>`;
  document.getElementById('game-pts').textContent = pts;

  totalPairs = diff.pairs;
  matchedPairs = 0;
  flippedCards = [];
  lockBoard = false;
  gameActive = true;

  document.getElementById('total-pairs').textContent = totalPairs;
  document.getElementById('matched-count').textContent = 0;
  updateProgress();

  buildCards(diff);

  // Timer
  timeLeft = diff.time;
  updateTimer();
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimer();
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      endGame(false, 'timeout');
    }
  }, 1000);

  // Brief preview: show all cards for 1.5s then flip back
  setTimeout(() => {
    document.querySelectorAll('.mem-card').forEach(c => c.classList.add('flipped'));
    setTimeout(() => {
      document.querySelectorAll('.mem-card:not(.matched)').forEach(c => c.classList.remove('flipped'));
    }, 1200);
  }, 300);
}

// ============================================================
// BUILD CARDS
// ============================================================
function buildCards(diff) {
  const grid = document.getElementById('memory-grid');
  grid.innerHTML = '';

  // Pick random kanji
  const shuffled = [...ALL_KANJI].sort(() => Math.random() - 0.5).slice(0, diff.pairs);

  // Create pairs
  cards = [];
  shuffled.forEach((k, i) => {
    cards.push({ id: i * 2,     kanji: k, pairId: i });
    cards.push({ id: i * 2 + 1, kanji: k, pairId: i });
  });

  // Shuffle
  cards.sort(() => Math.random() - 0.5);

  // Responsive cols
  const cols = diff.cols;
  const viewW = Math.min(window.innerWidth - 48, 820);
  const gap = 10;
  const cellW = Math.floor((viewW - gap * (cols - 1)) / cols);
  const cellW_clamped = Math.min(cellW, 100);

  grid.style.gridTemplateColumns = `repeat(${cols}, ${cellW_clamped}px)`;

  cards.forEach(card => {
    const el = document.createElement('div');
    el.className = 'mem-card';
    el.dataset.id = card.id;
    el.style.width = cellW_clamped + 'px';
    el.innerHTML = `
      <div class="card-inner">
        <div class="card-face card-back">
          <div class="card-back-pattern"></div>
          <div class="card-back-logo">漢字</div>
        </div>
        <div class="card-face card-front">
          <div class="kanji-char">${card.kanji.char}</div>
          <div class="kanji-meaning">${card.kanji.meaning}</div>
        </div>
      </div>
    `;
    el.addEventListener('click', () => onCardClick(card.id));
    grid.appendChild(el);
  });
}

// ============================================================
// CARD CLICK
// ============================================================
function onCardClick(cardId) {
  if (!gameActive || lockBoard) return;

  const card = cards.find(c => c.id === cardId);
  if (!card || card.matched) return;

  // Already in flipped list
  if (flippedCards.find(c => c.id === cardId)) return;

  const el = document.querySelector(`.mem-card[data-id="${cardId}"]`);
  el.classList.add('flipped');
  flippedCards.push(card);

  if (flippedCards.length === 2) {
    lockBoard = true;
    checkMatch();
  }
}

function checkMatch() {
  const [a, b] = flippedCards;
  if (a.pairId === b.pairId) {
    // Match!
    matchedPairs++;
    document.getElementById('matched-count').textContent = matchedPairs;
    updateProgress();

    const elA = document.querySelector(`.mem-card[data-id="${a.id}"]`);
    const elB = document.querySelector(`.mem-card[data-id="${b.id}"]`);
    elA.classList.add('matched');
    elB.classList.add('matched');
    a.matched = true;
    b.matched = true;

    flippedCards = [];
    lockBoard = false;

    if (matchedPairs === totalPairs) {
      clearInterval(timerInterval);
      setTimeout(() => endGame(true), 500);
    }
  } else {
    // No match
    const elA = document.querySelector(`.mem-card[data-id="${a.id}"]`);
    const elB = document.querySelector(`.mem-card[data-id="${b.id}"]`);
    elA.classList.add('error-flash');
    elB.classList.add('error-flash');

    setTimeout(() => {
      elA.classList.remove('flipped', 'error-flash');
      elB.classList.remove('flipped', 'error-flash');
      flippedCards = [];
      lockBoard = false;
    }, 900);
  }
}

function updateProgress() {
  const pct = totalPairs > 0 ? (matchedPairs / totalPairs) * 100 : 0;
  document.getElementById('progress-bar').style.width = pct + '%';
}

// ============================================================
// TIMER
// ============================================================
function updateTimer() {
  const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
  const s = (timeLeft % 60).toString().padStart(2, '0');
  const el = document.getElementById('timer-display');
  el.textContent = `${m}:${s}`;
  el.className = 'timer-display';
  if (timeLeft <= 15) el.classList.add('danger');
  else if (timeLeft <= 30) el.classList.add('warning');
}

// ============================================================
// END GAME
// ============================================================
async function endGame(won, reason = '') {
  gameActive = false;
  clearInterval(timerInterval);

  const pts = currentUser.level || 0;
  const delta = won ? 3 : -2;
  const newPts = Math.max(0, pts + delta);

  currentUser.level = newPts;
  localStorage.setItem('genius_user', JSON.stringify(currentUser));
  document.getElementById('pill-pts').textContent = newPts;

  await sbFetch(`/rest/v1/system?id=eq.${currentUser.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ level: newPts })
  });

  if (won) {
    launchConfetti();
    const diff = DIFFICULTIES.find(d => d.id === selectedDiff);
    const elapsed = diff ? diff.time - timeLeft : 0;
    const mins = Math.floor(elapsed / 60), secs = elapsed % 60;
    document.getElementById('win-sub').textContent = `أكملت ${totalPairs} زوجاً في ${mins}:${secs.toString().padStart(2, '0')} دقيقة`;
    document.getElementById('new-pts-display').textContent = `مجموع نقاطك الآن: ${newPts} نقطة`;
    document.getElementById('win-overlay').classList.add('show');
  } else {
    document.getElementById('lose-sub').textContent = `انتهى الوقت! اكتشفت ${matchedPairs} من ${totalPairs} أزواج`;
    document.getElementById('new-pts-lose-display').textContent = `مجموع نقاطك الآن: ${newPts} نقطة`;
    document.getElementById('lose-overlay').classList.add('show');
  }
}

function confirmGiveUp() {
  if (!gameActive) return;
  if (confirm('هل تريد الاستسلام؟ ستخسر 2 نقطة من الصدارة.')) {
    clearInterval(timerInterval);
    endGame(false, 'giveup');
  }
}

function goToStart() {
  document.getElementById('win-overlay').classList.remove('show');
  document.getElementById('lose-overlay').classList.remove('show');
  // refresh user
  const saved = localStorage.getItem('genius_user');
  if (saved) currentUser = JSON.parse(saved);
  showStartScreen();
}

function goHome() { window.location.href = '/'; }

// ============================================================
// CONFETTI
// ============================================================
function launchConfetti() {
  const colors = ['#6c4cff','#34c759','#ff9f0a','#ff3b30','#5856d6','#32ade6'];
  for (let i = 0; i < 60; i++) {
    setTimeout(() => {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.width = (Math.random() * 8 + 5) + 'px';
      piece.style.height = (Math.random() * 8 + 5) + 'px';
      piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      piece.style.animationDuration = (Math.random() * 2 + 2) + 's';
      piece.style.animationDelay = (Math.random() * 0.5) + 's';
      document.body.appendChild(piece);
      setTimeout(() => piece.remove(), 4000);
    }, i * 30);
  }
}

// ============================================================
// TOAST
// ============================================================
function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
