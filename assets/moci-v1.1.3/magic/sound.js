// MO. MAGIC SOUND ENGINE v1.1.3 — ONE shared engine for Magic + MOCI.
//
// Proven native reference: MO-Scanner Android `experience/ExperienceSound.kt`
// and `res/raw/mo_sound_*.wav` (SoundPool, maxStreams=1, gain = volume * 0.88,
// 110ms throttle for taps, 170ms for navigation).
//
// v1.1.3 ports that working implementation to the web:
//  - The original approved 22.05 kHz mono WAV assets are bundled locally in
//    `audio/magic/` and played unchanged (same file, same audio data).
//  - AudioContext activation happens on every trusted gesture (touchstart,
//    touchend, pointerdown, pointerup, click, keydown). A suspended context
//    is resumed in the gesture; a pending sound is queued and played once
//    running, so the FIRST tap is never dropped.
//  - A bundled HTMLAudioElement fallback plays synchronously inside the same
//    gesture if the Web Audio context or decoded buffer is not ready yet.
//  - Non-native cues keep the existing proven synth profiles and gain chain.
//  - Volume 0..100 default 30%. Mute blocks new sounds; visuals keep working.

export const SOUND_PROFILES = Object.freeze({
  tap:        [[960, 0, .055, 'sine', .85], [1490, .012, .037, 'sine', .30]],
  button:     [[784, 0, .06, 'sine', .8], [1175, .014, .05, 'sine', .45]],
  navigation: [[420, 0, .095, 'sine', .9], [610, .022, .085, 'sine', .55]],
  selection:  [[700, 0, .05, 'sine', .7], [1046, .012, .06, 'sine', .4]],
  toggleOn:   [[467, 0, .075, 'sine', .9], [700, .047, .09, 'sine', .8]],
  toggleOff:  [[604, 0, .075, 'sine', .8], [403, .047, .09, 'sine', .7]],
  dialogOpen: [[523, 0, .08, 'sine', .7], [784, .04, .10, 'sine', .6]],
  dialogClose:[[784, 0, .07, 'sine', .6], [523, .04, .10, 'sine', .6, 392]],
  greeting:   [[660, 0, .12, 'sine', .85], [880, .09, .12, 'sine', .8], [1175, .18, .22, 'sine', .85]],
  moci:       [[660, 0, .075, 'sine', 1], [990, .055, .13, 'sine', .9], [1320, .098, .11, 'sine', .4]],
  interaction:[[880, 0, .09, 'triangle', .7, 1320]],
  thinking:   [[520, 0, .14, 'sine', .5], [392, .13, .2, 'sine', .5]],
  minimize:   [[990, 0, .18, 'sine', .6, 420]],
  expand:     [[420, 0, .18, 'sine', .6, 990]],
  success:    [[784, 0, .12, 'sine', .9], [988, .1, .12, 'sine', .9], [1319, .2, .3, 'sine', .9]],
  error:      [[392, 0, .16, 'sine', .55, 330], [330, .15, .24, 'sine', .5, 262]],
  complete:   [[523, 0, .1, 'sine', .8], [659, .08, .1, 'sine', .8], [784, .16, .12, 'sine', .8], [1046, .24, .22, 'sine', .85]],
  surprise:   [[740, 0, .1, 'sine', .8], [1180, .08, .16, 'sine', .8]],
  // product sounds Mini already used (hosts may also register their own)
  shutter:    [[170, 0, .05, 'triangle', 1], [460, .032, .038, 'triangle', .4]],
  scan:       [[620, 0, .075, 'sine', 1], [827, .053, .095, 'sine', 1], [1103, .105, .12, 'sine', 1]],
  export:     [[523, 0, .075, 'sine', 1], [659, .049, .09, 'sine', 1], [784, .098, .12, 'sine', 1], [1046, .147, .16, 'sine', 1]],
  // legacy cue names from MOCI Core v1.0.0 (kept for backward compatibility)
  on:         [[467, 0, .075, 'sine', .9], [700, .047, .09, 'sine', .8]],
  off:        [[604, 0, .075, 'sine', .8], [403, .047, .09, 'sine', .7]],
});

// Original approved MO-Scanner Android WAV assets (copied byte-for-byte into
// audio/magic/). Cue names follow Android SoundCue.
export const SOUND_ASSETS = Object.freeze({
  tap: 'mo_sound_tap.wav',
  mouse: 'mo_sound_mouse.wav',
  selection: 'mo_sound_selection.wav',
  toggleOn: 'mo_sound_toggle_on.wav',
  toggleOff: 'mo_sound_toggle_off.wav',
  navigation: 'mo_sound_navigation.wav',
  success: 'mo_sound_success.wav',
  error: 'mo_sound_error.wav',
  startup: 'mo_sound_startup.wav',
  robot: 'mo_sound_robot.wav',
  coin: 'mo_sound_coin.wav',
});

// Web profile names that map onto the native WAV cues.
const SAMPLE_ALIASES = Object.freeze({
  on: 'toggleOn', off: 'toggleOff',
  toggle_on: 'toggleOn', toggle_off: 'toggleOff',
  mouseClick: 'mouse', mouse_click: 'mouse',
});

const MASTER = 0.9;          // single master gain stage — never stacked twice
const TONE_GAIN = 0.9;       // per-tone headroom for synth profiles
const NATIVE_GAIN = 0.88;    // Android experienceGain(volume) = volume * .88
const MIN_GAP_MS = 70;       // retained export-compatible constant for old hosts
const IMPORTANT = new Set(['success', 'error', 'complete', 'greeting', 'export', 'on', 'off', 'toggleOn', 'toggleOff']);
const SAMPLE_CUES = Object.keys(SOUND_ASSETS);

function nowMs() {
  return (typeof performance !== 'undefined' ? performance.now() : Date.now());
}

function assetUrl(file) {
  return new URL('../audio/magic/' + file, import.meta.url).href;
}

export class MagicSound {
  /**
   * @param {object} opts
   * @param {function} [opts.getPrefs] returns {sound:boolean, volume:0..100}
   * @param {object} [opts.profiles] extra host profiles {name: [[hz,delay,len,type,level,slideTo?],...]}
   */
  constructor({ getPrefs = null, profiles = null } = {}) {
    this.getPrefs = getPrefs;
    this.profiles = { ...SOUND_PROFILES, ...(profiles || {}) };
    this.ctx = null; this.master = null; this._ready = null;
    this._voices = new Set(); this._lastPlay = 0; this._lastName = null;
    this._lastPlayAt = -1e9; this._lastMode = null; this._pending = null;
    this._buffers = {}; this.samplesLoaded = 0; this._buffersLoaded = false; this._loading = null;
    this._audioEls = {}; this._gestureAt = -1e9;
    this.samplePlays = 0; this.fallbackPlays = 0; this.synthPlays = 0;
    this._destroyed = false;
    // Preload the small original WAVs for the HTMLAudioElement fallback.
    if (typeof Audio !== 'undefined' && typeof document !== 'undefined') {
      for (const cue of SAMPLE_CUES) {
        try {
          const el = new Audio(assetUrl(SOUND_ASSETS[cue]));
          el.preload = 'auto';
          el.playsInline = true;
          this._audioEls[cue] = el;
        } catch {}
      }
    }
  }
  /** Effective peak gain for a synth tone at the current volume setting. Pure: testable in Node. */
  static peakGain(volumePercent, level = 1) {
    const v = Math.max(0, Math.min(100, Number(volumePercent) || 0)) / 100;
    return v * MASTER * TONE_GAIN * Math.max(0, Math.min(1, level));
  }
  /** Native WAV peak gain: Android experienceGain(volume) = volume * .88. */
  static sampleGain(volumePercent) {
    const v = Math.max(0, Math.min(100, Number(volumePercent) || 0)) / 100;
    return v * NATIVE_GAIN;
  }
  prefs() {
    const p = this.getPrefs?.() || {};
    const vol = Number.isFinite(p.volume) ? p.volume
      : (Number.isFinite(this._manualVolume) ? this._manualVolume : 30);
    return { sound: p.sound !== false, volume: vol };
  }
  state() { return this.ctx ? this.ctx.state : 'uninitialized'; }
  describe() {
    return {
      state: this.state(), samplesLoaded: this.samplesLoaded,
      samplePlays: this.samplePlays, fallbackPlays: this.fallbackPlays, synthPlays: this.synthPlays,
      lastMode: this._lastMode, buffers: Object.keys(this._buffers).length,
      hasCtx: !!this.ctx, running: this.state() === 'running',
    };
  }
  _cueFor(name) {
    const key = SAMPLE_ALIASES[name] || name;
    return SOUND_ASSETS[key] ? key : null;
  }
  /** Load and decode the bundled native WAVs once the context exists. */
  _loadBuffers() {
    if (this._buffersLoaded || this._loading || !this.ctx || typeof fetch !== 'function') return;
    const ctx = this.ctx;
    this._loading = Promise.all(SAMPLE_CUES.map(async (cue) => {
      try {
        const res = await fetch(assetUrl(SOUND_ASSETS[cue]));
        if (!res.ok) return;
        const bytes = await res.arrayBuffer();
        const buf = await new Promise((resolve, reject) => {
          try {
            const p = ctx.decodeAudioData(bytes, resolve, reject);
            if (p && typeof p.then === 'function') p.then(resolve, reject);
          } catch (err) { reject(err); }
        });
        if (buf) { this._buffers[cue] = buf; this.samplesLoaded++; }
      } catch {}
    })).finally(() => { this._loading = null; this._buffersLoaded = true; });
  }
  /** Create/resume the one context. Call from the first trusted gesture. Resolves true when running. */
  async unlock(event) {
    if (this._destroyed) return false;
    if (event && event.isTrusted === false) return false; // synthetic events cannot unlock audio
    if (event) this._gestureAt = nowMs();
    if (typeof document !== 'undefined' && document.hidden) return false;
    const { sound, volume } = this.prefs();
    if (!sound || volume <= 0) return false;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      if (!this.ctx) {
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = MASTER;
        this.master.connect(this.ctx.destination);
        this._loadBuffers();
      }
      if (this.ctx.state === 'running') { this._flushPending(); return true; }
      // Start a fresh resume on every gesture. A resume requested on touchstart
      // can stay pending until the activating touchend/click arrives, so never
      // reuse one stale pending promise across gestures.
      this._ready = Promise.resolve(this.ctx.resume())
        .then(() => this.ctx?.state === 'running')
        .catch(() => false)
        .finally(() => { this._ready = null; });
      const ok = await this._ready;
      if (ok) this._flushPending();
      return ok;
    } catch { return false; }
  }
  _flushPending() {
    if (!this._pending) return;
    const p = this._pending; this._pending = null;
    if (this.ctx && this.ctx.state === 'running') this._playNow(p.name, p.opts, { gesture: false, fromFlush: true });
  }
  registerProfile(name, tones) {
    if (!name || !Array.isArray(tones) || !tones.length) return false;
    this.profiles[String(name)] = tones;
    return true;
  }
  /** Programmatic volume/mute for hosts that manage prefs outside MagicSettings. */
  setVolume(percent) {
    if (this.getPrefs) return false; // prefs are the single source of truth when wired
    this._manualVolume = percent;
    return true;
  }
  _inGesture() { return nowMs() - this._gestureAt < 350; }
  _fallbackEl(cue) {
    const el = this._audioEls[cue];
    return el && typeof el.play === 'function' ? el : null;
  }
  _fallbackPlay(cue, gain) {
    const el = this._fallbackEl(cue);
    if (!el) return false;
    for (const [key, other] of Object.entries(this._audioEls)) {
      if (key !== cue) { try { other.pause(); } catch {} }
    }
    try {
      try { el.pause(); el.currentTime = 0; } catch {}
      el.volume = Math.max(0, Math.min(1, gain));
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return true;
    } catch { return false; }
  }
  /**
   * Play a sound. If the context is not running yet, the sound is queued once
   * and plays when resume settles. Inside a fresh gesture, the bundled
   * HTMLAudioElement fallback plays immediately if needed.
   */
  play(name, { force = false } = {}) {
    return this._playNow(name, { force }, { gesture: this._inGesture() });
  }
  /** Unlock (if needed) then play. Safe to call inside a gesture handler. */
  playOnGesture(event, name, opts) {
    if (event && event.isTrusted === false) return Promise.resolve(false);
    this._gestureAt = nowMs();
    // Do not wait for resume to count the sound: the HTMLAudio fallback may
    // have already played synchronously inside this gesture.
    Promise.resolve(this.unlock(event)).catch(() => {});
    const played = this._playNow(name, opts || {}, { gesture: true });
    return Promise.resolve(played);
  }
  _playNow(name, { force = false } = {}, { gesture = false, fromFlush = false } = {}) {
    if (this._destroyed) return false;
    const cue = this._cueFor(name);
    const tones = this.profiles[name];
    if (!cue && !tones) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    const { sound, volume } = this.prefs();
    if (volume <= 0 || (!sound && !force)) return false;
    const now = nowMs();
    const interval = name === 'navigation' ? 170 : 110;
    if (!fromFlush && now - this._lastPlayAt < interval && !force) return false;
    const ctx = this.ctx;
    const running = !!ctx && ctx.state === 'running';
    // ---- 1. Original Android WAV via Web Audio (primary path) ----
    if (cue && running && this._buffers[cue] && typeof ctx.createBufferSource === 'function') {
      try {
        this.stopAll();
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        g.gain.value = MagicSound.sampleGain(volume);
        src.buffer = this._buffers[cue];
        src.connect(g); g.connect(this.master);
        src.onended = () => { try { src.disconnect(); g.disconnect(); } catch {} this._voices.delete(src); };
        src.start(0);
        this._voices.add(src);
        this._lastPlayAt = now; this._lastPlay = now; this._lastName = name;
        this._lastMode = 'sample'; this.samplePlays++;
        return true;
      } catch { /* fall through */ }
    }
    // ---- 2. HTMLAudioElement fallback for a real gesture ----
    if (cue && gesture && this._fallbackEl(cue)) {
      const gain = MagicSound.sampleGain(volume);
      if (this._fallbackPlay(cue, gain)) {
        this._lastPlayAt = now; this._lastPlay = now; this._lastName = name;
        this._lastMode = 'fallback'; this.fallbackPlays++;
        return true;
      }
    }
    // ---- 3. Queue while the Web Audio context is resuming ----
    if (ctx && !running) {
      if (!this._pending) this._pending = { name, opts: { force } };
      return true;
    }
    // ---- 4. Synth profile (non-native cues + legacy hosts) ----
    if (tones && running) {
      try {
        this.stopAll();
        const vol = volume / 100;
        const startAt = ctx.currentTime + 0.005;
        for (const tone of tones) {
          const [hz, delay = 0, length = .08, shape = 'sine', level = 1, slideTo = null] = tone;
          const osc = ctx.createOscillator(), g = ctx.createGain();
          const at = startAt + delay;
          const peak = Math.max(.0002, TONE_GAIN * level * vol);
          osc.type = shape;
          osc.frequency.setValueAtTime(hz, at);
          if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + length);
          g.gain.setValueAtTime(.0001, at);
          g.gain.exponentialRampToValueAtTime(peak, at + .009);
          g.gain.exponentialRampToValueAtTime(.0001, at + length);
          osc.connect(g); g.connect(this.master);
          osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} this._voices.delete(osc); };
          osc.start(at); osc.stop(at + length + .02);
          this._voices.add(osc);
        }
        this._lastPlayAt = now; this._lastPlay = now; this._lastName = name;
        this._lastMode = 'synth'; this.synthPlays++;
        return true;
      } catch { return false; }
    }
    // No audio context yet: safe no-op (no autoplay before a gesture).
    return false;
  }
  stopAll() {
    for (const voice of this._voices) { try { voice.stop(); } catch {} }
    this._voices.clear();
  }
  pause() { this.stopAll(); this.ctx?.suspend?.().catch(() => {}); }
  resume() { return this.unlock(); }
  destroy() {
    this._destroyed = true; this.stopAll(); this._pending = null;
    for (const el of Object.values(this._audioEls)) { try { el.pause(); } catch {} }
    try { this.ctx?.close?.().catch(() => {}); } catch {}
    this.ctx = null; this.master = null;
  }
}

export default MagicSound;
