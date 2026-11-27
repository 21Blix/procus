# F22 · Invite-only rooms

Open **Rooms** in the workspace dock. A signed-in host names and creates one room, copies its invitation, and starts, pauses, resumes, skips or ends its timer. A recipient opens the link and chooses **Join room**. Signed-in recipients use their account. Guest recipients receive an anonymous identity in a separate Firebase app. The personal workspace and timer remain available through **Return to solo**. Closing the panel leaves the listener; the room continues from its last command.

## Run locally

From the repository root on Windows, with Node 24, Java 21, Firebase CLI 15.33.0 and Edge installed:

```powershell
npm.cmd ci
npm.cmd run emulators
```

In another terminal:

```powershell
npm.cmd run build
npm.cmd start
```

Open the printed loopback URL. Use separate browser profiles for distinct participants. With the emulators still running, the following command builds the isolated harness, runs the room tests, prints the event trace and writes host and guest captures under `test-results-sync/captures/`.

```powershell
npx.cmd --no-install playwright test --config tests/sync.config.ts rooms.spec.ts
```

For the entire Auth/Firestore suite, stop the manually started emulators and run `npm.cmd run test:sync`. It starts and stops its own demo emulators. Run `npm.cmd test` and `npm.cmd run test:e2e` for the local workspace regressions.

## Protocol and measured operations

The 128-bit random bearer token is in the URL fragment. Knowing the token allows an authenticated direct room read while the room is live. Firestore rules deny collection listing and participant writes. A room has ten fields: host UID, room name, revision, phase, state, creation timestamp, anchor timestamp, remaining milliseconds, lifetime and command ID. The room stores no attendee roster, personal task, note, history or uploaded media. The host's separate owner pointer enforces one room per account.

A host command reads the expected revision in a transaction, changes the snapshot, and anchors the result with a server timestamp. Clients project the timer against their monotonic clock. On join, reconnect and foreground wake the listener leader also reads that same room using Firestore batchGet. Its server readTime and the request midpoint calibrate the clock independently of the age of the last command. Half the round trip plus 1 ms is the reported uncertainty. Above 2 seconds, host controls wait for recalibration. Sibling tabs with the same identity share snapshots and calibration through BroadcastChannel and a Web Lock. Confirmed attendance intervals are unioned locally per room revision. Closing the panel stops attendance recording. Room attendance is separate from solo statistics.

The following trace came from eight separate browser contexts connected to local Auth and Firestore. Each virtual minute advanced the actual room display and attendance callbacks; at 250 ms per display tick the eight views executed at least 48,000 display callbacks over 25 minutes. SDK transport and the emulators ran in real time. Numbers below are cumulative logical Firestore operations for the eight original clients.

| Event | Owner reads | Transaction reads | Calibration reads | Confirmed listener deliveries | Writes | Deletes |
|---|---:|---:|---:|---:|---:|---:|
| Create, join and calibrate all eight | 1 | 0 | 8 | 8 | 2 | 0 |
| Start | 1 | 1 | 8 | 16 | 3 | 0 |
| Virtual minute 5 | 1 | 1 | 8 | 16 | 3 | 0 |
| Virtual minute 15 | 1 | 1 | 8 | 16 | 3 | 0 |
| Virtual minute 25, waiting for host | 1 | 1 | 8 | 16 | 3 | 0 |
| Skip | 1 | 2 | 8 | 24 | 4 | 0 |
| Pause | 1 | 3 | 8 | 32 | 5 | 0 |
| Resume | 1 | 4 | 8 | 40 | 6 | 0 |
| Reject stale command | 1 | 5 | 8 | 40 | 6 | 0 |
| Reconnect one guest | 1 | 5 | 9 | 41 | 6 | 0 |
| End, delete room and clear pointer | 2 | 6 | 9 | 49 | 7 | 2 |

- **Create and join.** Opening the host panel checks the owner pointer once. Creation atomically writes the pointer and snapshot. Each active listener costs one initial delivery and one calibration read. Joining creates no Firestore record. Anonymous Auth sign-in is separate. The eight contexts attached eight listeners.
- **One accepted command.** One transaction read, one write, and eight server-confirmed snapshot deliveries. A competing stale revision cost one transaction read and zero writes. Transaction retries can add reads. The idle interval added zero reads, zero writes and zero deletes.
- **Reconnect.** One reattachment, one confirmed snapshot and one new calibration read. The separate late observer, excluded from the eight-client totals, used one attachment, one delivery and one calibration read, with zero writes. Its projected time matched the host within the 2-second bound with a five-hour negative clock skew; another participant had an eight-hour positive skew.
- **End.** The end command follows the same transaction protocol. After a two-second acknowledgement window the host deletes the room and pointer together. Returning to the creation form checks the now-empty pointer once. Account erasure also checks the owner's pointer and deletes both records if present. Local rendering, IndexedDB, Auth requests, rule-dependent reads and emulator-admin fixtures are outside these counters. Create rules can read the private lifecycle head and inspect both documents in the atomic commit. Cleanup rules check the paired deletion and may check the lifecycle head. Production billing and index charges were not measured.

## Expiry, recovery and limits

Rooms use a four-hour lifetime from server creation. Rules cap lifetime at 24 hours and reject reads and commands after expiry using request.time. The UI hides expired content and offers solo mode. The host can return to Rooms to clean up an expired invitation. Ending a room or erasing the host account also cleans up its pointer. Expiry cannot recall snapshots already received.

For orphaned rooms, this operator command scans **only the loopback demo project** in document-ID order. It compares expiry to the server query readTime and deletes the expired snapshot and its matching pointer in an update-time-guarded commit. A newer pointer is preserved. Each page prints a cursor. After interruption, resume with the last completed room ID, or restart to include rooms inserted before that cursor. Treat cursor logs as invitation material.

```powershell
node scripts/cleanup-expired-rooms.mjs
node scripts/cleanup-expired-rooms.mjs LAST_COMPLETED_32_HEX_ROOM_ID
```

No managed TTL, scheduler, background host election, live presence or room directory is implemented. Participants can observe the predicted boundary and wait for the host. The app cannot detect the instant a host closes their browser without presence traffic. Real quota exhaustion was represented by an injected HTTP 429 on the emulator calibration path. Shared rooms require Web Locks and BroadcastChannel. Production anonymous Auth configuration, hosted room operation, production administration and physical-device sleep remain unverified. No artwork, fonts or audio were introduced for F22; the room panel uses the existing asset manifest and design tokens.
