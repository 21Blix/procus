# Task report 03 — Timer displays, scenes and browser capabilities

19 November 2026 · F06, F07, F11–F13 and F16

The production build, 20 domain tests and 17 Edge browser tests passed. After the initial cache load, a guest could change a scene using only the keyboard, run a focus timer, and reopen the workspace offline with saved display preferences.

## Delivered features

| ID | Behavior |
|---|---|
| F06 | Digits, flip, bar, gauge, dot matrix and pie use one timer projection. The graphical digits and separate progress line have independent controls. Tallies count completed focus blocks. Completion feedback shows the daily total and supports three original alert sounds with volume preview. |
| F07 | Desktop Document PiP mirrors the timer and optional priority. Unsupported or declined PiP opens a narrow timer. Extras exposes full screen, notification permission and screen wake-lock status. |
| F11 | The clock offers 12/24-hour time, seconds, three sizes, eleven type presets and nine flip palettes. Guests can choose a display name, greeting and quote category, with independent quote visibility on Home and Focus. |
| F12–F13 | Guests can preview, favorite, shuffle and assign scenes per view or across all views. Local image and video imports check format, decode, size and width. IndexedDB stores originals and still posters. Original files can be exported for manual transfer. |
| F16 | Extras controls motion, the dashboard streak, settings destination and clear mode. Touch, pointer and keyboard input restore controls. Reduced motion uses still posters and immediate digit changes. |

## Verification evidence

- The capture suite recorded Home, running Focus and Ambient at 360×740, 390×844, 768×1024, 1024×768, 1440×900 and 640×360. Pause remained visible at every size. At 200% CSS zoom the settings close control remained reachable without horizontal overflow.
- Keyboard-only input applied a scene, returned focus to Settings after Escape and completed a session. The touch fixture restored clear mode and kept the active input reachable in a shortened viewport.
- Five locally generated video favorites survived reload. Reduced motion selected the poster. A failed video displayed its fallback and the timer could still start.
- Edge entered and exited full screen. Native PiP reflected advancing time and task visibility. A real wake lock released and reacquired in response to injected visibility changes. Denied desktop notifications preserved the in-page completion message.
- The offline traces recorded **0 Firebase Auth calls, 0 Firestore reads, 0 writes, 0 deletes and 0 listener attachments**. No non-shell network requests were observed. Production resources, billing and deployment were untouched.

## Reproduce

From the repository root in PowerShell with Node 24, npm and Microsoft Edge installed, run:

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the local preview](http://127.0.0.1:4173/). In a second window, run:

```powershell
npm.cmd test
npm.cmd run test:e2e
```

The browser suite generates the full-size capture gallery at `test-results/appearance-gallery.html` and the viewport contact sheet at `test-results/appearance-viewports.png`.

## Outstanding parity gaps

The starter catalog contains eight original scenes across seven audited categories. The README tracks the remaining breadth by category. HEIC/HEIF needs local conversion before import. Physical phone keyboards, screen-reader speech, OS notification delivery, prolonged device sleep and native PiP outside Edge still need manual verification. [Catalog coverage](README.md#display-scenes-and-device-capabilities) · [Asset provenance](public/provenance.json)
