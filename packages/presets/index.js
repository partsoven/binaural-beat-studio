// SPDX-License-Identifier: GPL-2.0-only
// Turns a catalogue entry (or a saved Beat Lab design) into something the engine
// can load: ordinary .sbg text, a built-in program, or an immediate tone list.
// Plain ESM so the app, the tests and the native comparison share it.

export const LENGTHS = [10, 20, 30, 45, 60];
export const CATEGORIES = ['Meditate', 'Focus', 'Workout', 'Relax', 'Sleep', 'Recharge', 'Schumann'];
export const BACKGROUNDS = ['none', 'white', 'pink', 'brown', 'river', 'rain', 'stream'];
export const FADE_IN_SEC = 30;
export const FADE_OUT_SEC = 60;
const NOISE = ['white', 'pink', 'brown'];
export const isNoiseBackground = (bg) => NOISE.includes(bg);
export const isFileBackground = (bg) => bg === 'river' || bg === 'rain' || bg === 'stream';

/** Beat amplitude: 8-10 normally, 15-20 for Workout (it competes with music). */
export const beatAmp = (preset) => (preset.category === 'Workout' ? 18 : 9);
/** Background level for arcs (40-60). Programs keep the manual's mix/99 under a 1% beat. */
export const NOISE_LEVEL = 50;
export const PROGRAM_NOISE_LEVEL = 40;
export const fileLevel = (preset) => (preset.program ? 99 : 50);

const num = (v) => String(Math.round(v * 10000) / 10000);

/** Catalogue path as [seconds, beat] points for a session of `lengthMin`. */
export function beatPath(preset, lengthMin) {
  // Ramps keep their catalogue duration; short sessions shrink them to fit.
  const scaled = preset.path.filter(([t]) => typeof t === 'number' && t > 0).map(([t]) => t);
  const fromStart = scaled.length ? Math.max(...scaled) : 0;
  const fromEnd = Math.max(0, ...preset.path.map(([t]) => (String(t).startsWith('end-') ? Number(String(t).slice(4)) : 0)));
  const ramps = fromStart + fromEnd;
  const k = ramps > lengthMin * 0.8 ? (lengthMin * 0.8) / ramps : 1;
  return preset.path.map(([t, beat]) => {
    let minutes;
    if (t === 'end') minutes = lengthMin;
    else if (typeof t === 'string') minutes = lengthMin - Number(t.slice(4)) * k;
    else minutes = t * k;
    return [Math.round(minutes * 60), beat];
  });
}

export function beatAt(points, sec) {
  if (sec <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [t1, b1] = points[i];
    if (sec <= t1) {
      const [t0, b0] = points[i - 1];
      return b0 + (b1 - b0) * (t1 === t0 ? 1 : (sec - t0) / (t1 - t0));
    }
  }
  return points[points.length - 1][1];
}

function voice(type, carrier, beat, amp, speaker) {
  if (type === 'isochronic') return `${num(carrier)}@${num(Math.abs(beat))}/${num(amp)}`;
  if (speaker) return `${num(carrier)}M${num(Math.abs(beat))}/${num(amp)}`;
  return `${num(carrier)}${beat < 0 ? '-' : '+'}${num(Math.abs(beat))}/${num(amp)}`;
}

/** Speaker mode: every binaural voice becomes monaural, keeping carrier and beat. */
export function toSpeakerText(text) {
  return text.replace(/(^|\s)((?:(?:sine|square|triangle|sawtooth):)?\d+(?:\.\d+)?)[+-](\d+(?:\.\d+)?\/)/g, '$1$2M$3');
}
export const speakerLayers = (layers) =>
  layers.map((l) => (l.type === 'binaural' ? { ...l, type: 'monaural', beat: Math.abs(l.beat) } : l));

const clock = (sec) => {
  const p = (v) => String(v).padStart(2, '0');
  return `+${p(Math.floor(sec / 3600))}:${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`;
};

function voicesAt(preset, points, sec, gain, speaker) {
  if (preset.set) return preset.set.map((v) => voice('binaural', v.carrier, v.beat, v.amp * gain, speaker));
  return [voice(preset.voice, preset.carrier, beatAt(points, sec), beatAmp(preset) * gain, speaker)];
}

function sbgText(preset, lengthMin, background, speaker) {
  const end = lengthMin * 60;
  const points = preset.set ? [[0, 0], [end, 0]] : beatPath(preset, lengthMin);
  const noise = isNoiseBackground(background) ? background : null;
  const level = preset.set ? preset.noiseAmp : NOISE_LEVEL;
  const times = [...new Set([FADE_IN_SEC, ...points.map(([t]) => t).filter((t) => t > FADE_IN_SEC && t < end), end])].sort((a, b) => a - b);
  // Noise stays in slot 1 of every set so it plays straight through changes.
  const set = (sec, gain, bell) => [
    ...(noise ? [`${noise}/${num(level * gain)}`] : []),
    ...voicesAt(preset, points, sec, gain, speaker),
    ...(preset.bell ? [`bell+400/${bell}`] : []),
  ].join(' ');
  const defs = [`z0: ${set(0, 0, 0)}`];
  const lines = ['NOW == z0 ->'];
  times.forEach((t, i) => {
    const isEnd = t === end;
    if (preset.bell && isEnd) {
      // Hold the last tones until just before the end, then strike once.
      defs.push(`pre: ${set(t - 1, 1, 0)}`);
      lines.push(`${clock(end - 1)} == pre`);
    }
    defs.push(`p${i}: ${set(t, 1, isEnd ? 20 : 0)}`);
    lines.push(`${clock(t)} == p${i} ->`);
  });
  defs.push(`z1: ${set(end, 0, 0)}`);
  lines.push(`${clock(end + FADE_OUT_SEC)} == z1`);
  return [`## ${preset.name}: ${preset.about}`, '-SE', ...defs, ...lines, ''].join('\n');
}

/** Arguments for `sbagenx -p`, and the same values for the library builders. */
export function programSpec(preset, lengthMin, speaker) {
  const { kind, spec } = preset.program;
  const mode = speaker ? 'monaural' : 'binaural';
  if (kind === 'slide') {
    const [, carrier, beat, amp] = /^(\d+)\+(\d+)\/(\d+)$/.exec(spec).map(Number);
    return {
      kind, mode, carrier, carrierEnd: beat / 2, beat, beatTarget: beat, amp,
      slideSec: lengthMin * 60, dropSec: 0, holdSec: 0, wakeSec: 0,
      args: ['slide', `t${lengthMin}`, speaker ? spec.replace('+', 'M') : spec],
    };
  }
  // Drop level 00 starts at 200 Hz (+5), the "d" depth targets 2.5 Hz, amplitude 1.
  const hold = spec.includes('+');
  const wake = spec.includes('^') ? 3 : 0;
  const drop = hold ? Math.floor(lengthMin / 2) : lengthMin - wake;
  const holdMin = hold ? lengthMin - drop : 0;
  return {
    kind, mode, carrier: 205, carrierEnd: hold ? 200 - (5 * holdMin) / drop : 200, beat: 10, beatTarget: 2.5, amp: 1,
    dropSec: drop * 60, holdSec: holdMin * 60, wakeSec: wake * 60, slideSec: 0,
    args: ['drop', `t${drop},${holdMin},3`, speaker ? `${spec}M` : spec],
  };
}

/**
 * @returns a self-contained description of one session. `durationSec` includes
 * the fade tail. `hostFade` tells the player which parts to fade itself.
 */
export function buildSession(preset, { lengthMin = preset.length, background = preset.background, speaker = false } = {}) {
  const base = {
    id: preset.id, name: preset.name, lengthMin, background, speaker,
    durationSec: lengthMin * 60 + FADE_OUT_SEC,
    fileGain: isFileBackground(background) ? fileLevel(preset) / 100 : 0,
  };
  if (preset.tokens !== undefined) {
    // A pinned Beat Lab design, played as immediate tones.
    const text = [isNoiseBackground(background) ? `${background}/${NOISE_LEVEL}` : '', speaker ? toSpeakerText(preset.tokens) : preset.tokens].join(' ').trim();
    return { ...base, engine: { kind: 'design', text }, hostFade: true };
  }
  if (preset.program) {
    const program = programSpec(preset, lengthMin, speaker);
    const noise = isNoiseBackground(background) ? { type: background, amp: PROGRAM_NOISE_LEVEL } : null;
    return { ...base, engine: { kind: 'program', program, noise }, hostFade: true };
  }
  return { ...base, engine: { kind: 'sbg', text: sbgText(preset, lengthMin, background, speaker) }, hostFade: false };
}

/** The layers a preset opens with in Beat Lab, as tone text. */
export function tweakText(preset, { lengthMin = preset.length, background = preset.background, speaker = false } = {}) {
  if (preset.tokens !== undefined) return buildSession(preset, { lengthMin, background, speaker }).engine.text;
  const noise = isNoiseBackground(background)
    ? [`${background}/${preset.set ? preset.noiseAmp : preset.program ? PROGRAM_NOISE_LEVEL : NOISE_LEVEL}`] : [];
  if (preset.program) {
    const p = programSpec(preset, lengthMin, speaker);
    return [...noise, voice('binaural', p.carrier, p.beat, p.amp, speaker)].join(' ');
  }
  // Arcs open at the beat they settle on (half way through).
  const points = preset.set ? [[0, 0]] : beatPath(preset, lengthMin);
  return [...noise, ...voicesAt(preset, points, lengthMin * 30, 1, speaker)].join(' ');
}

/** Player wording for the current part of a session. */
export function periodAt(preset, lengthMin, sec) {
  if (sec < FADE_IN_SEC) return 'Fade in';
  if (sec >= lengthMin * 60) return 'Fade out';
  if (preset.program) {
    const p = programSpec(preset, lengthMin, false);
    if (p.kind === 'slide') return 'Carrier falling';
    if (sec < p.dropSec) return 'Drop';
    return sec < p.dropSec + p.holdSec ? 'Hold' : 'Wake-up';
  }
  if (!preset.path) return 'Steady';
  const points = beatPath(preset, lengthMin);
  const i = points.findIndex(([t]) => t > sec);
  if (i < 1) return 'Hold';
  const from = points[i - 1][1], to = points[i][1];
  if (from === to) return points.length === 2 ? 'Steady' : 'Hold';
  return to < from ? 'Easing down' : 'Rising';
}
