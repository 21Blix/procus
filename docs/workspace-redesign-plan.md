# Procus workspace redesign

**Status:** Ready to begin the AI-led interface redesign with the current logo and backgrounds.

**Design direction.** Give Procus one compact floating dock and keep the clock, current task, and primary timer action at the center of the scene. Opening Tasks, changing the sound, or jotting down a thought should feel like a brief detour within the same session. The most important prototype is **a running timer with Tasks open**. Use it to settle navigation, panel sizing, mobile behavior, and visual tone before AI designs every menu.

AI owns the responsive interface, UI icons, menu layouts, interaction design, copy, and implementation. The product owner reviews the result. Friends create only the future main logo and backgrounds. Artwork can arrive independently of the interface release.

## 1. Screen map and design decisions

The 12 pages of *procus design changes.pdf* document the current interface. Pages 3–5 show different parts of one Stats panel, and pages 7–9 show three tabs of one Audio panel. Those relationships should carry through the redesign.

| Area | Proposed experience |
|---|---|
| **Home, Focus, Ambient and navigation** · p. 11 | Center a six-icon dock in this order: **Home, Focus, Tasks, Audio, Notes, Stats**. Home and Focus switch views. The other four open tools over the current view. Keep the primary timer action beside the clock and a compact timer-settings control beneath it. The scene name opens scene selection and Ambient view. A labeled workspace menu behind the top-right profile button contains Account, Appearance, Rooms, Share setup, and Help. |
| **Timer settings** · p. 12 | Put the mode first, followed by a readable session summary and only the fields that mode uses. Cover Pomodoro, ETA, Countdown, Stopwatch, Animedoro, and 52/17 individually. Group automatic transitions and the optional study goal beneath the timing controls. Show when saved changes take effect during an active session. Keep duration settings visually distinct from clock appearance. |
| **Tasks** · p. 10 | Put the new-task field first in an empty list. Once tasks exist, lead with the current task, then the remaining list. Keep completion and task selection directly accessible. Put subtasks, estimates, reordering, and other row actions one level deeper. Show the estimated finish when there is work to estimate. Move the celebration preference out of the main task flow. |
| **Audio** · pp. 7–9 | Keep **Sounds, My Music, Library**. Sounds opens to named sound tiles with a clear playing state, individual levels, and one mix control. My Music groups link entry, review, playback, and saved links. Library gives original tracks a simple playback list and identifies offline availability. The design must accommodate several sounds playing together. |
| **Notes** · p. 6 | Open the existing notebook directly into the editor. Give common formatting a compact toolbar and place the remaining commands under **More formatting**. Put word count and save status in the footer. Keep clear-note and clear-formatting actions visibly distinct. Preserve the existing single-notebook model. |
| **Stats, History and recap** · pp. 3–5 | Start with the selected reporting period and an understandable focus total. Follow with secondary metrics, calendar, trend, and history. Retain the existing **Today** default, accessible trend table, task history, and export. Make History reachable inside Stats. Opening a session shows its recap. Returning restores the previous period and scroll position. Use human-readable durations for very short sessions. |
| **Account** · p. 1 | Lead with identity and the actual device or sync status. Group sign-in and verification, sync details, timer handoff, and backup by purpose. Give sign-out and device removal distinct labels and explain their different consequences at the point of action. Design the guest, signed-in, offline, pending, and conflict states. |
| **Help** · p. 2 | Organize help around questions people bring to the workspace about starting a session, changing phases, recovering work, and using the keyboard. Keep feedback, releases, and credits at the end. Move the Home quote preference into Appearance and give Account its own direct entry. |
| **Appearance, Rooms and Share setup** · additional workspace scope | Give Appearance category navigation and a meaningful preview, including the difference between previewing and applying a scene. In Rooms, lead with room name, connection state, and who controls the timer. In Share setup, show what is included before creating a link and what will change before applying one. Include host, participant, expired invite, and incoming setup-link designs. |

**Panel behavior.** On wide screens, Tasks, Audio, and Notes open at the side with the clock still visible. Stats and Appearance get a wider detail panel. Below 640 CSS px, tools use a labeled bottom sheet that can expand for writing or charts. At intermediate widths, use the side panel only when both the clock and panel fit. Opening or closing a tool preserves the running session and audio mix. Show the active view and open tool as distinct states. Give every icon a keyboard-accessible name, a focus indicator, and a 44 × 44 px touch target.

## 2. Phases and ready-to-use prompts

Start with Phase 1. Each prompt is for the AI working on Procus. Use the existing logo and backgrounds throughout the interface phases. The working app and desktop and phone captures are the design handoff.

### Phase 1 · Map existing actions

> Use the screen map above and the current app to map each action to its new entry point and return path. Include guest, signed-in, offline, and active-session flows. Locate the existing brand asset references and built-in scene catalog for later swaps.

**Done when** every existing action and destination has a place in the new navigation.

### Phase 2 · Design the first interaction

> Design Focus with Tasks closed and open at 1440 × 900 and 390 × 844. Show dock selection, timer visibility, task entry, the mobile keyboard, and focus return on close. Carry the pattern through Home and Ambient.

**Done when** adding a task and returning to the running timer are clear on both layouts.

### Phase 3 · Design the UI icons, components, and language

> Create consistent interface icons with accessible names for the dock and recurring actions. Define buttons, headers, task rows, sound tiles, fields, focus states, and spacing. Write the labels, empty states, save feedback, and error messages. Check legibility against bright and dark existing scenes.

**Done when** the menus can reuse one set of controls, icons, and words.

### Phase 4 · Build the first reviewable flow

> Implement the dock, workspace menu, Home, Focus, Ambient, Timer settings, and Tasks. Use the current React app, timer and task logic, logo asset, and backdrop component. Capture the start-focus → choose-task → return-to-timer flow at desktop and phone widths for the product owner.

**Done when** the full flow works on both layouts with the existing art and a running session.

### Phase 5 · Redesign the remaining workspace

> Implement three batches: Audio and Notes; Stats, History and recap; Account, Appearance, Help, Rooms and Share setup. Apply the screen map and shared controls. Exercise the real data and interactions for each batch and provide representative desktop and mobile captures.

**Done when** every mapped action is reachable and the product owner can review each batch in the app.

### Phase 6 · Verify and release the interface

> Run the acceptance journeys below and existing unit, browser, and sync suites. Check keyboard use, mobile sheets, saved data, scene selections, and legibility. Fix blockers and provide results and captures for release with the current artwork.

**Done when** the redesign passes the acceptance checks independently of the artists’ schedule.

### Phase 7 · Integrate original art when supplied

> Integrate the owner’s selected logo or backgrounds using the handoff below. Check each replacement at desktop and phone widths, verify credits and offline behavior, and release each approved asset independently.

**Done when** the supplied artwork appears in its intended locations and existing scene preferences continue to work.

## 3. Logo and background handoff

| Asset | What the friends deliver | How to integrate it later |
|---|---|---|
| Main logo | Editable source, a transparent SVG export, and a small-size preview for the browser tab. | The header and favicon both use `public/mark.svg`. Replace the shared asset and check both uses. If the new design includes the wordmark, adjust the adjacent header text to avoid duplication and use the compact mark for the favicon. |
| Background | Editable master, optimized web export, scene name, creator credit, and desktop and portrait crop previews showing the intended focal point. For motion artwork, include a still poster. | Use the existing scene catalog and backdrop. Give an additional scene its own ID. Retain the ID when refreshing an existing scene so selections, favorites, and opacity settings carry over. Check the scene picker, preview, applied background, and offline build. |

The owner can supply one logo or one scene at a time. Record credits in `public/provenance.json` and update visible credits that name replaced artwork. The artists retain editable masters. UI work can proceed without a Figma handoff from the artists.


## 4. Acceptance and compatibility

- **Core journey:** As a guest, start a session, select a task, mix two sounds, write a formatted note, close the panel, and pause. Time, task selection, audio levels, and note content remain consistent. Reload and confirm existing persistence behavior.
- **Whole-workspace coverage:** Exercise all six timer modes, a completed-session recap, empty and populated Stats, scene preview and apply, account and backup actions, room host and participant flows, and setup-link preview and import. Existing links must still open their intended destinations.
- **Responsive and accessible:** Review at 360 px phone width, 390 px with the keyboard open, tablet, desktop, short landscape, and 200% zoom. Check touch targets, focus return, screen-reader names, chart data access, reduced motion, and contrast over bright scenes. Users must be able to close every panel and recover the timer controls.
- **Engineering boundary:** This is a presentation and interaction redesign using the existing React, timer, editor, media, storage, and sync interfaces. No public API or stored-data migration is planned. Use the existing unit tests, production build, browser tests, and emulator-backed sync tests as release checks. Add targeted coverage for the new dock, panel navigation, and session continuity.

## 5. Motion plan

| Interaction | Motion | Timing |
|---|---|---|
| Open and close a panel | Fade the panel and backdrop together. Slide desktop tools 8 px from the side, lift phone sheets 12 px from the bottom, and fade centered dialogs in place. | 180 ms in, 120 ms out |
| Select a dock item or sound tile | Ease the background and border into the selected color. Keep the icon and label still. | 120 ms |
| Switch Home, Focus, or Ambient | Fade the scene and the view's surrounding controls. Keep the timer aligned and update its digits on schedule. | 220 ms |
| Finish a focus phase | Fade in the existing completion message. Keep its text in a fixed position. | 180 ms |

Use an ease-out for entries and an ease-in for exits. Start with panel entry and dock feedback, then add scene transitions after checking the effect on bright, dark, and moving backgrounds. Outside clicks, Escape, timer actions, and focus restoration should respond immediately. Keep an outgoing panel inert during any exit fade. With reduced motion enabled, show the final states immediately and preserve the existing still-scene behavior. Check rapid open and close, consecutive view switches, short phone viewports, 200% zoom, and an active timer with audio running.
