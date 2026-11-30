// sudoku.js — مستخرج من sudoku.html

// ============================================================
// SUPABASE CONFIG (from index.html)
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
// STATE
// ============================================================
let currentUser = null;
let selectedDiff = null;
let board = []; // 9x9 current state (0 = empty)
let solution = []; // 9x9 solution
let givenCells = []; // 9x9 boolean
let selectedCell = null; // {r,c}
let errors = 0;
let maxErrors = 3;
let notesMode = false;
let notes = []; // 9x9 array of Set
let hints = 3;
let timerInterval = null;
let timeLeft = 0;
let gameActive = false;

// ============================================================
// DIFFICULTY CONFIG
// ============================================================
const DIFFICULTIES = [
  { id: 'easy',   name: 'سهل',    icon: 'fa-solid fa-seedling',      givens: 45, time: 600,  pts_req: 0,   color: 'diff-easy',   desc: 'للمبتدئين، أرقام كثيرة مكشوفة' },
  { id: 'medium', name: 'متوسط',  icon: 'fa-solid fa-brain',         givens: 35, time: 480,  pts_req: 15,  color: 'diff-medium', desc: 'تحدٍّ متوازن للاعبين المتمرسين' },
  { id: 'hard',   name: 'صعب',    icon: 'fa-solid fa-skull',         givens: 27, time: 360,  pts_req: 40,  color: 'diff-hard',   desc: 'لمن يريد اختبار حدوده الحقيقية' },
  { id: 'expert', name: 'خبير',   icon: 'fa-solid fa-fire-flame-curved', givens: 22, time: 300, pts_req: 80, color: 'diff-expert', desc: 'مستوى الماهرين فقط — بدون رحمة' },
];

function getDiffForLevel(pts) {
  if (pts >= 80) return 'expert';
  if (pts >= 40) return 'hard';
  if (pts >= 15) return 'medium';
  return 'easy';
}

function getLevelMessage(pts) {
  if (pts >= 80) return { title: '<i class="fa-solid fa-fire-flame-curved"></i> أنت على مستوى الخبراء!', sub: 'نقاطك العالية تجعل لوحات السودوكو أكثر تحدياً وأقل أرقاماً مكشوفة.' };
  if (pts >= 40) return { title: '<i class="fa-solid fa-skull"></i> مستوى صعب — أنت تتقدم!', sub: 'بلغت مرحلة اللاعبين المحترفين. اللوحات الصعبة تنتظرك.' };
  if (pts >= 15) return { title: '<i class="fa-solid fa-brain"></i> مستوى متوسط — مستمر في التطور!', sub: 'مع كل فوز تفتح مستويات أعلى. استمر!' };
  return { title: '<i class="fa-solid fa-seedling"></i> مرحباً بك في سودوكو!', sub: 'ابدأ بالمستوى السهل وارفع مستواك مع كل فوز. +3 نقاط لكل انتصار!' };
}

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
    // refresh from server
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
  // pill
  const pill = document.getElementById('user-pill');
  pill.style.display = 'flex';
  const av = document.getElementById('pill-avatar');
  if (currentUser.avatar_url) {
    av.innerHTML = `<img src="${currentUser.avatar_url}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
  } else {
    av.textContent = (currentUser.name || '?')[0].toUpperCase();
  }
  document.getElementById('pill-name').textContent = currentUser.name || '';
  const pts = currentUser.level || 0;
  document.getElementById('pill-pts').textContent = pts;

  showStartScreen();
}

function showStartScreen() {
  document.getElementById('start-screen').style.display = 'block';
  document.getElementById('game-area').style.display = 'none';
  document.getElementById('not-logged-in').style.display = 'none';

  const pts = currentUser ? (currentUser.level || 0) : 0;
  const lvl = getLevelMessage(pts);
  document.getElementById('level-msg').innerHTML = `<strong>${lvl.title}</strong> ${lvl.sub}`;

  const recDiff = getDiffForLevel(pts);
  selectedDiff = recDiff;
  renderAutoDiffCard(pts, recDiff);
}

function renderAutoDiffCard(pts, diffId) {
  const wrap = document.getElementById('auto-diff-card-wrap');
  const d = DIFFICULTIES.find(x => x.id === diffId);
  if (!wrap || !d) return;
  wrap.innerHTML = `
    <div class="diff-card selected-diff" style="cursor:default;text-align:center;padding:28px 24px;">
      <div class="diff-icon" style="font-size:36px;margin-bottom:12px;"><i class="${d.icon}"></i></div>
      <h3 style="font-size:20px;margin-bottom:6px;">${d.name}</h3>
      <p style="margin-bottom:10px;">${d.desc}</p>
      <div class="diff-pts"><i class="fa-solid fa-clock"></i> ${Math.floor(d.time/60)} دقيقة &nbsp;|&nbsp; <i class="fa-solid fa-ranking-star"></i> نقاطك: ${pts}</div>
    </div>
  `;
}

// ============================================================
// SUDOKU GENERATOR
// ============================================================
function generateSudoku(givensCount) {
  // Generate a solved board
  const sol = Array.from({length: 9}, () => Array(9).fill(0));
  solveSudoku(sol, true);

  // Create puzzle by removing cells
  const puzzle = sol.map(r => [...r]);
  const cells = [];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) cells.push([r, c]);
  shuffleArray(cells);

  let removed = 0;
  const target = 81 - givensCount;
  for (const [r, c] of cells) {
    if (removed >= target) break;
    const val = puzzle[r][c];
    puzzle[r][c] = 0;
    // Check uniqueness (simplified — just check it's still solvable)
    const test = puzzle.map(row => [...row]);
    if (countSolutions(test) === 1) {
      removed++;
    } else {
      puzzle[r][c] = val; // restore
    }
  }

  return { puzzle, solution: sol };
}

function solveSudoku(board, randomize = false) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        let nums = [1,2,3,4,5,6,7,8,9];
        if (randomize) shuffleArray(nums);
        for (const n of nums) {
          if (isValid(board, r, c, n)) {
            board[r][c] = n;
            if (solveSudoku(board, randomize)) return true;
            board[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function countSolutions(board, max = 2) {
  let count = 0;
  function solve(b) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (b[r][c] === 0) {
          for (let n = 1; n <= 9; n++) {
            if (isValid(b, r, c, n)) {
              b[r][c] = n;
              solve(b);
              b[r][c] = 0;
              if (count >= max) return;
            }
          }
          return;
        }
      }
    }
    count++;
  }
  solve(board.map(r => [...r]));
  return count;
}

function isValid(board, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num) return false;
    if (board[i][col] === num) return false;
    const br = 3 * Math.floor(row / 3) + Math.floor(i / 3);
    const bc = 3 * Math.floor(col / 3) + (i % 3);
    if (board[br][bc] === num) return false;
  }
  return true;
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ============================================================
// START GAME
// ============================================================
function startGame() {
  const diff = DIFFICULTIES.find(d => d.id === selectedDiff);
  if (!diff) { showToast('اختر مستوى أولاً'); return; }
  const pts = currentUser ? (currentUser.level || 0) : 0;
  if (pts < diff.pts_req) { showToast('هذا المستوى مقفل'); return; }

  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('game-area').style.display = 'block';

  // Set diff info
  document.getElementById('game-diff-name').textContent = diff.name;
  document.getElementById('game-diff-badge').innerHTML = `<div class="diff-badge ${diff.color}" style="margin-top:6px"><i class="${diff.icon}"></i> ${diff.name}</div>`;
  document.getElementById('game-pts').textContent = pts;

  // Generate puzzle
  const { puzzle, solution: sol } = generateSudoku(diff.givens);
  board = puzzle.map(r => [...r]);
  solution = sol.map(r => [...r]);
  givenCells = puzzle.map(r => r.map(v => v !== 0));
  notes = Array.from({length: 9}, () => Array.from({length: 9}, () => new Set()));

  errors = 0;
  hints = 3;
  notesMode = false;
  selectedCell = null;
  gameActive = true;
  document.getElementById('hints-left').textContent = hints;
  updateErrorDots();
  updateNotesBtn();

  renderBoard();
  buildNumpad();

  // Timer
  timeLeft = diff.time;
  updateTimer();
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimer();
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      endGame(false, 'timeout');
    }
  }, 1000);
}

// ============================================================
// RENDER BOARD
// ============================================================
function renderBoard() {
  const boardEl = document.getElementById('sudoku-board');
  boardEl.innerHTML = '';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement('div');
      cell.className = 'sudoku-cell';
      cell.dataset.r = r;
      cell.dataset.c = c;

      // border classes for 3x3 box separators
      if (r === 2 || r === 5) cell.classList.add('box-bottom');
      if (r === 8) cell.classList.add('last-row');
      if (c === 3 || c === 6) cell.classList.add('box-right');
      if (c === 8) cell.classList.add('col-last');

      if (givenCells[r][c]) {
        cell.classList.add('given');
        cell.textContent = board[r][c];
      } else if (board[r][c] !== 0) {
        const isErr = board[r][c] !== solution[r][c];
        cell.classList.add(isErr ? 'error' : 'user-filled');
        cell.textContent = board[r][c];
      } else {
        // notes
        const noteSet = notes[r][c];
        if (noteSet.size > 0) {
          const noteDiv = document.createElement('div');
          noteDiv.className = 'cell-notes';
          for (let n = 1; n <= 9; n++) {
            const nd = document.createElement('div');
            nd.className = 'note-num' + (noteSet.has(n) ? ' active' : '');
            nd.textContent = noteSet.has(n) ? n : '';
            noteDiv.appendChild(nd);
          }
          cell.appendChild(noteDiv);
        }
      }

      cell.addEventListener('click', () => selectCell(r, c));
      boardEl.appendChild(cell);
    }
  }
  highlightSelection();
}

function getCellEl(r, c) {
  return document.querySelector(`.sudoku-cell[data-r="${r}"][data-c="${c}"]`);
}

function selectCell(r, c) {
  if (!gameActive) return;
  selectedCell = { r, c };
  highlightSelection();
}

function highlightSelection() {
  document.querySelectorAll('.sudoku-cell').forEach(el => {
    el.classList.remove('selected', 'highlighted', 'same-num');
  });
  if (!selectedCell) return;
  const { r, c } = selectedCell;
  const selVal = board[r][c];

  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const el = getCellEl(i, j);
      if (!el) continue;
      if (i === r && j === c) {
        el.classList.add('selected');
      } else if (i === r || j === c || (Math.floor(i/3) === Math.floor(r/3) && Math.floor(j/3) === Math.floor(c/3))) {
        el.classList.add('highlighted');
      }
      if (selVal && selVal !== 0 && board[i][j] === selVal) {
        el.classList.add('same-num');
      }
    }
  }
}

// ============================================================
// INPUT
// ============================================================
function placeNumber(num) {
  if (!gameActive || !selectedCell) return;
  const { r, c } = selectedCell;
  if (givenCells[r][c]) return;

  if (notesMode) {
    if (board[r][c] !== 0) return;
    const noteSet = notes[r][c];
    if (noteSet.has(num)) noteSet.delete(num);
    else noteSet.add(num);
    renderBoard();
    selectCell(r, c);
    return;
  }

  // clear notes for this cell
  notes[r][c].clear();
  board[r][c] = num;

  if (num !== solution[r][c]) {
    errors++;
    updateErrorDots();
    const el = getCellEl(r, c);
    if (el) { el.classList.add('cell-shake'); setTimeout(() => el.classList.remove('cell-shake'), 400); }
    showToast('خطأ!');
    if (errors >= maxErrors) {
      renderBoard();
      highlightSelection();
      setTimeout(() => endGame(false, 'errors'), 600);
      return;
    }
  } else {
    // remove notes from same row/col/box
    clearNoteFromPeers(r, c, num);
  }

  renderBoard();
  selectCell(r, c);
  updateNumpad();

  if (isBoardComplete()) {
    clearInterval(timerInterval);
    setTimeout(() => endGame(true), 400);
  }
}

function eraseCell() {
  if (!gameActive || !selectedCell) return;
  const { r, c } = selectedCell;
  if (givenCells[r][c]) return;
  board[r][c] = 0;
  notes[r][c].clear();
  renderBoard();
  selectCell(r, c);
  updateNumpad();
}

function clearNoteFromPeers(row, col, num) {
  for (let i = 0; i < 9; i++) {
    notes[row][i].delete(num);
    notes[i][col].delete(num);
    const br = 3 * Math.floor(row/3) + Math.floor(i/3);
    const bc = 3 * Math.floor(col/3) + (i%3);
    notes[br][bc].delete(num);
  }
}

function useHint() {
  if (!gameActive || hints <= 0 || !selectedCell) { showToast('اختر خلية فارغة أولاً'); return; }
  const { r, c } = selectedCell;
  if (givenCells[r][c] || board[r][c] === solution[r][c]) { showToast('هذه الخلية مكتملة بالفعل'); return; }
  hints--;
  document.getElementById('hints-left').textContent = hints;
  if (hints <= 0) document.getElementById('btn-hint').classList.add('completed');
  notes[r][c].clear();
  board[r][c] = solution[r][c];
  givenCells[r][c] = true;
  renderBoard();
  selectCell(r, c);
  updateNumpad();
  if (isBoardComplete()) { clearInterval(timerInterval); setTimeout(() => endGame(true), 400); }
}

function toggleNotes() {
  notesMode = !notesMode;
  updateNotesBtn();
}

function updateNotesBtn() {
  const btn = document.getElementById('btn-notes');
  btn.classList.toggle('active', notesMode);
  btn.innerHTML = notesMode
    ? '<i class="fa-solid fa-pencil"></i> ملاحظات <span style="font-size:10px;background:var(--blue);color:#fff;border-radius:10px;padding:1px 6px;margin-right:4px">ON</span>'
    : '<i class="fa-solid fa-pencil"></i> ملاحظات';
}

function isBoardComplete() {
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (board[r][c] !== solution[r][c]) return false;
  return true;
}

// ============================================================
// NUMPAD
// ============================================================
function buildNumpad() {
  const np = document.getElementById('numpad');
  np.innerHTML = '';
  for (let n = 1; n <= 9; n++) {
    const btn = document.createElement('button');
    btn.className = 'num-btn';
    btn.textContent = n;
    btn.id = `num-btn-${n}`;
    btn.onclick = () => placeNumber(n);
    np.appendChild(btn);
  }
  updateNumpad();
}

function updateNumpad() {
  for (let n = 1; n <= 9; n++) {
    const count = board.flat().filter(v => v === n).length;
    const btn = document.getElementById(`num-btn-${n}`);
    if (btn) btn.classList.toggle('completed', count >= 9);
  }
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
  if (timeLeft <= 60) el.classList.add('danger');
  else if (timeLeft <= 120) el.classList.add('warning');
}

// ============================================================
// ERRORS
// ============================================================
function updateErrorDots() {
  for (let i = 1; i <= 3; i++) {
    const dot = document.getElementById(`err${i}`);
    if (dot) dot.classList.toggle('filled', i <= errors);
  }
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

  // Update server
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
    const mins = Math.floor(elapsed/60), secs = elapsed%60;
    document.getElementById('win-sub').textContent = `أكملت اللوحة في ${mins}:${secs.toString().padStart(2,'0')} دقيقة`;
    document.getElementById('pts-change-display').innerHTML = `<i class="fa-solid fa-ranking-star"></i> +3 نقاط صدارة`;
    document.getElementById('new-pts-display').textContent = `مجموع نقاطك الآن: ${newPts} نقطة`;
    document.getElementById('win-overlay').classList.add('show');
  } else {
    const reasonText = reason === 'timeout' ? 'انتهى الوقت!' : 'وصلت إلى 3 أخطاء!';
    document.getElementById('lose-sub').textContent = `${reasonText} لا تستسلم، حاول مرة أخرى!`;
    document.getElementById('pts-lose-display').innerHTML = `<i class="fa-solid fa-ranking-star"></i> -2 نقاط صدارة`;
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
  showStartScreen();
}

function goHome() {
  window.location.href = '/';
}

// ============================================================
// KEYBOARD INPUT
// ============================================================
document.addEventListener('keydown', (e) => {
  if (!gameActive) return;
  if (e.key >= '1' && e.key <= '9') { placeNumber(parseInt(e.key)); return; }
  if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { eraseCell(); return; }
  if (e.key === 'n' || e.key === 'N') { toggleNotes(); return; }
  if (!selectedCell) return;
  let { r, c } = selectedCell;
  if (e.key === 'ArrowUp' && r > 0) selectCell(r-1, c);
  if (e.key === 'ArrowDown' && r < 8) selectCell(r+1, c);
  if (e.key === 'ArrowLeft' && c < 8) selectCell(r, c+1);
  if (e.key === 'ArrowRight' && c > 0) selectCell(r, c-1);
});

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
