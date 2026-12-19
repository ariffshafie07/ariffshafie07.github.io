// MOCI sound — now a thin adapter over the shared MO. MAGIC SOUND engine.
// v1.1.0: MOCI and Magic interactions use ONE AudioContext (no competing
// engines). The v1.0.0 API (volume 0..1, muted, play(cue), unlock, destroy)
// is preserved so existing hosts keep working.
//
// Root-cause note: the old stack multiplied gains twice (per-tone 0.11
// factor here AND a master gain), which made 30% volume nearly silent.
// The shared engine has one explicit, testable gain chain.

import { MagicSound } from '../magic/sound.js';

export class MociSound {
  /**
   * @param {object} [opts]
   * @param {number} [opts.volume] 0..1 (v1.0.0 API; default .30)
   * @param {boolean} [opts.muted]
   * @param {function} [opts.onChange]
   * @param {MagicSound} [opts.engine] shared engine to reuse (preferred)
   * @param {function} [opts.getPrefs] () => {sound, volume:0..100} for shared mode
   * @param {function} [opts.onPlay] called after a successful play (diagnostics)
   */
  constructor({ volume = .30, muted = false, onChange = null, engine = null, getPrefs = null, onPlay = null } = {}) {
    this.volume = Math.min(1, Math.max(0, Number(volume) || 0));
    this.muted = !!muted;
    this.onChange = onChange;
    this._onPlay = onPlay;
    this._shared = !!(engine || getPrefs);
    this.engine = engine || new MagicSound({
      getPrefs: getPrefs || (() => ({ sound: !this.muted, volume: Math.round(this.volume * 100) })),
    });
    this._ownsEngine = !engine;
    this._gesture = (e) => { this.unlock(e); };
    addEventListener('pointerdown', this._gesture, { passive: true });
    addEventListener('touchstart', this._gesture, { passive: true });
    addEventListener('touchend', this._gesture, { passive: true });
    addEventListener('click', this._gesture, { passive: true });
    addEventListener('keydown', this._gesture, { passive: true });
  }
  unlock(event) { return this.engine.unlock(event); }
  get ctx() { return this.engine.ctx; }
  state() { return this.engine.state(); }
  /** v1.0.0 compat: fraction of full scale after the single shared gain chain. */
  effectiveGain() { return this.muted ? 0 : this.volume * .88; }
  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, Number(v) || 0));
    this.onChange?.({ type: 'volume', volume: this.volume, muted: this.muted });
  }
  setMuted(m) {
    this.muted = !!m;
    this.onChange?.({ type: 'mute', volume: this.volume, muted: this.muted });
  }
  play(cue) {
    const ok = this.engine.play(cue);
    if (ok) this._onPlay?.(cue);
    return ok;
  }
  destroy() {
    removeEventListener('pointerdown', this._gesture);
    removeEventListener('touchstart', this._gesture);
    removeEventListener('touchend', this._gesture);
    removeEventListener('click', this._gesture);
    removeEventListener('keydown', this._gesture);
    if (this._ownsEngine) this.engine.destroy();
  }
}

export default MociSound;
