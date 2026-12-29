// SPDX-License-Identifier: GPL-2.0-only
export const LOOP_RMS = 0.15;

/**
 * Makes a decoded recording loop without a seam: the tail is equal-power
 * crossfaded into the head, so the sample after the last one is its natural
 * successor. Also trims codec padding and levels the loudness.
 */
export function seamlessLoop(left, right, rate, fadeSec = 3, targetRms = LOOP_RMS) {
  let start = 0, end = left.length;
  const quiet = (i) => Math.abs(left[i]) < 1e-4 && Math.abs(right[i]) < 1e-4;
  while (start < end && quiet(start)) start++;
  while (end > start && quiet(end - 1)) end--;
  const n = end - start;
  const fade = Math.max(1, Math.min(Math.round(fadeSec * rate), Math.floor(n / 4)));
  const out = [left, right].map((channel) => {
    const x = channel.subarray(start, end);
    const y = new Float32Array(n - fade);
    y.set(x.subarray(0, n - fade));
    for (let i = 0; i < fade; i++) {
      const a = ((i + 0.5) / fade) * (Math.PI / 2);
      y[i] = x[i] * Math.sin(a) + x[n - fade + i] * Math.cos(a);
    }
    return y;
  });
  let sum = 0;
  for (const y of out) for (let i = 0; i < y.length; i++) sum += y[i] * y[i];
  const gain = sum > 0 ? targetRms / Math.sqrt(sum / (out[0].length * 2)) : 0;
  for (const y of out) for (let i = 0; i < y.length; i++) y[i] *= gain;
  return { left: out[0], right: out[1] };
}
