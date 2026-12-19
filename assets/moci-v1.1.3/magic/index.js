// MO. MAGIC SDK — unified entrypoint. One package, every MO product.
// Usage:
//   import { Magic } from './magic/index.js';
//   const magic = Magic.init({ appId:'scanner-mini', palette:'royalGold', ... });
//   // modules work independently: disabling MOCI never disables Magic.
export { MagicEngine, MAGIC_CONTROLS, MAGIC_EXCLUSIONS } from './magic.js';
export { MagicSound, SOUND_PROFILES } from './sound.js';
export { PALETTES, APPROVED_PALETTES, DEFAULT_PALETTE, registerPalette, unregisterPalette, getPalette, hasPalette, paletteNames, paletteTriple, paletteColor, listPalettes, makeCustomPalette, validateCustomPalette, PaletteStore, paletteStorageKeyFor } from './palettes.js';
export { MagicSettings, MAGIC_DEFAULTS, storageKeyFor } from './settings.js';

import { MagicSettings } from './settings.js';
import { MagicEngine } from './magic.js';
import { getPalette, PaletteStore, makeCustomPalette } from './palettes.js';

export class Magic {
  /**
   * @param {object} opts
   * @param {string} opts.appId                 preference namespace (per product)
   * @param {string} [opts.palette]             host default signature palette
   * @param {function} [opts.isPaused]          host kill-switch
   * @param {string} [opts.excludeExtra]        extra exclusion selector(s)
   * @param {function} [opts.excludeZones]      () => elements to keep effect-free
   * @param {object} [opts.storage]             localStorage-like store
   * @param {function} [opts.onPrefs]           called with a settings copy on change
   */
  static init(opts = {}) {
    // Load saved custom palettes BEFORE settings so a saved custom palette id
    // passes validation on reload.
    const palettes = new PaletteStore({ appId: opts.appId || 'app', storage: opts.storage });
    const settings = new MagicSettings({
      appId: opts.appId || 'app',
      palette: opts.palette || null,
      storage: opts.storage,
      onChange: opts.onPrefs || null,
    });
    const engine = new MagicEngine({
      settings,
      isPaused: opts.isPaused,
      excludeExtra: opts.excludeExtra,
      excludeZones: opts.excludeZones,
      controlsSelector: opts.controlsSelector,
      theme: opts.theme,
    });
    return new Magic(settings, engine, palettes);
  }
  constructor(settings, engine, palettes = null) {
    this.settings = settings;
    this.engine = engine;
    this.sound = engine.sound;
    this.palettes = palettes || new PaletteStore({ appId: settings.appId, storage: settings._storage });
  }
  // ----- module control (each module independent) -----
  setMociEnabled(on) { return this.settings.set({ moci: !!on }); }
  setTouchEnabled(on) { return this.settings.set({ touch: !!on }); }
  setTrailEnabled(on) { return this.settings.set({ trail: !!on }); }
  setSoundEnabled(on) { return this.settings.set({ sound: !!on }); }
  setVolume(percent) { return this.settings.set({ volume: percent }); }       // 0..100
  setIntensity(v) { return this.settings.set({ intensity: v }); }              // 0.4..1.8
  setPalette(name) {
    if (!getPalette(name)) return false;
    this.settings.set({ palette: name });
    return true;
  }
  // ----- custom palette library (persisted per appId) -----
  listPalettes() { return this.palettes.list(); }
  saveCustomPalette(input, opts) {
    const r = this.palettes.save(input, opts);
    if (r.ok) this.settings.set({ palette: r.id });
    return r;
  }
  deleteCustomPalette(id) {
    const ok = this.palettes.remove(id);
    if (ok && this.settings.get('palette') === id) this.settings.set({ palette: this.settings.hostPalette });
    return ok;
  }
  restorePalettes() {
    const ok = this.palettes.restore();
    if (!getPalette(this.settings.get('palette'))) this.settings.set({ palette: this.settings.hostPalette });
    return ok;
  }
  previewPalette(paletteOrName, x, y, opts) { return this.engine.previewPalette(paletteOrName, x, y, opts); }
  buildCustomPalette(colors, meta) { return makeCustomPalette(colors, meta); }
  setTheme(mode) { return this.settings.set({ theme: ['system', 'light', 'dark'].includes(mode) ? mode : 'system' }); }
  setLanguage(lang) { return this.settings.set({ language: lang === 'ms' ? 'ms' : 'en' }); }
  restoreDefaults() { return this.settings.restore(); }
  // ----- actions -----
  burstAt(x, y) { return this.engine.burstAt(x, y); }
  previewAt(elOrX, y, opts) {
    if (typeof elOrX === 'number') return this.engine.preview(elOrX, y, opts);
    const r = elOrX.getBoundingClientRect();
    return this.engine.preview(r.left + r.width / 2, r.top + r.height / 2, opts);
  }
  play(name, opts) { return this.engine.playSound(name, opts); }
  registerSound(name, tones) { return this.sound.registerProfile(name, tones); }
  onNavigate() { this.engine.onNavigate(); }
  diagnostics() { return this.engine.diagnostics; }
  destroy() { this.engine.destroy(); }
}

export default Magic;
