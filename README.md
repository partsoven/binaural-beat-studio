# Binaural Beat Studio

An open-source, **GPL-2.0-only** browser instrument for binaural, monaural,
isochronic and noise layers. Phase 1 only: no accounts, sessions, audio export,
background audio or application database storage.

## Build

In a Replit container with the checked-in system dependencies, one command:

```sh
bash scripts/build.sh
```

This installs the frozen pnpm workspace, initializes the pinned submodule, builds
`engine.wasm` with Emscripten and the reference native `sbagenx` CLI, typechecks,
and builds the Express server and React frontend. On other Linux hosts install
Node 24, pnpm 10.26.1, Git, Emscripten 4.0.8, a C compiler and `patch` first.

Replit runs the existing managed web/API workflows. Outside Replit, the frontend
package has Vite dev/preview commands, and the Express API listens on `PORT`.
The API provides `/api/healthz`. Phase 1 does not connect to the database.

## Layout

- `apps/web` → `artifacts/binaural-studio` (React, TypeScript, Vite, Tailwind).
- `apps/server` → `artifacts/api-server` (Express health endpoint).
- `packages/engine` — TypeScript wrapper, shared WASM host, AudioWorklet, tests.
- `native/sbagenx` — pinned upstream Git submodule, v3.8.1.
- `native/build.sh`, `native/bridge.c`, `native/formatter.patch` — native build
  and separately maintained host adapters; upstream checkout remains untouched.
- `docs/engine-inventory.md` — native versus CLI features for Phase 2.
- `generated-artifacts/` — ignored WASM/native build outputs and test results.

The `apps` aliases preserve the requested source layout while leaving managed
artifact routing intact. pnpm discovers the canonical artifact packages only.

## Engine differences from the brief

The latest stable upstream tag available at implementation time was v3.8.1,
not the brief's v3.1.0 example. It has API 37 and the requested immediate-token
constructor, but live-ramp APIs exist only in a v3.9 prerelease. A GPL-licensed
C adapter provides phase-preserving linear carrier/beat/amplitude ramps using
the stable engine; **it is not the upstream `sbx_context_ramp_live_control` API**.
All sample generation stays in sbagenxlib; there is no JS oscillator/noise DSP.

Stable upstream formats monaural tones as two plain tones, which loses the layer
type on a round trip. A dated patch in an ephemeral build copy formats `M`
tokens instead, using the library parser/formatter. No sound generation changes.
Noise fields that have no audible meaning are canonicalized in the C adapter.

The WASM module has fixed 32 MiB memory and no imports or filesystem. The primary
and auxiliary buffers are prewarmed outside `process()`. Only message handlers
allocate contexts; finished contexts are reclaimed outside `process()`.

## Validation

```sh
pnpm test:engine       # unit/model tests; simulated 10-minute no-allocation run
pnpm test:audio        # 60-second WASM/native renders, peaks, bands, envelope
pnpm check:licenses   # audit actual modules in the production browser bundle
pnpm exec playwright install chromium
pnpm exec playwright test
```

The browser suite runs against the production build (`pnpm build` first). It uses
`OfflineAudioContext` with the same AudioWorklet, plus UI, accessibility, phone
layout, installability and offline playback checks. Results are in
`docs/acceptance-results.md`; physical-device checks in `docs/manual-acceptance.md`.

## License and publishing

Root `LICENSE` is GPL v2; Studio-authored source is GPL-2.0-only. Original upstream
`COPYING.txt`, `NOTICE.txt` and `licenses/` remain in the submodule and are copied
to `/legal/` during builds. The browser credit line links all three projects.
The browser bundle allowlist is enforced during Vite builds; no Apache-2.0 code,
Unlicense-only code or GPL-3.0-only code is accepted. Build/test tools are not
part of that browser bundle.

Source: https://github.com/partsoven/binaural-beat-studio. The footer and Credits
links point at the commit the build came from (`scripts/source-commit.mjs`;
`SOURCE_REPOSITORY` overrides the repository). **Push to GitHub before publishing**,
or the link will not resolve; the build log warns when the commit is not public.

The production build also writes a service worker (`scripts/service-worker.mjs`)
that caches the app for offline use. A new publish takes effect after all open
tabs of the app are closed.

Not medical advice. Do not use while driving or operating machinery. With a
seizure disorder, consult a doctor first. Keep the volume low.

## Quick Start

The home screen plays the presets in `packages/presets/catalog.json` (also served at
`/api/presets`; raise `version` to replace the bundled copy). Arcs become `.sbg` text,
and drop/slide presets use the library's program builders. Beat Lab is at `/lab`.
Sound credits: `artifacts/binaural-studio/public/sounds/CREDITS.txt`.
The preset tests also need `gcc` and `ffmpeg`.
