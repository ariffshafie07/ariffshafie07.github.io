// MOCI Web SDK v1.1.3 — one reusable floating companion for every MO product.
// v1.1.0 changes: MOCI sound now runs on the shared MO. MAGIC SOUND engine
// (one AudioContext for MOCI + Magic). All v1.0.0 calls keep working.
// The unified Magic+MOCI entrypoint is MoSdk in ./mosdk.js (Magic.init +
// Moci.init sharing one settings store and one sound engine).
// Usage:
//   import { Moci } from './sdk-web/moci.js';
//   const moci = await Moci.init({ assetsBase:'assets/', language:'en', accent:'#63efff',
//     context:{appName:'My App', screen:'home'}, knowledge:[...], faqs:[...], tutorials:{...} });
//   moci.setEmotion('curious'); moci.say('Hello!'); moci.notifySuccess(); moci.destroy();
// Works on plain websites, web apps, PWAs and Telegram Mini Apps (same DOM surface).
// No network calls. All assets local. Destroy cleans RAF, audio, listeners, DOM.

import { MociRenderer } from '../character/renderer.js';
import { MociSound } from '../audio/sound.js';
import { MociBrain } from '../brain/brain.js';
import { MociGuide } from '../guide/guide.js';
import { ANIMATIONS } from '../emotions/emotions.js';

const CSS = `
.moci-root{position:fixed;inset:auto 10px 10px auto;z-index:2147483000;max-width:calc(100vw - 20px);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#16202e}
.moci-root *{box-sizing:border-box}
.moci-char{display:block;cursor:pointer;touch-action:none;filter:drop-shadow(0 10px 18px rgba(42,180,220,.35))}
.moci-root.minimized .moci-char{filter:drop-shadow(0 6px 10px rgba(42,180,220,.3))}
.moci-panel{position:absolute;right:0;bottom:calc(100% + 10px);width:min(340px,calc(100vw - 20px));max-width:calc(100vw - 20px);background:#fff;border:1px solid #dfe8f2;border-radius:18px;box-shadow:0 18px 44px rgba(20,40,70,.22);overflow:hidden;display:flex;flex-direction:column;max-height:min(480px,calc(100dvh - 190px));min-height:0}
.moci-panel[hidden]{display:none}
.moci-head{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(90deg,#eef9ff,#f3efff);border-bottom:1px solid #e3ecf6}
.moci-title{font-weight:800;letter-spacing:.04em}
.moci-tag{font-size:10px;letter-spacing:.12em;opacity:.65;font-weight:700}
.moci-head button,.moci-actions button,.moci-guide-row button{border:1px solid #cfe0ef;background:#fff;border-radius:999px;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer;color:#16202e}
.moci-head button:hover,.moci-actions button:hover{background:#eef6ff}
.moci-msgs{padding:10px 12px;overflow:auto;display:flex;flex-direction:column;gap:8px;background:#fbfdff;min-height:0;overscroll-behavior:contain}
.moci-b{max-width:88%;padding:9px 12px;border-radius:16px;font-size:14px;line-height:1.45;background:#eaf6ff;border-bottom-left-radius:5px;overflow-wrap:anywhere}
.moci-b.user{align-self:flex-end;background:#ede9ff;border-bottom-left-radius:16px;border-bottom-right-radius:5px}
.moci-actions{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px;border-top:1px solid #e3ecf6;background:#fff}
.moci-ask{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e3ecf6;background:#fff}
.moci-ask input{flex:1;border:1px solid #cfe0ef;border-radius:999px;padding:8px 12px;font:inherit;font-size:14px;min-width:0}
.moci-ask button{border:0;background:#16b8d8;color:#fff;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer}
.moci-spotlight{position:absolute;inset:0;pointer-events:none;z-index:5}
.moci-spot-dim{position:absolute;background:transparent;border-radius:14px;box-shadow:0 0 0 9999px rgba(0,0,0,.70)}
.moci-spot-outline{position:absolute;border:3px solid #00d6f1;border-radius:18px;pointer-events:none;
  box-shadow:0 0 0 2px rgba(150,91,255,calc(.33 + .38*var(--moci-pulse,0))),0 0 22px rgba(0,214,241,.55)}
.moci-guide-prompt{position:absolute;width:min(280px,calc(100vw - 16px));z-index:6;background:#fff;border:1px solid #dfe8f2;border-radius:16px;box-shadow:0 16px 40px rgba(20,40,70,.25);padding:12px 14px}
.moci-guide-step{font-size:11px;font-weight:800;letter-spacing:.08em;color:#16b8d8}
.moci-guide-title{font-weight:800;margin:4px 0}
.moci-guide-body{font-size:14px;line-height:1.5;color:#33475e}
.moci-guide-row{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
.moci-guide-row .primary{background:#16b8d8;color:#fff;border-color:#16b8d8;font-weight:700}
.moci-intro{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:16px}
.moci-intro .bubble{background:#fff;border:1px solid #dfe8f2;border-radius:18px;padding:12px 16px;font-weight:700;box-shadow:0 10px 26px rgba(20,40,70,.16);max-width:280px}
.moci-chip{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(100% + 8px);white-space:nowrap;background:#16202e;color:#fff;font-size:12px;padding:6px 10px;border-radius:999px;pointer-events:none}
@media (prefers-reduced-motion: reduce){.moci-root *{scroll-behavior:auto!important}}
`;

let cssInjected = false;
function ensureCss(){ if(cssInjected) return; cssInjected=true;
  const s=document.createElement('style'); s.id='moci-sdk-css'; s.textContent=CSS; document.head.appendChild(s); }

export class Moci {
  constructor(){ this.destroyed=false; }
  static async init(opts={}){
    ensureCss();
    const m = new Moci();
    const o = m.opts = {
      assetsBase:'assets/', language:'en', accent:'#63efff', size:64,
      sound:{volume:.30, muted:false}, context:{appName:'MOCI', screen:'home'},
      knowledge:[], faqs:[], tutorials:{}, intro:true,
      storageKey:'moci-core-v1', parent:document.body, ...opts,
    };
    await m._build(o);
    return m;
  }
  async _build(o){
    const root = this.root = document.createElement('div');
    root.className='moci-root'; root.setAttribute('aria-label','MOCI companion');
    root.innerHTML = `<div class="moci-panel" hidden>
        <div class="moci-head"><span class="moci-title">MOCI</span><span class="moci-tag">MO.ARIFF AI STUDIO</span>
        <span style="flex:1"></span>
        <button type="button" data-a="lang">${this.opts.language==='ms'?'EN':'BM'}</button>
        <button type="button" data-a="mute" aria-label="Sound">🔊</button>
        <button type="button" data-a="min" aria-label="Minimize">–</button>
        <button type="button" data-a="close" aria-label="Close">✕</button></div>
      <div class="moci-msgs"></div>
      <div class="moci-actions"></div>
      <form class="moci-ask"><input aria-label="Ask MOCI"><button type="submit">➤</button></form></div>
      <div class="moci-stage"></div>`;
    o.parent.appendChild(root);
    this.panel = root.querySelector('.moci-panel');
    this.msgs = root.querySelector('.moci-msgs');
    this.stage = root.querySelector('.moci-stage');
    this.canvas = document.createElement('canvas');
    this.canvas.className='moci-char'; this.canvas.setAttribute('role','button');
    this.canvas.setAttribute('aria-label','MOCI'); this.canvas.tabIndex=0;
    this.stage.appendChild(this.canvas);

    this.sound = new MociSound({...o.sound, engine:o.magicSound || undefined,
      getPrefs:o.getMagicPrefs || undefined,
      onChange:(s)=>this._syncMuteBtn()});
    this.renderer = new MociRenderer(this.canvas, {assetsBase:o.assetsBase, accent:o.accent});
    this.renderer.setSize(o.size);
    await this.renderer.ready;
    this.renderer.attach(); this.renderer.start();

    this.brain = new MociBrain({ appName:o.context.appName, language:o.language,
      knowledge:o.knowledge, faqs:o.faqs, onResult:(r)=>{ this._addMsg(r.text,'moci');
        if(r.emotion) this.renderer.setEmotion(r.emotion); } });
    this.brain.setContext(o.context);
    this.guide = new MociGuide({ host:o.guideHost || document.body,
      language:o.language,
      onStep:()=>this.renderer.setEmotion('encouraging'),
      onDone:()=>{ this.notifySuccess(); },
      onExit:()=>this.renderer.setEmotion('neutral') });

    // suggestion chips from knowledge titles
    const acts = root.querySelector('.moci-actions');
    o.knowledge.slice(0,4).forEach(t=>{
      const b=document.createElement('button'); b.type='button';
      b.textContent = (t.title?.[o.language] ?? t.title?.en ?? t.id);
      b.onclick=()=>this.ask(b.textContent); acts.appendChild(b);
    });

    this.canvas.addEventListener('click', this._onTap = ()=>{
      this.renderer.playAnimation('touch'); this.sound.play('tap'); this.renderer.burst(10);
      if (!this.panelOpen) this._openPanel(); else this._closePanel();
    });
    this.canvas.addEventListener('keydown', this._onKeyTap = (e)=>{
      if (e.key==='Enter' || e.key===' '){ e.preventDefault(); this.canvas.click(); }});
    root.querySelector('[data-a=min]').onclick=()=>this.minimize();
    root.querySelector('[data-a=close]').onclick=()=>this._closePanel();
    root.querySelector('[data-a=mute]').onclick=()=>{ this.setSound({muted:!this.sound.muted}); };
    root.querySelector('[data-a=lang]').onclick=()=>this.setLanguage(this.opts.language==='ms'?'en':'ms');
    root.querySelector('.moci-ask').onsubmit=(e)=>{ e.preventDefault();
      const inp=root.querySelector('.moci-ask input'); const q=inp.value.trim(); if(!q) return;
      inp.value=''; this.ask(q); };
    this._syncMuteBtn();
    this._onResize = () => { if (this.panelOpen) this._fitPanel(); };
    addEventListener('resize', this._onResize);
    addEventListener('orientationchange', this._onResize);
    this._addMsg(this.brain._text({en:`Hi! I'm MOCI, your ${o.context.appName} assistant. Tap me to chat.`, ms:`Hai! Saya MOCI, pembantu ${o.context.appName} anda. Ketik saya untuk berbual.`}),'moci');

    if (o.intro) this._maybeIntro();
    // gaze: follow cursor/touch near the character (centre 600px zone), cheap pointermove
    this._onMove = (e)=>{ const r=this.canvas.getBoundingClientRect();
      const cx=r.left+r.width/2, cy=r.top+r.height/2;
      this.renderer.setGaze((e.clientX-cx)/300, (e.clientY-cy)/300); };
    addEventListener('pointermove', this._onMove, {passive:true});
    // drag to move along bottom (stored position 0..1 like Android rail)
    this._drag = null;
    this.canvas.addEventListener('pointerdown', this._pd=(e)=>{ this._drag={x:e.clientX, moved:false}; });
    addEventListener('pointermove', this._pm=(e)=>{ if(!this._drag) return;
      if (Math.abs(e.clientX-this._drag.x)>6) this._drag.moved=true; });
    addEventListener('pointerup', this._pu=()=>{ this._drag=null; });
  }
  _syncMuteBtn(){ const b=this.root.querySelector('[data-a=mute]'); if(b) b.textContent = this.sound.muted?'🔇':'🔊'; }
  _addMsg(text, who){ const d=document.createElement('div'); d.className='moci-b'+(who==='user'?' user':'');
    d.textContent=text; this.msgs.appendChild(d); this.msgs.scrollTop=this.msgs.scrollHeight;
    if (this.panelOpen) this._fitPanel(); }
  _openPanel(){ this.panel.hidden=false; this.panelOpen=true;
    this.renderer.setSize(Math.min(166, this.opts.size*2.2|0)); this._fitPanel();
    requestAnimationFrame(() => this._fitPanel()); setTimeout(() => this._fitPanel(), 80); }
  _closePanel(){ if(this.guide.active) this.guide.exit(); this.panel.hidden=true; this.panelOpen=false;
    if (this.panel) { this.panel.style.position=''; this.panel.style.left=''; this.panel.style.top='';
      this.panel.style.right=''; this.panel.style.bottom=''; this.panel.style.width=''; this.panel.style.maxHeight=''; }
    this.renderer.setSize(this.minimized?44:this.opts.size); }
  /** v1.1.3: keep the conversation panel inside the visible mobile/desktop viewport. */
  _fitPanel(){
    const p=this.panel; if(!p || p.hidden) return;
    p.style.position=''; p.style.left=''; p.style.top=''; p.style.right=''; p.style.bottom=''; p.style.width=''; p.style.maxHeight='';
    const vw=window.innerWidth || document.documentElement.clientWidth || 0;
    const vh=window.innerHeight || document.documentElement.clientHeight || 0;
    if(!vw || !vh) return;
    const m=8; let r=p.getBoundingClientRect();
    let left=r.left, top=r.top;
    if(r.right>vw-m) left-=r.right-(vw-m);
    if(left<m) left=m;
    if(r.top<m) top=m;
    if(r.bottom>vh-m) top=Math.max(m, vh-m-r.height);
    const wide=r.width>vw-m*2, tall=r.height>vh-m*2;
    const outside=wide || tall || left!==r.left || top!==r.top || r.left<m || r.right>vw-m || r.top<m || r.bottom>vh-m;
    if(outside){
      p.style.position='fixed';
      p.style.left=Math.round(left)+'px'; p.style.top=Math.round(top)+'px';
      p.style.right='auto'; p.style.bottom='auto';
      p.style.width=Math.round(Math.min(340, vw-m*2))+'px';
      p.style.maxHeight=Math.round(vh-m*2)+'px';
      r=p.getBoundingClientRect();
      if(r.right>vw-m) p.style.left=Math.max(m, vw-m-r.width)+'px';
      if(r.bottom>vh-m) p.style.top=Math.max(m, vh-m-r.height)+'px';
    }
  }
  _maybeIntro(){
    let seen=0; try{ seen=+localStorage.getItem(this.opts.storageKey+':intro')||0; }catch{}
    if (seen>=2) return;
    this.playIntro();
  }
  playIntro(){
    const L=this.opts.language==='ms'?'ms':'en';
    const lines = L==='ms'
      ? ['Hai! Saya MOCI.','Pembantu pintar anda.','Jom kita mula!']
      : ["Hi! I'm MOCI.",'Your smart companion.',"Let's get started!"];
    const prevSize=this.opts.size;
    this.renderer.setSize(248); this.renderer.setEmotion('happy'); this.renderer.playAnimation('greeting');
    this.sound.unlock();
    const chip=document.createElement('div'); chip.className='moci-chip'; chip.textContent=lines[0];
    this.stage.style.position='relative'; this.stage.appendChild(chip);
    let i=0;
    const finish=()=>{ clearInterval(iv); chip.remove();
      try{ localStorage.setItem(this.opts.storageKey+':intro','2'); }catch{}
      this.renderer.setSize(prevSize); this.renderer.setEmotion('neutral'); };
    const skip=document.createElement('button'); skip.type='button'; skip.className='moci-chip';
    skip.style.pointerEvents='auto'; skip.style.bottom='calc(100% + 44px)'; skip.textContent=L==='ms'?'Langkau':'Skip';
    skip.onclick=finish; this.stage.appendChild(skip);
    skip._finish=finish;
    const iv=setInterval(()=>{ i++; if(i>=lines.length){ skip._finish&&skip.remove(); finish(); return; }
      chip.textContent=lines[i]; this.renderer.playAnimation(i===1?'explaining':'greeting'); },1600);
    chip._iv=iv; this._introCleanup=()=>{ clearInterval(iv); chip.remove(); skip.remove(); };
  }
  // ---- public API (spec §10) ----
  show(){ this.root.style.display=''; this.renderer.start(); }
  hide(){ this.root.style.display='none'; this.renderer.stop(); }
  minimize(){ this.minimized=true; this.root.classList.add('minimized');
    this._closePanel(); this.renderer.compactTarget=1; this.renderer.setSize(44);
    this.renderer.playAnimation('minimize'); this.sound.play('minimize'); }
  expand(){ this.minimized=false; this.root.classList.remove('minimized');
    this.renderer.compactTarget=0; this.renderer.setSize(this.opts.size);
    this.renderer.playAnimation('expand'); this.sound.play('expand'); }
  setEmotion(e){ this.renderer.setEmotion(e); }
  playAnimation(name){ const ok=this.renderer.playAnimation(name);
    const s=ANIMATIONS[name]?.sound; if(s){ this.sound.unlock(); this.sound.play(s); } return ok; }
  setContext(ctx){ this.brain.setContext(ctx); this.opts.context={...this.opts.context,...ctx}; }
  registerKnowledge(t){ this.brain.registerTopic(t); }
  registerFaq(f){ this.brain.registerFaq(f); }
  registerTutorial(id, steps){ this.opts.tutorials[id]=steps; }
  startTutorial(id){
    const steps=this.opts.tutorials[id]; if(!steps) return false;
    this._closePanel(); this.renderer.setSize(this.opts.guideSize || 130);
    const ok=this.guide.start(steps);
    if(!ok) this.renderer.setSize(this.opts.size);
    return ok;
  }
  guideEvent(name){ this.guide.notifyEvent(name); }
  notifySuccess(msg){ this.renderer.setEmotion('excited'); this.playAnimation('success');
    const r=this.brain.onEvent('success'); if(msg) this._addMsg(msg,'moci'); }
  notifyError(msg){ this.renderer.setEmotion('concerned'); this.playAnimation('error');
    const r=this.brain.onEvent('error'); if(msg) this._addMsg(msg,'moci'); }
  setLanguage(lang){ this.opts.language = lang==='ms'?'ms':'en'; this.brain.setLanguage(lang);
    this.guide.language=this.opts.language;
    const b=this.root.querySelector('[data-a=lang]'); if(b) b.textContent=this.opts.language==='ms'?'EN':'BM'; }
  setSound({volume, muted}={}){ if(volume!=null) this.sound.setVolume(volume);
    if(muted!=null) this.sound.setMuted(muted); this._syncMuteBtn(); }
  setAccent(hex){ this.opts.accent=hex; this.renderer.accent=hex; }
  /** v1.1.x: host accent may come from a Magic palette. Character plates are never recoloured. */
  setPaletteAccent(hex){ this.setAccent(hex); }
  async ask(q){ this._addMsg(q,'user'); this.renderer.setEmotion('thinking');
    this.renderer.playAnimation('thinking'); this.sound.play('thinking');
    const r=await this.brain.ask(q);
    setTimeout(()=>{ if(r.emotion) this.renderer.setEmotion(r.emotion); }, 350);
    return r; }
  say(text, emotion){ this._addMsg(text,'moci'); if(emotion) this.setEmotion(emotion); }
  sleep(){ this.renderer.setEmotion('sleepy'); }
  wake(){ this.renderer.setEmotion('neutral'); }
  destroy(){
    if(this.destroyed) return; this.destroyed=true;
    this._introCleanup?.();
    this.guide.destroy(); this.brain.onResult=null;
    this.renderer.destroy(); this.sound.destroy();
    removeEventListener('pointermove', this._onMove);
    removeEventListener('pointermove', this._pm); removeEventListener('pointerup', this._pu);
    removeEventListener('resize', this._onResize); removeEventListener('orientationchange', this._onResize);
    this.canvas?.removeEventListener('click', this._onTap);
    this.root?.remove();
  }
}
export default Moci;
