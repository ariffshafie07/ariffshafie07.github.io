// MO. MAGIC PALETTE SYSTEM — colours are data, separate from the renderer.
// v1.1.2: 16 approved presets (12 single-colour triples + 4 multicolour
// palettes), two legacy IDs kept for backward compatibility, and a local
// custom-palette store with validation and persistence.
//
// A single-colour palette is a [deep, bright, core] triple (the approved
// MINI02.2 shape). A multicolour palette adds `stops`: a cyclic list of
// colours that the renderer samples smoothly along the trail / around a
// burst, so colours blend instead of appearing as separate scratches.
//
// Each palette may also define named slots: ripple, particle, sparkle and
// glow. Palettes colour EFFECTS and MOCI glow/particle accents only — the
// approved MOCI character plates are never recoloured.

// ---------- colour helpers ----------
const HEX6 = /^#?([0-9a-f]{6})$/i;
const HEX3 = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i;

export function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  let m = HEX6.exec(s);
  if (m) return '#' + m[1].toUpperCase();
  m = HEX3.exec(s);
  if (m) return ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
  return null;
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex) || '#000000';
  return {
    r: parseInt(h.slice(1, 3), 16),
    g: parseInt(h.slice(3, 5), 16),
    b: parseInt(h.slice(5, 7), 16),
  };
}

const clamp255 = (n) => Math.max(0, Math.min(255, Math.round(n)));
export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => clamp255(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function mixHex(a, b, t) {
  const x = hexToRgb(a), y = hexToRgb(b);
  const k = Math.max(0, Math.min(1, Number(t) || 0));
  return rgbToHex(x.r + (y.r - x.r) * k, x.g + (y.g - x.g) * k, x.b + (y.b - x.b) * k);
}
export function lighten(hex, amount) { return mixHex(hex, '#FFFFFF', amount); }
export function darken(hex, amount) { return mixHex(hex, '#000000', amount); }

/** Simple perceived brightness 0..1 (used only for contrast adaptation). */
export function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Keep a colour visible on light or dark surfaces. */
export function adaptToTheme(hex, dark) {
  const h = normalizeHex(hex) || '#000000';
  const l = luminance(h);
  if (dark) return l < 0.26 ? lighten(h, 0.28) : h;
  return l > 0.78 ? mixHex(h, '#1E293B', 0.42) : h;
}

// ---------- palette definition ----------
const P = (deep, bright, core, extra = {}) => {
  const d = normalizeHex(deep) || '#B8860B';
  const b = normalizeHex(bright) || '#FFD700';
  const c = normalizeHex(core) || '#FFF1BC';
  const stopsRaw = Array.isArray(extra.stops) ? extra.stops.map(normalizeHex).filter(Boolean) : null;
  const stops = stopsRaw && stopsRaw.length > 1 ? Object.freeze(stopsRaw) : null;
  const bLum = luminance(b);
  const lightBright = extra.lightBright ? normalizeHex(extra.lightBright)
    : (bLum > 0.72 ? mixHex(b, d, 0.45) : b);
  const darkBright = extra.darkBright ? normalizeHex(extra.darkBright)
    : (bLum < 0.34 ? lighten(b, 0.22) : b);
  return Object.freeze({
    id: extra.id || null,
    label: extra.label || null,
    legacy: !!extra.legacy,
    custom: !!extra.custom,
    deep: d,
    bright: b,
    core: c,
    // null = use the theme-derived legacy behaviour for that slot
    ripple: extra.ripple ? normalizeHex(extra.ripple) : null,
    particle: extra.particle ? normalizeHex(extra.particle) : null,
    sparkle: extra.sparkle ? normalizeHex(extra.sparkle) : null,
    glow: extra.glow ? normalizeHex(extra.glow) : b,
    lightDeep: extra.lightDeep ? normalizeHex(extra.lightDeep) : d,
    lightBright,
    darkDeep: extra.darkDeep ? normalizeHex(extra.darkDeep) : d,
    darkBright,
    stops,
    multi: !!stops,
  });
};

// The 16 approved presets (mission MOCI02.2 §2) in display order.
const APPROVED_DEFS = [
  ['royalGold', 'Royal Gold', '#B8860B', '#FFD700', '#FFF1BC', { lightDeep: '#B8860B', lightBright: '#FFD700', darkBright: '#FFD700' }],
  ['sapphireIce', 'Sapphire Ice', '#1D4ED8', '#38BDF8', '#E0F7FF', { darkBright: '#67E8F9' }],
  ['rubyFlame', 'Ruby Flame', '#9F1239', '#FB4567', '#FFD1DC', {}],
  ['emeraldAurora', 'Emerald Aurora', '#047857', '#10B981', '#B5FFE6', { darkBright: '#34D399' }],
  ['cosmicViolet', 'Cosmic Violet', '#6D28D9', '#C084FC', '#F3D9FF', {}],
  ['roseGold', 'Rose Gold', '#B76E79', '#E8AD93', '#FFE7D6', { lightBright: '#D68F7B' }],
  ['electricTeal', 'Electric Teal', '#0F766E', '#2DD4BF', '#CCFBF1', {}],
  ['solarOrange', 'Solar Orange', '#EA580C', '#FFAA33', '#FFF3C4', {}],
  ['diamondSilver', 'Diamond Silver', '#94A3B8', '#E2E8F0', '#FFFFFF', { lightDeep: '#64748B', lightBright: '#7C8DA6', darkBright: '#F1F5F9' }],
  ['neonPink', 'Neon Pink', '#BE185D', '#FF42B3', '#FFD6F1', {}],
  ['arcticBlue', 'Arctic Blue', '#0284C7', '#67E8F9', '#F0FFFF', { lightBright: '#0EA5E9', darkBright: '#A5F3FC' }],
  ['phantomPurple', 'Phantom Purple', '#581C87', '#A855F7', '#E0AAFF', {}],
  // Multicolour palettes: smooth cyclic stops, never disconnected scratches.
  ['rainbowPrism', 'Rainbow Prism', '#7C3AED', '#FF9500', '#FFFFFF', {
    stops: ['#FF3B30', '#FF9500', '#FFD60A', '#34C759', '#00C7FF', '#3A7BFF', '#8E5CFF', '#FF3B8D'],
    darkBright: '#FFB340', lightBright: '#F97316',
  }],
  ['galacticNebula', 'Galactic Nebula', '#1E3A8A', '#A855F7', '#F0F9FF', {
    stops: ['#1D4ED8', '#6D28D9', '#C026D3', '#FB4FA3', '#22D3EE'],
    darkBright: '#C084FC', lightBright: '#7C3AED',
  }],
  ['auroraBorealis', 'Aurora Borealis', '#047857', '#34D399', '#E6FFFA', {
    stops: ['#047857', '#10B981', '#6EE7B7', '#22D3EE', '#8B5CF6'],
    darkBright: '#5EEAD4', lightBright: '#059669',
  }],
  ['fireAndIce', 'Fire & Ice', '#EA580C', '#FFAA33', '#FFFFFF', {
    stops: ['#EA580C', '#FB923C', '#FFD700', '#FFFFFF', '#A5F3FC', '#38BDF8'],
    darkBright: '#FDBA74', lightBright: '#F97316',
  }],
];

// Backward-compatible IDs from v1.1.0/v1.1.1 (kept so saved preferences work).
const LEGACY_DEFS = [
  ['cosmicPurple', 'Cosmic Purple & Cyan (legacy)', '#9333EA', '#22D3EE', '#E9D5FF', { legacy: true, ripple: '#22D3EE' }],
  ['emeraldMagic', 'Emerald Magic (legacy)', '#047857', '#34D399', '#D1FAE5', { legacy: true }],
];

const builtins = {};
for (const [id, label, deep, bright, core, extra] of [...APPROVED_DEFS, ...LEGACY_DEFS]) {
  builtins[id] = P(deep, bright, core, { ...extra, id, label });
}

export const APPROVED_PALETTES = Object.freeze(APPROVED_DEFS.map(d => d[0]));
export const LEGACY_PALETTES = Object.freeze(LEGACY_DEFS.map(d => d[0]));
export const PALETTES = Object.freeze(builtins);
export const DEFAULT_PALETTE = 'royalGold';

const custom = new Map();

// ---------- sampling / theme colours ----------
function sampleStops(stops, t) {
  const n = stops.length;
  let u = (((Number(t) || 0) % 1) + 1) % 1 * n;
  const i = Math.floor(u), f = u - i;
  return mixHex(stops[i % n], stops[(i + 1) % n], f);
}

/**
 * Colour for an effect layer.
 * @param {object} pal palette object
 * @param {number} t   0..1 position (used by multicolour palettes; smooth/cyclic)
 * @param {'outer'|'bright'|'core'|'ripple'|'particle'|'sparkle'} layer
 * @param {boolean} dark true on dark surfaces
 */
export function paletteColor(pal, t = 0, layer = 'bright', dark = false) {
  if (!pal) pal = builtins[DEFAULT_PALETTE];
  if (pal.multi) {
    const s = sampleStops(pal.stops, t);
    switch (layer) {
      case 'outer': return dark ? adaptToTheme(s, true) : darken(s, 0.30);
      case 'core': return mixHex(s, '#FFFFFF', 0.62);
      case 'sparkle': return mixHex(s, '#FFFFFF', 0.35);
      case 'ripple': case 'particle': return adaptToTheme(s, dark);
      default: return adaptToTheme(s, dark);
    }
  }
  switch (layer) {
    case 'outer': return dark ? pal.darkBright : pal.lightDeep;
    case 'bright': return dark ? pal.darkBright : pal.lightBright;
    case 'core': return pal.core;
    case 'ripple': return pal.ripple ? adaptToTheme(pal.ripple, dark) : (dark ? pal.darkBright : pal.lightDeep);
    case 'particle': return pal.particle ? adaptToTheme(pal.particle, dark) : (dark ? pal.darkBright : pal.deep);
    case 'sparkle': return pal.sparkle ? adaptToTheme(pal.sparkle, dark) : pal.core;
    default: return dark ? pal.darkBright : pal.lightBright;
  }
}

// ---------- registry ----------
export function registerPalette(name, def) {
  if (!name || !def || !normalizeHex(def.deep) || !normalizeHex(def.bright) || !normalizeHex(def.core)) return false;
  const id = String(name);
  custom.set(id, P(def.deep, def.bright, def.core, { ...def, id, custom: true }));
  return true;
}

export function unregisterPalette(name) { return custom.delete(String(name)); }

export function getPalette(name) {
  return custom.get(name) || PALETTES[name] || PALETTES[DEFAULT_PALETTE];
}

export function hasPalette(name) { return custom.has(name) || !!PALETTES[name]; }

export function isCustomPalette(name) { return custom.has(String(name)); }

export function paletteNames() { return [...Object.keys(PALETTES), ...custom.keys()]; }

/** Ordered metadata for UI: 16 approved, 2 legacy, then saved customs. */
export function listPalettes() {
  return paletteNames().map((id) => {
    const p = getPalette(id);
    return {
      id,
      label: p.label || id,
      deep: p.deep,
      bright: p.bright,
      core: p.core,
      ripple: p.ripple || p.rippleFromStops || p.bright,
      particle: p.particle || p.bright,
      sparkle: p.sparkle || p.core,
      glow: p.glow,
      stops: p.stops ? [...p.stops] : null,
      multi: !!p.multi,
      legacy: !!p.legacy,
      custom: !!p.custom,
      approved: APPROVED_PALETTES.includes(id),
    };
  });
}

/** Legacy [deep, bright, core] triple for older callers. */
export function paletteTriple(name) {
  const p = getPalette(name);
  return [p.deep, p.bright, p.core];
}

// ---------- custom palette validation + store ----------
const SLOT_KEYS = ['core', 'glow', 'ripple', 'particle', 'sparkle'];

/** Build a palette object from creator colours (does not register it). */
export function makeCustomPalette(colors, meta = {}) {
  const glow = normalizeHex(colors?.glow) || '#FFD700';
  const core = normalizeHex(colors?.core) || '#FFF1BC';
  const deep = darken(glow, 0.42);
  return P(deep, glow, core, {
    ripple: normalizeHex(colors?.ripple) || glow,
    particle: normalizeHex(colors?.particle) || glow,
    sparkle: normalizeHex(colors?.sparkle) || core,
    glow,
    label: meta.name || 'Custom',
    id: meta.id || null,
    custom: true,
  });
}

/**
 * Validate a custom palette input.
 * Accepts flat {name, core, glow, ripple, particle, sparkle} or nested
 * {name, colors:{...}}.
 */
export function validateCustomPalette(input, { existing = [], editingId = null } = {}) {
  const errors = [];
  const src = input && typeof input === 'object' ? input : {};
  const colorsSrc = src.colors && typeof src.colors === 'object' ? src.colors : src;
  const name = String(src.name ?? '').trim();
  if (!name) errors.push('Name is required');
  else if (name.length > 32) errors.push('Name must be 32 characters or fewer');
  const lower = name.toLowerCase();
  if (name) {
    for (const id of Object.keys(PALETTES)) {
      const p = PALETTES[id];
      if (lower === id.toLowerCase() || lower === String(p.label || '').toLowerCase()) {
        errors.push('This name belongs to an original preset');
        break;
      }
    }
    for (const item of existing) {
      if (item && item.id !== editingId && String(item.name || '').trim().toLowerCase() === lower) {
        errors.push('A custom palette with this name already exists');
        break;
      }
    }
  }
  const colors = {};
  for (const key of SLOT_KEYS) {
    const hex = normalizeHex(colorsSrc[key]);
    if (!hex) errors.push(`${key} must be a HEX colour like #FFD700`);
    else colors[key] = hex;
  }
  return { ok: errors.length === 0, errors, name, colors };
}

export function paletteStorageKeyFor(appId) {
  const safe = String(appId || 'app').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
  return `mo-magic-${safe}-palettes-v1`;
}

function slugify(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'palette';
}

/**
 * Local custom-palette store. Persists under `mo-magic-<appId>-palettes-v1`
 * and registers saved presets in the shared palette registry.
 */
export class PaletteStore {
  constructor({ appId = 'app', storage } = {}) {
    this.appId = appId;
    this.storageKey = paletteStorageKeyFor(appId);
    this._storage = storage === undefined
      ? (() => { try { return globalThis.localStorage; } catch { return null; } })()
      : storage;
    this._ids = new Set();
    this._items = this._load();
    this._sync();
  }
  _load() {
    let raw = null;
    try { raw = this._storage?.getItem(this.storageKey); } catch {}
    let arr = [];
    try { arr = raw ? JSON.parse(raw) : []; } catch { arr = []; }
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const entry of arr) {
      if (!entry || typeof entry !== 'object') continue;
      const id = String(entry.id || '');
      if (!id.startsWith('custom-')) continue;
      const v = validateCustomPalette({ name: entry.name, colors: entry.colors });
      // Stored entries already passed validation; re-check colours only.
      const colors = {};
      let ok = true;
      for (const key of SLOT_KEYS) {
        const hex = normalizeHex(entry.colors?.[key]);
        if (!hex) { ok = false; break; }
        colors[key] = hex;
      }
      if (!ok) continue;
      out.push({ id, name: String(entry.name || v.name || 'Custom').trim().slice(0, 32), colors, updatedAt: Number(entry.updatedAt) || 0 });
    }
    return out;
  }
  _sync() {
    for (const item of this._items) {
      const palette = makeCustomPalette(item.colors, { name: item.name, id: item.id });
      custom.set(item.id, palette);
      this._ids.add(item.id);
    }
  }
  _persist() {
    try { this._storage?.setItem(this.storageKey, JSON.stringify(this._items)); } catch {}
  }
  list() { return this._items.map(i => ({ ...i, colors: { ...i.colors } })); }
  get(id) { const i = this._items.find(x => x.id === id); return i ? { ...i, colors: { ...i.colors } } : null; }
  save(input, { id = null } = {}) {
    const editingId = id || input?.id || null;
    const result = validateCustomPalette(input, { existing: this._items, editingId });
    if (!result.ok) return { ok: false, errors: result.errors };
    let itemId = editingId;
    if (itemId) {
      if (!this._items.some(i => i.id === itemId)) return { ok: false, errors: ['Custom palette not found'] };
    } else {
      const base = 'custom-' + slugify(result.name);
      itemId = base;
      let n = 2;
      while (this._items.some(i => i.id === itemId) || PALETTES[itemId]) itemId = `${base}-${n++}`;
    }
    const item = { id: itemId, name: result.name, colors: result.colors, updatedAt: Date.now() };
    const idx = this._items.findIndex(i => i.id === itemId);
    if (idx >= 0) this._items[idx] = item; else this._items.push(item);
    const palette = makeCustomPalette(item.colors, { name: item.name, id: item.id });
    custom.set(item.id, palette);
    this._ids.add(item.id);
    this._persist();
    return { ok: true, id: item.id, item: { ...item, colors: { ...item.colors } }, palette };
  }
  remove(id) {
    const idx = this._items.findIndex(i => i.id === id);
    if (idx < 0) return false;
    this._items.splice(idx, 1);
    custom.delete(id);
    this._ids.delete(id);
    this._persist();
    return true;
  }
  /** Remove all custom palettes saved for this app; original presets remain. */
  restore() {
    for (const id of this._ids) custom.delete(id);
    this._ids.clear();
    this._items = [];
    this._persist();
    return true;
  }
}

export default {
  PALETTES, APPROVED_PALETTES, LEGACY_PALETTES, DEFAULT_PALETTE,
  registerPalette, getPalette, hasPalette, paletteNames, paletteTriple,
  paletteColor, makeCustomPalette, validateCustomPalette, listPalettes,
  PaletteStore, normalizeHex, mixHex, luminance,
};
