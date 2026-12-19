# Migration guide — MOCI Core v1.0.0 → v1.1.0 Magic SDK

## What changed

- New `magic/` folder: `palettes.js`, `settings.js`, `sound.js`, `magic.js`,
  `index.js` (the `Magic` facade). All work without MOCI.
- New unified entrypoint `sdk-web/mosdk.js` (`MoSdk.init`). One settings
  store + one shared sound engine drive MOCI and Magic together.
- `audio/sound.js` is now an adapter over the shared engine. The v1.0.0 API
  (`volume` 0..1, `muted`, `play(cue)`, `unlock`, `destroy`, `effectiveGain`)
  is preserved.
- `sdk-web/moci.js` accepts `magicSound` + `getMagicPrefs` options and adds
  `setPaletteAccent(hex)` (accent only; character plates never recoloured).

## Backward compatibility

Every v1.0.0 call keeps working unchanged: `Moci.init`, `show/hide`,
`minimize/expand`, `setEmotion`, `playAnimation`, `setContext`,
`registerKnowledge/Faq/Tutorial`, `startTutorial`, `guideEvent`,
`notifySuccess/Error`, `setLanguage`, `setSound`, `setAccent`, `ask`, `say`,
`sleep/wake`, `playIntro`, `destroy`.

One deliberate behaviour change: bursts now fire on the first `pointerdown`
for touch as well as mouse (previously Mini required the tap to land on a
control). If a host relied on that gating, add a `[data-magic-ignore]`
attribute or an exclusion selector.

## Preference namespaces

v1.1.0 stores preferences per product: `mo-magic-<appId>-v1`
(e.g. `mo-magic-scanner-mini-v1`). Old Mini key `mo-mini-magic-v1` is **not**
read; a host migrating from MINI02.2 should either accept SDK defaults on
first v1.1.0 load or copy the old value once:

```js
try {
  const old = JSON.parse(localStorage.getItem('mo-mini-magic-v1'));
  if (old) localStorage.setItem('mo-magic-scanner-mini-v1',
    JSON.stringify({ touch: old.touch, trail: old.trail, sound: old.sound,
      moci: old.moci, volume: old.volume }));
} catch {}
```

Run this *before* `MoSdk.init`.

## Cache safety (MINI02.1 lesson)

A stale cached JS file beside new HTML caused the MINI02.1 incident. For
v1.1.0 hosts:

1. Ship the SDK as a versioned folder (`moci-core-v1.1.0/`) with hashed or
   version-suffixed file names; never overwrite files in place.
2. Bump the service-worker cache name (e.g. `mo-magic-v110-1`) and delete
   old caches on activation; keep network-first for HTML.
3. Do **not** force-reload active document sessions on activation. Let open
   sessions finish on the old build; new navigations pick up v1.1.0.
4. Verify with hard-refresh + a cache-status check in DevTools before
   announcing the upgrade to users.

## Rollback

`checkpoints/v1.0.0-backup/` holds the complete v1.0.0 tree, and
`releases/MOCI-Core-v1.0.0.zip` (v1.0.0) is preserved untouched. To roll a
host back, restore the previous versioned asset folder and cache name;
preferences under the v1.1.0 namespace are ignored by v1.0.0 and can be
left in place.

## Native Android (MO. SCANNER)

The Kotlin/Compose apps cannot import this JavaScript. The portable
contract lives in `sdk-android/SHARED-SPEC.md` (character assets, poses,
emotions, palettes, sound events, defaults, accessibility). v1.1.0 ships
that specification plus the WebView compatibility path, not a native
library — see `sdk-android/README.md` for the exact remaining work.

## v1.1.0 → v1.1.1 (input correction)

No API or preference change. Drop-in replacement of `magic/magic.js`
(and the version banner). The trail input behaviour is corrected:

- **Mouse:** trails on hover (`buttons===0`) with no click, and keeps
  trailing while dragging and after release. Movement plays no sound.
- **Touch/pen:** unchanged — trail only during active finger contact,
  reset on lift/cancel, re-armed on the next touch. Native scrolling and
  pinch-to-zoom are preserved.

Hosts that bundle a pinned copy only need the updated `magic/magic.js`.
Rollback: `checkpoints/v1.1.1-backup/` (complete v1.1.0 tree) or
`releases/MOCI-Core-v1.1.0-Magic-SDK.zip`.

## v1.1.1 → v1.1.2 (palette expansion + mobile playground)

No input, sound, character or settings-default behaviour change.

- `magic/palettes.js`: 16 approved presets (`royalGold`, `sapphireIce`,
  `rubyFlame`, `emeraldAurora`, `cosmicViolet`, `roseGold`, `electricTeal`,
  `solarOrange`, `diamondSilver`, `neonPink`, `arcticBlue`, `phantomPurple`,
  `rainbowPrism`, `galacticNebula`, `auroraBorealis`, `fireAndIce`), plus
  legacy `cosmicPurple` and `emeraldMagic`. Four presets carry smooth cyclic
  `stops`; `paletteColor()` handles theme contrast and named slots.
- Custom palette store (`PaletteStore`, key `mo-magic-<appId>-palettes-v1`)
  with validation, save/edit/delete/restore and named colour slots.
  Loaded before settings so a saved custom palette selection survives refresh.
- SDK additions: `saveCustomPalette`, `editCustomPalette`,
  `deleteCustomPalette`, `restorePalettes`, `listCustomPalettes`,
  `previewPalette`, `buildCustomPalette`, `registerPalette`. Existing calls
  and preference keys are unchanged.
- `magic/magic.js`: uses palette ripple/particle/sparkle/glow slots and
  per-segment multicolour trail sampling; `previewPalette()` renders live
  previews without changing saved preferences.
- `sapphireIce` and `roseGold` now use the approved v1.1.2 triples
  (`#1D4ED8/#38BDF8/#E0F7FF` and `#B76E79/#E8AD93/#FFE7D6`).
- Updated `playground/index.html`: palette gallery, all 16 in select,
  custom palette creator with pickers + HEX + live preview.
- New `standalone/index.html` and `releases/moci-playground-v1.1.2-cloudflare.zip`
  for manual Cloudflare Pages testing on a physical phone.
- `sdk-web/mosdk.js` and `sdk-web/moci.js` version banners → v1.1.2.

Rollback: `checkpoints/v1.1.2-backup/` (complete v1.1.1 tree) or
`releases/MOCI-Core-v1.1.1-Magic-SDK.zip`. Custom palette preferences live
under a separate key ignored by v1.1.1.

## v1.1.2 → v1.1.3 (native mobile port + audio fix)

Drop-in replacement. No public API or preference key changed. The approved
desktop mouse behaviour is unchanged.

- **Bundle the new sound folder.** Copy `audio/magic/` with its 11 original
  Android WAV cues next to `magic/sound.js`. The shared sound engine prefers
  those files, keeps the synth profiles as fallback, and uses an
  `HTMLAudioElement` fallback inside the first trusted gesture so the first
  tap is audible under ordinary browser autoplay policy.
- **Touch input** now uses passive document Touch Events (`touchstart`,
  `touchmove`, `touchend`, `touchcancel`) on touch devices, with Pointer
  Events as fallback. This keeps the trail alive during native scrolling and
  recovers cleanly after `pointercancel`/`touchcancel`. Mouse and pen keep the
  approved pointer path. Synthetic click events after a touch are ignored, so
  one tap produces one burst and one sound.
- **Saved preferences win.** A host `modules` object no longer overwrites an
  existing saved user choice on every reload; it applies on first run only.
  `MagicSettings.loadedFromStorage` exposes the check.
- **MOCI panel** is clamped inside the visible viewport on small phones.
- **Standalone pad counter** counts completed real taps only, not clicks.
- New tests: `tests/test-native.mjs`, `tests/browser-v113.mjs`; updated
  `tests/test-release.mjs`, `tests/build-cloudflare.mjs`, `tests/package_releases.py`.
- Rollback: `checkpoints/v1.1.3-backup/` (complete v1.1.2 tree) or
  `releases/MOCI-Core-v1.1.2-Magic-SDK.zip`. v1.1.2 ignores the extra
  `audio/magic/` folder safely. The MOCI character plates and pose data are
  unchanged.
