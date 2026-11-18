# Procus guest workspace

F01–F05 is a static, local-first React and TypeScript app. Node 24 and npm are the verified runtime. Run these commands from the repository root in PowerShell.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the local workspace](http://127.0.0.1:4173). For hot reload use `npm.cmd run dev`. Offline navigation and reload require the built preview, a successful first visit, and the installed shell service worker. IndexedDB and cached files belong to the browser profile and origin.

## Verification

```powershell
npm.cmd test
npm.cmd run test:e2e
```

The browser suite builds the app and starts a separate loopback server on port 4187. Windows uses installed Microsoft Edge. To use bundled Chromium instead, run `npx.cmd playwright install chromium` and set `$env:BROWSER_CHANNEL = "chromium"` before running the browser suite. Other platforms default to Chromium.

| Feature | Guest behavior |
|---|---|
| F01 | Immediate guest entry, help, keyboard guide, release and feedback links, version and local asset credits. |
| F02 | Home clock and optional original quote, Focus priority and controls, Ambient scene and compact timer. Hash navigation supports Back and Forward. |
| F03 | Pomodoro, Countdown, Stopwatch, Animedoro and 52/17. Focus → Timer settings changes the mode, relevant durations, auto-start and optional session priority. |
| F04 | Start, pause, resume, reset current segment, skip or select a phase in multi-phase modes, and end. Reset and skip keep elapsed intervals. Only a natural focus deadline counts as a completed focus timer. |
| F05 | End opens the saved recap. Done dismisses it, History reopens it and Continue starts a fresh session. Twenty idle minutes between phases ends a session at the expiry timestamp. A paused mid-block session can be resumed later. |

Guest data lives in Dexie schema v1 in `procus.guest`. The workspace holds the active session, current settings and revision. Finalization adds one history record and clears the active state in one transaction. Commands acquire a short-lived Web Lock and compare the rendered revision inside the transaction. On browsers without Web Locks, the exclusive IndexedDB read/write transaction itself is the writer slot. Tabs observe committed changes through Dexie live queries and cross-tab notifications. There is no persistent leader to reclaim after a crash. Rendering samples the clock without writing ticks to storage.

## Offline demonstration and operations

The browser test first warms the cache, disables networking on the entire browser context, reloads Home, configures a one-minute Pomodoro and starts a session. It pauses, switches to Ambient, resumes, reloads mid-interval, finishes two work blocks and a short break, ends the session and reopens its recap after another reload. It verifies two minutes of work, one minute of break, two completions, zero task events and one qualifying day, then starts a new session with Continue.

The browser suite observes requests and rejects anything outside the local static-file allowlist, including WebSockets. The guest code and lockfile have no Firebase SDK. For the verified guest trace and two-tab command races the logical operation counts are **0 Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attaches**. These are application-level counts. Static shell downloads and local IndexedDB transactions are separate. There are no Firebase integration tests in this milestone and no credentials or Firebase project settings to configure.

## Assets and parity gaps

[Asset manifest](public/provenance.json) lists Stillwater Basin, the original mark and quote, and both locally bundled fonts. Font notices ship with the shell. Regenerate the deterministic CC0 scene with `node scripts/scene.mjs`.

Account entry, Firebase sync, shared rooms, task checklists, audio mixing and external providers are unsupported. The Focus priority is free text. Recap task counts derive from the session event list, which remains empty until task integration. This edition includes one static scene. Physical-device sleep, screen readers and browsers outside the automated Chromium-family run still need manual verification.
