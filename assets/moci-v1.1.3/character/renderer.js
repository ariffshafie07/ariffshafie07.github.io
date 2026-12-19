// MOCI character renderer — Canvas port of MO-Scanner MociCharacter.kt.
// Approved plates (moci_head/body/arm/hand/hover.webp, 224px) + native face drawing.
// 200x200 unit space, same coordinates as Android. No game engine. RAF pauses when hidden.

import { mociPose, poseToward, CYCLE_MS, IDLE_PAUSE_MS, POSE_BLEND_MS } from './pose.js';
import { emotionPose, moodForEmotion, ANIMATIONS } from '../emotions/emotions.js';

const CYAN = '#63efff', PURPLE = '#995cf6';

function loadImg(src){ return new Promise((res, rej)=>{ const i = new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; }); }

export class MociRenderer {
  constructor(canvas, { assetsBase='assets/', accent=null, reducedMotion=false } = {}){
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.accent = accent || CYAN;
    this.reduced = reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.richness = this.reduced ? 0 : 1;
    this.mood = 'IDLE'; this.emotion = 'neutral';
    this.phase = 0; this.blend = 1; this.fromPose = null; this.fromMood = 'IDLE';
    this.cycleStart = performance.now(); this.pausedPhase = false;
    this.size = 248; this.compact = 0; this.compactTarget = 0;
    this.gaze = {x:0, y:0}; this.gazeTarget = {x:0,y:0};
    this.particles = []; this.raf = null; this.running = false;
    this.onFrame = null; this._lastT = 0; this._frames = 0; this._fpsT = performance.now(); this.fps = 0; this.frameMs = 0;
    this._holdTimer = null; this._resumeMood = null; this._visible = true;
    this.assetsBase = assetsBase;
    this.ready = Promise.all(['head','body','arm','hand','hover'].map(async k=>{
      this[k] = await loadImg(assetsBase + `moci_${k}.webp`);
    }));
    this._io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(es=>{ this._visible = es[0].isIntersecting; if(this._visible) this.start(); else this.stop(); }, {threshold:.05})
      : null;
    document.addEventListener('visibilitychange', this._onVis = ()=>{
      if (document.hidden) this.stop(); else if (this._visible) this.start();
    });
  }
  attach(){ this._io?.observe(this.canvas); }
  setSize(px){ this.size = Math.max(32, px|0);
    const dpr = Math.min(2, devicePixelRatio||1);
    this.canvas.width = this.size*dpr; this.canvas.height = this.size*dpr;
    this.canvas.style.width = this.size+'px'; this.canvas.style.height = this.size+'px';
    this.dpr = dpr;
  }
  setMood(mood, {instant=false}={}){
    const now = performance.now();
    this.fromPose = this._rawPose(now); this.fromMood = this.mood;
    this.mood = mood; this.cycleStart = now; this.phase = 0;
    this.blend = instant || this.reduced ? 1 : 0; this._blendStart = now;
  }
  setEmotion(emotion){
    this.emotion = emotion;
    const m = moodForEmotion(emotion);
    if (m !== this.mood) this.setMood(m);
  }
  playAnimation(name){
    const a = ANIMATIONS[name]; if(!a) return false;
    if (!this._resumeMood) this._resumeMood = this.mood;
    this.setMood(a.mood);
    if (a.particles) this.burst(a.particles);
    clearTimeout(this._holdTimer);
    if (!a.loop && a.hold) this._holdTimer = setTimeout(()=>{
      this.setMood(this._resumeMood || 'IDLE'); this._resumeMood = null;
    }, a.hold);
    return true;
  }
  setGaze(nx, ny){ // -1..1 relative to character centre
    this.gazeTarget.x = Math.max(-1, Math.min(1, nx));
    this.gazeTarget.y = Math.max(-1, Math.min(1, ny));
  }
  burst(n=10){
    const c = this.accent;
    for (let i=0;i<Math.min(n,24);i++){
      const a = Math.random()*Math.PI*2, sp = .4+Math.random()*1.1;
      this.particles.push({x:100+Math.cos(a)*18, y:96+Math.sin(a)*14, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp-.3,
        life:1, dec:.008+Math.random()*.02, r:1.4+Math.random()*2.2, c: Math.random()<.5?c:(Math.random()<.5?CYAN:PURPLE)});
    }
  }
  _rawPose(now){
    const t = CYCLE_MS(this.mood);
    let ph = ((now - this.cycleStart) % (t + (this.mood==='IDLE' ? IDLE_PAUSE_MS : 0))) / t;
    if (this.mood==='IDLE' && ph>1) ph = 1; // pause holds last pose, native snaps phase; visually calm
    this.phase = Math.min(1, ph);
    const blendT = this.blend>=1 ? 1 : Math.min(1, (now-(this._blendStart||now))/POSE_BLEND_MS);
    this.blend = blendT;
    const cur = mociPose(this.mood, this.phase, this.richness);
    const mixed = (this.fromPose && blendT<1) ? poseToward(this.fromPose, cur, blendT) : cur;
    return emotionPose(this.emotion, mixed);
  }
  start(){ if(this.running) return; this.running = true; this._lastT = performance.now();
    const tick = (now)=>{ if(!this.running) return;
      const t0 = performance.now(); this.draw(now);
      this.frameMs = this.frameMs*.9 + (performance.now()-t0)*.1;
      this._frames++; if(now-this._fpsT>=1000){ this.fps=this._frames; this._frames=0; this._fpsT=now; }
      this.onFrame?.(); this.raf = requestAnimationFrame(tick); };
    this.raf = requestAnimationFrame(tick); }
  stop(){ this.running = false; cancelAnimationFrame(this.raf); }
  destroy(){ this.stop(); clearTimeout(this._holdTimer); this._io?.disconnect();
    document.removeEventListener('visibilitychange', this._onVis); }

  _plate(img, cx, cy, edge){
    if(!img) return; const ctx=this.ctx;
    ctx.drawImage(img, (cx-edge/2), (cy-edge/2), edge, edge);
  }
  _limb(shoulderX, shoulderY, angle, elbow, wrist, mirror){
    const ctx=this.ctx;
    ctx.fillStyle='#9289b1'; ctx.beginPath(); ctx.arc(shoulderX, shoulderY, 6, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(shoulderX, shoulderY); ctx.rotate((angle+elbow*.31)*Math.PI/180);
    this._plate(this.arm, 0, 12, 32);
    ctx.translate(0,23); ctx.rotate((wrist+elbow*.35)*Math.PI/180);
    ctx.scale(mirror?-1:1, -1);
    this._plate(this.hand, 0, -5, 24);
    ctx.restore();
  }
  _face(cx, cy, edge, pose){
    const ctx=this.ctx;
    this._plate(this.head, cx, cy, edge);
    const eyeW = edge*.151, gx = this.gaze.x*edge*.028, gy = this.gaze.y*edge*.02;
    for (const side of [-1,1]){
      const wink = (side>0 && this.mood==='SUCCESS' && pose.rightHand>14) ? .17 : 1;
      const h = Math.max(1.2, edge*.172*pose.eyes*wink);
      const ex = cx + edge*.140*side + gx, ey = cy + edge*.016 + gy;
      const x = ex-eyeW/2, y = ey-h/2;
      const glowR = eyeW*.74;
      let g = ctx.createRadialGradient(ex,ey,0,ex,ey,glowR);
      g.addColorStop(0, hexA(this.accent==CYAN?CYAN:this.accent, .27*pose.glow)); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(ex,ey,glowR,0,7); ctx.fill();
      g = ctx.createLinearGradient(0,y,0,y+h);
      g.addColorStop(0,'#16caf5'); g.addColorStop(.55,'#16f4f1'); g.addColorStop(1,'#d5fff8');
      ctx.fillStyle=g; roundRect(ctx,x,y,eyeW,h,h*.42); ctx.fill();
      if (pose.eyes>.4 && wink>.5){
        const pw=eyeW*.64, ph=h*.80, px=x+eyeW*.23, py=y+h*.045;
        g=ctx.createLinearGradient(0,py,0,py+ph);
        g.addColorStop(0,'#06152c'); g.addColorStop(.55,'#124563'); g.addColorStop(1,'#00d9ef');
        ctx.fillStyle=g; roundRect(ctx,px,py,pw,ph,ph*.42); ctx.fill();
        ctx.fillStyle='#f9ffff'; ctx.beginPath(); ctx.arc(px+pw*.39, py+ph*.19, eyeW*.112,0,7); ctx.fill();
        ctx.fillStyle='#e3fbff'; ctx.beginPath(); ctx.arc(px+pw*.53, py+ph*.27, eyeW*.034,0,7); ctx.fill();
      }
      // brow arc (native: arc 200deg, sweep 138deg)
      ctx.strokeStyle='#63efff'; ctx.globalAlpha=.94; ctx.lineWidth=edge*.013; ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(cx+edge*.140*side-gx*.4, cy-edge*.121+ (edge*.080/2) + edge*.04, eyeW*.43, Math.PI*200/180, Math.PI*(200+138)/180); ctx.stroke();
      ctx.globalAlpha=1;
      ctx.fillStyle='#f79af4';
      for (const co of [.194,.219]){
        roundRect(ctx, cx+edge*(co*side-.009), cy+edge*.100, edge*.018, edge*.017, edge*.005); ctx.fill();
      }
    }
    if (this.mood!=='RESTING'){
      const mx=cx, my=cy+edge*.094, hw=edge*.050, mh=edge*.066*pose.mouth;
      const g=ctx.createLinearGradient(0,my-mh*.12,0,my+mh*.87);
      g.addColorStop(0,'#973c6d'); g.addColorStop(.55,'#ed7caa'); g.addColorStop(1,'#ffb2d9');
      ctx.fillStyle=g; ctx.beginPath();
      ctx.moveTo(mx-hw,my);
      ctx.bezierCurveTo(mx-hw*.96,my-mh*.15,mx+hw*.98,my+mh*.22,mx+hw,my-mh*.09);
      ctx.bezierCurveTo(mx+hw*.96,my+mh,mx-hw*.90,my+mh,mx-hw,my);
      ctx.closePath(); ctx.fill();
    }
  }
  draw(now){
    const ctx=this.ctx, S=this.size, dpr=this.dpr||1;
    ctx.setTransform(dpr*S/200,0,0,dpr*S/200,0,0);
    ctx.clearRect(0,0,200,200);
    // gaze smoothing + compact (minimize) smoothing
    this.gaze.x += (this.gazeTarget.x-this.gaze.x)*.12;
    this.gaze.y += (this.gazeTarget.y-this.gaze.y)*.12;
    this.compact += (this.compactTarget-this.compact)*.18;
    const pose=this._rawPose(now);
    const full=1-this.compact;
    if (full>.01){
      ctx.save(); ctx.translate(100,94); ctx.scale(full,full); ctx.translate(-100,-94);
      ctx.fillStyle='rgba(153,92,246,.24)';
      ctx.beginPath(); ctx.ellipse(100,174,39,4,0,0,7); ctx.fill();
      let g=ctx.createRadialGradient(100,157-pose.lift,0,100,157-pose.lift,43);
      g.addColorStop(0,`rgba(99,239,255,${.22*pose.glow})`); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(100,157-pose.lift,43,0,7); ctx.fill();
      ctx.translate(0,-pose.lift);
      // native: rotate(body, 100,112) { rotate(-body*.65, 100,147) { hover } limbs body }
      ctx.save(); ctx.translate(100,112); ctx.rotate(pose.body*Math.PI/180); ctx.translate(-100,-112);
      ctx.save(); ctx.translate(100,147); ctx.rotate(-pose.body*.65*Math.PI/180); ctx.translate(-100,-147);
      this._plate(this.hover,100,158,23); ctx.restore();
      this._limb(70,117,pose.leftArm,pose.leftElbow,pose.leftHand,false);
      this._limb(130,117,pose.rightArm,pose.rightElbow,pose.rightHand,true);
      this._plate(this.body,100,129,76);
      ctx.restore();
      ctx.restore();
    }
    const headCy = 62 + (100-62)*this.compact - pose.lift*full;
    const headEdge = 134 + (176-134)*this.compact;
    ctx.save(); ctx.translate(100,headCy); ctx.rotate(pose.head*Math.PI/180); ctx.translate(-100,-headCy);
    this._face(100,headCy,headEdge,pose);
    ctx.restore();
    // particles (capped)
    if (this.particles.length){
      ctx.save();
      this.particles = this.particles.filter(p=>p.life>0);
      for (const p of this.particles.slice(0,24)){
        p.x+=p.vx; p.y+=p.vy; p.vy+=.012; p.life-=p.dec;
        ctx.globalAlpha=Math.max(0,p.life); ctx.fillStyle=p.c;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,7); ctx.fill();
      }
      ctx.restore();
    }
  }
}
function roundRect(ctx,x,y,w,h,r){ r=Math.min(r,w/2,h/2); ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function hexA(hex,a){ const n=parseInt(hex.slice(1),16);
  return `rgba(${n>>16&255},${n>>8&255},${n&255},${Math.max(0,Math.min(1,a))})`; }
