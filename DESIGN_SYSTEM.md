# Design system | Free focus workspace
Design specification v1 · Companion: [Feature criteria](FEATURES.md). All colors, dimensions, type choices and timings below are **proposed tokens for the new product**. The photographed monitor establishes composition and components. Perspective, exposure and glare prevent reliable color sampling and CSS measurement.

## 1. Visual identity and hierarchy

Use an original midnight-blue canvas with soft teal light and a warm horizon as the default scene. Keep a clear area behind the timer. Photography, illustration and motion can vary by mode; the clock and actions must stay legible over every scene. License or commission the media. Use an independent name, mark, prompts, artwork, sounds and font files. Do not distribute the reference screenshots or recreate the competitor wordmark.

Reference relationships: the sound and notes trays sit above the lower-left dock (S1–3); the Home clock occupies the center with a peripheral quote (S4–6); Focus puts the task above the timer (S7). Settings combines navigation with a denser, scrollable workspace (S8–12); the stats cards come before calendar and trend (S13). Preserve these spatial relationships when useful.

| Semantic token | Value | Intended use |
|---|---|---|
| canvas / surface / raised | #0C1420 / #142032 / #1E2D42 | Page fallback, modal, nested panels |
| text / secondary text | #F4F7FB / #B9C7D7 | Labels and body; use opaque surfaces for fine type |
| accent / on-accent | #70E1CA / #09211E | Selected controls, slider fill, primary button |
| outline / focus ring | #667C94 / #FFE49C | Control boundaries, independent 3 px keyboard focus ring with 2 px offset |
| success / caution / error | #8EE4A8 / #FFD185 / #FFADAF | Pair status color with text or symbol |
| overlay | Navy at 72–94% opacity | Scene-facing trays. Increase opacity as needed for text contrast; supply solid fallback |
| chart intensity | #233349, #235868, #277C82, #48A79F, #78DFBF | Heatmap bins with explicit legend and numeric labels on selection |

Metric cards use small distinct accents: amber streak, gold focus, lavender score, green tasks, cyan timers and rose break. Render values on dark card interiors with labels and icons. This preserves S13’s quick recognition while avoiding bright photographed gradients behind small white labels.

## 2. Typography, geometry and motion

- UI: locally bundled **DM Sans** at 400/500/650/700; timer: **Space Mono** with tabular numerals. System sans/monospace fallbacks. Additional style presets map to license-reviewed font files or legitimate weight variants; lazy-load only the current face. Offer sample digits before applying.
- Proposed desktop type scale in CSS pixels: 12 metadata (16 line height), 14 labels (20), 16 body (24), 20 section heading (26), 28 panel title (34), 24–32 greeting. Default timer scales fluidly from 52 to 112. Small/regular/huge use 0.8/1/1.35 × base, clamped to the available width with seconds enabled. Reserve digit widths so steady ticking never shifts neighboring controls.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64 px. Panel padding 24 desktop/16 compact; form rows at least 48 px tall. Button corners 10 px, panels 18 px, filter chips fully rounded. Minimum interactive hit area 44×44 CSS px; enlarge the target around compact icons and handles.
- Motion: 120 ms press/hover, 180 ms trays, 220 ms view transition. Fade the backdrop independently of timer state. Reduced motion removes flip travel, zoom, gradient drift and confetti; use immediate digit updates and a static completion message. Pause decorative videos in the background, supply still posters and preserve active audio by user choice.
- Readability target: normal text 4.5:1 contrast, large type and meaningful graphical controls 3:1. Validate actual rendered combinations including bright and moving frames. Increase a local scrim or switch to opaque surfaces if needed. Preserve visible focus in forced-colors mode.

## 3. Layout rules

| Proposed viewport | Canvas and docks | Panels |
|---|---|---|
| Wide, ≥1024 CSS px | Edge inset clamp 24–48 px. Brand upper left, quote upper right (max 32ch), central stack max 40rem. Tools bottom left, view switch/settings/full screen bottom right. | Settings max 1000 px wide, up to 88dvh, 200 px navigation rail. Tasks/notes up to 420/560 px; mixer up to 720 px. Keep launcher and close action reachable. |
| Medium, 640–1023 | Keep center stable; collapse quote width before shrinking time. Merge docks if actual contents collide. | Settings rail collapsible; use two or three theme cards according to space. Permit split-screen with an always reachable pause action. |
| Compact, <640 | Group actions above safe-area inset. Center brand/quote when room permits. Avoid stacking onboarding and login tips. No hover dependency. | Full-width sheets with a labeled close/back action, own content scroll, sticky header. Settings category picker replaces rail. Single-column forms, two-column cards when each fits. |
| Short landscape, soft keyboard or 200% zoom | Let clock typography step down and lend space to the active task/editor. Use dynamic viewport units and safe-area insets. | Scroll inside the sheet. Keep the caret, current control, save/close and primary timer action reachable. No horizontal page scrolling. |

## 4. Component contracts

| Component | Anatomy | Interaction and state |
|---|---|---|
| Mode switch and utility dock | Named icons for Home, Focus and Ambient; tasks, audio, notes, settings, full screen | Mark current mode with shape and color. Label icons for assistive tech, show tooltips on focus/hover. Changing mode keeps elapsed time/audio. Clear mode restores controls on pointer, keyboard focus or tap. |
| Home and Focus center | Greeting/time or priority, phase tabs, tallies, renderer, controls | Long names wrap to two lines with a full accessible label. A long task expands on request. Start becomes Pause in place. Always show a textual phase and accessible time. Hide seconds where configured without changing precision. |
| Timer renderers | Default, flip, progress, gauge, dot matrix and pie previews | Use one render model. At 0%, 50% and 100% all variants match the same phase. Hidden digits still have a readable label; ticking visuals are not live announcements. Independent thin progress and streak options. |
| Tasks tray | Header/settings, rows with handle/check/emoji/label/time/overflow, nested children, add and summary | Enter commits; Escape exits edit. Reorder with drag or Move up/down. Completion styling uses check and text as well as color. Confirm or undo destructive operations. Show count and estimate totals. |
| Audio tray | Sounds/My Music/Library tabs, transport, category filter, scrollable sound tiles with sliders | Tile selection exposes a labeled volume slider; several can be active. Master pause preserves levels, reset clears mix after confirmation. Sliders support keyboard increments. Display unavailable provider state in the player region. |
| Notebook | Header, word/character counters, trash, formatting toolbar and editor | Toolbar exposes pressed states, headings, quote, lists, indent and clear formatting. Keeps text selection through toolbar actions. Distinguish clear formatting from clear note. Autosave local draft and expose sync state separately. |
| Settings shell | Categories, heading, short purpose, grouped controls and close action | Dialog traps keyboard focus, Escape closes and restores invoking control. On narrow screens drill into category, Back restores previous scroll position. Prefer toggles for independent options, radios for exclusive choices. |
| Theme picker and clock styles | Mode tabs, sample preview, local/video options, category chips and thumbnail grid | Distinct preview, applied and favorite states. Provide “Apply to all” as a focusable action beside hover affordance. Background uploads have drop and browse alternatives, validation message, opacity preview and local-only label. |
| Statistics | Seven period controls, six cards, calendar toggles, less-to-more legend, trend and accessible data table | Today is initially selected. Keyboard/touch selection exposes date, units and value. Current vs longest streak is explicit. Loading history shows covered dates. Genuine zero and missing history render differently. No mocked numbers in production. |
| Rooms and sharing | Name, invitation/copy action, role, connection state, host controls; separate setup-selection sheet | Attendees see who controls time and the last confirmed state. Expired links lead to solo mode; host can create another. Setup import previews included changes. Do not expose personal task names in invitations. |
| Capability and sync feedback | Compact state label with details on demand | Use “Saved on this device”, “Sync pending”, “Synced”, “Resolve edits”, “Room disconnected”. Preserve unsaved content beside retry/export. Avoid alarm colors for normal local-only use. |

## 5. UX verification

Reference viewport fixtures: 360×740, 390×844, 768×1024, 1024×768, 1440×900 and 640×360, plus 200% zoom and a physical phone with keyboard open. Required captures: Home, running Focus, Ambient, mixer, nested tasks, formatted note, theme picker, all timer previews, room host/guest, empty and populated stats, offline and permission-denied states. Review states with keyboard-only, touch, reduced motion and a screen reader. Charts need an alternate text/table path. Moving timer digits should not announce once a second. Capture and measure the original implementation; visual sign-off uses these specifications and legibility, not pixel matching a photographed monitor.
