# Procus delivery report 02 — Offline guest session

18 November 2026 · F01–F05

A guest completed two focus blocks and a break in Edge with networking disabled after the initial shell load. Reloading mid-interval preserved the timer. Reloading again after ending the session preserved the recap. The resulting record contained 2 minutes of focus, 1 minute of break, 2 completed focus timers, 0 checked tasks and a 1-day streak.

## Delivered behavior

| ID | Implementation |
|---|---|
| F01 | Guests can start immediately. Help includes keyboard guidance, version, credits, feedback and release links. |
| F02 | Home displays the local clock, greeting and optional quote. Focus displays the priority and timer controls. Ambient displays the scene and compact timer. Navigation preserves the active session. |
| F03 | Pomodoro, Countdown, Stopwatch, Animedoro and 52/17 use the same timestamp-based timer. Pomodoro reaches a long break after four completed focus blocks. |
| F04 | Start, pause, resume, skip, phase selection, reset and end record transitions in IndexedDB v1. Reset retains partial work. Web Locks serialize commands across tabs, with an exclusive IndexedDB transaction and revision check as the fallback. |
| F05 | End and between-phase idle expiry save a recap. History reopens it, Done dismisses it and Continue starts a new session. |

The shell, Stillwater Basin scene and local fonts are cached for offline reload. The CC0 scene has a deterministic generator. The provenance manifest identifies the artwork, mark, quote, fonts and redistribution terms. [Asset manifest](public/provenance.json)

## Verification

| Check | Recorded result |
|---|---|
| Production build | TypeScript check and static build passed. |
| Timer domain | 8 tests passed, covering pause accounting, mid-interval recovery, suspension through four Pomodoros, idle expiry, countdown completion and repeat, both alternating modes, invalid duration and a stopwatch crossing midnight in Asia/Kolkata. |
| Edge browser | 4 tests passed. The offline guest flow reopened its saved recap. Racing end commands produced one history record with Web Locks enabled and one in a separate run using the IndexedDB fallback. Navigation fit all six design-system viewport sizes. |
| Logical cloud operations | Across the observed browser flows, 0 Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attaches. The browser recorded 0 requests outside the local static shell. The guest build contains no Firebase SDK. |

## Reproduce locally

From the repository root with Node 24, npm and Microsoft Edge on Windows, build and start the offline-capable preview.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the local preview](http://127.0.0.1:4173/). Run the tests in a second PowerShell window. The browser suite builds the app and uses its own loopback server on port 4187.

```powershell
npm.cmd test
npm.cmd run test:e2e
```

## Outstanding parity gaps

Account entry, sync, rooms, task checklists, audio mixing and external media providers are unsupported. The priority is free text. Checked-task totals will remain empty until task integration supplies completion events. Physical-device sleep, screen readers and non-Chromium browsers still need verification. Firebase integration testing starts with a later milestone and must use local emulators.
