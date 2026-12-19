// MOCI pose engine — direct port of MO-Scanner MociMotion.kt (MOCI-07 approved).
// Phase is 0..1 (seconds fraction of one animation cycle). Pure functions, testable in Node.

export const MOODS = ['WELCOME','IDLE','LISTENING','THINKING','EXPLAINING','POINTING','SUCCESS','HELPING','ERROR','RESTING'];

export const BASE_POSE = Object.freeze({
  lift:0, body:0, head:0, leftArm:22, rightArm:-22, leftElbow:12, rightElbow:-12,
  leftHand:0, rightHand:0, eyes:1, glow:.65, mouth:1,
});
const P = (o)=>({...BASE_POSE, ...o});
const mix = (a,b,t)=>a+(b-a)*t;

// Native pose table (MociMotion.kt mociPose). ERROR reuses HELPING arms with concerned eyes (see emotions).
export function mociPose(mood, phase, richness){
  const t = Math.min(1, Math.max(0, phase));
  const amp = Math.min(1, Math.max(0, richness));
  const wave = Math.sin(t*2*Math.PI)*amp;
  const dance = Math.sin(t*4*Math.PI)*amp;
  const lift = Math.sin(t*Math.PI)*amp;
  const blink = (t>=.38 && t<=.50 && amp>0) ? .12 : 1;
  switch(mood){
    case 'WELCOME': return P({lift:9*lift, body:4*wave, head:-6+wave*4, leftArm:57, leftElbow:8, rightArm:-122, rightElbow:-28+dance*15, rightHand:dance*27, eyes:blink, glow:.90});
    case 'IDLE': return P({lift:4*lift, body:2*wave, head:wave*4, leftHand:wave*8, rightHand:-wave*6, eyes:blink});
    case 'LISTENING': return P({lift:3*lift, body:-5, head:13+2*wave, rightElbow:-20, eyes:1.08, glow:.85});
    case 'THINKING': return P({lift:3*lift, body:4, head:-12+4*wave, rightArm:-57, rightElbow:-74, rightHand:14*wave, eyes:.78, glow:.85});
    case 'EXPLAINING': return P({lift:4*lift, body:5*wave, head:-5*wave, leftArm:49+13*wave, rightArm:-49+13*wave, leftElbow:22+14*wave, rightElbow:-22+14*wave, leftHand:18*dance, rightHand:-18*dance, eyes:blink, glow:.89, mouth:1+.36*Math.sin(t*10*Math.PI)*amp});
    case 'POINTING': return P({lift:2*lift, body:7, head:8, rightArm:-84, rightElbow:-8, rightHand:-6+5*wave, glow:.92});
    case 'SUCCESS': return P({lift:8*lift, body:9*dance, head:-8*wave, leftArm:108+24*dance, rightArm:-108-24*dance, leftElbow:26, rightElbow:-24, leftHand:wave*22, rightHand:-wave*25, eyes:.92, glow:1});
    case 'HELPING':
    case 'ERROR': return P({lift:3*lift, body:-4, head:-10+4*wave, leftArm:42, leftElbow:34, leftHand:wave*15, eyes:.88, glow:.79});
    case 'RESTING': return P({lift:-2, body:-3, head:8, leftArm:17, rightArm:-17, eyes:.12, glow:.35});
    default: return P({eyes:blink});
  }
}

export function poseToward(a, b, t){
  const out = {};
  for (const k of Object.keys(BASE_POSE)) out[k] = mix(a[k] ?? BASE_POSE[k], b[k] ?? BASE_POSE[k], t);
  return out;
}

// Native cycle lengths (MociCharacter.kt): IDLE 1450ms + 4200–6800ms pause; others 1250ms; blend 240ms.
export const POSE_BLEND_MS = 240;
export const CYCLE_MS = (mood)=> mood==='IDLE' ? 1450 : 1250;
export const IDLE_PAUSE_MS = 5200; // mid of native 4200 (cinematic) / 6800 (performance)
