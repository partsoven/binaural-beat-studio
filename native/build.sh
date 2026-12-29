#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-only
set -euo pipefail
cd "$(dirname "$0")/.."
PIN=b6d7fd547f5280fc5354cf3eb0559c24252b60bb
git submodule update --init native/sbagenx
test "$(git -C native/sbagenx rev-parse HEAD)" = "$PIN" || { echo "SBaGenX pin mismatch" >&2; exit 1; }
command -v emcc >/dev/null || { echo "Install Emscripten (Replit system dependency: emscripten)" >&2; exit 1; }
OUT="$PWD/generated-artifacts"
mkdir -p "$OUT/native/sbagenx/libs" artifacts/binaural-studio/public/legal
# Use an ephemeral patched copy; never dirty the pinned submodule.
cp native/sbagenx/sbagenxlib{.c,.h,_dsp.h,_curve_impl.h} "$OUT/native/sbagenx/"
cp native/sbagenx/libs/{tinyexpr.c,tinyexpr.h,sndfile.h} "$OUT/native/sbagenx/libs/"
cp native/bridge.c "$OUT/native/"
patch -s -d "$OUT/native/sbagenx" -p1 < native/formatter.patch
# Nix ships a populated, immutable Emscripten cache. Seed a writable copy:
# rebuilding headers from scratch follows Nix-owned read-only directories.
if [ -z "${EM_CACHE:-}" ]; then
  export EM_CACHE="$OUT/emscripten-cache"
  SDK_CACHE="$(dirname "$(readlink -f "$(command -v emcc)")")/../share/emscripten/cache"
  if [ -d "$SDK_CACHE/sysroot" ] && [ ! -f "$EM_CACHE/sysroot_install.stamp" ]; then
    mkdir -p "$EM_CACHE"
    cp -RL "$SDK_CACHE/." "$EM_CACHE/"
    chmod -R u+w "$EM_CACHE"
  fi
fi
EXPORTED='["_sbx_api_version","_sbx_version","_studio_text","_studio_error","_studio_fields","_studio_readout_buffer","_studio_parse","_studio_format","_studio_create","_studio_destroy","_studio_output","_studio_ramp_live_control","_studio_render","_studio_readouts","_studio_allocation_count","_studio_create_sbg","_studio_create_program","_studio_seek","_studio_time"]'
emcc "$OUT/native/bridge.c" \
  -I native/sbagenx -O3 -DSBAGENXLIB_VERSION='"3.8.1"' \
  -sFILESYSTEM=0 -sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=33554432 \
  -sSTACK_SIZE=1048576 -sEXPORTED_FUNCTIONS="$EXPORTED" \
  -sSTANDALONE_WASM=1 -sMALLOC=emmalloc --no-entry \
  -o "$OUT/engine.wasm"
cp "$OUT/engine.wasm" artifacts/binaural-studio/public/engine.wasm
cp packages/engine/src/{processor.js,player-processor.js,runtime.js} artifacts/binaural-studio/public/
cp packages/engine/test/browser-harness.html artifacts/binaural-studio/public/engine-harness.html
cp packages/engine/test/spectrum.mjs artifacts/binaural-studio/public/
cp native/sbagenx/COPYING.txt LICENSE
cp native/sbagenx/{COPYING.txt,NOTICE.txt} artifacts/binaural-studio/public/legal/
cp LICENSE artifacts/binaural-studio/public/legal/LICENSE
cp -R native/sbagenx/licenses artifacts/binaural-studio/public/legal/
printf '<!doctype html><meta charset="utf-8"><title>Third-party licenses</title><h1>Upstream third-party license texts</h1><p>Not all components are linked into the browser engine.</p><ul>' > artifacts/binaural-studio/public/legal/licenses/index.html
for name in native/sbagenx/licenses/third_party/*; do
  base=$(basename "$name")
  printf '<li><a href="third_party/%s">%s</a></li>' "$base" "$base" >> artifacts/binaural-studio/public/legal/licenses/index.html
done
printf '</ul>' >> artifacts/binaural-studio/public/legal/licenses/index.html
# Same pinned upstream commit, unmodified DSP, native reference CLI.
sed 's/__VERSION__/"3.8.1"/g' native/sbagenx/sbagenx.c > "$OUT/sbagenx.c"
gcc -O3 -DT_POSIX -I native/sbagenx "$OUT/sbagenx.c" \
  native/sbagenx/sbagenxlib.c \
  -DSBAGENXLIB_VERSION='"3.8.1"' -lm -ldl -lpthread -o "$OUT/sbagenx"
echo "Built engine.wasm and native sbagenx from $PIN (v3.8.1)"
