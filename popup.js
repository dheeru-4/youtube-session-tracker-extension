function formatSessionTime(timestamp) {
  if (!timestamp) {
    return "-";
  }

  return new Date(timestamp).toLocaleTimeString();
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

let currentStats = null;

function renderElapsed() {
  if (!currentStats || !currentStats.sessionStartedAt) {
    document.getElementById("sessionElapsed").textContent = "Elapsed: 00:00:00";
    return;
  }

  const elapsedMs = Date.now() - currentStats.sessionStartedAt;
  document.getElementById("sessionElapsed").textContent =
    `Elapsed: ${formatElapsed(elapsedMs)}`;
}

function render(stats) {
  currentStats = stats;
  document.getElementById("totalCount").textContent = String(stats.totalWatched);
  document.getElementById("videoCount").textContent = String(stats.videosWatched);
  document.getElementById("shortCount").textContent = String(stats.shortsWatched);
  document.getElementById("sessionStartedAt").textContent =
    `Session started: ${formatSessionTime(stats.sessionStartedAt)}`;
  renderElapsed();
}

function sendMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }

      resolve(response);
    });
  });
}

async function loadStats() {
  const response = await sendMessage({ type: "GET_STATS" });
  if (response && response.ok && response.stats) {
    render(response.stats);
  }
}

async function resetStats() {
  const response = await sendMessage({ type: "RESET_STATS" });
  if (response && response.ok && response.stats) {
    render(response.stats);
  }
}

document.getElementById("resetBtn").addEventListener("click", () => {
  resetStats().catch(() => {});
});

chrome.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== "STATS_UPDATED" || !message.stats) {
    return;
  }

  render(message.stats);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "session") {
    return;
  }

  const statsChange = changes.youtubeSessionStats;
  if (!statsChange || !statsChange.newValue) {
    return;
  }

  render(statsChange.newValue);
});

loadStats().catch(() => {});
setInterval(renderElapsed, 1000);
