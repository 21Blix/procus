# Staged Codex prompts

Put ARCHITECTURE.md, FEATURES.md and DESIGN_SYSTEM.md in the repository root. Start a fresh Codex task for each numbered prompt after the previous milestone is reviewed. Copy the shared instruction plus one prompt. For every stage, let Codex inspect the repository before selecting commands. These prompts authorize future work only when you send them.

## Shared instruction

> Read ARCHITECTURE.md, FEATURES.md and DESIGN_SYSTEM.md before editing. Work on the named milestone only. Preserve existing work. Follow the documented feature IDs and local-first operation model. Use original, redistributable assets with a provenance manifest. Use local emulators for all Firebase tests. Keep production resources, billing and deployment untouched. Deliver runnable changes, relevant tests, exact start/test commands, outstanding parity gaps and the measured logical cloud operations for the flows you changed. Mark unsupported integrations explicitly. Never simulate a passing feature with hard-coded stats or placeholder controls.

## 0. Reconcile the repo and plan (analysis only)

> Inspect the tree and package manager. Map all F01–F24 to delivery stages and list the first dependency-ordered issues with acceptance tests. Draw the path of one session from guest start through cross-device sync. Calculate the 8-person room example, fresh-device bootstrap and media bandwidth. Identify ambiguous or expensive decisions and propose defaults. Return the plan in chat. Do not write application code, configure Firebase or deploy.

## 1. Build the local walking skeleton

> Implement F01–F05 locally: static web shell, real Home/Focus/Ambient navigation, all five timer modes, start/pause/skip/reset/end, recoverable session state, recap, IndexedDB v1 and one-writer coordination across tabs. Build the original responsive shell from the design system with one licensed starter scene. Use injectable time to test pause, tab suspension, four Pomodoros, crossing midnight and a reload mid-interval. Demonstrate a complete guest session with the network offline and zero Firebase calls.

## 2. Finish the personal work tools

> Implement F08–F10, F17–F19 locally. Add unlimited priorities/subtasks, accessible reorder, explicit current priority, estimates, real completion history, rich notes and stats. Use deterministic fixtures for pause intervals, undo, weekend grace, score inputs, emoji character counts and partial credit. Chart and heatmap data must match the exported session ledger. Demonstrate the two-subtask ETA case and a notebook recovered after closing the tab.

## 3. Implement the detailed visual workspace

> Deliver F06, F07, F11–F13 and F16. Implement the six renderers from a shared timer projection, plus typography, size, flip palettes, per-mode scenes, favorites, quotes, clocks, local uploads, Extras, PiP and capability fallbacks. Follow the responsive and motion rules in DESIGN_SYSTEM.md. Use original assets. Show the required viewport captures and keyboard/reduced-motion results. Track catalog gaps rather than calling a starter pack full parity.

## 4. Build the mixer, music and portable setups

> Implement F14, F15 and F21. Use licensed loops and local noise synthesis, independent gain and master pause. Implement provider adapters separately; test official URL forms and blocked/private/offline cases, record what actually embeds and label external-open gaps. Implement selective setup export via a versioned URL fragment. Prove a shared configuration cannot contain task text, uploaded media, notes or personal identity. No Firebase calls for these flows.

## 5. Add account sync in the Emulator Suite

> Implement F20 and the sync portions of F23. Add modular Auth,google auth too, UID-isolated local workspaces, versioned private Firestore records, single-leader head listener, durable outbox, receipt-based replay and changed-record pulls. Implement versioned backup/export/import, conflict copies and resumable erasure. Add owner-only rules. Run two browser contexts for different accounts and two devices for one account. Test duplicate acknowledgement, simultaneous edits, deletion with an offline device, sign-out with unsent work, interrupted initial hydration and quota denial. Report counts for unchanged reopen, three-record flush and 1,000-record bootstrap. Do not connect to production.

## 6. Ship multi-account rooms

> Implement F22 with the invite-only Firestore protocol. Use one small snapshot per room, host-only commands, late-join calibration, expiry and cleanup. Test host plus two distinct participants, invalid invite, reconnect, clock skew, host disappearance and stale commands. Simulate eight listeners and 25 minutes using virtual time; show the event trace proving zero periodic database writes and explain every read/write on join and command. Personal sync and local timers must keep working independently of room availability.

## 7. Release audit and deployment guide

> Audit every F01–F24 criterion, including catalog breadth, against the running app. Finish F23–F24. Produce a matrix of pass, fail and unverified with evidence, then fix in-scope failures and rerun tests. Check bundle/media transfer, a11y, responsive captures, offline export, share privacy, rule tests and Spark quota assumptions. Write instructions for local-only hosting and an optional user-owned Spark project, with rules/index deployment, Auth setup, outage behavior, account deletion and operator cleanup. Report exactly which real-device/provider checks still require a person. Prepare a deployable build; leave production deployment for a separate instruction.

## Prompt to recover a drifting implementation

> Compare the current branch against the feature IDs in this milestone. Pick the first unmet acceptance criterion, reproduce it through the normal UI or emulator, fix its underlying cause, and rerun the smallest end-to-end check that proves it. Show before/after operation counts if persistence changed. Leave unrelated features and visual redesign out of this change.
