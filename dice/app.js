(() => {
  "use strict";

  const STORAGE_KEY = "pages-dice-settings-v1";
  const HISTORY_KEY = "pages-dice-history-v1";
  const FACE_COUNT = 6;
  const MAX_DICE = 6;
  const MAX_HISTORY = 20;
  const ROLL_MS = 1150;

  const FACE_ROTATION = {
    1: { x: 0, y: 0 },
    6: { x: 0, y: 180 },
    3: { x: -90, y: 0 },
    4: { x: 90, y: 0 },
    2: { x: 0, y: -90 },
    5: { x: 0, y: 90 },
  };

  const $ = (id) => document.getElementById(id);

  const diceRow = $("dice-row");
  const resultEl = $("result");
  const hintEl = $("hint");
  const rollBtn = $("roll-btn");
  const historyList = $("history-list");
  const settingsEl = $("settings");
  const backdrop = $("backdrop");
  const weightsEl = $("weights");
  const countRow = $("count-row");
  const soundToggle = $("sound-toggle");

  const defaultSettings = () => ({
    weights: [1, 1, 1, 1, 1, 1],
    count: 1,
    sound: true,
  });

  let settings = loadSettings();
  let history = loadHistory();
  let rolling = false;
  let cubes = [];
  let audioCtx = null;

  function clampWeight(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!raw || typeof raw !== "object") return defaultSettings();
      const weights = Array.isArray(raw.weights) ? raw.weights.slice(0, FACE_COUNT).map(clampWeight) : defaultSettings().weights;
      while (weights.length < FACE_COUNT) weights.push(1);
      const count = Math.max(1, Math.min(MAX_DICE, Number(raw.count) || 1));
      return { weights, count, sound: raw.sound !== false };
    } catch {
      return defaultSettings();
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* private mode */
    }
  }

  function loadHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(raw) ? raw.slice(0, MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
    } catch {
      /* private mode */
    }
  }

  function weightTotal(weights) {
    return weights.reduce((sum, w) => sum + w, 0);
  }

  function probabilities(weights) {
    const total = weightTotal(weights);
    if (total <= 0) return weights.map(() => 100 / FACE_COUNT);
    return weights.map((w) => (w / total) * 100);
  }

  function randomUnit() {
    if (globalThis.crypto && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
    return Math.random();
  }

  function pickFace(weights) {
    const total = weightTotal(weights);
    if (total <= 0) return 1 + Math.floor(randomUnit() * FACE_COUNT);
    let ticket = randomUnit() * total;
    for (let i = 0; i < weights.length; i++) {
      ticket -= weights[i];
      if (ticket < 0) return i + 1;
    }
    for (let i = weights.length - 1; i >= 0; i--) {
      if (weights[i] > 0) return i + 1;
    }
    return FACE_COUNT;
  }

  function pipMarkup() {
    return Array.from({ length: 9 }, (_, i) => `<span class="pip p${i + 1}"></span>`).join("");
  }

  function faceMarkup(face) {
    return `<div class="face face-${face}">${pipMarkup()}</div>`;
  }

  function createDie(index) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "die-btn";
    btn.setAttribute("aria-label", `サイコロ${index + 1}を振る`);
    btn.innerHTML = `
      <div class="scene">
        <div class="tilt">
          <div class="cube">
            ${[1, 2, 3, 4, 5, 6].map(faceMarkup).join("")}
          </div>
        </div>
      </div>
      <div class="shadow"></div>
    `;
    btn.addEventListener("click", roll);
    const cube = btn.querySelector(".cube");
    return { btn, cube, rotation: { x: -12, y: 18 } };
  }

  function applyDieSize() {
    const px = Math.round(
      settings.count === 1
        ? Math.min(window.innerWidth * 0.42, 168)
        : settings.count <= 3
          ? Math.min(window.innerWidth * 0.28, 120)
          : Math.min(window.innerWidth * 0.22, 96)
    );
    diceRow.style.setProperty("--size", `${px}px`);
    diceRow.style.setProperty("--half", `${px / 2 - 0.4}px`);
  }

  function renderDice() {
    diceRow.innerHTML = "";
    cubes = [];
    applyDieSize();
    for (let i = 0; i < settings.count; i++) {
      const die = createDie(i);
      diceRow.appendChild(die.btn);
      cubes.push(die);
    }
  }

  function formatPct(value) {
    return `${value.toFixed(1)}%`;
  }

  function renderWeights() {
    const pcts = probabilities(settings.weights);
    weightsEl.innerHTML = "";
    for (let i = 0; i < FACE_COUNT; i++) {
      const row = document.createElement("div");
      row.className = "weight-row";
      row.innerHTML = `
        <span class="weight-face">${i + 1}</span>
        <input type="range" min="0" max="100" step="1" value="${settings.weights[i]}" aria-label="${i + 1}の出やすさ">
        <input type="number" min="0" max="100" step="1" value="${settings.weights[i]}" aria-label="${i + 1}の重み">
        <span class="weight-pct">${formatPct(pcts[i])}</span>
      `;
      const range = row.querySelector('input[type="range"]');
      const number = row.querySelector('input[type="number"]');
      const apply = (value) => {
        settings.weights[i] = clampWeight(value);
        saveSettings();
        syncWeightInputs();
      };
      range.addEventListener("input", () => apply(range.value));
      number.addEventListener("change", () => apply(number.value));
      weightsEl.appendChild(row);
    }
  }

  function syncWeightInputs() {
    const pcts = probabilities(settings.weights);
    [...weightsEl.children].forEach((row, i) => {
      row.querySelector('input[type="range"]').value = String(settings.weights[i]);
      row.querySelector('input[type="number"]').value = String(settings.weights[i]);
      row.querySelector(".weight-pct").textContent = formatPct(pcts[i]);
    });
  }

  function renderCount() {
    countRow.innerHTML = "";
    for (let n = 1; n <= MAX_DICE; n++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "count-btn";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", n === settings.count ? "true" : "false");
      btn.textContent = String(n);
      btn.addEventListener("click", () => {
        settings.count = n;
        saveSettings();
        renderCount();
        renderDice();
        resultEl.textContent = "";
      });
      countRow.appendChild(btn);
    }
  }

  function renderHistory() {
    historyList.innerHTML = "";
    if (!history.length) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "まだありません";
      historyList.appendChild(empty);
      return;
    }
    history.forEach((entry) => {
      const li = document.createElement("li");
      li.textContent = entry.label;
      historyList.appendChild(li);
    });
  }

  function nextRotation(current, face) {
    const target = FACE_ROTATION[face];
    const spinX = 360 * (3 + Math.floor(randomUnit() * 2));
    const spinY = 360 * (3 + Math.floor(randomUnit() * 3));
    const baseX = Math.ceil((current.x + 1) / 360) * 360;
    const baseY = Math.ceil((current.y + 1) / 360) * 360;
    return { x: baseX + spinX + target.x, y: baseY + spinY + target.y };
  }

  function ensureAudio() {
    if (!settings.sound) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playRollSound() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180 + randomUnit() * 220, t);
      filter.type = "bandpass";
      filter.frequency.value = 900;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    }
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(140, now + 0.95);
    thud.frequency.exponentialRampToValueAtTime(70, now + 1.12);
    thudGain.gain.setValueAtTime(0.0001, now + 0.95);
    thudGain.gain.exponentialRampToValueAtTime(0.12, now + 0.97);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.14);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now + 0.95);
    thud.stop(now + 1.16);
  }

  function vibrate() {
    if (navigator.vibrate) navigator.vibrate(rolling ? 18 : [12, 30, 18]);
  }

  function setBusy(busy) {
    rolling = busy;
    rollBtn.disabled = busy;
    cubes.forEach((die) => {
      die.btn.disabled = busy;
    });
  }

  function roll() {
    if (rolling) return;
    setBusy(true);
    hintEl.textContent = "ころころ…";
    resultEl.textContent = "…";
    playRollSound();
    vibrate();

    const faces = Array.from({ length: settings.count }, () => pickFace(settings.weights));
    cubes.forEach((die, i) => {
      die.rotation = nextRotation(die.rotation, faces[i]);
      die.cube.classList.add("rolling");
      die.cube.style.transform = `rotateX(${die.rotation.x}deg) rotateY(${die.rotation.y}deg)`;
    });

    window.setTimeout(() => {
      const total = faces.reduce((sum, n) => sum + n, 0);
      resultEl.textContent = faces.length === 1 ? String(faces[0]) : `${faces.join(" + ")} ＝ ${total}`;
      hintEl.textContent = "もう一度振る";
      history.unshift({
        faces,
        label: faces.length === 1 ? String(faces[0]) : `${faces.join("+")}＝${total}`,
      });
      history = history.slice(0, MAX_HISTORY);
      saveHistory();
      renderHistory();
      cubes.forEach((die) => die.cube.classList.remove("rolling"));
      setBusy(false);
    }, ROLL_MS);
  }

  function openSettings() {
    settingsEl.hidden = false;
    backdrop.hidden = false;
    $("close-settings").focus();
  }

  function closeSettings() {
    settingsEl.hidden = true;
    backdrop.hidden = true;
    $("open-settings").focus();
  }

  $("open-settings").addEventListener("click", openSettings);
  $("close-settings").addEventListener("click", closeSettings);
  backdrop.addEventListener("click", closeSettings);
  rollBtn.addEventListener("click", roll);
  $("clear-history").addEventListener("click", () => {
    history = [];
    saveHistory();
    renderHistory();
  });
  $("reset-weights").addEventListener("click", () => {
    settings.weights = [1, 1, 1, 1, 1, 1];
    saveSettings();
    syncWeightInputs();
  });
  soundToggle.checked = settings.sound;
  soundToggle.addEventListener("change", () => {
    settings.sound = soundToggle.checked;
    saveSettings();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !settingsEl.hidden) closeSettings();
    if ((event.key === " " || event.key === "Enter") && settingsEl.hidden && event.target === document.body) {
      event.preventDefault();
      roll();
    }
  });

  window.addEventListener("resize", applyDieSize);

  renderDice();
  renderWeights();
  renderCount();
  renderHistory();
})();
