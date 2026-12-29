# Binaural Beat Studio

GPL-2.0-only browser beat designer using sbagenxlib compiled to WebAssembly.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `bash scripts/build.sh` — frozen install, native engine + reference CLI, typecheck and app build
- `pnpm test:engine` — engine/model tests and simulated 10-minute allocation check
- `pnpm test:audio` — 60-second WASM/native parity, noise/envelope and worklet click checks
- `pnpm check:licenses` — actual production browser bundle license audit
- `pnpm exec playwright test` — browser, phone layout and offline tests against the production build
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Phase 1 requires no application database access.
- Push `main` to github.com/partsoven/binaural-beat-studio before publishing: Source links point at the built commit.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `apps/web`, `apps/server` are source-layout aliases for the managed artifact packages.
- `artifacts/binaural-studio` — Beat Lab, Credits and browser state.
- `packages/engine` — wrapper, shared WASM host, worklet and test harness.
- `native/sbagenx` — pinned Git submodule; `native/build.sh` produces WASM/native outputs.
- `docs/engine-inventory.md` — upstream library/CLI feature inventory for Phase 2.
- `docs/acceptance-results.md` — measured results and remaining sign-off requirements.

## Architecture decisions

- The user's latest-stable requirement takes precedence over the outdated v3.1.0 example: pinned v3.8.1, API 37.
- Stable does not expose the requested live-control API. The documented C host adapter is an explicit deviation, not a claim that upstream provides that function. Do not silently upgrade to a prerelease.
- Upstream monaural formatting expands into two tones; a dated build-copy patch retains M notation for lossless layer editing.
- All DSP stays in native sbagenxlib. JS handles host gain/crossfade/routing only.

## Product

Up to 16 tone/noise layers, log XY pad and locks, slider/numeric controls,
library-parsed tone text, undo/redo, local saves, URL sharing and headphone test.
First-use safety acknowledgement is required before sound.

## User preferences

Phase 1 only. Do not add .sbg import, session/timeline editing, programs,
background mix voices, spin/bell UI, envelopes, export, accounts or screen-off
playback. Stop further product expansion until the Phase 1 acceptance checks
are satisfied. The code and browser bundle must remain GPLv2-compatible.

## Gotchas

- Native-generated assets and legal files are copied into the frontend public directory during each production build. Do not publish a frontend-only build without that native step.
- Nix Emscripten needs a writable copy of its populated system cache.
- The service worker is production-only and takes over after all app tabs close.
- Browser CI and physical Android/iPhone checks are not substitutes for the passing Node/WASM simulation.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

## Quick Start
- Presets: `packages/presets` (catalogue, `.sbg`/program generator, loop crossfade).
- Playback: `packages/engine/src/player-processor.js` + `lib/player.ts`; Beat Lab keeps its own processor.
- The library ignores `.sbg` fade codes, so fades are written as amplitude slides.
