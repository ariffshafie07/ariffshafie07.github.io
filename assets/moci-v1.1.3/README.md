# MOCI Core v1.1.3 — MOCI & MAGIC SDK

Owner: MO.ARIFF AI Studio · Tagline: CINEMATIC MARKETING. POWERED BY AI.

One reusable character + interaction package for every MO product.
ONE PACKAGE. EVERY MO PRODUCT. MAGIC BY DEFAULT. CUSTOMIZABLE BY CHOICE.

Master character: the approved native MOCI from MO-Scanner (Kotlin/Compose, Blender source). The web engine reuses the same approved plates and the same pose mathematics. See `INSPECTION_REPORT.md`.

## Run the playground

```bash
python -m http.server 8731 --bind 127.0.0.1
# open http://127.0.0.1:8731/playground/
```

Works offline. No installs. ES modules only.

## Integrate in 15 lines (unified MOCI + MAGIC)

```js
import { MoSdk } from './sdk-web/mosdk.js';

const sdk = await MoSdk.init({
  appId: 'scanner-mini',              // preference namespace per product
  appName: 'MO. Scanner Mini',
  assetsBase: 'assets/',
  language: 'en',                     // 'en' | 'ms'
  palette: 'royalGold',               // signature palette (host default)
  modules: { moci:true, touch:true, trail:true, sound:true }, // any subset
  context: { screen: 'home' },
  knowledge: [ /* {id,title:{en,ms},keywords,screen,answer:{en,ms}} */ ],
  faqs: [ /* {q:{en,ms},keywords,a:{en,ms}} */ ],
  tutorials: { welcome: [ /* {target,event,title,body} */ ] },
});

sdk.setPalette('sapphireIce');        // runtime, no rebuild (16 approved presets)
sdk.setPalette('rainbowPrism');       // multicolour: smooth spectrum trail/burst
const saved = sdk.saveCustomPalette({ // custom preset, persisted per app
  name:'Ocean Moon', core:'#CCFBF1', glow:'#2DD4BF', ripple:'#0F766E',
  particle:'#5EEAD4', sparkle:'#F0FDFA' });
sdk.editCustomPalette(saved.id, { glow:'#22D3EE' });
sdk.deleteCustomPalette(saved.id);
sdk.restorePalettes();                // restore original presets
sdk.setVolume(45);                    // 0..100, default 30
sdk.setTouchEnabled(false);           // Trail + Sound keep working
sdk.setMociEnabled(false);            // Magic keeps working without MOCI
sdk.moci.setEmotion('curious');       // 11 emotions
sdk.notifySuccess('Done!');
sdk.play('scan');                     // registered sound profile
sdk.burstAt(x, y);                    // programmatic Magic Touch
sdk.onNavigate('tools');              // SPA route change
sdk.destroy();                        // one call cleans everything
```

Magic-only hosts use `modules:{moci:false}`; MOCI-only hosts use
`modules:{touch:false, trail:false}` (MOCI chirps still play). The
standalone facades also work: `Magic.init(...)` from `magic/index.js`
(no character) and the v1.0.0 `Moci.init(...)` below (unchanged API,
now sharing the sound engine when given `magicSound`).

<details><summary>v1.0.0 Moci-only integration (still supported)</summary>

```js
import { Moci } from './sdk-web/moci.js';

const moci = await Moci.init({
  assetsBase: 'assets/',            // folder with the 5 moci_*.webp plates
  language: 'en',                    // 'en' | 'ms'
  size: 64,                          // docked size px (44 minimized, 248 welcome)
  accent: '#63efff',                 // host signature glow/particle colour
  context: { appName: 'My App', screen: 'home' },
  knowledge: [
    { id:'scan', title:{en:'Scanning', ms:'Imbasan'},
      keywords:['scan','camera'], screen:'home',
      answer:{en:'Open Smart Scan…', ms:'Buka Imbas Pintar…'} },
  ],
  faqs: [ { q:{en:'Is it free?'}, keywords:['free'], a:{en:'Yes.', ms:'Ya.'} } ],
  tutorials: { welcome: [
    { target:'#scanBtn', event:'scanned',
      title:{en:'Scan', ms:'Imbas'}, body:{en:'Tap Scan.', ms:'Tekan Imbas.'} },
  ]},
});

moci.setEmotion('curious');       // 11 emotions: neutral happy excited curious thinking
                                  // confused concerned sleepy proud surprised encouraging
moci.playAnimation('greeting');   // idle greeting attention touch thinking explaining
                                  // pointing success error sleep minimize expand
moci.notifySuccess('Done!');      // celebration + sparkles + sound
moci.notifyError("Let's fix this together.");
moci.guideEvent('scanned');       // advance tutorial when the host event happens
moci.setLanguage('ms');           // EN/BM at runtime
moci.setSound({ volume:.3, muted:false });
moci.minimize(); moci.expand(); moci.show(); moci.hide();
const r = await moci.ask('How do I scan?');   // offline brain
moci.destroy();                   // removes DOM, RAF, audio, listeners
```

</details>

Also: `setContext`, `registerKnowledge`, `registerFaq`, `registerTutorial`, `startTutorial(id)`, `say(text, emotion)`, `sleep()`, `wake()`, `setAccent(hex)`, `playIntro()`.

## Module map

| Folder | What |
|---|---|
| `assets/` | Approved character plates (head/body/arm/hand/hover, 224px WebP) |
| `character/pose.js` | Native pose table, 1:1 port of `MociMotion.kt` |
| `character/renderer.js` | Canvas renderer, 1:1 port of `MociCharacter.kt` drawing |
| `emotions/emotions.js` | 11 emotions + 12 animations state definitions |
| `audio/sound.js` | Shared sound adapter, default 30%, gesture-safe |
| `audio/magic/` | Original approved Android WAV cues, reused unchanged (v1.1.3) |
| `brain/brain.js` | Offline contextual brain (keyword scoring, EN/BM) |
| `guide/guide.js` | Spotlight tutorial (70% dim, pulsing outline, back/skip/replay) |
| `sdk-web/mosdk.js` | Unified MoSdk (MOCI + Magic, shared settings/sound) |
| `sdk-web/moci.js` | Web SDK (sites, web apps, PWA, Telegram Mini Apps) |
| `magic/` | Magic Touch + Trail + shared Sound + 16 Palettes + custom palette store + Settings |
| `standalone/` | Standalone mobile test playground source (Cloudflare Pages package) |
| `sdk-android/` | Android shared spec + adapter status (see SHARED-SPEC.md) |
| `ROOT_CAUSE_ANALYSIS.md` | Why the old mobile/sound bugs happened, and the fixes |
| `ROOT_CAUSE_ANALYSIS-INPUT.md` | v1.1.1: why the desktop trail needed a held button, and the fix |
| `PALETTES.md` | v1.1.2: all 16 presets, multicolour stops, theme contrast, custom API |
| `INTEGRATION-v1.1.2.md` | v1.1.2 integration + cache safety + rollback |
| `CLOUDFLARE_DEPLOY.md` | Manual Cloudflare Pages deploy for the standalone mobile playground |
| `TEST_REPORT-v1.1.2.md` | v1.1.2 test report and honest limits |
| `NATIVE_PORT_REPORT-v1.1.3.md` | v1.1.3 native Android inspection, reused assets, browser adaptations |
| `TEST_REPORT-v1.1.3.md` | v1.1.3 test report and honest limits |
| `MIGRATION.md` | v1.0.0 → v1.1.0 → v1.1.1 → v1.1.2 upgrade + cache safety + rollback |
| `playground/` | Development laboratory (uses the real SDK) |
| `examples/` | Copy-paste sample integration app |
| `tests/` | Node logic tests + headless screenshot script |

## Rules the engine enforces

- Full body always (minimized = compact head-forward launcher, like Android).
- Intro once only (revision flag), skippable, replayable. No autoplay sound before a gesture.
- Dimmed UI never blocks the tutorial prompt; Esc exits.
- Particles capped at 24. Rendering pauses when hidden. Reduced motion flattens amplitude.
- Colours: character plates are never recoloured. Host accent only tints glow/particles.
- Privacy: no network calls in the engine. Host sends only guidance context.

## Tests

```bash
node tests/test-all.mjs          # 336 logic checks (+ native WAV assets + saved-pref flag)
node tests/browser.mjs out/      # 35 headless-Edge checks: v1.1.1 hover/contact input
node tests/browser-v112.mjs out/ # 65 checks: 16 presets, multicolour canvas, custom creator,
                                 # live preview, persistence, standalone mobile page
node tests/browser-v113.mjs out/ # 48 checks: native touch trail, first-tap audio under the
                                 # ordinary policy, gesture cancel, MOCI panel fit, desktop regression
node tests/test-release.mjs      # release ZIP checks: both ZIPs, CRC, safety, contents
python tests/package_releases.py # rebuild both release ZIPs (after build-cloudflare.mjs)
```

## Release

- `releases/MOCI-Core-v1.1.3-Magic-SDK.zip` — versioned SDK release (assets + original WAV cues + sources + playground + standalone source + examples + tests + docs + evidence).
- `releases/moci-playground-v1.1.3-cloudflare.zip` — standalone mobile playground for manual Cloudflare Pages upload (see `CLOUDFLARE_DEPLOY.md`). No automatic deployment.
- Earlier releases (`v1.0.0`, `v1.1.0`, `v1.1.1`, `v1.1.2`) and rollback `checkpoints/v1.1.3-backup/` are preserved. Hosts must bundle a specific approved version locally; never load an unversioned remote script (see `MIGRATION.md` for service-worker cache rules).

Implemented & verified in browser (headless Edge): 12 animations, 11 emotions,
blinking, gaze follow, touch, particles, intro, spotlight, offline chat EN/BM,
mute/volume, light/dark, mobile viewport, cleanup — plus v1.1.0 Magic Touch
(first-tap fix), Magic Trail (desktop + emulated mobile), shared Magic Sound
(non-silent output measured), independent module toggles, per-app preference
namespaces, SPA navigation survival — v1.1.1 input split (mouse hover trail
with no button held, touch/pen trail only in active contact) — and v1.1.2:
16 approved palettes (12 triples + 4 smooth multicolour), legacy palette IDs,
theme contrast adaptation, custom palette creator with live preview/save/
edit/delete/restore/persistence, and the standalone mobile playground.
v1.1.3 adds the native Android mobile port: original approved WAV cues reused
unchanged, passive Touch Events that survive browser gesture cancellation,
first-tap audio activation with an HTMLAudio fallback, accurate pad tap
counter, saved-preference preservation, and a viewport-clamped MOCI panel.
Total automated checks: **565** (336 logic + 148 browser + 81 release ZIP
checks). Verdict: **PARTIAL PASS** (see `TEST_REPORT-v1.1.3.md`).
Honest limits: **emulated** mobile only (no physical-device test by the
agent); human listening test of sounds is still pending; no GIF (PNG frame
screenshots instead); native Android is a written spec plus WebView path, not
a shipped library (see `sdk-android/`). Cloud AI responder remains an
interface slot (`responder` in brain).
