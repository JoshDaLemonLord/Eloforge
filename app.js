const game = typeof Chess !== 'undefined' ? new Chess() : null;
let currentMode = 'play';
let gameSessionId = 0;
let isBotThinking = false;

let userRating = parseInt(localStorage.getItem('eloforge_rating'), 10) || 1000;
let eloHistory = JSON.parse(localStorage.getItem('eloforge_elo_history') || '[]');
if (!Array.isArray(eloHistory) || eloHistory.length === 0) {
  eloHistory = [userRating];
}

let solvedDrills = JSON.parse(localStorage.getItem('eloforge_solved') || '[]');
let reviewQueue = JSON.parse(localStorage.getItem('eloforge_review') || '[]');
let customBlunderDrills = JSON.parse(localStorage.getItem('eloforge_blunder_drills') || '[]');
let streakState = JSON.parse(localStorage.getItem('eloforge_streak') || '{"count":0,"lastDate":""}');
let isCustomFenGame = false;
let pendingPromotion = null;

let activeSession = null;
let authIsRegisterMode = false;
let activeLeaderboardDivision = 'all';
let lastLeaderboardRefreshAt = 0;

let selectedSquare = null;
let lastMove = null;
let boardFlipped = false;
let playerColor = 'w';
let soundEnabled = true;

let moveRecords = [];
let viewMoveIndex = -1;

let dragFromSq = null;
let dragMoved = false;
const floatingPieceEl = document.getElementById('floating-piece');

let rightClickStartSq = null;
let squareHighlights = {};
let userArrows = [];

let timeControlSeconds = 0;
let incrementSeconds = 0;
let whiteTime = 0;
let blackTime = 0;
let clockInterval = null;

let activeCategory = 'openings';
let activeDrillIndex = 0;
let currentLineStep = 0;

let visionActive = false;
let visionTimeLeft = 60;
let visionInterval = null;
let visionScore = 0;
let visionStreak = 0;
let visionCurrentTask = null;

function $(id) {
  return document.getElementById(id);
}

function on(id, eventName, handler) {
  const el = $(id);
  if (el) el.addEventListener(eventName, handler);
}

const PIECE_SVGS = {
  P: '<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fbf6ec" stroke="#1e1712" stroke-width="1.7" stroke-linecap="round"/></svg>',
  R: '<svg viewBox="0 0 45 45"><g fill="#fbf6ec" stroke="#1e1712" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g></svg>',
  N: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#1e1712" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22,10 C32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="#fbf6ec"/><path d="M24,18 C24.38,20.91 18.45,25.37 16,27 C13,29 13.18,31.34 11,31 C9.958,30.06 12.41,27.96 11,28 C10,28 11.19,29.23 10,30 C9,30 5.997,31 6,26 C6,24 12,14 12,14 C12,14 13.89,12.1 14,10.5 C13.27,9.506 13.5,8.5 13.5,7.5 C14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="#fbf6ec"/><circle cx="15" cy="14.5" r="1.1" fill="#1e1712"/></g></svg>',
  B: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#1e1712" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><g fill="#fbf6ec" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g></svg>',
  Q: '<svg viewBox="0 0 45 45"><g fill="#fbf6ec" stroke="#1e1712" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>',
  K: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#1e1712" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fbf6ec" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fbf6ec"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>',
  p: '<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#231c18" stroke="#0e0b09" stroke-width="1.7" stroke-linecap="round"/></svg>',
  r: '<svg viewBox="0 0 45 45"><g fill="#231c18" stroke="#0e0b09" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/><path d="M14 29.5v-13h17v13H14z" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" stroke-linecap="butt"/><path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="#e5d7c3" stroke-width="1.1" stroke-linejoin="miter"/></g></svg>',
  n: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#0e0b09" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22,10 C32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="#231c18"/><path d="M24,18 C24.38,20.91 18.45,25.37 16,27 C13,29 13.18,31.34 11,31 C9.958,30.06 12.41,27.96 11,28 C10,28 11.19,29.23 10,30 C9,30 5.997,31 6,26 C6,24 12,14 12,14 C12,14 13.89,12.1 14,10.5 C13.27,9.506 13.5,8.5 13.5,7.5 C14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="#231c18"/><circle cx="15" cy="14.5" r="1.1" fill="#e5d7c3" stroke="none"/><path d="M24.55,10.4 L 24.1,11.85 L 24.6,12 C 27.75,13 30.25,14.49 32.5,18.75 C 34.75,23.01 35.75,29.06 35.25,39 L 35.2,39.5 L 37.45,39.5 L 37.5,39 C 38,28.94 36.62,22.15 34.25,17.66 C 31.88,13.17 28.46,11.02 25.06,10.5 L 24.55,10.4 z" fill="#e5d7c3" stroke="none"/></g></svg>',
  b: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#0e0b09" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><g fill="#231c18" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#e5d7c3" stroke-width="1.3" stroke-linejoin="miter"/></g></svg>',
  q: '<svg viewBox="0 0 45 45"><g fill="#231c18" stroke="#0e0b09" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="#e5d7c3" stroke-width="1.2"/></g></svg>',
  k: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#0e0b09" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#231c18" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#231c18"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#e5d7c3" stroke-width="1.2"/></g></svg>'
};

const AudioFX = (() => {
  let audioCtx = null;

  function getContext() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function woodThud(baseFreq, duration = 0.07, gainPeak = 0.28) {
    const ctx = getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * 0.35), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    move: () => woodThud(165, 0.075, 0.28),
    capture: () => {
      woodThud(125, 0.09, 0.34);
      setTimeout(() => woodThud(240, 0.05, 0.18), 18);
    },
    check: () => {
      woodThud(210, 0.08, 0.3);
      setTimeout(() => woodThud(310, 0.11, 0.25), 55);
    },
    success: () => {
      woodThud(260, 0.09, 0.24);
      setTimeout(() => woodThud(390, 0.14, 0.26), 90);
    },
    error: () => woodThud(105, 0.16, 0.25)
  };
})();

const boardEl = $('chessboard');
const arrowSvgEl = $('board-arrows');
const ratingEl = $('user-rating');
const opponentNameEl = $('opponent-name');
const playerLabelEl = $('player-label');
const statusEl = $('game-status');
const moveListEl = $('move-list');
const evalFillEl = $('eval-bar-fill');
const evalScoreEl = $('eval-score');

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function recordDailyActivity() {
  const today = getTodayIsoDate();
  if (streakState.lastDate === today) {
    updateStreakUI();
    return;
  }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (streakState.lastDate === yesterday) {
    streakState.count = (streakState.count || 0) + 1;
  } else {
    streakState.count = 1;
  }
  streakState.lastDate = today;
  localStorage.setItem('eloforge_streak', JSON.stringify(streakState));
  updateStreakUI();
}

function updateStreakUI() {
  const badge = $('streak-badge');
  if (badge) badge.textContent = `🔥 ${streakState.count || 0}d`;
}

function recordEloPoint(ratingVal) {
  const clean = Math.max(100, Math.min(4000, Math.round(Number(ratingVal) || 1000)));
  if (eloHistory[eloHistory.length - 1] !== clean) {
    eloHistory.push(clean);
    eloHistory = eloHistory.slice(-25);
    localStorage.setItem('eloforge_elo_history', JSON.stringify(eloHistory));
  }
}

function renderEloSparkline() {
  const svg = $('elo-sparkline');
  if (!svg) return;
  const points = eloHistory.length >= 2 ? eloHistory : [userRating, userRating];
  const minVal = Math.min(...points) - 15;
  const maxVal = Math.max(...points) + 15;
  const span = Math.max(1, maxVal - minVal);
  const width = 280;
  const height = 56;
  const pad = 6;

  const coords = points.map((val, i) => {
    const x = pad + (i / (points.length - 1)) * (width - pad * 2);
    const y = height - pad - ((val - minVal) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPoint = coords[coords.length - 1].split(',');
  svg.innerHTML = `
    <polyline fill="none" stroke="#d4a346" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
    <circle cx="${lastPoint[0]}" cy="${lastPoint[1]}" r="3.5" fill="#e2b458" />
  `;
}

async function init() {
  if (!game) {
    if (statusEl) statusEl.textContent = "Error: chess.js not loaded.";
    return;
  }

  setupEventListeners();
  applyBoardTheme(localStorage.getItem('eloforge_board_theme') || 'dark');

  const savedRating = parseInt(localStorage.getItem('eloforge_rating'), 10);
  if (Number.isFinite(savedRating) && savedRating >= 100 && savedRating <= 4000) {
    userRating = savedRating;
  }

  if (window.AuthService) {
    activeSession = AuthService.getActiveSession();
    if (activeSession) {
      try {
        activeSession.username = AuthService.sanitizeUsername(activeSession.username, activeSession.email || "");
      } catch {
        // Keep existing username if already sanitized
      }
      updateAccountUI();
    }
  }

  renderBoard();

  try {
    if (window.AuthService && activeSession) {
      const cloudProfile = await AuthService.fetchCloudProfile(activeSession);
      if (cloudProfile && cloudProfile.elo !== undefined && cloudProfile.elo !== null) {
        applyCloudProfile(cloudProfile);
      }
    }
  } catch (err) {
    console.warn("Cloud profile load skipped:", err);
  }

  recordEloPoint(userRating);
  updateAccountUI();
  updateStreakUI();
  if (ratingEl) ratingEl.textContent = userRating;
  updateOpponentLabel();
  updateMasteryUI();
  updateReviewBadge();
  renderBoard();
}

function applyCloudProfile(profile) {
  if (!profile || typeof profile !== 'object') return;

  const rawElo = Number(profile.elo);
  if (Number.isFinite(rawElo) && rawElo >= 100 && rawElo <= 4000) {
    const cloudElo = Math.round(rawElo);
    const localStored = parseInt(localStorage.getItem('eloforge_rating'), 10);
    const bestLocal = Number.isFinite(localStored) ? Math.max(userRating, localStored) : userRating;

    userRating = (cloudElo === 1000 && bestLocal > 1000) ? bestLocal : cloudElo;
    recordEloPoint(userRating);
    localStorage.setItem('eloforge_rating', String(userRating));
  }

  const solved = profile.solved_drills ?? profile.solvedDrills;
  const review = profile.review_queue ?? profile.reviewQueue;
  if (Array.isArray(solved) && solved.length > 0) {
    solvedDrills = Array.from(new Set([...solvedDrills, ...solved]));
  }
  if (Array.isArray(review) && review.length > 0) {
    reviewQueue = Array.from(new Set([...reviewQueue, ...review]));
  }

  localStorage.setItem('eloforge_solved', JSON.stringify(solvedDrills));
  localStorage.setItem('eloforge_review', JSON.stringify(reviewQueue));
}

async function persistUserProgress() {
  const num = Number(userRating);
  userRating = Number.isFinite(num) ? Math.max(100, Math.min(4000, Math.round(num))) : 1000;
  recordEloPoint(userRating);

  try {
    localStorage.setItem('eloforge_rating', String(userRating));
    localStorage.setItem('eloforge_solved', JSON.stringify(solvedDrills));
    localStorage.setItem('eloforge_review', JSON.stringify(reviewQueue));
  } catch (err) {
    console.warn("localStorage write failed:", err);
  }

  if (activeSession && window.AuthService) {
    await AuthService.syncProgress(activeSession, {
      elo: userRating,
      solvedDrills,
      reviewQueue
    });
  }
}

function applyBoardTheme(themeName) {
  const valid = themeName === 'light' ? 'light' : 'dark';
  document.body.classList.remove('theme-dark', 'theme-light');
  document.body.classList.add(`theme-${valid}`);
  const btnEl = $('btn-theme');
  if (btnEl) {
    btnEl.textContent = valid === 'light' ? '🌙' : '☀️';
    btnEl.title = valid === 'light' ? 'Switch to Dark Theme' : 'Switch to Daylight Theme';
  }
  localStorage.setItem('eloforge_board_theme', valid);
}

function setupEventListeners() {
  on('tab-play', 'click', () => switchMode('play'));
  on('tab-practice', 'click', () => switchMode('practice'));
  on('tab-leaderboard', 'click', () => switchMode('leaderboard'));

  on('btn-theme', 'click', () => {
    const next = document.body.classList.contains('theme-light') ? 'dark' : 'light';
    applyBoardTheme(next);
  });

  on('btn-refresh-leaderboard', 'click', () => {
    const now = Date.now();
    if (now - lastLeaderboardRefreshAt < 1500) return;
    lastLeaderboardRefreshAt = now;
    renderLeaderboard();
  });

  document.querySelectorAll('.lb-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.lb-filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeLeaderboardDivision = btn.dataset.lb || 'all';
      renderLeaderboard();
    });
  });

  on('btn-sound', 'click', (e) => {
    soundEnabled = !soundEnabled;
    e.currentTarget.textContent = soundEnabled ? '🔊' : '🔇';
  });

  on('btn-account', 'click', openAuthModal);
  on('btn-close-modal', 'click', closeAuthModal);
  on('auth-mode-login', 'click', () => setAuthMode(false));
  on('auth-mode-register', 'click', () => setAuthMode(true));
  on('auth-form', 'submit', handleAuthSubmit);
  on('btn-sync-now', 'click', async () => {
    await persistUserProgress();
    const syncEl = $('profile-sync-mode');
    if (syncEl) syncEl.textContent = `Last synced: ${new Date().toLocaleTimeString()}`;
  });
  on('btn-sign-out', 'click', () => {
    if (window.AuthService) AuthService.signOut();
    activeSession = null;
    updateAccountUI();
    closeAuthModal();
  });

  document.querySelectorAll('.promo-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      const piece = btn.dataset.promo || 'q';
      closePromotionModal(piece);
    });
  });
  on('btn-close-promo', 'click', () => closePromotionModal(null));

  on('btn-copy-pgn', 'click', copyGamePgn);
  on('btn-resign', 'click', resignGame);
  on('btn-reset', 'click', startNewGame);
  on('btn-undo', 'click', undoMove);
  on('btn-flip', 'click', () => {
    boardFlipped = !boardFlipped;
    renderAllArrows();
    renderBoard();
  });
  on('btn-hint', 'click', giveHint);
  on('btn-load-fen', 'click', loadCustomFen);

  on('btn-nav-prev', 'click', () => stepHistory(-1));
  on('btn-nav-next', 'click', () => stepHistory(1));
  on('btn-nav-live', 'click', returnToLivePosition);
  on('btn-practice-blunders', 'click', () => switchMode('practice', 'review'));
  on('btn-clear-review', 'click', clearCustomBlunders);

  on('btn-retry-lesson', 'click', () => loadDrill(activeCategory, activeDrillIndex));
  on('btn-solution', 'click', showSolution);
  on('btn-next-lesson', 'click', loadNextDrill);
  on('btn-start-vision', 'click', startVisionDrill);
  on('bot-skill-override', 'change', updateOpponentLabel);

  document.querySelectorAll('.cat-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      handlePracticeCategorySelect(e.currentTarget.dataset.cat);
    });
  });

  window.addEventListener('pointermove', handleGlobalPointerMove);
  window.addEventListener('pointerup', handleGlobalPointerUp);
  if (boardEl) boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAuthModal();
      closePromotionModal(null);
      return;
    }
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.key.toLowerCase() === 'h') giveHint();
    if (e.key.toLowerCase() === 'f') { boardFlipped = !boardFlipped; renderAllArrows(); renderBoard(); }
    if (e.key.toLowerCase() === 'z') undoMove();
    if (e.key === 'ArrowLeft') stepHistory(-1);
    if (e.key === 'ArrowRight') stepHistory(1);
  });
}

async function resignGame() {
  if (!game || currentMode !== 'play' || game.game_over() || moveRecords.length === 0) return;
  gameSessionId++;
  isBotThinking = false;
  stopClock();
  const delta = await adjustRating(0);
  const sign = delta >= 0 ? `+${delta}` : `${delta}`;
  if (statusEl) statusEl.textContent = `You Resigned (${sign} Elo)`;
  showPostGameSummary(`Resigned (${sign} Elo)`);
}

async function clearCustomBlunders() {
  customBlunderDrills = [];
  reviewQueue = reviewQueue.filter((id) => !id.startsWith('blunder_'));
  localStorage.setItem('eloforge_blunder_drills', '[]');
  await persistUserProgress();
  updateReviewBadge();
  renderDrillList();
}

function copyGamePgn() {
  if (!game) return;
  const pgn = game.pgn({ max_width: 80, newline_char: '\n' }) || '[Event "EloForge Match"]\n*';
  navigator.clipboard?.writeText(pgn).then(() => {
    const btn = $('btn-copy-pgn');
    if (!btn) return;
    const prev = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => { btn.textContent = prev; }, 1400);
  }).catch(() => {});
}

function openAuthModal() {
  updateAccountUI();
  const msgEl = $('auth-status-msg');
  if (msgEl) msgEl.textContent = '';
  const modal = $('auth-modal');
  if (modal) modal.classList.remove('hidden');
}

function closeAuthModal() {
  const modal = $('auth-modal');
  if (modal) modal.classList.add('hidden');
}

function setAuthMode(isRegister) {
  authIsRegisterMode = isRegister;
  const loginBtn = $('auth-mode-login');
  const regBtn = $('auth-mode-register');
  const userGroup = $('auth-username-group');
  const submitBtn = $('btn-auth-submit');
  if (loginBtn) loginBtn.className = `btn ${!isRegister ? 'primary' : 'secondary'} small-btn`;
  if (regBtn) regBtn.className = `btn ${isRegister ? 'primary' : 'secondary'} small-btn`;
  if (userGroup) userGroup.classList.toggle('hidden', !isRegister);
  if (submitBtn) submitBtn.textContent = isRegister ? 'Create Account' : 'Sign In';
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = ($('auth-email') && $('auth-email').value) || '';
  const password = ($('auth-password') && $('auth-password').value) || '';
  const username = ($('auth-username') && $('auth-username').value) || '';
  const msgEl = $('auth-status-msg');

  try {
    if (authIsRegisterMode && window.AuthService) {
      AuthService.sanitizeUsername(username, email);
    }

    if (msgEl) msgEl.textContent = "Connecting...";
    const res = authIsRegisterMode
      ? await AuthService.signUp(email, password, username, userRating)
      : await AuthService.signIn(email, password);

    if (res.needsEmailConfirm) {
      if (msgEl) msgEl.textContent = "Account created! Check your email to confirm, then sign in.";
      return;
    }

    activeSession = res.session;
    if (res.profile) {
      applyCloudProfile(res.profile);
    }
    const freshCloud = await AuthService.fetchCloudProfile(activeSession).catch(() => null);
    if (freshCloud) {
      applyCloudProfile(freshCloud);
    }

    await persistUserProgress();

    if (ratingEl) ratingEl.textContent = userRating;
    updateAccountUI();
    updateOpponentLabel();
    updateMasteryUI();
    updateReviewBadge();
    if (currentMode === 'leaderboard') await renderLeaderboard();
    if (msgEl) msgEl.textContent = `Synced! Elo: ${userRating}`;
  } catch (err) {
    if (msgEl) msgEl.textContent = err.message;
  }
}

function updateAccountUI() {
  const labelEl = $('account-label');
  const loggedOutBox = $('auth-logged-out');
  const loggedInBox = $('auth-logged-in');
  const trendEl = $('profile-elo-trend');

  if (trendEl) {
    trendEl.textContent = `Recent Elo Path: ${eloHistory.slice(-6).join(' → ')}`;
  }
  renderEloSparkline();

  if (activeSession) {
    if (labelEl) labelEl.textContent = activeSession.username || activeSession.email || "Account";
    if (loggedOutBox) loggedOutBox.classList.add('hidden');
    if (loggedInBox) loggedInBox.classList.remove('hidden');
    if ($('profile-username')) $('profile-username').textContent = activeSession.username || "";
    if ($('profile-email')) $('profile-email').textContent = activeSession.email || "";
    if ($('profile-sync-mode')) {
      $('profile-sync-mode').textContent = (window.AuthService && AuthService.hasSupabaseConfig())
        ? "Cloud Backend: Supabase Active"
        : "Storage Mode: Local Account Store";
    }
  } else {
    if (labelEl) labelEl.textContent = "Sign In";
    if (loggedOutBox) loggedOutBox.classList.remove('hidden');
    if (loggedInBox) loggedInBox.classList.add('hidden');
  }
}

function switchMode(mode, targetPracticeCat = null) {
  currentMode = mode;
  gameSessionId++;
  isBotThinking = false;
  clearAnnotations();
  stopClock();
  stopVisionDrill();

  document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.remove('active'));
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.remove('active'));

  if (mode === 'play') {
    if ($('tab-play')) $('tab-play').classList.add('active');
    if ($('panel-play')) $('panel-play').classList.add('active');
    startNewGame();
  } else if (mode === 'practice') {
    if ($('tab-practice')) $('tab-practice').classList.add('active');
    if ($('panel-practice')) $('panel-practice').classList.add('active');
    if ($('top-clock')) $('top-clock').classList.add('hidden');
    if ($('bottom-clock')) $('bottom-clock').classList.add('hidden');
    toggleHistoryNavButtons(false);
    if (opponentNameEl) opponentNameEl.textContent = "1800 Elo Coach";

    if (targetPracticeCat) {
      activeCategory = targetPracticeCat;
      document.querySelectorAll('.cat-btn').forEach((b) => b.classList.toggle('active', b.dataset.cat === targetPracticeCat));
    }
    handlePracticeCategorySelect(activeCategory);
  } else if (mode === 'leaderboard') {
    if ($('tab-leaderboard')) $('tab-leaderboard').classList.add('active');
    if ($('panel-leaderboard')) $('panel-leaderboard').classList.add('active');
    if ($('top-clock')) $('top-clock').classList.add('hidden');
    if ($('bottom-clock')) $('bottom-clock').classList.add('hidden');
    toggleHistoryNavButtons(false);
    renderLeaderboard();
  }
}

function getTierForElo(elo) {
  if (typeof elo !== 'number') return '';
  if (elo >= 1800) return 'Master';
  if (elo >= 1400) return 'Club';
  return 'Rising';
}

function filterEntriesByDivision(allEntries, division) {
  if (division === 'top100') return allEntries.slice(0, 100);
  if (division === 'master') return allEntries.filter((e) => typeof e.elo === 'number' && e.elo >= 1800);
  if (division === 'club') return allEntries.filter((e) => typeof e.elo === 'number' && e.elo >= 1400 && e.elo < 1800);
  if (division === 'rising') return allEntries.filter((e) => typeof e.elo === 'number' && e.elo < 1400);
  return allEntries;
}

function updatePodium(entries) {
  [1, 2, 3].forEach((rankNum) => {
    const item = entries[rankNum - 1] || {};
    const nameText = item.username ? String(item.username) : "";
    const eloText = (item.elo === 0 || typeof item.elo === "number") ? `${item.elo} Elo` : "";

    const nameEl = $(`podium-${rankNum}-name`);
    const eloEl = $(`podium-${rankNum}-elo`);
    if (nameEl) nameEl.textContent = nameText;
    if (eloEl) eloEl.textContent = eloText;
  });
}

async function renderLeaderboard() {
  const tbody = $('leaderboard-body');
  const subtitleEl = $('leaderboard-subtitle');
  if (!tbody) return;

  let allEntries = [];
  try {
    if (window.AuthService) {
      allEntries = await AuthService.fetchLeaderboardEntries(activeSession);
    }
  } catch (err) {
    console.error("Leaderboard load error:", err);
    allEntries = [];
  }

  const filtered = filterEntriesByDivision(allEntries, activeLeaderboardDivision);
  updatePodium(filtered);

  if (subtitleEl) {
    if (activeLeaderboardDivision === 'all') {
      subtitleEl.textContent = `Showing all ${allEntries.length} players ranked by Elo.`;
    } else if (activeLeaderboardDivision === 'top100') {
      subtitleEl.textContent = "Top 100 ladder.";
    } else if (activeLeaderboardDivision === 'master') {
      subtitleEl.textContent = "Master division (1800+ Elo).";
    } else if (activeLeaderboardDivision === 'club') {
      subtitleEl.textContent = "Club division (1400–1799 Elo).";
    } else {
      subtitleEl.textContent = "Rising division (<1400 Elo).";
    }
  }

  const rowCount = activeLeaderboardDivision === 'top100'
    ? Math.min(100, filtered.length)
    : filtered.length;

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < rowCount; i++) {
    const rank = i + 1;
    const item = filtered[i] || {};
    const usernameText = item.username ? String(item.username) : "";
    const eloText = (item.elo === 0 || typeof item.elo === "number") ? String(item.elo) : "";
    const tierText = (usernameText || eloText) ? getTierForElo(item.elo) : "";

    const tr = document.createElement('tr');
    if (activeSession && item.id && (item.id === activeSession.userId || item.id === activeSession.email)) {
      tr.classList.add('current-user-row');
    }

    const tdRank = document.createElement('td');
    tdRank.className = `rank-cell ${rank <= 3 ? `rank-${rank}` : ''}`;
    tdRank.textContent = `#${rank}`;

    const tdUser = document.createElement('td');
    tdUser.className = 'player-cell';
    tdUser.textContent = usernameText;

    const tdTier = document.createElement('td');
    tdTier.className = 'tier-cell';
    tdTier.textContent = tierText;

    const tdElo = document.createElement('td');
    tdElo.className = 'elo-cell';
    tdElo.textContent = eloText;

    tr.appendChild(tdRank);
    tr.appendChild(tdUser);
    tr.appendChild(tdTier);
    tr.appendChild(tdElo);
    fragment.appendChild(tr);
  }

  tbody.innerHTML = '';
  tbody.appendChild(fragment);
}

function handlePracticeCategorySelect(cat) {
  activeCategory = cat;
  activeDrillIndex = 0;
  stopVisionDrill();
  clearAnnotations();

  const isVision = cat === 'vision';
  if ($('drill-workspace')) $('drill-workspace').classList.toggle('hidden', isVision);
  if ($('vision-workspace')) $('vision-workspace').classList.toggle('hidden', !isVision);

  const reviewBar = $('review-actions-bar');
  if (reviewBar) {
    reviewBar.classList.toggle('hidden', cat !== 'review' || customBlunderDrills.length === 0);
  }

  if (isVision) {
    game.reset();
    boardFlipped = false;
    if (playerLabelEl) playerLabelEl.textContent = "Board Vision Mode";
    renderBoard();
  } else {
    renderDrillList();
    loadDrill(cat, 0);
  }
}

function startNewGame() {
  if (!game) return;
  gameSessionId++;
  const sessionToken = gameSessionId;
  isBotThinking = false;
  stopClock();
  clearAnnotations();
  game.reset();
  isCustomFenGame = false;
  pendingPromotion = null;
  selectedSquare = null;
  lastMove = null;
  moveRecords = [];
  viewMoveIndex = -1;
  if (moveListEl) moveListEl.innerHTML = '';
  toggleHistoryNavButtons(false);
  if ($('post-game-card')) $('post-game-card').classList.add('hidden');

  const colorSelect = $('play-color');
  const colorChoice = colorSelect ? colorSelect.value : 'w';
  playerColor = colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;
  boardFlipped = playerColor === 'b';

  if (playerLabelEl) playerLabelEl.textContent = playerColor === 'w' ? "You (White)" : "You (Black)";
  updateOpponentLabel();

  const banner = $('play-coach-banner');
  if (banner) {
    banner.className = 'move-analysis-banner neutral';
    banner.textContent = "Game started! Drag smoothly or click to move; right-click to annotate.";
  }

  const tcSelect = $('time-control');
  const tcVal = tcSelect ? tcSelect.value : 'none';
  const topClockEl = $('top-clock');
  const botClockEl = $('bottom-clock');

  if (tcVal === 'none') {
    timeControlSeconds = 0;
    if (topClockEl) topClockEl.classList.add('hidden');
    if (botClockEl) botClockEl.classList.add('hidden');
  } else {
    const [base, inc] = tcVal.split('|').map(Number);
    timeControlSeconds = base;
    incrementSeconds = inc;
    whiteTime = base;
    blackTime = base;
    if (topClockEl) topClockEl.classList.remove('hidden');
    if (botClockEl) botClockEl.classList.remove('hidden');
    updateClockDisplay();
    startClock();
  }

  renderBoard();

  if (playerColor === 'b') {
    isBotThinking = true;
    if (statusEl) statusEl.textContent = "Bot is thinking...";
    setTimeout(() => {
      if (sessionToken === gameSessionId && currentMode === 'play') {
        makeBotMove(sessionToken);
      }
    }, 320);
  }
}

function loadCustomFen() {
  if (!game) return;
  gameSessionId++;
  isBotThinking = false;
  const fenInput = $('fen-input');
  const fenStr = fenInput ? fenInput.value.trim().slice(0, 120) : '';
  if (!fenStr) return;
  if (!game.load(fenStr)) {
    const banner = $('play-coach-banner');
    if (banner) {
      banner.className = 'move-analysis-banner blunder';
      banner.textContent = "Invalid FEN string. Please check the notation and try again.";
    }
    return;
  }
  stopClock();
  clearAnnotations();
  isCustomFenGame = true;
  pendingPromotion = null;
  selectedSquare = null;
  lastMove = null;
  moveRecords = [];
  viewMoveIndex = -1;
  if (moveListEl) moveListEl.innerHTML = '';
  toggleHistoryNavButtons(false);
  if ($('post-game-card')) $('post-game-card').classList.add('hidden');
  playerColor = game.turn();
  boardFlipped = playerColor === 'b';
  if (playerLabelEl) playerLabelEl.textContent = playerColor === 'w' ? "You (White)" : "You (Black)";
  updateOpponentLabel();
  renderBoard();
}

function startClock() {
  if (timeControlSeconds <= 0) return;
  clockInterval = setInterval(() => {
    if (!game || game.game_over() || viewMoveIndex !== -1) return;
    if (game.turn() === 'w') {
      whiteTime--;
      if (whiteTime <= 0) { whiteTime = 0; handleFlagFall('w'); }
    } else {
      blackTime--;
      if (blackTime <= 0) { blackTime = 0; handleFlagFall('b'); }
    }
    updateClockDisplay();
  }, 1000);
}

function stopClock() {
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

async function handleFlagFall(loserColor) {
  stopClock();
  isBotThinking = false;
  const userWon = loserColor !== playerColor;
  if (statusEl) statusEl.textContent = userWon ? "Bot Flagged! You Win" : "Time Out! Bot Wins";
  await adjustRating(userWon ? 1 : 0);
  showPostGameSummary(userWon ? "Won on time" : "Lost on time");
}

function updateClockDisplay() {
  const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const topTime = playerColor === 'w' ? blackTime : whiteTime;
  const botTime = playerColor === 'w' ? whiteTime : blackTime;

  const topEl = $('top-clock');
  const botEl = $('bottom-clock');
  if (topEl) topEl.textContent = fmt(topTime);
  if (botEl) botEl.textContent = fmt(botTime);

  const isUserTurn = game && game.turn() === playerColor;
  if (botEl) {
    botEl.classList.toggle('active-clock', isUserTurn);
    botEl.classList.toggle('low-time', botTime <= 20);
  }
  if (topEl) {
    topEl.classList.toggle('active-clock', !isUserTurn);
    topEl.classList.toggle('low-time', topTime <= 20);
  }
}

function getEffectiveBotConfig() {
  const overrideEl = $('bot-skill-override');
  const raw = overrideEl ? overrideEl.value : 'auto';
  if (raw === 'auto') {
    const profile = window.ChessEngine ? ChessEngine.getEloProfile(userRating) : { key: 'solid', name: 'EloForge Bot', elo: userRating };
    return { styleOrElo: userRating, elo: userRating, label: `${profile.name} (${userRating} Elo)` };
  }
  if (window.ChessEngine && ChessEngine.BOT_STYLES && ChessEngine.BOT_STYLES[raw]) {
    const style = ChessEngine.BOT_STYLES[raw];
    return { styleOrElo: style.key, elo: style.elo, label: `${style.name} (${style.elo} Elo)` };
  }
  const numericElo = parseInt(raw, 10) || 1000;
  return { styleOrElo: numericElo, elo: numericElo, label: `EloForge Bot (${numericElo} Elo)` };
}

function getEffectiveBotElo() {
  return getEffectiveBotConfig().elo;
}

function updateOpponentLabel() {
  if (currentMode !== 'play' || !opponentNameEl) return;
  const bot = getEffectiveBotConfig();
  const side = playerColor === 'w' ? 'Black' : 'White';
  opponentNameEl.textContent = `${bot.label} • ${side}`;
}

function getDisplayBoard() {
  if (viewMoveIndex === -1) return game;
  const temp = new Chess();
  temp.load(moveRecords[viewMoveIndex].fenAfter);
  return temp;
}

function renderBoard() {
  if (!boardEl || !game) return;
  boardEl.innerHTML = '';
  const activeGame = getDisplayBoard();
  const board = activeGame.board();
  const validMoves = (viewMoveIndex === -1 && selectedSquare && !isBotThinking)
    ? activeGame.moves({ square: selectedSquare, verbose: true }).map((m) => m.to)
    : [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const row = boardFlipped ? 7 - r : r;
      const col = boardFlipped ? 7 - c : c;
      const squareName = String.fromCharCode(97 + col) + (8 - row);
      const squareEl = document.createElement('div');
      const isLight = (row + col) % 2 === 0;

      squareEl.className = `square ${isLight ? 'light' : 'dark'}`;
      squareEl.dataset.square = squareName;

      if (selectedSquare === squareName) squareEl.classList.add('selected');
      if (lastMove && (lastMove.from === squareName || lastMove.to === squareName)) {
        squareEl.classList.add('last-move');
      }
      if (squareHighlights[squareName] === 'red') squareEl.classList.add('anno-red');
      if (squareHighlights[squareName] === 'green') squareEl.classList.add('anno-green');
      if (validMoves.includes(squareName)) squareEl.classList.add('valid-target');

      if (c === 0) {
        const rankSpan = document.createElement('span');
        rankSpan.className = 'coord-rank';
        rankSpan.textContent = 8 - row;
        squareEl.appendChild(rankSpan);
      }
      if (r === 7) {
        const fileSpan = document.createElement('span');
        fileSpan.className = 'coord-file';
        fileSpan.textContent = String.fromCharCode(97 + col);
        squareEl.appendChild(fileSpan);
      }

      const piece = board[row][col];
      if (piece) {
        squareEl.classList.add('has-piece');
        const isWhitePiece = piece.color === 'w';
        const symbolKey = isWhitePiece ? piece.type.toUpperCase() : piece.type.toLowerCase();
        const pieceSpan = document.createElement('span');
        pieceSpan.className = `piece-glyph ${isWhitePiece ? 'piece-white' : 'piece-black'}`;
        pieceSpan.innerHTML = PIECE_SVGS[symbolKey];

        pieceSpan.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || visionActive || viewMoveIndex !== -1 || pendingPromotion || isBotThinking) return;
          const activePlayerColor = currentMode === 'practice' ? getActiveDrill().color : playerColor;
          if (game.turn() !== activePlayerColor || piece.color !== activePlayerColor) return;

          e.preventDefault();
          dragFromSq = squareName;
          dragMoved = false;
          selectedSquare = squareName;
          if (floatingPieceEl) {
            floatingPieceEl.className = `floating-piece ${isWhitePiece ? 'piece-white' : 'piece-black'}`;
            floatingPieceEl.innerHTML = PIECE_SVGS[symbolKey];
            floatingPieceEl.classList.remove('hidden');
            floatingPieceEl.style.left = `${e.clientX}px`;
            floatingPieceEl.style.top = `${e.clientY}px`;
          }
          pieceSpan.classList.add('dragging-source');
        });

        squareEl.appendChild(pieceSpan);
      }

      squareEl.addEventListener('pointerdown', (e) => {
        if (e.button === 2) {
          e.preventDefault();
          rightClickStartSq = squareName;
        }
      });

      squareEl.addEventListener('pointerup', (e) => {
        if (e.button === 2 && rightClickStartSq) {
          e.preventDefault();
          if (rightClickStartSq === squareName) {
            const curr = squareHighlights[squareName];
            if (!curr) squareHighlights[squareName] = 'red';
            else if (curr === 'red') squareHighlights[squareName] = 'green';
            else delete squareHighlights[squareName];
            renderBoard();
          } else {
            const existingIdx = userArrows.findIndex((a) => a.from === rightClickStartSq && a.to === squareName);
            if (existingIdx >= 0) userArrows.splice(existingIdx, 1);
            else userArrows.push({ from: rightClickStartSq, to: squareName });
            renderAllArrows();
          }
          rightClickStartSq = null;
        }
      });

      squareEl.addEventListener('click', () => {
        if (dragMoved) { dragMoved = false; return; }
        handleSquareClick(squareName);
      });

      boardEl.appendChild(squareEl);
    }
  }
  updateStatus();
  updateEvalBar(activeGame);
  updateCapturedPieces(activeGame);
}

function handleGlobalPointerMove(e) {
  if (!dragFromSq) return;
  dragMoved = true;
  if (floatingPieceEl) {
    floatingPieceEl.style.left = `${e.clientX}px`;
    floatingPieceEl.style.top = `${e.clientY}px`;
  }
}

function handleGlobalPointerUp(e) {
  if (!dragFromSq) return;
  const fromSq = dragFromSq;
  dragFromSq = null;
  if (floatingPieceEl) floatingPieceEl.classList.add('hidden');
  document.querySelectorAll('.dragging-source').forEach((el) => el.classList.remove('dragging-source'));

  const targetEl = document.elementFromPoint(e.clientX, e.clientY);
  const sqEl = targetEl ? targetEl.closest('.square') : null;
  const toSq = sqEl ? sqEl.dataset.square : null;

  if (toSq && toSq !== fromSq) {
    selectedSquare = fromSq;
    handleSquareClick(toSq);
  } else {
    renderBoard();
  }
}

function isPromotionMove(fromSq, toSq) {
  const piece = game.get(fromSq);
  if (!piece || piece.type !== 'p') return false;
  const targetRank = toSq[1];
  const isPromoRank = (piece.color === 'w' && targetRank === '8') || (piece.color === 'b' && targetRank === '1');
  if (!isPromoRank) return false;
  return game.moves({ square: fromSq, verbose: true }).some((m) => m.to === toSq && m.promotion);
}

function openPromotionModal(fromSq, toSq, fenBefore, evalBefore, activePlayerColor) {
  pendingPromotion = { fromSq, toSq, fenBefore, evalBefore, activePlayerColor };
  const modal = $('promotion-modal');
  if (modal) modal.classList.remove('hidden');
}

function closePromotionModal(promotionPiece) {
  const modal = $('promotion-modal');
  if (modal) modal.classList.add('hidden');
  const ctx = pendingPromotion;
  pendingPromotion = null;
  if (!ctx) return;
  if (!promotionPiece) {
    selectedSquare = null;
    renderBoard();
    return;
  }
  commitPlayerMove(ctx.fromSq, ctx.toSq, promotionPiece, ctx.fenBefore, ctx.evalBefore, ctx.activePlayerColor);
}

async function commitPlayerMove(fromSq, toSq, promotionPiece, fenBefore, evalBefore, activePlayerColor) {
  const move = game.move({ from: fromSq, to: toSq, promotion: promotionPiece || 'q' });
  if (!move) {
    renderBoard();
    return;
  }

  const sessionToken = gameSessionId;
  clearAnnotations();
  selectedSquare = null;
  lastMove = move;
  playMoveSound(move);
  recordDailyActivity();

  if (timeControlSeconds > 0 && currentMode === 'play') {
    if (activePlayerColor === 'w') whiteTime += incrementSeconds;
    else blackTime += incrementSeconds;
    updateClockDisplay();
  }

  renderBoard();

  if (currentMode === 'play') {
    const evalAfter = window.ChessEngine ? ChessEngine.evaluateBoard(game) : 0;
    const analysis = window.ChessEngine
      ? ChessEngine.classifyMove(evalBefore, evalAfter, activePlayerColor)
      : { label: "Move", css: "neutral", msg: "" };
    updatePlayBanner(analysis);

    moveRecords.push({ move, analysis, fenAfter: game.fen() });
    renderMoveHistory();

    if (analysis.css === 'blunder') {
      saveBlunderDrill(fenBefore, move.san, activePlayerColor);
    }

    if (!game.game_over()) {
      isBotThinking = true;
      if (statusEl) statusEl.textContent = "Bot is thinking...";
      setTimeout(() => {
        if (sessionToken === gameSessionId && currentMode === 'play') {
          makeBotMove(sessionToken);
        }
      }, 260);
    } else {
      await handleGameEnd();
    }
  } else {
    evaluateDrillMove(move, sessionToken);
  }
}

function handleSquareClick(square) {
  if (visionActive) {
    evaluateVisionClick(square);
    return;
  }

  if (viewMoveIndex !== -1) {
    returnToLivePosition();
    return;
  }

  if (!game || game.game_over() || pendingPromotion || isBotThinking) return;
  const activePlayerColor = currentMode === 'practice' ? getActiveDrill().color : playerColor;
  if (game.turn() !== activePlayerColor) return;

  if (selectedSquare) {
    const fenBefore = game.fen();
    const evalBefore = window.ChessEngine ? ChessEngine.evaluateBoard(game) : 0;

    if (isPromotionMove(selectedSquare, square)) {
      openPromotionModal(selectedSquare, square, fenBefore, evalBefore, activePlayerColor);
      return;
    }

    const legal = game.moves({ square: selectedSquare, verbose: true }).some((m) => m.to === square);
    if (legal) {
      commitPlayerMove(selectedSquare, square, 'q', fenBefore, evalBefore, activePlayerColor);
      return;
    }
  }

  const piece = game.get(square);
  selectedSquare = (piece && piece.color === activePlayerColor) ? square : null;
  renderBoard();
}

function playMoveSound(move) {
  if (!game) return;
  if (game.in_check()) AudioFX.check();
  else if (move.captured) AudioFX.capture();
  else AudioFX.move();
}

function drawSingleArrow(svg, fromSq, toSq, color) {
  if (!svg) return;
  const svgNs = "http://www.w3.org/2000/svg";
  const getCoords = (sq) => {
    const file = sq.charCodeAt(0) - 97;
    const rank = 8 - parseInt(sq[1], 10);
    const c = boardFlipped ? 7 - file : file;
    const r = boardFlipped ? 7 - rank : rank;
    return { x: c * 100 + 50, y: r * 100 + 50 };
  };
  const p1 = getCoords(fromSq);
  const p2 = getCoords(toSq);
  const markerId = `arrow-${color.replace(/[^a-z0-9]/gi, '')}`;

  if (!svg.querySelector(`#${markerId}`)) {
    const defs = document.createElementNS(svgNs, "defs");
    const marker = document.createElementNS(svgNs, "marker");
    marker.setAttribute("id", markerId);
    marker.setAttribute("markerWidth", "4");
    marker.setAttribute("markerHeight", "4");
    marker.setAttribute("refX", "2.5");
    marker.setAttribute("refY", "2");
    marker.setAttribute("orient", "auto");

    const poly = document.createElementNS(svgNs, "polygon");
    poly.setAttribute("points", "0 0, 4 2, 0 4");
    poly.setAttribute("fill", color);
    marker.appendChild(poly);
    defs.appendChild(marker);
    svg.appendChild(defs);
  }

  const line = document.createElementNS(svgNs, "line");
  line.setAttribute("x1", String(p1.x));
  line.setAttribute("y1", String(p1.y));
  line.setAttribute("x2", String(p2.x));
  line.setAttribute("y2", String(p2.y));
  line.setAttribute("stroke", color);
  line.setAttribute("stroke-width", "15");
  line.setAttribute("stroke-linecap", "round");
  line.setAttribute("marker-end", `url(#${markerId})`);
  svg.appendChild(line);
}

function renderAllArrows(tempHintArrow = null) {
  if (!arrowSvgEl) return;
  arrowSvgEl.innerHTML = '';
  userArrows.forEach((a) => drawSingleArrow(arrowSvgEl, a.from, a.to, 'rgba(59, 130, 246, 0.85)'));
  if (tempHintArrow) {
    drawSingleArrow(arrowSvgEl, tempHintArrow.from, tempHintArrow.to, tempHintArrow.color);
  }
}

function clearAnnotations() {
  squareHighlights = {};
  userArrows = [];
  if (arrowSvgEl) arrowSvgEl.innerHTML = '';
}

async function makeBotMove(sessionToken = gameSessionId) {
  if (!game || sessionToken !== gameSessionId || currentMode !== 'play') {
    isBotThinking = false;
    return;
  }
  if (viewMoveIndex !== -1) returnToLivePosition();
  if (game.game_over()) {
    isBotThinking = false;
    return;
  }

  const bot = getEffectiveBotConfig();
  const profile = window.ChessEngine ? ChessEngine.getEloProfile(bot.styleOrElo) : { useBook: false, key: 'solid' };
  const bookMove = (profile.useBook && window.OpeningBook) ? OpeningBook.lookupMove(game, profile.key) : null;
  const chosenMove = bookMove || (window.ChessEngine ? ChessEngine.findMoveForElo(game, bot.styleOrElo) : game.moves({ verbose: true })[0]);
  isBotThinking = false;
  if (!chosenMove || sessionToken !== gameSessionId) return;

  const executed = game.move(chosenMove);
  if (!executed) return;

  lastMove = executed;
  playMoveSound(executed);

  if (timeControlSeconds > 0) {
    if (executed.color === 'w') whiteTime += incrementSeconds;
    else blackTime += incrementSeconds;
    updateClockDisplay();
  }

  renderBoard();
  moveRecords.push({ move: executed, analysis: null, fenAfter: game.fen() });
  renderMoveHistory();

  if (game.game_over()) await handleGameEnd();
}

function undoMove() {
  if (!game || currentMode !== 'play' || moveRecords.length === 0 || isBotThinking) return;
  gameSessionId++;
  const steps = moveRecords.length >= 2 && game.turn() === playerColor ? 2 : 1;
  for (let i = 0; i < steps; i++) {
    game.undo();
    moveRecords.pop();
  }
  viewMoveIndex = -1;
  selectedSquare = null;
  lastMove = moveRecords.length ? moveRecords[moveRecords.length - 1].move : null;
  clearAnnotations();
  renderMoveHistory();
  renderBoard();
}

function stepHistory(delta) {
  if (moveRecords.length === 0) return;
  if (viewMoveIndex === -1) {
    viewMoveIndex = delta < 0 ? moveRecords.length - 2 : -1;
  } else {
    viewMoveIndex += delta;
    if (viewMoveIndex >= moveRecords.length - 1) viewMoveIndex = -1;
    else if (viewMoveIndex < 0) viewMoveIndex = 0;
  }
  toggleHistoryNavButtons(viewMoveIndex !== -1);
  renderMoveHistory();
  renderBoard();
}

function returnToLivePosition() {
  viewMoveIndex = -1;
  toggleHistoryNavButtons(false);
  renderMoveHistory();
  renderBoard();
}

function toggleHistoryNavButtons(show) {
  ['btn-nav-prev', 'btn-nav-next', 'btn-nav-live'].forEach((id) => {
    const el = $(id);
    if (el) el.classList.toggle('hidden', !show);
  });
}

function renderMoveHistory() {
  if (!moveListEl) return;
  moveListEl.innerHTML = '';
  for (let i = 0; i < moveRecords.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    const row = document.createElement('div');
    row.innerHTML = `<strong>${moveNum}.</strong> `;

    [i, i + 1].forEach((idx) => {
      if (!moveRecords[idx]) return;
      const rec = moveRecords[idx];
      const span = document.createElement('span');
      span.className = `move-token ${viewMoveIndex === idx ? 'active-move' : ''}`;
      span.textContent = rec.move.san;
      span.addEventListener('click', () => {
        viewMoveIndex = idx === moveRecords.length - 1 ? -1 : idx;
        toggleHistoryNavButtons(viewMoveIndex !== -1);
        renderMoveHistory();
        renderBoard();
      });
      row.appendChild(span);

      if (rec.analysis && rec.analysis.css !== 'neutral') {
        const badge = document.createElement('span');
        badge.className = `tag-badge tag-${rec.analysis.css}`;
        badge.textContent = rec.analysis.label.split(' ')[0];
        row.appendChild(document.createTextNode(' '));
        row.appendChild(badge);
      }
      row.appendChild(document.createTextNode('   '));
    });

    moveListEl.appendChild(row);
  }
  moveListEl.scrollTop = moveListEl.scrollHeight;
}

function saveBlunderDrill(fenBefore, blunderSan, color) {
  const temp = new Chess(fenBefore);
  const best = window.ChessEngine ? ChessEngine.findMoveForElo(temp, 1700) : temp.moves({ verbose: true })[0];
  if (!best) return;

  const id = `blunder_${Date.now()}`;
  const drill = {
    id,
    title: `Game Blunder: Avoid ${blunderSan}`,
    elo: `${userRating} Elo`,
    color,
    fen: fenBefore,
    line: [best.san],
    desc: `In your recent game, ${blunderSan} was a blunder. Find the stronger move here!`,
    hint: `Look for a stronger move with your ${best.piece.toUpperCase()}.`,
    refutations: { [blunderSan]: `${blunderSan} is the exact blunder you played in the game!` },
    explanation: `Playing ${best.san} keeps your position strong and avoids the blunder.`
  };

  customBlunderDrills.unshift(drill);
  customBlunderDrills = customBlunderDrills.slice(0, 10);
  localStorage.setItem('eloforge_blunder_drills', JSON.stringify(customBlunderDrills));
  addToReviewQueue(id);
  if ($('btn-practice-blunders')) $('btn-practice-blunders').classList.remove('hidden');
}

async function handleGameEnd() {
  stopClock();
  isBotThinking = false;
  AudioFX.success();
  if (game.in_checkmate()) {
    const userWon = game.turn() !== playerColor;
    const delta = await adjustRating(userWon ? 1 : 0);
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    if (statusEl) {
      statusEl.textContent = userWon
        ? `Checkmate! You Win (${sign} Elo)`
        : `Checkmate! Bot Wins (${sign} Elo)`;
    }
    showPostGameSummary(userWon ? `Checkmate victory (${sign} Elo)` : `Checkmate defeat (${sign} Elo)`);
  } else {
    const delta = await adjustRating(0.5);
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    if (statusEl) statusEl.textContent = `Draw (${sign} Elo)`;
    showPostGameSummary(`Draw (${sign} Elo)`);
  }
}

function showPostGameSummary(resultText) {
  const userMoves = moveRecords.filter((r) => r.analysis);
  const blunders = userMoves.filter((r) => r.analysis.css === 'blunder').length;
  const inaccuracies = userMoves.filter((r) => r.analysis.css === 'inaccuracy').length;
  const greats = userMoves.filter((r) => r.analysis.css === 'great').length;

  const total = Math.max(1, userMoves.length);
  const penalty = (blunders * 14 + inaccuracies * 6) / total;
  const accuracy = Math.max(25, Math.min(99, Math.round(94 - penalty + greats * 2)));

  if ($('post-game-card')) $('post-game-card').classList.remove('hidden');
  if ($('game-accuracy-badge')) $('game-accuracy-badge').textContent = `Accuracy: ${accuracy}%`;
  if ($('game-summary-stats')) {
    $('game-summary-stats').textContent =
      `${resultText} • ${greats} Great • ${inaccuracies} Inaccuracies • ${blunders} Blunders`;
  }
}

async function adjustRating(scoreResult) {
  if (isCustomFenGame) return 0;
  const botElo = getEffectiveBotElo();
  const delta = window.ChessEngine
    ? ChessEngine.calculateEloChange(userRating, botElo, scoreResult)
    : (scoreResult === 1 ? 12 : scoreResult === 0.5 ? 0 : -12);
  userRating = Math.max(100, Math.min(4000, userRating + delta));
  await persistUserProgress();
  if (ratingEl) ratingEl.textContent = userRating;
  updateOpponentLabel();
  return delta;
}

function updatePlayBanner(analysis) {
  const banner = $('play-coach-banner');
  if (!banner) return;
  banner.className = `move-analysis-banner ${analysis.css}`;
  banner.innerHTML = `<strong>${analysis.label}:</strong> ${analysis.msg}`;
}

function updateCapturedPieces(activeGame) {
  const botCap = $('bottom-captured');
  const topCap = $('top-captured');
  if (!botCap || !topCap || !activeGame) return;

  const initial = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const current = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };

  activeGame.board().forEach((row) => row.forEach((p) => {
    if (p && p.type !== 'k') current[p.color][p.type]++;
  }));

  const getCapturedHtml = (lostColor) => {
    let html = '';
    ['q', 'r', 'b', 'n', 'p'].forEach((type) => {
      const diff = Math.max(0, initial[type] - current[lostColor][type]);
      const key = lostColor === 'w' ? type.toUpperCase() : type;
      for (let i = 0; i < diff; i++) {
        html += `<span class="captured-mini">${PIECE_SVGS[key]}</span>`;
      }
    });
    return html;
  };

  const botColor = playerColor === 'w' ? 'b' : 'w';
  botCap.innerHTML = getCapturedHtml(botColor);
  topCap.innerHTML = getCapturedHtml(playerColor);
}

function updateEvalBar(activeGame) {
  if (!evalFillEl || !evalScoreEl || !activeGame) return;
  if (activeGame.in_checkmate()) {
    const whiteWon = activeGame.turn() === 'b';
    evalFillEl.style.height = whiteWon ? '100%' : '0%';
    evalScoreEl.textContent = whiteWon ? 'M' : '-M';
    return;
  }
  const raw = window.ChessEngine ? ChessEngine.evaluateBoard(activeGame) / 100 : 0;
  const clamped = Math.max(-10, Math.min(10, raw));
  evalFillEl.style.height = `${50 + clamped * 5}%`;
  evalScoreEl.textContent = (raw > 0 ? '+' : '') + raw.toFixed(1);
}

function getCurriculum() {
  return window.DRILL_CURRICULUM || { openings: [], tactics: [], strategy: [], endgames: [] };
}

function getDrillsForCategory(cat) {
  const curr = getCurriculum();
  if (cat === 'review') {
    const all = [...Object.values(curr).flat(), ...customBlunderDrills];
    return all.filter((d) => reviewQueue.includes(d.id));
  }
  return curr[cat] || [];
}

function getActiveDrill() {
  const curr = getCurriculum();
  const list = getDrillsForCategory(activeCategory);
  return list[activeDrillIndex] || (curr.openings && curr.openings[0]) || {
    id: 'fallback_1',
    title: 'Practice Position',
    elo: '1200 Elo',
    color: 'w',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    line: ['e4'],
    desc: 'Play a strong opening move.',
    hint: 'Move the king pawn forward.',
    refutations: {},
    explanation: 'e4 controls the center.'
  };
}

function renderDrillList() {
  const listEl = $('drill-list');
  if (!listEl) return;
  listEl.innerHTML = '';
  const drills = getDrillsForCategory(activeCategory);

  const reviewBar = $('review-actions-bar');
  if (reviewBar) {
    reviewBar.classList.toggle('hidden', activeCategory !== 'review' || customBlunderDrills.length === 0);
  }

  if (drills.length === 0 && activeCategory === 'review') {
    listEl.innerHTML = `<div class="feedback neutral">🎉 Review queue empty! Any blunders or missed drills will appear here.</div>`;
    return;
  }

  drills.forEach((drill, idx) => {
    const btn = document.createElement('button');
    btn.className = `lesson-btn ${idx === activeDrillIndex ? 'active' : ''}`;
    const isSolved = solvedDrills.includes(drill.id);
    btn.innerHTML = `
      <span>${idx + 1}. ${drill.title}</span>
      <span class="check-icon">${isSolved ? '✔' : drill.elo.split(' ')[0]}</span>
    `;
    btn.addEventListener('click', () => {
      activeDrillIndex = idx;
      renderDrillList();
      loadDrill(activeCategory, idx);
    });
    listEl.appendChild(btn);
  });
}

function loadDrill(category, index) {
  activeCategory = category;
  activeDrillIndex = index;
  currentLineStep = 0;
  clearAnnotations();

  const drills = getDrillsForCategory(category);
  if (drills.length === 0) return;

  const drill = drills[index];
  game.load(drill.fen);
  selectedSquare = null;
  lastMove = null;
  boardFlipped = drill.color === 'b';

  if (playerLabelEl) playerLabelEl.textContent = drill.color === 'w' ? "You (White)" : "You (Black)";
  if ($('drill-elo-tag')) $('drill-elo-tag').textContent = `Target: ${drill.elo}`;
  if ($('lesson-title')) $('lesson-title').textContent = drill.title;
  if ($('lesson-desc')) $('lesson-desc').textContent = drill.desc;
  updateStepTag();

  const feedbackEl = $('coach-feedback');
  if (feedbackEl) {
    feedbackEl.className = 'feedback neutral';
    feedbackEl.textContent = "Find the best continuation on the board.";
  }

  renderBoard();
}

function updateStepTag() {
  const tagEl = $('drill-step-tag');
  if (!tagEl) return;
  const drill = getActiveDrill();
  const totalUserMoves = Math.max(1, Math.ceil(drill.line.length / 2));
  const currentUserMove = Math.floor(currentLineStep / 2) + 1;
  tagEl.textContent = `Step ${Math.min(currentUserMove, totalUserMoves)} of ${totalUserMoves}`;
}

function evaluateDrillMove(move, sessionToken = gameSessionId) {
  const drill = getActiveDrill();
  const expectedSan = drill.line[currentLineStep];
  const altSans = (drill.altMoves && drill.altMoves[currentLineStep]) || [];
  const feedbackEl = $('coach-feedback');

  if (move.san === expectedSan || altSans.includes(move.san) || game.in_checkmate()) {
    currentLineStep++;

    if (currentLineStep < drill.line.length && !game.game_over()) {
      if (feedbackEl) {
        feedbackEl.className = 'feedback neutral';
        feedbackEl.textContent = `Strong move (${move.san})! Coach is responding...`;
      }

      setTimeout(() => {
        if (sessionToken !== gameSessionId || currentMode !== 'practice') return;
        const replySan = drill.line[currentLineStep];
        const replyMove = replySan ? game.move(replySan) : null;
        if (replyMove) {
          lastMove = replyMove;
          playMoveSound(replyMove);
          currentLineStep++;
        } else {
          currentLineStep = drill.line.length;
        }
        updateStepTag();
        renderBoard();

        if (currentLineStep >= drill.line.length || game.game_over()) {
          completeDrill(drill);
        } else if (feedbackEl) {
          feedbackEl.textContent = `Coach played ${replySan}. Find your follow-up!`;
        }
      }, 550);
    } else {
      completeDrill(drill);
    }
  } else {
    AudioFX.error();
    addToReviewQueue(drill.id);

    const specificRefutation = drill.refutations && drill.refutations[move.san];
    if (feedbackEl) {
      feedbackEl.className = 'feedback error';
      feedbackEl.innerHTML = specificRefutation
        ? `<strong>Why ${move.san} fails:</strong> ${specificRefutation}`
        : `<strong>Inaccuracy (${move.san}):</strong> That misses the key continuation. Try again!`;
    }

    setTimeout(() => {
      if (sessionToken !== gameSessionId || currentMode !== 'practice') return;
      game.undo();
      lastMove = null;
      renderBoard();
    }, 1450);
  }
}

async function completeDrill(drill) {
  AudioFX.success();
  recordDailyActivity();
  const feedbackEl = $('coach-feedback');
  if (feedbackEl) {
    feedbackEl.className = 'feedback success';
    feedbackEl.innerHTML = `<strong>Mastered!</strong> ${drill.explanation}`;
  }
  if (statusEl) statusEl.textContent = "Drill Complete!";

  if (!solvedDrills.includes(drill.id)) {
    solvedDrills.push(drill.id);
  }
  reviewQueue = reviewQueue.filter((id) => id !== drill.id);
  await persistUserProgress();
  updateMasteryUI();
  updateReviewBadge();
  renderDrillList();
}

async function addToReviewQueue(drillId) {
  if (!reviewQueue.includes(drillId)) {
    reviewQueue.push(drillId);
    await persistUserProgress();
    updateReviewBadge();
  }
}

function updateReviewBadge() {
  const badge = $('review-badge');
  if (!badge) return;
  badge.textContent = `Review Due: ${reviewQueue.length}`;
  badge.classList.toggle('hidden', reviewQueue.length === 0);
}

function showSolution() {
  const drill = getActiveDrill();
  addToReviewQueue(drill.id);
  const feedbackEl = $('coach-feedback');
  if (feedbackEl) {
    feedbackEl.className = 'feedback neutral';
    feedbackEl.innerHTML = `<strong>Mainline:</strong> ${drill.line.join(' ')}<br><em>${drill.explanation}</em>`;
  }

  const nextSan = drill.line[currentLineStep];
  const match = game.moves({ verbose: true }).find((m) => m.san === nextSan);
  if (match) renderAllArrows({ from: match.from, to: match.to, color: 'rgba(98, 153, 36, 0.88)' });
}

function giveHint() {
  if (currentMode === 'practice' && activeCategory !== 'vision') {
    const drill = getActiveDrill();
    const feedbackEl = $('coach-feedback');
    if (feedbackEl) {
      feedbackEl.className = 'feedback neutral';
      feedbackEl.textContent = `💡 Hint: ${drill.hint}`;
    }

    const nextSan = drill.line[currentLineStep];
    const match = game.moves({ verbose: true }).find((m) => m.san === nextSan);
    if (match) renderAllArrows({ from: match.from, to: match.to, color: 'rgba(229, 169, 59, 0.88)' });
  } else if (currentMode === 'play' && game && game.turn() === playerColor && !game.game_over() && !isBotThinking) {
    const best = (window.OpeningBook && OpeningBook.lookupMove(game))
      || (window.ChessEngine && ChessEngine.findMoveForElo(game, 1750))
      || game.moves({ verbose: true })[0];
    if (best) {
      renderAllArrows({ from: best.from, to: best.to, color: 'rgba(229, 169, 59, 0.88)' });
      updatePlayBanner({
        label: "💡 Engine Hint",
        css: "great",
        msg: `Consider playing <strong>${best.san}</strong>.`
      });
    }
  }
}

function loadNextDrill() {
  const drills = getDrillsForCategory(activeCategory);
  if (drills.length === 0) return;
  const nextIndex = (activeDrillIndex + 1) % drills.length;
  activeDrillIndex = nextIndex;
  renderDrillList();
  loadDrill(activeCategory, nextIndex);
}

function updateMasteryUI() {
  const countEl = $('mastery-count');
  const fillEl = $('mastery-fill');
  if (!countEl || !fillEl) return;
  const curr = getCurriculum();
  const curriculumIds = new Set(Object.values(curr).flat().map((d) => d.id));
  const totalDrills = Math.max(1, curriculumIds.size);
  const count = solvedDrills.filter((id) => curriculumIds.has(id)).length;
  countEl.textContent = `${count} / ${totalDrills} Solved`;
  fillEl.style.width = `${Math.min(100, (count / totalDrills) * 100)}%`;
}

function startVisionDrill() {
  stopVisionDrill();
  recordDailyActivity();
  visionActive = true;
  visionTimeLeft = 60;
  visionScore = 0;
  visionStreak = 0;
  if ($('vision-timer')) $('vision-timer').textContent = "60s";
  if ($('vision-score')) $('vision-score').textContent = "Score: 0 | Streak: 0";
  nextVisionTask();

  visionInterval = setInterval(() => {
    visionTimeLeft--;
    if ($('vision-timer')) $('vision-timer').textContent = `${visionTimeLeft}s`;
    if (visionTimeLeft <= 0) {
      stopVisionDrill();
      if ($('vision-prompt')) $('vision-prompt').textContent = `Time's Up! Final Score: ${visionScore}`;
      const fb = $('vision-feedback');
      if (fb) {
        fb.className = 'feedback success';
        fb.textContent = `Great session! Best streak: ${visionStreak}.`;
      }
    }
  }, 1000);
}

function stopVisionDrill() {
  visionActive = false;
  if (visionInterval) {
    clearInterval(visionInterval);
    visionInterval = null;
  }
}

function isSquareLight(sq) {
  const file = sq.charCodeAt(0) - 97;
  const rank = parseInt(sq[1], 10) - 1;
  return (file + rank) % 2 === 1;
}

function isKnightJump(fromSq, toSq) {
  const df = Math.abs(fromSq.charCodeAt(0) - toSq.charCodeAt(0));
  const dr = Math.abs(parseInt(fromSq[1], 10) - parseInt(toSq[1], 10));
  return (df === 1 && dr === 2) || (df === 2 && dr === 1);
}

function isSameDiagonal(fromSq, toSq) {
  if (fromSq === toSq) return false;
  const df = Math.abs(fromSq.charCodeAt(0) - toSq.charCodeAt(0));
  const dr = Math.abs(parseInt(fromSq[1], 10) - parseInt(toSq[1], 10));
  return df === dr;
}

function randomSquare() {
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  return files[Math.floor(Math.random() * 8)] + (Math.floor(Math.random() * 8) + 1);
}

function nextVisionTask() {
  const sq = randomSquare();
  const roll = Math.random();
  let modeType = 'find_square';
  if (roll >= 0.45 && roll < 0.65) modeType = 'color_check';
  else if (roll >= 0.65 && roll < 0.85) modeType = 'knight_jump';
  else if (roll >= 0.85) modeType = 'diagonal_check';

  const expectedLight = isSquareLight(sq);
  visionCurrentTask = { sq, modeType, expectedLight };

  const promptEl = $('vision-prompt');
  if (!promptEl) return;
  if (modeType === 'find_square') {
    promptEl.textContent = `Click square: ${sq}`;
  } else if (modeType === 'color_check') {
    promptEl.textContent = `Click ANY ${expectedLight ? 'LIGHT' : 'DARK'} square (like ${sq})`;
  } else if (modeType === 'knight_jump') {
    promptEl.textContent = `Click a valid KNIGHT jump from ${sq}`;
  } else {
    promptEl.textContent = `Click any square on the SAME DIAGONAL as ${sq}`;
  }
}

function evaluateVisionClick(sq) {
  if (!visionActive || !visionCurrentTask) return;
  const fb = $('vision-feedback');
  let correct = false;

  if (visionCurrentTask.modeType === 'find_square') {
    correct = sq === visionCurrentTask.sq;
  } else if (visionCurrentTask.modeType === 'color_check') {
    correct = isSquareLight(sq) === visionCurrentTask.expectedLight;
  } else if (visionCurrentTask.modeType === 'knight_jump') {
    correct = isKnightJump(visionCurrentTask.sq, sq);
  } else {
    correct = isSameDiagonal(visionCurrentTask.sq, sq);
  }

  if (correct) {
    AudioFX.move();
    visionScore++;
    visionStreak++;
    if (fb) {
      fb.className = 'feedback success';
      fb.textContent = `✓ Spot on (${sq})!`;
    }
  } else {
    AudioFX.error();
    visionStreak = 0;
    if (fb) {
      fb.className = 'feedback error';
      fb.textContent = `✗ ${sq} did not match (${visionCurrentTask.sq}).`;
    }
  }

  if ($('vision-score')) $('vision-score').textContent = `Score: ${visionScore} | Streak: ${visionStreak}`;
  nextVisionTask();
}

function updateStatus() {
  if (!statusEl || !game) return;
  if (viewMoveIndex !== -1) {
    statusEl.textContent = `Inspecting Move ${viewMoveIndex + 1}`;
    return;
  }
  if (isBotThinking) {
    statusEl.textContent = "Bot is thinking...";
    return;
  }
  if (game.game_over()) return;
  statusEl.textContent = game.turn() === 'w' ? "White to Move" : "Black to Move";
}

init();