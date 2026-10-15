/* SPDX-License-Identifier: GPL-2.0-only
 * Studio host adapter, 2026-10-15. Upstream DSP is included unchanged.
 * Live controls are a host C extension, NOT an API supplied by stable v3.8.1.
 */
#include <stdlib.h>
static unsigned long allocations = 0;
static void *studio_malloc(size_t n) { allocations++; return malloc(n); }
static void *studio_calloc(size_t n, size_t s) { allocations++; return calloc(n,s); }
static void *studio_realloc(void *p, size_t n) { allocations++; return realloc(p,n); }
#define malloc studio_malloc
#define calloc studio_calloc
#define realloc studio_realloc
#include "sbagenx/sbagenxlib.c"
unsigned long studio_allocation_count(void) { return allocations; }

#define STUDIO_MAX 16
static char text_buf[8192], format_buf[8192], error_buf[512];
static double fields[STUDIO_MAX * 5], readouts[STUDIO_MAX * 4];
static SbxImmediateSpec parsed;

typedef struct {
  SbxContext *ctx;
  double start[3], target[3];
  unsigned int elapsed[3], duration[3];
  float output[256];
} StudioContext;

char *studio_text(void) { return text_buf; }
char *studio_error(void) { return error_buf; }
double *studio_fields(void) { return fields; }
double *studio_readout_buffer(void) { return readouts; }

int studio_parse(void) {
  const char *tokens[STUDIO_MAX + 1];
  char *p = text_buf;
  size_t count = 0;
  SbxImmediateParseConfig cfg;
  error_buf[0] = 0;
  while (*p) {
    while (isspace((unsigned char)*p)) p++;
    if (!*p) break;
    if (count >= STUDIO_MAX) {
      snprintf(error_buf, sizeof(error_buf), "A design can contain at most 16 layers.");
      return -1;
    }
    tokens[count++] = p;
    while (*p && !isspace((unsigned char)*p)) p++;
    if (*p) *p++ = 0;
  }
  memset(&parsed, 0, sizeof(parsed));
  if (!count) return 0;
  sbx_default_immediate_parse_config(&cfg);
  int rc = sbx_parse_immediate_tokens(tokens, count, &cfg, &parsed, error_buf, sizeof(error_buf));
  if (rc != SBX_OK) return -1;
  if (parsed.mix_fx_count || parsed.have_mix || parsed.tone_count != count) {
    snprintf(error_buf, sizeof(error_buf), "Only Beat Lab tone and noise tokens are supported in Phase 1.");
    return -1;
  }
  for (size_t i = 0; i < parsed.tone_count; i++) {
    SbxToneSpec *t = &parsed.tones[i];
    if (t->mode < SBX_TONE_BINAURAL || t->mode > SBX_TONE_BROWN_NOISE ||
        t->envelope_waveform || t->waveform > SBX_WAVE_SAWTOOTH) {
      snprintf(error_buf, sizeof(error_buf), "This tone type is outside Phase 1.");
      return -1;
    }
    /* These fields do not affect noise DSP and are omitted by its formatter. */
    if (t->mode >= SBX_TONE_WHITE_NOISE) {
      t->waveform = SBX_WAVE_SINE;
      t->carrier_hz = 0;
      t->beat_hz = 0;
    }
    fields[i*5] = t->mode;
    fields[i*5+1] = t->waveform;
    fields[i*5+2] = t->carrier_hz;
    fields[i*5+3] = t->beat_hz;
    fields[i*5+4] = t->amplitude * 100.0;
  }
  return (int)parsed.tone_count;
}

char *studio_format(int count) {
  size_t used = 0;
  if (count < 0 || count > STUDIO_MAX) return NULL;
  format_buf[0] = 0;
  for (int i = 0; i < count; i++) {
    SbxToneSpec t;
    char token[256];
    sbx_default_tone_spec(&t);
    t.mode = (int)fields[i*5];
    t.waveform = (int)fields[i*5+1];
    t.carrier_hz = fields[i*5+2];
    t.beat_hz = fields[i*5+3];
    t.amplitude = fields[i*5+4] / 100.0;
    if (sbx_format_tone_spec(&t, token, sizeof(token)) != SBX_OK) return NULL;
    size_t n = strlen(token);
    if (used+n+2 > sizeof(format_buf)) return NULL;
    if (i) format_buf[used++] = ' ';
    memcpy(format_buf+used, token, n+1);
    used += n;
  }
  return format_buf;
}

StudioContext *studio_create(double sample_rate, int normalize) {
  int count = studio_parse();
  if (count < 0) return NULL;
  if (!count) {
    sbx_default_tone_spec(&parsed.tones[0]);
    parsed.tones[0].amplitude = 0;
    parsed.tone_count = 1;
  }
  double sum = 0;
  for (size_t i = 0; i < parsed.tone_count; i++) sum += parsed.tones[i].amplitude;
  if (normalize && sum > 1.0)
    for (size_t i = 0; i < parsed.tone_count; i++) parsed.tones[i].amplitude /= sum;
  SbxRuntimeContextConfig cfg;
  sbx_default_runtime_context_config(&cfg);
  sbx_default_engine_config(&cfg.engine);
  cfg.engine.sample_rate = sample_rate;
  cfg.engine.channels = 2;
  StudioContext *s = calloc(1, sizeof(*s));
  if (!s) return NULL;
  if (sbx_runtime_context_create_from_immediate(&parsed, &cfg, &s->ctx) != SBX_OK) {
    if (s->ctx) sbx_context_destroy(s->ctx);
    free(s);
    return NULL;
  }
  /* Prewarm upstream's auxiliary render buffer outside process(). */
  sbx_context_render_f32(s->ctx, s->output, 128);
  sbx_context_set_time_sec(s->ctx, 0.0);
  sbx_engine_reset(s->ctx->eng);
  for (size_t i = 0; i < s->ctx->aux_count; i++) sbx_engine_reset(s->ctx->aux_eng[i]);
  return s;
}

void studio_destroy(StudioContext *s) {
  if (s) { sbx_context_destroy(s->ctx); free(s); }
}

float *studio_output(StudioContext *s) { return s ? s->output : NULL; }

/* Host compatibility extension. Parameters 0 carrier, 1 beat, 2 amplitude. */
int studio_ramp_live_control(StudioContext *s, int control, double value, double ms) {
  if (!s || control < 0 || control > 2 || !isfinite(value)) return SBX_EINVAL;
  SbxToneSpec *t = &s->ctx->eng->tone;
  s->start[control] = control == 0 ? t->carrier_hz : control == 1 ? t->beat_hz : t->amplitude;
  s->target[control] = control == 2 ? value/100.0 : value;
  s->elapsed[control] = 0;
  s->duration[control] = (unsigned int)fmax(1, ms * s->ctx->eng->cfg.sample_rate / 1000.0);
  return SBX_OK;
}

float *studio_render(StudioContext *s) {
  if (!s) return NULL;
  int ramping = 0;
  for (int j = 0; j < 3; j++) if (s->elapsed[j] < s->duration[j]) ramping = 1;
  if (!ramping) {
    if (sbx_context_render_f32(s->ctx, s->output, 128) != SBX_OK) return NULL;
    return s->output;
  }
  for (int i = 0; i < 128; i++) {
    SbxToneSpec *t = &s->ctx->eng->tone;
    for (int j = 0; j < 3; j++) {
      if (s->elapsed[j] < s->duration[j]) {
        double k = (double)++s->elapsed[j] / s->duration[j];
        double value = s->start[j] + (s->target[j]-s->start[j]) * k;
        if (j == 0) t->carrier_hz = value;
        else if (j == 1) t->beat_hz = value;
        else t->amplitude = value;
      }
    }
    if (sbx_context_render_f32(s->ctx, s->output+i*2, 1) != SBX_OK) return NULL;
  }
  return s->output;
}

int studio_readouts(StudioContext *s) {
  SbxToneSpec tones[STUDIO_MAX];
  size_t count = 0;
  if (!s || sbx_context_eval_active_tones(s->ctx, sbx_context_time_sec(s->ctx),
        tones, STUDIO_MAX, &count) != SBX_OK) return 0;
  for (size_t i = 0; i < count; i++) {
    SbxToneSpec *t = &tones[i];
    readouts[i*4] = t->carrier_hz + (t->mode == SBX_TONE_BINAURAL ? t->beat_hz*.5 : 0);
    readouts[i*4+1] = t->carrier_hz - (t->mode == SBX_TONE_BINAURAL ? t->beat_hz*.5 : 0);
    readouts[i*4+2] = t->beat_hz;
    readouts[i*4+3] = t->amplitude*100;
  }
  return (int)count;
}
