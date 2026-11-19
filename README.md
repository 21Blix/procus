# Procus guest workspace

Procus is a static, local-first React and TypeScript app covering F01–F13 and F16–F19. Node 24 and npm are the verified runtime. Run these commands from the repository root in PowerShell.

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

Guest data lives in `procus.guest`. Dexie schema v2 adds tasks, completion facts and structured notebook documents while preserving v1 workspaces and sessions. The upgrade takes the reporting timezone from the active or latest saved session. Timer finalization adds one history record and clears the active state in one transaction. Timer commands use a Web Lock when available and compare revisions inside the IndexedDB transaction. Task changes, active timer attribution and completion facts commit atomically. Tabs observe committed changes through Dexie live queries. Rendering samples the clock without writing ticks to storage.

## Personal work tools

| Feature | Operation |
|---|---|
| F08–F09 | Open Tasks to add priorities. Select the title to edit its estimate, emoji and color. Actions supports nested subtasks, duplication, deletion, drag or keyboard reordering, and choosing the current priority. Parent estimates sum open leaves. The projected finish assumes uninterrupted work on the open estimates. Selecting Start ETA snapshots the current estimate. Changing priorities during a timer switches attribution at that instant. |
| F10 | Notebook provides a local schema-limited Tiptap/ProseMirror editor. Formatting survives saves and pasted HTML passes through the document schema. Counts use NFC-normalized text, locale-aware words and grapheme clusters. Clear and restore retain an earlier copy. Concurrent saves from stale tabs preserve both documents as recoverable versions. Wait for “Saved on this device” before closing the tab. |
| F17–F18 | Stats reads finalized sessions and committed task facts. Seven reporting periods share one ledger projection. The calendar has independent range and unit controls. Use arrow keys within the calendar and Home/End for its first/last day. The trend provides a data table. Export session ledger downloads the source sessions, task completion history, reporting timezone, snapshot time and score version. |
| F19 | Positive focus qualifies a day once. Inactive weekends preserve a streak, active weekends add one, and a missed weekday breaks it after the day closes. Score v1 combines up to 50 focus, 20 task, 20 break and 10 streak points. The UI publishes each target and daily contribution. Period scores average rounded daily scores over days with positive focus. |

Work and break spans are unioned separately and split at local midnight. Paused time earns no credit. Completed focus timers belong to their completion date. Unchecking a task withdraws its credit. Rechecking restores its original completion ID, time and session. Deletion preserves completed facts and previously attributed spans. Weeks cover seven days including today. Month and year filters use trailing calendar months.

## Display, scenes and device capabilities

Open **Settings** from any workspace view. Appearance preferences, original media blobs, still posters and completion-alert receipts live in additive IndexedDB schema v3. The timer continues while the dialog is open.

| Feature | Local behavior |
|---|---|
| F06 | Digits, flip, bar, gauge, dot matrix and pie share the live phase, displayed time and elapsed fraction. Stopwatch has an open-ended duration. Graphical digits and the separate progress line have independent switches. Pebbles and the repeating moon sequence count natural focus completions. Three original synthesized sounds support volume and preview. Completion feedback includes the day's credited focus minutes and completed timers. Each segment can trigger each external feedback channel once across tabs. |
| F07 | Extras provides full screen, a live Document PiP timer with optional priority, browser notification permission and foreground screen wake lock. A missing or declined Document PiP API opens a narrow timer in the workspace. Wake-lock status follows the browser sentinel. Denied desktop notifications leave the in-page message available. |
| F11 | Clock & quotes provides 12/24-hour time, optional seconds, three sizes, ordinary and flip clocks, nine flip palettes, eleven type presets, a display name and three greeting modes. Eight original lines rotate by reporting day across four categories, with separate Home and Focus visibility. |
| F12–F13 | Choose a destination, preview a scene, then apply to one view or all three. Save favorites and per-scene opacity. Shuffle built-ins within one category or across the catalog, immediately or on launch. Drop or browse for JPEG, PNG, WebP, MP4 or WebM. Import verifies file signature, browser decode, a 5,000,000-byte maximum and 800-pixel minimum width. Export original downloads the local file for manual transfer and reimport. Video playback requires a browser-supported codec. HEIC/HEIF requires local conversion to JPEG or PNG before import. |
| F16 | Extras controls animation, dashboard streak, default settings section and clear mode. Pointer movement, touch, focus or a key restores controls. Hidden documents, disabled animation and reduced-motion preferences use still scenes. Reduced motion also removes flip and celebration movement. A failed local video falls back to its poster. |

The catalog benchmark below uses the displayed category counts in the product audit. They describe breadth and may include overlapping assets. [Repository audit](Flocus_Product_Audit.md)

| Category | Original starter scenes | Audit benchmark | Additional entries to reach benchmark |
|---|---:|---:|---:|
| Gradients and colors | 2 | 24 | 22 |
| Abstract | 1 | 12 | 11 |
| Scenic | 1 | 24 | 23 |
| Nature | 1 | 7 | 6 |
| Urban | 1 | 7 | 6 |
| Interior | 1 | 15 | 14 |
| Animated | 1 | 7 | 6 |

Polar Drift animates its original vector poster. The quality and breadth of additional scenes, tally sequences and alert motifs remain open catalog work. Regenerate the seven new illustrations with `node scripts/appearance-scenes.mjs`. The manifest records artwork, quotes, tally patterns, sound synthesis, palettes and redistributed font notices. [Asset provenance](public/provenance.json)

The Edge suite creates `test-results/appearance-gallery.html` with full-size PNG links and `test-results/appearance-viewports.png` with all six viewport fixtures. Each viewport captures offline Home, running Focus and Ambient. Additional captures cover the scene picker, 0/50/100% render previews, keyboard focus, denied notifications, 200% CSS zoom, a shortened touch viewport, tasks, notes and statistics. The shortened viewport models a soft keyboard. Physical phone keyboards, screen-reader speech, OS notification delivery, prolonged device sleep and native PiP on other browsers require manual verification. Mixer and room captures belong to F14 and F22.

## Offline demonstration and operations

The F06/F07/F11–F13/F16 browser runs measured **0 Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attachments**. After the shell was cached, the tests disabled networking for each browser context and observed zero non-shell network requests during settings changes, uploads, favorites, timer rendering, alerts and device-capability flows. Static files are served locally. Blob URLs used for media and the browser's own download panel are local resources. Firebase integration and emulator calls are unnecessary for this guest milestone.

In desktop Edge, native Document PiP reflected the advancing timer and the task-visibility switch, full screen entered and exited, and a real wake lock released and reacquired on test-driven visibility changes. The denied notification test still showed the day's completed timers and focus minutes. The keyboard-only run applied a scene, restored focus to Settings after Escape and completed a session. Reduced-motion checks observed a static scene poster and immediate flip digits.

The browser test first warms the cache, disables networking on the entire browser context, reloads Home, configures a one-minute Pomodoro and starts a session. It pauses, switches to Ambient, resumes, reloads mid-interval, finishes two work blocks and a short break, ends the session and reopens its recap after another reload. It verifies two minutes of work, one minute of break, two completions, zero task events and one qualifying day, then starts a new session with Continue.

The browser suite observes requests and rejects anything outside the local static-file allowlist, including WebSockets. The guest code and lockfile have no Firebase SDK. For the verified guest trace and two-tab command races the logical operation counts are **0 Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attaches**. These are application-level counts. Static shell downloads and local IndexedDB transactions are separate. There are no Firebase integration tests in this milestone and no credentials or Firebase project settings to configure.

The personal-tools browser fixture adds four priorities and gives one parent two open subtasks estimated at 10 and 15 minutes. The parent starts a 25-minute ETA timer. The fixture attributes one minute to the parent and three to a child, pauses for ten minutes, checks the child, undoes and rechecks it, and deletes its task row. A second timer completes naturally after one minute. The downloaded records total **5 focus minutes, 1 completed timer and 1 credited task**. The trend shows 5 minutes and the calendar shows 0.0833 hours or 1 timer at its display precision. Reopening Stats twice and exporting the ledger both run offline.

The notebook fixture saves bold text with a combining accent, a family emoji and a flag, closes the tab and reopens the notebook offline. The formatting survives, with 1 word and 8 graphemes. Additional checks cover sanitized paste, clear/restore and competing same-block edits in two local tabs. Across these changed flows the request trace observed **zero external network requests, Auth calls, Firestore reads, writes, deletes and listener attaches**. Edge's browser-internal download panel uses local `edge://` resources and is excluded from application network counts.

## Assets and parity gaps

[Asset manifest](public/provenance.json) lists the distributed artwork and font licenses. Regenerate the original Stillwater Basin scene with `node scripts/scene.mjs`.

Account entry, Firebase sync, cross-device notebook conflict exchange, shared rooms, audio mixing and external providers are unsupported. The ledger export covers recorded activity. Full workspace import and transfer belong to F20. Guest history loads atomically from IndexedDB. Loading, empty history and a period with zero activity have separate UI states. Partial cloud history is unsupported. Physical-device sleep, screen readers and browsers outside the automated Chromium-family run still need manual verification.
