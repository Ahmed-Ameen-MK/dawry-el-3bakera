// xo.js — مستخرج من xo.html

const SB_URL = 'https://spbbtsrabohqaspqzsph.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
const HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SB_KEY,
  'Authorization': 'Bearer ' + SB_KEY,
  'Prefer': 'return=representation'
};

const MOVE_TIME  = 10;
const WIN_ROUNDS = 3;
const WIN_PTS    = 2;
const LOSE_PTS   = -2;
const WIN_COMBOS = [[1,2,3],[4,5,6],[7,8,9],[1,4,7],[2,5,8],[3,6,9],[1,5,9],[3,5,7]];

// ════ STATE ════
let me = null;
let opp = null;        // {id, name, avatar_url}
let mySymbol  = null;  // 'X' or 'O'
let oppSymbol = null;
let amIFirst  = false;

let myWins = 0, oppWins = 0, currentRound = 1;
let isMyTurn = false;
let board = {};
let moveTimer = null, moveTimeLeft = MOVE_TIME;
let pollInterval = null;
let searchInterval = null, searchTimeLeft = 60;
let gameEnded = false;
let searching = false;

// xo-role يخزن آخر خلية لعبها كل لاعب: "X:5" أو "O:3" إلخ
// نقرأها عند كل poll لنعرف الحركة الجديدة

// ════ UTILS ════
async function sb(path, opts={}) {
  try {
    const r = await fetch(SB_URL + path, {
      ...opts, headers: { ...HEADERS, ...(opts.headers||{}) }
    });
    const t = await r.text();
    try { return JSON.parse(t); } catch { return null; }
  } catch(e) { console.error(e); return null; }
}

async function patchMe(data) {
  return sb(`/rest/v1/system?id=eq.${me.id}`, {
    method: 'PATCH', body: JSON.stringify(data)
  });
}

async function getOppRow() {
  if (!opp) return null;
  const r = await sb(`/rest/v1/system?id=eq.${opp.id}&select=match,"xo-role",points`);
  return r && r[0] ? r[0] : null;
}

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + name).classList.add('active');
}

function resetBoard() {
  board = {1:null,2:null,3:null,4:null,5:null,6:null,7:null,8:null,9:null};
  for (let i=1; i<=9; i++) {
    const c = document.getElementById('cell-'+i);
    c.textContent = ''; c.className = 'cell';
  }
  document.getElementById('g-round-result').style.display = 'none';
  document.getElementById('g-opp-left').style.display = 'none';
}

// ════ INIT ════
function init() {
  const stored = localStorage.getItem('genius_user');
  if (!stored) { showScreen('noauth'); return; }
  try { me = JSON.parse(stored); } catch { showScreen('noauth'); return; }
  if (!me?.id) { showScreen('noauth'); return; }

  const av = document.getElementById('lobby-avatar');
  if (me.avatar_url) av.innerHTML = `<img src="${me.avatar_url}" style="width:100%;height:100%;object-fit:cover">`;
  else av.textContent = (me.name||'?')[0].toUpperCase();
  document.getElementById('lobby-name').textContent = me.name || 'لاعب';
  document.getElementById('lobby-pts').textContent = me.points || 0;
  showScreen('lobby');
}

// ════ SEARCH ════
async function startSearch() {
  if (!me || searching) return;
  searching = true;
  gameEnded = false;
  document.getElementById('btn-search').disabled = true;
  showScreen('searching');
  document.getElementById('search-sec').textContent = '60';
  document.getElementById('searching-title').textContent = 'جاري البحث عن خصم...';
  document.getElementById('searching-sub').textContent = 'ننتظر لاعباً آخر يبحث عن مباراة';

  // اكتب xo-searching في عمود match الخاص بي
  await patchMe({ match: 'xo-searching', 'xo-role': '' });

  searchTimeLeft = 60;
  searchInterval = setInterval(searchTick, 2000);
}

async function searchTick() {
  searchTimeLeft -= 2;
  const sec = Math.max(0, searchTimeLeft);
  document.getElementById('search-sec').textContent = sec;
  document.getElementById('search-fill').style.width = (sec/60*100)+'%';
  if (sec <= 0) { cancelSearch(); return; }

  // أولاً: هل أحد أقرنني بالفعل؟ (أنا الـ O — شخص آخر غيّر match-message ليكتب id الخصم)
  const myRow = await sb(`/rest/v1/system?id=eq.${me.id}&select=match,"match-message","xo-role"`);
  if (!myRow || !myRow[0]) return;
  const myData = myRow[0];

  if (myData.match === 'xo-playing' && myData['match-message']) {
    // تم إقراني — match-message يحتوي على id الخصم
    clearInterval(searchInterval);
    searching = false;
    const oppId = myData['match-message'];
    const oppRow = await sb(`/rest/v1/system?id=eq.${oppId}&select=id,name,avatar_url,points`);
    if (!oppRow || !oppRow[0]) { goLobby(); return; }
    opp = oppRow[0];
    // أنا الثاني — الخصم صاحب الـ id الأصغر يبدأ كـ X
    amIFirst = Number(me.id) < Number(opp.id);
    mySymbol  = amIFirst ? 'X' : 'O';
    oppSymbol = amIFirst ? 'O' : 'X';
    startGame();
    return;
  }

  // ثانياً: ابحث عن لاعب آخر يبحث
  const others = await sb(`/rest/v1/system?match=eq.xo-searching&id=neq.${me.id}&order=id.asc&limit=1&select=id,name,avatar_url,points`);
  if (!others || others.length === 0) return;

  // وجدت خصماً — أنا من سيقوم بالـ pairing
  clearInterval(searchInterval);
  searching = false;
  opp = others[0];
  amIFirst = Number(me.id) < Number(opp.id);
  mySymbol  = amIFirst ? 'X' : 'O';
  oppSymbol = amIFirst ? 'O' : 'X';

  // أخبر الخصم بـ id-ي عبر match-message وغيّر match للاثنين
  await sb(`/rest/v1/system?id=eq.${opp.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ match: 'xo-playing', 'match-message': String(me.id), 'xo-role': '' })
  });
  await patchMe({ match: 'xo-playing', 'match-message': String(opp.id), 'xo-role': '' });

  startGame();
}

async function cancelSearch() {
  clearInterval(searchInterval);
  searching = false;
  await patchMe({ match: 'off', 'xo-role': '', 'match-message': '' });
  document.getElementById('btn-search').disabled = false;
  showScreen('lobby');
}

// ════ GAME START ════
function startGame() {
  myWins = 0; oppWins = 0; currentRound = 1; gameEnded = false;

  // fill avatars
  const myAv = document.getElementById('g-my-avatar');
  if (me.avatar_url) myAv.innerHTML = `<img src="${me.avatar_url}">`;
  else myAv.textContent = (me.name||'?')[0].toUpperCase();
  document.getElementById('g-my-name').textContent = me.name;
  document.getElementById('g-my-role').textContent = mySymbol;
  document.getElementById('g-my-role').className = 'ps-role ' + mySymbol.toLowerCase();
  document.getElementById('g-my-score').textContent = 0;
  document.getElementById('g-my-score').className = 'ps-score ' + mySymbol.toLowerCase();

  const oppAv = document.getElementById('g-opp-avatar');
  if (opp.avatar_url) oppAv.innerHTML = `<img src="${opp.avatar_url}">`;
  else oppAv.textContent = (opp.name||'؟')[0].toUpperCase();
  document.getElementById('g-opp-name').textContent = opp.name;
  document.getElementById('g-opp-role').textContent = oppSymbol;
  document.getElementById('g-opp-role').className = 'ps-role ' + oppSymbol.toLowerCase();
  document.getElementById('g-opp-score').textContent = 0;
  document.getElementById('g-opp-score').className = 'ps-score ' + oppSymbol.toLowerCase();

  showScreen('game');
  startRound();
}

// ════ ROUND ════
function startRound() {
  resetBoard();
  document.getElementById('g-round-badge').textContent = `جولة ${currentRound}`;
  // الجولات الفردية: X يبدأ — الزوجية: O يبدأ
  const xStarts = (currentRound % 2 === 1);
  isMyTurn = xStarts ? (mySymbol === 'X') : (mySymbol === 'O');

  // امسح xo-role للاثنين لبدء جولة نظيفة
  patchMe({ 'xo-role': 'round-start' });

  renderTurnUI();
  startMoveTimer();
  startPolling();
}

function renderTurnUI() {
  const txt = document.getElementById('g-turn-text');
  if (isMyTurn) {
    txt.innerHTML = `<i class="fa-solid fa-circle" style="font-size:8px;margin-left:4px"></i> دورك (${mySymbol})`;
    txt.className = 'turn-text my-turn';
    enableBoard(true);
  } else {
    txt.innerHTML = `<i class="fa-solid fa-circle" style="font-size:8px;margin-left:4px;color:var(--ink3)"></i> دور الخصم...`;
    txt.className = 'turn-text opp-turn';
    enableBoard(false);
  }
}

function enableBoard(on) {
  for (let i=1; i<=9; i++) {
    const c = document.getElementById('cell-'+i);
    if (!board[i]) on ? c.classList.remove('disabled') : c.classList.add('disabled');
  }
}

// ════ MOVE ════
async function makeMove(cell) {
  if (!isMyTurn || board[cell] || gameEnded) return;

  board[cell] = mySymbol;
  renderCell(cell, mySymbol);
  clearMoveTimer();
  enableBoard(false);

  // اكتب "X:5" أو "O:3" في عمود xo-role الخاص بي
  await patchMe({ 'xo-role': `${mySymbol}:${cell}` });

  const result = checkWinner(board);
  if (result) {
    await handleRoundEnd(result);
  } else {
    isMyTurn = false;
    renderTurnUI();
    startMoveTimer();
  }
}

function renderCell(cell, symbol) {
  const c = document.getElementById('cell-'+cell);
  c.innerHTML = `<span class="cell-inner">${symbol}</span>`;
  c.classList.add('taken', symbol === 'X' ? 'x-mark' : 'o-mark');
}

// ════ POLLING ════
let lastOppMove = '';

function startPolling() {
  clearInterval(pollInterval);
  lastOppMove = '';
  pollInterval = setInterval(pollGame, 1500);
}

async function pollGame() {
  if (gameEnded) { clearInterval(pollInterval); return; }

  const oppRow = await getOppRow();
  if (!oppRow) {
    // الخصم غادر
    if (!gameEnded) { gameEnded = true; clearInterval(pollInterval); handleOppLeft(); }
    return;
  }

  // تحقق إذا الخصم غادر المباراة
  if (oppRow.match !== 'xo-playing') {
    if (!gameEnded) { gameEnded = true; clearInterval(pollInterval); handleOppLeft(); }
    return;
  }

  // اقرأ حركة الخصم من xo-role: "O:7" مثلاً
  const role = oppRow['xo-role'] || '';
  if (!role || role === 'round-start' || role === lastOppMove) return;
  if (!role.includes(':')) return;

  const [sym, cellStr] = role.split(':');
  const cell = parseInt(cellStr);
  if (sym !== oppSymbol || !cell || board[cell]) return;

  lastOppMove = role;
  board[cell] = oppSymbol;
  renderCell(cell, oppSymbol);
  clearMoveTimer();

  const result = checkWinner(board);
  if (result) {
    clearInterval(pollInterval);
    await handleRoundEnd(result);
    return;
  }

  isMyTurn = true;
  renderTurnUI();
  startMoveTimer();
}

// ════ TIMER ════
function startMoveTimer() {
  clearMoveTimer();
  moveTimeLeft = MOVE_TIME;
  document.getElementById('g-turn-timer').textContent = moveTimeLeft;
  document.getElementById('g-turn-timer').classList.remove('urgent');

  moveTimer = setInterval(async () => {
    moveTimeLeft--;
    document.getElementById('g-turn-timer').textContent = moveTimeLeft;
    if (moveTimeLeft <= 3) document.getElementById('g-turn-timer').classList.add('urgent');
    if (moveTimeLeft <= 0) {
      clearMoveTimer();
      if (isMyTurn) {
        // العب في أول خلية فارغة
        const empty = [1,2,3,4,5,6,7,8,9].find(k => !board[k]);
        if (empty) await makeMove(empty);
      }
    }
  }, 1000);
}

function clearMoveTimer() {
  clearInterval(moveTimer);
  document.getElementById('g-turn-timer').textContent = MOVE_TIME;
  document.getElementById('g-turn-timer').classList.remove('urgent');
}

// ════ WIN CHECK ════
function checkWinner(b) {
  for (const [a,c,d] of WIN_COMBOS) {
    if (b[a] && b[a]===b[c] && b[a]===b[d]) return { winner: b[a], combo: [a,c,d] };
  }
  if (Object.values(b).every(v=>v)) return { winner: 'draw', combo: [] };
  return null;
}

async function handleRoundEnd(result) {
  clearMoveTimer();
  clearInterval(pollInterval);
  enableBoard(false);

  const roundEl = document.getElementById('g-round-result');
  roundEl.style.display = 'flex';

  if (result.winner === 'draw') {
    roundEl.className = 'round-result draw';
    roundEl.innerHTML = `<i class="fa-solid fa-handshake"></i> تعادل!`;
  } else if (result.winner === mySymbol) {
    myWins++;
    document.getElementById('g-my-score').textContent = myWins;
    roundEl.className = 'round-result win';
    roundEl.innerHTML = `<i class="fa-solid fa-check-circle"></i> فزت بهذه الجولة!`;
    result.combo.forEach(i => document.getElementById('cell-'+i).classList.add('win-cell'));
  } else {
    oppWins++;
    document.getElementById('g-opp-score').textContent = oppWins;
    roundEl.className = 'round-result lose';
    roundEl.innerHTML = `<i class="fa-solid fa-times-circle"></i> خسرت هذه الجولة`;
    result.combo.forEach(i => document.getElementById('cell-'+i).classList.add('win-cell'));
  }

  if (myWins >= WIN_ROUNDS || oppWins >= WIN_ROUNDS) {
    setTimeout(() => endMatch(myWins >= WIN_ROUNDS ? 'win' : 'lose'), 1800);
  } else {
    currentRound++;
    setTimeout(() => startRound(), 2200);
  }
}

function handleOppLeft() {
  clearMoveTimer();
  enableBoard(false);
  document.getElementById('g-opp-left').style.display = 'block';
  setTimeout(() => endMatch('win'), 2500);
}

// ════ END MATCH ════
async function endMatch(outcome) {
  gameEnded = true;
  clearMoveTimer();
  clearInterval(pollInterval);

  const ptsChange = outcome === 'win' ? WIN_PTS : outcome === 'lose' ? LOSE_PTS : 0;
  const newPts = Math.max(0, (me.points||0) + ptsChange);

  await patchMe({ match: 'off', 'xo-role': '', 'match-message': '', points: newPts });
  me.points = newPts;
  localStorage.setItem('genius_user', JSON.stringify(me));

  const iconEl  = document.getElementById('r-icon');
  const titleEl = document.getElementById('r-title');
  const subEl   = document.getElementById('r-sub');
  const ptsEl   = document.getElementById('r-pts');

  if (outcome === 'win') {
    iconEl.className = 'result-icon win';
    iconEl.innerHTML = '<i class="fa-solid fa-trophy"></i>';
    titleEl.textContent = 'فزت!';
    subEl.textContent = 'أداء رائع، استمر!';
    ptsEl.className = 'pts-change pos';
    ptsEl.innerHTML = `<i class="fa-solid fa-ranking-star"></i> +${WIN_PTS} نقطة صدارة`;
  } else if (outcome === 'lose') {
    iconEl.className = 'result-icon lose';
    iconEl.innerHTML = '<i class="fa-solid fa-face-sad-tear"></i>';
    titleEl.textContent = 'خسرت';
    subEl.textContent = 'حظاً أوفر في المرة القادمة!';
    ptsEl.className = 'pts-change neg';
    ptsEl.innerHTML = `<i class="fa-solid fa-ranking-star"></i> ${LOSE_PTS} نقطة صدارة`;
  } else {
    iconEl.className = 'result-icon draw';
    iconEl.innerHTML = '<i class="fa-solid fa-handshake"></i>';
    titleEl.textContent = 'تعادل!';
    subEl.textContent = 'مباراة متكافئة';
    ptsEl.className = 'pts-change zero';
    ptsEl.innerHTML = `<i class="fa-solid fa-ranking-star"></i> 0 نقطة`;
  }

  document.getElementById('r-my-score').textContent  = myWins;
  document.getElementById('r-my-name').textContent   = me.name;
  document.getElementById('r-opp-score').textContent = oppWins;
  document.getElementById('r-opp-name').textContent  = opp?.name || 'الخصم';
  showScreen('result');
}

// ════ LOBBY ════
function goLobby() {
  gameEnded = true;
  clearMoveTimer();
  clearInterval(pollInterval);
  clearInterval(searchInterval);
  searching = false;
  document.getElementById('lobby-pts').textContent = me.points || 0;
  document.getElementById('btn-search').disabled = false;
  showScreen('lobby');
}

// ════ BOOT ════
init();
