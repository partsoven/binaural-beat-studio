# Phase 1 acceptance results

**Status: not signed off.** Implemented Beat Lab is available in preview, but
not every acceptance criterion has passed. Public application source, browser
execution and real-device checks remain outstanding.

## Automated checks actually executed

- Native `engine.wasm` and CLI compiled from pinned v3.8.1 commit
  `b6d7fd547f5280fc5354cf3eb0559c24252b60bb`.
- Full workspace typecheck and production frontend/backend builds.
- Production bundle license audit: 30 bundled packages, all allowed.
  The real build rejected Apache-2.0 `class-variance-authority` and Unlicense
  `wouter` before their imports were removed. A negative Apache-package fixture
  remains in the automated suite.
- 64 library parser/formatter fixtures, covering all Phase 1 types and all
  carrier waveform prefixes.
- Monotonic 500 ms glide to 4.00 Hz.
- Simulated ten-minute, 16-layer worklet rendering: fixed 32 MiB WASM memory and
  no increases in the native allocation counter after context preparation.
- Shared processor start/stop/rebuild/resume regression, 17-layer rejection,
  invalid parser input preservation, and playable warning values.
- 60-second WASM/native audio comparisons:
  - 48 kHz: left **205.000059 Hz**, right **195.000067 Hz**.
  - 44.1 kHz: left **205.000055 Hz**, right **195.000054 Hz**.
  - Native ears match.
  - Mixed fixture largest measured tonal amplitude difference: **0.0314 dB**.
  - Mixed pink-noise third-octave differences below **0.001 dB**.
  - Monaural/isochronic amplitude differences below **0.001 dB**.
  - Isochronic one-cycle envelope correlation: **0.9999999933**.
  - Same-worklet 60-second dragging/add/remove/waveform/start/stop test:
    maximum transition step / largest steady-state step = **1.00**, below 1.5.
- Desktop and 360 px preview snapshots showed a working layout and no runtime
  errors at initial load. This is not an interactive UI or axe test.

These audio measurements run the actual compiled WASM and, for the interaction
test, the actual processor source in a deterministic Node harness. They do not
claim that a browser OfflineAudioContext or physical sound device was tested.
Machine-readable audio output is generated at
`generated-artifacts/audio-results.json`; WAV references are ignored build output.

## Criterion-by-criterion sign-off

| # | Result | Evidence / outstanding work |
| --- | --- | --- |
| 1 | Local build passed; fresh-container reproduction pending | `bash scripts/build.sh`, pinned submodule and checked-in Replit toolchain. GitHub CI configured for clean builds. |
| 2 | Partial, blocked | GPL files and exact credits implemented/served; bundle audit and Apache rejection passed. Public app repository and deployed-commit Source URL are not configured. No deployment has been made. |
| 3 | Implemented | `engine-inventory.md` covers every listed feature. Inventory-presence test included. |
| 4 | WASM/native harness passed; browser pending | Browser OfflineAudioContext test authored, not executed. |
| 5 | WASM/native harness passed; browser pending | 44.1 kHz measured as above. |
| 6 | WASM/native harness passed; browser pending | All three fixtures, tonal amplitude, third-octave noise and envelope metrics passed. Browser comparison test authored. |
| 7 | Same-processor harness passed | Start, 60-second continuous changes, add/remove/waveform/stop, threshold 1.00 × steady maximum. Browser-device check remains advisable. |
| 8 | Passed for C adapter | 4.00 Hz reached within 500 ms + block; monotonic. Stable library lacks the exact upstream ramp API specified in the brief; see below. |
| 9 | Manual pending | No Android or iPhone hardware available; do not infer device p99 from server results. |
| 10 | Simulation passed | Actual processor source has no allocating constructs; native allocation count and WASM memory stable during simulated 10-minute, 16-layer run. No independent code review was run. |
| 11 | Passed | 64 round-trip fixtures; stable after first format. |
| 12 | Implemented; browser timing unverified | 150 ms debounce, inline parser errors, last valid layer state retained. Browser test authored, no measured end-to-end 150 ms guarantee yet. |
| 13 | Engine/model checks passed; browser pending | Cap and playable warning states verified; UI test authored. |
| 14 | Implemented; second-browser execution pending | Try/catch storage and URL serialization; model tests included, browser reload/share test authored. |
| 15 | Implemented; interactive verification pending | Shared gate covers Play and headphone test; acknowledgement persisted; always-visible safety line. |
| 16 | Manual pending | Silent-switch and wired/Bluetooth ear tests require iPhone hardware. |
| 17 | 360 px visual check passed; axe/keyboard execution pending | Named controls and keyboard alternatives implemented; browser axe/keyboard test authored but not executed. |

## Explicit specification differences

1. Used the latest stable tag found upstream, **v3.8.1**, rather than the
   brief's v3.1.0 example.
2. `sbx_context_ramp_live_control` is unavailable in stable v3.8.1. Studio
   provides a separate phase-preserving **C host adapter**, not a JS DSP
   substitute and not a claim that the missing upstream API was used.
3. Requested `apps/web` and `apps/server` are aliases to the managed artifact
   packages so preview/production routing remains intact.
4. A dated patch to the ephemeral upstream build copy retains monaural `M`
   notation in the library formatter. Original upstream checkout is unmodified.

## Remaining actions

1. Connect a source-control account, create/push the public GPL-2.0-only app
   repository, configure `SOURCE_REPOSITORY`, and verify the injected commit
   link resolves to the corresponding application source.
2. Execute the authored browser CI suite and resolve any failures. These checks
   were deliberately not run as first-build end-to-end tests.
3. Run and record both physical-device acceptance checks in
   `manual-acceptance.md`.
4. Resolve/approve the stable-library live-control API difference before
   asserting literal compliance with the original brief.
