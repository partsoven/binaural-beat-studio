# Required device acceptance — not yet run

Do not mark Phase 1 complete until these results and browser CI are recorded.
No physical Android phone, iPhone or headphones were available in this build.

## Real-time budget

1. Use a mid-range Android phone, then an iPhone 12-class device. Record device,
   OS, browser and engine commit.
2. Load sixteen layers, including noise and varied waveforms, at 48 kHz.
   Keep the display on and play for ten wall-clock minutes.
3. Worklet telemetry is posted to the browser console once per rendering minute.
   Histogram bins are 0.01 ms wide (last bin overflow), alongside max time,
   block count, fixed memory size and clock type.
4. Combine histogram counts, compute the 99th percentile. The threshold is
   **1.3333 ms** (half a 128-frame block at 48 kHz).
5. Some AudioWorklet environments lack `performance.now`; they use coarse
   `Date.now`. Record that limitation. If coarse timing cannot resolve a pass,
   use browser profiling on that device rather than reporting fabricated precision.
6. No audio dropouts, memory growth or render-path allocation-counter increases.
   The Node simulation tests do not substitute for this real-time test.

## iPhone / headphones

1. Reset site storage. Press Play and confirm no sound before accepting the
   safety message. Accept and verify playback starts from that tap.
2. Put the physical silent switch on; Safari should remain audible when its
   `navigator.audioSession` implementation supports playback sessions.
3. Start the L/R test with wired headphones. Listen for left first, then right,
   changing every second, and confirm the label matches. Repeat with Bluetooth.
4. Stop, restart, change layers, drag the pad and adjust volume with no clicks.
5. Test current supported Safari, and report unsupported OS/audioSession cases
   honestly. Screen-off playback is explicitly out of scope.

## Keyboard and accessibility

Run `pnpm exec playwright test` for the browser suite and axe checks. Also use
keyboard-only navigation and a screen reader on the safety dialog, XY pad,
reordering controls, numeric inputs and saved-design list. The XY pad uses arrow
keys and Shift+arrow, with band buttons as accessible snapping alternatives.
