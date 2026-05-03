const STORAGE_KEY = "youtubeSessionStats";
const ENABLED_KEY = "ytSessionTrackerEnabled";

const initialStats = () => ({
  sessionStartedAt: Date.now(),
  totalWatched: 0,
  videosWatched: 0,
  shortsWatched: 0,
  seenKeys: []
});

async function readStats() {
  const data = await chrome.storage.session.get(STORAGE_KEY);
  return data[STORAGE_KEY] || initialStats();
}

async function writeStats(stats) {
  await chrome.storage.session.set({ [STORAGE_KEY]: stats });
}

async function isExtensionEnabled() {
  const data = await chrome.storage.local.get(ENABLED_KEY);
  if (typeof data[ENABLED_KEY] === "boolean") {
    return data[ENABLED_KEY];
  }
  return true;
}

async function setExtensionEnabled(enabled) {
  await chrome.storage.local.set({ [ENABLED_KEY]: enabled });
}

async function updateActionBadge(enabled) {
  await chrome.action.setBadgeText({ text: enabled ? "ON" : "OFF" });
  await chrome.action.setBadgeBackgroundColor({
    color: enabled ? "#0a7d32" : "#666666"
  });
}

function notifyExtensionStateChanged(enabled) {
  chrome.tabs.query(
    {
      url: ["https://www.youtube.com/*", "https://m.youtube.com/*"]
    },
    (tabs) => {
      for (const tab of tabs) {
        if (!tab.id) {
          continue;
        }

        chrome.tabs.sendMessage(
          tab.id,
          { type: "EXTENSION_STATE_CHANGED", enabled },
          () => {
            void chrome.runtime.lastError;
          }
        );
      }
    }
  );
}

function buildWatchKey(payload) {
  return `${payload.type}:${payload.id}`;
}

function notifyStatsUpdated(stats) {
  chrome.runtime.sendMessage({ type: "STATS_UPDATED", stats }, () => {
    // Ignore "receiving end does not exist" when popup is closed.
    void chrome.runtime.lastError;
  });

  chrome.tabs.query(
    {
      url: ["https://www.youtube.com/*", "https://m.youtube.com/*"]
    },
    (tabs) => {
      for (const tab of tabs) {
        if (!tab.id) {
          continue;
        }

        chrome.tabs.sendMessage(tab.id, { type: "STATS_UPDATED", stats }, () => {
          // Ignore tabs without the content script.
          void chrome.runtime.lastError;
        });
      }
    }
  );
}

function extractVideoPayload(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch (_error) {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "");
  if (host !== "youtube.com" && host !== "m.youtube.com") {
    return null;
  }

  const videoId = url.searchParams.get("v");
  if (url.pathname === "/watch" && videoId) {
    return { type: "video", id: videoId };
  }

  if (url.pathname.startsWith("/shorts/")) {
    const shortId = url.pathname.split("/")[2];
    if (shortId) {
      return { type: "shorts", id: shortId };
    }
  }

  return null;
}

async function trackUrl(urlString) {
  if (!(await isExtensionEnabled())) {
    return;
  }

  const payload = extractVideoPayload(urlString);
  if (!payload) {
    return;
  }

  const stats = await readStats();
  const watchKey = buildWatchKey(payload);

  if (stats.seenKeys.includes(watchKey)) {
    return;
  }

  stats.seenKeys.push(watchKey);
  stats.totalWatched += 1;

  if (payload.type === "shorts") {
    stats.shortsWatched += 1;
  } else {
    stats.videosWatched += 1;
  }

  await writeStats(stats);
  notifyStatsUpdated(stats);
}

chrome.runtime.onInstalled.addListener(async () => {
  await setExtensionEnabled(true);
  await updateActionBadge(true);
  await writeStats(initialStats());
});

chrome.runtime.onStartup.addListener(async () => {
  const enabled = await isExtensionEnabled();
  await updateActionBadge(enabled);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) {
    return false;
  }

  if (message.type === "VIDEO_WATCHED") {
    (async () => {
      const stats = await readStats();
      const watchKey = buildWatchKey(message.payload);

      if (stats.seenKeys.includes(watchKey)) {
        sendResponse({ ok: true, stats });
        return;
      }

      stats.seenKeys.push(watchKey);
      stats.totalWatched += 1;

      if (message.payload.type === "shorts") {
        stats.shortsWatched += 1;
      } else {
        stats.videosWatched += 1;
      }

      await writeStats(stats);
      notifyStatsUpdated(stats);
      sendResponse({ ok: true, stats });
    })();
    return true;
  }

  if (message.type === "GET_STATS") {
    (async () => {
      const stats = await readStats();
      sendResponse({ ok: true, stats });
    })();
    return true;
  }

  if (message.type === "GET_EXTENSION_STATE") {
    (async () => {
      const enabled = await isExtensionEnabled();
      sendResponse({ ok: true, enabled });
    })();
    return true;
  }

  if (message.type === "RESET_STATS") {
    (async () => {
      const stats = initialStats();
      await writeStats(stats);
      notifyStatsUpdated(stats);
      sendResponse({ ok: true, stats });
    })();
    return true;
  }

  return false;
});

chrome.action.onClicked.addListener(async () => {
  const current = await isExtensionEnabled();
  const next = !current;
  await setExtensionEnabled(next);
  await updateActionBadge(next);
  notifyExtensionStateChanged(next);
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    trackUrl(changeInfo.url).catch(() => {});
    return;
  }

  if (changeInfo.status === "complete" && tab.url) {
    trackUrl(tab.url).catch(() => {});
  }
});

chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  trackUrl(details.url).catch(() => {});
});
