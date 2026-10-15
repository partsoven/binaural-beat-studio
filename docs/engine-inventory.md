# Engine inventory for Phase 2

Inspected release: **SBaGenX v3.8.1**, commit
`b6d7fd547f5280fc5354cf3eb0559c24252b60bb`, library API 37.
This inventories upstream capability, not features exposed by Phase 1.

The brief's v3.1.0 example is no longer the latest stable tag. The stable v3.8.1
library has immediate-token parsing/runtime constructors, but does **not** expose
`sbx_context_ramp_live_control`. That function appears in v3.9 prereleases.
Studio uses a separately documented C host adapter for phase-preserving live
retuning, rather than silently switching to a prerelease or implementing JS DSP.

## Native library versus CLI/host responsibilities

| Legacy feature | Library loads or evaluates natively | CLI / host responsibility and Phase 2 caution |
| --- | --- | --- |
| Named tone-sets | `sbx_context_load_sbg_timing_text` accepts `name: tokens`; up to 16 voice lanes retained in definition order. | Preserve names/source text separately for an editable sequencer; runtime keyframes alone are not a lossless document. |
| Time lines | HH:MM and HH:MM:SS lines, named sets or direct tokens, relative times and day rollover. | A document model must retain timing spelling, comments and ordering. |
| Blocks | Named `{ ... }` blocks, relative nondecreasing entries, nested calls to previously defined blocks. Self recursion rejected. | Preserve definitions and calls, not only expanded frames. |
| Fade codes | Native transition-token recognition and stored keyframe styles; default linear/step interpolation plus legacy transition styles. | Do not assume every historical fade spelling is equivalent. Import and round-trip fixtures against the CLI before exposing the editor. |
| `->` | Recognized by native SBG loader together with `==`, other legacy transition tokens and explicit `step`/`linear` forms. | Retain the exact code in source; canonical interpolation alone loses intent. |
| Clock mode | Clock *syntax*, relative scheduling and day-wrap exist in the loader; safe preamble can describe `-S` / `-T`. | Wall-clock versus elapsed playback, starting at the real current time and device scheduling belong to the CLI/host. Library rendering advances an explicit context time; it is not a wall-clock player. |
| `NOW` | `NOW`, `NOW+HH:MM[:SS]`, chained offsets and relative `+...` entries are parsed. | Define the import anchor and session-start behavior explicitly; do not bind an editable document to today's time by accident. |
| `waveNN` | `waveNN:` sample definitions and legacy envelope references can load natively. In this release these are custom **envelopes**, not arbitrary carrier oscillators. | Preserve tables and reject unsupported waveform/envelope semantics explicitly; no Phase 1 exposure. |
| `bell` | Tone mode and native renderer exist. | CLI event triggering is distinct from an indefinitely sustained static tone. Test trigger and retrigger semantics. |
| `spin` | Pink/brown/white spin modes, renderer and tone parsing exist in library. | Not exposed in Phase 1. Verify width/rate sign conventions and channel phase behavior before import UI. |
| `mix` | Native mix-amplitude profiles, auxiliary tones, mix effects and mix-stream sample APIs; named/timed tokens supported. Mix effects require declared mix amplitude. | Host must supply decoded PCM on the correct clock. No Phase 1 mix input or voices. |
| `SBAGEN_LOOPER` | Metadata processing is in decoder source, notably `flacdec.c`; optional library mix-input paths reuse decoder facilities when enabled. It is **not** immediate-tone or SBG-loader syntax. | Codec/metadata extraction, decoded streams, looping and crossfade state require decoder-enabled builds and a host stream. Not linked into the browser engine. |
| `-c` | `SbxAmpAdjustSpec`, parser/default helpers, `sbx_context_set_amp_adjust` and runtime configuration implement frequency/gain correction. | CLI option dispatch and persisting options in an editable file are host concerns. Not enabled by Phase 1. |
| `-p drop` | Built-in drop configuration and keyframe generator in library. | CLI argument parsing/preset selection is separate. Do not implement a new approximate curve in JS. |
| `-p slide` | Built-in slide configuration/keyframe generator in library. | Host maps user parameters and constructs runtime; test native render parity. |
| `-p sigmoid` | Built-in sigmoid/curve-generation helpers and `.sbgf` evaluation exist in library. | CLI orchestration/plotting and program syntax are not all synonymous with an SBG timeline. |

## Evidence and limitations

Source of truth: `native/sbagenx/sbagenxlib.h`,
`native/sbagenx/sbagenxlib.c`, `native/sbagenx/sbagenxlib_curve_impl.h`,
`native/sbagenx/docs/SBAGENXLIB.md` (SBG timing loader and Notes),
`native/sbagenx/docs/SBAGENXLIB_API.md`, `native/sbagenx/sbagenx.c`
and decoder sources. This is a source/API inventory, not a claim that all legacy
files are already compatible. Upstream itself retains a legacy CLI fallback for
unsupported files.

Phase 2 needs a lossless document AST, explicit unsupported-feature errors,
fixtures from historical SBaGen files and native comparison renders. None of that
is part of the Phase 1 UI.

## Browser build

The linker exports only the Studio adapter and version calls. File writers,
file loading, codecs, dynamic loading, CLI UI and filesystem calls are not
reachable and are removed by dead-code elimination. The resulting module has
**zero imports**, including no WASI filesystem imports, and fixed 32 MiB memory.
`sbx_context_render_f32` is the sound source; worklet JavaScript only performs
crossfades, gain ramps, channel routing and de-interleaving.
