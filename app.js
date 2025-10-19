const waveCanvas = document.getElementById("waveCanvas");
const specCanvas = document.getElementById("specCanvas");
const wctx = waveCanvas.getContext("2d");
const sctx = specCanvas.getContext("2d");

const ui = {
  mode: document.getElementById("mode"),
  carrier: document.getElementById("carrier"),
  mod: document.getElementById("mod"),
  depth: document.getElementById("depth"),
  noise: document.getElementById("noise"),
  carrierVal: document.getElementById("carrierVal"),
  modVal: document.getElementById("modVal"),
  depthVal: document.getElementById("depthVal"),
  noiseVal: document.getElementById("noiseVal"),
  toggleBtn: document.getElementById("toggleBtn"),
  burstBtn: document.getElementById("burstBtn"),
  stats: document.getElementById("stats")
};

const sampleRate = 1000;
const N = 512;
const state = {
  running: true,
  t: 0,
  burst: 0,
  samples: new Float32Array(N),
  spectrum: new Float32Array(N / 2)
};

function syncLabels() {
  ui.carrierVal.textContent = `${ui.carrier.value} Hz`;
  ui.modVal.textContent = `${ui.mod.value} Hz`;
  ui.depthVal.textContent = (Number(ui.depth.value) / 100).toFixed(2);
  ui.noiseVal.textContent = `${ui.noise.value}%`;
}

function signalAt(time) {
  const fc = Number(ui.carrier.value);
  const fm = Number(ui.mod.value);
  const idx = Number(ui.depth.value) / 100;
  const mode = ui.mode.value;
  const noise = Number(ui.noise.value) / 100;

  const modulator = Math.sin(2 * Math.PI * fm * time);
  let y = 0;

  if (mode === "AM") {
    const env = 1 + idx * modulator + state.burst * 0.6 * Math.sin(2 * Math.PI * 0.8 * time);
    y = env * Math.sin(2 * Math.PI * fc * time);
  } else if (mode === "FM") {
    const instFreq = fc + idx * 80 * modulator + state.burst * 30 * Math.sin(2 * Math.PI * 0.7 * time);
    y = Math.sin(2 * Math.PI * instFreq * time);
  } else {
    const phase = 2 * Math.PI * fc * time + idx * 3 * modulator + state.burst * 1.7 * Math.sin(2 * Math.PI * 0.5 * time);
    y = Math.sin(phase);
  }

  y += (Math.random() * 2 - 1) * noise;
  return y;
}

function computeSamples(dt) {
  state.t += dt * 0.001;
  state.burst *= 0.985;

  const baseTime = state.t;
  for (let i = 0; i < N; i += 1) {
    const time = baseTime + i / sampleRate;
    state.samples[i] = signalAt(time);
  }
}

function computeSpectrum() {
  const bins = state.spectrum.length;
  for (let k = 0; k < bins; k += 1) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n += 1) {
      const angle = (2 * Math.PI * k * n) / N;
      const s = state.samples[n];
      re += s * Math.cos(angle);
      im -= s * Math.sin(angle);
    }
    state.spectrum[k] = Math.hypot(re, im) / N;
  }
}

function drawWave() {
  wctx.clearRect(0, 0, waveCanvas.width, waveCanvas.height);
  wctx.fillStyle = "rgba(18, 10, 24, 0.94)";
  wctx.fillRect(0, 0, waveCanvas.width, waveCanvas.height);

  wctx.strokeStyle = "rgba(255, 206, 154, 0.16)";
  for (let y = 0; y < waveCanvas.height; y += 34) {
    wctx.beginPath();
    wctx.moveTo(0, y);
    wctx.lineTo(waveCanvas.width, y);
    wctx.stroke();
  }

  const mid = waveCanvas.height * 0.5;
  const scaleY = waveCanvas.height * 0.32;

  wctx.strokeStyle = "rgba(255, 221, 185, 0.95)";
  wctx.lineWidth = 2;
  wctx.beginPath();
  for (let i = 0; i < N; i += 1) {
    const x = (i / (N - 1)) * waveCanvas.width;
    const y = mid - state.samples[i] * scaleY;
    if (i === 0) wctx.moveTo(x, y);
    else wctx.lineTo(x, y);
  }
  wctx.stroke();

  wctx.strokeStyle = "rgba(255, 170, 116, 0.55)";
  wctx.setLineDash([6, 6]);
  wctx.beginPath();
  wctx.moveTo(0, mid);
  wctx.lineTo(waveCanvas.width, mid);
  wctx.stroke();
  wctx.setLineDash([]);
}

function drawSpectrum() {
  sctx.clearRect(0, 0, specCanvas.width, specCanvas.height);
  sctx.fillStyle = "rgba(16, 10, 22, 0.95)";
  sctx.fillRect(0, 0, specCanvas.width, specCanvas.height);

  const bins = state.spectrum.length;
  let maxV = 0.0001;
  for (let i = 1; i < bins; i += 1) maxV = Math.max(maxV, state.spectrum[i]);

  sctx.strokeStyle = "rgba(255, 204, 150, 0.12)";
  for (let x = 0; x < specCanvas.width; x += 70) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, specCanvas.height);
    sctx.stroke();
  }

  for (let i = 1; i < bins; i += 1) {
    const x = (i / bins) * specCanvas.width;
    const h = (state.spectrum[i] / maxV) * (specCanvas.height - 30);
    const hue = 24 + (i / bins) * 40;
    sctx.fillStyle = `hsla(${hue.toFixed(1)} 92% 68% / 0.86)`;
    sctx.fillRect(x, specCanvas.height - h - 12, 2.2, h);
  }
}

function dominantFrequency() {
  let idx = 1;
  let max = state.spectrum[1];
  for (let i = 2; i < state.spectrum.length; i += 1) {
    if (state.spectrum[i] > max) {
      max = state.spectrum[i];
      idx = i;
    }
  }
  return (idx * sampleRate) / N;
}

function updateStats() {
  const rms = Math.sqrt(state.samples.reduce((acc, v) => acc + v * v, 0) / state.samples.length);
  const dom = dominantFrequency();
  const mode = ui.mode.value;
  ui.stats.innerHTML = [
    `Mode: <strong>${mode}</strong>`,
    `RMS Amplitude: <strong>${rms.toFixed(3)}</strong>`,
    `Dominant Frequency: <strong>${dom.toFixed(1)} Hz</strong>`
  ].join("<br />");
}

let last = 0;
function frame(ts) {
  if (!last) last = ts;
  const dt = Math.min(42, ts - last);
  last = ts;

  if (state.running) {
    computeSamples(dt);
    computeSpectrum();
  }

  drawWave();
  drawSpectrum();
  updateStats();

  requestAnimationFrame(frame);
}

for (const k of ["carrier", "mod", "depth", "noise", "mode"]) {
  ui[k].addEventListener("input", syncLabels);
}

ui.toggleBtn.addEventListener("click", () => {
  state.running = !state.running;
  ui.toggleBtn.textContent = state.running ? "Pause" : "Resume";
});

ui.burstBtn.addEventListener("click", () => {
  state.burst = 1;
});

syncLabels();
computeSamples(16);
computeSpectrum();
requestAnimationFrame(frame);
