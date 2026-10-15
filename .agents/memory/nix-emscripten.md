---
name: Nix Emscripten cache
description: Why fresh Emscripten cache generation failed in this Replit environment
---

Nix's Emscripten SDK includes an immutable prepopulated sysroot. Rebuilding a
cache from empty can fail during header installation because copied directory
permissions remain read-only, even when the destination's parent is writable.

**Why:** Fresh-cache attempts failed while installing generated headers; using
the SDK's complete populated cache with writable permissions resolved this.
Changing only the cache root's permissions was insufficient.

**How to apply:** Preserve the writable seeded-cache approach when changing the
native build. Keep the cache outside Git and production assets. On non-Nix
hosts, normal Emscripten cache generation is acceptable.
