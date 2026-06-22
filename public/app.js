'use strict';

// ===== CONFIG =====
const CONFIG = {
  answerTimeoutSeconds: 10,
  maxWrongAttempts: 3,
  historyRetentionDays: 7,
  tableMin: 1,
  tableMax: 12,
};

// ===== STATE =====
let state = {
  playerName: '',
  selectedTable: null,
  questions: [],
  currentQuestionIndex: 0,
  wrongAttempts: 0,
  correctCount: 0,
  incorrectCount: 0,
  questionStartTime: 0,
  totalStartTime: 0,
  timesPerQuestion: [],
  roundResults: [],
  timerInterval: null,
  timeoutTimer: null,
  answerTimeoutSeconds: CONFIG.answerTimeoutSeconds,
  maxWrongAttempts: CONFIG.maxWrongAttempts,
  countdownTimer: null,
};

let chartInstances = {};
let historyReturnScreen = 'screen-start';

// ===== UTILITIES =====
function $(id) { return document.getElementById(id); }

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function formatTime(s) { return s.toFixed(1) + 's'; }

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function optionalPositiveNumber(value, fallback) {
  const trimmed = value.trim();
  if (!trimmed) return fallback;

  const number = Number(trimmed);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function optionalPositiveInteger(value, fallback) {
  const number = optionalPositiveNumber(value, fallback);
  return Math.max(1, Math.floor(number));
}

// ===== SCREEN MANAGEMENT =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
}

function playCountdownSound(step) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const isGo = step === 'GO!';

    oscillator.type = isGo ? 'triangle' : 'sine';
    oscillator.frequency.value = isGo ? 740 : 440 + Number(step) * 70;
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + (isGo ? 0.28 : 0.16));

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = () => context.close();
    oscillator.start();
    oscillator.stop(context.currentTime + (isGo ? 0.3 : 0.18));
  } catch (_) {
    // Sound is optional; browsers may block Web Audio in some contexts.
  }
}

// ===== QUESTION GENERATION =====
// Generates 12 questions for the given table, each optionally with operands flipped.
function generateQuestions(table) {
  const qs = [];
  for (let i = 1; i <= 12; i++) {
    const flip = Math.random() < 0.5;
    qs.push({
      a: flip ? i : table,
      b: flip ? table : i,
      answer: table * i,
    });
  }
  return shuffle(qs);
}

// ===== TIMER =====
function clearTimers() {
  clearInterval(state.timerInterval);
  clearTimeout(state.timeoutTimer);
  state.timerInterval = null;
  state.timeoutTimer = null;
}

function startTimer() {
  clearTimers();

  const bar  = $('timer-bar');
  const text = $('timer-text');
  const secs = state.answerTimeoutSeconds;
  text.textContent = formatTime(secs);

  // Reset bar to full width without transition, then animate to zero
  bar.style.transition = 'none';
  bar.style.width = '100%';
  bar.style.backgroundColor = '#4ade80';

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bar.style.transition = `width ${secs}s linear`;
      bar.style.width = '0%';
    });
  });

  const start = Date.now();

  state.timerInterval = setInterval(() => {
    const elapsed   = (Date.now() - start) / 1000;
    const remaining = Math.max(0, secs - elapsed);
    text.textContent = formatTime(remaining);

    const ratio = remaining / secs;
    if (ratio < 0.25) {
      bar.style.backgroundColor = '#f87171'; // red
    } else if (ratio < 0.55) {
      bar.style.backgroundColor = '#fbbf24'; // yellow
    }
  }, 80);

  state.timeoutTimer = setTimeout(handleTimeout, secs * 1000);
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initStartScreen();
  initTableSelection();
  initQuestionScreen();
  initResultsScreen();
  initHistoryScreen();
  refreshHistoryButton();
});

// ===== START SCREEN =====
function initStartScreen() {
  $('answer-timeout-seconds').value = CONFIG.answerTimeoutSeconds;
  $('max-wrong-attempts').value = CONFIG.maxWrongAttempts;

  $('start-btn').addEventListener('click', handleStartClick);
  $('player-name').addEventListener('keypress', e => {
    if (e.key === 'Enter') handleStartClick();
  });
  $('answer-timeout-seconds').addEventListener('keypress', e => {
    if (e.key === 'Enter') handleStartClick();
  });
  $('max-wrong-attempts').addEventListener('keypress', e => {
    if (e.key === 'Enter') handleStartClick();
  });
  $('view-history-btn').addEventListener('click', () => {
    historyReturnScreen = 'screen-start';
    showHistoryScreen();
  });
}

function handleStartClick() {
  const name = $('player-name').value.trim();
  if (!name) {
    $('player-name').classList.add('shake');
    $('start-error').textContent = 'Please enter your name! 😊';
    setTimeout(() => $('player-name').classList.remove('shake'), 400);
    return;
  }
  $('start-error').textContent = '';
  state.playerName = name;
  state.answerTimeoutSeconds = optionalPositiveNumber($('answer-timeout-seconds').value, CONFIG.answerTimeoutSeconds);
  state.maxWrongAttempts = optionalPositiveInteger($('max-wrong-attempts').value, CONFIG.maxWrongAttempts);
  $('welcome-name').textContent = name;
  showScreen('screen-select');
}

function refreshHistoryButton() {
  $('view-history-btn').style.display = getHistory().length > 0 ? 'inline-block' : 'none';
}

// ===== TABLE SELECTION =====
const TABLE_COLORS = [
  '#FF6B6B', '#FF8E53', '#FFC300', '#51CF66', '#20C997',
  '#339AF0', '#7950F2', '#E64980', '#F76707', '#0CA678',
  '#845EF7', '#F03E3E',
];

function initTableSelection() {
  const grid = $('table-grid');
  for (let i = CONFIG.tableMin; i <= CONFIG.tableMax; i++) {
    const btn = document.createElement('button');
    btn.className = 'table-btn';
    btn.textContent = i;
    btn.style.backgroundColor = TABLE_COLORS[i - 1];
    btn.addEventListener('click', () => startRound(i));
    grid.appendChild(btn);
  }
  $('select-back-btn').addEventListener('click', () => showScreen('screen-start'));
}

// ===== GAME ROUND =====
function startRound(table) {
  clearTimeout(state.countdownTimer);
  state.selectedTable = table;
  state.questions = generateQuestions(table);
  state.currentQuestionIndex = 0;
  state.correctCount = 0;
  state.incorrectCount = 0;
  state.timesPerQuestion = [];
  state.roundResults = [];

  $('question-table-label').textContent = `Table of ${table}`;
  startCountdown();
}

function startCountdown() {
  const steps = ['3', '2', '1', 'GO!'];
  let index = 0;

  $('countdown-table-label').textContent = `Table of ${state.selectedTable}`;
  $('countdown-message').textContent = 'Get ready!';
  showScreen('screen-countdown');

  function showStep() {
    const step = steps[index];
    const text = $('countdown-text');
    text.textContent = step;
    text.classList.remove('pop-go');
    void text.offsetWidth;
    text.classList.add('pop-go');
    $('countdown-message').textContent = step === 'GO!' ? 'Blast off!' : 'Get ready!';
    playCountdownSound(step);

    index++;
    if (index < steps.length) {
      state.countdownTimer = setTimeout(showStep, 850);
    } else {
      state.countdownTimer = setTimeout(() => {
        state.totalStartTime = Date.now();
        showScreen('screen-question');
        showQuestion();
      }, 700);
    }
  }

  showStep();
}

function showQuestion() {
  const q     = state.questions[state.currentQuestionIndex];
  const n     = state.currentQuestionIndex + 1;
  const total = state.questions.length;

  state.wrongAttempts = 0;
  state.questionStartTime = Date.now();

  $('question-text').textContent   = `${q.a} × ${q.b} = ?`;
  $('progress-text').textContent   = `Question ${n} of ${total}`;
  $('progress-fill').style.width   = `${((n - 1) / total) * 100}%`;

  const input = $('answer-input');
  input.value    = '';
  input.disabled = false;
  $('submit-btn').disabled = false;
  $('feedback').textContent = '';
  $('feedback').className   = 'feedback';

  input.focus();
  startTimer();
}

// ===== QUESTION SCREEN =====
function initQuestionScreen() {
  $('submit-btn').addEventListener('click', handleAnswer);
  $('answer-input').addEventListener('keypress', e => {
    if (e.key === 'Enter') handleAnswer();
  });
}

function handleAnswer() {
  const input = $('answer-input');
  const raw   = input.value.trim();
  if (!raw) return;

  const value = parseInt(raw, 10);
  if (isNaN(value)) { input.value = ''; return; }

  const q        = state.questions[state.currentQuestionIndex];
  const timeTaken = (Date.now() - state.questionStartTime) / 1000;

  if (value === q.answer) {
    clearTimers();
    state.correctCount++;
    state.timesPerQuestion.push(timeTaken);
    state.roundResults.push({ correct: true, time: timeTaken, timedOut: false, question: q });
    showFeedback('correct', '✅ Correct! Brilliant! 🎉');
    lockInput();
    setTimeout(nextQuestion, 1200);
  } else {
    state.wrongAttempts++;
    if (state.wrongAttempts >= state.maxWrongAttempts) {
      clearTimers();
      state.incorrectCount++;
      state.timesPerQuestion.push(timeTaken);
      state.roundResults.push({ correct: false, time: timeTaken, timedOut: false, question: q });
      showFeedback('wrong', `❌ The answer is ${q.answer}. Keep going!`);
      lockInput();
      setTimeout(nextQuestion, 2000);
    } else {
      const left = state.maxWrongAttempts - state.wrongAttempts;
      showFeedback('wrong', `❌ Not quite! ${left} tr${left === 1 ? 'y' : 'ies'} left.`);
      input.value = '';
      input.focus();
    }
  }
}

function handleTimeout() {
  clearTimers();
  const q = state.questions[state.currentQuestionIndex];
  state.incorrectCount++;
  state.timesPerQuestion.push(state.answerTimeoutSeconds);
  state.roundResults.push({ correct: false, time: state.answerTimeoutSeconds, timedOut: true, question: q });
  showFeedback('timeout', `⏰ Time's up! The answer was ${q.answer}.`);
  lockInput();
  setTimeout(nextQuestion, 2200);
}

function lockInput() {
  $('answer-input').disabled = true;
  $('submit-btn').disabled   = true;
}

function showFeedback(type, message) {
  const el     = $('feedback');
  el.textContent = message;
  el.className   = `feedback ${type}`;
}

function nextQuestion() {
  state.currentQuestionIndex++;
  if (state.currentQuestionIndex >= state.questions.length) {
    endRound();
  } else {
    showQuestion();
  }
}

// ===== RESULTS =====
function getStarRating(correct, total) {
  if (correct === total) return { stars: 5, message: 'Amazing! Perfect score! 🏆' };
  if (correct >= 9)      return { stars: 4, message: 'Great job! Almost perfect! 🎉' };
  if (correct >= 6)      return { stars: 3, message: "Keep practising! You're getting there! 💪" };
  return                        { stars: 2, message: "Good try! Let's practise again! 🌟" };
}

function renderStars(count) {
  return '⭐'.repeat(count) + '☆'.repeat(5 - count);
}

function endRound() {
  clearTimers();
  const totalTime = (Date.now() - state.totalStartTime) / 1000;
  const avgTime   = totalTime / state.questions.length;
  const { stars, message } = getStarRating(state.correctCount, state.questions.length);

  saveToHistory({
    date: new Date().toISOString(),
    name: state.playerName,
    table: state.selectedTable,
    correct: state.correctCount,
    total: state.questions.length,
    totalTime,
    avgTime,
    stars,
  });

  $('result-name').textContent       = state.playerName;
  $('result-table').textContent      = `${state.selectedTable}×`;
  $('result-correct').textContent    = state.correctCount;
  $('result-total').textContent      = state.questions.length;
  $('result-incorrect').textContent  = state.incorrectCount;
  $('result-total-time').textContent = formatTime(totalTime);
  $('result-avg-time').textContent   = formatTime(avgTime);
  $('result-stars').textContent      = renderStars(stars);
  $('result-message').textContent    = message;

  showScreen('screen-results');
  drawCharts();
  refreshHistoryButton();
}

// ===== RESULTS SCREEN =====
function initResultsScreen() {
  $('play-again-btn').addEventListener('click', () => startRound(state.selectedTable));
  $('change-table-btn').addEventListener('click', () => showScreen('screen-select'));
  $('results-history-btn').addEventListener('click', () => {
    historyReturnScreen = 'screen-results';
    showHistoryScreen();
  });
}

// ===== CHARTS =====
function destroyCharts() {
  Object.values(chartInstances).forEach(c => { try { c.destroy(); } catch (_) {} });
  chartInstances = {};
}

function drawCharts() {
  if (typeof Chart === 'undefined') return;
  destroyCharts();

  // Score: correct vs wrong
  chartInstances.score = new Chart($('chart-score').getContext('2d'), {
    type: 'bar',
    data: {
      labels: ['Correct ✅', 'Wrong / Timeout ❌'],
      datasets: [{
        data: [state.correctCount, state.incorrectCount],
        backgroundColor: ['#4ade80', '#f87171'],
        borderRadius: 10,
        borderSkipped: false,
      }],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, max: 12, ticks: { stepSize: 1, font: { size: 13 } } },
        x: { ticks: { font: { size: 12 } } },
      },
    },
  });

  // Time per question, coloured by result
  const labels = state.questions.map((_, i) => `Q${i + 1}`);
  const colors = state.roundResults.map(r => r.correct ? '#60a5fa' : '#fbbf24');

  chartInstances.time = new Chart($('chart-time').getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Seconds',
        data: state.timesPerQuestion,
        backgroundColor: colors,
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: items => {
              const i = items[0].dataIndex;
              const q = state.questions[i];
              return `Q${i + 1}: ${q.a} × ${q.b} = ${q.answer}`;
            },
            label: item => {
              const r      = state.roundResults[item.dataIndex];
              const status = r.correct ? '✅ Correct' : (r.timedOut ? '⏰ Timed out' : '❌ Wrong');
              return ` ${item.raw.toFixed(1)}s — ${status}`;
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Seconds', font: { size: 12 } },
          ticks: { font: { size: 11 } },
        },
        x: { ticks: { font: { size: 11 } } },
      },
    },
  });
}

// ===== HISTORY =====
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem('timesTableHeroHistory')) || [];
  } catch {
    return [];
  }
}

function saveToHistory(result) {
  const cutoff  = Date.now() - CONFIG.historyRetentionDays * 24 * 60 * 60 * 1000;
  const history = getHistory().filter(r => new Date(r.date).getTime() > cutoff);
  history.push(result);
  localStorage.setItem('timesTableHeroHistory', JSON.stringify(history));
}

function showHistoryScreen() {
  const history = getHistory();
  const tbody   = $('history-tbody');
  tbody.innerHTML = '';

  if (history.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = `<td colspan="7" class="no-history">No history yet. Start practising! 🎯</td>`;
    tbody.appendChild(row);
  } else {
    // Newest first
    [...history].reverse().forEach(r => {
      const d       = new Date(r.date);
      const dateStr = d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
      const timeStr = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      const row     = document.createElement('tr');
      row.innerHTML = `
        <td>${escapeHtml(dateStr)}<br><small style="color:#9CA3AF">${escapeHtml(timeStr)}</small></td>
        <td>${escapeHtml(r.name)}</td>
        <td class="table-cell">${r.table}×</td>
        <td class="${r.correct === r.total ? 'perfect' : ''}">${r.correct}/${r.total}</td>
        <td>${formatTime(r.totalTime)}</td>
        <td>${formatTime(r.avgTime)}</td>
        <td>${renderStars(r.stars || 2)}</td>
      `;
      tbody.appendChild(row);
    });
  }

  showScreen('screen-history');
}

function initHistoryScreen() {
  $('history-back-btn').addEventListener('click', () => showScreen(historyReturnScreen));
}
