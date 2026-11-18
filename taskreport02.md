# Task report 02 — Local priorities, notebook and statistics

18 November 2026 · F08–F10 and F17–F19

The production build passed, along with 16 domain tests and 9 Edge browser tests. The offline run verified a 25-minute task-based timer, recovered a formatted notebook after closing its tab, and reconciled the trend and calendar with the downloaded session ledger.

## Delivered behavior

| Feature | What changed |
|---|---|
| F08 | Priorities and nested subtasks support editing, emoji and color labels, duplication, completion, restoration, deletion, and drag or keyboard reordering. There is no application-imposed task count limit. |
| F09 | The current priority receives elapsed focus time. Switching priorities closes the previous attribution interval. Parent estimates sum open leaves, and Start ETA uses that estimate. Final-task celebration can be disabled. |
| F10 | The rich notebook saves structured blocks locally, sanitizes pasted content through the editor schema, counts words and graphemes, and retains recoverable versions after clearing or conflicting local edits. |
| F17–F18 | Seven reporting periods show metrics from finalized sessions and committed task facts. The calendar supports hours or completed timers. The trend has a table alternative. Users can reopen recaps and export the underlying ledger. |
| F19 | Positive focus qualifies a day in the saved reporting timezone. Inactive weekends preserve streaks, active weekends count, and an inactive weekday breaks the streak when that day closes. Score v1 exposes daily focus, task, break and streak contributions. |

IndexedDB schema v2 preserves v1 guest sessions and settings. Task completion, session attribution and associated history updates commit atomically. The original celebration artwork is listed in the [asset manifest](public/provenance.json).

## Recorded verification

| Flow | Observed result |
|---|---|
| ETA and partial credit | Two open subtasks of 10 and 15 minutes produced one 25-minute parent ETA. The ledger credited one minute to the parent and three to the child. A ten-minute pause added zero. |
| Undo, deletion and charts | Uncheck and recheck preserved the original completion identity. Deleting the task retained its credit. A subsequent one-minute countdown brought the export to 5 focus minutes, 1 completed timer and 1 credited task. The trend showed 5 minutes. The calendar showed 0.0833 hours or 1 timer. |
| Notebook recovery | After a saved tab closed, a new offline tab reopened the bold text with its combining accent, family emoji and flag. The count was 1 word and 8 graphemes. Separate checks recovered cleared content and a competing same-block edit from another local tab. |
| Score and streak fixtures | A 50-minute focus day with 3 tasks, 10 break minutes and a 7-day streak scored 100. Fixtures also covered partial scores, zero-focus days, midnight splitting and weekend grace. |

Across the tested guest flows, including repeated chart opens and the ledger export, the application made **0 Firebase Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attachments**. The browser trace observed zero external network requests. The guest build uses local storage and bundles its assets. This milestone required no Firebase integration tests or production access.

## Reproduce on Windows

From the repository root with Node 24, npm and Microsoft Edge installed, start the built app.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the local preview](http://127.0.0.1:4173/). In a second PowerShell window at the repository root, run the suites. The browser suite builds its own preview and saves the demonstration screenshots and exported ledger under `test-results`.

```powershell
npm.cmd test
npm.cmd run test:e2e
```

## Outstanding parity gaps

Cross-device notebook conflict exchange, Firebase account sync, partial cloud-history loading and full workspace import are unsupported. Statistics cover finalized sessions and committed task facts. Physical screen-reader and non-Chromium verification remain open.
