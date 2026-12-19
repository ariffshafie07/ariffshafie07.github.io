// MOCI Guide — reusable spotlight tutorial engine (web port of MociSpotlight.kt + GuideTutorial).
// Dims everything except target + support (prompt/character) at 70% black. Pulsing cyan→purple outline.
// Host supplies steps: {target: CSS selector | element, title:{en,ms}, body:{en,ms}, event?: name}
// Advance by host event (notifyEvent) or Next button. Back / Skip / Replay included.

export class MociGuide {
  constructor({ host, language='en', onStep=null, onDone=null, onExit=null } = {}){
    this.host = host; this.language = language;
    this.onStep = onStep; this.onDone = onDone; this.onExit = onExit;
    this.steps = []; this.i = -1; this.active = false;
    this._overlay = null; this._outline = null; this._prompt = null;
    this._ro = null; this._raf = null; this._pulse = null;
    this._onResize = ()=>this._layout();
    this._onScroll = ()=>this._layout();
    this._onKey = (e)=>{ if (e.key==='Escape' && this.active) this.exit(); };
  }
  setSteps(steps){ this.steps = steps||[]; }
  start(steps){
    if (steps) this.setSteps(steps);
    if (!this.steps.length) return false;
    this._build();
    this.active = true; this.i = 0;
    addEventListener('resize', this._onResize);
    addEventListener('scroll', this._onScroll, {capture:true, passive:true});
    addEventListener('keydown', this._onKey);
    this._ro = new ResizeObserver(()=>this._layout());
    this._show();
    return true;
  }
  _el(sel){ return typeof sel==='string' ? document.querySelector(sel) : sel; }
  _build(){
    if (this._overlay) return;
    const ov = document.createElement('div');
    ov.className = 'moci-spotlight';
    ov.innerHTML = '<div class="moci-spot-dim"></div><div class="moci-spot-outline"></div>';
    this.host.appendChild(ov);
    this._overlay = ov; this._dim = ov.children[0]; this._outline = ov.children[1];
    this._prompt = document.createElement('div');
    this._prompt.className = 'moci-guide-prompt';
    this.host.appendChild(this._prompt);
  }
  _show(){
    const step = this.steps[this.i]; if(!step) return this._finish();
    const target = this._el(step.target);
    if (!target){ this.next(); return; }
    target.scrollIntoView?.({block:'center', behavior: this.reduced()?'auto':'smooth'});
    const L = this.language==='ms' ? 'ms' : 'en';
    const txt = (v)=> typeof v==='string'? v : (v?.[L] ?? v?.en ?? '');
    this._prompt.innerHTML = `
      <div class="moci-guide-step">${this.i+1}/${this.steps.length}</div>
      <div class="moci-guide-title">${escapeHtml(txt(step.title))}</div>
      <div class="moci-guide-body">${escapeHtml(txt(step.body))}</div>
      <div class="moci-guide-row">
        ${this.i>0?'<button type="button" data-g="back">←</button>':''}
        <button type="button" data-g="next" class="primary">${L==='ms'?(this.i===this.steps.length-1?'Siap':'Seterusnya'):(this.i===this.steps.length-1?'Done':'Next')}</button>
        <button type="button" data-g="skip">${L==='ms'?'Langkau':'Skip'}</button>
      </div>`;
    this._prompt.querySelectorAll('button').forEach(b=>b.onclick = ()=>{
      const a=b.dataset.g; if(a==='next') this.next(); if(a==='back') this.back(); if(a==='skip') this.exit();
    });
    this._targetEl = target;
    this._ro?.observe(target);
    requestAnimationFrame(()=>this._layout());
    // re-layout while smooth scroll settles
    let n=0; const again=()=>{ this._layout(); if(++n<10 && this.active) setTimeout(again,80); }; setTimeout(again,90);
    this._startPulse();
    this.onStep?.(this.i, step);
  }
  _layout(){
    if (!this._overlay || !this._targetEl) return;
    const hostRect = this.host.getBoundingClientRect();
    const r = this._targetEl.getBoundingClientRect();
    const x = r.left-hostRect.left, y = r.top-hostRect.top, w = r.width, h = r.height;
    const pad = 6;
    // Dim via giant box-shadow around a transparent hole (same visual as native 70% overlay cut-out).
    Object.assign(this._dim.style, {left:(x-pad)+'px', top:(y-pad)+'px', width:w+'px', height:h+'px'});
    Object.assign(this._outline.style, {left:(x-pad)+'px', top:(y-pad)+'px', width:(w+pad*2)+'px', height:(h+pad*2)+'px'});
    // prompt near target, clamped inside host
    const pw = 280;
    let px = Math.min(Math.max(8, x), Math.max(8, hostRect.width-pw-8));
    let py = y+h+18; if (py > hostRect.height-190) py = Math.max(8, y-180);
    Object.assign(this._prompt.style, {left:px+'px', top:py+'px'});
  }
  _startPulse(){
    this._stopPulse();
    if (this.reduced()) return;
    const t0 = performance.now();
    const tick = (now)=>{ if(!this.active) return;
      const p = (((now-t0)/1800)%1+1)%1;
      const s = (1-Math.cos(p*2*Math.PI))*.5; // native mociGuideIntensity
      if (this._outline) this._outline.style.setProperty('--moci-pulse', s.toFixed(3));
      this._pulse = requestAnimationFrame(tick); };
    this._pulse = requestAnimationFrame(tick);
  }
  _stopPulse(){ if(this._pulse) cancelAnimationFrame(this._pulse); this._pulse=null; }
  reduced(){ return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  notifyEvent(name){
    const step = this.steps[this.i];
    if (this.active && step?.event && step.event===name) this.next();
  }
  next(){ if(!this.active) return;
    if (this.i >= this.steps.length-1) this._finish(); else { this.i++; this._show(); } }
  back(){ if(this.active && this.i>0){ this.i--; this._show(); } }
  replay(){ this.exit(true); this.start(); }
  _finish(){ this._teardown(); this.onDone?.(); }
  exit(silent=false){ this._teardown(); if(!silent) this.onExit?.(); }
  _teardown(){
    this.active = false; this._stopPulse();
    removeEventListener('resize', this._onResize); removeEventListener('scroll', this._onScroll, {capture:true}); removeEventListener('keydown', this._onKey);
    this._ro?.disconnect(); this._ro = null;
    this._overlay?.remove(); this._prompt?.remove();
    this._overlay = this._prompt = this._dim = this._outline = null; this._targetEl = null;
  }
  destroy(){ this._teardown(); }
}
function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
