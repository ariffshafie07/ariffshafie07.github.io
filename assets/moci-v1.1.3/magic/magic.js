// MO. MAGIC TOUCH + MO. MAGIC TRAIL + MO. MAGIC SOUND — one reusable engine.
//
// Built from the approved MINI02.2 renderer, with the owner-reported bugs
// investigated and fixed at the source:
//
// BUG 1 — "Magic Touch sometimes needs two taps on mobile."
//   Root cause (Mini code, pointerdown handler): touch bursts were skipped
//   unless the tap landed on a control (`if pointerType==="touch" && !control
//   return`), and the tiny tap target multiplied with the 300ms mobile tap
//   delay + synthetic click. Some first taps on/near controls therefore
//   produced no burst until the second tap generated a click. Fix: burst on
//   the FIRST eligible pointerdown for every pointer type (mouse, touch,
//   stylus, pen) anywhere eligible — never on click, so it can never
//   double-fire or wait for click synthesis. `click` is used ONLY for the
//   keyboard path (detail === 0) and resolves sounds there.
//
// BUG 2 — "Magic Trail works intermittently on mobile."
//   Root causes: (a) move() bailed on `event.buttons===0`, but touch
//   pointermove reports buttons=1 during contact — while on several mobile
//   browsers the first move arrives before buttons settles, dropping the
//   head of every stroke; (b) any `scroll` event permanently set
//   `scrolling=true` until the next pointerdown, and pointercancel (fired
//   when the browser takes over a scrolling gesture) set it too — so after
//   one scroll the trail stayed dead for the rest of that touch session;
//   (c) global passive listeners on document cannot stop native scrolling,
//   so a finger-drag meant to scroll also (sometimes) trailed, then stopped.
//   Fix: eligibility is decided per pointerdown (touch-action stays native:
//   pan-y pinch-zoom is never blocked). During drag-scroll the browser fires
//   pointercancel → we reset stroke state cleanly and RE-ARM on the next
//   pointerdown (never permanently disabled). Movement uses pointer capture
//   data points with interpolation between samples, so slow AND fast moves
//   stay one continuous ribbon. Idle/backgrounding/orientation resets state
//   through the same path. The trail never calls preventDefault.
//
// BUG 3 — "Magic Sound is not audible."
//   Fixed in magic/sound.js: single gain stage (no double 0.11x), lower
//   throttle, first-gesture sound queued until resume settles.
//
// BUG 4 — "Effects do not work on all pages."
//   Root causes: per-page view gating (`paused` when camera/editor/busy)
//   plus CSS `:active` scale restricted to four named views, plus palette
//   fixed at construction. Fix: one persistent document-level capture layer
//   for the whole host page (SPA navigation safe — it listens, it does not
//   bind to screens), host-supplied exclusion selectors/zones, and runtime
//   palette/intensity changes with no rebuild.
//
// v1.1.1 — "Desktop trail only appears while holding the mouse button."
//   Root cause: _move() required an active pointerdown stroke for every
//   pointer type, so plain mouse hover (buttons===0) never trailed.
//   Fix: input behaviour splits by PointerEvent.pointerType.
//   - mouse: trail on ANY eligible move (hover buttons===0, and while
//     dragging with a button held). No press needed. No sound on move.
//   - touch/pen: trail only during active contact (stroke latched at
//     pointerdown), reset on pointerup/pointercancel, re-armed by the
//     next pointerdown. Native scroll/pinch is never blocked.
//   The renderer, burst, sound and palettes are unchanged.
//
// Independence: MOCI, Touch, Trail and Sound each check their own pref.
// Turning MOCI off leaves Magic fully alive; muting sound leaves visuals.
//
// v1.1.3 — NATIVE MOBILE PORT (MO-Scanner Android master reference):
//   The proven Android engine observes touch without consuming it. For touch
//   input the web SDK now uses passive, document-level Touch Events as the
//   primary path (with Pointer Events as fallback when Touch Events are not
//   available). Passive listeners never block native scroll or pinch-zoom,
//   and touchmove keeps delivering samples even while the browser scrolls
//   (unlike pointermove, which the browser cancels with pointercancel).
//   Touch input uses the native timing/visuals: immediate ripple burst on
//   first contact, 26 ms / 2 px trail sampling with up to 4 interpolated
//   segments, 370 ms trail life, 375 ms ripple + radial sparks, drift sparks,
//   and tap recognition on release (moved <= 8 px, elapsed < 500 ms).
//   Desktop mouse hover/drag/click behaviour is preserved unchanged.

import { getPalette, paletteColor, registerPalette } from './palettes.js';
import { MagicSound } from './sound.js';

export const MAGIC_CONTROLS = 'button, a[href], summary, select, input[type=checkbox], input[type=radio], [role=button], [role=tab], [role=switch]';
export const MAGIC_EXCLUSIONS = [
  'video', 'canvas', 'iframe', 'textarea', '[contenteditable]',
  'input[type=file]', 'input[type=range]', 'input[type=text]', 'input[type=search]',
  'input[type=email]', 'input[type=password]', 'input[type=number]', 'input[type=tel]', 'input[type=url]',
  '.camera-frame', '.image-stage', '.corners', '#corner-fields', '[data-corner]',
  '[data-ad]', '[data-ad-slot]', '[data-magic-ignore]', '.adsbygoogle',
].join(', ');

const TRAIL_LIFE = 520, PARTICLE_LIFE = 650, BURST_LIFE = 640;
const MAX_TRAIL = 40, MAX_PARTICLES = 90, MAX_BURSTS = 8;
// Native Android MagicTuning.BALANCED values (dp -> CSS px) from MagicTouch.kt.
const TOUCH_TUNING = Object.freeze({
  trailCore: 6, trailGlow: 12, sparkSize: 5.5, trailLife: 370,
  rippleDiameter: 74, burstCount: 10, burstRadius: 28, tapLife: 375,
  interval: 26, minMove: 2, slop: 8, tapTimeout: 500, poolSize: 42,
});

export class MagicEngine {
  /**
   * @param {object} opts
   * @param {MagicSettings} opts.settings      shared settings (required for independence)
   * @param {MagicSound} [opts.sound]          shared sound engine (created if absent)
   * @param {function} [opts.isPaused]         host kill-switch (e.g. during PDF export); default never
   * @param {string} [opts.excludeExtra]       extra exclusion selector(s)
   * @param {function} [opts.excludeZones]     () => elements (rects read per pointerdown)
   * @param {string} [opts.controlsSelector]   override the "control" selector for sound profiles
   * @param {object} [opts.theme]              {mode:'system'|'light'|'dark'} or () => 'light'|'dark'
   */
  constructor({ settings, sound = null, isPaused = () => false,
                excludeExtra = '', excludeZones = null,
                controlsSelector = MAGIC_CONTROLS, theme = null, soundOnGesture = true } = {}) {
    if (!settings) throw new Error('MagicEngine needs MagicSettings');
    this.settings = settings;
    this.sound = sound || new MagicSound({ getPrefs: () => settings.all() });
    this._ownsSound = !sound;
    this.isPaused = isPaused;
    this.exclusions = excludeExtra ? `${MAGIC_EXCLUSIONS}, ${excludeExtra}` : MAGIC_EXCLUSIONS;
    this.excludeZones = excludeZones;
    this.controlsSelector = controlsSelector;
    this._themeOpt = theme;
    this._soundOnGesture = soundOnGesture;
    this._destroyed = false;

    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };
    this._canvas = document.createElement('canvas');
    this._canvas.className = 'mo-magic-canvas';
    this._canvas.setAttribute('aria-hidden', 'true');
    document.head.appendChild(this._styleEl = document.createElement('style'));
    this._styleEl.textContent =
      '.mo-magic-canvas{position:fixed;inset:0;width:100%;height:100%;z-index:2147482500;pointer-events:none}';
    document.body.appendChild(this._canvas);
    this._ctx = this._canvas.getContext('2d');

    this._trail = [];                                   // {x,y,age}
    this._particles = Array.from({ length: MAX_PARTICLES }, () => ({ life: 0 }));
    this._bursts = Array.from({ length: MAX_BURSTS }, () => ({ life: 0 }));
    this._frame = 0; this._lastFrame = 0;
    this._dpr = 1; this._w = 0; this._h = 0;
    this._stroke = null;                                 // {id,lastX,lastY,lastT,eligible} — touch/pen contact (also set for mouse drag)
    this._mouse = null;                                  // {x,y,t} — last mouse position for hover trail (no press needed)
    this._mouseEligible = null;                          // latched hover eligibility (null = re-judge at entry)
    this._lastTapAt = 0; this._lastTapXY = null;
    this._previewPalette = null; this._previewBase = null; this._previewTimer = 0;
    this._trailT = 0;                                    // 0..1 colour position for multicolour trails
    this.diagnostics = { touches: 0, trailPoints: 0, sounds: 0, trailResets: 0 };
    // --- v1.1.3 native touch port state ---
    this._touchMode = typeof window !== 'undefined' &&
      (('ontouchstart' in window) || ((navigator.maxTouchPoints || 0) > 0));
    this._lastTouchAt = -1e9;
    this._nativeTrailPool = Array.from({ length: TOUCH_TUNING.poolSize }, () => ({ born: 0, lifetime: 0, kind: 'seg' }));
    this._nativeBurst = Array.from({ length: 2 * (TOUCH_TUNING.burstCount + 1) }, () => ({ born: 0, lifetime: 0, kind: 'ring' }));
    this._nextNativeTrail = 0; this._nextNativeBurst = 0; this._nativeSparkFlip = 0;

    this._onResize = () => { this._resetStroke('resize'); this._size(); this._clearCanvas(); };
    this._onVisibility = () => { if (document.hidden) this.pauseAll(); };
    this._onPointerDown = (e) => this._down(e);
    this._onPointerMove = (e) => this._move(e);
    this._onPointerUp = (e) => this._up(e);
    this._onPointerCancel = (e) => this._cancel(e);
    this._onClick = (e) => this._click(e);
    this._onTouchStart = (e) => this._touchStart(e);
    this._onTouchMove = (e) => this._touchMove(e);
    this._onTouchEnd = (e) => this._touchEnd(e);
    this._onTouchCancel = (e) => this._touchCancel(e);
    this._onKeyGesture = (e) => { this.sound.unlock(e); };
    this._onMouseLeave = () => { this._mouse = null; this._mouseEligible = null; };
    this._onBlur = () => { this._mouse = null; this._mouseEligible = null; };

    const cap = { capture: true, passive: true };
    document.addEventListener('pointerdown', this._onPointerDown, cap);
    document.addEventListener('pointermove', this._onPointerMove, cap);
    document.addEventListener('pointerup', this._onPointerUp, cap);
    document.addEventListener('pointercancel', this._onPointerCancel, cap);
    document.addEventListener('click', this._onClick, cap);
    document.addEventListener('touchstart', this._onTouchStart, cap);
    document.addEventListener('touchmove', this._onTouchMove, cap);
    document.addEventListener('touchend', this._onTouchEnd, cap);
    document.addEventListener('touchcancel', this._onTouchCancel, cap);
    document.addEventListener('keydown', this._onKeyGesture, { passive: true });
    document.addEventListener('mouseleave', this._onMouseLeave, cap);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('orientationchange', this._onResize, { passive: true });
    this._onReduced = () => { if (this.reduced.matches) this._clearAll(); };
    try { this.reduced.addEventListener?.('change', this._onReduced); } catch {}

    this._size();
  }

  // ---------- public API ----------
  burstAt(x, y) {
    if (this._destroyed || !this.settings.get('touch') || !this._canDraw()) return false;
    // duplicate-tap guard: same spot within 120ms is one tap, not two bursts
    const now = performance.now();
    if (this._lastTapXY && now - this._lastTapAt < 120 &&
        Math.hypot(x - this._lastTapXY.x, y - this._lastTapXY.y) < 8) return false;
    this._lastTapAt = now; this._lastTapXY = { x, y };
    this._burst(x, y);
    return true;
  }
  preview(x, y, opts = {}) {
    this.burstAt(x, y);
    if (this.settings.get('trail') && this._canDraw()) {
      this._trail.length = 0;
      const now = performance.now();
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        this._trail.push({ x: x - 70 + t * 140, y: y + Math.sin(t * Math.PI) * -16 + Math.sin(i) * 3, age: 0, born: now, t: t * 0.65 });
      }
      this._schedule();
    }
    if (opts.sound === false) return true;
    return this.playSound('moci');
  }
  /**
   * Live palette preview: temporarily renders with a palette name or palette
   * object (custom creator). Does NOT change the saved palette preference.
   */
  previewPalette(paletteOrName, x, y, opts = {}) {
    if (!paletteOrName) return false;
    let name = paletteOrName;
    if (typeof paletteOrName === 'object') {
      name = '__magic_preview__';
      if (!registerPalette(name, paletteOrName)) return false;
    } else if (!getPalette(paletteOrName)) return false;
    this._previewPalette = name;
    this._previewBase = this.settings.get('palette');
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => { this._previewPalette = null; this._previewBase = null; }, 1100);
    return this.preview(x, y, opts);
  }
  _palette() {
    // A preview override must never hide a real palette change.
    if (this._previewPalette) {
      if (this._previewBase !== this.settings.get('palette')) {
        clearTimeout(this._previewTimer);
        this._previewPalette = null; this._previewBase = null;
      } else {
        return getPalette(this._previewPalette);
      }
    }
    return getPalette(this.settings.get('palette'));
  }
  playSound(name, opts) {
    const ok = this.sound.play(name, opts);
    if (ok) this.diagnostics.sounds++;
    return ok;
  }
  async soundOnGestureEvent(event, name) {
    if (!this._soundOnGesture) return false;
    const ok = await this.sound.unlock(event);
    if (ok) return this.playSound(name);
    if (this.sound._ready) { const p = this.sound._ready; p.then(r => { if (r) this.playSound(name); }); return true; }
    return false;
  }
  pauseAll() { this._clearAll(); this.sound.pause?.(); }
  /** Host navigation hook (SPA route change): stroke resets, engine stays alive. */
  onNavigate() { this._resetStroke('navigate'); }
  destroy() {
    if (this._destroyed) return; this._destroyed = true;
    document.removeEventListener('pointerdown', this._onPointerDown, { capture: true });
    document.removeEventListener('pointermove', this._onPointerMove, { capture: true });
    document.removeEventListener('pointerup', this._onPointerUp, { capture: true });
    document.removeEventListener('pointercancel', this._onPointerCancel, { capture: true });
    document.removeEventListener('click', this._onClick, { capture: true });
    document.removeEventListener('touchstart', this._onTouchStart, { capture: true });
    document.removeEventListener('touchmove', this._onTouchMove, { capture: true });
    document.removeEventListener('touchend', this._onTouchEnd, { capture: true });
    document.removeEventListener('touchcancel', this._onTouchCancel, { capture: true });
    document.removeEventListener('keydown', this._onKeyGesture);
    document.removeEventListener('mouseleave', this._onMouseLeave, { capture: true });
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    try { this.reduced.removeEventListener?.('change', this._onReduced); } catch {}
    clearTimeout(this._previewTimer); this._previewPalette = null;
    this._clearAll();
    if (this._ownsSound) this.sound.destroy();
    this._styleEl?.remove();
    this._canvas.remove();
  }

  // ---------- internals ----------
  _dark() {
    const t = typeof this._themeOpt === 'function' ? this._themeOpt()
      : (this._themeOpt?.mode || this.settings.get('theme') || 'system');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return document.documentElement.dataset.theme === 'dark' ||
      matchMedia('(prefers-color-scheme: dark)').matches;
  }
  _canDraw() {
    return !!this._ctx && !this._destroyed && !document.hidden &&
      !this.reduced.matches && !this.isPaused();
  }
  _size() {
    this._w = innerWidth; this._h = innerHeight;
    this._dpr = Math.min(devicePixelRatio || 1, 1.75);
    this._canvas.width = Math.round(this._w * this._dpr);
    this._canvas.height = Math.round(this._h * this._dpr);
    this._ctx?.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
  }
  _clearCanvas() { this._ctx?.clearRect(0, 0, this._w, this._h); }
  _clearAll() {
    if (this._frame) cancelAnimationFrame(this._frame);
    this._frame = 0; this._lastFrame = 0;
    this._trail.length = 0;
    for (const p of this._particles) p.life = 0;
    for (const b of this._bursts) b.life = 0;
    for (const p of this._nativeTrailPool) p.lifetime = 0;
    for (const p of this._nativeBurst) p.lifetime = 0;
    this._clearCanvas();
  }
  _resetStroke(reason) {
    if (this._stroke) this.diagnostics.trailResets++;
    this._stroke = null;
  }
  _eligible(target) {
    if (!(target instanceof Element) || this.isPaused() || document.hidden) return false;
    if (target.closest(this.exclusions)) return false;
    // MOCI's own tap handler draws its own reaction; never double-burst there.
    if (target.closest('.moci-root')) return false;
    return true;
  }
  _inExcludeZone(x, y) {
    if (!this.excludeZones) return false;
    try {
      for (const el of this.excludeZones() || []) {
        const r = el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
      }
    } catch {}
    return false;
  }

  _down(e) {
    if (this._destroyed || !e.isTrusted) return;
    if (e.pointerType === 'touch' && this._touchMode) return; // Touch Events path handles this
    this._resetStroke('down');            // every press starts a fresh stroke (re-arm)
    if (!e.isPrimary) return;
    // Audio first: unlock on this very gesture so the first tap can sound.
    this.sound.unlock(e);
    // Eligibility is latched at pointerdown for the whole stroke. Re-checking
    // the element under the pointer on every move killed trails whenever the
    // finger crossed a canvas/card edge (intermittent-trail bug).
    const eligible = this._eligible(e.target) && !this._inExcludeZone(e.clientX, e.clientY) &&
      !e.target.closest?.('[data-magic-preview]');
    this._stroke = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY, lastT: performance.now(), eligible };
    // A mouse press also seeds the hover tracker, so the trail continues
    // seamlessly when the button is released (no jump, no requirement to press again).
    if (e.pointerType === 'mouse') this._mouse = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (!this.settings.get('touch') || !this._canDraw()) return;
    if (!eligible) return;
    // THE FIX (Bug 1): every pointer type bursts on the first pointerdown.
    // No control requirement for touch. No waiting for click.
    this.burstAt(e.clientX, e.clientY);
  }

  _move(e) {
    if (this._destroyed || !e.isTrusted || !e.isPrimary) return;
    if (e.pointerType === 'touch' && this._touchMode) return; // Touch Events path handles this
    if (!this.settings.get('trail') || !this._canDraw()) { this._stroke = null; this._mouse = null; this._mouseEligible = null; return; }
    const now = performance.now();
    const x = e.clientX, y = e.clientY;
    // --- MOUSE HOVER (v1.1.1): trail with buttons===0, no press needed.
    // While a button is held the latched stroke path below governs instead,
    // so a drag that began in an excluded zone stays clean. On hover,
    // eligibility is judged once at entry (after idle / leaving / excluded
    // entry) and latched, so crossing a card edge mid-hover keeps one
    // continuous ribbon; entering an excluded zone (video, canvas, MOCI,
    // text field, ad slot) stops the trail there.
    if (e.pointerType === 'mouse' && !(this._stroke && e.pointerId === this._stroke.id)) {
      if (this._mouse && now - this._mouse.t > 4000) this._mouseEligible = null; // idle: re-judge next run
      if (this._mouseEligible === null) {
        this._mouseEligible = this._eligible(e.target) && !this._inExcludeZone(x, y) &&
          !e.target.closest?.('[data-magic-preview]');
      } else if (!this._eligible(e.target) || this._inExcludeZone(x, y) ||
                 e.target.closest?.('[data-magic-preview]')) {
        this._mouseEligible = false; this._mouse = null; return;
      }
      if (!this._mouseEligible) { this._mouse = { x, y, t: now }; return; }
      if (!this._mouse) { this._mouse = { x, y, t: now }; return; }
      this._addTrail(this._mouse.x, this._mouse.y, x, y, now);
      this._mouse = { x, y, t: now };
      return;
    }
    // --- TOUCH / PEN contact, and mouse drag: require the latched stroke.
    if (!this._stroke || e.pointerId !== this._stroke.id) return;
    if (!this._stroke.eligible) return; // latched at pointerdown; do not re-judge mid-stroke
    this._addTrail(this._stroke.lastX, this._stroke.lastY, x, y, now);
    this._stroke.lastX = x; this._stroke.lastY = y; this._stroke.lastT = now;
    if (e.pointerType === 'mouse') this._mouse = { x, y, t: now };
  }

  _addTrail(fromX, fromY, x, y, now) {
    const dx = x - fromX, dy = y - fromY;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) return false;
    // Interpolate between samples: fast moves stay one continuous ribbon.
    const steps = Math.min(10, Math.max(1, Math.round(dist / 8)));
    const pal = this._palette();
    const dark = this._dark();
    const step = dist / steps;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      if (pal.multi) this._trailT = (this._trailT + step * 0.0022) % 1;
      this._trail.push({ x: fromX + dx * t, y: fromY + dy * t, age: 0, born: now, t: this._trailT });
    }
    if (this._trail.length > MAX_TRAIL) this._trail.splice(0, this._trail.length - MAX_TRAIL);
    // floating sparkles along the path, more at higher speed
    this._spawnAcc = (this._spawnAcc || 0) + dist;
    const ct = this._trailT;
    while (this._spawnAcc > 26) {
      this._spawnAcc -= 26;
      const life = 450 + Math.random() * 250;
      const star = Math.random() < .3;
      this._particle({ x, y, life, start: life, vx: (Math.random() - .5) * .05, vy: -.02 - Math.random() * .03,
        radius: 2 + Math.random() * 2.2, star,
        fill: star ? paletteColor(pal, ct, 'sparkle', dark) : paletteColor(pal, ct, 'particle', dark) });
    }
    this.diagnostics.trailPoints++;
    this._schedule();
    return true;
  }

  _up(e) {
    if (e.pointerType === 'touch' && this._touchMode) return;
    if (this._stroke && e.pointerId === this._stroke.id) this._stroke = null;
    // mouse: keep _mouse seeded so hover trail continues after release
    if (e.pointerType === 'mouse') this._mouse = { x: e.clientX, y: e.clientY, t: performance.now() };
  }
  _cancel(e) {
    // Browser took the gesture (scroll / pinch). Reset cleanly; the NEXT
    // pointerdown re-arms. Never stay dead (the old intermittent bug).
    if (e.pointerType === 'touch' && this._touchMode) return;
    if (this._stroke && e.pointerId === this._stroke.id) this._resetStroke('cancel');
    if (e.pointerType === 'mouse') { this._mouse = null; this._mouseEligible = null; }
  }

  _click(e) {
    // Sound path only, plus keyboard activation (detail 0). Pointer bursts
    // already fired on pointerdown — never burst again here (no duplicates).
    if (this._destroyed || !e.isTrusted) return;
    const target = e.target instanceof Element ? e.target : null;
    // MOCI owns its own tap sound; only warm the shared audio engine here.
    if (target?.closest?.('.moci-root')) { this.sound.unlock(e); return; }
    // A touch tap already played its cue on touchend; ignore the synthetic
    // compatibility click (and any click in the short touch window) so one
    // finger tap never plays two sounds or double-bursts.
    if (e.sourceCapabilities?.firesTouchEvents) return;
    if (performance.now() - this._lastTouchAt < 900) return;
    const control = target?.closest?.(this.controlsSelector);
    if (!control) return;
    if (control.closest(this.exclusions)) return;
    if (control.matches?.(':disabled, [aria-disabled="true"]')) return;
    this.sound.unlock(e);
    if (e.detail === 0) { // keyboard-activated control
      if (this.settings.get('touch') && !control.hasAttribute('data-magic-preview')) {
        const r = control.getBoundingClientRect();
        this.burstAt(r.left + r.width / 2, r.top + r.height / 2);
      }
    }
    if (control.hasAttribute('data-magic-custom')) return; // host plays its own sound
    if (control.hasAttribute('data-magic-preview')) return;
    const profile = control.dataset.magicSound ||
      (control.closest('nav, [role="navigation"]') ? 'navigation' : 'tap');
    this._gestureSound(e, profile);
  }

  _gestureSound(event, name) {
    if (!name) return;
    if (typeof this.sound.playOnGesture === 'function') {
      Promise.resolve(this.sound.playOnGesture(event, name))
        .then((ok) => { if (ok) this.diagnostics.sounds++; })
        .catch(() => {});
    } else if (this.sound.play(name)) {
      this.diagnostics.sounds++;
    }
  }

  _tapProfile(target) {
    if (!target) return 'tap';
    if (target.closest?.('.moci-root')) return null;
    const control = target.closest?.(this.controlsSelector);
    if (control) {
      if (control.closest(this.exclusions)) return null;
      if (control.matches?.(':disabled, [aria-disabled="true"]')) return null;
      if (control.hasAttribute('data-magic-custom')) return null;
      if (control.hasAttribute('data-magic-preview')) return null;
      return control.dataset.magicSound ||
        (control.closest('nav, [role="navigation"]') ? 'navigation' : 'tap');
    }
    if (target.closest?.(this.exclusions)) return null;
    return 'tap';
  }

  // ---------- v1.1.3 native touch input (MO-Scanner MagicTouch.kt port) ----------
  _touchStart(e) {
    if (this._destroyed || !e.isTrusted) return;
    const now = performance.now();
    this._lastTouchAt = now;
    const t = e.changedTouches?.[0];
    if (!t) return;
    if ((e.touches?.length || 0) > 1) { this._cancelTouchStroke(); return; }
    this._resetStroke('down');
    this.sound.unlock(e); // create/resume the one audio context in this gesture
    const target = t.target instanceof Element ? t.target : null;
    const eligible = !!target && this._eligible(target) &&
      !this._inExcludeZone(t.clientX, t.clientY) &&
      !target.closest?.('[data-magic-preview]');
    this._stroke = {
      id: t.identifier, source: 'touch', eligible, target,
      lastX: t.clientX, lastY: t.clientY, lastT: now,
      startX: t.clientX, startY: t.clientY, startTime: now,
      moved: false, cancelled: false,
    };
    if (!this.settings.get('touch') || !this._canDraw() || !eligible) return;
    this._nativeTap(t.clientX, t.clientY, now);
  }

  _touchMove(e) {
    if (this._destroyed || !e.isTrusted) return;
    const now = performance.now();
    this._lastTouchAt = now;
    if ((e.touches?.length || 0) > 1) { this._cancelTouchStroke(); return; }
    const st = this._stroke;
    if (!st || st.source !== 'touch') return;
    const list = e.changedTouches || e.touches || [];
    let t = null;
    for (let i = 0; i < list.length; i++) if (list[i].identifier === st.id) { t = list[i]; break; }
    if (!t) return;
    if (!st.moved && Math.hypot(t.clientX - st.startX, t.clientY - st.startY) > TOUCH_TUNING.slop) st.moved = true;
    if (!this.settings.get('trail') || !this._canDraw() || !st.eligible || st.cancelled) return;
    const dist = Math.hypot(t.clientX - st.lastX, t.clientY - st.lastY);
    if (now - st.lastT >= TOUCH_TUNING.interval && dist >= TOUCH_TUNING.minMove) {
      this._nativeTrail(st.lastX, st.lastY, t.clientX, t.clientY, now);
      st.lastX = t.clientX; st.lastY = t.clientY; st.lastT = now;
    }
  }

  _touchEnd(e) {
    if (this._destroyed || !e.isTrusted) return;
    const now = performance.now();
    this._lastTouchAt = now;
    const st = this._stroke;
    if (!st || st.source !== 'touch') return;
    const list = e.changedTouches || [];
    let t = null;
    for (let i = 0; i < list.length; i++) if (list[i].identifier === st.id) { t = list[i]; break; }
    if (!t) return;
    const elapsed = now - st.startTime;
    const tap = !st.cancelled && !st.moved && st.eligible &&
      elapsed >= 0 && elapsed < TOUCH_TUNING.tapTimeout;
    this._stroke = null;
    if (!tap) return;
    const profile = this._tapProfile(st.target);
    if (profile) this._gestureSound(e, profile);
  }

  _touchCancel(e) {
    if (this._destroyed || !e) return;
    this._lastTouchAt = performance.now();
    if (this._stroke && this._stroke.source === 'touch') this._resetStroke('cancel');
  }

  _cancelTouchStroke() {
    if (this._stroke && this._stroke.source === 'touch') this._resetStroke('cancel');
  }

  _addNativeTrailItem(item) {
    const slot = this._nativeTrailPool[this._nextNativeTrail];
    Object.assign(slot, item);
    this._nextNativeTrail = (this._nextNativeTrail + 1) % this._nativeTrailPool.length;
  }

  _addNativeBurstItem(item) {
    const slot = this._nativeBurst[this._nextNativeBurst];
    Object.assign(slot, item);
    this._nextNativeBurst = (this._nextNativeBurst + 1) % this._nativeBurst.length;
  }

  _nativeTap(x, y, now = performance.now()) {
    if (!this._canDraw()) return false;
    const pal = this._palette();
    const seed = (((x * 0.0021 + y * 0.0013) % 1) + 1) % 1;
    const T = TOUCH_TUNING;
    this._addNativeBurstItem({ kind: 'ring', born: now, lifetime: T.tapLife, x, y, t: pal.multi ? seed : 0, seed });
    for (let i = 0; i < T.burstCount; i++) {
      const angle = i * 6.2831853 / T.burstCount;
      const distance = T.burstRadius * (.64 + (i % 4) * .12);
      this._addNativeBurstItem({
        kind: 'spark', born: now, lifetime: T.tapLife - (i % 4) * 18,
        x, y, endX: x + Math.cos(angle) * distance, endY: y + Math.sin(angle) * distance,
        size: .68 + (i % 5) * .15,
        t: pal.multi ? (((seed + i / T.burstCount * .55) % 1) + 1) % 1 : 0,
      });
    }
    this.diagnostics.touches++;
    this._schedule();
    return true;
  }

  _nativeTrail(fromX, fromY, x, y, now = performance.now()) {
    if (!this._canDraw()) return false;
    const dx = x - fromX, dy = y - fromY;
    const dist = Math.hypot(dx, dy);
    const samples = Number.isFinite(dist) && dist > 0
      ? Math.max(1, Math.min(4, Math.ceil(dist / 12))) : 0;
    if (!samples) return false;
    const pal = this._palette();
    for (let i = 0; i < samples; i++) {
      const ax = fromX + dx * (i / samples), ay = fromY + dy * (i / samples);
      const bx = fromX + dx * ((i + 1) / samples), by = fromY + dy * ((i + 1) / samples);
      if (pal.multi) this._trailT = (this._trailT + (dist / samples) * 0.0022) % 1;
      this._addNativeTrailItem({
        kind: 'seg', born: now, lifetime: TOUCH_TUNING.trailLife,
        x1: ax, y1: ay, x2: bx, y2: by, t: this._trailT,
      });
      this.diagnostics.trailPoints++;
    }
    const drift = (this._nativeSparkFlip++ % 2 === 0) ? -1 : 1;
    this._addNativeTrailItem({
      kind: 'spark', born: now, lifetime: TOUCH_TUNING.trailLife,
      x, y, endX: x + drift * 7, endY: y - 12, size: .82, t: this._trailT,
    });
    this._schedule();
    return true;
  }

  _drawNative(now) {
    const ctx = this._ctx;
    const dark = this._dark();
    const pal = this._palette();
    const T = TOUCH_TUNING;
    let any = false;
    const drawOne = (item) => {
      if (!(item.lifetime > 0)) return false;
      // WEB04.6.1: a touch event can run just before the animation frame whose
      // timestamp is the frame start, so (now - born) can be negative. Clamp
      // life to 1 so travel stays in 0..1 and the ripple radius never goes
      // negative (that used to throw and hide the first tap burst).
      const life = Math.max(0, Math.min(1, 1 - (now - item.born) / item.lifetime));
      if (life <= 0) return false;
      const travel = 1 - life * life;
      const t = item.t ?? 0;
      const glow = paletteColor(pal, t, 'bright', dark);
      const core = paletteColor(pal, t, 'core', dark);
      const hl = paletteColor(pal, t, 'sparkle', dark);
      const edge = dark ? null : paletteColor(pal, t, 'outer', dark);
      if (item.kind === 'seg') {
        ctx.lineCap = 'round';
        ctx.globalAlpha = life * .30; ctx.strokeStyle = glow; ctx.lineWidth = T.trailGlow;
        ctx.beginPath(); ctx.moveTo(item.x1, item.y1); ctx.lineTo(item.x2, item.y2); ctx.stroke();
        if (edge) {
          ctx.globalAlpha = life * .28; ctx.strokeStyle = edge; ctx.lineWidth = T.trailCore + 1.7;
          ctx.beginPath(); ctx.moveTo(item.x1, item.y1); ctx.lineTo(item.x2, item.y2); ctx.stroke();
        }
        ctx.globalAlpha = life * .79; ctx.strokeStyle = core; ctx.lineWidth = T.trailCore;
        ctx.beginPath(); ctx.moveTo(item.x1, item.y1); ctx.lineTo(item.x2, item.y2); ctx.stroke();
        ctx.globalAlpha = life * .78; ctx.strokeStyle = hl; ctx.lineWidth = T.trailCore * .34;
        ctx.beginPath(); ctx.moveTo(item.x1, item.y1); ctx.lineTo(item.x2, item.y2); ctx.stroke();
      } else if (item.kind === 'ring') {
        const radius = 7 + (T.rippleDiameter / 2 - 7) * travel;
        this._dot(item.x, item.y, radius * .93, life * .19, glow);
        ctx.globalAlpha = life * .48; ctx.strokeStyle = glow; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(item.x, item.y, radius, 0, Math.PI * 2); ctx.stroke();
        if (edge) {
          ctx.globalAlpha = life * .30; ctx.strokeStyle = edge; ctx.lineWidth = 3.6;
          ctx.beginPath(); ctx.arc(item.x, item.y, radius, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = life * .88; ctx.strokeStyle = core; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(item.x, item.y, radius, 0, Math.PI * 2); ctx.stroke();
        this._dot(item.x, item.y, 4.4 * life, life * .86, hl);
      } else {
        const px = item.x + (item.endX - item.x) * travel;
        const py = item.y + (item.endY - item.y) * travel;
        const radius = T.sparkSize * (item.size ?? 1) * (.32 + .18 * life);
        this._dot(px, py, radius * 1.65, life * .42, glow);
        if (edge) this._dot(px, py, radius * 1.13, life * .27, edge);
        this._dot(px, py, radius, life * .85, core);
        this._dot(px, py, radius * .43, life * .87, hl);
      }
      return true;
    };
    for (const item of this._nativeTrailPool) if (drawOne(item)) any = true;
    for (const item of this._nativeBurst) if (drawOne(item)) any = true;
    ctx.globalAlpha = 1;
    return any;
  }

  _burst(x, y) {
    const pal = this._palette();
    const dark = this._dark();
    const inten = this.settings.get('intensity') ?? 1;
    const seed = (((x * 0.0021 + y * 0.0013) % 1) + 1) % 1;
    const wave = this._bursts.find(b => b.life <= 0);
    if (wave) Object.assign(wave, { x, y, seed, life: BURST_LIFE, radius: (dark ? 88 : 82) * Math.min(1.25, inten), intensity: inten });
    const starCount = Math.round((dark ? 8 : 9) * Math.min(1.3, inten));
    const dotCount = Math.round((dark ? 12 : 13) * Math.min(1.3, inten));
    const pos = (i, count, span = 0.55) => pal.multi ? seed + (i / count) * span : 0;
    for (let i = 0; i < starCount; i++) {
      const angle = i * Math.PI * 2 / starCount + .3 + (i % 2) * .18;
      const speed = .05 + (i % 3) * .022, life = 470 + ((i * 37) % 180);
      const pt = pos(i, starCount);
      this._particle({ x, y, life, start: life, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - .012,
        radius: 5.5 + (i % 3) * 1.6, star: true,
        fill: i % 2 ? paletteColor(pal, pt, 'sparkle', dark) : paletteColor(pal, pt, 'bright', dark) });
    }
    for (let i = 0; i < dotCount; i++) {
      const angle = (i + .5) * Math.PI * 2 / dotCount + .12;
      const speed = .045 + (i % 4) * .018, life = 520 + ((i * 53) % 220);
      const pt = pos(i, dotCount, 0.7);
      this._particle({ x, y, life, start: life, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - .018,
        radius: 2 + ((i * 29) % 3), star: false,
        fill: i % 3 === 0 ? paletteColor(pal, pt, 'core', dark) : paletteColor(pal, pt, 'particle', dark) });
    }
    this.diagnostics.touches++;
    this._schedule();
  }
  _particle(data) { const p = this._particles.find(p => p.life <= 0); if (p) Object.assign(p, data); }

  _schedule() { if (!this._frame && this._canDraw()) this._frame = requestAnimationFrame((t) => this._render(t)); }

  _star(x, y, size, alpha, fill) {
    const ctx = this._ctx;
    ctx.globalAlpha = alpha; ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.closePath(); ctx.fill();
  }
  _dot(x, y, r, alpha, fill) {
    if (r <= 0) return;
    const ctx = this._ctx;
    ctx.globalAlpha = alpha; ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  _render(now) {
    this._frame = 0;
    if (!this._canDraw()) { this._clearAll(); return; }
    const ctx = this._ctx;
    const dt = this._lastFrame ? Math.min(40, now - this._lastFrame) : 16;
    this._lastFrame = now;
    ctx.clearRect(0, 0, this._w, this._h);
    const dark = this._dark();
    const pal = this._palette();
    const deep = pal.deep, core = pal.core;
    const bright = paletteColor(pal, 0, 'bright', dark);
    const toneOpt = this.settings.get('trailTone');
    const tonePrimary = toneOpt === 'deep' ? deep
      : toneOpt === 'core' ? core
      : paletteColor(pal, 0, 'outer', dark);
    let live = false;

    // ---- trail ribbon (approved MINI02.2 three-pass smoothed path) ----
    for (let i = this._trail.length - 1; i >= 0; i--) {
      const p = this._trail[i]; p.age += dt;
      if (p.age >= TRAIL_LIFE) this._trail.splice(i, 1);
    }
    if (this.settings.get('trail') && this._trail.length > 1) {
      live = true;
      const pts = this._trail, n = pts.length;
      const smooth = [{ ...pts[0], t: pts[0].t ?? 0 }];
      for (let i = 0; i < n - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
        const steps = Math.min(6, Math.max(2, Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 7)));
        for (let s = 1; s <= steps; s++) {
          const t = s / steps, t2 = t * t, t3 = t2 * t;
          const ta = p1.t ?? 0;
          let tb = p2.t ?? ta;
          if (tb < ta) tb += 1; // wrapped multicolour cycle: interpolate forward smoothly
          const tt = ta + (tb - ta) * t;
          smooth.push({
            x: .5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
            y: .5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
            age: p1.age + (p2.age - p1.age) * t,
            t: tt,
          });
        }
      }
      const pass = (w, layer, fixedColor, alphaBase) => {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (!pal.multi) ctx.strokeStyle = fixedColor;
        for (let i = 1; i < smooth.length; i++) {
          const a = smooth[i - 1], b = smooth[i];
          const fade = Math.max(0, 1 - b.age / TRAIL_LIFE);
          const head = Math.min(1, 1 - b.age / 140);
          if (pal.multi) ctx.strokeStyle = paletteColor(pal, b.t, layer, dark);
          ctx.globalAlpha = alphaBase * fade * (0.45 + 0.55 * head);
          ctx.lineWidth = w * (0.35 + 0.65 * fade);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      };
      pass(dark ? 20 : 17, 'outer', tonePrimary, dark ? .34 : .30);
      pass(dark ? 10 : 9, 'bright', bright, dark ? .85 : .75);
      pass(dark ? 5.6 : 5.2, 'core', core, dark ? 1 : .95);
      const headPt = pts[n - 1], hf = Math.max(0, 1 - headPt.age / TRAIL_LIFE);
      const ht = headPt.t ?? 0;
      const hBright = pal.multi ? paletteColor(pal, ht, 'bright', dark) : bright;
      const hCore = pal.multi ? paletteColor(pal, ht, 'core', dark) : core;
      this._dot(headPt.x, headPt.y, dark ? 13 : 11, .30 * hf, hBright);
      this._dot(headPt.x, headPt.y, dark ? 6.5 : 5.8, .55 * hf, hCore);
    }

    // ---- native touch trail + ripple + sparks (v1.1.3) ----
    if (this._drawNative(now)) live = true;

    // ---- particles + stars ----
    for (const p of this._particles) {
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) continue;
      live = true;
      const o = p.life / p.start;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985; p.vy = p.vy * .985 - .004 * dt * .06;
      if (p.star) this._star(p.x, p.y, p.radius * (0.5 + o * 0.7), o, p.fill);
      else this._dot(p.x, p.y, p.radius * (0.45 + o * 0.55), o * (dark ? 1 : .92), p.fill);
    }

    // ---- bursts: flash + double ripple + glow ----
    for (const b of this._bursts) {
      if (b.life <= 0) continue;
      b.life -= dt; if (b.life <= 0) continue;
      live = true;
      const t = 1 - b.life / BURST_LIFE;
      const ease = 1 - Math.pow(1 - t, 3);
      const bt = pal.multi ? (b.seed ?? 0) + t * 0.18 : 0;
      const bBright = paletteColor(pal, bt, 'bright', dark);
      const bRipple = paletteColor(pal, bt, 'ripple', dark);
      const bCore = paletteColor(pal, bt, 'core', dark);
      const bDeep = pal.multi ? paletteColor(pal, bt + .15, 'outer', dark)
        : (pal.ripple ? paletteColor(pal, 0, 'ripple', dark) : (dark ? bright : deep));
      const bOuter = pal.multi ? paletteColor(pal, bt, 'outer', dark)
        : (pal.ripple ? paletteColor(pal, 0, 'ripple', dark) : tonePrimary);
      this._dot(b.x, b.y, 20 + 64 * ease, .34 * (1 - t) * (dark ? 1 : .9), bBright);
      ctx.globalAlpha = .4 * (1 - t); ctx.strokeStyle = bOuter; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, 6 + (b.radius - 6) * ease * 1.12, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = (dark ? .95 : .9) * (1 - t); ctx.strokeStyle = bDeep; ctx.lineWidth = 4.2 * (1 - t * .55);
      ctx.beginPath(); ctx.arc(b.x, b.y, 6 + (b.radius - 6) * ease, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = .85 * (1 - t); ctx.strokeStyle = bCore; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, 6 + (b.radius - 6) * ease - 3.2, 0, Math.PI * 2); ctx.stroke();
      const flash = Math.max(0, 1 - t * 2.6);
      if (flash > 0) {
        this._dot(b.x, b.y, 16 * flash + 2, .35 * flash, bBright);
        this._dot(b.x, b.y, 10 * flash + 1.5, .9 * flash, bCore);
      }
      void bRipple;
    }
    ctx.globalAlpha = 1;
    if (live || this._trail.length > 0) this._frame = requestAnimationFrame((t2) => this._render(t2));
    else this._lastFrame = 0;
  }
}

export default MagicEngine;
