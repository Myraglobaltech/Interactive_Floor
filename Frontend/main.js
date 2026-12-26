const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const floorContainer = document.getElementById("floor-container");
const ratioSelect = document.getElementById("ratio-select");
const menuBtn = document.getElementById("menu-btn");
const soundBtn = document.getElementById("sound-btn");
const soundLabel = document.getElementById("sound-label");
const lidarStatus = document.getElementById("lidar-status");
const lidarPortSelect = document.getElementById("lidar-port-select");
const lidarConnectButton = document.getElementById("lidar-connect-btn");

// Overlays
const launcherOverlay = document.getElementById("launcher-overlay");
const gamesGrid = document.getElementById("games-grid");
const setupOverlay = document.getElementById("setup-overlay");
const gameoverOverlay = document.getElementById("gameover-overlay");
const leaderboardOverlay = document.getElementById("leaderboard-overlay");
const gameHud = document.getElementById("game-hud");
const levelupBanner = document.getElementById("levelup-banner");

// Setup Form Elements
const setupGameTitle = document.getElementById("setup-game-title");
const modeSingleBtn = document.getElementById("mode-single-btn");
const modeMultiBtn = document.getElementById("mode-multi-btn");
const p1NameInput = document.getElementById("p1-name-input");
const p2NameInput = document.getElementById("p2-name-input");
const p2InputGroup = document.getElementById("p2-input-group");
const gameDurationSelect = document.getElementById("game-duration-select");
const startGameBtn = document.getElementById("start-game-btn");
const cancelSetupBtn = document.getElementById("cancel-setup-btn");

// HUD Elements
const hudP1Name = document.getElementById("hud-p1-name");
const hudP1Score = document.getElementById("hud-p1-score");
const hudP2Container = document.getElementById("hud-p2-container");
const hudP2Name = document.getElementById("hud-p2-name");
const hudP2Score = document.getElementById("hud-p2-score");
const hudGameTitle = document.getElementById("hud-game-title");
const hudLevel = document.getElementById("hud-level");
const hudTimer = document.getElementById("hud-timer");

// Game Over Elements
const winnerAnnouncement = document.getElementById("winner-announcement");
const finalScoresSummary = document.getElementById("final-scores-summary");
const leaderboardList = document.getElementById("leaderboard-list");
const leaderboardTitle = document.getElementById("leaderboard-title");
const leaderboardStatus = document.getElementById("leaderboard-status");
const leaderboardBtn = document.getElementById("leaderboard-btn");
const closeLeaderboardBtn = document.getElementById("close-leaderboard-btn");
const gameoverActions = document.getElementById("gameover-actions");
const confettiLayer = document.getElementById("celebration-confetti");
const achievementBadge = document.getElementById("achievement-badge");
const achievementTitle = document.getElementById("achievement-title");
const achievementDescription = document.getElementById("achievement-description");
const backendBaseUrl = String(window.FLOOR_BACKEND_URL || "").trim().replace(/\/+$/, "");

function backendUrl(path) {
  return new URL(path, backendBaseUrl || window.location.origin);
}
const playAgainBtn = document.getElementById("play-again-btn");
const nextGameBtn = document.getElementById("next-game-btn");
const gameoverMenuBtn = document.getElementById("gameover-menu-btn");

// Session State
let selectedGameId = null;
let currentGame = null;
let gameMode = "single";
let p1Name = "Player 1";
let p2Name = "Player 2";
let p1Score = 0;
let p2Score = 0;
let level = 1;
let timeLeft = 60;
let timerInterval = null;
let levelupBannerTimeout = null;
let isGameActive = false;
let isGameEnding = false;
let gameOverSequenceToken = 0;
const AVAILABLE_GAME_DURATIONS = [1, 2, 5, 15, 30];

function getDefaultGameDurationMinutes(game) {
  const durationSeconds = Number.isFinite(game.duration) && game.duration > 0
    ? game.duration
    : 60;
  return AVAILABLE_GAME_DURATIONS.reduce((nearest, candidate) => (
    Math.abs(candidate * 60 - durationSeconds) < Math.abs(nearest * 60 - durationSeconds)
      ? candidate
      : nearest
  ), AVAILABLE_GAME_DURATIONS[0]);
}

function resetGameOverSequence() {
  floorContainer.classList.remove("game-slow-motion");
  confettiLayer.replaceChildren();
  achievementBadge.classList.add("hidden");
  achievementBadge.classList.remove("is-visible");
  gameoverActions.classList.add("hidden");
}

// Sensor & Input State
let lidarConnected = false;
let lidarSimulated = false;
let lidarPoints = [];
let lidarBlobs = [];
let lidarRawBlobs = [];
let adminFloorConnected = false;
let adminFloorCalibrated = false;
let adminFloorPoints = [];
let adminFloorHitRadiusPx = 24;
let floorDiagnostic = { received: 0, lastAt: 'never', activeInputs: 0, adminMessages: 0, forwardedMessages: 0, scanPoints: 0, referenceReady: false, candidates: 0, thresholdCm: 10, detectionMode: 'motion', debuggerEnabled: false, clusters: 0, mapped: 0 };
let floorDiagnosticPanel = null;
let floorDiagnosticToggle = null;
let pointerPoints = [];
window.FLOOR_TOUCH = window.FLOOR_TOUCH || {};
window.FLOOR_TOUCH.radiusPx = (point, width, height) => Math.max(0, Number(point?.hitRadius) || 0) * Math.min(width, height);
function ensureFloorDiagnosticPanel() {
  if (floorDiagnosticPanel || !document.body) return;
  const style = document.createElement('style');
  style.textContent = '#mosenDiagToggle{position:fixed;right:12px;bottom:12px;z-index:99999;background:#132d49;color:#fff;border:1px solid #2186e8;border-radius:9px;padding:8px 12px;font:600 13px system-ui;cursor:pointer}#mosenDiagPanel{position:fixed;right:12px;bottom:54px;z-index:99999;width:min(350px,calc(100vw - 24px));background:#080b12f5;color:#fff;border:1px solid #2186e8;border-radius:12px;padding:14px;font:12px/1.55 system-ui;box-shadow:0 8px 36px #000b}#mosenDiagPanel[hidden]{display:none}#mosenDiagPanel h2{font-size:15px;margin:0 0 8px;color:#9ecbff}#mosenDiagPanel pre{white-space:pre-wrap;margin:0;color:#e5eef9}';
  document.head.appendChild(style);
  const button = document.createElement('button'); button.id = 'mosenDiagToggle'; button.type = 'button'; button.textContent = 'LiDAR diagnostics'; floorDiagnosticToggle = button;
  const panel = document.createElement('section'); panel.id = 'mosenDiagPanel'; panel.hidden = true; panel.innerHTML = '<h2>LiDAR input path</h2><pre></pre>';
  button.addEventListener('click', () => { panel.hidden = !panel.hidden; updateFloorDiagnosticPanel(); });
  document.body.append(button, panel); floorDiagnosticPanel = panel; updateFloorDiagnosticPanel();
}
function updateFloorDiagnosticPanel() {
  if (!floorDiagnosticPanel) return;
  if (floorDiagnosticToggle) floorDiagnosticToggle.hidden = !floorDiagnostic.debuggerEnabled;
  if (!floorDiagnostic.debuggerEnabled) floorDiagnosticPanel.hidden = true;
  const active = Number(floorDiagnostic.activeInputs) || 0;
  floorDiagnosticPanel.querySelector('pre').textContent = [
    `Admin → dashboard messages: ${floorDiagnostic.adminMessages}`,
    `Dashboard → game forwards: ${floorDiagnostic.forwardedMessages}`,
    `Game messages received: ${floorDiagnostic.received}`,
    `LiDAR connected: ${adminFloorConnected ? 'yes' : 'no'}`,
    `Calibration ready: ${adminFloorCalibrated ? 'yes' : 'no'}`,
    `Admin scan points: ${floorDiagnostic.scanPoints}`,
    `Room reference: ${floorDiagnostic.detectionMode === 'direct' ? 'not used (direct mode)' : floorDiagnostic.referenceReady ? 'ready' : 'not ready'}`,
    floorDiagnostic.detectionMode === 'direct' ? `Candidate points: ${floorDiagnostic.candidates} (direct mode; no baseline)` : `Candidate points: ${floorDiagnostic.candidates} (threshold ${floorDiagnostic.thresholdCm} cm)`,
    `Admin clusters: ${floorDiagnostic.clusters}`,
    `Admin mapped contacts: ${floorDiagnostic.mapped}`,
    `Mapped contacts received: ${adminFloorPoints.length}`,
    `Game inputs this frame: ${active}`,
    `Last game message: ${floorDiagnostic.lastAt}`
  ].join('\n');
}
ensureFloorDiagnosticPanel();
function renderLidarStatus(live, calibrated = adminFloorCalibrated) {
  lidarStatus.textContent = live ? "LiDAR: Connected" : "LiDAR: Offline (Mouse/Touch Mode)";
  lidarStatus.classList.toggle("connected", live);
  lidarStatus.title = live && !calibrated
    ? "LiDAR connected. Complete or restore the Admin calibration profile to send game touches."
    : live ? `LiDAR connected · ${adminFloorPoints.length} mapped touch${adminFloorPoints.length === 1 ? "" : "es"}.` : "LiDAR is offline.";
  const gameMode = document.body.classList.contains("game-active");
  lidarStatus.classList.toggle("hidden", gameMode);
  lidarStatus.hidden = gameMode;
}
// The library is a normal pointer driven interface. LiDAR takes over only after
// the player starts a game, so feet can never trigger a game card or setup UI.
function hasPhysicalLidarInput() { return adminFloorConnected || adminFloorPoints.length > 0 || (lidarConnected && !lidarSimulated); }
const floorTouchChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("mosen-floor-touch") : null;
function acceptFloorTouchData(data) {
  floorDiagnostic.received++;
  floorDiagnostic.lastAt = new Date().toLocaleTimeString();
  floorDiagnostic.adminMessages = Number(data.diagnostics?.adminMessages) || floorDiagnostic.adminMessages;
  floorDiagnostic.forwardedMessages = Number(data.diagnostics?.forwardedMessages) || floorDiagnostic.forwardedMessages;
  floorDiagnostic.scanPoints = Number(data.adminScanPoints) || 0;
  floorDiagnostic.referenceReady = Boolean(data.adminReferenceReady);
  floorDiagnostic.candidates = Number(data.adminCandidatePoints) || 0;
  floorDiagnostic.thresholdCm = Number(data.adminThresholdCm) || 10;
  floorDiagnostic.detectionMode = data.adminDetectionMode === 'direct' ? 'direct' : 'motion';
  floorDiagnostic.debuggerEnabled = Boolean(data.debuggerEnabled);
  floorDiagnostic.clusters = Number(data.adminClusters) || 0;
  floorDiagnostic.mapped = Number(data.adminMappedContacts) || 0;
  adminFloorConnected = Boolean(data.sensorConnected);
  adminFloorCalibrated = Boolean(data.calibrated);
  adminFloorHitRadiusPx = Number.isFinite(data.globalHitRadiusPx) ? Math.max(0, Math.min(100, data.globalHitRadiusPx)) : 24;
  if (isGameActive && hasPhysicalLidarInput()) pointerPoints = [];
  const contacts = Array.isArray(data.contacts) ? data.contacts : Array.isArray(data.touches) ? data.touches : [];
  adminFloorPoints = contacts.map(point => {
    const u = Number(point?.u ?? point?.x);
    const v = Number(point?.v ?? point?.y);
    return Number.isFinite(u) && Number.isFinite(v)
      ? { x: Math.max(0, Math.min(1, u)), y: Math.max(0, Math.min(1, v)) }
      : null;
  }).filter(Boolean);
  const live = adminFloorConnected || (lidarConnected && !lidarSimulated);
  renderLidarStatus(live);
  lidarConnectButton.disabled = false;
  lidarConnectButton.textContent = live ? "LiDAR Connected" : "Connect LiDAR";
  updateFloorDiagnosticPanel();
}
if (floorTouchChannel) floorTouchChannel.onmessage = event => {
  if (event.data?.type === "floor-touch-contacts") acceptFloorTouchData(event.data);
};
window.addEventListener("message", event => {
  if (event.source !== window.parent || event.origin !== window.location.origin) return;
  const data = event.data;
  if (data?.type === "mosen-serial-ports") {
    lidarPortSelect.replaceChildren();
    const ports = Array.isArray(data.ports) ? data.ports : [];
    lidarPortSelect.add(new Option(ports.length ? "Select a COM port…" : data.error ? "Port list unavailable" : "No COM ports found", ""));
    for (const port of ports) {
      const name = String(port.path || "").toUpperCase();
      if (/^COM\d+$/.test(name)) lidarPortSelect.add(new Option(port.description && port.description !== port.path ? `${name} — ${port.description}` : name, name));
    }
    const saved = localStorage.getItem("mosenSelectedSerialPort");
    if (saved && [...lidarPortSelect.options].some(option => option.value === saved)) lidarPortSelect.value = saved;
    lidarConnectButton.disabled = !ports.length;
    return;
  }
  if (!data || data.type !== "floor-touch-contacts") return;
  acceptFloorTouchData(data);
});
window.parent.postMessage({ type: "mosen-request-serial-ports" }, window.location.origin);
lidarPortSelect.addEventListener("focus", () => window.parent.postMessage({ type: "mosen-request-serial-ports" }, window.location.origin));
lidarConnectButton.addEventListener("click", () => {
  const portName = lidarPortSelect.value;
  if (!portName) { window.parent.postMessage({ type: "mosen-request-serial-ports" }, window.location.origin); return; }
  lidarConnectButton.disabled = true;
  lidarConnectButton.textContent = `Opening ${portName}…`;
  window.parent.postMessage({ type: "mosen-connect-serial-port", portName }, window.location.origin);
});
let latestRawSample = { x_mm: 0, y_mm: 0 };

// Sound Mute / Unmute Button
soundBtn.addEventListener("click", () => {
  const isMuted = window.SFX.toggleMute();
  soundBtn.classList.toggle("is-muted", isMuted);
  soundLabel.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
});

// 1. Build the game launcher cards
const gameList = Object.values(window.FLOOR_GAMES || {});
const cardHoverTimers = {};
const startPlayingBtn = document.getElementById("start-playing-btn");

startPlayingBtn?.addEventListener("click", () => {
  window.SFX.init();
  const firstCard = gamesGrid.querySelector(".game-card");
  const target = gamesGrid || firstCard;
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (firstCard) {
    firstCard.classList.add("foot-hover");
    window.setTimeout(() => firstCard.classList.remove("foot-hover"), 700);
  }
});
const gameArtwork = {
  block_jump: "cards/block-jump.png",
  road_racing: "cards/road-racing.jpg",
  dragon_dash: "cards/dragon-dash.jpg",
  find_me: "cards/find-me.svg",
  puzzle_muzzle: "cards/puzzle-muzzle.svg",
  spot_the_difference: "cards/spot-the-difference.svg",
  lily_tic_tac_toe: "cards/lily-tic-tac-toe.svg",
  koi_pond: "cards/koi-pond.png",
  laser_dodge: "cards/laser-dodge.jpg",
  football_kick: "cards/football-kick.jpg",
  star_collector: "cards/animal-creature.jpg",
  tomato_cutter: "cards/tomato-cutter.jpg",
  ocean_rescue: "cards/ocean-rescue.svg"
};

gameList.forEach((game, index) => {
  const card = document.createElement("button");
  card.className = "game-card";
  card.type = "button";
  card.dataset.gameId = game.id;
  card.style.animationDelay = `${index * 55}ms`;

  const artworkFrame = document.createElement("span");
  artworkFrame.className = "game-art-frame";

  const artwork = document.createElement("img");
  artwork.className = "game-art";
  artwork.src = `assets/images/${gameArtwork[game.id] || "interactive-floor.png"}`;
  artwork.alt = "";
  artwork.loading = "lazy";
  artwork.decoding = "async";
  artworkFrame.appendChild(artwork);
  card.appendChild(artworkFrame);

  const content = document.createElement("span");
  content.className = "card-content";

  const title = document.createElement("span");
  title.className = "title";
  title.textContent = game.title;
  content.appendChild(title);

  const description = document.createElement("span");
  description.className = "desc";
  description.textContent = game.desc;
  content.appendChild(description);
  card.appendChild(content);

  const progress = document.createElement("span");
  progress.className = "foot-progress";
  progress.id = `prog-${game.id}`;
  progress.setAttribute("aria-hidden", "true");
  card.appendChild(progress);

  card.addEventListener("click", () => {
    window.SFX.init();
    openPlayerSetup(game.id);
  });
  gamesGrid.appendChild(card);
  cardHoverTimers[game.id] = 0;
});

// 2. Player Name & Single/Multi Setup Screen
function openPlayerSetup(gameId) {
  setShellGameMode(true);
  selectedGameId = gameId;
  const game = window.FLOOR_GAMES[gameId];
  const singlePlayerOnly = game.singlePlayerOnly === true;
  modeMultiBtn.disabled = singlePlayerOnly;
  modeMultiBtn.classList.toggle("hidden", singlePlayerOnly);
  gameDurationSelect.value = String(getDefaultGameDurationMinutes(game));
  gameDurationSelect.closest(".input-group")?.classList.toggle(
    "hidden",
    game.usesCustomTimer === true && game.usesSharedDuration !== true
  );
  if (singlePlayerOnly) {
    gameMode = "single";
    window.gameMode = "single";
    modeSingleBtn.classList.add("active");
    modeMultiBtn.classList.remove("active");
    p2InputGroup.classList.add("hidden");
  }
  setupGameTitle.textContent = `${game.icon} ${game.title}`;
  launcherOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  setupOverlay.classList.remove("hidden");
}

modeSingleBtn.addEventListener("click", () => {
  gameMode = "single";
  window.gameMode = "single";
  modeSingleBtn.classList.add("active");
  modeMultiBtn.classList.remove("active");
  p2InputGroup.classList.add("hidden");
});

modeMultiBtn.addEventListener("click", () => {
  gameMode = "multi";
  window.gameMode = "multi";
  modeMultiBtn.classList.add("active");
  modeSingleBtn.classList.remove("active");
  p2InputGroup.classList.remove("hidden");
});

cancelSetupBtn.addEventListener("click", showLauncher);

startGameBtn.addEventListener("click", () => {
  window.SFX.init();
  p1Name = p1NameInput.value.trim() || "Player 1";
  p2Name = p2NameInput.value.trim() || "Player 2";
  window.gameMode = gameMode;
  window.p1Name = p1Name;
  window.p2Name = p2Name;
  startActualGame(selectedGameId);
});

// 3. Start Game, Level Up & game-specific Timer
function startActualGame(gameId) {
  setShellGameMode(true);
  const game = window.FLOOR_GAMES[gameId];
  if (!game) return;

  clearLevelUpBanner();
  gameOverSequenceToken += 1;
  isGameEnding = false;
  resetGameOverSequence();

  if (currentGame && currentGame.stop) currentGame.stop();
  currentGame = game;
  p1Score = 0;
  p2Score = 0;
  level = 1;
  const durationMinutes = Number(gameDurationSelect.value);
  timeLeft = AVAILABLE_GAME_DURATIONS.includes(durationMinutes) ? durationMinutes * 60 : 60;
  isGameActive = true;

  hudGameTitle.textContent = game.title;
  hudP1Name.textContent = p1Name;
  hudP1Score.textContent = "0";
  hudLevel.textContent = "1";
  hudTimer.textContent = String(timeLeft);

  if (gameMode === "multi") {
    hudP2Container.classList.remove("hidden");
    hudP2Name.textContent = p2Name;
    hudP2Score.textContent = "0";
  } else {
    hudP2Container.classList.add("hidden");
  }

  setupOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  leaderboardOverlay.classList.add("hidden");
  launcherOverlay.classList.add("hidden");
  gameHud.classList.toggle("hidden", game.id === "dragon_dash" || game.selfManaged);
  menuBtn.classList.remove("hidden");

  window.SFX.pop();
  if (typeof currentGame.setDuration === "function") {
    currentGame.setDuration(timeLeft);
  }
  if (currentGame.init) currentGame.init();

  clearInterval(timerInterval);
  timerInterval = null;
  if (!game.usesCustomTimer) {
    timerInterval = setInterval(() => {
      if (!isGameActive) return;
      timeLeft--;
      hudTimer.textContent = timeLeft;
      if (timeLeft <= 0) {
        endGame();
      }
    }, 1000);
  }
}

function triggerLevelUp(newLevel) {
  clearLevelUpBanner();
  level = newLevel;
  hudLevel.textContent = level;
  window.SFX.levelUp();
  levelupBanner.textContent = "LEVEL UP!";
  levelupBanner.classList.remove("hidden");
  levelupBannerTimeout = setTimeout(() => {
    levelupBanner.classList.add("hidden");
    levelupBannerTimeout = null;
  }, 1400);
}

function clearLevelUpBanner() {
  if (levelupBannerTimeout !== null) {
    clearTimeout(levelupBannerTimeout);
    levelupBannerTimeout = null;
  }
  levelupBanner.classList.add("hidden");
}

function handleScore(pts, hitX = 0.5) {
  if (!isGameActive) return;

  if (gameMode === "multi" && hitX >= 0.5) {
    p2Score = Math.max(0, p2Score + pts);
    hudP2Score.textContent = p2Score;
  } else {
    p1Score = Math.max(0, p1Score + pts);
    hudP1Score.textContent = p1Score;
  }

  const totalScore = p1Score + p2Score;
  const calculatedLevel = currentGame?.usesCustomLevel
    ? currentGame.level
    : currentGame && currentGame.id === "road_racing"
      ? currentGame.level
      : Math.floor(totalScore / 100) + 1;
  if (currentGame?.usesCustomLevel) {
    level = calculatedLevel;
    hudLevel.textContent = String(level);
    return;
  }
  if (calculatedLevel > level) {
    if (currentGame && currentGame.id === "road_racing") {
      level = calculatedLevel;
      hudLevel.textContent = level;
    } else {
      triggerLevelUp(calculatedLevel);
    }
  }
}

// 4. Game Over & Save Score to FastAPI Leaderboard
async function endGame(customResult = null) {
  const finishedGame = currentGame;
  if (!finishedGame || isGameEnding) return;
  const puzzleResult = customResult?.puzzleMuzzle;
  if (puzzleResult) {
    gameMode = puzzleResult.mode === "duo" ? "multi" : "single";
    window.gameMode = gameMode;
    p1Score = Math.max(0, Math.floor(puzzleResult.players[0].placed)) * 10;
    p2Score = gameMode === "multi"
      ? Math.max(0, Math.floor(puzzleResult.players[1].placed)) * 10
      : 0;
    level = puzzleResult.level;
    finishedGame.level = puzzleResult.level;
  }
  clearLevelUpBanner();
  const sequenceToken = ++gameOverSequenceToken;
  isGameEnding = true;
  isGameActive = false;
  clearInterval(timerInterval);
  if (finishedGame.stop) finishedGame.stop();
  resetGameOverSequence();
  gameHud.classList.add("hidden");
  menuBtn.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  finalScoresSummary.replaceChildren();

  if (customResult?.outOfHearts) {
    const bestPlayer = gameMode === "multi" && p2Score > p1Score ? p2Name : p1Name;
    winnerAnnouncement.textContent = gameMode === "multi"
      ? `💔 The team ran out of hearts! Best hunter: ${bestPlayer}.`
      : `💔 Out of hearts, ${p1Name}! Great effort.`;
    if (gameMode === "single") {
      appendScoreSummary("Final Score", p1Score);
    } else {
      appendScoreSummary(p1Name, p1Score);
      appendScoreSummary(p2Name, p2Score);
    }
    appendSummaryDetail("Hearts", "0 remaining");
  } else if (customResult && customResult.bomb) {
    if (gameMode === "single") {
      winnerAnnouncement.textContent = "💥 BOOM! You lost";
      appendScoreSummary("Final Score", p1Score);
    } else {
      winnerAnnouncement.textContent = `🏆 Winner: ${customResult.winnerName}!`;
      appendScoreSummary(p1Name, p1Score);
      appendScoreSummary(p2Name, p2Score);
      appendSummaryDetail("💥 Bomb hit", `${customResult.loserName} touched the bomb`);
    }
  } else if (gameMode === "single") {
    winnerAnnouncement.textContent = `Great Job, ${p1Name}!`;
    appendScoreSummary("Final Score", p1Score);
    appendSummaryDetail("Level Reached", `Level ${level}`);
  } else {
    let winnerMsg = "🤝 It's a Tie!";
    if (p1Score > p2Score) winnerMsg = `🏆 Winner: ${p1Name}!`;
    else if (p2Score > p1Score) winnerMsg = `🏆 Winner: ${p2Name}!`;

    winnerAnnouncement.textContent = winnerMsg;
    appendScoreSummary(p1Name, p1Score);
    appendScoreSummary(p2Name, p2Score);
    appendSummaryDetail("Team Level Reached", `Level ${level}`);
  }

  const runStats = typeof finishedGame.getLeaderboardStats === "function"
    ? finishedGame.getLeaderboardStats()
    : {};

  const bestPlayer = gameMode === "multi" && p2Score > p1Score ? p2Name : p1Name;
  const bestScore = Math.max(p1Score, p2Score);
  const finalLevel = Number.isFinite(finishedGame.level) ? finishedGame.level : level;
  const currentRun = { player_name: bestPlayer, score: bestScore, level: finalLevel, ...runStats };
  const currentGameIndex = gameList.findIndex(game => game.id === finishedGame.id);
  const nextGame = gameList[(currentGameIndex + 1) % gameList.length];
  nextGameBtn.textContent = nextGame ? `▶ Next: ${nextGame.title}` : "▶ Next Game";

  const scoreSavePromise = saveGameScore(
    finishedGame,
    currentRun,
    gameMode,
    ratioSelect.value,
    sequenceToken
  );
  const sequenceCompleted = await playGameOverSequence(
    sequenceToken,
    finishedGame,
    bestScore,
    finalLevel
  );
  if (!sequenceCompleted || sequenceToken !== gameOverSequenceToken) return;

  isGameEnding = false;
  await scoreSavePromise;
}

function appendScoreSummary(label, score) {
  const total = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const line = document.createElement("div");
  const labelElement = document.createElement("strong");
  labelElement.textContent = `${label}:`;

  const counter = document.createElement("span");
  counter.className = "score-count";
  counter.dataset.target = String(total);
  counter.textContent = "0";
  counter.setAttribute("aria-hidden", "true");

  const accessibleScore = document.createElement("span");
  accessibleScore.className = "visually-hidden";
  accessibleScore.textContent = `${label}: ${total.toLocaleString()} points`;

  line.append(
    labelElement,
    document.createTextNode(" "),
    counter,
    document.createTextNode(" pts"),
    accessibleScore
  );
  finalScoresSummary.appendChild(line);
}

function appendSummaryDetail(label, value) {
  const line = document.createElement("div");
  const labelElement = document.createElement("strong");
  labelElement.textContent = `${label}:`;
  line.append(labelElement, document.createTextNode(` ${value}`));
  finalScoresSummary.appendChild(line);
}

function animateScoreCounters(duration) {
  const counters = [...finalScoresSummary.querySelectorAll(".score-count")];
  const targets = counters.map(counter => Number(counter.dataset.target));
  if (!counters.length) return Promise.resolve();

  if (duration <= 0) {
    counters.forEach((counter, index) => {
      counter.textContent = targets[index].toLocaleString();
    });
    return Promise.resolve();
  }

  return new Promise(resolve => {
    const startTime = performance.now();
    const animate = currentTime => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);

      counters.forEach((counter, index) => {
        counter.textContent = Math.round(targets[index] * easedProgress).toLocaleString();
      });

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        resolve();
      }
    };

    requestAnimationFrame(animate);
  });
}

function launchConfettiBlast() {
  const bounds = confettiLayer.getBoundingClientRect();
  const colors = ["#c2410c", "#fb923c", "#fbbf24", "#ffffff", "#1f2937"];

  for (let index = 0; index < 48; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 90 + Math.random() * 260;
    const size = 6 + Math.random() * 6;
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${bounds.width / 2}px`;
    piece.style.top = `${bounds.height * 0.22}px`;
    piece.style.setProperty("--confetti-color", colors[index % colors.length]);
    piece.style.setProperty("--confetti-size", `${size}px`);
    piece.style.setProperty("--confetti-height", `${size * 1.6}px`);
    piece.style.setProperty("--confetti-x", `${Math.cos(angle) * distance}px`);
    piece.style.setProperty("--confetti-y", `${Math.sin(angle) * distance + 120}px`);
    piece.style.setProperty("--confetti-rotation", `${Math.random() * 900 - 450}deg`);
    piece.style.animationDelay = `${Math.random() * 120}ms`;
    confettiLayer.appendChild(piece);
  }
}

async function playGameOverSequence(sequenceToken, finishedGame, bestScore, finishedLevel) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = duration => new Promise(resolve => setTimeout(resolve, duration));

  if (!reducedMotion) {
    floorContainer.classList.add("game-slow-motion");
    await wait(500);
  }
  if (sequenceToken !== gameOverSequenceToken) return false;

  floorContainer.classList.remove("game-slow-motion");
  gameoverOverlay.classList.remove("hidden");
  await animateScoreCounters(reducedMotion ? 0 : 850);
  if (sequenceToken !== gameOverSequenceToken) return false;

  if (!reducedMotion) {
    launchConfettiBlast();
    await wait(180);
  }
  if (sequenceToken !== gameOverSequenceToken) return false;

  window.SFX.celebration();
  if (!reducedMotion) await wait(650);
  if (sequenceToken !== gameOverSequenceToken) return false;

  achievementTitle.textContent = "Game Finisher";
  achievementDescription.textContent =
    `${finishedGame.title} · ${bestScore.toLocaleString()} pts · Level ${finishedLevel}`;
  achievementBadge.classList.remove("hidden");
  requestAnimationFrame(() => {
    if (sequenceToken === gameOverSequenceToken) {
      achievementBadge.classList.add("is-visible");
    }
  });
  if (!reducedMotion) await wait(400);
  if (sequenceToken !== gameOverSequenceToken) return false;

  gameoverActions.classList.remove("hidden");
  return true;
}

async function saveGameScore(finishedGame, currentRun, mode, aspectRatio, sequenceToken) {
  try {
    const res = await fetch(backendUrl("/api/score"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game_title: finishedGame.title,
        mode,
        player_name: currentRun.player_name,
        score: currentRun.score,
        level: currentRun.level,
        aspect_ratio: aspectRatio,
        coins: currentRun.coins || 0,
        xp: currentRun.xp || 0,
        highest_combo: currentRun.highest_combo || 0,
        time_played: currentRun.time_played || 0,
        accuracy: currentRun.accuracy || 0,
        levels_cleared: currentRun.levels_cleared || 0
      })
    });
    if (!res.ok) throw new Error(`Score save failed (${res.status})`);
    const data = await res.json();
    if (sequenceToken !== gameOverSequenceToken) return;
    leaderboardStatus.textContent = "";
    renderLeaderboard(data.leaderboards_by_game || {}, finishedGame.title, currentRun);
  } catch (error) {
    console.error("Could not save the score to the backend:", error);
    if (sequenceToken !== gameOverSequenceToken) return;
    leaderboardStatus.textContent =
      "Could not confirm the save. Your current run is shown below.";
    renderLeaderboard({}, finishedGame.title, currentRun);
  }
}

async function openLeaderboard() {
  leaderboardOverlay.classList.remove("hidden");
  closeLeaderboardBtn.focus();
  leaderboardStatus.textContent = "Loading scores...";
  leaderboardList.replaceChildren();

  try {
    const response = await fetch(backendUrl("/api/leaderboard/categories"));
    if (!response.ok) throw new Error(`Leaderboard request failed (${response.status})`);
    const data = await response.json();
    renderLeaderboard(data.leaderboards_by_game || {});
    leaderboardStatus.textContent = "";
  } catch (error) {
    console.error("Could not load the leaderboard:", error);
    leaderboardStatus.textContent = "Could not load scores. Close and reopen the leaderboard to retry.";
  }
}

function closeLeaderboard() {
  leaderboardOverlay.classList.add("hidden");
  leaderboardBtn.focus();
}

function renderLeaderboard(leaderboardsByGame, currentGameTitle = null, currentRun = null) {
  leaderboardList.replaceChildren();

  for (const game of Object.values(window.FLOOR_GAMES || {})) {
    const category = document.createElement("section");
    category.className = "leaderboard-category";
    category.dataset.gameId = game.id;
    category.tabIndex = 0;
    category.setAttribute("role", "button");
    category.setAttribute("aria-keyshortcuts", "Enter Space");

    const heading = document.createElement("h4");
    heading.id = `leaderboard-title-${game.id}`;
    heading.textContent = `${game.icon} ${game.title}`;
    category.setAttribute("aria-labelledby", heading.id);
    category.appendChild(heading);

    const uniqueScores = new Map();
    for (const score of leaderboardsByGame[game.title] || []) {
      uniqueScores.set(
        `${score.player_name}:${score.score}:${score.level}`,
        { ...score }
      );
    }
    const scores = [...uniqueScores.values()]
      .sort((a, b) => b.score - a.score || b.level - a.level)
      .slice(0, 3);
    if (currentRun && game.title === currentGameTitle) {
      const currentIndex = scores.findIndex(
        score =>
          score.player_name === currentRun.player_name &&
          score.score === currentRun.score &&
          score.level === currentRun.level
      );
      if (currentIndex >= 0) {
        scores[currentIndex].isCurrentRun = true;
      } else {
        scores.push({ ...currentRun, isCurrentRun: true });
      }
    }

    if (!scores.length) {
      const emptyState = document.createElement("p");
      emptyState.className = "leaderboard-empty";
      emptyState.id = `leaderboard-scores-${game.id}`;
      emptyState.textContent = "No scores yet";
      category.setAttribute("aria-describedby", emptyState.id);
      category.appendChild(emptyState);
    } else {
      const list = document.createElement("ol");
      list.id = `leaderboard-scores-${game.id}`;
      category.setAttribute("aria-describedby", list.id);
      for (const score of scores) {
        const row = document.createElement("li");
        if (score.isCurrentRun) row.classList.add("current-run");

        const player = document.createElement("span");
        player.textContent = `${score.player_name}${score.isCurrentRun ? " — Current run" : ""}`;
        const points = document.createElement("strong");
        points.textContent = `${score.score} pts · Lvl ${score.level}`;

        row.append(player, points);
        list.appendChild(row);
      }
      category.appendChild(list);
    }

    leaderboardList.appendChild(category);
  }
}

function openLeaderboardGame(category) {
  const gameId = category.dataset.gameId;
  if (!window.FLOOR_GAMES[gameId]) return;

  leaderboardOverlay.classList.add("hidden");
  openPlayerSetup(gameId);
  if (!setupOverlay.classList.contains("hidden")) modeSingleBtn.focus();
}

playAgainBtn.addEventListener("click", () => startActualGame(selectedGameId));
nextGameBtn.addEventListener("click", startNextGame);
gameoverMenuBtn.addEventListener("click", showLauncher);
leaderboardBtn.addEventListener("click", openLeaderboard);
closeLeaderboardBtn.addEventListener("click", closeLeaderboard);
leaderboardOverlay.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeLeaderboard();
  } else if (event.key === "Tab") {
    const categories = leaderboardList.querySelectorAll(".leaderboard-category");
    const lastCategory = categories[categories.length - 1];
    if (event.shiftKey && document.activeElement === closeLeaderboardBtn) {
      event.preventDefault();
      (lastCategory || closeLeaderboardBtn).focus();
    } else if (!event.shiftKey && document.activeElement === (lastCategory || closeLeaderboardBtn)) {
      event.preventDefault();
      closeLeaderboardBtn.focus();
    }
  }
});

leaderboardList.addEventListener("click", event => {
  const category = event.target.closest(".leaderboard-category");
  if (category) openLeaderboardGame(category);
});

leaderboardList.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const category = event.target.closest(".leaderboard-category");
  if (!category) return;
  event.preventDefault();
  openLeaderboardGame(category);
});

function startNextGame() {
  if (!gameList.length) {
    console.error("Could not start the next game because no games are registered.");
    return;
  }

  const currentGameIndex = currentGame
    ? gameList.findIndex(game => game.id === currentGame.id)
    : -1;
  const nextGame = gameList[(currentGameIndex + 1) % gameList.length];
  if (!nextGame) {
    console.error("Could not start the next game because no games are registered.");
    return;
  }

  selectedGameId = nextGame.id;
  if (nextGame.singlePlayerOnly && gameMode === "multi") {
    gameMode = "single";
    window.gameMode = "single";
    modeSingleBtn.classList.add("active");
    modeMultiBtn.classList.remove("active");
    p2InputGroup.classList.add("hidden");
  }

  startActualGame(nextGame.id);
}

function showLauncher() {
  setShellGameMode(false);
  clearLevelUpBanner();
  gameOverSequenceToken += 1;
  isGameEnding = false;
  resetGameOverSequence();
  isGameActive = false;
  clearInterval(timerInterval);
  if (currentGame && currentGame.stop) currentGame.stop();
  currentGame = null;
  launcherOverlay.classList.remove("hidden");
  setupOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  leaderboardOverlay.classList.add("hidden");
  gameHud.classList.add("hidden");
  menuBtn.classList.add("hidden");
  Object.keys(cardHoverTimers).forEach((k) => (cardHoverTimers[k] = 0));
}

menuBtn.addEventListener("click", showLauncher);

function setShellGameMode(active) {
  document.body.classList.toggle("game-active", active);
  renderLidarStatus(adminFloorConnected || (lidarConnected && !lidarSimulated));
  document.querySelector(".lidar-port-controls")?.classList.toggle("hidden", active);
  if (window.parent !== window) {
    window.parent.postMessage({ type: "mosen-game-mode", active }, window.location.origin);
    window.parent.postMessage({ type: "floor-touch-request-state" }, window.location.origin);
  }
}

// 5. Aspect Ratio (16:10 & 4:3)
function resizeCanvasToFullscreenStage() {
  if (!document.fullscreenElement) return;
  const bounds = floorContainer.getBoundingClientRect();
  const width = Math.round(bounds.width);
  const height = Math.round(bounds.height);
  if (width > 0 && height > 0) {
    canvas.width = width;
    canvas.height = height;
  }
}

function setAspectRatio(ratio) {
  floorContainer.classList.remove("ratio-16-10", "ratio-4-3");
  if (ratio === "4:3") {
    floorContainer.classList.add("ratio-4-3");
  } else {
    floorContainer.classList.add("ratio-16-10");
  }

  if (document.fullscreenElement) {
    resizeCanvasToFullscreenStage();
  } else if (ratio === "4:3") {
    canvas.width = 1200;
    canvas.height = 900;
  } else {
    canvas.width = 1440;
    canvas.height = 900;
  }
  currentGame?.setAspectRatio?.(ratio);
}

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("ratio") === "4:3") ratioSelect.value = "4:3";
setAspectRatio(ratioSelect.value);
ratioSelect.addEventListener("change", (e) => setAspectRatio(e.target.value));

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) {
    requestAnimationFrame(resizeCanvasToFullscreenStage);
  } else {
    setAspectRatio(ratioSelect.value);
  }
});
window.addEventListener("resize", resizeCanvasToFullscreenStage);

document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !document.body.classList.contains("game-active")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  showLauncher();
}, true);

// 6. LiDAR WebSocket Connection
function connectLidarBridge() {
  const wsUrl = backendUrl("/ws/lidar");
  wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(wsUrl);
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === "lidar_frame") {
      lidarSimulated = Boolean(data.simulated);
      if (lidarSimulated) {
        lidarConnected = false;
        lidarPoints = [];
        lidarBlobs = [];
        lidarRawBlobs = [];
        const adminLive = adminFloorConnected;
        renderLidarStatus(adminLive);
        return;
      }

      lidarConnected = true;
      renderLidarStatus(true);
      lidarPoints = data.points || [];
      lidarBlobs = data.blobs || [];
      lidarRawBlobs = data.raw_blobs || [];
    }
  };
  ws.onclose = () => {
    lidarConnected = false;
    lidarSimulated = false;
    lidarPoints = [];
    lidarBlobs = [];
    lidarRawBlobs = [];
    const adminLive = adminFloorConnected;
    renderLidarStatus(adminLive);
    setTimeout(connectLidarBridge, 3000);
  };
  ws.onerror = () => ws.close();
}
lidarStatus.textContent = "LiDAR: Checking…";
lidarStatus.classList.remove("connected");
if (backendBaseUrl || !window.location.hostname.endsWith(".github.io")) {
  connectLidarBridge();
}

// 7. Floor calibration is handled in the password-protected Admin tab.

// 8. Mouse & Multi-Touch Input
function updatePointerFromEvent(e) {
  if (isGameActive && hasPhysicalLidarInput()) { pointerPoints = []; return; }
  const rect = floorContainer.getBoundingClientRect();
  const points = [];
  if (e.touches) {
    for (let i = 0; i < e.touches.length; i++) {
      points.push({
        x: (e.touches[i].clientX - rect.left) / rect.width,
        y: (e.touches[i].clientY - rect.top) / rect.height
      });
    }
  } else {
    points.push({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    });
  }
  pointerPoints = points;
}

floorContainer.addEventListener("mousemove", updatePointerFromEvent);
floorContainer.addEventListener("mousedown", (e) => {
  window.SFX.init();
  updatePointerFromEvent(e);
});
floorContainer.addEventListener("mouseleave", () => (pointerPoints = []));
function isLauncherTouch(event) {
  return !launcherOverlay.classList.contains("hidden") &&
    launcherOverlay.contains(event.target);
}

floorContainer.addEventListener("touchstart", (e) => {
  window.SFX.init();
  if (isLauncherTouch(e)) return;
  e.preventDefault();
  updatePointerFromEvent(e);
}, { passive: false });
floorContainer.addEventListener("touchmove", (e) => {
  if (isLauncherTouch(e)) return;
  e.preventDefault();
  updatePointerFromEvent(e);
}, { passive: false });
floorContainer.addEventListener("touchend", () => (pointerPoints = []));

// 9. Keep mapped LiDAR touches available in the game library. A foot held
// over a card fills its progress bar, then opens the original player setup.
function checkLauncherFootSelection(inputs) {
  const stageRect = floorContainer.getBoundingClientRect();
  if (!stageRect.width || !stageRect.height) return;
  const cards = document.querySelectorAll(".game-card");
  const feet = adminFloorConnected || adminFloorPoints.length ? adminFloorPoints : lidarConnected && !lidarSimulated ? inputs : [];
  const hitRadius = adminFloorHitRadiusPx / 1000;

  cards.forEach(card => {
    const id = card.dataset.gameId;
    const rect = card.getBoundingClientRect();
    const minX = (rect.left - stageRect.left) / stageRect.width;
    const maxX = (rect.right - stageRect.left) / stageRect.width;
    const minY = (rect.top - stageRect.top) / stageRect.height;
    const maxY = (rect.bottom - stageRect.top) / stageRect.height;
    const footInside = feet.some(point =>
      point.x >= minX - hitRadius && point.x <= maxX + hitRadius &&
      point.y >= minY - hitRadius && point.y <= maxY + hitRadius
    );

    if (footInside) {
      card.classList.add("foot-hover");
      cardHoverTimers[id] = Math.min(100, (cardHoverTimers[id] || 0) + 1.5);
      if (cardHoverTimers[id] >= 100) openPlayerSetup(id);
    } else {
      card.classList.remove("foot-hover");
      cardHoverTimers[id] = Math.max(0, (cardHoverTimers[id] || 0) - 2);
    }
    const bar = document.getElementById(`prog-${id}`);
    if (bar) bar.style.width = `${cardHoverTimers[id]}%`;
  });
}
window.FLOOR_GAMES_UI = window.FLOOR_GAMES_UI || {};
window.FLOOR_GAMES_UI.startNextGame = startNextGame;
window.FLOOR_GAMES_UI.getNextGameTitle = () => {
  if (!gameList.length) return null;
  const currentGameIndex = currentGame
    ? gameList.findIndex(game => game.id === currentGame.id)
    : -1;
  return gameList[(currentGameIndex + 1) % gameList.length]?.title || null;
};
window.FLOOR_GAMES_UI.drawDisplayText = (context, text, x, y, size, color, glow = false) => {
  const normalizedColor = color.length === 4
    ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
    : color;
  const mixColor = amount => `#${[1, 3, 5].map(index => {
    const channel = parseInt(normalizedColor.slice(index, index + 2), 16);
    return Math.round(channel + (255 - channel) * amount).toString(16).padStart(2, "0");
  }).join("")}`;
  const shadeColor = amount => `#${[1, 3, 5].map(index => {
    const channel = parseInt(normalizedColor.slice(index, index + 2), 16);
    return Math.round(channel * (1 - amount)).toString(16).padStart(2, "0");
  }).join("")}`;
  context.save();
  context.font = `${size}px "Luckiest Guy", "Bangers", Impact, "Arial Black", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.fillStyle = "#14042b";
  for (let depth = size * 0.09; depth > 0; depth -= 1.5) {
    context.fillText(text, x, y + depth);
  }
  context.shadowColor = normalizedColor;
  context.shadowBlur = glow ? size * 0.4 : 0;
  context.lineWidth = size * 0.2;
  context.strokeStyle = "#14042b";
  context.strokeText(text, x, y);
  context.shadowBlur = 0;
  const gradient = context.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
  gradient.addColorStop(0, mixColor(0.75));
  gradient.addColorStop(0.5, normalizedColor);
  gradient.addColorStop(1, shadeColor(0.35));
  context.fillStyle = gradient;
  context.fillText(text, x, y);
  context.restore();
};

function drawInteractiveGameBackground(gameId) {
  const palettes = {
    road_racing: ["#193b22", "#2f7040", "rgba(255, 190, 90, 0.26)", "#ffd08a"],
    dragon_dash: ["#04101c", "#0b0a2e", "rgba(255, 145, 0, 0.3)", "#ffab40"],
    find_me: ["#5588d6", "#1f4e86", "rgba(126, 82, 232, 0.32)", "#d6ef56"],
    puzzle_muzzle: ["#0d0e34", "#3c1a7a", "rgba(40, 220, 255, 0.3)", "#ffd63c"],
    spot_the_difference: ["#10203d", "#334155", "rgba(251, 191, 36, 0.3)", "#fde68a"],
    laser_dodge: ["#160d24", "#32152b", "rgba(248, 113, 113, 0.3)", "#fca5a5"],
    football_kick: ["#12412f", "#176444", "rgba(74, 222, 128, 0.3)", "#bbf7d0"],
    star_collector: ["#08091e", "#22123f", "rgba(192, 132, 252, 0.32)", "#e9d5ff"],
    tomato_cutter: ["#2a1309", "#5c2112", "rgba(251, 146, 60, 0.28)", "#fdba74"],
    ocean_rescue: ["#06445d", "#031b31", "rgba(81, 227, 231, 0.3)", "#a5f3fc"]
  };
  const palette = palettes[gameId] || palettes.road_racing;
  const time = performance.now() / 1000;
  const background = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  background.addColorStop(0, palette[0]);
  background.addColorStop(1, palette[1]);

  ctx.save();
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (gameId === "star_collector") {
    for (let i = 0; i < 56; i++) {
      const x = ((i * 73 + 19) % 997) / 997 * canvas.width;
      const y = ((i * 137 + 31) % 991) / 991 * canvas.height;
      ctx.globalAlpha = 0.25 + (Math.sin(time * 2 + i) + 1) * 0.2;
      ctx.fillStyle = gameId === "star_collector" ? "#e9d5ff" : "#c4b5fd";
      ctx.fillRect(x, y, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
    }
    ctx.globalAlpha = 1;
  } else if (gameId === "laser_dodge") {
    ctx.strokeStyle = "rgba(251, 113, 133, 0.09)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  } else if (gameId === "football_kick") {
    const grass = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grass.addColorStop(0, "#1e7a43");
    grass.addColorStop(0.45, "#249d54");
    grass.addColorStop(1, "#176839");
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const stripeWidth = canvas.width / 14;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(150, 255, 175, 0.10)" : "rgba(5, 74, 34, 0.10)";
      ctx.fillRect(i * stripeWidth, 0, stripeWidth, canvas.height);
    }

    for (let i = 0; i < 480; i++) {
      const gx = (i * 97 + 43) % canvas.width;
      const gy = (i * 193 + 61) % canvas.height;
      ctx.globalAlpha = 0.10 + (i % 3) * 0.035;
      ctx.fillStyle = i % 2 ? "#b6f2a3" : "#063d20";
      ctx.fillRect(gx, gy, 2, 5 + (i % 5));
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.shadowColor = "rgba(0, 30, 12, 0.45)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.strokeStyle = "rgba(245, 255, 248, 0.92)";
    ctx.lineWidth = 5;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    ctx.restore();

    ctx.strokeStyle = "rgba(245, 255, 248, 0.86)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 28);
    ctx.lineTo(canvas.width / 2, canvas.height - 28);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 7, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fill();

    const boxW = canvas.width * 0.15;
    const boxH = canvas.height * 0.58;
    ctx.strokeRect(28, (canvas.height - boxH) / 2, boxW, boxH);
    ctx.strokeRect(canvas.width - 28 - boxW, (canvas.height - boxH) / 2, boxW, boxH);

    ctx.strokeStyle = "rgba(255,255,255,0.42)";
    ctx.lineWidth = 1.5;
    for (let x = 28; x < canvas.width - 28; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 28);
      ctx.lineTo(x, canvas.height - 28);
      ctx.stroke();
    }
    for (let y = 28; y < canvas.height - 28; y += 32) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(canvas.width - 28, y);
      ctx.stroke();
    }
  } else if (gameId === "tomato_cutter") {
    const plankHeight = canvas.height / 10;
    for (let row = 0; row < 10; row++) {
      const y = row * plankHeight;
      ctx.fillStyle = row % 2 === 0 ? "#c88a45" : "#bd8040";
      ctx.fillRect(0, y, canvas.width, plankHeight);

      ctx.strokeStyle = "rgba(92, 48, 20, 0.25)";
      ctx.lineWidth = 2;

      const offset = row % 2 === 0 ? 0 : canvas.width * 0.34;
      for (let seam = offset; seam < canvas.width; seam += canvas.width * 0.34) {
        ctx.beginPath();
        ctx.moveTo(seam, y);
        ctx.lineTo(seam, y + plankHeight);
        ctx.stroke();
      }

      for (let grain = 0; grain < 6; grain++) {
        const grainY = y + 9 + grain * (plankHeight - 18) / 5;
        const wave = ((row + grain) % 2 ? 1 : -1) * (2 + grain % 3);
        ctx.strokeStyle = grain % 2 === 0
          ? "rgba(91, 48, 22, 0.24)"
          : "rgba(255, 218, 160, 0.20)";
        ctx.lineWidth = grain % 3 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(0, grainY);
        ctx.bezierCurveTo(
          canvas.width * 0.28, grainY + wave,
          canvas.width * 0.68, grainY - wave,
          canvas.width, grainY + wave * 0.4
        );
        ctx.stroke();
      }

      if (row % 2 === 1) {
        const knotX = canvas.width * (0.18 + (row % 4) * 0.19);
        const knotY = y + plankHeight * 0.52;
        ctx.strokeStyle = "rgba(91, 48, 22, 0.28)";
        ctx.lineWidth = 1.5;
        for (let ring = 0; ring < 3; ring++) {
          ctx.beginPath();
          ctx.ellipse(knotX, knotY, 8 + ring * 5, 3 + ring * 2, -0.12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  const effectPoints = pointerPoints.slice(0, 4);
  const lidarEffects = Math.min(8, lidarPoints.length);
  for (let i = 0; i < lidarEffects; i++) {
    const index = lidarEffects === 1 ? 0 : Math.floor(i * (lidarPoints.length - 1) / (lidarEffects - 1));
    effectPoints.push(lidarPoints[index]);
  }

  for (let i = 0; i < effectPoints.length; i++) {
    const point = effectPoints[i];
    const x = point.x * canvas.width;
    const y = point.y * canvas.height;
    const radius = Math.min(canvas.width, canvas.height) * 0.17;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, palette[2]);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = palette[3];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 18 + ((time * 34 + i * 11) % 42), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// 10. Main Render Loop
function mainLoop() {
  if (isGameEnding) {
    requestAnimationFrame(mainLoop);
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Mapped contacts are authoritative even if the connection flag briefly
  // arrives out of order while the Admin frame is reconnecting.
  const gameLidarBlobs = adminFloorConnected || adminFloorPoints.length
    ? adminFloorPoints
    : lidarConnected && !lidarSimulated ? lidarBlobs : [];
  const hitRadius = adminFloorHitRadiusPx / 1000;
  const lidarGameInputs = gameLidarBlobs.map(point => ({ ...point, hitRadius }));
  const pointerGameInputs = pointerPoints.map(point => ({ ...point, hitRadius }));
  const activeInputs = hasPhysicalLidarInput() ? lidarGameInputs : [...lidarGameInputs, ...pointerGameInputs];
  floorDiagnostic.activeInputs = activeInputs.length;
  updateFloorDiagnosticPanel();

  if (isGameActive && currentGame) {
    if (
      currentGame.id !== "dragon_dash" &&
      currentGame.id !== "road_racing" &&
      currentGame.id !== "ocean_rescue" &&
      currentGame.id !== "find_me" &&
      currentGame.id !== "puzzle_muzzle" &&
      currentGame.id !== "spot_the_difference" &&
      currentGame.id !== "lily_tic_tac_toe"
    ) {
      drawInteractiveGameBackground(currentGame.id);
    }

    if (gameMode === "multi" && currentGame.id !== "road_racing" && currentGame.id !== "lily_tic_tac_toe") {
      ctx.save();
      ctx.setLineDash([16, 12]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.stroke();
      ctx.restore();
    }

    currentGame.update(
      ctx,
      canvas.width,
      canvas.height,
      activeInputs,
      handleScore,
      level,
      endGame,
      { lidarBlobs: lidarGameInputs, pointerPoints: pointerGameInputs }
    );
  } else if (!currentGame && setupOverlay.classList.contains("hidden")) {
    checkLauncherFootSelection(gameLidarBlobs);
  }

  const cursorInputs = currentGame?.id === "spot_the_difference" ? activeInputs.slice(0, 1) : activeInputs;
  for (const p of cursorInputs) {
    const px = p.x * canvas.width;
    const py = p.y * canvas.height;
    const isP2 = gameMode === "multi" && p.x >= 0.5;
    const player2Color = "#f472b6";

    ctx.beginPath();
    ctx.arc(px, py, Math.max(6, p.hitRadius * Math.min(canvas.width, canvas.height)), 0, Math.PI * 2);
    ctx.strokeStyle = isP2 ? player2Color : "#38bdf8";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  requestAnimationFrame(mainLoop);
}

mainLoop();
