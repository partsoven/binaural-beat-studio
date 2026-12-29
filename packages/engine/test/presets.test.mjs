// SPDX-License-Identifier: GPL-2.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { host } from './harness.mjs';
import { buildSession, LENGTHS, BACKGROUNDS, toSpeakerText, beatPath } from '../../presets/index.js';
import { seamlessLoop } from '../../presets/loop.js';

const catalog = JSON.parse(fs.readFileSync('packages/presets/catalog.json', 'utf8'));
const byId = Object.fromEntries(catalog.presets.map((p) => [p.id, p]));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'presets-'));
const cli = path.resolve('generated-artifacts/sbagenx');

// The spec's Catalogue table at default lengths, written out independently of
// the generator: [minute, beat] corners, joined by straight lines.
const TABLE = {
  calm: [20, 200, 'river', [[0, 10], [5, 6], [18, 6], [20, 10]]],
  'deep-meditation': [30, 150, 'pink', [[0, 10], [8, 4.5], [27, 4.5], [30, 10]]],
  unwind: [15, 200, 'rain', [[0, 12], [3, 8], [15, 8]]],
  daydream: [20, 180, 'stream', [[0, 7], [20, 7]]],
  'calm-focus': [30, 300, 'pink', [[0, 10], [30, 10]]],
  'deep-work': [45, 300, 'brown', [[0, 10], [5, 14], [45, 14]]],
  'study-sprint': [25, 250, 'brown', [[0, 10], [3, 15], [25, 15]]],
  'warm-up': [10, 250, 'none', [[0, 10], [10, 18]]],
  cardio: [30, 250, 'none', [[0, 20], [30, 20]]],
  intervals: [20, 300, 'none', [[0, 40], [20, 40]]],
  'cool-down': [10, 250, 'none', [[0, 18], [10, 10]]],
  'wind-down': [45, 150, 'brown', [[0, 10], [10, 6], [30, 2], [45, 2]]],
  'earth-tone': [30, 110, 'brown', [[0, 7.83], [30, 7.83]]],
};
const at = (corners, minute) => {
  const i = corners.findIndex(([m]) => m >= minute);
  if (i <= 0) return corners[0][1];
  const [m0, b0] = corners[i - 1], [m1, b1] = corners[i];
  return b0 + ((b1 - b0) * (minute - m0)) / (m1 - m0);
};

// A probe linked against the same pinned library sources as the native CLI.
function buildProbe() {
  const exe = path.join(tmp, 'probe');
  execFileSync('gcc', ['-O2', '-I', 'native/sbagenx', 'packages/engine/test/sbg-probe.c', 'native/sbagenx/sbagenxlib.c',
    '-DSBAGENXLIB_VERSION="3.8.1"', '-lm', '-ldl', '-lpthread', '-o', exe]);
  return exe;
}
function sample(h, ctx, sec) {
  assert.equal(h.x.studio_seek(ctx, sec), 0);
  return h.readouts(ctx).filter((t) => t.amplitude > 0.001);
}

test('catalogue holds the 17 presets of the spec table', () => {
  assert.equal(catalog.version, 1);
  assert.equal(catalog.presets.length, 17);
  for (const [id, [length, carrier, background]] of Object.entries(TABLE))
    assert.deepEqual([byId[id].length, byId[id].carrier, byId[id].background], [length, carrier, background], id);
  assert.deepEqual(['power-nap', 'bright-awake', 'deep-drop'].map((i) => [byId[i].length, byId[i].background, byId[i].program.spec]),
    [[18, 'river', '00ds^'], [30, 'river', '200+10/1'], [60, 'river', '00ds+']]);
});

test('every arc .sbg loads natively and follows the catalogue path at every minute', () => {
  const probe = buildProbe(), h = host();
  for (const [id, [length, carrier, , corners]] of Object.entries(TABLE)) {
    const preset = byId[id];
    const session = buildSession(preset);
    const file = path.join(tmp, `${id}.sbg`);
    fs.writeFileSync(file, session.engine.text);
    // The real CLI loads and renders the file.
    execFileSync(cli, ['-Q', '-r', '8000', '-Wo', path.join(tmp, 'o.wav'), '-L', '0:01', file], { stdio: 'pipe' });
    const minutes = Array.from({ length: length + 1 }, (_, m) => m);
    const native = execFileSync(probe, [file, ...minutes.map((m) => String(Math.max(30, m * 60)))], { encoding: 'utf8' })
      .trim().split('\n').map((line) => line.split(' ').filter(Boolean).map((v) => v.split(',').map(Number)));
    const wasm = h.createSession(session.engine, 8000);
    for (const m of minutes) {
      const want = at(corners, Math.max(0.5, m));
      const tone = native[m].find(([, c, , a]) => Math.abs(c - carrier) < 0.01 && a > 0);
      assert(tone, `${id} minute ${m}: no native voice`);
      assert(Math.abs(Math.abs(tone[2]) - want) <= 0.01, `${id} minute ${m}: native ${tone[2]} != ${want}`);
      const browser = sample(h, wasm.ctx, Math.max(30, m * 60)).find((t) => Math.abs((t.left + t.right) / 2 - carrier) < 0.01);
      assert(browser && Math.abs(browser.beat - want) <= 0.01, `${id} minute ${m}: wasm ${browser?.beat} != ${want}`);
      const expectedAmp = preset.category === 'Workout' ? 18 : 9;
      assert(Math.abs(browser.amplitude - expectedAmp) < 0.01, `${id} level ${browser.amplitude}`);
    }
    h.x.studio_destroy(wasm.ctx);
  }
});

test('Mind awake plays the manual set; fades are 30 s in and 60 s out', () => {
  const h = host();
  const session = buildSession(byId['mind-awake']);
  const s = h.createSession(session.engine, 8000);
  const tones = (sec) => sample(h, s.ctx, sec).map((t) => [t.left, t.right, t.amplitude].map((v) => Math.round(v * 100) / 100));
  // Pink noise (no ear pair) in slot 1, then the three binaural voices.
  assert.deepEqual(tones(900), [[0, 0, 40], [100.75, 99.25, 20], [198, 202, 36], [404, 396, 2]]);
  const level = (sec) => sample(h, s.ctx, sec).find((t) => Math.abs(t.beat - 1.5) < 0.001)?.amplitude ?? 0;
  assert(Math.abs(level(15) - 10) < 0.01 && Math.abs(level(30) - 20) < 0.01);
  assert(Math.abs(level(1830) - 10) < 0.01, 'half way through the fade out');
  assert.equal(session.durationSec, 1860);
  h.x.studio_destroy(s.ctx);
});

// Native `-p` output against the browser engine, sample by sample.
function wav(file) {
  const b = fs.readFileSync(file);
  return new Int16Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length));
}
for (const id of ['power-nap', 'bright-awake', 'deep-drop']) {
  test(`${id} matches native sbagenx -p`, () => {
    for (const speaker of [false, true]) {
      const h = host(), rate = 8000;
      const session = buildSession(byId[id], { speaker });
      const out = path.join(tmp, `${id}.wav`);
      execFileSync(cli, ['-Q', '-r', String(rate), '-Wo', out, '-p', ...session.engine.program.args], { stdio: 'pipe' });
      const native = wav(out);
      const s = h.createSession({ ...session.engine, noise: null }, rate);
      const frames = Math.min(native.length / 2, session.lengthMin * 60 * rate);
      assert(frames >= (session.lengthMin - 1) * 60 * rate, `native length ${frames / rate}`);
      let worst = 0;
      for (let i = 0; i < frames; i += 128) {
        h.x.studio_render(s.ctx);
        for (let j = 0; j < 256 && i * 2 + j < frames * 2; j++)
          worst = Math.max(worst, Math.abs(s.buffer[j] * 32768 - native[i * 2 + j]));
      }
      // 16-bit output is dithered; a 1% tone is about 330 counts.
      assert(worst <= 2, `${id} speaker=${speaker}: largest difference ${worst} counts`);
      h.x.studio_destroy(s.ctx);
    }
  });
}

test('speaker mode has no binaural voice and keeps every carrier and beat', () => {
  const h = host();
  for (const preset of catalog.presets) {
    const normal = h.createSession(buildSession(preset).engine, 8000);
    const spoken = buildSession(preset, { speaker: true });
    const speaker = h.createSession(spoken.engine, 8000);
    if (spoken.engine.text) assert(!/\d[+-]\d+(\.\d+)?\//.test(spoken.engine.text.replace(/^.*##.*$/gm, '').replace(/bell\+/g, '').replace(/\+\d\d:/g, '')), preset.id);
    for (const sec of [30, 400, preset.length * 60 - 5]) {
      const a = sample(h, normal.ctx, sec), b = sample(h, speaker.ctx, sec);
      assert.equal(a.length, b.length, preset.id);
      a.forEach((tone, i) => {
        assert(Math.abs(b[i].left - b[i].right) < 1e-9, `${preset.id}: binaural voice in speaker mode`);
        assert(Math.abs((tone.left + tone.right) / 2 - b[i].left) < 1e-6, `${preset.id} carrier`);
        assert(Math.abs(Math.abs(tone.beat) - Math.abs(b[i].beat)) < 1e-6, `${preset.id} beat`);
      });
    }
    h.x.studio_destroy(normal.ctx);
    h.x.studio_destroy(speaker.ctx);
  }
  assert.equal(toSpeakerText('sine:200+6/8 pink/40 300@10/20 200-4/36'), 'sine:200M6/8 pink/40 300@10/20 200M4/36');
});

test('every length, background and pinned design loads; ramps fit short sessions', () => {
  const h = host();
  const pinned = { id: 'x', name: 'Mine', length: 20, background: 'none', tokens: 'sine:200+10/20 pink/40' };
  for (const preset of [...catalog.presets, pinned]) {
    for (const lengthMin of new Set([...LENGTHS, preset.length])) {
      for (const background of BACKGROUNDS) {
        for (const speaker of [false, true]) {
          const session = buildSession(preset, { lengthMin, background, speaker });
          assert((session.engine.text?.length ?? 0) < 8192, preset.id);
          const s = h.createSession(session.engine, 8000);
          h.x.studio_render(s.ctx);
          h.x.studio_destroy(s.ctx);
        }
      }
      if (preset.path) {
        const times = beatPath(preset, lengthMin).map(([t]) => t);
        assert.deepEqual(times, [...times].sort((a, b) => a - b), `${preset.id} ${lengthMin}`);
        assert.equal(times.at(-1), lengthMin * 60);
      }
    }
  }
});

test('background loops have no audible seam over 10 loops', () => {
  for (const name of ['river1', 'river2', 'rain', 'stream']) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `artifacts/binaural-studio/public/sounds/${name}.mp3`, '-f', 'f32le', '-ac', '2', '-ar', '22050', '-'], { maxBuffer: 1 << 28 });
    const data = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const left = new Float32Array(data.length / 2), right = new Float32Array(data.length / 2);
    for (let i = 0; i < left.length; i++) { left[i] = data[i * 2]; right[i] = data[i * 2 + 1]; }
    const loop = seamlessLoop(left, right, 22050);
    for (const x of [loop.left, loop.right]) {
      const n = x.length, window = 2205; // 100 ms
      const steps = [], levels = [];
      for (let i = 1; i < n; i++) steps.push(Math.abs(x[i] - x[i - 1]));
      for (let i = 0; i + window <= n; i += window) levels.push(Math.sqrt(x.subarray(i, i + window).reduce((s, v) => s + v * v, 0) / window));
      levels.sort((a, b) => a - b); steps.sort((a, b) => a - b);
      const typicalStep = steps[Math.floor(steps.length * 0.999)];
      for (let seam = 1; seam <= 10; seam++) {
        assert(Math.abs(x[(seam * n) % n] - x[(seam * n - 1) % n]) <= typicalStep, `${name}: click at seam ${seam}`);
      }
      // Loudness either side of the seam stays within what the recording does anyway.
      const around = new Float32Array(window);
      for (let i = 0; i < window; i++) around[i] = x[(n - window / 2 + i) % n | 0];
      const rms = Math.sqrt(around.reduce((s, v) => s + v * v, 0) / window);
      assert(rms >= levels[Math.floor(levels.length * 0.01)] * 0.7 && rms <= levels[Math.floor(levels.length * 0.99)] * 1.4, `${name}: level jump ${rms}`);
    }
  }
});
