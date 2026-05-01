const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const bestScoreEl = document.querySelector("#bestScore");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const controlButtons = document.querySelectorAll("[data-control]");

const bestKey = "salto-del-reino-best";
const view = { width: canvas.width, height: canvas.height };
const physics = {
  gravity: 1850,
  moveSpeed: 330,
  jumpSpeed: -720,
  stompSpeed: -520,
  friction: 0.82,
  fireballSpeed: 620,
};

const input = {
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  attack: false,
  attackPressed: false,
};

let bestScore = Number(localStorage.getItem(bestKey) || 0);
let state = "menu";
let currentLevel = 0;
let score = 0;
let lastTime = 0;
let cameraX = 0;
let statusText = "";
let statusTimer = 0;

const player = {
  x: 90,
  y: 340,
  w: 30,
  h: 34,
  vx: 0,
  vy: 0,
  onGround: false,
  face: 1,
  form: "small",
  fireCooldown: 0,
  invincible: 0,
  deathTimer: 0,
};

const levelState = {
  blocks: [],
  coins: [],
  enemies: [],
  powerups: [],
  projectiles: [],
  bossProjectiles: [],
  boss: null,
  flagX: 0,
  length: 0,
  name: "",
  sky: ["#77c8f2", "#d8f4ff"],
};

const levels = [
  createTravelLevel({
    name: "Nivel 1",
    length: 18200,
    sky: ["#71c7f4", "#dbf7ff"],
    difficulty: 1,
    flowerX: 2750,
  }),
  createTravelLevel({
    name: "Nivel 2",
    length: 20400,
    sky: ["#4e73c9", "#c9d6ff"],
    difficulty: 2,
    flowerX: 2300,
  }),
  createBossLevel(),
];

bestScoreEl.textContent = bestScore;
let audioContext = null;

function createTravelLevel(config) {
  const blocks = [];
  const coins = [];
  const enemies = [];
  const powerups = [];
  const gapBase = config.difficulty === 1 ? 92 : 118;
  let x = 0;
  let section = 0;

  while (x < config.length - 900) {
    const groundWidth = 620 + ((section * 97) % 360);
    blocks.push(block(x, 492, groundWidth, 48, "ground"));

    if (section > 0) {
      const platformY = 360 - ((section * 43) % 90);
      const platformX = x + 190 + ((section * 53) % 160);
      blocks.push(block(platformX, platformY, 168 + (section % 3) * 48, 32, "brick"));
      coins.push(coin(platformX + 42, platformY - 44));
      coins.push(coin(platformX + 94, platformY - 44));
      if (section % 2 === 0) coins.push(coin(platformX + 146, platformY - 44));
    }

    if (section > 1 && section % (config.difficulty === 1 ? 2 : 1) === 0) {
      enemies.push(enemy(x + groundWidth * 0.58, 462));
    }

    if (section % 3 === 1) {
      coins.push(coin(x + 250, 424));
      coins.push(coin(x + 306, 424));
      coins.push(coin(x + 362, 424));
    }

    const gap = gapBase + ((section * 71) % (config.difficulty === 1 ? 56 : 92));
    x += groundWidth + gap;
    section += 1;
  }

  blocks.push(block(config.length - 820, 492, 820, 48, "ground"));
  blocks.push(block(config.length - 650, 392, 190, 32, "brick"));
  coins.push(coin(config.length - 590, 344));
  coins.push(coin(config.length - 530, 344));
  powerups.push(flower(config.flowerX, 424));

  return {
    name: config.name,
    length: config.length,
    sky: config.sky,
    blocks,
    coins,
    enemies,
    powerups,
    boss: null,
    flagX: config.length - 220,
  };
}

function createBossLevel() {
  const base = createTravelLevel({
    name: "Nivel 3",
    length: 12600,
    sky: ["#392766", "#d45d79"],
    difficulty: 2,
    flowerX: 2500,
  });
  const arenaStart = 12740;
  const blocks = [
    ...base.blocks,
    block(arenaStart, 492, 3860, 48, "ground"),
    block(arenaStart + 430, 378, 190, 32, "brick"),
    block(arenaStart + 1120, 306, 190, 32, "brick"),
    block(arenaStart + 1860, 368, 220, 32, "brick"),
    block(arenaStart + 2720, 316, 190, 32, "brick"),
  ];
  const coins = [
    ...base.coins,
    coin(arenaStart + 492, 330), coin(arenaStart + 1186, 258),
    coin(arenaStart + 1246, 258), coin(arenaStart + 1930, 320),
    coin(arenaStart + 2790, 268), coin(arenaStart + 2850, 268),
  ];
  const enemies = [
    ...base.enemies,
    enemy(arenaStart + 320, 462), enemy(arenaStart + 1450, 462),
    enemy(arenaStart + 2180, 462),
  ];

  return {
    name: "Nivel 3",
    length: 16600,
    sky: ["#392766", "#d45d79"],
    blocks,
    coins,
    enemies,
    powerups: [...base.powerups, flower(arenaStart + 1190, 258), flower(arenaStart + 2920, 424)],
    boss: {
      x: arenaStart + 2920,
      y: 382,
      w: 108,
      h: 110,
      vx: -96,
      minX: arenaStart + 2580,
      maxX: arenaStart + 3360,
      hp: 12,
      maxHp: 12,
      attackTimer: 1.5,
      hurtTimer: 0,
      alive: true,
    },
    flagX: 16500,
  };
}

function block(x, y, w, h, type) {
  return { x, y, w, h, type };
}

function coin(x, y) {
  return { x, y, r: 12, collected: false };
}

function enemy(x, y) {
  return { x, y, w: 34, h: 30, vx: -70, alive: true };
}

function flower(x, y) {
  return { x, y, w: 30, h: 34, collected: false, bob: x * 0.01 };
}

function setPlayerForm(form) {
  const feet = player.y + player.h;
  player.form = form;
  player.w = form === "small" ? 30 : 34;
  player.h = form === "small" ? 34 : 46;
  player.y = feet - player.h;
}

function getAudioContext() {
  if (!audioContext) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    audioContext = new AudioCtor();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  return audioContext;
}

function playTone(frequency, start, duration, type = "square", volume = 0.08) {
  const audio = getAudioContext();
  if (!audio) return;

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime + start);
  gain.gain.setValueAtTime(0, audio.currentTime + start);
  gain.gain.linearRampToValueAtTime(volume, audio.currentTime + start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + start + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(audio.currentTime + start);
  oscillator.stop(audio.currentTime + start + duration + 0.03);
}

function playSound(name) {
  const patterns = {
    jump: [[330, 0, 0.08], [520, 0.05, 0.1]],
    coin: [[880, 0, 0.06], [1320, 0.07, 0.11]],
    power: [[440, 0, 0.08], [660, 0.08, 0.08], [990, 0.16, 0.14]],
    shoot: [[520, 0, 0.05, "sawtooth"], [260, 0.04, 0.08, "sawtooth"]],
    stomp: [[180, 0, 0.08], [130, 0.05, 0.08]],
    hit: [[220, 0, 0.11, "triangle"], [130, 0.08, 0.16, "triangle"]],
    death: [[320, 0, 0.12], [240, 0.14, 0.14], [160, 0.3, 0.28]],
    boss: [[180, 0, 0.06, "sawtooth"], [260, 0.05, 0.08, "sawtooth"]],
    win: [[523, 0, 0.09], [659, 0.1, 0.09], [784, 0.2, 0.14], [1046, 0.34, 0.24]],
  };

  for (const note of patterns[name] || []) {
    playTone(note[0], note[1], note[2], note[3] || "square", note[4] || 0.08);
  }
}

function loadLevel(index) {
  const source = levels[index];
  levelState.blocks = source.blocks.map((item) => ({ ...item }));
  levelState.coins = source.coins.map((item) => ({ ...item }));
  levelState.enemies = source.enemies.map((item) => ({ ...item }));
  levelState.powerups = source.powerups.map((item) => ({ ...item }));
  levelState.projectiles = [];
  levelState.bossProjectiles = [];
  levelState.boss = source.boss ? { ...source.boss } : null;
  levelState.flagX = source.flagX;
  levelState.length = source.length;
  levelState.name = source.name;
  levelState.sky = source.sky;
  player.x = 90;
  player.y = 340;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.invincible = 0;
  player.fireCooldown = 0;
  cameraX = 0;
  setStatus(index === 0 ? "" : `${source.name}`, 1.7);
}

function startGame() {
  getAudioContext();
  score = 0;
  currentLevel = 0;
  scoreEl.textContent = score;
  loadLevel(currentLevel);
  setPlayerForm("small");
  hideOverlay();
  state = "playing";
  pauseButton.textContent = "Pausa";
}

function continueToNextLevel() {
  currentLevel += 1;
  loadLevel(currentLevel);
  hideOverlay();
  state = "playing";
  pauseButton.textContent = "Pausa";
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function showOverlay(title, text, buttonText) {
  overlay.querySelector("h1").textContent = title;
  overlay.querySelector("p").textContent = text;
  startButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function setStatus(text, seconds) {
  statusText = text;
  statusTimer = seconds;
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    showOverlay("Pausa", "Presiona continuar para volver al nivel.", "Continuar");
    pauseButton.textContent = "Seguir";
    return;
  }

  if (state === "paused") {
    state = "playing";
    hideOverlay();
    pauseButton.textContent = "Pausa";
  }
}

function finishLevel() {
  score += 100;
  scoreEl.textContent = score;
  playSound("win");

  if (currentLevel < levels.length - 1) {
    state = "level-clear";
    const nextLevel = currentLevel + 2;
    showOverlay("Nivel completado", `Ahora sigue el Nivel ${nextLevel}.`, `Nivel ${nextLevel}`);
    return;
  }

  state = "won";
  bestScore = Math.max(bestScore, score);
  localStorage.setItem(bestKey, String(bestScore));
  bestScoreEl.textContent = bestScore;
  showOverlay("Ganaste", `Puntaje final: ${score}. Derrotaste al boss y completaste los 3 niveles.`, "Jugar de nuevo");
}

function loseGame() {
  state = "ended";
  bestScore = Math.max(bestScore, score);
  localStorage.setItem(bestKey, String(bestScore));
  bestScoreEl.textContent = bestScore;
  showOverlay("Fin del juego", `Puntaje: ${score}. Intenta de nuevo desde el Nivel 1.`, "Reintentar");
}

function handlePlayerDamage() {
  if (state !== "playing" || player.invincible > 0) return;

  if (player.form === "fire") {
    setPlayerForm("big");
    player.invincible = 1.6;
    setStatus("Perdiste la flor de fuego", 1.6);
    playSound("hit");
    return;
  }

  if (player.form === "big") {
    setPlayerForm("small");
    player.invincible = 1.6;
    setStatus("Te hiciste pequeno", 1.6);
    playSound("hit");
    return;
  }

  startDeath();
}

function startDeath() {
  if (state === "dying" || state === "ended") return;
  state = "dying";
  player.vx = 0;
  player.vy = -680;
  player.deathTimer = 1.65;
  playSound("death");
  pauseButton.textContent = "Pausa";
}

function update(dt) {
  if (state === "dying") {
    updateDeath(dt);
    return;
  }

  if (state !== "playing") {
    return;
  }

  player.invincible = Math.max(0, player.invincible - dt);
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  statusTimer = Math.max(0, statusTimer - dt);

  updatePlayer(dt);
  updateEnemies(dt);
  updateBoss(dt);
  updateProjectiles(dt);
  if (state !== "playing") return;
  collectCoins();
  collectPowerups();
  checkEnemyHits();
  if (state !== "playing") return;
  checkBossHitsPlayer();
  if (state !== "playing") return;
  updateCamera();

  if (player.y > view.height + 140) {
    startDeath();
  }

  if (!levelState.boss && player.x + player.w > levelState.flagX) {
    finishLevel();
  }
}

function updateDeath(dt) {
  player.deathTimer -= dt;
  player.vy += physics.gravity * dt * 0.72;
  player.y += player.vy * dt;
  updateCamera();

  if (player.deathTimer <= 0) {
    loseGame();
  }
}

function updatePlayer(dt) {
  if (input.left) {
    player.vx = -physics.moveSpeed;
    player.face = -1;
  } else if (input.right) {
    player.vx = physics.moveSpeed;
    player.face = 1;
  } else {
    player.vx *= physics.friction;
    if (Math.abs(player.vx) < 4) player.vx = 0;
  }

  if (input.jumpPressed && player.onGround) {
    player.vy = physics.jumpSpeed;
    player.onGround = false;
    playSound("jump");
  }

  if (input.attackPressed) {
    shootFireball();
  }

  input.jumpPressed = false;
  input.attackPressed = false;

  player.vy += physics.gravity * dt;
  player.vy = Math.min(player.vy, 980);

  movePlayer(player.vx * dt, 0);
  movePlayer(0, player.vy * dt);
  player.x = clamp(player.x, 0, levelState.length - player.w);
}

function movePlayer(dx, dy) {
  player.x += dx;
  player.y += dy;

  if (dy !== 0) {
    player.onGround = false;
  }

  for (const item of levelState.blocks) {
    if (!rectsOverlap(player, item)) continue;

    if (dx > 0) {
      player.x = item.x - player.w;
      player.vx = 0;
    } else if (dx < 0) {
      player.x = item.x + item.w;
      player.vx = 0;
    }

    if (dy > 0) {
      player.y = item.y - player.h;
      player.vy = 0;
      player.onGround = true;
    } else if (dy < 0) {
      player.y = item.y + item.h;
      player.vy = 80;
    }
  }
}

function shootFireball() {
  if (player.form !== "fire") {
    setStatus("Necesitas una flor de fuego", 1.2);
    return;
  }

  if (player.fireCooldown > 0) return;

  player.fireCooldown = 0.28;
  playSound("shoot");
  levelState.projectiles.push({
    x: player.x + player.w / 2 + player.face * 20,
    y: player.y + 19,
    r: 8,
    vx: physics.fireballSpeed * player.face,
    vy: -80,
    life: 1.35,
  });
}

function updateEnemies(dt) {
  for (const foe of levelState.enemies) {
    if (!foe.alive) continue;
    foe.x += foe.vx * dt;

    const footProbe = {
      x: foe.vx < 0 ? foe.x - 4 : foe.x + foe.w,
      y: foe.y + foe.h + 3,
      w: 6,
      h: 5,
    };
    const wallProbe = {
      x: foe.vx < 0 ? foe.x - 3 : foe.x + foe.w + 3,
      y: foe.y + 4,
      w: 3,
      h: foe.h - 8,
    };
    const hasFloor = levelState.blocks.some((item) => rectsOverlap(footProbe, item));
    const hitsWall = levelState.blocks.some((item) => rectsOverlap(wallProbe, item));

    if (!hasFloor || hitsWall) {
      foe.vx *= -1;
      foe.x += foe.vx * dt * 2;
    }
  }
}

function updateBoss(dt) {
  const boss = levelState.boss;
  if (!boss || !boss.alive) return;

  boss.x += boss.vx * dt;
  if (boss.x < boss.minX || boss.x + boss.w > boss.maxX) {
    boss.vx *= -1;
    boss.x = clamp(boss.x, boss.minX, boss.maxX - boss.w);
  }

  boss.attackTimer -= dt;
  boss.hurtTimer = Math.max(0, boss.hurtTimer - dt);

  if (boss.attackTimer <= 0) {
    const direction = player.x < boss.x ? -1 : 1;
    levelState.bossProjectiles.push({
      x: boss.x + boss.w / 2,
      y: boss.y + 48,
      r: 12,
      vx: direction * 245,
      life: 4,
    });
    boss.attackTimer = 1.65;
  }
}

function updateProjectiles(dt) {
  for (let i = levelState.projectiles.length - 1; i >= 0; i -= 1) {
    const shot = levelState.projectiles[i];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.vy += 520 * dt;
    shot.life -= dt;

    const hitBlock = levelState.blocks.some((item) => circleRectOverlap(shot, item));
    if (hitBlock || shot.life <= 0) {
      levelState.projectiles.splice(i, 1);
      continue;
    }

    const foe = levelState.enemies.find((item) => item.alive && circleRectOverlap(shot, item));
    if (foe) {
      foe.alive = false;
      score += 25;
      scoreEl.textContent = score;
      levelState.projectiles.splice(i, 1);
      playSound("stomp");
      continue;
    }

    const boss = levelState.boss;
    if (boss && boss.alive && circleRectOverlap(shot, boss)) {
      boss.hp -= 1;
      boss.hurtTimer = 0.18;
      score += 20;
      scoreEl.textContent = score;
      levelState.projectiles.splice(i, 1);
      playSound("boss");

      if (boss.hp <= 0) {
        boss.alive = false;
        score += 300;
        scoreEl.textContent = score;
        setStatus("Boss derrotado", 2);
        finishLevel();
        return;
      }
    }
  }

  for (let i = levelState.bossProjectiles.length - 1; i >= 0; i -= 1) {
    const shot = levelState.bossProjectiles[i];
    shot.x += shot.vx * dt;
    shot.life -= dt;

    if (shot.life <= 0 || shot.x < cameraX - 200 || shot.x > cameraX + view.width + 200) {
      levelState.bossProjectiles.splice(i, 1);
      continue;
    }

    if (player.invincible <= 0 && circleRectOverlap(shot, player)) {
      levelState.bossProjectiles.splice(i, 1);
      handlePlayerDamage();
      return;
    }
  }
}

function collectCoins() {
  for (const item of levelState.coins) {
    if (item.collected) continue;
    const closestX = clamp(item.x, player.x, player.x + player.w);
    const closestY = clamp(item.y, player.y, player.y + player.h);
    const distance = Math.hypot(item.x - closestX, item.y - closestY);

    if (distance < item.r) {
      item.collected = true;
      score += 10;
      scoreEl.textContent = score;
      playSound("coin");
    }
  }
}

function collectPowerups() {
  for (const item of levelState.powerups) {
    if (item.collected) continue;
    const powerRect = { x: item.x, y: item.y, w: item.w, h: item.h };
    if (rectsOverlap(player, powerRect)) {
      item.collected = true;
      setPlayerForm("fire");
      score += 50;
      scoreEl.textContent = score;
      setStatus("Flor de fuego: ataca con E", 2);
      playSound("power");
    }
  }
}

function checkEnemyHits() {
  if (player.invincible > 0) return;

  for (const foe of levelState.enemies) {
    if (!foe.alive || !rectsOverlap(player, foe)) continue;

    const stomping = player.vy > 120 && player.y + player.h - foe.y < 20;
    if (stomping) {
      foe.alive = false;
      player.vy = physics.stompSpeed;
      score += 25;
      scoreEl.textContent = score;
      playSound("stomp");
      continue;
    }

    handlePlayerDamage();
    return;
  }
}

function checkBossHitsPlayer() {
  const boss = levelState.boss;
  if (!boss || !boss.alive || player.invincible > 0) return;

  if (rectsOverlap(player, boss)) {
    const stomping = player.vy > 160 && player.y + player.h - boss.y < 28;
    if (stomping) {
      boss.hp -= 1;
      boss.hurtTimer = 0.18;
      player.vy = physics.stompSpeed;
      playSound("boss");
      if (boss.hp <= 0) {
        boss.alive = false;
        finishLevel();
      }
      return;
    }

    handlePlayerDamage();
  }
}

function updateCamera() {
  const boss = levelState.boss;
  let target = player.x - view.width * 0.42;

  if (boss && player.x > boss.minX - 180) {
    target = boss.minX - 120;
  }

  cameraX += (target - cameraX) * 0.12;
  cameraX = clamp(cameraX, 0, Math.max(0, levelState.length - view.width));
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function circleRectOverlap(circle, rect) {
  const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
  const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
  return Math.hypot(circle.x - closestX, circle.y - closestY) < circle.r;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function draw() {
  drawBackground();

  ctx.save();
  ctx.translate(-cameraX, 0);
  drawBlocks();
  drawCoins();
  drawPowerups();
  drawEnemies();
  drawBoss();
  drawProjectiles();
  drawFlag();
  drawPlayer();
  ctx.restore();

  drawHudText();
  drawBossBar();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, view.height);
  gradient.addColorStop(0, levelState.sky[0]);
  gradient.addColorStop(1, levelState.sky[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, view.width, view.height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.76)";
  for (let i = 0; i < 8; i += 1) {
    const x = (i * 210 - cameraX * 0.25) % (view.width + 220);
    const y = 54 + (i % 3) * 42;
    drawCloud(x < -160 ? x + view.width + 220 : x, y, 34 + (i % 2) * 12);
  }

  ctx.fillStyle = "rgba(62, 134, 73, 0.34)";
  for (let i = 0; i < 10; i += 1) {
    const x = (i * 260 - cameraX * 0.45) % (view.width + 280);
    drawHill(x < -220 ? x + view.width + 280 : x, 492, 120 + (i % 3) * 36);
  }
}

function drawCloud(x, y, size) {
  ctx.beginPath();
  ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
  ctx.arc(x + size * 0.5, y - size * 0.24, size * 0.68, 0, Math.PI * 2);
  ctx.arc(x + size * 1.1, y, size * 0.52, 0, Math.PI * 2);
  ctx.fillRect(x - size * 0.35, y, size * 1.8, size * 0.45);
  ctx.fill();
}

function drawHill(x, groundY, width) {
  ctx.beginPath();
  ctx.moveTo(x - width, groundY);
  ctx.quadraticCurveTo(x, groundY - width * 0.75, x + width, groundY);
  ctx.closePath();
  ctx.fill();
}

function drawBlocks() {
  for (const item of levelState.blocks) {
    if (item.x + item.w < cameraX - 80 || item.x > cameraX + view.width + 80) continue;

    if (item.type === "ground") {
      ctx.fillStyle = "#8b5a2b";
      ctx.fillRect(item.x, item.y, item.w, item.h);
      ctx.fillStyle = "#55b947";
      ctx.fillRect(item.x, item.y, item.w, 12);
      ctx.strokeStyle = "rgba(47, 28, 12, 0.22)";
      for (let x = item.x; x < item.x + item.w; x += 48) {
        ctx.strokeRect(x, item.y + 12, 48, item.h - 12);
      }
    } else {
      ctx.fillStyle = "#c8783f";
      ctx.fillRect(item.x, item.y, item.w, item.h);
      ctx.strokeStyle = "#7d4225";
      ctx.lineWidth = 3;
      ctx.strokeRect(item.x, item.y, item.w, item.h);
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.fillRect(item.x + 7, item.y + 6, item.w - 14, 5);
    }
  }
}

function drawCoins() {
  for (const item of levelState.coins) {
    if (item.collected) continue;
    ctx.save();
    ctx.translate(item.x, item.y + Math.sin(performance.now() / 180 + item.x) * 3);
    ctx.fillStyle = "#ffd166";
    ctx.strokeStyle = "#a66a00";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, item.r * 0.72, item.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPowerups() {
  for (const item of levelState.powerups) {
    if (item.collected) continue;
    const y = item.y + Math.sin(performance.now() / 180 + item.bob) * 4;
    ctx.fillStyle = "#2f9d50";
    ctx.fillRect(item.x + 12, y + 18, 6, 16);
    ctx.fillStyle = "#ff5a4f";
    ctx.beginPath();
    ctx.arc(item.x + 15, y + 12, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(item.x + 15, y + 12, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEnemies() {
  for (const foe of levelState.enemies) {
    if (!foe.alive) continue;
    ctx.fillStyle = "#8f3d35";
    ctx.fillRect(foe.x, foe.y, foe.w, foe.h);
    ctx.fillStyle = "#f2d1c9";
    ctx.fillRect(foe.x + 7, foe.y + 8, 6, 6);
    ctx.fillRect(foe.x + 21, foe.y + 8, 6, 6);
    ctx.fillStyle = "#40201d";
    ctx.fillRect(foe.x + 5, foe.y + foe.h - 5, 24, 5);
  }
}

function drawBoss() {
  const boss = levelState.boss;
  if (!boss || !boss.alive) return;

  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.fillStyle = boss.hurtTimer > 0 ? "#ffcf66" : "#6b2c78";
  ctx.fillRect(0, 20, boss.w, boss.h - 20);
  ctx.fillStyle = "#3a173f";
  ctx.fillRect(10, 0, boss.w - 20, 36);
  ctx.fillStyle = "#f5d6a5";
  ctx.fillRect(24, 44, 16, 16);
  ctx.fillRect(68, 44, 16, 16);
  ctx.fillStyle = "#141016";
  ctx.fillRect(30, 49, 7, 7);
  ctx.fillRect(74, 49, 7, 7);
  ctx.fillStyle = "#ff6b6b";
  ctx.fillRect(36, 78, 36, 8);
  ctx.fillStyle = "#321038";
  ctx.fillRect(-16, 68, 18, 38);
  ctx.fillRect(boss.w - 2, 68, 18, 38);
  ctx.restore();
}

function drawProjectiles() {
  for (const shot of levelState.projectiles) {
    ctx.fillStyle = "#ff6b35";
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, shot.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(shot.x - shot.vx * 0.006, shot.y, shot.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const shot of levelState.bossProjectiles) {
    ctx.fillStyle = "#572f91";
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, shot.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawFlag() {
  if (levelState.boss) return;
  ctx.fillStyle = "#503226";
  ctx.fillRect(levelState.flagX, 226, 8, 266);
  ctx.fillStyle = "#ffcc33";
  ctx.beginPath();
  ctx.moveTo(levelState.flagX + 8, 236);
  ctx.lineTo(levelState.flagX + 98, 270);
  ctx.lineTo(levelState.flagX + 8, 304);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer() {
  const blink = player.invincible > 0 && Math.floor(performance.now() / 80) % 2 === 0;
  if (blink) return;

  const runCycle = player.onGround && Math.abs(player.vx) > 20 ? Math.sin(performance.now() / 85) : 0;
  ctx.save();
  ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
  if (state === "dying") {
    ctx.rotate((1.65 - player.deathTimer) * 5);
  }
  ctx.scale(player.face, 1);

  const isSmall = player.form === "small";
  const isFire = player.form === "fire";
  const bodyY = isSmall ? -1 : -4;
  const bodyH = isSmall ? 16 : 22;
  const headY = isSmall ? -24 : -34;
  const hatY = isSmall ? -17 : -24;
  const skin = "#8b5a3c";
  const skinLight = "#a96e4c";
  const hair = "#241510";
  const shirt = isFire ? "#fff4df" : "#1f7ee7";
  const hat = isFire ? "#ff6b35" : "#df2f2f";

  ctx.fillStyle = "#2a2140";
  ctx.fillRect(-15, player.h / 2 - 2 + runCycle * 2, 11, 7);
  ctx.fillRect(4, player.h / 2 - 2 - runCycle * 2, 11, 7);

  ctx.fillStyle = "#3a2a20";
  ctx.fillRect(-17, player.h / 2 - 5 + runCycle * 3, 13, 7);
  ctx.fillRect(4, player.h / 2 - 5 - runCycle * 3, 13, 7);

  ctx.fillStyle = shirt;
  ctx.fillRect(-13, bodyY, 26, bodyH);
  ctx.fillStyle = isFire ? "#ffb23f" : "#ffd166";
  if (!isSmall) {
    ctx.fillRect(-9, 2, 6, 6);
    ctx.fillRect(3, 2, 6, 6);
  }

  ctx.fillStyle = skin;
  ctx.fillRect(-18, bodyY + 3 - runCycle * 2, 7, 13);
  ctx.fillRect(11, bodyY + 3 + runCycle * 2, 7, 13);

  ctx.fillStyle = skin;
  ctx.fillRect(-11, headY + 2, 22, 14);
  ctx.fillStyle = skinLight;
  ctx.fillRect(-6, headY + 5, 11, 4);
  ctx.fillStyle = hair;
  ctx.fillRect(-12, headY - 1, 24, 5);
  ctx.fillRect(-12, headY + 3, 5, 7);

  ctx.fillStyle = hat;
  ctx.fillRect(-15, hatY, 30, isSmall ? 8 : 10);
  ctx.fillRect(-10, hatY - 5, 19, 6);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-3, hatY - 3, 6, 4);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(3, headY + 4, 5, 5);
  ctx.fillStyle = "#221a16";
  ctx.fillRect(6, headY + 5, 3, 3);
  ctx.fillStyle = "#3f231b";
  ctx.fillRect(1, headY + 12, 8, 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.fillRect(-9, bodyY + 2, 5, bodyH - 5);

  ctx.restore();
}

function drawHudText() {
  ctx.fillStyle = "rgba(7, 17, 15, 0.72)";
  ctx.fillRect(14, 14, 220, 34);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 18px system-ui, sans-serif";
  const formLabel = player.form === "fire" ? "Fuego: E" : player.form === "big" ? "Grande" : "Pequeno";
  ctx.fillText(`${levelState.name || "Nivel 1"}  ${formLabel}`, 26, 37);

  if (statusTimer > 0 && statusText) {
    ctx.fillStyle = "rgba(7, 17, 15, 0.76)";
    ctx.fillRect(14, 56, 310, 34);
    ctx.fillStyle = "#ffd166";
    ctx.fillText(statusText, 26, 79);
  }
}

function drawBossBar() {
  const boss = levelState.boss;
  if (!boss || !boss.alive) return;

  const width = 360;
  const x = view.width / 2 - width / 2;
  const y = 18;
  ctx.fillStyle = "rgba(20, 12, 20, 0.78)";
  ctx.fillRect(x, y, width, 24);
  ctx.fillStyle = "#ff6b6b";
  ctx.fillRect(x + 4, y + 4, (width - 8) * (boss.hp / boss.maxHp), 16);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, 24);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText("Boss", x + 10, y + 17);
}

function setControl(name, active) {
  if (name === "jump") {
    if (active && !input.jump) input.jumpPressed = true;
    input.jump = active;
    return;
  }
  if (name === "attack") {
    if (active && !input.attack) input.attackPressed = true;
    input.attack = active;
    return;
  }
  input[name] = active;
}

function loop(time = 0) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

startButton.addEventListener("click", () => {
  if (state === "paused") {
    togglePause();
  } else if (state === "level-clear") {
    continueToNextLevel();
  } else {
    startGame();
  }
});

pauseButton.addEventListener("click", togglePause);

for (const button of controlButtons) {
  const control = button.dataset.control;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.classList.add("active");
    setControl(control, true);
  });
  button.addEventListener("pointerup", () => {
    button.classList.remove("active");
    setControl(control, false);
  });
  button.addEventListener("pointercancel", () => {
    button.classList.remove("active");
    setControl(control, false);
  });
  button.addEventListener("pointerleave", () => {
    button.classList.remove("active");
    setControl(control, false);
  });
}

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;

  if (event.key === "ArrowLeft" || event.key === "a") {
    setControl("left", true);
  }
  if (event.key === "ArrowRight" || event.key === "d") {
    setControl("right", true);
  }
  if (event.key === " " || event.key === "ArrowUp" || event.key === "w") {
    event.preventDefault();
    setControl("jump", true);
  }
  if (event.key === "e" || event.key === "E") {
    setControl("attack", true);
  }
  if (event.key === "Enter") {
    event.preventDefault();
    if (state === "menu" || state === "ended" || state === "won") startGame();
    else if (state === "level-clear") continueToNextLevel();
    else togglePause();
  }
});

window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft" || event.key === "a") {
    setControl("left", false);
  }
  if (event.key === "ArrowRight" || event.key === "d") {
    setControl("right", false);
  }
  if (event.key === " " || event.key === "ArrowUp" || event.key === "w") {
    setControl("jump", false);
  }
  if (event.key === "e" || event.key === "E") {
    setControl("attack", false);
  }
});

loadLevel(0);
loop();
