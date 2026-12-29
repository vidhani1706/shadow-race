const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const mainMenu = document.getElementById('mainMenu');
const gameHud = document.getElementById('gameHud');
const howToPlayModal = document.getElementById('howToPlayModal');
const gameOverModal = document.getElementById('gameOverModal');
const levelCompleteModal = document.getElementById('levelCompleteModal');
const playBtn = document.getElementById('playBtn');
const howToPlayBtn = document.getElementById('howToPlayBtn');
const closeHowToPlayBtn = document.getElementById('closeHowToPlayBtn');
const restartBtn = document.getElementById('restartBtn');
const muteBtn = document.getElementById('muteBtn');
const menuReturnBtn = document.getElementById('menuReturnBtn');
const playAgainBtn = document.getElementById('playAgainBtn');
const gameOverMenuBtn = document.getElementById('gameOverMenuBtn');
const nextLevelBtn = document.getElementById('nextLevelBtn');
const completePlayAgainBtn = document.getElementById('completePlayAgainBtn');
const levelCompleteMenuBtn = document.getElementById('levelCompleteMenuBtn');
const levelCompleteTitle = document.getElementById('levelCompleteTitle');
const bestScoreValue = document.getElementById('bestScoreValue');
const finalScoreValue = document.getElementById('finalScoreValue');
const gameOverBestScoreValue = document.getElementById('gameOverBestScoreValue');
const completeTimeValue = document.getElementById('completeTimeValue');
const completeScoreValue = document.getElementById('completeScoreValue');
const completeBestScoreValue = document.getElementById('completeBestScoreValue');
const currentScoreEl = document.getElementById('currentScore');
const hudLevelEl = document.getElementById('hudLevel');
const hudStatusEl = document.getElementById('hudStatus');
const hudObjectiveEl = document.getElementById('hudObjective');
const hudTimerEl = document.getElementById('hudTimer');
const hudSpeedEl = document.getElementById('hudSpeed');
const tutorialBanner = document.getElementById('tutorialBanner');
const tutorialStepBadge = document.getElementById('tutorialStepBadge');
const tutorialText = document.getElementById('tutorialText');
const levelButtons = document.querySelectorAll('.level-btn');

const ARENA_PADDING = 44;
const GRID_SIZE = 60;
const BEST_SCORE_KEY = 'shadowRaceBestScore';
const MAX_TRAIL_POINTS = 140;
const TRAIL_MIN_DIST = 10;
const SAFE_TRAIL_TAIL = 14;
const TRAIL_COLLISION_RADIUS = 14;
const TRAIL_WARNING_RADIUS = 70;

const LEVELS = {
  1: {
    name: 'SHADOW TRAINING',
    speed: 330,
    accent: '#38bdf8',
    streakSpeed: 240,
    arenaPadding: 44,
    warmupSeconds: 3.5,
    survivalGoal: 30,
    hasObstacles: false,
  },
  2: {
    name: 'SHADOW CHALLENGE',
    speed: 420,
    accent: '#a855f7',
    streakSpeed: 360,
    arenaPadding: 84,
    warmupSeconds: 1.5,
    survivalGoal: 45,
    hasObstacles: true,
  },
  3: {
    name: 'HYPER VOID',
    speed: 520,
    accent: '#22d3ee',
    streakSpeed: 500,
    arenaPadding: 64,
    warmupSeconds: 1.0,
    survivalGoal: 0,
    hasObstacles: true,
  },
};

const keys = new Set();

const state = {
  mode: 'MENU', // 'MENU' | 'PLAYING' | 'GAME_OVER'
  selectedLevel: 1,
  score: 0,
  runTime: 0,
  tutorialStep: 0,
  tutorialTimer: 0,
  shakeTime: 0,
  shakeIntensity: 0,
  isMuted: localStorage.getItem('shadowRaceMuted') === 'true',
  bestScore: Number(localStorage.getItem(BEST_SCORE_KEY) || 0),
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: window.devicePixelRatio || 1,
  time: 0,
};

const player = {
  x: window.innerWidth * 0.5,
  y: window.innerHeight * 0.5,
  width: 52,
  height: 28,
  speed: 0,
  vx: 0,
  vy: 0,
  maxSpeed: LEVELS[1].speed,
  maxReverseSpeed: -190,
  acceleration: 560,
  brakeDeceleration: 820,
  reverseAcceleration: 340,
  friction: 240,
  grip: 8.5,
  angle: 0,
  turnSpeed: 3.6,
};

const shadowTrail = [];
const particles = [];
let audioCtx = null;
let masterGain = null;
let engineOsc = null;
let engineGain = null;
let musicInterval = null;
let musicStep = 0;

function ensureAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = state.isMuted ? 0 : 0.7;
      masterGain.connect(audioCtx.destination);

      // Continuous engine oscillator
      engineOsc = audioCtx.createOscillator();
      engineGain = audioCtx.createGain();
      engineOsc.type = 'triangle';
      engineOsc.frequency.value = 55;
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function updateMuteUI() {
  muteBtn.textContent = state.isMuted ? 'MUTED' : 'SOUND: ON';
  if (masterGain && audioCtx) {
    masterGain.gain.setValueAtTime(state.isMuted ? 0 : 0.7, audioCtx.currentTime);
  }
}

function playSound(freqStart, freqEnd, duration, type = 'sawtooth', gainPeak = 0.18) {
  ensureAudio();
  if (!audioCtx || !masterGain) {
    return;
  }
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

  gain.gain.setValueAtTime(gainPeak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + duration);
}

function playUiClick() {
  playSound(620, 880, 0.06, 'sine', 0.1);
}

function playVictorySound() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    setTimeout(() => playSound(freq, freq * 1.02, 0.18, 'triangle', 0.16), idx * 95);
  });
}

function startMusic() {
  ensureAudio();
  if (musicInterval) {
    return;
  }
  const bassline = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
  musicInterval = setInterval(() => {
    if (state.mode === 'PLAYING' && !state.isMuted) {
      const freq = bassline[musicStep % bassline.length];
      playSound(freq, freq * 0.98, 0.14, 'sawtooth', 0.055);
      musicStep += 1;
    }
  }, 190);
}

function stopEngineSound() {
  if (engineGain && audioCtx) {
    engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
  }
}

function spawnParticles(x, y, color, count = 24) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 240;
    const life = 0.35 + Math.random() * 0.4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      color,
      size: 2 + Math.random() * 3.5,
    });
  }
}

function triggerShake(intensity, duration) {
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
  state.shakeTime = Math.max(state.shakeTime, duration);
}

const speedStreaks = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 97) % window.innerWidth,
  y: (i * 53) % window.innerHeight,
  length: 40 + (i % 5) * 24,
  alpha: 0.12 + (i % 4) * 0.08,
}));

bestScoreValue.textContent = String(state.bestScore);

function resizeCanvas() {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  state.dpr = window.devicePixelRatio || 1;

  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  clampPlayerToArena();

  // Interactive tutorial progression (Level 1)
  if (state.selectedLevel === 1 && state.tutorialStep < TUTORIAL_STEPS.length) {
    state.tutorialTimer += dt;
    if (state.tutorialStep === 0 && player.speed > 80) {
      state.tutorialStep = 1;
      state.tutorialTimer = 0;
      updateTutorialUI();
    } else if (state.tutorialStep === 1 && Math.abs(player.angle) > 0.25) {
      state.tutorialStep = 2;
      state.tutorialTimer = 0;
      updateTutorialUI();
    } else if (state.tutorialStep === 2 && shadowTrail.length >= 25) {
      state.tutorialStep = 3;
      state.tutorialTimer = 0;
      updateTutorialUI();
    } else if (state.tutorialStep === 3 && state.tutorialTimer >= 3.5) {
      state.tutorialStep = 4;
      updateTutorialUI();
    }
  }
}

const TUTORIAL_STEPS = [
  { badge: 'STEP 1/4', text: 'Accelerate: Hold W or ↑ to move forward.' },
  { badge: 'STEP 2/4', text: 'Turn: Press A / D or ← / → to steer smoothly.' },
  { badge: 'STEP 3/4', text: 'Shadow Trail: Keep driving to generate your glowing trail.' },
  { badge: 'STEP 4/4', text: 'Avoidance: Stay clear of the red danger trail!' },
];

function updateTutorialUI() {
  if (state.selectedLevel !== 1 || state.tutorialStep >= TUTORIAL_STEPS.length) {
    tutorialBanner.classList.add('hidden');
    return;
  }
  const step = TUTORIAL_STEPS[state.tutorialStep];
  tutorialStepBadge.textContent = step.badge;
  tutorialText.textContent = step.text;
  tutorialBanner.classList.remove('hidden');
}
function getArenaBounds() {
  const padding = LEVELS[state.selectedLevel].arenaPadding || ARENA_PADDING;
  return {
    left: padding,
    top: padding,
    right: state.width - padding,
    bottom: state.height - padding,
    width: Math.max(0, state.width - padding * 2),
    height: Math.max(0, state.height - padding * 2),
  };
}

function getArenaObstacles(arena) {
  if (!LEVELS[state.selectedLevel].hasObstacles) {
    return [];
  }
  const size = 46;
  const cx = arena.left + arena.width / 2;
  const cy = arena.top + arena.height / 2;
  const offsetX = Math.min(200, arena.width * 0.24);
  const offsetY = Math.min(130, arena.height * 0.24);

  return [
    { x: cx - offsetX - size / 2, y: cy - offsetY - size / 2, width: size, height: size },
    { x: cx + offsetX - size / 2, y: cy - offsetY - size / 2, width: size, height: size },
    { x: cx - offsetX - size / 2, y: cy + offsetY - size / 2, width: size, height: size },
    { x: cx + offsetX - size / 2, y: cy + offsetY - size / 2, width: size, height: size },
  ];
}

function getMovingHazards(arena, time) {
  if (!LEVELS[state.selectedLevel].hasObstacles) {
    return [];
  }
  const cx = arena.left + arena.width / 2;
  const cy = arena.top + arena.height / 2;
  const spanX = arena.width * 0.34;
  const spanY = arena.height * 0.32;
  const speed = state.selectedLevel === 3 ? 2.1 : 1.5;

  return [
    // Horizontal sweeper
    {
      x: cx + Math.sin(time * speed) * spanX,
      y: cy - spanY * 0.85,
      radius: 15,
      pathStart: { x: cx - spanX, y: cy - spanY * 0.85 },
      pathEnd: { x: cx + spanX, y: cy - spanY * 0.85 },
    },
    // Vertical sweeper
    {
      x: cx + spanX * 0.85,
      y: cy + Math.cos(time * speed * 1.15) * spanY,
      radius: 15,
      pathStart: { x: cx + spanX * 0.85, y: cy - spanY },
      pathEnd: { x: cx + spanX * 0.85, y: cy + spanY },
    },
  ];
}

function clampPlayerToArena() {
  const arena = getArenaBounds();
  const halfW = player.width / 2;
  const halfH = player.height / 2;

  const minX = arena.left + halfW + 8;
  const maxX = arena.right - halfW - 8;
  const minY = arena.top + halfH + 8;
  const maxY = arena.bottom - halfH - 8;

  let hitWall = false;
  if (player.x < minX) {
    player.x = minX;
    player.vx = Math.max(0, player.vx);
    player.speed *= 0.6;
    hitWall = true;
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = Math.min(0, player.vx);
    player.speed *= 0.6;
    hitWall = true;
  }

  if (player.y < minY) {
    player.y = minY;
    player.vy = Math.max(0, player.vy);
    player.speed *= 0.6;
    hitWall = true;
  } else if (player.y > maxY) {
    player.y = maxY;
    player.vy = Math.min(0, player.vy);
    player.speed *= 0.6;
    hitWall = true;
  }

  if (hitWall && state.mode === 'PLAYING') {
    spawnParticles(player.x, player.y, LEVELS[state.selectedLevel].accent, 10);
    triggerShake(5, 0.14);
    playSound(180, 70, 0.12, 'triangle', 0.12);
  }
}

function startGame() {
  const levelConfig = LEVELS[state.selectedLevel];
  state.mode = 'PLAYING';
  state.score = 0;
  state.runTime = 0;
  state.tutorialStep = 0;
  state.tutorialTimer = 0;
  state.shakeTime = 0;
  state.shakeIntensity = 0;
  particles.length = 0;
  keys.clear();
  updateTutorialUI();
  player.x = state.width * 0.5;
  player.y = state.height * 0.5;
  player.angle = 0;
  player.speed = 0;
  player.vx = 0;
  player.vy = 0;
  player.maxSpeed = levelConfig.speed;
  shadowTrail.length = 0;
  shadowTrail.push({ x: player.x, y: player.y, angle: player.angle });

  hudLevelEl.textContent = `LEVEL ${state.selectedLevel}: ${levelConfig.name}`;
  hudObjectiveEl.textContent =
    levelConfig.survivalGoal > 0 ? `GOAL: SURVIVE ${levelConfig.survivalGoal}s` : 'GOAL: ENDLESS';
  hudStatusEl.textContent = 'WARM-UP';
  hudStatusEl.className = 'hud-badge status-active';
  hudTimerEl.textContent = '0.0s';
  hudSpeedEl.textContent = '0';
  currentScoreEl.textContent = '0';

  mainMenu.classList.add('hidden');
  howToPlayModal.classList.add('hidden');
  gameOverModal.classList.add('hidden');
  levelCompleteModal.classList.add('hidden');
  gameHud.classList.remove('hidden');
  startMusic();
}

function triggerLevelComplete() {
  state.mode = 'LEVEL_COMPLETE';
  keys.clear();
  stopEngineSound();
  playVictorySound();

  // Award level completion bonus
  const completionBonus = 250 * state.selectedLevel;
  state.score += completionBonus;
  const finalScore = Math.floor(state.score);
  currentScoreEl.textContent = String(finalScore);

  if (finalScore > state.bestScore) {
    state.bestScore = finalScore;
    bestScoreValue.textContent = String(state.bestScore);
    localStorage.setItem(BEST_SCORE_KEY, String(state.bestScore));
  }

  levelCompleteTitle.textContent = `LEVEL ${state.selectedLevel} COMPLETED`;
  if (state.selectedLevel < 3) {
    nextLevelBtn.textContent = `PROCEED TO LEVEL ${state.selectedLevel + 1}`;
    nextLevelBtn.classList.remove('hidden');
  } else {
    nextLevelBtn.classList.add('hidden');
  }

  completeTimeValue.textContent = `${state.runTime.toFixed(1)}s`;
  completeScoreValue.textContent = String(finalScore);
  completeBestScoreValue.textContent = String(state.bestScore);
  gameHud.classList.add('hidden');
  tutorialBanner.classList.add('hidden');
  levelCompleteModal.classList.remove('hidden');
}

function triggerGameOver() {
  state.mode = 'GAME_OVER';
  keys.clear();
  stopEngineSound();
  spawnParticles(player.x, player.y, '#f43f5e', 36);
  triggerShake(14, 0.4);
  playSound(240, 45, 0.42, 'sawtooth', 0.24);
  finalScoreValue.textContent = String(Math.floor(state.score));
  gameOverBestScoreValue.textContent = String(state.bestScore);
  gameHud.classList.add('hidden');
  tutorialBanner.classList.add('hidden');
  gameOverModal.classList.remove('hidden');
}

function returnToMenu() {
  state.mode = 'MENU';
  keys.clear();
  stopEngineSound();
  gameHud.classList.add('hidden');
  tutorialBanner.classList.add('hidden');
  gameOverModal.classList.add('hidden');
  levelCompleteModal.classList.add('hidden');
  mainMenu.classList.remove('hidden');
}

// Menu & Modal Event Listeners
updateMuteUI();

muteBtn.addEventListener('click', () => {
  state.isMuted = !state.isMuted;
  localStorage.setItem('shadowRaceMuted', String(state.isMuted));
  updateMuteUI();
  if (!state.isMuted) {
    playUiClick();
  }
});

document.querySelectorAll('button').forEach((btn) => {
  if (btn.id !== 'muteBtn') {
    btn.addEventListener('click', playUiClick);
  }
});

levelButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    levelButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.selectedLevel = Number(btn.dataset.level);
  });
});

playBtn.addEventListener('click', startGame);
playAgainBtn.addEventListener('click', startGame);
completePlayAgainBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
menuReturnBtn.addEventListener('click', returnToMenu);
gameOverMenuBtn.addEventListener('click', returnToMenu);
levelCompleteMenuBtn.addEventListener('click', returnToMenu);

nextLevelBtn.addEventListener('click', () => {
  const nextLevel = Math.min(3, state.selectedLevel + 1);
  state.selectedLevel = nextLevel;
  levelButtons.forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.level) === nextLevel);
  });
  startGame();
});

howToPlayBtn.addEventListener('click', () => {
  howToPlayModal.classList.remove('hidden');
});

closeHowToPlayBtn.addEventListener('click', () => {
  howToPlayModal.classList.add('hidden');
});

window.addEventListener('resize', resizeCanvas);

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.mode === 'PLAYING') {
    returnToMenu();
    return;
  }
  if ((event.key === 'Enter' || event.key === ' ') && state.mode !== 'PLAYING') {
    if (!howToPlayModal.classList.contains('hidden')) {
      howToPlayModal.classList.add('hidden');
      return;
    }
    event.preventDefault();
    startGame();
    return;
  }
  keys.add(event.key.toLowerCase());
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

function update(dt) {
  state.time += dt;
  const levelConfig = LEVELS[state.selectedLevel];

  // Animate futuristic background speed streaks
  for (const streak of speedStreaks) {
    streak.x -= levelConfig.streakSpeed * dt;
    if (streak.x + streak.length < 0) {
      streak.x = state.width + streak.length;
      streak.y = Math.random() * state.height;
    }
  }

  // Update particles & screen shake
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
  if (state.shakeTime > 0) {
    state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.shakeTime === 0) {
      state.shakeIntensity = 0;
    }
  }

  if (state.mode !== 'PLAYING') {
    return;
  }

  state.runTime += dt;
  hudTimerEl.textContent = `${state.runTime.toFixed(1)}s`;
  hudSpeedEl.textContent = `${Math.round(Math.abs(player.speed))}`;

  if (engineOsc && engineGain && audioCtx) {
    const speedNorm = Math.min(1, Math.abs(player.speed) / player.maxSpeed);
    engineOsc.frequency.setTargetAtTime(55 + speedNorm * 115, audioCtx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.02 + speedNorm * 0.05, audioCtx.currentTime, 0.05);
  }

  if (state.runTime < levelConfig.warmupSeconds) {
    const remaining = Math.max(0, levelConfig.warmupSeconds - state.runTime);
    hudStatusEl.textContent = `WARM-UP ${remaining.toFixed(1)}s`;
    hudStatusEl.className = 'hud-badge status-active';
  } else if (getMinDangerDistance() < TRAIL_WARNING_RADIUS) {
    hudStatusEl.textContent = 'DANGER!';
    hudStatusEl.className = 'hud-badge status-warning';
  } else {
    hudStatusEl.textContent = 'ACTIVE';
    hudStatusEl.className = 'hud-badge status-active';
  }

  if (levelConfig.survivalGoal > 0 && state.runTime >= levelConfig.survivalGoal) {
    hudObjectiveEl.textContent = 'COMPLETE!';
    triggerLevelComplete();
    return;
  }

  const accelerate = keys.has('arrowup') || keys.has('w');
  const reverse = keys.has('arrowdown') || keys.has('s');
  const turnLeft = keys.has('arrowleft') || keys.has('a');
  const turnRight = keys.has('arrowright') || keys.has('d');

  // Acceleration, braking, reverse, and natural friction
  if (accelerate) {
    player.speed = Math.min(player.maxSpeed, player.speed + player.acceleration * dt);
  } else if (reverse) {
    if (player.speed > 15) {
      player.speed = Math.max(0, player.speed - player.brakeDeceleration * dt);
    } else {
      player.speed = Math.max(player.maxReverseSpeed, player.speed - player.reverseAcceleration * dt);
    }
  } else {
    if (player.speed > 0) {
      player.speed = Math.max(0, player.speed - player.friction * dt);
    } else if (player.speed < 0) {
      player.speed = Math.min(0, player.speed + player.friction * dt);
    }
  }

  // Speed-sensitive smooth turning
  const turnInput = (turnRight ? 1 : 0) - (turnLeft ? 1 : 0);
  if (turnInput !== 0) {
    const speedRatio = Math.min(1, Math.abs(player.speed) / (player.maxSpeed * 0.35));
    const turnSensitivity = 0.35 + 0.65 * speedRatio;
    const reverseFactor = player.speed < -10 ? -1 : 1;
    player.angle += turnInput * reverseFactor * player.turnSpeed * turnSensitivity * dt;
  }

  // Smooth directional velocity blending (arcade traction / grip)
  const targetVx = Math.cos(player.angle) * player.speed;
  const targetVy = Math.sin(player.angle) * player.speed;
  const blend = Math.min(1, player.grip * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  clampPlayerToArena();

  // Interactive tutorial progression (Level 1)
  if (state.selectedLevel === 1 && state.tutorialStep < TUTORIAL_STEPS.length) {
    state.tutorialTimer += dt;
    if (state.tutorialStep === 0 && player.speed > 80) {
      state.tutorialStep = 1;
      state.tutorialTimer = 0;
      updateTutorialUI();
    } else if (state.tutorialStep === 1 && Math.abs(player.angle) > 0.25) {
      state.tutorialStep = 2;
      state.tutorialTimer = 0;
      updateTutorialUI();
    } else if (state.tutorialStep === 2 && shadowTrail.length >= 25) {
      state.tutorialStep = 3;
      state.tutorialTimer = 0;
      updateTutorialUI();
    } else if (state.tutorialStep === 3 && state.tutorialTimer >= 3.5) {
      state.tutorialStep = 4;
      updateTutorialUI();
    }
  }

  // Record player's position and rotation for the shadow trail
  const lastPoint = shadowTrail[shadowTrail.length - 1];
  if (!lastPoint || Math.hypot(player.x - lastPoint.x, player.y - lastPoint.y) >= TRAIL_MIN_DIST) {
    shadowTrail.push({ x: player.x, y: player.y, angle: player.angle });
    if (shadowTrail.length > MAX_TRAIL_POINTS) {
      shadowTrail.shift();
    }
  }

  // Collision detection with arena obstacles
  const arena = getArenaBounds();
  const obstacles = getArenaObstacles(arena);
  for (const obs of obstacles) {
    const closestX = Math.max(obs.x, Math.min(player.x, obs.x + obs.width));
    const closestY = Math.max(obs.y, Math.min(player.y, obs.y + obs.height));
    if (Math.hypot(player.x - closestX, player.y - closestY) < 16) {
      triggerGameOver();
      return;
    }
  }

  // Collision detection with moving hazards
  const movingHazards = getMovingHazards(arena, state.runTime);
  for (const hazard of movingHazards) {
    if (Math.hypot(player.x - hazard.x, player.y - hazard.y) < hazard.radius + 14) {
      triggerGameOver();
      return;
    }
  }

  // Collision detection with older recorded trail points (after warm-up grace period)
  if (state.runTime >= levelConfig.warmupSeconds) {
    const checkLimit = shadowTrail.length - SAFE_TRAIL_TAIL;
    for (let i = 0; i < checkLimit; i++) {
      const pt = shadowTrail[i];
      if (Math.hypot(player.x - pt.x, player.y - pt.y) < TRAIL_COLLISION_RADIUS) {
        triggerGameOver();
        return;
      }
    }
  }

  // Update score & best score
  state.score += dt * 10 * state.selectedLevel;
  const roundedScore = Math.floor(state.score);
  currentScoreEl.textContent = String(roundedScore);

  if (roundedScore > state.bestScore) {
    state.bestScore = roundedScore;
    bestScoreValue.textContent = String(state.bestScore);
    localStorage.setItem(BEST_SCORE_KEY, String(state.bestScore));
  }
}

function renderBackground(arena) {
  const levelConfig = LEVELS[state.selectedLevel];

  ctx.fillStyle = '#060913';
  ctx.fillRect(0, 0, state.width, state.height);

  // Subtle radial glow at arena center
  const cx = state.width / 2;
  const cy = state.height / 2;
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(state.width, state.height) * 0.65);
  grad.addColorStop(0, 'rgba(14, 165, 233, 0.1)');
  grad.addColorStop(1, 'rgba(6, 9, 19, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, state.width, state.height);

  // Futuristic racing speed streaks
  ctx.save();
  for (const streak of speedStreaks) {
    ctx.strokeStyle = levelConfig.accent;
    ctx.globalAlpha = streak.alpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(streak.x, streak.y);
    ctx.lineTo(streak.x + streak.length, streak.y);
    ctx.stroke();
  }
  ctx.restore();

  // Cyber grid inside the arena
  ctx.save();
  ctx.beginPath();
  ctx.rect(arena.left, arena.top, arena.width, arena.height);
  ctx.clip();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;

  for (let x = arena.left; x <= arena.right; x += GRID_SIZE) {
    ctx.beginPath();
    ctx.moveTo(x, arena.top);
    ctx.lineTo(x, arena.bottom);
    ctx.stroke();
  }

  for (let y = arena.top; y <= arena.bottom; y += GRID_SIZE) {
    ctx.beginPath();
    ctx.moveTo(arena.left, y);
    ctx.lineTo(arena.right, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.setLineDash([18, 18]);
  ctx.beginPath();
  ctx.moveTo(arena.left, cy);
  ctx.lineTo(arena.right, cy);
  ctx.stroke();
  ctx.restore();
}

function renderArenaBoundaries(arena) {
  const levelConfig = LEVELS[state.selectedLevel];

  ctx.save();
  ctx.strokeStyle = levelConfig.accent;
  ctx.lineWidth = 3;
  ctx.shadowColor = levelConfig.accent;
  ctx.shadowBlur = 14;
  ctx.strokeRect(arena.left, arena.top, arena.width, arena.height);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(arena.left + 6, arena.top + 6, arena.width - 12, arena.height - 12);

  const cornerLen = 22;
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 4;
  const corners = [
    [arena.left, arena.top, 1, 1],
    [arena.right, arena.top, -1, 1],
    [arena.left, arena.bottom, 1, -1],
    [arena.right, arena.bottom, -1, -1],
  ];

  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  }

  ctx.restore();
}

function strokeSmoothTrail(points, startIdx, endIdx) {
  if (endIdx - startIdx < 1) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(points[startIdx].x, points[startIdx].y);
  for (let i = startIdx + 1; i < endIdx; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }
  ctx.lineTo(points[endIdx].x, points[endIdx].y);
  ctx.stroke();
}

function getMinDangerDistance() {
  const checkLimit = shadowTrail.length - SAFE_TRAIL_TAIL;
  let minDist = Infinity;
  for (let i = 0; i < checkLimit; i++) {
    const pt = shadowTrail[i];
    const dist = Math.hypot(player.x - pt.x, player.y - pt.y);
    if (dist < minDist) {
      minDist = dist;
    }
  }
  return minDist;
}

function renderShadowTrail() {
  if (shadowTrail.length < 2) {
    return;
  }

  const levelConfig = LEVELS[state.selectedLevel];
  const dangerEndIdx = Math.max(0, shadowTrail.length - SAFE_TRAIL_TAIL);
  const minDangerDist = getMinDangerDistance();
  const isWarning = minDangerDist < TRAIL_WARNING_RADIUS;
  const warningPulse = isWarning ? 0.65 + 0.35 * Math.sin(state.time * 20) : 0;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Dangerous older trail segments (distinct crimson/rose glow)
  if (dangerEndIdx >= 1) {
    // Outer danger glow
    ctx.strokeStyle = isWarning ? '#fb7185' : '#f43f5e';
    ctx.globalAlpha = isWarning ? 0.55 + 0.35 * warningPulse : 0.45;
    ctx.lineWidth = isWarning ? 12 + 4 * warningPulse : 10;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = isWarning ? 22 : 14;
    strokeSmoothTrail(shadowTrail, 0, dangerEndIdx);

    // Bright inner core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fda4af';
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3;
    strokeSmoothTrail(shadowTrail, 0, dangerEndIdx);
  }

  // 2. Safe recent trail segment right behind the car (matches car accent)
  if (shadowTrail.length - 1 > dangerEndIdx) {
    ctx.strokeStyle = levelConfig.accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 7;
    ctx.shadowColor = levelConfig.accent;
    ctx.shadowBlur = 12;
    strokeSmoothTrail(shadowTrail, dangerEndIdx, shadowTrail.length - 1);
  }

  // 3. Spaced shadow-car echoes along dangerous segments
  ctx.shadowBlur = 0;
  for (let i = 0; i < dangerEndIdx; i += 14) {
    const pt = shadowTrail[i];
    const progress = (i + 1) / Math.max(1, dangerEndIdx);

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.globalAlpha = 0.15 + progress * 0.2;
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-14, -9);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-14, 9);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Proximity collision warning ring around the player car
  if (isWarning && state.mode === 'PLAYING') {
    ctx.globalAlpha = 0.35 + 0.4 * warningPulse;
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 34 + 4 * warningPulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function renderObstacles(arena) {
  const obstacles = getArenaObstacles(arena);
  if (obstacles.length === 0) {
    return;
  }

  ctx.save();
  for (const obs of obstacles) {
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
    ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);

    // Inner X hazard mark
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(obs.x + 8, obs.y + 8);
    ctx.lineTo(obs.x + obs.width - 8, obs.y + obs.height - 8);
    ctx.moveTo(obs.x + obs.width - 8, obs.y + 8);
    ctx.lineTo(obs.x + 8, obs.y + obs.height - 8);
    ctx.stroke();
  }
  ctx.restore();
}

function renderMovingHazards(arena) {
  const hazards = getMovingHazards(arena, state.runTime);
  if (hazards.length === 0) {
    return;
  }

  ctx.save();
  for (const hazard of hazards) {
    // Predefined patrol path indicator
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(hazard.pathStart.x, hazard.pathStart.y);
    ctx.lineTo(hazard.pathEnd.x, hazard.pathEnd.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving hazard orb
    ctx.fillStyle = '#f43f5e';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
    ctx.fill();

    // Bright inner core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderPlayer() {
  const levelConfig = LEVELS[state.selectedLevel];
  const halfW = player.width / 2;
  const halfH = player.height / 2;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  // Drop shadow beneath the car
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-2, 6, halfW * 0.95, halfH * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dual rear thruster / exhaust flames
  const pulse = 0.75 + Math.sin(state.time * 18) * 0.25;
  ctx.fillStyle = `rgba(34, 211, 238, ${0.75 * pulse})`;
  for (const offsetY of [-6, 6]) {
    ctx.beginPath();
    ctx.moveTo(-halfW + 2, offsetY - 3);
    ctx.lineTo(-halfW - 12 * pulse, offsetY);
    ctx.lineTo(-halfW + 2, offsetY + 3);
    ctx.closePath();
    ctx.fill();
  }

  // Four racing wheels
  ctx.fillStyle = '#090d16';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  const wheels = [
    [halfW - 14, -halfH - 2, 11, 5],
    [halfW - 14, halfH - 3, 11, 5],
    [-halfW + 5, -halfH - 2, 12, 5],
    [-halfW + 5, halfH - 3, 12, 5],
  ];
  for (const [wx, wy, ww, wh] of wheels) {
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeRect(wx, wy, ww, wh);
  }

  // Rear spoiler
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = levelConfig.accent;
  ctx.lineWidth = 1.5;
  ctx.fillRect(-halfW + 1, -halfH + 2, 6, player.height - 4);
  ctx.strokeRect(-halfW + 1, -halfH + 2, 6, player.height - 4);

  // Main aerodynamic chassis
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = levelConfig.accent;
  ctx.lineWidth = 2;
  ctx.shadowColor = levelConfig.accent;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(halfW + 4, 0);              // Pointed nose (front)
  ctx.lineTo(halfW - 8, -halfH + 4);     // Front-left fender
  ctx.lineTo(-halfW + 6, -halfH + 2);    // Rear-left body
  ctx.lineTo(-halfW + 3, 0);             // Rear center
  ctx.lineTo(-halfW + 6, halfH - 2);     // Rear-right body
  ctx.lineTo(halfW - 8, halfH - 4);      // Front-right fender
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Racing stripe along the center
  ctx.shadowBlur = 0;
  ctx.fillStyle = levelConfig.accent;
  ctx.fillRect(-halfW + 10, -2, player.width - 18, 4);

  // Cockpit canopy
  ctx.fillStyle = '#060913';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(2, 0, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front headlights (clear forward direction indicator)
  ctx.fillStyle = '#f8fafc';
  ctx.shadowColor = '#e0f2fe';
  ctx.shadowBlur = 8;
  ctx.fillRect(halfW - 6, -halfH + 6, 4, 3);
  ctx.fillRect(halfW - 6, halfH - 9, 4, 3);

  ctx.restore();
}

function renderParticles() {
  if (particles.length === 0) {
    return;
  }
  ctx.save();
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render() {
  const arena = getArenaBounds();

  ctx.save();
  if (state.shakeTime > 0) {
    const dx = (Math.random() - 0.5) * 2 * state.shakeIntensity;
    const dy = (Math.random() - 0.5) * 2 * state.shakeIntensity;
    ctx.translate(dx, dy);
  }

  renderBackground(arena);
  renderArenaBoundaries(arena);
  renderObstacles(arena);
  renderMovingHazards(arena);

  if (state.mode === 'PLAYING' || state.mode === 'GAME_OVER' || state.mode === 'LEVEL_COMPLETE') {
    renderShadowTrail();
    renderPlayer();
  }

  renderParticles();
  ctx.restore();
}

let lastTime = 0;
function gameLoop(timestamp) {
  if (!lastTime) {
    lastTime = timestamp;
  }
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

resizeCanvas();
requestAnimationFrame(gameLoop);
