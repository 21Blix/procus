# Procus milestone 0 — Repository review and delivery plan

18 November 2026

**Milestone 0 is complete.** The review established a delivery order for all 24 features, acceptance tests for the first offline session, and cost estimates for sync, rooms, and media. Implementation and feature verification are pending.

## Repository baseline

The initial checkout was clean on `main`, tracking `origin/main`. It contained six files: `1.txt`, `ARCHITECTURE.md`, `FEATURES.md`, `DESIGN_SYSTEM.md`, `CODEX_PROMPTS.md`, and `Flocus_Product_Audit.md`. The review used the architecture, feature contract, design system, and numbered milestone prompts to reconcile scope and sequencing. This report is the first new artifact from the review.

The checkout has no application, package manifest, lockfile, test suite, or Firebase configuration. The review involved repository inspection and documentation checks only. Production resources, billing, DNS, and deployment were outside the milestone.

## Feature delivery map

| Stage | Feature IDs | Acceptance evidence |
|---|---|---|
| 1. Offline guest session | F01 entry/help, F02 workspace views, F03 timer modes, F04 commands/recovery, F05 recap/idle expiry | Complete a guest session offline, recover through reload, and obtain one recap and one completion alert across two tabs. F01 account entry follows in Stage 5. |
| 2. Personal work tools | F08 priorities, F09 estimates/attribution, F10 notebook, F17 stats/history, F18 calendar/trend, F19 streak/score | Two open subtasks of 10 and 15 minutes give a 25-minute ETA. A formatted draft survives closure. Charts and score reconcile to exported ledger facts. |
| 3. Visual workspace | F06 timer renderers, F07 browser capabilities, F11 clock/quotes, F12 themes, F13 local backgrounds, F16 Extras | Six renderers agree at 0%, 50%, and 100%. Themes respect mode selection. Keyboard, reduced-motion, responsive, and permission-denied paths work. |
| 4. Audio and portable setups | F14 mixer, F15 music/video, F21 setup sharing | Three independent layers restore their gains. Each provider has a verified outcome per URL type. Share fragments include only selected portable settings. |
| 5. Account sync | F20 personal sync/ownership, account parts of F01/F10, sync portion of F23 | Auth and Firestore emulator tests verify two-device convergence, UID isolation, interrupted hydration, duplicate acknowledgements, conflict recovery, and resumable erasure. |
| 6. Rooms | F22 multi-account rooms, room portion of F23 | Host, second account, and invited guest exercise distinct permissions. A calibrated late join is within two seconds. Eight listeners generate zero periodic writes over 25 virtual minutes. |
| 7. Release audit | Finish F23 offline/PWA/cost and F24 accessibility/provenance. Audit F01–F24. | Record pass, fail, or unverified against each criterion. Collect measured transfers, operation traces, catalog coverage, and physical-device results before preparing a deployable build. |

## First issues, in dependency order

1. **Create the static workspace and starter scene.** Proposed tooling is npm workspaces with one lockfile, React, Vite, and TypeScript. Verify clean install, build, and launch without Firebase credentials. Verify redistribution evidence for the scene.
2. **Define timer commands and the session ledger.** Use stable IDs and an injectable clock. Test all five modes, the fourth Pomodoro’s long break, paused time, and reset retaining partial credit without recording a completed timer.
3. **Persist transitions in guest IndexedDB.** Test reload mid-interval, wake after a deadline, restart after completion, and allocation of cross-midnight work in the reporting timezone.
4. **Coordinate tabs.** Test two tabs crossing one deadline, the elected writer closing, and the IndexedDB lease fallback. Expect one durable completion and one alert.
5. **Connect Home, Focus, and Ambient.** Start, pause, switch views, resume, and reload through the keyboard-accessible UI. Session identity, time, and any selected priority must survive.
6. **Prove the offline recap.** Prime the shell, disable networking, and finish two work timers and a break. Verify one saved recap. Test the 20-minute idle expiry between timers and uninterrupted credit during a running focus block.

**Command status.** There are no runnable start or test commands at this baseline. The proposed Stage 1 contract is `npm ci`, `npm run dev`, `npm test`, `npm run test:e2e`, and `npm run build`. Stage 5 would add `npx firebase emulators:exec --project demo-procus --only auth,firestore "npm run test:firebase"`. Firebase tests must require local emulator endpoints.

## One session across two devices

1. Device A creates a guest session in IndexedDB. Transitions save active intervals locally. Elapsed time is projected from the clock between transitions.
2. Ending the session saves one finalized record. Recap, streak, and history derive from the ledger.
3. After sign-in, the user chooses whether to import guest work. A local transaction copies the selected records with stable IDs into the UID workspace and queues them in its outbox.
4. One sync leader reads the private head revision and atomically commits dirty records plus the updated head and writer receipt. A retry after an ambiguous acknowledgement recognizes the same writer sequence.
5. Device B signs in to the same UID. A fresh device pages current records and history. A returning device pulls changed revisions. The applied cursor advances after durable page application. Both devices can reopen the same recap locally.

## Estimated operations and bandwidth

**Measured application operations are unavailable.** No application flow or emulator test ran. The following are targets for later instrumentation. Count rule-dependent reads, retries, server deliveries, reconnects, calibration, cleanup, and Auth activity separately.

| Flow and assumptions | Estimated workload |
|---|---|
| Guest session, note editing, and settings | 0 Firebase reads or writes. Verify zero Firebase initialization and requests. |
| Unchanged online reopen | About 1 head read, 0 writes. Reopening hydrated charts adds 0 reads. |
| One flush with three dirty records and a receipt in the head | 1 transaction head read and 4 writes. A second active device adds about 1 head delivery and 3 delta reads. |
| Existing room, eight attached listeners including host, six commands | 8 initial reads + 6 transaction reads + 48 update deliveries = **62 reads and 6 writes**. Display ticks add 0 writes. Creation, an additional end command, and eventual deletion are separate. |
| Fresh device with 1,000 historical session documents | **About 1,001 reads and 0 writes** for head and history, plus one read per additional current record and any query or retry overhead. |
| One 3 MB scene delivered cold to 120 browsers | **360 MB** transferred, or **10.8 GB** over 30 days at that rate. Eagerly loading ten such scenes costs **3.6 GB per day**. Measure Pages media traffic separately from Firestore. |

The modeled daily workload of 500 users making eight two-record flushes each, plus 100 example rooms, totals **12,600 writes and 28,700 reads**, assuming 45 personal reads per user. The proposed 70% planning target leaves about 1,400 writes and 6,300 reads before omitted overhead. Six fresh restores of 1,000 sessions would consume about 6,006 of those reads. [Firestore free quotas](https://firebase.google.com/docs/firestore/quotas)

## Proposed defaults and open gaps

- **Hosting.** Keep source in GitHub and serve the static build and licensed assets from Cloudflare Pages on an owned subdomain. Use optional Firebase Spark Auth and one Firestore Standard database for private sync and rooms. Load media on demand and keep each Pages asset within 25 MiB. Domain renewal is a separate expense. [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) · [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- **Personal sync.** Sync finalized sessions by default. Make live handoff opt-in, coalesce ordinary edits for roughly ten seconds, and offer deferred bulk history restore. Preserve competing note edits. Uploaded media and browser permissions remain device-local.
- **Rooms.** Use one invite-only snapshot, host-only commands, local time projection, and owner-triggered cleanup. At an unconfirmed phase boundary, display “Waiting for host.” Host-loss recovery and clock accuracy require emulator evidence.
- **Statistics.** Publish the versioned score and weekend-grace streak rule from F19. The 50 focus minutes, three completed tasks, ten break minutes, and seven-day streak fixture must derive a score of 100 from the ledger.
- **Assets and accessibility.** The catalog and provenance manifest are pending. Record creator, source, license, and redistribution evidence for each distributed asset. Track missing categories, palettes, tallies, and loops. Keyboard, screen-reader, reduced-motion, and physical-phone checks remain open.
- **Integration status.** Spotify, Apple Music, SoundCloud, YouTube, and Amazon Music adapters are unimplemented. Embedded playback is unverified for every URL type. Label external-only playback explicitly. PiP, wake lock, notifications, and HEIC decoding require device checks and visible fallbacks.

The next milestone is Stage 1. Its exit evidence is a complete, recoverable offline guest session with a ledger-derived recap and a trace showing zero Firebase calls.
