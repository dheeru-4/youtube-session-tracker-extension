# YouTube Session Tracker

A **Manifest V3** Chrome extension that counts how many YouTube **videos** and **Shorts** you open in a **browser session**, with a **persistent on-page widget** (not a popup-only UI). Counts update as you navigate; the widget can be moved, themed, hidden, or toggled off entirely from the toolbar.

## Features

- **Session counters**
  - **Total** watched in the session
  - Split into **Videos** (`/watch?v=…`) and **Shorts** (`/shorts/…`)
  - Each distinct video/short ID is counted **once per session** (revisiting the same URL does not increment again)

- **Floating widget** (injected on YouTube pages)
  - Draggable position; position and preferences persist in `chrome.storage.local`
  - **Elapsed time** since the current session stats began (see [What counts as a “session”?](#what-counts-as-a-session))
  - **Reset session count** clears stats and restarts the session clock
  - **Hide** (`×`): hides the panel; a small **“Show tracker”** launcher remains to restore it
  - **Fullscreen**: widget and launcher are **hidden automatically** while the page/video is fullscreen
  - **Tint**: round color picker; default tint is red (`#ef4444`). The accent drives borders, header gradient end, labels, launcher, and reset button styling

- **Toolbar toggle** (click the extension icon)
  - **No popup** on click — toggles tracking **on/off**
  - Badge shows **ON** (green) or **OFF** (gray)
  - When **OFF**, new watches are **not** counted and the widget is hidden on YouTube tabs

- **Live updates**: when counts change in the background, open YouTube tabs receive updates so numbers stay fresh without reloading

## Requirements

- **Google Chrome** (or another Chromium browser that supports Manifest V3 extensions)
- YouTube origins: `https://www.youtube.com/*` and `https://m.youtube.com/*`

## Installation (load unpacked)

1. Clone or download this repository.
2. Open Chrome → `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked**.
5. Select the folder that contains `manifest.json` (this project root).

You should see **YouTube Session Tracker** with manifest version **1.1.0** (or whatever is in `manifest.json`).

## Usage

### Turn tracking on/off

- Click the extension icon on the toolbar: toggles enabled state.
- Badge: **ON** = counting and widget (when not hidden); **OFF** = no new counts, widget suppressed.

### On YouTube.com

1. Navigate to watch or Shorts URLs as usual.
2. Use the floating widget:
   - **Drag** by the header strip to reposition.
   - **Tint** picker to customize accent color (saved per browser profile).
   - **Reset Session Count** to zero totals and restart elapsed time from “now”.
   - **Hide** to remove the panel; use **Show tracker** pill to bring it back.

Fullscreen playback hides overlays by design.

## What counts as a “session”?

-stats are stored in **`chrome.storage.session`** under `youtubeSessionStats`.

Practically, the session resets when:

- You click **Reset Session Count**, or
- The browser clears extension **session** storage for this profile — typically when the **browser session** ends (e.g. full quit depending on Chromium settings), not on every tab close.

Elapsed time (`Session started`) is tied to the same stats object (`sessionStartedAt`).

Install/startup behavior: on first install, stats are initialized; **`chrome.runtime.onStartup` does not** reset counters (session storage may still clear only when the OS/browser session ends). Use **Reset** whenever you want a clean slate manually.

## How counting works

The **background service worker** watches navigation:

- **`chrome.tabs.onUpdated`** — URL/status changes  
- **`chrome.webNavigation.onHistoryStateUpdated`** — SPA-style history updates on YouTube

For each qualifying URL:

- **`https://www.youtube.com/watch?v=VIDEO_ID`** → counts as **video**
- **`https://www.youtube.com/shorts/SHORT_ID`** → counts as **short**  
- Same IDs are tracked with a **`type:id`** dedupe key so duplicates in one session don’t inflate counts.

Embedded players on arbitrary sites **are not** counted; only youtube.com host patterns in the manifest are used.

## Project layout

| File            | Role |
|----------------|------|
| `manifest.json` | MV3 declaration, permissions, content script injection |
| `background.js` | Session stats, navigation listeners, toolbar toggle, badge, messaging |
| `content.js`    | Widget UI, theming/tint prefs, fullscreen hide, hide/show launcher |
| `popup.html/js/css` | Legacy UI files (currently **not** wired in manifest; toolbar has no popup) |

## Permissions (why they exist)

| Permission        | Purpose |
|-------------------|--------|
| `storage`         | `chrome.storage.session` for session stats; `chrome.storage.local` for enabled flag & widget prefs (position, tint, hidden) |
| `tabs`            | Read tab URLs to detect watch/short navigations and send stats to tabs |
| `webNavigation`   | `onHistoryStateUpdated` for YouTube SPA route changes |

**Host permissions** for YouTube only: required for injecting the content script and matching tab URLs.

## Privacy

All data stays **locally** in the browser (`chrome.storage` / session storage). No analytics, backend, or third-party endpoints are contacted for this extension.

## Limitations / notes

- Counts opens/navigation of watch and Short URLs, not playback minutes or autoplay playlists beyond URL changes users trigger.
- If YouTube significantly changes URLs or SPA behavior, listener logic may need updates.
- `popup.*` files are kept for optional future use but are inactive while `action.default_popup` is omitted.

## License

Specify your license here (for example MIT) if you publish the repo.

## Contributing

Pull requests welcome. Before submitting, reload the unpacked extension after changes and verify on desktop YouTube (`/watch`) and Shorts (`/shorts/`).
