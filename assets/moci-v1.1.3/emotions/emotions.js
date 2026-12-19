// MOCI emotion engine — 11 owner-required emotions mapped onto the 9 native Android moods.
// Each emotion: native mood + eye/mouth scale + extra head tilt + glow delta. Character stays recognisable.

export const EMOTIONS = {
  neutral:    { mood:'IDLE',       eye:1,    mouth:1,   tilt:0,  glow:0 },
  happy:      { mood:'HELPING',    eye:1.02, mouth:1.25,tilt:-3, glow:.05 },
  excited:    { mood:'SUCCESS',    eye:1.08, mouth:1.4, tilt:-5, glow:.12 },
  curious:    { mood:'LISTENING',  eye:1.12, mouth:.85, tilt:6,  glow:.08 },
  thinking:   { mood:'THINKING',   eye:.9,   mouth:.8,  tilt:-4, glow:.05 },
  confused:   { mood:'THINKING',   eye:.85,  mouth:.7,  tilt:9,  glow:0 },
  concerned:  { mood:'ERROR',      eye:.92,  mouth:.65, tilt:4,  glow:-.08 },
  sleepy:     { mood:'RESTING',    eye:.7,   mouth:.8,  tilt:5,  glow:-.2 },
  proud:      { mood:'SUCCESS',    eye:.95,  mouth:1.15,tilt:-2, glow:.1 },
  surprised:  { mood:'WELCOME',    eye:1.25, mouth:1.3, tilt:-2, glow:.12 },
  encouraging:{ mood:'EXPLAINING', eye:1.02, mouth:1.2, tilt:-3, glow:.08 },
};

// Animation name -> {mood, sound, particles, holdMs}
export const ANIMATIONS = {
  idle:      { mood:'IDLE',       sound:null,      particles:0,  loop:true },
  greeting:  { mood:'WELCOME',    sound:'greeting',particles:8,  hold:2600 },
  attention: { mood:'LISTENING',  sound:null,      particles:0,  hold:1800 },
  touch:     { mood:'SUCCESS',    sound:'tap',     particles:10, hold:1200 },
  thinking:  { mood:'THINKING',   sound:'thinking',particles:0,  hold:2400 },
  explaining:{ mood:'EXPLAINING', sound:null,      particles:4,  hold:3200 },
  pointing:  { mood:'POINTING',   sound:null,      particles:0,  hold:2400 },
  success:   { mood:'SUCCESS',    sound:'success', particles:16, hold:2200 },
  error:     { mood:'ERROR',      sound:'error',   particles:0,  hold:2200 },
  sleep:     { mood:'RESTING',    sound:null,      particles:0,  loop:true },
  minimize:  { mood:'IDLE',       sound:'minimize',particles:4,  hold:900 },
  expand:    { mood:'WELCOME',    sound:'expand',  particles:6,  hold:1400 },
};

export function emotionPose(emotion, basePose){
  const e = EMOTIONS[emotion] || EMOTIONS.neutral;
  return {
    ...basePose,
    eyes: Math.max(.08, basePose.eyes * e.eye),
    mouth: Math.max(.3, basePose.mouth * e.mouth),
    head: basePose.head + e.tilt,
    glow: Math.min(1, Math.max(.1, basePose.glow + e.glow)),
  };
}
export function moodForEmotion(emotion){ return (EMOTIONS[emotion] || EMOTIONS.neutral).mood; }
