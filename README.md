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

The guest browser suite observes requests and rejects anything outside the local static-file allowlist, including WebSockets. For the verified guest trace and two-tab command races the logical operation counts are **0 Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attaches**. Static shell downloads and local IndexedDB transactions are separate. The account integration suite below runs against loopback emulators.

The personal-tools browser fixture adds four priorities and gives one parent two open subtasks estimated at 10 and 15 minutes. The parent starts a 25-minute ETA timer. The fixture attributes one minute to the parent and three to a child, pauses for ten minutes, checks the child, undoes and rechecks it, and deletes its task row. A second timer completes naturally after one minute. The downloaded records total **5 focus minutes, 1 completed timer and 1 credited task**. The trend shows 5 minutes and the calendar shows 0.0833 hours or 1 timer at its display precision. Reopening Stats twice and exporting the ledger both run offline.

The notebook fixture saves bold text with a combining accent, a family emoji and a flag, closes the tab and reopens the notebook offline. The formatting survives, with 1 word and 8 graphemes. Additional checks cover sanitized paste, clear/restore and competing same-block edits in two local tabs. Across these changed flows the request trace observed **zero external network requests, Auth calls, Firestore reads, writes, deletes and listener attaches**. Edge's browser-internal download panel uses local `edge://` resources and is excluded from application network counts.

## Assets and parity gaps

[Asset manifest](public/provenance.json) lists the distributed artwork and font licenses. Regenerate the original Stillwater Basin scene with `node scripts/scene.mjs`.

Physical-device sleep, screen readers and browsers outside the automated Chromium-family run still need manual verification.

## F20 and F23 personal sync

Invite-only shared timers have their own emulator instructions, event trace and cleanup procedure. [F22 rooms](docs/F22-rooms.md)

Use **Account and data** from the top bar on localhost. Choose email/password or enter a test email and choose **Use Google emulator identity**. The latter uses the Auth emulator's Google provider credential flow. Verification and password reset links are available through the local Auth emulator. On Cloudflare Pages, set VITE_ACCOUNT_MODE=live and supply VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID in the Production build environment. Enable Email/Password and Google in Firebase Auth, authorize the live hostname, and publish firebase/firestore.rules to the matching default Firestore database. Rebuild after changing variables. Hosted accounts use Google popup or email/password sign-in. Guest use and local backups remain available.

Each UID has its own IndexedDB workspace. Signing out keeps that UID's queue for the next sign-in. On a shared device, choose **Remove this account from this device** to discard its browser data after confirmation. Export a version 1 backup before removal to keep downloaded records. Import merges into the open workspace and saves overwritten versions as conflict copies. A backup can transfer guest work into a signed-in account. Uploads, notification permissions and running timers stay on the device. A paused timer can be sent and claimed explicitly through the account panel.

### Start locally

Tested with Node 24, Java 21 on PATH, Firebase CLI 15.33.0 and Microsoft Edge on Windows. Install the CLI with `npm.cmd install --global firebase-tools@15.33.0` if needed. Run these commands from the repository root, leaving the emulator running in the first terminal.

```powershell
npm.cmd ci
npm.cmd run emulators
```

In a second terminal, start the offline-capable build, then open the printed loopback URL.

```powershell
npm.cmd run build
npm.cmd start
```

### Verify

```powershell
npm.cmd test
npm.cmd run test:e2e
npx.cmd --no-install playwright test --config tests/sync.config.ts
```

The last command uses the running emulators. With emulator ports free, `npm.cmd run test:sync` starts a disposable Auth/Firestore pair, runs that same suite, and shuts it down. The demo project is `demo-procus`, with Auth on 9099 and Firestore on 8080. All browser scenarios use separate local browser contexts for devices. The tests cover cross-owner read and write denial, provider identity, tab failover with Web Locks and IndexedDB leases, disjoint edits, competing notebook copies, Unicode chunks, lost acknowledgements, offline deletion, queued sign-out, interrupted restore, manual quota retry, timer handoff, backup import and resumable erasure.

### Measured logical Firestore operations

| Flow and observing client | Reads | Writes | Deletes | New listeners | Queries |
|---|---:|---:|---:|---:|---:|
| Unchanged account reopen | 1 | 0 | 0 | 1 | 0 |
| Flush three changed records, sender | 3 | 5 | 0 | 0 | 0 |
| Bootstrap 1,000 finalized sessions, fresh device | 1,001 | 0 | 0 | 1 | 8 |
| Offer a paused timer | 1 | 1 | 0 | 0 | 0 |
| Claim the offered timer | 2 | 1 | 0 | 0 | 1 |
| Erase test account up to injected interruption | 2 | 1 | 1 | 0 | 1 |
| Resume erasure for remaining fixture data (including hosted-room lookup) | 12 | 0 | 6 | 0 | 7 |

The three-record flush reads the transaction head, the writer receipt and the server-confirmed listener update. It writes three data documents, the head and the receipt. Replaying the accepted batch after an injected lost acknowledgement committed **zero additional writes**. The bootstrap fetched 128 records per full page. After an interruption at the first durable page, the restarted client read the remaining **872 records**. Handoff and erasure figures cover the commands themselves. The erasure counts include empty end-of-collection queries at one logical read each. Account reauthentication, Auth identity deletion, fixture setup, SDK transport traffic and dependent security-rule or index reads are outside the Firestore figures.

### Scope and remaining gaps

Live Google OAuth and production sync await verification on the configured deployment. Production billing measurements remain unsupported. Quota denial uses an injected SDK error followed by a real emulator retry. Rules denials use real emulator credentials. The emulator does not reproduce production quotas or chargeable rule evaluations. Private tombstones and superseded chunks remain until account erasure. Erasure retains one content-free freeze marker to reject stale writes. Other offline browsers can still hold local copies until their users remove them. Backups cover downloaded records and exclude media archives. This milestone adds no redistributed media.

Initial hydration loads all record types in revision order. Large histories can delay newer preferences. The account panel shows sync progress and Stats labels the downloaded portion during hydration. Timer handoff accepts snapshots up to 128 KiB. Notebook conflicts preserve complete draft variants for manual reconciliation. Dependency installation reported four high-severity audit findings; dependency remediation remains open.
