/* ==========================================================================
   CONFIGURAÇÕES PRINCIPAIS — EDITE AQUI QUANDO QUISER PERSONALIZAR
   ========================================================================== */
const CONFIG = {
  // Data e hora do pedido de namoro (formato: YYYY-MM-DDTHH:mm:ss)
  // Usada no contador ao vivo dentro da carta
  dataEspecial: "2026-12-28T00:00:00",

  // Música em MP3:
  // Quando quiser usar a música de vocês, coloque o arquivo (ex: musica.mp3)
  // na mesma pasta do index.html e troque usarArquivoMp3 para true.
  // Enquanto estiver false (ou se o MP3 não carregar), toca automaticamente
  // uma melodia romântica de piano/caixa de música gerada em tempo real!
  usarArquivoMp3: false,
  caminhoMp3: "musica.mp3",
  volumeMp3: 0.65,
};

/* ==========================================================================
   ELEMENTOS DA PÁGINA
   ========================================================================== */
const envelopeScene = document.getElementById("envelope-scene");
const envelope = document.getElementById("envelope");
const letterModal = document.getElementById("letter-modal");
const closeLetterBtn = document.getElementById("close-letter-btn");
const loveBurstBtn = document.getElementById("love-burst-btn");
const musicToggleBtn = document.getElementById("music-toggle");
const musicLabel = musicToggleBtn.querySelector(".music-label");
const loveCounterEl = document.getElementById("love-counter");
const bgAudio = document.getElementById("bg-audio");
const revealItems = Array.from(document.querySelectorAll(".reveal-item"));

let isOpened = false;
let revealTimers = [];

/* ==========================================================================
   PLAYER DE MÚSICA (MP3 OPCIONAL + MELODIA ROMÂNTICA NATIVA PARA IPHONE)
   ========================================================================== */
class RomanticMusicEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.usingMp3 = false;
    this.loopTimer = null;
    this.stepIndex = 0;

    // Progressão romântica suave (Fá maior / Ré menor / Sib maior / Dó maior)
    // Frequências em Hz para criar um dedilhado delicado de piano/caixa de música
    this.melodySteps = [
      // Compasso 1: Fmaj7
      { notes: [174.61, 261.63, 349.23, 523.25], dur: 1.5 },
      { notes: [440.0], dur: 0.75 },
      { notes: [523.25], dur: 0.75 },
      { notes: [659.25], dur: 1.5 },
      // Compasso 2: Dm7
      { notes: [146.83, 220.0, 349.23, 587.33], dur: 1.5 },
      { notes: [523.25], dur: 0.75 },
      { notes: [440.0], dur: 0.75 },
      { notes: [392.0], dur: 1.5 },
      // Compasso 3: Bbmaj7
      { notes: [116.54, 233.08, 349.23, 440.0], dur: 1.5 },
      { notes: [466.16], dur: 0.75 },
      { notes: [523.25], dur: 0.75 },
      { notes: [587.33], dur: 1.5 },
      // Compasso 4: C9sus4 -> C
      { notes: [130.81, 261.63, 392.0, 523.25], dur: 1.5 },
      { notes: [440.0], dur: 0.75 },
      { notes: [392.0], dur: 0.75 },
      { notes: [329.63], dur: 1.5 },
    ];
  }

  async start() {
    if (this.isPlaying) return;

    // 1) Tenta tocar o MP3 configurado (se ativado)
    if (CONFIG.usarArquivoMp3 && CONFIG.caminhoMp3) {
      try {
        if (!bgAudio.src) {
          bgAudio.src = CONFIG.caminhoMp3;
        }
        bgAudio.volume = CONFIG.volumeMp3;
        await bgAudio.play();
        this.usingMp3 = true;
        this.isPlaying = true;
        this.updateUi();
        return;
      } catch (err) {
        // Se o MP3 não existir ou falhar, cai automaticamente na melodia nativa
        this.usingMp3 = false;
      }
    }

    // 2) Melodia romântica nativa via Web Audio API (funciona 100% no iOS Safari)
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.001;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.22, now, 0.45);

    this.isPlaying = true;
    this.updateUi();
    this.scheduleNextStep();
  }

  playTone(freq, delay, duration, isBass) {
    if (!this.ctx || !this.masterGain) return;
    const startTime = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = isBass ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(isBass ? 750 : 1850, startTime);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = isBass ? 0.08 : 0.14;

    const peak = isBass ? 0.28 : 0.22;
    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(peak, startTime + 0.045);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 1.15);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.masterGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 1.3);
    overtone.stop(startTime + duration + 1.3);
  }

  scheduleNextStep() {
    if (!this.isPlaying || this.usingMp3) return;

    const step = this.melodySteps[this.stepIndex % this.melodySteps.length];
    this.stepIndex += 1;

    step.notes.forEach((freq, idx) => {
      const arpeggioOffset = idx * 0.08;
      this.playTone(freq, arpeggioOffset, step.dur, idx === 0 && step.notes.length > 1);
    });

    this.loopTimer = window.setTimeout(() => {
      this.scheduleNextStep();
    }, step.dur * 720);
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPlaying = false;

    if (this.usingMp3) {
      bgAudio.pause();
    } else {
      window.clearTimeout(this.loopTimer);
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.2);
      }
    }

    this.updateUi();
  }

  toggle() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.start();
    }
  }

  updateUi() {
    musicToggleBtn.classList.remove("hidden");
    musicToggleBtn.classList.toggle("is-playing", this.isPlaying);
    musicToggleBtn.setAttribute("aria-pressed", String(this.isPlaying));
    musicLabel.textContent = this.isPlaying ? "Tocando" : "Pausada";
  }
}

const musicEngine = new RomanticMusicEngine();

/* ==========================================================================
   ABERTURA E FECHAMENTO DA CARTA
   ========================================================================== */
function openLetter() {
  if (isOpened) return;
  isOpened = true;

  // Inicia música no exato gesto do toque (exigência do Safari no iPhone)
  musicEngine.start();

  // Ativa a abertura 3D do envelope e a subida da folha
  envelope.classList.add("is-opening");

  // Explosão suave de brilhos e corações a partir do selo de cera
  const sealRect = document.getElementById("wax-seal").getBoundingClientRect();
  spawnHeartBurst(sealRect.left + sealRect.width / 2, sealRect.top + sealRect.height / 2, 16);

  // Intensifica as pétalas no fundo
  ambientScene.setCelebrationMode(true);

  // Após o envelope abrir e a folha subir, exibe a carta em tela cheia
  window.setTimeout(() => {
    envelopeScene.classList.add("is-hidden");
    letterModal.classList.add("is-visible");
    letterModal.setAttribute("aria-hidden", "false");
    revealLetterContent();
  }, 980);
}

function revealLetterContent() {
  clearRevealTimers();
  revealItems.forEach((item, index) => {
    const timer = window.setTimeout(() => {
      item.classList.add("is-shown");
    }, 160 + index * 145);
    revealTimers.push(timer);
  });
}

function clearRevealTimers() {
  revealTimers.forEach((t) => window.clearTimeout(t));
  revealTimers = [];
}

function closeLetter() {
  if (!isOpened) return;
  isOpened = false;
  clearRevealTimers();

  letterModal.classList.remove("is-visible");
  letterModal.setAttribute("aria-hidden", "true");
  ambientScene.setCelebrationMode(false);

  window.setTimeout(() => {
    revealItems.forEach((item) => item.classList.remove("is-shown"));
    envelopeScene.classList.remove("is-hidden");
    envelope.classList.remove("is-opening");
  }, 420);
}

/* ==========================================================================
   CONTADOR AO VIVO DESDE 28/12
   ========================================================================== */
function updateLoveCounter() {
  const start = new Date(CONFIG.dataEspecial);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();

  if (Number.isNaN(start.getTime())) {
    loveCounterEl.textContent = "28/12 • Para sempre";
    return;
  }

  if (diffMs < 0) {
    loveCounterEl.textContent = "28/12 • O começo da nossa história";
    return;
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const diaTxt = days === 1 ? "dia" : "dias";
  const pad = (n) => String(n).padStart(2, "0");

  loveCounterEl.textContent = `${days} ${diaTxt}, ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

/* ==========================================================================
   CORAÇÕES FLUTUANTES INTERATIVOS
   ========================================================================== */
function spawnHeartBurst(originX, originY, count = 14) {
  const symbols = ["♥", "✦", "♡", "♥"];
  const colors = ["#e37b96", "#e6c280", "#d43f5e", "#f7c2d0"];

  for (let i = 0; i < count; i += 1) {
    const el = document.createElement("span");
    el.className = "floating-heart";
    el.textContent = symbols[i % symbols.length];

    const offsetX = (Math.random() - 0.5) * 70;
    const offsetY = (Math.random() - 0.5) * 24;
    const drift = (Math.random() - 0.5) * 160;
    const rise = -(120 + Math.random() * 190);
    const rot = (Math.random() - 0.5) * 70;
    const dur = 1.6 + Math.random() * 1.2;
    const size = 14 + Math.random() * 15;

    el.style.left = `${originX + offsetX}px`;
    el.style.top = `${originY + offsetY}px`;
    el.style.fontSize = `${size}px`;
    el.style.color = colors[i % colors.length];
    el.style.setProperty("--drift", `${drift}px`);
    el.style.setProperty("--rise", `${rise}px`);
    el.style.setProperty("--rot", `${rot}deg`);
    el.style.setProperty("--dur", `${dur}s`);

    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), dur * 1000 + 80);
  }
}

/* ==========================================================================
   CANVAS DE FUNDO (ESTRELAS CINTILANTES, BRILHOS DOURADOS E PÉTALAS)
   ========================================================================== */
class AmbientCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.stars = [];
    this.petals = [];
    this.celebrating = false;

    this.resize();
    this.seed();
    window.addEventListener("resize", () => this.resize());
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  seed() {
    const starCount = Math.min(70, Math.floor((this.width * this.height) / 14000));
    this.stars = Array.from({ length: Math.max(36, starCount) }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 0.7 + Math.random() * 1.6,
      alpha: 0.2 + Math.random() * 0.7,
      speed: 0.006 + Math.random() * 0.015,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.45,
    }));

    this.petals = Array.from({ length: 18 }, () => this.createPetal(true));
  }

  createPetal(randomY = false) {
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : -20 - Math.random() * 60,
      size: 5 + Math.random() * 6,
      speedY: 0.35 + Math.random() * 0.65,
      speedX: (Math.random() - 0.5) * 0.45,
      swingAmp: 0.4 + Math.random() * 0.9,
      swingPhase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.025,
      alpha: 0.25 + Math.random() * 0.4,
      hue: Math.random() > 0.35 ? "227, 123, 150" : "230, 194, 128",
    };
  }

  setCelebrationMode(active) {
    this.celebrating = active;
    if (active && this.petals.length < 34) {
      while (this.petals.length < 34) {
        this.petals.push(this.createPetal(false));
      }
    }
  }

  animate() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Estrelas e brilhos dourados
    for (const s of this.stars) {
      s.phase += s.speed;
      const glow = 0.25 + ((Math.sin(s.phase) + 1) / 2) * s.alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.warm
        ? `rgba(242, 212, 155, ${glow})`
        : `rgba(255, 240, 246, ${glow})`;
      ctx.fill();
    }

    // Pétalas delicadas caindo suavemente
    const visiblePetals = this.celebrating ? this.petals.length : 14;
    for (let i = 0; i < visiblePetals; i += 1) {
      const p = this.petals[i];
      p.swingPhase += 0.015;
      p.y += p.speedY * (this.celebrating ? 1.2 : 0.85);
      p.x += p.speedX + Math.sin(p.swingPhase) * p.swingAmp * 0.45;
      p.angle += p.spin;

      if (p.y > this.height + 24) {
        this.petals[i] = this.createPetal(false);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = `rgba(${p.hue}, ${this.celebrating ? p.alpha + 0.12 : p.alpha * 0.7})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(this.animate);
  }
}

const ambientScene = new AmbientCanvas(document.getElementById("ambient-canvas"));

/* ==========================================================================
   EVENTOS
   ========================================================================== */
envelope.addEventListener("click", openLetter);
envelope.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openLetter();
  }
});

closeLetterBtn.addEventListener("click", closeLetter);

musicToggleBtn.addEventListener("click", () => {
  musicEngine.toggle();
});

loveBurstBtn.addEventListener("click", (event) => {
  const rect = event.currentTarget.getBoundingClientRect();
  spawnHeartBurst(rect.left + rect.width / 2, rect.top, 18);
});

// Atualiza contador imediatamente e a cada segundo
updateLoveCounter();
window.setInterval(updateLoveCounter, 1000);
