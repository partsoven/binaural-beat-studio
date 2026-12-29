# Phase 1 acceptance results

**Status: automated checks pass; manual device checks (criteria 9 and 16) are
outstanding.** Source: https://github.com/partsoven/binaural-beat-studio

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
claim a physical sound device was tested. The Playwright suite separately runs
the browser OfflineAudioContext comparisons (44.1 and 48 kHz) in Chromium, and
covers safety, text editing, share/save, keyboard, axe, phone layout,
installability and offline playback: 9 of 9 pass. CI
(`.github/workflows/phase1.yml`) builds the native CLI, renders the reference WAVs
and runs these comparisons on every push.
Machine-readable audio output is generated at
`generated-artifacts/audio-results.json`; WAV references are ignored build output.

## Criterion-by-criterion sign-off

| # | Result | Evidence / outstanding work |
| --- | --- | --- |
| 1 | Passed | Clean GitHub CI runner builds from the pinned submodule. |
| 2 | Passed | GPL files, credits, license gate, public repository and commit-exact Source links. |
| 3 | Implemented | `engine-inventory.md` covers every listed feature. Inventory-presence test included. |
| 4 | Passed | Node harness and Chromium OfflineAudioContext comparisons against native renders. |
| 5 | Passed | Node harness and Chromium OfflineAudioContext comparisons against native renders. |
| 6 | Passed | Node harness and Chromium OfflineAudioContext comparisons against native renders. |
| 7 | Same-processor harness passed | Start, 60-second continuous changes, add/remove/waveform/stop, threshold 1.00 × steady maximum. Browser-device check remains advisable. |
| 8 | Passed for C adapter | 4.00 Hz reached within 500 ms + block; monotonic. Stable library lacks the exact upstream ramp API specified in the brief; see below. |
| 9 | Manual pending | No Android or iPhone hardware available; do not infer device p99 from server results. |
| 10 | Simulation passed | Actual processor source has no allocating constructs; native allocation count and WASM memory stable during simulated 10-minute, 16-layer run. No independent code review was run. |
| 11 | Passed | 64 round-trip fixtures; stable after first format. |
| 12 | Passed | Browser suite (150 ms debounce itself is not timed). |
| 13 | Passed | Browser suite. |
| 14 | Passed | Browser suite. |
| 15 | Passed | Browser suite covers the Play gate and persistence. |
| 16 | Manual pending | Silent-switch and wired/Bluetooth ear tests require iPhone hardware. |
| 17 | Passed | Keyboard and axe checks at 360 px, layout checks at 375 x 812. |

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

1. Run and record both physical-device checks in `manual-acceptance.md`,
   including installing the app and playing it in airplane mode.
2. Accept the stable-library live-control API difference above, or ask to change it.

## Quick Start (second prompt)

| # | Result | Evidence |
| --- | --- | --- |
| 1 | Passed in Chromium | Measured output is non-zero within 1 s of the tap. The 30 s fade-in starts very quietly; not timed on a physical phone. |
| 2 | Passed | `presets.test.mjs`: each arc loads in native sbagenx; beats checked each minute with a probe built from the same library sources (±0.01 Hz). Programs match `sbagenx -p` output within 2 counts of 16-bit audio. |
| 3 | Passed | Every preset has no binaural voice in Speaker mode; carriers and beats unchanged. Beat Lab layers follow the switch too. |
| 4 | Passed | `tests/quickstart.spec.ts`. |
| 5 | Passed by measurement | No step or level jump across 10 loop seams; listening check still advisable. Credits lists CC BY-SA. |
| 6 | Passed | Card size and labels; axe on Quick Start, the options sheet and Player. |
| 7 | Passed | Existing Beat Lab suite runs at `/lab`; old `/#d=` and `/?t=` links redirect. |

Choices made where the spec is silent or differs:

- Ramps shrink to fit sessions too short for them. The 30 s fade-in and 60 s fade-out are explicit `.sbg` slides because the library ignores fade codes; the fade-out follows the chosen length.
- Drop presets use the library's exact drop curve, as `sbagenx -p` does, not `sbx_build_drop_keyframes`.
- Quick Start master volume defaults to 60% (Beat Lab stays at 30%).
- "Mix with my music", locked-screen playback and offline "keep" controls belong to a later prompt.
