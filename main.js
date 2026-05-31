// ================= CANVAS =================
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// ================= MENU =================
const menu = document.getElementById("menu");
const startBtn = document.getElementById("startBtn");
const songSelect = document.getElementById("songSelect");
const difficultySelect = document.getElementById("difficulty");

// ================= CONFIG =================
const LANES = 4;
const LANE_WIDTH = canvas.width / LANES;
const HIT_LINE_Y = 440;
const NOTE_SPEED = 240;

const PERFECT = 0.12;
const GOOD = 0.25;
const MISS = 0.35;

// ================= STATE =================
let judgeTimer = 0;
let started = false;
let lastTime = 0;

let score = 0;
let combo = 0;
let lastJudge = "";

let spawnThreshold = 80;
let spawnFast = 0.35;
let spawnVeryFast = 0.18;

let isHolding = [false, false, false, false];
let laneFlash = [0, 0, 0, 0];

// ================= AUDIO =================
let audio;
let audioCtx;
let analyser;
let freqData;

// ================= NOTES =================
const notes = [];
let spawnCooldown = 0;
let holdCooldown = 0;

// ================= MENU =================
startBtn.onclick = () => {
  setupDifficulty(difficultySelect.value);
  setupAudio(songSelect.value);
  menu.style.display = "none";
  canvas.style.display = "block";
  startGame();
};

function setupDifficulty(diff) {
  if (diff === "easy") {
    spawnThreshold = 95;
    spawnFast = 0.5;
    spawnVeryFast = 0.3;
  } else if (diff === "hard") {
    spawnThreshold = 65;
    spawnFast = 0.25;
    spawnVeryFast = 0.12;
  }
}

// ================= AUDIO =================
function setupAudio(src) {
  audio = new Audio(src);
  audio.volume = 0.8;
  audio.crossOrigin = "anonymous";

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaElementSource(audio);
  analyser = audioCtx.createAnalyser();

  analyser.fftSize = 256;
  source.connect(analyser);
  analyser.connect(audioCtx.destination);

  freqData = new Uint8Array(analyser.frequencyBinCount);
}

// ================= INPUT =================
document.addEventListener("keydown", e => {
  const map = { a: 0, s: 1, d: 2, f: 3 };
  const lane = map[e.key.toLowerCase()];
  if (lane === undefined || !started) return;

  isHolding[lane] = true;
  const t = audio.currentTime;

  for (const note of notes) {
    if (note.judged || note.lane !== lane) continue;

    const diff = Math.abs(note.time - t);

    if (note.type === "tap" && diff <= GOOD) {
      hit(note, diff <= PERFECT ? 300 : 150);
      laneFlash[lane] = 0.15;
      return;
    }

    if (note.type === "hold" && diff <= GOOD && !note.holding) {
      note.holding = true;
      note.holdStart = t;
      laneFlash[lane] = 0.15;
      combo++;
      return;
    }
  }
});

document.addEventListener("keyup", e => {
  const map = { a: 0, s: 1, d: 2, f: 3 };
  const lane = map[e.key.toLowerCase()];
  if (lane !== undefined) isHolding[lane] = false;
});

// ================= GAME =================
function hit(note, value) {
  note.judged = true;
  note.hit = true;
  note.alpha = 1;

  score += value;
  combo++;

  lastJudge = value === 300 ? "PERFECT" : "GOOD";
  judgeTimer = 0.6;
}


function startGame() {
  started = true;
  audioCtx.resume();
  audio.play();
  requestAnimationFrame(animate);
}

// ================= AUTO RHYTHM =================
function spawnNotes(delta) {
  analyser.getByteFrequencyData(freqData);

  let energy = 0;
  for (let i = 0; i < 20; i++) energy += freqData[i];
  energy /= 20;

  spawnCooldown -= delta;
  holdCooldown -= delta;

  if (energy > spawnThreshold && spawnCooldown <= 0) {
    const makeHold = energy > 120 && holdCooldown <= 0;

    notes.push({
      lane: Math.floor(Math.random() * 4),
      time: audio.currentTime + 1.1,
      type: makeHold ? "hold" : "tap",
      duration: makeHold ? 0.8 + Math.random() * 0.6 : 0,
      holding: false,
      hit: false,
      judged: false,
      alpha: 1
    });

    spawnCooldown = energy > 120 ? spawnVeryFast : spawnFast;
    if (makeHold) holdCooldown = 1.6;
  }
}

// ================= DRAW =================
function animate(time) {
  const delta = (time - lastTime) / 1000;
  lastTime = time;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // LANES + HIT FLASH
  for (let i = 0; i < LANES; i++) {
    if (laneFlash[i] > 0) {
      ctx.fillStyle = `rgba(0,255,255,${laneFlash[i] * 4})`;
      ctx.fillRect(i * LANE_WIDTH, 0, LANE_WIDTH, canvas.height);
      laneFlash[i] -= delta;
    }

    if (i > 0) {
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.beginPath();
      ctx.moveTo(i * LANE_WIDTH, 220);
      ctx.lineTo(i * LANE_WIDTH, canvas.height);
      ctx.stroke();
    }
  }

  // HIT LINE
  ctx.strokeStyle = "cyan";
  ctx.beginPath();
  ctx.moveTo(0, HIT_LINE_Y);
  ctx.lineTo(canvas.width, HIT_LINE_Y);
  ctx.stroke();

  spawnNotes(delta);

  const t = audio.currentTime;

  notes.forEach(note => {
    if (note.judged && note.alpha <= 0) return;

    const y = HIT_LINE_Y - (note.time - t) * NOTE_SPEED;
    if (y < 200 || y > canvas.height) return;

    if (note.judged) note.alpha -= delta * 6;

    ctx.globalAlpha = Math.max(note.alpha, 0);

    if (note.type === "tap") {
      ctx.fillStyle = "#39ff14";
      ctx.fillRect(
        note.lane * LANE_WIDTH + 20,
        y,
        LANE_WIDTH - 40,
        16
      );
    }

    if (note.type === "hold") {
      const endY =
        HIT_LINE_Y -
        (note.time + note.duration - t) * NOTE_SPEED;

      ctx.fillStyle = "#00ffaa";
      ctx.fillRect(
        note.lane * LANE_WIDTH + 35,
        endY,
        LANE_WIDTH - 70,
        y - endY + 16
      );

      if (note.holding && !isHolding[note.lane]) {
        note.judged = true;
        combo = 0;
        lastJudge = "MISS";
        judgeTimer = 0.6;
      }

      if (note.holding && t >= note.time + note.duration) {
        score += 400;
        note.judged = true;
        note.hit = true;
        lastJudge = "PERFECT";
      }
    }

    ctx.globalAlpha = 1;
  });

  // UI
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  ctx.fillStyle = "white";
  ctx.font = "16px monospace";
  ctx.fillText(`Score: ${score}`, 10, 24);
  ctx.fillText(`Combo: ${combo}`, 10, 44);


// JUDGE TEXT
if (judgeTimer > 0) {
  ctx.globalAlpha = judgeTimer / 0.6;
  ctx.font = "28px monospace";
  ctx.textAlign = "center";

  if (lastJudge === "PERFECT") ctx.fillStyle = "#00ffcc";
  else if (lastJudge === "GOOD") ctx.fillStyle = "#aaff00";
  else ctx.fillStyle = "#ff5555";

  ctx.fillText(
    lastJudge,
    canvas.width / 2,
    HIT_LINE_Y - 30
  );

  ctx.globalAlpha = 1;
  judgeTimer -= delta;
}

  requestAnimationFrame(animate);
}
