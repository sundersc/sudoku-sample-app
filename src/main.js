import './style.css';

let board = [];
let solution = [];
let initial = [];
let moveHistory = [];
let selectedCell = null;
let errors = 0;
let timerSeconds = 0;
let timerInterval = null;
let gameActive = false;
let streak = 0;
let currentDifficulty = 'easy';
let totalEmptyCells = 0;
let originalEmpty = [];
let totalAttempts = 0;
let correctAttempts = 0;
let maxStreak = 0;
let moveTimes = [];
let mood = 50;
let maxErrors = 3;
let tipInterval = null;
let tipIndex = 0;
let recentMoves = [];
let fortuneTimeout = null;
let idleTimer = null;

// --- Particle system ---
const canvas = document.getElementById('particles');
const ctx = canvas.getContext('2d');
let particles = [];
let animationId = null;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

class Particle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 8;
    this.vy = (Math.random() - 0.5) * 8 - 3;
    this.gravity = 0.12;
    this.life = 1;
    this.decay = 0.01 + Math.random() * 0.015;
    this.size = 2 + Math.random() * 4;
    this.rotation = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - 0.5) * 0.2;
    const colors = ['#c084fc', '#22d3ee', '#f59e0b', '#8b5cf6', '#10b981', '#f43f5e'];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.shape = Math.random() > 0.5 ? 'circle' : 'rect';
  }

  update() {
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.99;
    this.life -= this.decay;
    this.rotation += this.rotationSpeed;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 6;

    if (this.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, this.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    }
    ctx.restore();
  }
}

function emitParticles(x, y, count = 80) {
  for (let i = 0; i < count; i++) {
    particles.push(new Particle(x, y));
  }
  if (!animationId) animateParticles();
}

function animateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles = particles.filter(p => p.life > 0);

  for (const p of particles) {
    p.update();
    p.draw(ctx);
  }

  if (particles.length > 0) {
    animationId = requestAnimationFrame(animateParticles);
  } else {
    animationId = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function celebrateWin() {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  emitParticles(cx, cy, 100);
  setTimeout(() => emitParticles(cx - 100, cy - 50, 60), 200);
  setTimeout(() => emitParticles(cx + 100, cy - 50, 60), 400);
  setTimeout(() => emitParticles(cx, cy + 50, 40), 600);
}

// --- Mascot ---
const mascot = document.getElementById('mascot');
const speechBubble = document.getElementById('mascot-speech');
let speechTimeout = null;

const happyMessages = [
  'Nice one!', 'Great!', 'Perfect!', 'Brilliant!', 'You got it!',
  'Keep going!', 'Awesome!', 'Smooth!', 'On fire!', 'Nailed it!'
];
const sadMessages = [
  'Oops!', 'Not quite...', 'Try again!', 'Careful!', 'Hmm...',
  'Oh no!', 'Almost!', 'Watch out!'
];
const idleMessages = [
  'You can do it!', 'Take your time', 'Think it through',
  'I believe in you!', 'Focus...'
];

function setMascotState(state, duration = 1500) {
  mascot.classList.remove('happy', 'sad', 'party');
  if (state) {
    mascot.classList.add(state);
    if (state !== 'party') {
      setTimeout(() => mascot.classList.remove(state), duration);
    }
  }
}

function showSpeech(messages) {
  if (speechTimeout) clearTimeout(speechTimeout);
  const msg = messages[Math.floor(Math.random() * messages.length)];
  speechBubble.textContent = msg;
  speechBubble.classList.add('visible');
  speechTimeout = setTimeout(() => {
    speechBubble.classList.remove('visible');
  }, 2000);
}

function mascotHappy() {
  setMascotState('happy');
  showSpeech(happyMessages);
}

function mascotSad() {
  setMascotState('sad', 2000);
  showSpeech(sadMessages);
}

function mascotParty() {
  setMascotState('party', 0);
  showSpeech(['WE WON!!!']);
}

function mascotReset() {
  mascot.classList.remove('happy', 'sad', 'party');
  speechBubble.classList.remove('visible');
}

// --- Stats persistence ---
function getStats() {
  try {
    return JSON.parse(localStorage.getItem('sudoku-stats')) || {};
  } catch { return {}; }
}

function saveStats(stats) {
  localStorage.setItem('sudoku-stats', JSON.stringify(stats));
}

function getBestTime(difficulty) {
  const stats = getStats();
  return stats[difficulty]?.bestTime ?? null;
}

function recordWin(difficulty, seconds) {
  const stats = getStats();
  if (!stats[difficulty]) stats[difficulty] = { bestTime: null, wins: 0 };
  stats[difficulty].wins++;
  const isNewRecord = stats[difficulty].bestTime === null || seconds < stats[difficulty].bestTime;
  if (isNewRecord) stats[difficulty].bestTime = seconds;
  saveStats(stats);
  return isNewRecord;
}

function renderStats() {
  const stats = getStats();
  const section = document.getElementById('stats-section');
  const difficulties = ['easy', 'medium', 'hard'];
  const hasAny = difficulties.some(d => stats[d]?.bestTime != null);
  if (!hasAny) { section.innerHTML = ''; return; }

  let html = '<h3>Best Times</h3><div class="stats-grid">';
  for (const d of difficulties) {
    const best = stats[d]?.bestTime;
    const val = best != null ? formatTime(best) : '--:--';
    html += `<div class="stat-card ${d}"><div class="stat-label">${d}</div><div class="stat-value">${val}</div></div>`;
  }
  html += '</div>';
  section.innerHTML = html;
}

function showBestTime(difficulty) {
  const best = getBestTime(difficulty);
  const el = document.getElementById('best-time');
  if (best != null) {
    el.innerHTML = `<span class="trophy">&#x1F3C6;</span> ${formatTime(best)}`;
  } else {
    el.innerHTML = '';
  }
}

// --- Streak ---
function updateStreak(correct) {
  const streakEl = document.getElementById('streak');
  const countEl = document.getElementById('streak-count');

  if (correct) {
    streak++;
  } else {
    streak = 0;
  }

  countEl.textContent = streak;

  if (streak >= 2) {
    streakEl.classList.add('visible');
    streakEl.classList.toggle('hot', streak >= 5);
  } else {
    streakEl.classList.remove('visible', 'hot');
  }
}

// --- Completion flash ---
function checkAndFlashCompletions(row, col) {
  const completedCells = new Set();

  // Check row
  if (isUnitComplete(board[row])) {
    for (let c = 0; c < 9; c++) completedCells.add(row * 9 + c);
  }

  // Check column
  const colVals = [];
  for (let r = 0; r < 9; r++) colVals.push(board[r][col]);
  if (isUnitComplete(colVals)) {
    for (let r = 0; r < 9; r++) completedCells.add(r * 9 + col);
  }

  // Check box
  const boxR = Math.floor(row / 3) * 3;
  const boxC = Math.floor(col / 3) * 3;
  const boxVals = [];
  for (let r = boxR; r < boxR + 3; r++)
    for (let c = boxC; c < boxC + 3; c++)
      boxVals.push(board[r][c]);
  if (isUnitComplete(boxVals)) {
    for (let r = boxR; r < boxR + 3; r++)
      for (let c = boxC; c < boxC + 3; c++)
        completedCells.add(r * 9 + c);
  }

  if (completedCells.size > 0) {
    const cells = document.querySelectorAll('.cell');
    let delay = 0;
    for (const idx of completedCells) {
      setTimeout(() => cells[idx].classList.add('complete-flash'), delay);
      delay += 30;
    }
  }
}

function isUnitComplete(values) {
  if (values.length !== 9) return false;
  const set = new Set(values);
  return set.size === 9 && !set.has(0);
}

// --- Mood meter ---
function updateMood(delta) {
  mood = Math.max(0, Math.min(100, mood + delta));
  const fill = document.getElementById('mood-fill');
  fill.style.width = mood + '%';
  fill.classList.remove('low', 'high');
  if (mood <= 30) fill.classList.add('low');
  else if (mood >= 70) fill.classList.add('high');
}

// --- Strategy tips ---
const tips = [
  'Scan rows for missing numbers',
  'Look for naked pairs in a box',
  'Check box-line intersections',
  'Start with the most filled row',
  'Eliminate candidates by column',
  'One empty cell in a unit? Fill it!',
  'Use cross-hatching technique',
  'Focus on numbers with 6+ placed',
  'Check which number a box is missing',
  'Scan columns after filling a row',
  'Look for hidden singles',
  'Try the pointing pairs technique',
];

function initTips() {
  if (tipInterval) clearInterval(tipInterval);
  tipIndex = Math.floor(Math.random() * tips.length);
  showTip();
  tipInterval = setInterval(rotateTip, 10000);
}

function showTip() {
  const el = document.getElementById('tip-text');
  el.textContent = tips[tipIndex];
  el.classList.remove('fade-out');
  el.classList.add('fade-in');
}

function rotateTip() {
  const el = document.getElementById('tip-text');
  el.classList.remove('fade-in');
  el.classList.add('fade-out');
  setTimeout(() => {
    tipIndex = (tipIndex + 1) % tips.length;
    showTip();
  }, 400);
}

// --- Recent moves ---
function addMoveToHistory(row, col, num, type) {
  const entry = { row: row + 1, col: col + 1, num, type };
  recentMoves.unshift(entry);
  if (recentMoves.length > 5) recentMoves.pop();
  renderMoves();
}

function renderMoves() {
  const list = document.getElementById('moves-list');
  list.innerHTML = '';
  for (const move of recentMoves) {
    const div = document.createElement('div');
    div.className = `move-entry ${move.type}`;
    const label = move.type === 'erase' ? '—' : move.num;
    const icon = move.type === 'correct' ? '&#10003;' : move.type === 'wrong' ? '&#10007;' : '&#9003;';
    div.innerHTML = `<span class="move-pos">R${move.row}C${move.col}</span><span class="move-val">${label} ${icon}</span>`;
    list.appendChild(div);
  }
}

// --- Fortune messages ---
const fortunes = [
  'Still thinking?',
  "You've got this!",
  'Take your time...',
  'I believe in you!',
  'Try scanning the columns',
  'Maybe check row by row?',
  'Deep breaths help!',
  "You're doing great!",
  'Almost there, keep going!',
  'Focus on what you know',
  "Don't overthink it!",
  'Trust your instincts',
  'One cell at a time...',
];

function resetIdleTimer() {
  hideFortune();
  if (idleTimer) clearTimeout(idleTimer);
  if (!gameActive) return;
  idleTimer = setTimeout(showFortune, 15000);
}

function showFortune() {
  if (!gameActive) return;
  const callout = document.getElementById('fortune-callout');
  const el = document.getElementById('fortune-text');
  el.textContent = fortunes[Math.floor(Math.random() * fortunes.length)];
  callout.classList.add('visible');
  fortuneTimeout = setTimeout(() => {
    hideFortune();
    resetIdleTimer();
  }, 5000);
}

function hideFortune() {
  const callout = document.getElementById('fortune-callout');
  callout.classList.remove('visible');
  if (fortuneTimeout) { clearTimeout(fortuneTimeout); fortuneTimeout = null; }
}

// --- Left panel ---
function updateProgressRing() {
  if (totalEmptyCells === 0) return;
  let filledCount = 0;
  for (const [r, c] of originalEmpty) {
    if (board[r][c] !== 0) filledCount++;
  }
  const percent = Math.round((filledCount / totalEmptyCells) * 100);
  const circumference = 2 * Math.PI * 42;
  const offset = circumference - (percent / 100) * circumference;
  document.getElementById('progress-ring-fill').style.strokeDashoffset = offset;
  document.getElementById('progress-percent').textContent = percent;
}

function initMinimap() {
  const container = document.getElementById('minimap-grid');
  container.innerHTML = '';
  for (let i = 0; i < 81; i++) {
    const cell = document.createElement('div');
    cell.className = 'minimap-cell';
    container.appendChild(cell);
  }
}

function updateMinimap() {
  const cells = document.querySelectorAll('.minimap-cell');
  if (cells.length === 0) return;

  const completeRows = new Set();
  const completeCols = new Set();
  const completeBoxes = new Set();

  for (let r = 0; r < 9; r++) {
    if (isUnitComplete(board[r])) completeRows.add(r);
  }
  for (let c = 0; c < 9; c++) {
    const col = [];
    for (let r = 0; r < 9; r++) col.push(board[r][c]);
    if (isUnitComplete(col)) completeCols.add(c);
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box = [];
      for (let r = br * 3; r < br * 3 + 3; r++)
        for (let c = bc * 3; c < bc * 3 + 3; c++)
          box.push(board[r][c]);
      if (isUnitComplete(box)) completeBoxes.add(br * 3 + bc);
    }
  }

  cells.forEach((cell, idx) => {
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const boxId = Math.floor(r / 3) * 3 + Math.floor(c / 3);
    cell.classList.toggle('filled', board[r][c] !== 0);
    cell.classList.toggle('complete-unit',
      completeRows.has(r) || completeCols.has(c) || completeBoxes.has(boxId)
    );
  });
}

function updateSessionStats() {
  if (streak > maxStreak) maxStreak = streak;
  document.getElementById('panel-streak').innerHTML =
    `${streak} <small>(max ${maxStreak})</small>`;

  const accuracy = totalAttempts === 0 ? 100 : Math.round((correctAttempts / totalAttempts) * 100);
  document.getElementById('panel-accuracy').textContent = `${accuracy}%`;

  if (moveTimes.length >= 2) {
    let totalDelta = 0;
    for (let i = 1; i < moveTimes.length; i++) {
      totalDelta += moveTimes[i] - moveTimes[i - 1];
    }
    const avgSec = Math.round(totalDelta / (moveTimes.length - 1) / 1000);
    document.getElementById('panel-avg-time').textContent = `${avgSec}s`;
  } else {
    document.getElementById('panel-avg-time').textContent = '--';
  }

  const best = getBestTime(currentDifficulty);
  document.getElementById('panel-best-time').textContent = best != null ? formatTime(best) : '--:--';
}

function updateLeftPanel() {
  updateProgressRing();
  updateMinimap();
  updateSessionStats();
}

// --- Sudoku logic ---
function generateCompleteBoard() {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(0));

  function solve(grid) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) {
          const nums = shuffle([1,2,3,4,5,6,7,8,9]);
          for (const n of nums) {
            if (isValid(grid, r, c, n)) {
              grid[r][c] = n;
              if (solve(grid)) return true;
              grid[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  solve(grid);
  return grid;
}

function isValid(grid, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === num) return false;
    if (grid[i][col] === num) return false;
  }
  const boxR = Math.floor(row / 3) * 3;
  const boxC = Math.floor(col / 3) * 3;
  for (let r = boxR; r < boxR + 3; r++) {
    for (let c = boxC; c < boxC + 3; c++) {
      if (grid[r][c] === num) return false;
    }
  }
  return true;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createPuzzle(difficulty) {
  const complete = generateCompleteBoard();
  solution = complete.map(r => [...r]);
  board = complete.map(r => [...r]);
  initial = Array.from({ length: 9 }, () => Array(9).fill(true));

  const removals = { easy: 35, medium: 45, hard: 52 };
  const toRemove = removals[difficulty];

  const cells = [];
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      cells.push([r, c]);
  shuffle(cells);

  for (let i = 0; i < toRemove; i++) {
    const [r, c] = cells[i];
    board[r][c] = 0;
    initial[r][c] = false;
  }
}

function findFirstEmpty() {
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (board[r][c] === 0) return { row: r, col: c };
  return { row: 0, col: 0 };
}

function startGame(difficulty) {
  createPuzzle(difficulty);
  errors = 0;
  timerSeconds = 0;
  moveHistory = [];
  streak = 0;
  gameActive = true;
  currentDifficulty = difficulty;
  totalAttempts = 0;
  correctAttempts = 0;
  maxStreak = 0;
  moveTimes = [];
  mood = 50;
  maxErrors = { easy: 10, medium: 5, hard: 3 }[difficulty];

  originalEmpty = [];
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (!initial[r][c]) originalEmpty.push([r, c]);
  totalEmptyCells = originalEmpty.length;

  selectedCell = findFirstEmpty();

  const menu = document.getElementById('menu');
  const game = document.getElementById('game');

  menu.classList.add('fade-out');
  setTimeout(() => {
    menu.style.display = 'none';
    menu.classList.remove('fade-out');
    game.style.display = 'block';
    game.classList.add('fade-in');
    setTimeout(() => game.classList.remove('fade-in'), 600);
  }, 400);

  document.getElementById('errors').textContent = '0';
  document.getElementById('max-errors').textContent = maxErrors;
  document.getElementById('timer').textContent = '00:00';
  document.getElementById('streak').classList.remove('visible', 'hot');
  document.getElementById('mood-fill').style.width = '50%';
  document.getElementById('mood-fill').classList.remove('low', 'high');
  recentMoves = [];
  document.getElementById('moves-list').innerHTML = '<div class="moves-empty">No moves yet</div>';
  document.getElementById('fortune-callout').classList.remove('visible');
  initTips();
  resetIdleTimer();

  const diffEl = document.getElementById('game-difficulty');
  diffEl.textContent = difficulty;
  diffEl.className = 'game-difficulty ' + difficulty;

  showBestTime(difficulty);
  renderGrid();
  initMinimap();
  updateLeftPanel();
  startTimer();
}

function backToMenu() {
  gameActive = false;
  stopTimer();
  mascotReset();
  if (tipInterval) { clearInterval(tipInterval); tipInterval = null; }
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  hideFortune();

  const menu = document.getElementById('menu');
  const game = document.getElementById('game');
  const overlay = document.getElementById('overlay');

  overlay.classList.remove('active');
  game.style.display = 'none';
  menu.style.display = 'block';
  menu.style.animation = 'fadeIn 0.5s ease';
  renderStats();
}

function renderGrid() {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.row = r;
      cell.dataset.col = c;

      if (board[r][c] !== 0) {
        cell.textContent = board[r][c];
        cell.classList.add(initial[r][c] ? 'given' : 'input');
      }

      cell.addEventListener('click', () => selectCell(r, c));
      grid.appendChild(cell);
    }
  }
  updateHighlights();
}

function selectCell(row, col) {
  selectedCell = { row, col };
  updateHighlights();
}

function updateHighlights() {
  const cells = document.querySelectorAll('.cell');
  cells.forEach(cell => {
    cell.classList.remove('selected', 'related', 'same-number', 'error');
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;

    if (selectedCell) {
      if (r === selectedCell.row && c === selectedCell.col) {
        cell.classList.add('selected');
      } else if (
        r === selectedCell.row ||
        c === selectedCell.col ||
        (Math.floor(r/3) === Math.floor(selectedCell.row/3) &&
         Math.floor(c/3) === Math.floor(selectedCell.col/3))
      ) {
        cell.classList.add('related');
      }

      const selectedVal = board[selectedCell.row][selectedCell.col];
      if (selectedVal !== 0 && board[r][c] === selectedVal) {
        cell.classList.add('same-number');
      }
    }
  });
}

function placeNumber(num) {
  if (!selectedCell || !gameActive) return;
  const { row, col } = selectedCell;
  if (initial[row][col]) return;

  const prev = board[row][col];
  if (num === 0) {
    if (prev === 0) return;
    board[row][col] = 0;
    moveHistory.push({ row, col, prev, next: 0 });
    moveTimes.push(Date.now());
    addMoveToHistory(row, col, prev, 'erase');
    resetIdleTimer();
    renderGrid();
    updateLeftPanel();
    return;
  }

  if (prev === num) return;

  moveHistory.push({ row, col, prev, next: num });
  board[row][col] = num;

  if (num !== solution[row][col]) {
    errors++;
    document.getElementById('errors').textContent = errors;
    totalAttempts++;
    moveTimes.push(Date.now());
    addMoveToHistory(row, col, num, 'wrong');
    resetIdleTimer();
    updateStreak(false);
    updateMood(-20);
    mascotSad();
    renderGrid();
    updateLeftPanel();
    const idx = row * 9 + col;
    const cellEl = document.querySelectorAll('.cell')[idx];
    cellEl.classList.add('error');

    if (errors >= maxErrors) {
      gameActive = false;
      stopTimer();
      showOverlay('Game Over', 'Too many mistakes');
    }
    return;
  }

  totalAttempts++;
  correctAttempts++;
  moveTimes.push(Date.now());
  addMoveToHistory(row, col, num, 'correct');
  resetIdleTimer();
  updateStreak(true);
  updateMood(+10);
  mascotHappy();
  renderGrid();
  updateLeftPanel();
  checkAndFlashCompletions(row, col);

  if (checkWin()) {
    gameActive = false;
    stopTimer();
    mascotParty();
    celebrateWin();
    const isNewRecord = recordWin(currentDifficulty, timerSeconds);
    const sub = isNewRecord
      ? `${formatTime(timerSeconds)} — New Record!`
      : `Completed in ${formatTime(timerSeconds)}`;
    setTimeout(() => showOverlay('You Won!', sub), 800);
  }
}

function checkWin() {
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (board[r][c] !== solution[r][c]) return false;
  return true;
}

function undo() {
  if (!moveHistory.length || !gameActive) return;
  const move = moveHistory.pop();
  board[move.row][move.col] = move.prev;
  selectedCell = { row: move.row, col: move.col };
  renderGrid();
  updateLeftPanel();
}

function getHint() {
  if (!gameActive) return;
  const empty = [];
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (board[r][c] === 0) empty.push([r, c]);

  if (!empty.length) return;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  board[r][c] = solution[r][c];
  initial[r][c] = true;
  selectedCell = { row: r, col: c };
  renderGrid();

  updateLeftPanel();
  const idx = r * 9 + c;
  const cellEl = document.querySelectorAll('.cell')[idx];
  cellEl.classList.add('hint');

  if (checkWin()) {
    gameActive = false;
    stopTimer();
    celebrateWin();
    setTimeout(() => showOverlay('You Won!', `Completed in ${formatTime(timerSeconds)}`), 800);
  }
}

function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    if (!document.hidden) {
      timerSeconds++;
      document.getElementById('timer').textContent = formatTime(timerSeconds);
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

function showOverlay(title, sub) {
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-sub').textContent = sub;
  document.getElementById('overlay').classList.add('active');
}

document.addEventListener('keydown', (e) => {
  if (!gameActive) return;

  if (e.key >= '1' && e.key <= '9') {
    placeNumber(+e.key);
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    placeNumber(0);
  } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    undo();
  } else if (selectedCell && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    let { row, col } = selectedCell;
    if (e.key === 'ArrowUp') row = Math.max(0, row - 1);
    if (e.key === 'ArrowDown') row = Math.min(8, row + 1);
    if (e.key === 'ArrowLeft') col = Math.max(0, col - 1);
    if (e.key === 'ArrowRight') col = Math.min(8, col + 1);
    selectCell(row, col);
  }
});

window.startGame = startGame;
window.backToMenu = backToMenu;
window.undo = undo;
window.getHint = getHint;

renderStats();
