// MO. MAGIC SETTINGS — one shared preference store per host application.
// Defaults (new users, mission §10): MOCI on, Magic Touch on, Magic Trail on,
// Magic Sound on, volume 30%, palette = host default, intensity 1, theme follow.
// The storage key is namespaced by appId so one product's choices never leak
// into another product installed on the same origin/profile.

import { DEFAULT_PALETTE, hasPalette } from './palettes.js';

export const MAGIC_DEFAULTS = Object.freeze({
  moci: true,
  touch: true,
  trail: true,
  sound: true,
  volume: 30,            // percent 0..100
  intensity: 1,          // effect intensity multiplier 0.4..1.8
  palette: DEFAULT_PALETTE,
  trailTone: 'signature', // 'signature' | 'deep' | 'core' (MINI02.2 compatibility)
  language: 'en',
  theme: 'system',        // 'system' | 'light' | 'dark'
});

const BOOL_KEYS = ['moci', 'touch', 'trail', 'sound'];

export function storageKeyFor(appId) {
  const safe = String(appId || 'app').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
  return `mo-magic-${safe}-v1`;
}

function sanitize(raw, hostPalette) {
  const out = { ...MAGIC_DEFAULTS, palette: hostPalette || DEFAULT_PALETTE };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of BOOL_KEYS) if (typeof raw[k] === 'boolean') out[k] = raw[k];
  if (Number.isFinite(raw.volume)) out.volume = Math.max(0, Math.min(100, Math.round(raw.volume)));
  if (Number.isFinite(raw.intensity)) out.intensity = Math.max(0.4, Math.min(1.8, raw.intensity));
  if (['signature', 'deep', 'core', 'champagne'].includes(raw.trailTone))
    out.trailTone = raw.trailTone === 'champagne' ? 'core' : raw.trailTone;
  if (raw.language === 'ms' || raw.language === 'en') out.language = raw.language;
  if (['system', 'light', 'dark'].includes(raw.theme)) out.theme = raw.theme;
  if (typeof raw.palette === 'string' && hasPalette(raw.palette)) out.palette = raw.palette;
  return out;
}

export class MagicSettings {
  /**
   * @param {object} opts
   * @param {string} opts.appId        preference namespace
   * @param {string} [opts.palette]    host default palette name
   * @param {object} [opts.storage]    localStorage-like {getItem,setItem}; null = in-memory only
   * @param {function} [opts.onChange] called with a copy on every change
   */
  constructor({ appId = 'app', palette = null, storage, onChange = null } = {}) {
    this.appId = appId;
    this.storageKey = storageKeyFor(appId);
    this.hostPalette = palette && hasPalette(palette) ? palette : DEFAULT_PALETTE;
    this._storage = storage === undefined
      ? (() => { try { return globalThis.localStorage; } catch { return null; } })()
      : storage;
    this.onChange = onChange;
    this.values = this._load();
    // v1.1.3: hosts must not overwrite saved user choices on reload.
    this.loadedFromStorage = !!this._hadStored;
  }
  _load() {
    let raw = null; let parsed = null;
    try { raw = this._storage?.getItem(this.storageKey); } catch {}
    this._hadStored = false;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
        this._hadStored = !!parsed && typeof parsed === 'object' && !Array.isArray(parsed);
      } catch { parsed = null; }
    }
    try { return sanitize(parsed, this.hostPalette); }
    catch { return sanitize(null, this.hostPalette); }
  }
  get(key) { return this.values[key]; }
  all() { return { ...this.values }; }
  set(patch = {}) {
    const merged = sanitize({ ...this.values, ...patch }, this.hostPalette);
    this.values = merged;
    try { this._storage?.setItem(this.storageKey, JSON.stringify(merged)); } catch {}
    this.onChange?.(this.all());
    return this.all();
  }
  update(key, value) { return this.set({ [key]: value }); }
  restore() {
    this.values = sanitize(null, this.hostPalette);
    try { this._storage?.setItem(this.storageKey, JSON.stringify(this.values)); } catch {}
    this.onChange?.(this.all());
    return this.all();
  }
}

export { sanitize as _sanitizeMagicSettings };
export default MagicSettings;
