// MO. UNIVERSAL SDK v1.1.3 — ONE PACKAGE. EVERY MO PRODUCT.
// One init wires MOCI + MAGIC TOUCH + MAGIC TRAIL + MAGIC SOUND + PALETTES +
// SETTINGS together, with independent module toggles:
//
//   import { MoSdk } from './sdk-web/mosdk.js';
//   const sdk = await MoSdk.init({
//     appId:'scanner-mini', appName:'MO. Scanner Mini',
//     assetsBase:'./assets/', language:'en', palette:'royalGold',
//     modules:{ moci:true, touch:true, trail:true, sound:true },   // any subset
//     context:{ screen:'home' }, knowledge:[...], faqs:[...], tutorials:{...},
//     excludeExtra:'[data-ad]', customSounds:{ shutter:[...] },
//   });
//   // Any module may be disabled without affecting the others:
//   sdk.setMociEnabled(false);   // Magic Touch/Trail/Sound keep working
//   sdk.setTrailEnabled(false);  // Touch + Sound keep working
//   sdk.setPalette('sapphireIce'); sdk.setVolume(45);
//   sdk.moci?.setEmotion('curious'); sdk.notifySuccess(); sdk.destroy();
//
// MOCI-only hosts: modules:{touch:false, trail:false, sound:false} and
// Magic-only hosts: modules:{moci:false}. Audio is ONE shared engine:
// MOCI chirps and Magic sounds never create competing AudioContexts.
// Hosts that own their own settings UI call sdk.settings.set({...}) —
// the engine and MOCI both read the same store.

import { Moci } from './moci.js';
import { MagicSettings } from '../magic/settings.js';
import { MagicEngine } from '../magic/magic.js?v=web04.7';
import { getPalette, hasPalette, PaletteStore, makeCustomPalette } from '../magic/palettes.js';

export class MoSdk {
  static async init(opts = {}) {
    const sdk = new MoSdk();
    const o = sdk.opts = {
      appId:'app', appName:'MOCI', assetsBase:'assets/', language:'en',
      palette:'royalGold', modules:{ moci:true, touch:true, trail:true, sound:true },
      context:{ screen:'home' }, knowledge:[], faqs:[], tutorials:{}, intro:true,
      ...opts,
    };
    const mods = { ...o.modules, ...(opts.modules || {}) };
    // Load saved custom palettes BEFORE settings so saved custom palette ids validate.
    sdk.palettes = new PaletteStore({ appId:o.appId, storage: opts.storage || undefined });
    // shared settings store (per-app namespace)
    sdk.settings = new MagicSettings({
      appId:o.appId, palette:o.palette, storage:opts.storage || undefined,
      onChange:(prefs)=>opts.onPrefs?.(prefs),
    });
    if (opts.initialPrefs) sdk.settings.set(opts.initialPrefs);
    // Apply host module defaults only on first run. Saved user choices win.
    if (opts.modules && !sdk.settings.loadedFromStorage) sdk.settings.set({
      moci: mods.moci !== false, touch: mods.touch !== false,
      trail: mods.trail !== false, sound: mods.sound !== false,
    });
    // shared sound engine (one AudioContext for MOCI + Magic)
    const { MagicSound } = await import('../magic/sound.js');
    sdk.sound = new MagicSound({
      getPrefs:()=>sdk.settings.all(),
      profiles:opts.customSounds || null,
    });
    // Magic engine (touch/trail/sound) — independent of MOCI visibility
    sdk.magic = new MagicEngine({
      settings:sdk.settings, sound:sdk.sound,
      isPaused:opts.isPaused, excludeExtra:opts.excludeExtra,
      excludeZones:opts.excludeZones, controlsSelector:opts.controlsSelector,
      theme:opts.theme,
    });
    // MOCI character — independent of Magic toggles
    sdk.moci = null;
    if (mods.moci !== false && sdk.settings.get('moci')) {
      const pal = getPalette(sdk.settings.get('palette'));
      sdk.moci = await Moci.init({
        assetsBase:o.assetsBase, language:sdk.settings.get('language') || o.language,
        accent:opts.accent || pal.bright, size:opts.size || 64,
        context:{ appName:o.appName, ...o.context },
        knowledge:o.knowledge, faqs:o.faqs, tutorials:o.tutorials, intro:o.intro,
        storageKey:`mo-magic-${o.appId}-core`,
        guideHost:opts.guideHost, guideSize:opts.guideSize,
        parent:opts.parent || document.body,
        magicSound:sdk.sound,
        getMagicPrefs:()=>sdk.settings.all(),
        sound:{ volume:(sdk.settings.get('volume') ?? 30) / 100, muted:sdk.settings.get('sound') === false },
      });
      sdk.mociAccent = pal;
    }
    sdk._applyVisibility();
    return sdk;
  }

  _applyVisibility() {
    if (!this.moci) return;
    const on = this.settings.get('moci');
    if (on) this.moci.show(); else this.moci.hide();
  }

  // ----- module toggles (independence guaranteed) -----
  setMociEnabled(on) { this.settings.set({ moci: !!on }); this._applyVisibility(); return this.settings.get('moci'); }
  setTouchEnabled(on) { return this.settings.set({ touch: !!on }).touch; }
  setTrailEnabled(on) { return this.settings.set({ trail: !!on }).trail; }
  setSoundEnabled(on) { return this.settings.set({ sound: !!on }).sound; }
  setVolume(percent) { return this.settings.set({ volume: percent }).volume; }   // 0..100
  setIntensity(v) { return this.settings.set({ intensity: v }).intensity; }       // 0.4..1.8
  setPalette(name) {
    if (!hasPalette(name)) return false;
    const pal = getPalette(name);
    if (!pal) return false;
    this.settings.set({ palette: name });
    if (this.moci?.setPaletteAccent) this.moci.setPaletteAccent(pal.bright); // accent only
    return true;
  }
  // ----- custom palette library (persisted per appId) -----
  /** Save/update a custom preset {name, core, glow, ripple, particle, sparkle}. */
  saveCustomPalette(input, opts) {
    const r = this.palettes.save(input, opts);
    if (r.ok) this.setPalette(r.id);
    return r;
  }
  /** Update an existing custom preset: full or partial colours + name. */
  editCustomPalette(id, patch = {}) {
    const cur = this.palettes.get(id);
    if (!cur) return { ok: false, errors: ['Custom palette not found'] };
    const merged = { name: patch.name ?? cur.name, colors: { ...cur.colors, ...(patch.colors || {}) } };
    for (const k of ['core','glow','ripple','particle','sparkle']) if (patch[k] !== undefined) merged.colors[k] = patch[k];
    const r = this.palettes.save(merged, { id });
    if (r.ok) this.setPalette(id);
    return r;
  }
  deleteCustomPalette(id) {
    const ok = this.palettes.remove(id);
    if (ok && this.settings.get('palette') === id) this.setPalette(this.settings.hostPalette);
    return ok;
  }
  restorePalettes() {
    const ok = this.palettes.restore();
    this.setPalette(this.settings.hostPalette);
    return ok;
  }
  listCustomPalettes() { return this.palettes.list(); }
  buildCustomPalette(colors, meta) { return makeCustomPalette(colors, meta); }
  /** Reusable SDK palette registration (legacy triple shape, runtime). */
  registerPalette(name, def) {
    const pal = this.palettes.save({
      name: String(name), core: def?.core, glow: def?.bright || def?.glow,
      ripple: def?.ripple || def?.bright || def?.glow, particle: def?.particle || def?.bright || def?.glow,
      sparkle: def?.sparkle || def?.core,
    });
    return pal.ok ? pal.id : false;
  }
  previewPalette(paletteOrName, x, y, opts) { return this.magic.previewPalette(paletteOrName, x, y, opts); }
  setTheme(mode) { return this.settings.set({ theme: ['system','light','dark'].includes(mode) ? mode : 'system' }).theme; }
  setLanguage(lang) {
    const l = lang === 'ms' ? 'ms' : 'en';
    this.settings.set({ language: l });
    this.moci?.setLanguage(l);
    return l;
  }
  restoreDefaults() { const p = this.settings.restore(); this._applyVisibility(); return p; }
  updateConfig(patch = {}) {
    if (patch.modules) this.settings.set({
      moci: patch.modules.moci, touch: patch.modules.touch,
      trail: patch.modules.trail, sound: patch.modules.sound,
    });
    const rest = { ...patch }; delete rest.modules;
    if (Object.keys(rest).length) this.settings.set(rest);
    this._applyVisibility();
    return this.settings.all();
  }

  // ----- actions -----
  burstAt(x, y) { return this.magic.burstAt(x, y); }
  previewAt(elOrX, y, opts) {
    if (typeof elOrX === 'number') return this.magic.preview(elOrX, y, opts);
    const r = elOrX.getBoundingClientRect();
    return this.magic.preview(r.left + r.width / 2, r.top + r.height / 2, opts);
  }
  play(name, opts) { return this.magic.playSound(name, opts); }
  registerSound(name, tones) { return this.sound.registerProfile(name, tones); }
  setEmotion(e) { return this.moci?.setEmotion(e); }
  playAnimation(name) { return this.moci?.playAnimation(name); }
  notifySuccess(msg) { return this.moci?.notifySuccess(msg); }
  notifyError(msg) { return this.moci?.notifyError(msg); }
  startTutorial(id) { return this.moci?.startTutorial(id); }
  guideEvent(name) { this.moci?.guideEvent(name); }
  onNavigate(screen) {
    this.magic.onNavigate();
    if (screen) this.moci?.setContext({ screen });
  }
  diagnostics() {
    return { magic: this.magic.diagnostics, sound: this.sound.state(),
      soundDetail: this.sound.describe?.() || null,
      prefs: this.settings.all(), moci: !!this.moci };
  }
  async destroy() {
    try { this.moci?.destroy(); } catch {}
    try { this.magic.destroy(); } catch {} // shared sound destroyed once below
    try { this.sound.destroy(); } catch {}
  }
}

export default MoSdk;
