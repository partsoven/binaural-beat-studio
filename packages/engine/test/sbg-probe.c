/* SPDX-License-Identifier: GPL-2.0-only
 * Test tool: load a .sbg file with the native library and print the voices at
 * each requested second as mode,carrier,beat,amplitude groups. */
#include <stdio.h>
#include <stdlib.h>
#include "sbagenxlib.h"

int main(int argc, char **argv) {
  static char text[65536];
  FILE *file = fopen(argv[1], "rb");
  size_t n = file ? fread(text, 1, sizeof(text) - 1, file) : 0;
  text[n] = 0;
  char *prepared = 0, error[256] = "";
  SbxSafeSeqfilePreamble preamble = {0};
  if (sbx_prepare_safe_seq_text(text, &prepared, &preamble, error, sizeof(error))) {
    fprintf(stderr, "%s\n", error);
    return 1;
  }
  SbxEngineConfig config;
  sbx_default_engine_config(&config);
  config.sample_rate = 8000;
  config.channels = 2;
  SbxContext *ctx = sbx_context_create(&config);
  if (sbx_context_load_sbg_timing_text(ctx, prepared, 0)) {
    fprintf(stderr, "%s\n", sbx_context_last_error(ctx));
    return 1;
  }
  for (int a = 2; a < argc; a++) {
    SbxToneSpec tones[16];
    size_t count = 0;
    sbx_context_eval_active_tones(ctx, atof(argv[a]), tones, 16, &count);
    for (size_t i = 0; i < count; i++)
      printf("%d,%.6f,%.6f,%.6f ", tones[i].mode, tones[i].carrier_hz,
             tones[i].beat_hz, tones[i].amplitude);
    puts("");
  }
  return 0;
}
