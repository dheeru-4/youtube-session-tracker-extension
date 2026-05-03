const WIDGET_ROOT_ID = "yt-session-tracker-widget-root";
const PREFS_KEY = "ytSessionWidgetPrefs";

const defaultPrefs = {
  top: 84,
  right: 16,
  hidden: false,
  tint: "#ef4444"
};

let currentStats = null;
let prefs = { ...defaultPrefs };
let extensionEnabled = true;
let fullscreenActive = false;

if (!document.getElementById(WIDGET_ROOT_ID)) {
  injectWidget();
}

function formatElapsed(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function injectWidget() {
  const style = document.createElement("style");
  style.textContent = `
    #${WIDGET_ROOT_ID} {
      position: fixed;
      top: ${defaultPrefs.top}px;
      right: ${defaultPrefs.right}px;
      z-index: 2147483647;
      font-family: Arial, sans-serif;
      color: #111;
      --ytst-accent: ${defaultPrefs.tint};
      --ytst-accent-border: rgba(239, 68, 68, 0.55);
      --ytst-accent-soft: rgba(239, 68, 68, 0.22);
      --ytst-header-start: rgba(15, 23, 42, 0.98);
      --ytst-header-end: ${defaultPrefs.tint};
    }

    #${WIDGET_ROOT_ID} .ytst-widget {
      width: 240px;
      background: rgba(15, 19, 28, 0.97);
      border: 1px solid var(--ytst-accent-border);
      border-radius: 16px;
      box-shadow: 0 14px 36px rgba(2, 8, 23, 0.58);
      overflow: hidden;
      backdrop-filter: blur(6px);
    }

    #${WIDGET_ROOT_ID}.hidden .ytst-widget {
      display: none;
    }

    #${WIDGET_ROOT_ID} .ytst-launcher {
      display: none;
      position: fixed;
      right: 10px;
      top: 120px;
      z-index: 2147483647;
      border: 1px solid var(--ytst-accent-border);
      background: linear-gradient(135deg, rgba(15, 23, 42, 0.96), var(--ytst-accent));
      color: #f8fafc;
      border-radius: 999px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 10px 26px rgba(2, 8, 23, 0.45);
    }

    #${WIDGET_ROOT_ID}.hidden .ytst-launcher {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    #${WIDGET_ROOT_ID} .ytst-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 10px 10px 12px;
      background: linear-gradient(135deg, var(--ytst-header-start), var(--ytst-header-end));
      color: #f8fafc;
      cursor: move;
      user-select: none;
      font-size: 13px;
      font-weight: 700;
      border-bottom: 1px solid var(--ytst-accent-border);
    }

    #${WIDGET_ROOT_ID} .ytst-controls button {
      border: 1px solid var(--ytst-accent-border);
      background: rgba(15, 23, 42, 0.55);
      color: #ffffff;
      cursor: pointer;
      width: 28px;
      height: 28px;
      border-radius: 999px;
      font-size: 18px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }

    #${WIDGET_ROOT_ID} .ytst-body {
      padding: 12px;
      font-size: 12px;
      color: #e2e8f0;
    }

    #${WIDGET_ROOT_ID} .ytst-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-bottom: 8px;
    }

    #${WIDGET_ROOT_ID} .ytst-card {
      border: 1px solid var(--ytst-accent-soft);
      border-radius: 10px;
      padding: 6px;
      text-align: center;
      background: rgba(15, 23, 42, 0.65);
    }

    #${WIDGET_ROOT_ID} .ytst-value {
      display: block;
      font-size: 15px;
      font-weight: 700;
      color: #f8fafc;
    }

    #${WIDGET_ROOT_ID} .ytst-label {
      color: var(--ytst-accent);
      font-size: 11px;
    }

    #${WIDGET_ROOT_ID} .ytst-meta {
      margin: 0 0 6px;
      color: #cbd5e1;
    }

    #${WIDGET_ROOT_ID} .ytst-theme-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 8px 0 10px;
      font-size: 12px;
      color: #cbd5e1;
    }

    #${WIDGET_ROOT_ID} .ytst-theme-row label {
      font-weight: 600;
    }

    #${WIDGET_ROOT_ID} #ytstTintInput {
      width: 26px;
      height: 26px;
      border: 1px solid var(--ytst-accent-border);
      border-radius: 999px;
      background: transparent;
      padding: 0;
      cursor: pointer;
      overflow: hidden;
    }

    #${WIDGET_ROOT_ID} #ytstTintInput::-webkit-color-swatch-wrapper {
      padding: 0;
      border-radius: 999px;
    }

    #${WIDGET_ROOT_ID} #ytstTintInput::-webkit-color-swatch {
      border: 0;
      border-radius: 999px;
    }

    #${WIDGET_ROOT_ID} .ytst-reset {
      width: 100%;
      border: 0;
      border-radius: 10px;
      background: linear-gradient(135deg, rgba(15, 23, 42, 0.92), var(--ytst-accent));
      color: #fff;
      padding: 8px;
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
    }
  `;
  document.documentElement.appendChild(style);

  const root = document.createElement("div");
  root.id = WIDGET_ROOT_ID;
  root.innerHTML = `
    <div class="ytst-widget">
      <div class="ytst-header" id="ytstDragHandle">
        <span>YouTube Session</span>
        <div class="ytst-controls">
          <button id="ytstHideBtn" title="Hide">×</button>
        </div>
      </div>
      <div class="ytst-body">
        <div class="ytst-grid">
          <div class="ytst-card"><span class="ytst-value" id="ytstTotal">0</span><span class="ytst-label">Total</span></div>
          <div class="ytst-card"><span class="ytst-value" id="ytstVideos">0</span><span class="ytst-label">Videos</span></div>
          <div class="ytst-card"><span class="ytst-value" id="ytstShorts">0</span><span class="ytst-label">Shorts</span></div>
        </div>
        <p class="ytst-meta" id="ytstStarted">Session started: -</p>
        <p class="ytst-meta" id="ytstElapsed">Elapsed: 00:00:00</p>
        <div class="ytst-theme-row">
          <label for="ytstTintInput">Tint</label>
          <input type="color" id="ytstTintInput" value="${defaultPrefs.tint}" />
        </div>
        <button class="ytst-reset" id="ytstResetBtn">Reset Session Count</button>
      </div>
    </div>
    <button class="ytst-launcher" id="ytstLauncherBtn" title="Show tracker">
      Show tracker
    </button>
  `;
  document.documentElement.appendChild(root);

  wireInteractions(root);
  setupLiveUpdates();
  setupFullscreenHandling();
  void loadPrefs(root);
  void loadExtensionState();
  void loadStats();
  setInterval(renderElapsed, 1000);
}

function wireInteractions(root) {
  const dragHandle = root.querySelector("#ytstDragHandle");
  const hideBtn = root.querySelector("#ytstHideBtn");
  const launcherBtn = root.querySelector("#ytstLauncherBtn");
  const resetBtn = root.querySelector("#ytstResetBtn");
  const tintInput = root.querySelector("#ytstTintInput");

  let startMouseX = 0;
  let startMouseY = 0;
  let startTop = 0;
  let startRight = 0;
  let dragging = false;

  dragHandle.addEventListener("mousedown", (event) => {
    dragging = true;
    startMouseX = event.clientX;
    startMouseY = event.clientY;
    startTop = parseInt(root.style.top || `${defaultPrefs.top}`, 10);
    startRight = parseInt(root.style.right || `${defaultPrefs.right}`, 10);
    event.preventDefault();
  });

  window.addEventListener("mousemove", (event) => {
    if (!dragging) {
      return;
    }

    const deltaX = event.clientX - startMouseX;
    const deltaY = event.clientY - startMouseY;
    const nextTop = Math.max(8, startTop + deltaY);
    const nextRight = Math.max(8, startRight - deltaX);
    root.style.top = `${nextTop}px`;
    root.style.right = `${nextRight}px`;
    root.style.left = "auto";
  });

  window.addEventListener("mouseup", () => {
    if (!dragging) {
      return;
    }

    dragging = false;
    prefs.top = parseInt(root.style.top, 10);
    prefs.right = parseInt(root.style.right, 10);
    void savePrefs();
  });

  hideBtn.addEventListener("click", () => {
    prefs.hidden = true;
    applyHiddenState(root);
    void savePrefs();
  });

  launcherBtn.addEventListener("click", () => {
    prefs.hidden = false;
    applyHiddenState(root);
    void savePrefs();
  });

  tintInput.addEventListener("input", (event) => {
    prefs.tint = normalizeHexColor(event.target.value);
    applyTintTheme(root);
    void savePrefs();
  });

  resetBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "RESET_STATS" }, () => {
      void chrome.runtime.lastError;
    });
  });
}

function applyHiddenState(root) {
  root.classList.toggle("hidden", Boolean(prefs.hidden));
}

function normalizeHexColor(value) {
  if (typeof value !== "string") {
    return defaultPrefs.tint;
  }

  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  return defaultPrefs.tint;
}

function hexToRgb(hex) {
  const normalized = normalizeHexColor(hex).slice(1);
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return { r, g, b };
}

function applyTintTheme(root) {
  const tint = normalizeHexColor(prefs.tint);
  prefs.tint = tint;
  const { r, g, b } = hexToRgb(tint);

  root.style.setProperty("--ytst-accent", tint);
  root.style.setProperty("--ytst-accent-border", `rgba(${r}, ${g}, ${b}, 0.55)`);
  root.style.setProperty("--ytst-accent-soft", `rgba(${r}, ${g}, ${b}, 0.22)`);
  root.style.setProperty("--ytst-header-end", tint);
  root.style.setProperty("--ytst-header-start", "rgba(15, 23, 42, 0.98)");

  const tintInput = root.querySelector("#ytstTintInput");
  if (tintInput) {
    tintInput.value = tint;
  }
}

async function loadPrefs(root) {
  let storedPrefs = {};
  try {
    const data = await chrome.storage.local.get(PREFS_KEY);
    storedPrefs = data[PREFS_KEY] || {};
  } catch (_error) {
    // Ignore transient extension storage errors.
  }

  prefs = { ...defaultPrefs, ...storedPrefs };
  if (!root || !root.isConnected) {
    return;
  }

  const maxTop = Math.max(8, window.innerHeight - 80);
  const maxRight = Math.max(8, window.innerWidth - 80);
  prefs.top = Math.min(Math.max(8, prefs.top), maxTop);
  prefs.right = Math.min(Math.max(8, prefs.right), maxRight);
  root.style.top = `${prefs.top}px`;
  root.style.right = `${prefs.right}px`;
  root.style.left = "auto";
  applyTintTheme(root);
  applyHiddenState(root);
}

async function savePrefs() {
  try {
    await chrome.storage.local.set({ [PREFS_KEY]: prefs });
  } catch (_error) {
    // Ignore transient extension storage errors.
  }
}

function setupLiveUpdates() {
  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === "EXTENSION_STATE_CHANGED") {
      extensionEnabled = Boolean(message.enabled);
      applyExtensionEnabledState();
      return;
    }

    if (!message || message.type !== "STATS_UPDATED" || !message.stats) {
      return;
    }
    renderStats(message.stats);
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "session") {
      return;
    }

    const statsChange = changes.youtubeSessionStats;
    if (!statsChange || !statsChange.newValue) {
      return;
    }

    renderStats(statsChange.newValue);
  });
}

function applyExtensionEnabledState() {
  updateRootDisplayState();
}

function updateRootDisplayState() {
  const root = document.getElementById(WIDGET_ROOT_ID);
  if (!root) {
    return;
  }

  const shouldShow = extensionEnabled && !fullscreenActive;
  root.style.display = shouldShow ? "block" : "none";
}

function isFullscreenActive() {
  return Boolean(
    document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
  );
}

function setupFullscreenHandling() {
  const updateFullscreenState = () => {
    fullscreenActive = isFullscreenActive();
    updateRootDisplayState();
  };

  updateFullscreenState();
  document.addEventListener("fullscreenchange", updateFullscreenState);
  document.addEventListener("webkitfullscreenchange", updateFullscreenState);
  document.addEventListener("mozfullscreenchange", updateFullscreenState);
  document.addEventListener("MSFullscreenChange", updateFullscreenState);
}

function renderStats(stats) {
  currentStats = stats;
  document.getElementById("ytstTotal").textContent = String(stats.totalWatched || 0);
  document.getElementById("ytstVideos").textContent = String(stats.videosWatched || 0);
  document.getElementById("ytstShorts").textContent = String(stats.shortsWatched || 0);
  const started = stats.sessionStartedAt
    ? new Date(stats.sessionStartedAt).toLocaleTimeString()
    : "-";
  document.getElementById("ytstStarted").textContent = `Session started: ${started}`;
  renderElapsed();
}

function renderElapsed() {
  const elapsedElement = document.getElementById("ytstElapsed");
  if (!elapsedElement) {
    return;
  }

  if (!currentStats || !currentStats.sessionStartedAt) {
    elapsedElement.textContent = "Elapsed: 00:00:00";
    return;
  }

  const elapsedMs = Date.now() - currentStats.sessionStartedAt;
  elapsedElement.textContent = `Elapsed: ${formatElapsed(elapsedMs)}`;
}

async function loadStats() {
  chrome.runtime.sendMessage({ type: "GET_STATS" }, (response) => {
    if (chrome.runtime.lastError || !response || !response.ok || !response.stats) {
      return;
    }
    renderStats(response.stats);
  });
}

async function loadExtensionState() {
  chrome.runtime.sendMessage({ type: "GET_EXTENSION_STATE" }, (response) => {
    if (chrome.runtime.lastError || !response || !response.ok) {
      return;
    }

    extensionEnabled = Boolean(response.enabled);
    applyExtensionEnabledState();
  });
}
