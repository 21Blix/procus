# Task report 04 — Soundscapes, music and setup sharing

20 November 2026 · F14, F15 and F21 · Windows, Microsoft Edge, guest workspace

The production build, 48 unit tests and 23 Edge browser tests passed. The offline mixer test measured three simultaneous decoded audio sources, their independent gains, suspend/resume state, five stereo frequency pairs and advancing music time. The six-group import test retained the running session and its private priority.

## Run and verify

From the repository root, use Node 24, npm and Microsoft Edge. The production preview installs the offline service worker.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the local preview](http://127.0.0.1:4173/). For hot reload use `npm.cmd run dev`. Run the deterministic suites in a second terminal:

```powershell
npm.cmd test
npm.cmd run test:e2e
```

The browser suite starts its own preview on port 4187. It writes a mixer screenshot under `test-results`. To repeat the optional networked observations, leave the port 4173 preview running and execute `node scripts/check-provider-frames.mjs`. Provider catalogs, regional rights and player responses can change between runs.

## F14 — Soundscapes

The Audio dock opens a mixer with five original eight-second environmental loops, locally synthesized white, pink and brown noise, and five stereo binaural choices. Rain, café and ocean have independent source and gain nodes. Master pause suspends their shared audio context, preserving their positions and gains. Closing the tray and changing views preserve playback. Reload restores the saved selection and starts silent until the guest resumes. Clear mix requests confirmation.

The six categories have playable examples. Weather has rain, lifestyle has café, nature has ocean, interior has fan, niche has record static, and focus has noise and tones. The audio pack also contains two original sixteen-second music studies, Paper Lantern and Tideline Study, with a separate transport. All samples were synthesized for Procus. The asset manifest identifies their CC0 dedication and reproducible source. Regenerate the WAVs with `node scripts/audio-pack.mjs`. [Asset manifest](public/provenance.json)

In the production build each WAV travels in its own cacheable JavaScript module. This avoids an observed Edge environment returning HTTP 204 with an empty body for standalone WAV requests. The seven source WAVs total 2,304,308 bytes. The existing service worker precaches the modules during first install. Sound objects are decoded as selected.

## F15 — Provider results

Reviewing or saving a link is local. Loading a player explicitly contacts the provider. Players appear in the visible My Music tray. Closing the tray ends that embedded player. The ambient mix and original music have independent transports. A canonical HTTPS allowlist strips tracking parameters. Unsupported hosts, credential-bearing URLs and recognized private SoundCloud share tokens are rejected. Provider visibility and regional rights can only be determined by the provider. The tray supplies an external-open link alongside the player and a retry path for blocked frames.

The live probe ran from a local preview with a fresh signed-out Edge context for each sample. All eleven provider frame documents returned HTTP 200. The observations below distinguish a rendered widget from observed playback.

| Provider | Forms exercised live | Observed result |
|---|---|---|
| YouTube | Public video and playlist | Both visible players entered playback. Video elements were unpaused at 0.023 s and 0.375 s. |
| Apple Music | Album, album link with song ID, playlist | All displayed play and pause controls. Media time reached 0.499 s, 1.022 s and 0.139 s respectively. |
| SoundCloud | Public track and set | Both widgets displayed the correct content and changed from play to pause. Media time was unavailable to the probe. |
| Spotify | Track, album and playlist | The sample track displayed a regional restriction. Album and playlist rendered track lists and preview controls. In-frame playback time was unverified. |
| Amazon Music | US catalog ASIN | The frame showed the correct title and a preview control. Playback time was unverified. Supported regional URLs and non-ASIN playlist identifiers use a labeled external-open fallback. |

The exact public URLs and probe logic are in [the live observation script](scripts/check-provider-frames.mjs). The adapters use the published player mechanisms. [Spotify](https://developer.spotify.com/documentation/embeds/tutorials/creating-an-embed) · [Apple Music](https://support.apple.com/en-ae/guide/music-web/apdm0783785d/web) · [SoundCloud](https://developers.soundcloud.com/docs/api/html5-widget) · [YouTube](https://developers.google.com/youtube/player_parameters) · [Amazon sample player](https://music.amazon.com/embed/B0D1HQW1PK/)

## F21 — Portable setup

The creator chooses any nonempty subset of theme, timer, clock, sounds, music and quotes. A versioned URL fragment carries the settings. The recipient sees current and proposed values and explicitly applies them in one IndexedDB transaction. Omitted groups and local fields survive. Imported timer presets affect future sessions. Long links offer a JSON download, and files use the same validator and preview as links.

Every serializable value has a finite vocabulary, Boolean type or bounded integer range. The creator names the setup from 36 two-word combinations. This deliberately closes the free-text path for a display name, note or task title. Theme includes only built-in scene IDs, music includes only a bundled track ID, and gains include only catalog sounds. No provider URLs, local file references, bytes, notebook, ledger, identity, tokens, current task IDs or session priority are portable. The share URL is built from the page origin and path and drops the existing query. The browser keeps its fragment out of HTTP requests.

The domain suite round-trips all 63 nonempty selections with private sentinel data in the source objects. It rejects malformed versions, unknown fields, nested objects, upload identifiers, arbitrary text and out-of-range gains. Browser tests cover cancel before import, omitted settings, five saved provider favorites after reload, offline mode, and an actual browser content security policy that blocks the frame.

## Logical cloud operations

| Measured flow | Firebase Auth | Firestore reads | Writes | Deletes | Listener attachments |
|---|---:|---:|---:|---:|---:|
| Mix, adjust gain, pause, resume, switch views, reload and play bundled music offline | 0 | 0 | 0 | 0 | 0 |
| Review/save/reopen five favorites, reject a private link, handle offline and blocked frames | 0 | 0 | 0 | 0 | 0 |
| Create link, preview, cancel and apply a setup offline | 0 | 0 | 0 | 0 | 0 |
| Explicitly load the eleven public provider samples | 0 | 0 | 0 | 0 | 0 |

The deterministic browser tests record requests and WebSockets. The local flows produced zero external requests or sockets. The live probe observed provider traffic and zero Firebase endpoint requests. This milestone uses IndexedDB and browser audio APIs and has no Firebase client. No Firebase tests or emulator configuration were needed. Production resources, deployment and billing were untouched.

## F14 catalog expansion

Audio → Sounds now has 25 choices. Twelve new CC0 soundscapes are synthesized on first selection and use the existing gain controls, master transport and setup-sharing format. Airplane cabin, commuter train, laptop keyboard, ticking clock, fireplace, rain on canvas, wind through reeds, waterfall, summer night, woodland birds, cat purr and space rumble add no recording downloads. The catalog IDs and source are in [the provenance manifest](public/provenance.json).

## Outstanding parity gaps

- Remaining environmental examples include exam hall, library, city morning, separate light/heavy rain, thunderstorm, campfire, office, street café, countryside morning, deep sea, air conditioner, city park, airport terminal, underwater, whales, kitchen and bowling alley.
- Live verification covers the named signed-out samples on desktop Edge. Other browsers, devices, account tiers, regional catalogs and full-length listening remain unverified. Private or removed items with ordinary-looking public URLs may only report their restriction inside the provider frame. Raw iframe HTML, shortened redirect links and provider account integration are unsupported.
- Share v1 carries the built-in portion of a setup. Uploaded scenes are omitted per view, provider favorites stay local, and arbitrary free-text setup names are unsupported.

