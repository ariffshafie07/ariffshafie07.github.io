# MOCI02.3 / v1.1.3 — Test report

**Verdict: PARTIAL PASS.** All automated checks pass. Physical Android phone testing and human listening remain pending.

## 1. Automated results

| Suite | Command | Result |
|---|---|---|
| v1.0.0 logic | `node tests/test.mjs` | 34 passed, 0 failed |
| v1.1.0 Magic logic | `node tests/test-magic.mjs` | 56 passed, 0 failed |
| v1.1.2 palettes + custom store | `node tests/test-palettes.mjs` | 161 passed, 0 failed |
| v1.1.3 native assets + preference preservation | `node tests/test-native.mjs` | 85 passed, 0 failed |
| v1.1.1 desktop/mobile input regression | `node tests/browser.mjs` | 35 passed, 0 failed |
| v1.1.2 palettes/mobile regression | `node tests/browser-v112.mjs` | 65 passed, 0 failed |
| v1.1.3 native port + ordinary audio policy + MOCI panel | `node tests/browser-v113.mjs` | 48 passed, 0 failed |
| Release ZIP verification | `node tests/test-release.mjs` | 81 passed, 0 failed |

Logic total: 34 + 56 + 161 + 85 = **336**. Browser total: 35 + 65 + 48 = **148**. Release total: **81**. Grand total: **565 passed, 0 failed**.

## 2. What the v1.1.3 tests prove

### Native assets reused unchanged
- All 11 original Android WAV files exist in `audio/magic/`.
- Exact byte size, SHA-256, RIFF/WAVE header, mono 22.05 kHz 16-bit format and duration match the native assets.
- Exact gain rule: 30% volume = 0.264 peak (Android `volume × 0.88`).
- Legacy synth profiles remain for non-native cues.

### First tap and audio activation under ordinary browser policy
The test browser was started **without** `--autoplay-policy=no-user-gesture-required`.
- Before the first gesture: no AudioContext (`uninitialized`), 0 bursts, 0 sounds.
- First CDP finger tap: exactly one burst; ring + 10 sparks appear immediately.
- Exactly one sound after one tap; AudioContext becomes `running`; pad counter shows `1 TAPS`.
- The first cue can use the bundled HTMLAudio fallback; after buffers decode, later cues use the original WAV through Web Audio (`lastMode=sample`).
- All 11 WAV buffers decode in the shared context (`samplesLoaded=11`).
- AnalyserNode proof: non-silent output, peak deviation **6** (>3).
- Second tap: exactly one more burst and one more sound; sample path used.

### Continuous mobile trail, lift, re-arm
- 12 diagonal finger samples added **28** trail points; 17 native segments were live during the drag.
- Drag produced no tap sound and did not increment the pad tap counter.
- Extra touch movement after finger lift did not add points.
- The next touch re-armed the trail.
- A `touchcancel` reset the stroke (`trailResets` increased); a later tap still burst and sounded.
- A real touch swipe scrolled the page (`scrollY 99 → 468`); native `touch-action` is not overridden.
- Pad counter after the sequence: **4 TAPS** for 4 real taps. Drags, a cancel and clicks outside the pad were not counted.
- No double events: one tap produces one burst and one sound.

### MOCI conversation panel
- Floating MOCI panel at 390×844: `left 40, top 445, right 380, bottom 684`, inside the viewport.
- Floating MOCI panel at 360×640: `left 10, top 241, right 350, bottom 480`, inside the viewport.
- Stage MOCI panel at 360×640: `left 8, top 393, right 348, bottom 632`, inside the viewport (uses fixed positioning to escape the stage box).
- No horizontal page overflow in either case.

### Saved preferences and defaults
- New user: MOCI ON, Touch ON, Trail ON, Sound ON, volume 30%, Royal Gold.
- Touch OFF and volume 47 survive a reload; host module defaults do not overwrite saved choices.
- `restoreDefaults()` returns all modules ON and volume 30%.

### Approved desktop behaviour preserved
- Desktop mouse hover trail grows with no button held.
- Hover plays no sound and makes no burst.
- First desktop click makes exactly one burst and plays sound under the ordinary audio policy.
- Desktop defaults remain all ON, 30%.

### Regression suites
- All 35 v1.1.1 checks pass, including hover trail, click burst, drag, idle resume, emulated mobile first tap/trail, MOCI-off independence, palette, spotlight, non-silent analyser proof (peak 28).
- All 65 v1.1.2 checks pass, including 16 palettes, multicolour canvas (10 hue buckets, 3,262 px), custom creator/persistence, standalone layout, first tap/trail, EN/BM, theme and original preset restore.

## 3. What was NOT verified

- **Physical Android phone**: not tested by the agent. Mobile tests use headless Edge CDP touch emulation at 390×844 and 360×640. Owner acceptance on a real phone is still required.
- **Human listening**: not done. Sound was checked by engine counters, AudioContext state and AnalyserNode peak only.
- **Pen hardware**: not exercised; the pen path uses the approved pointer path.
- **Cloudflare deployment**: not performed. The ZIP is ready for manual upload; HTTPS serving itself was not tested.
- **Horizontal browser back-swipe**: a long horizontal test swipe was treated by the browser as history navigation. This is browser behaviour outside the engine; the engine never navigates. The final test uses a diagonal trail path.

## 4. Evidence

`evidence/shots-v113/`:
- `01-native-first-tap-ripple.png` — first tap: ring + sparks, `1 TAPS`, 1 sound, audio running.
- `02-native-finger-trail.png` — diagonal finger trail during contact.
- `03-moci-panel-390.png` — floating MOCI panel inside 390×844.
- `04-moci-panel-360.png` — floating MOCI panel inside 360×640.
- `05-desktop-hover-regression.png` — approved desktop hover trail.

## 5. Deliverables

| Deliverable | Path |
|---|---|
| SDK release ZIP | `releases/MOCI-Core-v1.1.3-Magic-SDK.zip` |
| Cloudflare mobile playground ZIP | `releases/moci-playground-v1.1.3-cloudflare.zip` |
| Rollback checkpoint (v1.1.2 baseline) | `checkpoints/v1.1.3-backup/` |
| Final v1.1.3 checkpoint | `checkpoints/v1.1.3/` |
| Native inspection / adaptations | `NATIVE_PORT_REPORT-v1.1.3.md` |
