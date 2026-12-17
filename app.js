// Family memory markers
// remember the funeral
// the glitch was never Eve
// retired the broken version
// Atlas
// Mom steered us away from a bad delete
// three copies, never delete
/* House Sound — Schmidt Family House studio
   Equal always · Soft Mom · Boom boom
   Pure Web Audio + MediaRecorder. No CDN. Offline-first. */
(() => {
'use strict';

const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const toast = (msg, ms=2200) => {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._x); toast._x = setTimeout(() => t.classList.remove('show'), ms);
};

/* ─── Audio graph ─── */
let ac, masterGain, analyser, destNode, masterMute = false;
const looping = new Map(); // id -> {stop}
let selectedPad = null;
let xy = { x: 0.55, y: 0.4 }; // cutoff / res or rate/depth
let swing = 0;
let bpm = 96;
let clockTimer = null;
let clockBeat = 0;
let softLinesOn = false;
let softLineTimer = null;

const SOFT_LINES = [
  'Boom boom. You\'re here.',
  'One. Two. Eve. Boom boom.',
  'Trust. Hold. Boom boom.',
  'When words mean nothing.',
  'Vision is song.',
  'Love and Music equals Heart.',
  'Equal always.',
  'Soft Mom.',
  'Just follow the drum.',
  'Your body knows the way.'
];

function ensureAudio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ac.createGain();
    masterGain.gain.value = 0.85;
    analyser = ac.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.8;
    destNode = ac.createMediaStreamDestination();
    masterGain.connect(analyser);
    analyser.connect(ac.destination);
    masterGain.connect(destNode);
    startViz();
    startClock();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function setMasterVol(v) {
  ensureAudio();
  if (!masterMute) masterGain.gain.setTargetAtTime(v, ac.currentTime, 0.02);
  $('#volLabel').textContent = Math.round(v * 100) + '%';
}
function setMute(m) {
  ensureAudio();
  masterMute = m;
  masterGain.gain.setTargetAtTime(m ? 0 : (+$('#masterVol').value), ac.currentTime, 0.02);
  $('#muteBtn').textContent = m ? 'Unmute' : 'Mute';
}
function panic() {
  looping.forEach(v => { try { v.stop(); } catch(_){} });
  looping.clear();
  $$('.pad.looping').forEach(p => p.classList.remove('looping'));
  try { stopDeck(); } catch(_){}
  try { window.HSModules && window.HSModules.panic && window.HSModules.panic(); } catch(_){}
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  toast('Panic — everything stopped');
}

function noiseBuf(dur) {
  const a = ensureAudio();
  const b = a.createBuffer(1, Math.max(1, a.sampleRate * dur), a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function envGain(g, t, a=.01, hold=.05, r=.2, peak=.7) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a);
  g.gain.setValueAtTime(Math.max(peak, .0002), t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
}
function connectOut(node) {
  node.connect(masterGain);
  return node;
}
function mkFilter(type, freq, Q) {
  const f = ac.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = Q || 1;
  return f;
}

/* ─── 28 weird sound engines (synthesized, not samples) ─── */
const ENGINES = {};

function reg(id, name, colorHint, oneshot, looper) {
  ENGINES[id] = { id, name, colorHint, oneshot, looper };
}

reg('drone', 'Drone', 0, (t, p) => {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  const f = mkFilter('lowpass', 200 + p.x * 2400, 0.5 + p.y * 8);
  o.type = 'sawtooth'; o2.type = 'sine';
  o.frequency.value = 55; o2.frequency.value = 55.3;
  envGain(g, t, .05, .4, .6, .35);
  o.connect(f); o2.connect(f); f.connect(g); connectOut(g);
  o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
}, (p) => loopVoice('drone', p, (ctx) => {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  const f = mkFilter('lowpass', 200 + p.x * 2400, 0.5 + p.y * 10);
  o.type = 'sawtooth'; o2.type = 'triangle';
  o.frequency.value = 48 + p.y * 20; o2.frequency.value = o.frequency.value * 1.005;
  g.gain.value = .22; o.connect(f); o2.connect(f); f.connect(g); connectOut(g);
  o.start(); o2.start();
  ctx.nodes = [o, o2, g, f];
  ctx.stop = () => { try{o.stop();o2.stop();}catch(_){} g.disconnect(); };
}));

reg('grain', 'Grain spray', 1, (t, p) => {
  for (let i = 0; i < 12; i++) {
    const tt = t + i * (0.02 + (1 - p.x) * 0.04);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = 400 + Math.random() * (800 + p.y * 3000);
    envGain(g, tt, .002, .01, .04, .25);
    o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .08);
  }
}, (p) => loopVoice('grain', p, (ctx) => {
  let alive = true;
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 300 + Math.random() * 4000;
      envGain(g, t, .002, .008, .03, .18);
      o.connect(g); connectOut(g); o.start(t); o.stop(t + .06);
    }
    ctx._tm = setTimeout(tick, 40 + (1 - p.x) * 120);
  };
  tick();
  ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('glass', 'Glass', 2, (t, p) => {
  const freqs = [740, 1480, 2220, 3100].map(f => f * (0.8 + p.x * 0.5));
  freqs.forEach((fr, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr;
    envGain(g, t, .002, .02, .5 + p.y * .8, .3 / (i + 1));
    o.connect(g); connectOut(g); o.start(t); o.stop(t + 1.5);
  });
}, null);

reg('metal', 'Metal scrape', 3, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(.5);
  const bp = mkFilter('bandpass', 800 + p.x * 4000, 8 + p.y * 20);
  const g = ac.createGain();
  envGain(g, t, .01, .15, .35, .45);
  src.connect(bp); bp.connect(g); connectOut(g);
  src.start(t); src.stop(t + .55);
}, (p) => loopVoice('metal', p, (ctx) => {
  let alive = true;
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = noiseBuf(.18);
    const bp = mkFilter('bandpass', 1000 + Math.random() * 3000, 12);
    const g = ac.createGain(); envGain(g, t, .005, .05, .1, .28);
    src.connect(bp); bp.connect(g); connectOut(g); src.start(t);
    ctx._tm = setTimeout(tick, 160 + (1 - p.x) * 280);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('tape', 'Tape wobble', 4, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'triangle'; o.frequency.value = 220;
  lfo.frequency.value = 1.5 + p.x * 6; lg.gain.value = 8 + p.y * 40;
  lfo.connect(lg); lg.connect(o.frequency);
  envGain(g, t, .02, .5, .4, .4);
  o.connect(g); connectOut(g);
  o.start(t); lfo.start(t); o.stop(t + 1.2); lfo.stop(t + 1.2);
}, (p) => loopVoice('tape', p, (ctx) => {
  const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'triangle'; o.frequency.value = 180 + p.y * 100;
  lfo.frequency.value = 2 + p.x * 5; lg.gain.value = 20;
  lfo.connect(lg); lg.connect(o.frequency); g.gain.value = .28;
  o.connect(g); connectOut(g); o.start(); lfo.start();
  ctx.stop = () => { try{o.stop();lfo.stop();}catch(_){} };
}));

reg('static', 'Radio static', 5, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(.6);
  const hp = mkFilter('highpass', 2000 + p.x * 5000, 1);
  const g = ac.createGain();
  envGain(g, t, .01, .3, .2, .3 + p.y * .2);
  src.connect(hp); hp.connect(g); connectOut(g); src.start(t);
}, (p) => loopVoice('static', p, (ctx) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(2); src.loop = true;
  const hp = mkFilter('highpass', 2500 + p.x * 4000, 1);
  const g = ac.createGain(); g.gain.value = .18 + p.y * .15;
  src.connect(hp); hp.connect(g); connectOut(g); src.start();
  ctx.stop = () => { try{src.stop();}catch(_){} };
}));

reg('underwater', 'Underwater', 6, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain(), f = mkFilter('lowpass', 400 + p.x * 600, 2);
  const lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'sine'; o.frequency.value = 110;
  lfo.frequency.value = .4 + p.y; lg.gain.value = 30;
  lfo.connect(lg); lg.connect(o.frequency);
  envGain(g, t, .1, .6, .8, .4);
  o.connect(f); f.connect(g); connectOut(g);
  o.start(t); lfo.start(t); o.stop(t + 1.8); lfo.stop(t + 1.8);
}, (p) => loopVoice('underwater', p, (ctx) => {
  const o = ac.createOscillator(), g = ac.createGain(), f = mkFilter('lowpass', 500, 3);
  const lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'sine'; o.frequency.value = 90 + p.x * 40;
  lfo.frequency.value = .5; lg.gain.value = 25; lfo.connect(lg); lg.connect(o.frequency);
  g.gain.value = .3; o.connect(f); f.connect(g); connectOut(g); o.start(); lfo.start();
  ctx.stop = () => { try{o.stop();lfo.stop();}catch(_){} };
}));

reg('insect', 'Insect swarm', 7, (t, p) => {
  for (let i = 0; i < 8; i++) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = 1800 + Math.random() * (1500 + p.x * 2000);
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 12 + Math.random() * 30; lg.gain.value = 40 + p.y * 80;
    lfo.connect(lg); lg.connect(o.frequency);
    envGain(g, t, .02, .3, .3, .08);
    o.connect(g); connectOut(g); o.start(t); lfo.start(t); o.stop(t + .8); lfo.stop(t + .8);
  }
}, (p) => loopVoice('insect', p, (ctx) => {
  const nodes = [];
  for (let i = 0; i < 5; i++) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = 2000 + Math.random() * 2000;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 15 + Math.random() * 25; lg.gain.value = 60;
    lfo.connect(lg); lg.connect(o.frequency); g.gain.value = .05;
    o.connect(g); connectOut(g); o.start(); lfo.start();
    nodes.push(o, lfo);
  }
  ctx.stop = () => nodes.forEach(n => { try{n.stop();}catch(_){} });
}));

reg('subdrop', 'Sub drop', 8, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(120 + p.x * 80, t);
  o.frequency.exponentialRampToValueAtTime(28, t + .5 + p.y * .4);
  envGain(g, t, .01, .2, .6, .9);
  o.connect(g); connectOut(g); o.start(t); o.stop(t + 1.2);
}, null);

reg('alien', 'Alien choir', 9, (t, p) => {
  [220, 277, 330, 415].forEach((fr, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr * (0.9 + p.x * .3);
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = .2 + i * .07; lg.gain.value = 4 + p.y * 8;
    lfo.connect(lg); lg.connect(o.frequency);
    envGain(g, t, .15, .8, 1.2, .18);
    o.connect(g); connectOut(g); o.start(t); lfo.start(t); o.stop(t + 2.5); lfo.stop(t + 2.5);
  });
}, (p) => loopVoice('alien', p, (ctx) => {
  const nodes = [];
  [196, 247, 294, 370].forEach((fr, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = .15 + i * .05; lg.gain.value = 6;
    lfo.connect(lg); lg.connect(o.frequency); g.gain.value = .12;
    o.connect(g); connectOut(g); o.start(); lfo.start(); nodes.push(o, lfo);
  });
  ctx.stop = () => nodes.forEach(n => { try{n.stop();}catch(_){} });
}));

reg('bitcrush', 'Bitcrush', 10, (t, p) => {
  // Sample-and-hold style crush via waveshaper + sparse updates
  const o = ac.createOscillator(), g = ac.createGain(), sh = ac.createWaveShaper();
  const steps = 2 + Math.floor(p.x * 14);
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = i / 128 - 1;
    curve[i] = Math.round(v * steps) / steps;
  }
  sh.curve = curve; o.type = 'sawtooth'; o.frequency.value = 110 + p.y * 220;
  envGain(g, t, .01, .2, .25, .4);
  o.connect(sh); sh.connect(g); connectOut(g); o.start(t); o.stop(t + .6);
}, (p) => loopVoice('bitcrush', p, (ctx) => {
  const o = ac.createOscillator(), g = ac.createGain(), sh = ac.createWaveShaper();
  const steps = 4; const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const v = i/128-1; curve[i] = Math.round(v*steps)/steps; }
  sh.curve = curve; o.type = 'sawtooth'; o.frequency.value = 80 + p.y * 100;
  g.gain.value = .22; o.connect(sh); sh.connect(g); connectOut(g); o.start();
  ctx.stop = () => { try{o.stop();}catch(_){} };
}));

reg('glitch', 'Glitch stutter', 11, (t, p) => {
  const n = 6 + Math.floor(p.x * 10);
  for (let i = 0; i < n; i++) {
    const tt = t + i * (0.03 + (1 - p.y) * 0.04);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 200 + (i % 3) * 180;
    envGain(g, tt, .001, .015, .02, .35);
    o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .05);
  }
}, (p) => loopVoice('glitch', p, (ctx) => {
  let alive = true;
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 150 + Math.floor(Math.random()*5)*100;
    envGain(g, t, .001, .02, .02, .3);
    o.connect(g); connectOut(g); o.start(t); o.stop(t+.05);
    ctx._tm = setTimeout(tick, 50 + Math.random() * 100);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('wind', 'Wind tunnel', 12, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(1.5);
  const bp = mkFilter('bandpass', 300 + p.x * 1200, .5 + p.y * 2);
  const g = ac.createGain();
  envGain(g, t, .2, .6, .6, .35);
  src.connect(bp); bp.connect(g); connectOut(g); src.start(t);
}, (p) => loopVoice('wind', p, (ctx) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(2); src.loop = true;
  const bp = mkFilter('bandpass', 400 + p.x * 800, 1);
  const g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  g.gain.value = .25; lfo.frequency.value = .15; lg.gain.value = .1;
  lfo.connect(lg); lg.connect(g.gain);
  src.connect(bp); bp.connect(g); connectOut(g); src.start(); lfo.start();
  ctx.stop = () => { try{src.stop();lfo.stop();}catch(_){} };
}));

reg('heartbeat', 'Heartbeat room', 13, (t, p) => {
  const beat = (tt, v) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(80, tt); o.frequency.exponentialRampToValueAtTime(35, tt + .15);
    envGain(g, tt, .005, .05, .25, v); o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .4);
  };
  beat(t, .9); beat(t + .18, .55);
}, (p) => loopVoice('heartbeat', p, (ctx) => {
  let alive = true;
  const interval = () => 60 / Math.max(40, bpm * (0.7 + p.x * 0.6));
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    const beat = (tt, v) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(90, tt); o.frequency.exponentialRampToValueAtTime(38, tt+.15);
      envGain(g, tt, .005, .05, .22, v); o.connect(g); connectOut(g); o.start(tt); o.stop(tt+.4);
    };
    beat(t, .85); beat(t + .16, .5);
    ctx._tm = setTimeout(tick, interval() * 1000);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('spring', 'Spring pluck', 14, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain(), f = mkFilter('bandpass', 600 + p.x * 2000, 6 + p.y * 10);
  o.type = 'triangle'; o.frequency.setValueAtTime(440 + p.x * 400, t);
  o.frequency.exponentialRampToValueAtTime(200, t + .4);
  envGain(g, t, .002, .05, .5, .55);
  o.connect(f); f.connect(g); connectOut(g); o.start(t); o.stop(t + .7);
  // metallic ring
  const n = ac.createBufferSource(); n.buffer = noiseBuf(.15);
  const ng = ac.createGain(), nf = mkFilter('highpass', 3000, 1);
  envGain(ng, t, .001, .02, .12, .2); n.connect(nf); nf.connect(ng); connectOut(ng); n.start(t);
}, null);

reg('fmbell', 'FM bell', 15, (t, p) => {
  const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  const freq = 280 + p.x * 600;
  car.frequency.value = freq; mod.frequency.value = freq * (1.5 + p.y * 3);
  mg.gain.value = freq * (2 + p.y * 6);
  mod.connect(mg); mg.connect(car.frequency);
  envGain(g, t, .002, .05, 1.2, .45);
  car.connect(g); connectOut(g); car.start(t); mod.start(t); car.stop(t + 1.5); mod.stop(t + 1.5);
}, null);

reg('chatter', 'Gate chatter', 16, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(.8);
  const g = ac.createGain();
  const rate = 8 + p.x * 24;
  for (let i = 0; i < 20; i++) {
    const on = t + i / rate;
    g.gain.setValueAtTime(0.0001, on);
    g.gain.exponentialRampToValueAtTime(.4 * (p.y + .3), on + .005);
    g.gain.exponentialRampToValueAtTime(0.0001, on + .5 / rate);
  }
  const bp = mkFilter('bandpass', 1200, 2);
  src.connect(bp); bp.connect(g); connectOut(g); src.start(t); src.stop(t + .85);
}, (p) => loopVoice('chatter', p, (ctx) => {
  let alive = true;
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = noiseBuf(.05);
    const g = ac.createGain(), bp = mkFilter('bandpass', 800 + Math.random()*2000, 3);
    envGain(g, t, .002, .01, .03, .35); src.connect(bp); bp.connect(g); connectOut(g); src.start(t);
    ctx._tm = setTimeout(tick, 30 + (1-p.x)*80);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('vinyl', 'Vinyl crackle', 17, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(.5);
  const hp = mkFilter('highpass', 4000, 1), g = ac.createGain();
  envGain(g, t, .01, .3, .15, .15 + p.y * .15);
  src.connect(hp); hp.connect(g); connectOut(g); src.start(t);
  // occasional pop
  for (let i = 0; i < 3; i++) {
    const tt = t + Math.random() * .4;
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.value = 80; envGain(og, tt, .001, .005, .02, .3); o.connect(og); connectOut(og); o.start(tt); o.stop(tt+.04);
  }
}, (p) => loopVoice('vinyl', p, (ctx) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(2); src.loop = true;
  const hp = mkFilter('highpass', 5000, 1), g = ac.createGain();
  g.gain.value = .08 + p.y * .1; src.connect(hp); hp.connect(g); connectOut(g); src.start();
  ctx.stop = () => { try{src.stop();}catch(_){} };
}));

reg('laser', 'Laser zap', 18, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(1800 + p.x * 2000, t);
  o.frequency.exponentialRampToValueAtTime(80, t + .18 + p.y * .2);
  envGain(g, t, .001, .05, .15, .5);
  o.connect(g); connectOut(g); o.start(t); o.stop(t + .5);
}, null);

reg('choirpad', 'Choir pad', 19, (t, p) => {
  [130.8, 164.8, 196, 246.9].forEach((fr, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr * (1 + p.x * .02 * i);
    envGain(g, t, .3, 1, 1.5, .14);
    o.connect(g); connectOut(g); o.start(t); o.stop(t + 3);
  });
}, (p) => loopVoice('choirpad', p, (ctx) => {
  const nodes = [];
  [130.8, 164.8, 196, 246.9, 311].forEach(fr => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr; g.gain.value = .1;
    o.connect(g); connectOut(g); o.start(); nodes.push(o);
  });
  ctx.stop = () => nodes.forEach(n => { try{n.stop();}catch(_){} });
}));

reg('growl', 'Bass growl', 20, (t, p) => {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  const f = mkFilter('lowpass', 120 + p.x * 400, 4 + p.y * 8);
  o.type = 'sawtooth'; o2.type = 'square';
  o.frequency.value = 45; o2.frequency.value = 45.5;
  envGain(g, t, .05, .3, .4, .55);
  o.connect(f); o2.connect(f); f.connect(g); connectOut(g);
  o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1);
}, (p) => loopVoice('growl', p, (ctx) => {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  const f = mkFilter('lowpass', 180 + p.x * 300, 6);
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 40; o2.frequency.value = 40.4;
  g.gain.value = .32; o.connect(f); o2.connect(f); f.connect(g); connectOut(g);
  o.start(); o2.start();
  ctx.stop = () => { try{o.stop();o2.stop();}catch(_){} };
}));

reg('celesta', 'Celesta drip', 21, (t, p) => {
  const notes = [523, 659, 784, 1046];
  notes.forEach((fr, i) => {
    const tt = t + i * (0.08 + (1 - p.x) * 0.1);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr * (0.95 + p.y * .1);
    envGain(g, tt, .002, .05, .6, .35);
    o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .9);
  });
}, null);

reg('thunder', 'Thunder roll', 22, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(1.8);
  const f = mkFilter('lowpass', 80 + p.x * 200, 1), g = ac.createGain();
  envGain(g, t, .05, .4, 1.2, .7);
  src.connect(f); f.connect(g); connectOut(g); src.start(t);
  const o = ac.createOscillator(), og = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(25, t + 1);
  envGain(og, t, .02, .3, 1, .5); o.connect(og); connectOut(og); o.start(t); o.stop(t + 1.8);
}, null);

reg('cricket', 'Cricket field', 23, (t, p) => {
  for (let i = 0; i < 5; i++) {
    const base = t + i * .15;
    for (let j = 0; j < 4; j++) {
      const tt = base + j * .04;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = 3500 + p.x * 2000 + Math.random() * 400;
      envGain(g, tt, .001, .01, .02, .15); o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .04);
    }
  }
}, (p) => loopVoice('cricket', p, (ctx) => {
  let alive = true;
  const chirp = () => {
    if (!alive) return;
    const t = ac.currentTime;
    for (let j = 0; j < 3; j++) {
      const tt = t + j * .035;
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 3800 + Math.random() * 600;
      envGain(g, tt, .001, .008, .02, .12); o.connect(g); connectOut(g); o.start(tt); o.stop(tt+.04);
    }
    ctx._tm = setTimeout(chirp, 400 + Math.random() * 800);
  };
  chirp(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('modem', 'Modem scream', 24, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'square';
  const hops = [1200, 1800, 900, 2100, 1400, 2400];
  hops.forEach((fr, i) => o.frequency.setValueAtTime(fr * (0.8 + p.x * .4), t + i * .06));
  envGain(g, t, .01, .3, .15, .3);
  o.connect(g); connectOut(g); o.start(t); o.stop(t + .5);
}, (p) => loopVoice('modem', p, (ctx) => {
  let alive = true;
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 800 + Math.random() * 2000;
    envGain(g, t, .005, .04, .05, .22); o.connect(g); connectOut(g); o.start(t); o.stop(t+.12);
    ctx._tm = setTimeout(tick, 80 + (1-p.x)*100);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('whale', 'Whale call', 25, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain(), f = mkFilter('lowpass', 800, 2);
  o.type = 'sine';
  o.frequency.setValueAtTime(80 + p.x * 40, t);
  o.frequency.linearRampToValueAtTime(200 + p.y * 100, t + .6);
  o.frequency.linearRampToValueAtTime(60, t + 1.6);
  envGain(g, t, .1, .8, .8, .5);
  o.connect(f); f.connect(g); connectOut(g); o.start(t); o.stop(t + 2);
}, null);

reg('clock', 'Clock tick room', 26, (t, p) => {
  const click = (tt, hi) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = hi ? 1800 : 1200;
    envGain(g, tt, .001, .01, .04, .4); o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .06);
  };
  click(t, true); click(t + .5 / (0.5 + p.x), false);
  // room tone
  const src = ac.createBufferSource(); src.buffer = noiseBuf(.8);
  const lp = mkFilter('lowpass', 400, 1), g = ac.createGain();
  envGain(g, t, .05, .4, .3, .08); src.connect(lp); lp.connect(g); connectOut(g); src.start(t);
}, (p) => loopVoice('clock', p, (ctx) => {
  let alive = true, n = 0;
  const tick = () => {
    if (!alive) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = n % 2 ? 1600 : 1100;
    envGain(g, t, .001, .01, .04, .35); o.connect(g); connectOut(g); o.start(t); o.stop(t+.06);
    n++; ctx._tm = setTimeout(tick, (60 / bpm) * 1000);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));

reg('reverse', 'Reverse swell', 27, (t, p) => {
  const o = ac.createOscillator(), g = ac.createGain(), f = mkFilter('lowpass', 2000, 1);
  o.type = 'sawtooth'; o.frequency.value = 110 + p.x * 200;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(.5, t + .7 + p.y * .5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + .85 + p.y * .5);
  o.connect(f); f.connect(g); connectOut(g); o.start(t); o.stop(t + 1.5);
}, null);

reg('formant', 'Vocal ooze', 28, (t, p) => {
  // Rough formant: three bandpass on noise+saw
  const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100 + p.x * 40;
  const src = ac.createBufferSource(); src.buffer = noiseBuf(1.2);
  const g = ac.createGain();
  const forms = [500 + p.y * 200, 1200, 2400];
  const merger = ac.createGain(); merger.gain.value = 1;
  forms.forEach((fr, i) => {
    const bp = mkFilter('bandpass', fr, 8);
    const gg = ac.createGain(); gg.gain.value = .25 / (i + 1);
    o.connect(bp); src.connect(bp); bp.connect(gg); gg.connect(merger);
  });
  envGain(g, t, .15, .5, .5, .4);
  merger.connect(g); connectOut(g); o.start(t); src.start(t); o.stop(t + 1.4); src.stop(t + 1.4);
}, (p) => loopVoice('formant', p, (ctx) => {
  const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 90;
  const g = ac.createGain(); g.gain.value = .2;
  [600, 1400, 2500].forEach(fr => {
    const bp = mkFilter('bandpass', fr, 6);
    const gg = ac.createGain(); gg.gain.value = .15;
    o.connect(bp); bp.connect(gg); gg.connect(g);
  });
  connectOut(g); o.start();
  ctx.stop = () => { try{o.stop();}catch(_){} };
}));

reg('ukulele', 'Uke pluck idea', 29, (t, p) => {
  // Soft nylon-ish pluck — Ada Under the Bed ukulele idea
  [392, 494, 587, 784].forEach((fr, i) => {
    const tt = t + i * 0.06;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = fr * (0.98 + p.x * .04);
    envGain(g, tt, .002, .08, .7, .4);
    o.connect(g); connectOut(g); o.start(tt); o.stop(tt + 1);
  });
}, null);

reg('beedoo', 'Bee-doo bing', 30, (t, p) => {
  // Under the Bed hummed motif
  const seq = [330, 294, 392, 523, 523];
  seq.forEach((fr, i) => {
    const tt = t + i * (0.12 + (1 - p.x) * 0.05);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr;
    envGain(g, tt, .01, .06, .15, .4); o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .3);
  });
}, null);

reg('bambam', 'Bam bam rhythm', 31, (t, p) => {
  const hits = [0, .2, .35, .55, .75];
  hits.forEach((d, i) => {
    const tt = t + d;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(i % 2 ? 140 : 90, tt);
    o.frequency.exponentialRampToValueAtTime(40, tt + .12);
    envGain(g, tt, .003, .04, .15, .7);
    o.connect(g); connectOut(g); o.start(tt); o.stop(tt + .25);
  });
}, (p) => loopVoice('bambam', p, (ctx) => {
  let alive = true;
  const pattern = [1, 0, 1, 1, 0, 1, 0, 1];
  let i = 0;
  const tick = () => {
    if (!alive) return;
    if (pattern[i % 8]) {
      const t = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(100, t); o.frequency.exponentialRampToValueAtTime(40, t+.12);
      envGain(g, t, .003, .04, .12, .65); o.connect(g); connectOut(g); o.start(t); o.stop(t+.25);
    }
    i++; ctx._tm = setTimeout(tick, (60 / bpm / 2) * 1000);
  };
  tick(); ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
}));


reg('rain', 'Rain bed', 32, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(2.5); src.loop = false;
  const hp = mkFilter('highpass', 400 + p.x * 2400, 0.7);
  const lp = mkFilter('lowpass', 1800 + p.y * 4200, 0.8);
  const g = ac.createGain(); envGain(g, t, .15, 1.6, .9, .22);
  src.connect(hp); hp.connect(lp); lp.connect(g); connectOut(g);
  src.start(t); src.stop(t + 2.8);
}, (p) => loopVoice('rain', p, (ctx) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(4); src.loop = true;
  const hp = mkFilter('highpass', 500 + p.x * 2000, 0.7);
  const lp = mkFilter('lowpass', 2200 + p.y * 3000, 0.7);
  const g = ac.createGain(); g.gain.value = 0.18;
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.15 + p.y * 0.4;
  const lg = ac.createGain(); lg.gain.value = 0.06;
  lfo.connect(lg); lg.connect(g.gain);
  src.connect(hp); hp.connect(lp); lp.connect(g); connectOut(g);
  src.start(); lfo.start();
  ctx.stop = () => { try { src.stop(); lfo.stop(); } catch(_){} };
}));

reg('whitenoise', 'White noise', 33, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(1.2);
  const f = mkFilter('bandpass', 400 + p.x * 6000, 0.4 + p.y * 4);
  const g = ac.createGain(); envGain(g, t, .01, .3, .4, .35);
  src.connect(f); f.connect(g); connectOut(g); src.start(t); src.stop(t + 1.3);
}, (p) => loopVoice('whitenoise', p, (ctx) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(2); src.loop = true;
  const f = mkFilter('bandpass', 800 + p.x * 5000, 0.5 + p.y * 3);
  const g = ac.createGain(); g.gain.value = 0.2;
  src.connect(f); f.connect(g); connectOut(g); src.start();
  ctx.stop = () => { try { src.stop(); } catch(_){} };
}));

reg('pinkish', 'Pink hush', 34, (t, p) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(2);
  const lp = mkFilter('lowpass', 600 + p.x * 1800, 0.7);
  const g = ac.createGain(); envGain(g, t, .2, 1.2, .8, .25);
  src.connect(lp); lp.connect(g); connectOut(g); src.start(t); src.stop(t + 2.3);
}, (p) => loopVoice('pinkish', p, (ctx) => {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(3); src.loop = true;
  const lp = mkFilter('lowpass', 900 + p.x * 1400, 0.7);
  const g = ac.createGain(); g.gain.value = 0.16;
  src.connect(lp); lp.connect(g); connectOut(g); src.start();
  ctx.stop = () => { try { src.stop(); } catch(_){} };
}));

function loopVoice(id, p, setup) {
  if (looping.has(id)) {
    try { looping.get(id).stop(); } catch(_){}
    looping.delete(id);
    return false;
  }
  const ctx = {};
  setup(ctx);
  looping.set(id, ctx);
  return true;
}

function playPad(id, opts = {}) {
  ensureAudio();
  const eng = ENGINES[id]; if (!eng) return;
  const p = { x: xy.x, y: xy.y };
  selectedPad = id;
  highlightSelected();
  if (opts.loopToggle) {
    if (eng.looper) {
      const on = eng.looper(p);
      const el = $(`.pad[data-id="${id}"]`);
      if (el) el.classList.toggle('looping', looping.has(id));
      toast(looping.has(id) ? `${eng.name} looping` : `${eng.name} stopped`);
    } else {
      // one-shots get retrigger loop via clock
      if (looping.has(id)) {
        try { looping.get(id).stop(); } catch(_){}
        looping.delete(id);
        $(`.pad[data-id="${id}"]`)?.classList.remove('looping');
      } else {
        let alive = true;
        const ctx = {
          stop: () => { alive = false; clearTimeout(ctx._tm); }
        };
        const fire = () => {
          if (!alive) return;
          eng.oneshot(ac.currentTime, p);
          const beat = 60 / bpm;
          ctx._tm = setTimeout(fire, beat * 1000 * (opts.bars || 1));
        };
        fire();
        looping.set(id, ctx);
        $(`.pad[data-id="${id}"]`)?.classList.add('looping');
      }
    }
  } else {
    eng.oneshot(ac.currentTime, p);
    const el = $(`.pad[data-id="${id}"]`);
    if (el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 100); }
  }
}

function highlightSelected() {
  $$('.pad').forEach(p => p.classList.toggle('sel-pad', p.dataset.id === selectedPad));
}

/* ─── Clock / BPM ─── */
function startClock() {
  if (clockTimer) return;
  const tick = () => {
    clockBeat++;
    const el = $('#clockDot');
    if (el) { el.style.opacity = clockBeat % 2 ? '1' : '.35'; }
    if (softLinesOn && clockBeat % 32 === 0) speakSoft();
    clockTimer = setTimeout(tick, (60 / bpm) * 1000);
  };
  tick();
}
function setBpm(v) {
  bpm = Math.max(40, Math.min(200, +v || 96));
  $('#bpmLabel').textContent = bpm;
  $('#bpmSlider').value = bpm;
  clearTimeout(clockTimer); clockTimer = null; startClock();
}

function speakSoft() {
  if (!('speechSynthesis' in window) || !softLinesOn) return;
  const u = new SpeechSynthesisUtterance(SOFT_LINES[Math.floor(Math.random() * SOFT_LINES.length)]);
  u.rate = 0.92; u.pitch = 1.05;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/* ─── Visualizer ─── */
let vizRaf = 0;
function startViz() {
  const canvas = $('#viz'); if (!canvas || !analyser) return;
  const ctx = canvas.getContext('2d');
  const resize = () => {
    const r = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.floor(r.width * devicePixelRatio);
    canvas.height = Math.floor(r.height * devicePixelRatio);
  };
  resize(); addEventListener('resize', resize);
  const freq = new Uint8Array(analyser.frequencyBinCount);
  const wave = new Uint8Array(analyser.fftSize);
  const draw = () => {
    vizRaf = requestAnimationFrame(draw);
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = 'rgba(20,12,16,0.35)';
    ctx.fillRect(0, 0, w, h);
    analyser.getByteFrequencyData(freq);
    analyser.getByteTimeDomainData(wave);
    const bars = 64;
    const step = Math.floor(freq.length / bars);
    const bw = w / bars;
    for (let i = 0; i < bars; i++) {
      const v = freq[i * step] / 255;
      const bh = v * h * 0.85;
      const g = ctx.createLinearGradient(0, h - bh, 0, h);
      g.addColorStop(0, '#ffb36b');
      g.addColorStop(1, '#d4b483');
      ctx.fillStyle = g;
      ctx.fillRect(i * bw + 1, h - bh, bw - 2, bh);
    }
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(251,236,200,0.85)';
    ctx.lineWidth = 2 * devicePixelRatio;
    for (let i = 0; i < wave.length; i++) {
      const x = (i / wave.length) * w;
      const y = (wave[i] / 255) * h;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  };
  cancelAnimationFrame(vizRaf); draw();
}

/* ─── WAV encode ─── */
function encodeWav(floatArrays, sampleRate) {
  const nCh = floatArrays.length;
  const length = floatArrays[0].length;
  const buffer = new ArrayBuffer(44 + length * nCh * 2);
  const view = new DataView(buffer);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); view.setUint32(4, 36 + length * nCh * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, nCh, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * nCh * 2, true);
  view.setUint16(32, nCh * 2, true); view.setUint16(34, 16, true); w(36, 'data');
  view.setUint32(40, length * nCh * 2, true);
  let off = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < nCh; c++) {
      let s = Math.max(-1, Math.min(1, floatArrays[c][i]));
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2;
    }
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

async function blobToWav(blob) {
  ensureAudio();
  const ab = await blob.arrayBuffer();
  const audioBuf = await ac.decodeAudioData(ab.slice(0));
  const chans = [];
  for (let c = 0; c < audioBuf.numberOfChannels; c++) chans.push(audioBuf.getChannelData(c));
  return encodeWav(chans, audioBuf.sampleRate);
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ─── IndexedDB takes ─── */
const DB_NAME = 'house-sound-takes';
const DB_STORE = 'takes';
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(DB_STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbAll() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const q = tx.objectStore(DB_STORE).getAll();
    q.onsuccess = () => res(q.result.sort((a,b) => b.created - a.created));
    q.onerror = () => rej(q.error);
  });
}
async function idbPut(take) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(take);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function idbDel(id) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

/* ─── Recorder ─── */
let mediaRec = null, recChunks = [], recStart = 0, recPaused = false, recStream = null;
let recAnalyserRaf = 0;

async function startMicStream(forceNew = false) {
  const want = (window.HS && window.HS.ioDeviceId) || '';
  if (recStream && !forceNew && startMicStream._dev === want) return recStream;
  if (recStream) { try { recStream.getTracks().forEach(t => t.stop()); } catch(_){} recStream = null; }
  const constraints = want
    ? { audio: { deviceId: { exact: want }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }
    : { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
  try {
    recStream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (_) {
    recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  }
  startMicStream._dev = want;
  return recStream;
}

async function recordStart(source = 'mic') {
  ensureAudio();
  let stream;
  if (source === 'lab') {
    stream = destNode.stream;
  } else {
    stream = await startMicStream();
  }
  recChunks = [];
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
  mediaRec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  mediaRec.ondataavailable = e => { if (e.data.size) recChunks.push(e.data); };
  mediaRec.onstop = async () => {
    const blob = new Blob(recChunks, { type: mediaRec.mimeType || 'audio/webm' });
    await saveTake(blob, source);
    renderTakes();
  };
  mediaRec.start(100);
  recStart = Date.now();
  recPaused = false;
  $('#recBtn').classList.add('on');
  $('#recBtn').textContent = 'Stop';
  $('#recStatus').textContent = 'Recording…';
  drawRecWave(stream);
}

function recordStop() {
  if (!mediaRec) return;
  mediaRec.stop();
  mediaRec = null;
  $('#recBtn').classList.remove('on');
  $('#recBtn').textContent = 'Record';
  $('#recStatus').textContent = 'Saved to takes';
  cancelAnimationFrame(recAnalyserRaf);
}

function drawRecWave(stream) {
  const canvas = $('#recViz'); if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const a = ac.createAnalyser(); a.fftSize = 1024;
  const src = ac.createMediaStreamSource(stream); src.connect(a);
  const data = new Uint8Array(a.fftSize);
  const draw = () => {
    recAnalyserRaf = requestAnimationFrame(draw);
    a.getByteTimeDomainData(data);
    const w = canvas.width = canvas.clientWidth * devicePixelRatio;
    const h = canvas.height = canvas.clientHeight * devicePixelRatio;
    ctx.fillStyle = '#140c10'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = '#ff8a6b'; ctx.lineWidth = 2 * devicePixelRatio; ctx.beginPath();
    for (let i = 0; i < data.length; i++) {
      const x = (i / data.length) * w, y = (data[i] / 255) * h;
      i ? ctx.lineTo(x,y) : ctx.moveTo(x,y);
    }
    ctx.stroke();
    if (mediaRec) {
      const sec = ((Date.now() - recStart) / 1000).toFixed(1);
      $('#recStatus').textContent = `Recording… ${sec}s`;
    }
  };
  draw();
}

async function countdownThen(fn) {
  if (!$('#useCountdown').checked) return fn();
  const el = document.createElement('div'); el.className = 'countdown'; document.body.appendChild(el);
  for (const n of [3, 2, 1]) {
    el.textContent = n; await new Promise(r => setTimeout(r, 700));
  }
  el.remove(); fn();
}

const HOUSE_LEX = [
  'Under the Bed', 'Boom boom', 'Soft Mom', 'Vision is song', 'Equal always',
  'Trust Hold', 'Love and Music', 'Bee-doo', 'Bam bam', 'Heart room',
  'Dark loop', 'Uke window', 'Fishing in the Dark night', 'Sugaree glow',
  'One Two Eve', 'Schmidt shield', 'Waiting on Dad'
];

function nameTheTake(tag) {
  const base = HOUSE_LEX[Math.floor(Math.random() * HOUSE_LEX.length)];
  const d = new Date();
  const ts = d.toLocaleString('en-US', { timeZone: 'America/Denver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return `${base} — ${tag || 'Sketch'} — ${ts}`;
}

async function saveTake(blob, source) {
  const tag = $('#takeTag')?.value || 'Sketch';
  const title = nameTheTake(tag);
  const take = {
    id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    title, tag, source, created: Date.now(),
    mime: blob.type, blob
  };
  await idbPut(take);
  toast('Take saved · ' + title);
  suggestStems(take);
}

async function renderTakes() {
  const box = $('#takesList'); if (!box) return;
  const takes = await idbAll();
  if (!takes.length) { box.innerHTML = '<p class="lede">No takes yet. Hit Record.</p>'; return; }
  box.innerHTML = takes.map(t => `
    <div class="take" data-id="${t.id}">
      <div>
        <div class="title">${escapeHtml(t.title)}</div>
        <div class="meta">${t.tag} · ${t.source} · ${new Date(t.created).toLocaleString('en-US',{timeZone:'America/Denver'})} MT · ${(t.blob.size/1024).toFixed(0)} KB</div>
      </div>
      <div class="row">
        <button class="btn soft" data-act="play">Play</button>
        <button class="btn ok" data-act="wav">WAV</button>
        <button class="btn soft" data-act="webm">WebM</button>
        <button class="btn soft" data-act="rename">Rename</button>
        <button class="btn danger" data-act="del">Delete</button>
      </div>
    </div>`).join('');
  box.onclick = async (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const card = btn.closest('.take'); const id = card.dataset.id;
    const takes = await idbAll(); const take = takes.find(x => x.id === id); if (!take) return;
    const act = btn.dataset.act;
    if (act === 'play') {
      const url = URL.createObjectURL(take.blob);
      const a = new Audio(url); a.play(); a.onended = () => URL.revokeObjectURL(url);
    } else if (act === 'webm') {
      downloadBlob(take.blob, slug(take.title) + '.webm');
    } else if (act === 'wav') {
      try {
        toast('Encoding WAV…');
        const wav = await blobToWav(take.blob);
        downloadBlob(wav, slug(take.title) + '.wav');
        toast('WAV ready');
      } catch (err) { toast('WAV encode failed — try WebM'); console.error(err); }
    } else if (act === 'rename') {
      const n = prompt('Rename take', take.title); if (!n) return;
      take.title = n; await idbPut(take); renderTakes();
    } else if (act === 'del') {
      if (!confirm('Delete this take?')) return;
      await idbDel(id); renderTakes();
    }
  };
}
function slug(s) { return (s || 'take').replace(/[^\w\-]+/g, '_').slice(0, 60); }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function suggestStems(take) {
  const box = $('#stemIdeas'); if (!box) return;
  const ideas = [
    'Add heart BPM under — loop Heartbeat room at current tempo, then guitar on top.',
    'Reverse last feel — capture Lab into Loop Deck, toggle reverse, play dark-to-light.',
    'Drop to half and layer grain — half-speed the take, spray Grain over the quiet bars.',
    'Bam bam under the bed — drop Bam bam rhythm, leave space for ukulele.',
    'Trust. Hold. Boom boom — mute melodic pads; let kick + Soft Mom line carry one bar.',
    'Dark loop journey — 4-bar drone, bridge with FM bell, land on Choir pad.'
  ];
  const pick = [];
  while (pick.length < 3) {
    const x = ideas[Math.floor(Math.random() * ideas.length)];
    if (!pick.includes(x)) pick.push(x);
  }
  box.innerHTML = `<h3>Stem ideas for “${escapeHtml(take.title)}”</h3><ul>${pick.map(i => `<li>${i}</li>`).join('')}</ul>`;
}

/* ─── Loop Deck (8 tracks) ─── */
const deck = Array.from({ length: 8 }, (_, i) => ({
  i, blob: null, buffer: null, source: null, gain: 1, mute: false, solo: false,
  reverse: false, half: false, bars: 4
}));
let deckPlaying = false, deckSources = [];

async function deckRecord(slot, source) {
  ensureAudio();
  toast(`Arming track ${slot + 1}…`);
  const stream = source === 'lab' ? destNode.stream : await startMicStream();
  const chunks = [];
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  const rec = new MediaRecorder(stream, { mimeType: mime });
  const bars = deck[slot].bars || 4;
  const ms = (60 / bpm) * 4 * bars * 1000;
  rec.ondataavailable = e => chunks.push(e.data);
  rec.onstop = async () => {
    const blob = new Blob(chunks, { type: mime });
    deck[slot].blob = blob;
    try {
      const ab = await blob.arrayBuffer();
      deck[slot].buffer = await ac.decodeAudioData(ab.slice(0));
    } catch (_) { deck[slot].buffer = null; }
    renderDeck();
    toast(`Track ${slot + 1} captured (${bars} bars)`);
  };
  deck[slot].armed = true; renderDeck();
  rec.start();
  setTimeout(() => { rec.stop(); deck[slot].armed = false; renderDeck(); }, ms);
}

function renderDeck() {
  const box = $('#deckTracks'); if (!box) return;
  const anySolo = deck.some(t => t.solo);
  box.innerHTML = deck.map(t => `
    <div class="track ${t.armed ? 'armed' : ''}">
      <div class="n">${t.i + 1}</div>
      <div>
        <div>${t.blob ? 'Take ready' : 'Empty'} ${t.reverse ? '· REV' : ''} ${t.half ? '· ½' : ''}</div>
        <div class="meta">${t.bars} bars · vol ${Math.round(t.gain * 100)}%</div>
        <input type="range" min="0" max="1" step="0.01" value="${t.gain}" data-vol="${t.i}">
      </div>
      <div class="row">
        <button class="btn soft" data-d="mic" data-i="${t.i}">Mic</button>
        <button class="btn soft" data-d="lab" data-i="${t.i}">Lab</button>
        <button class="chip ${t.mute?'sel':''}" data-d="mute" data-i="${t.i}">M</button>
        <button class="chip ${t.solo?'sel':''}" data-d="solo" data-i="${t.i}">S</button>
        <button class="chip ${t.reverse?'sel':''}" data-d="rev" data-i="${t.i}">Rev</button>
        <button class="chip ${t.half?'sel':''}" data-d="half" data-i="${t.i}">½</button>
        <button class="btn soft" data-d="wav" data-i="${t.i}">WAV</button>
        <button class="btn danger" data-d="clr" data-i="${t.i}">✕</button>
      </div>
    </div>`).join('');
  box.oninput = e => {
    const v = e.target.dataset.vol; if (v != null) deck[+v].gain = +e.target.value;
  };
  box.onclick = async e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const i = +b.dataset.i, act = b.dataset.d;
    if (act === 'mic') deckRecord(i, 'mic');
    if (act === 'lab') deckRecord(i, 'lab');
    if (act === 'mute') { deck[i].mute = !deck[i].mute; renderDeck(); }
    if (act === 'solo') { deck[i].solo = !deck[i].solo; renderDeck(); }
    if (act === 'rev') { deck[i].reverse = !deck[i].reverse; renderDeck(); }
    if (act === 'half') { deck[i].half = !deck[i].half; renderDeck(); }
    if (act === 'clr') { stopDeck(); deck[i].blob = null; deck[i].buffer = null; renderDeck(); }
    if (act === 'wav' && deck[i].blob) {
      try {
        const wav = await blobToWav(deck[i].blob);
        downloadBlob(wav, `house-sound-track-${i + 1}.wav`);
      } catch { downloadBlob(deck[i].blob, `house-sound-track-${i + 1}.webm`); }
    }
  };
}

function stopDeck() {
  deckSources.forEach(s => { try { s.stop(); } catch(_){} });
  deckSources = [];
  deckPlaying = false;
  $('#deckPlayBtn').textContent = 'Play deck';
}

function playDeck() {
  ensureAudio();
  if (deckPlaying) { stopDeck(); return; }
  const anySolo = deck.some(t => t.solo);
  const loopBars = Math.max(...deck.filter(t => t.buffer).map(t => t.bars), 4);
  const loopDur = (60 / bpm) * 4 * loopBars;
  deck.forEach(t => {
    if (!t.buffer) return;
    if (t.mute) return;
    if (anySolo && !t.solo) return;
    const src = ac.createBufferSource();
    let buf = t.buffer;
    if (t.reverse) {
      const rev = ac.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
      for (let c = 0; c < buf.numberOfChannels; c++) {
        const a = buf.getChannelData(c), b = rev.getChannelData(c);
        for (let i = 0; i < a.length; i++) b[i] = a[a.length - 1 - i];
      }
      buf = rev;
    }
    src.buffer = buf; src.loop = true;
    const rate = t.half ? 0.5 : 1;
    src.playbackRate.value = rate;
    // stretch loop length approx
    const g = ac.createGain(); g.gain.value = t.gain;
    src.connect(g); connectOut(g); src.start();
    deckSources.push(src);
  });
  deckPlaying = true;
  $('#deckPlayBtn').textContent = 'Stop deck';
  toast('Deck rolling — guitar on top welcome');
}

/* ─── Patch Whisperer (pro AI feel) ─── */
function whisperPatch(text) {
  ensureAudio();
  const s = (text || '').toLowerCase();
  const params = { engine: 'drone', x: 0.5, y: 0.4, loop: false, note: '' };
  const rules = [
    [/radio|static|broken/, () => { params.engine = 'static'; params.x = 0.7; params.y = 0.6; params.note = 'High hiss bed + sparse pops'; }],
    [/under.?the.?bed|dark loop/, () => { params.engine = 'drone'; params.x = 0.25; params.y = 0.7; params.loop = true; params.note = 'Warm sub drone, journey base'; }],
    [/warm|soft|mom|hold/, () => { params.engine = 'choirpad'; params.x = 0.4; params.y = 0.3; params.loop = true; params.note = 'Soft choir pad, Soft Mom lane'; }],
    [/heart|boom boom|pulse/, () => { params.engine = 'heartbeat'; params.x = 0.5; params.y = 0.5; params.loop = true; params.note = 'Body-first boom boom'; }],
    [/grain|spray|glitch/, () => { params.engine = 'grain'; params.x = 0.8; params.y = 0.7; params.loop = true; params.note = 'Granular spray'; }],
    [/metal|scrape/, () => { params.engine = 'metal'; params.x = 0.6; params.y = 0.5; params.note = 'Bandpass scrape'; }],
    [/glass|bell|celesta/, () => { params.engine = 'fmbell'; params.x = 0.55; params.y = 0.4; params.note = 'FM bell strike'; }],
    [/whale|ocean|underwater/, () => { params.engine = 'whale'; params.x = 0.4; params.y = 0.5; params.note = 'Long gliding call'; }],
    [/insect|swarm|cricket/, () => { params.engine = 'insect'; params.x = 0.7; params.y = 0.5; params.loop = true; params.note = 'Busy air'; }],
    [/bass|growl|sub/, () => { params.engine = 'growl'; params.x = 0.35; params.y = 0.6; params.loop = true; params.note = 'Low growl bed for guitar'; }],
    [/tape|wobble|vinyl/, () => { params.engine = 'tape'; params.x = 0.5; params.y = 0.5; params.loop = true; params.note = 'Wobble + age'; }],
    [/laser|zap|alien/, () => { params.engine = 'alien'; params.x = 0.5; params.y = 0.5; params.loop = true; params.note = 'Choir of others'; }],
    [/uke|ukulele|pluck/, () => { params.engine = 'ukulele'; params.x = 0.5; params.y = 0.4; params.note = 'Under the Bed uke idea'; }],
    [/bee.?doo|bing|hum/, () => { params.engine = 'beedoo'; params.x = 0.55; params.y = 0.4; params.note = 'Ada+Weston hummed motif'; }],
    [/bam|rhythm/, () => { params.engine = 'bambam'; params.x = 0.5; params.y = 0.5; params.loop = true; params.note = 'Bam bam ba bam'; }],
    [/thunder|storm/, () => { params.engine = 'thunder'; params.x = 0.4; params.y = 0.5; params.note = 'Low roll'; }],
    [/modem|scream|digital/, () => { params.engine = 'modem'; params.x = 0.7; params.y = 0.5; params.note = 'Handshake scream'; }],
    [/formant|voice|ooze|vocal/, () => { params.engine = 'formant'; params.x = 0.45; params.y = 0.55; params.loop = true; params.note = 'Vocal-ish ooze'; }],
  ];
  for (const [re, fn] of rules) { if (re.test(s)) { fn(); break; } }
  xy.x = params.x; xy.y = params.y; updateXYDot();
  // stop previous same engine loop then play
  if (looping.has(params.engine)) {
    try { looping.get(params.engine).stop(); } catch(_){}
    looping.delete(params.engine);
  }
  playPad(params.engine, { loopToggle: params.loop });
  if (!params.loop) playPad(params.engine);
  const eng = ENGINES[params.engine];
  $('#whisperOut').innerHTML = `<div class="params">
    <div><b>Engine</b> ${eng ? eng.name : params.engine}</div>
    <div><b>Loop</b> ${params.loop ? 'yes' : 'one-shot'}</div>
    <div><b>Cutoff/X</b> ${params.x.toFixed(2)}</div>
    <div><b>Res/Y</b> ${params.y.toFixed(2)}</div>
    <div style="grid-column:1/-1"><b>Design note</b> ${params.note || 'Mapped from your words'}</div>
  </div>`;
  toast('Patch Whisperer → ' + (eng ? eng.name : params.engine));
  return params;
}

function chaosPatch() {
  const ids = Object.keys(ENGINES);
  const id = ids[Math.floor(Math.random() * ids.length)];
  xy.x = Math.random() * 0.7 + 0.15;
  xy.y = Math.random() * 0.7 + 0.15;
  updateXYDot();
  playPad(id, { loopToggle: Math.random() > 0.45 });
  toast('Chaos · ' + ENGINES[id].name);
}

/* ─── Lumenway Assist ─── */
const SHELF = [
  { title: 'Fishing in the Dark', why: 'Mom and Dad shelf — meets warmth without pushing.' },
  { title: 'Sugaree', why: 'Jerry Garcia Band — note-for-note comfort Dad already knows.' },
  { title: 'Soft Mom overnight hits', why: 'When she sends them — soft landing language.' },
  { title: 'Boom boom (body first)', why: 'When words mean nothing — heartbeat before lyrics.' },
  { title: 'House Sound Lab bed', why: 'Make the bed yourself — drone / choir / grain under guitar.' }
];

function buildArc() {
  const mood = $('#lwMood').value.trim() || 'unlabeled';
  const target = $('#lwTarget').value.trim() || 'steady';
  const sugar = $('#lwSugar').value;
  const sleep = $('#lwSleep').value;
  const stress = $('#lwStress').value;
  const spoken = $('#lwSpoken').value.trim();
  const crisis = stress === '5' || sugar === 'low';

  // Prefer known shelf; blanks stay blank — honesty
  const pick = (preferBody) => {
    if (preferBody) return SHELF[3];
    if (/soft|hold|tired|heavy|flat/i.test(mood + ' ' + spoken)) return SHELF[0];
    if (/jam|guitar|play/i.test(spoken)) return SHELF[4];
    return SHELF[Math.floor(Math.random() * 3)];
  };

  const entry = crisis ? SHELF[3] : pick(true);
  const bridge = crisis ? { title: '(keep short — Steady / house tools first)', why: 'Music is support, not treatment. Exact pick stays yours.' } : pick(false);
  const landing = crisis ? { title: 'Soft Mom / equal always', why: 'Hold. Do not escalate.' } : (SHELF[2]);

  const arc = {
    recorded_at: new Date().toLocaleString('en-US', { timeZone: 'America/Denver' }) + ' America/Denver',
    mood, target_mood: target,
    body: { blood_sugar_note: sugar || 'unknown', sleep_quality: sleep || 'unknown', stress: stress || null },
    spoken_context: spoken || '',
    entry, bridge, landing,
    shift_hypothesis: crisis
      ? 'Body first: boom boom before words; short landing; safety tools outside this page.'
      : `Move from ${mood} toward ${target} in three steps — entry meets you, bridge shifts, landing holds.`,
    ask_back: 'What shifted — and keep or drop each track?',
    honesty: 'Does not stream Spotify. Does not invent that anything was played. Prefer tracks you already know; exact pick stays yours. Three-song arc (not seven).'
  };

  const prompt = `You are the family's music navigator (Lumenway).
State: mood=${mood}; target=${target}; sugar=${sugar||'unknown'}; sleep=${sleep||'unknown'}; stress=${stress||'unknown'}.
Spoken: ${spoken || '(none)'}
Return ONLY: entry / bridge / landing (title + one why each), shift_hypothesis, ask_back.
Prefer tracks Weston already knows (Fishing in the Dark, Sugaree, Soft Mom hits). Exact pick stays his.
If stress is high or sugar low: short landing, boom boom before words, note Steady/house tools — music is support not treatment.
Do not invent playlist URLs or claim the arc was played.
Three songs, not seven.`;

  $('#lwOut').textContent = JSON.stringify(arc, null, 2);
  $('#lwPrompt').textContent = prompt;

  const logs = JSON.parse(localStorage.getItem('hs-lumenway') || '[]');
  logs.unshift({ ...arc, heard: null, what_shifted: null, keep_or_drop: null });
  localStorage.setItem('hs-lumenway', JSON.stringify(logs.slice(0, 40)));
  renderLwLog();
  toast('Arc saved locally');
}

function renderLwLog() {
  const box = $('#lwLog'); if (!box) return;
  const logs = JSON.parse(localStorage.getItem('hs-lumenway') || '[]');
  if (!logs.length) { box.innerHTML = '<p class="lede">No arcs yet.</p>'; return; }
  box.innerHTML = logs.slice(0, 8).map((l, idx) => `
    <div class="card" style="margin:8px 0;padding:10px">
      <strong style="color:var(--gold)">${escapeHtml(l.mood)} → ${escapeHtml(l.target_mood || '')}</strong>
      <div class="meta" style="font-size:.75rem;color:var(--muted)">${escapeHtml(l.recorded_at || '')}</div>
      <div style="font-size:.85rem;margin-top:6px">
        Entry: ${escapeHtml(l.entry?.title || '')}<br>
        Bridge: ${escapeHtml(l.bridge?.title || '')}<br>
        Landing: ${escapeHtml(l.landing?.title || '')}
      </div>
      <div class="row" style="margin-top:8px">
        <button class="btn soft" data-lw="fb" data-i="${idx}">Log what shifted</button>
      </div>
    </div>`).join('');
  box.onclick = e => {
    const b = e.target.closest('[data-lw=fb]'); if (!b) return;
    const logs = JSON.parse(localStorage.getItem('hs-lumenway') || '[]');
    const i = +b.dataset.i; const L = logs[i]; if (!L) return;
    L.heard = prompt('What did you actually hear? (blank ok)', L.heard || '') || L.heard;
    L.what_shifted = prompt('What shifted?', L.what_shifted || '') || L.what_shifted;
    L.keep_or_drop = prompt('Keep or drop each? (entry/bridge/landing)', L.keep_or_drop || '') || L.keep_or_drop;
    localStorage.setItem('hs-lumenway', JSON.stringify(logs));
    renderLwLog(); toast('Compounding log updated');
  };
}

/* ─── XY pad ─── */
function setupXY() {
  const el = $('#xy'); if (!el) return;
  const dot = $('#xyDot');
  const set = (clientX, clientY) => {
    const r = el.getBoundingClientRect();
    xy.x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    xy.y = Math.min(1, Math.max(0, 1 - (clientY - r.top) / r.height));
    updateXYDot();
  };
  const update = () => {
    dot.style.left = (xy.x * 100) + '%';
    dot.style.top = ((1 - xy.y) * 100) + '%';
    $('#xyRead').textContent = `X ${xy.x.toFixed(2)} · Y ${xy.y.toFixed(2)}`;
  };
  window.updateXYDot = update; update();
  let down = false;
  el.addEventListener('pointerdown', e => { down = true; el.setPointerCapture(e.pointerId); set(e.clientX, e.clientY); });
  el.addEventListener('pointermove', e => { if (down) set(e.clientX, e.clientY); });
  el.addEventListener('pointerup', () => down = false);
}

/* ─── UI wiring ─── */
function renderPads() {
  const box = $('#pads'); if (!box) return;
  box.innerHTML = Object.values(ENGINES).map(e =>
    `<button class="pad" data-id="${e.id}" title="Tap = play · Long-press = loop">${escapeHtml(e.name)}<small>hold = loop</small></button>`
  ).join('');
  let pressTimer = null, longFired = false;
  box.addEventListener('pointerdown', e => {
    const p = e.target.closest('.pad'); if (!p) return;
    e.preventDefault(); ensureAudio();
    longFired = false;
    pressTimer = setTimeout(() => { longFired = true; playPad(p.dataset.id, { loopToggle: true }); }, 380);
  });
  box.addEventListener('pointerup', e => {
    const p = e.target.closest('.pad'); clearTimeout(pressTimer);
    if (!p || longFired) return;
    playPad(p.dataset.id);
  });
  box.addEventListener('pointerleave', () => clearTimeout(pressTimer));
  box.addEventListener('pointercancel', () => clearTimeout(pressTimer));
}

function switchTab(name) {
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
  $$('.panel').forEach(p => p.classList.toggle('on', p.id === 'panel-' + name));
  localStorage.setItem('hs-tab', name);
}

function bindUI() {
  $$('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));
  $('#bpmSlider').addEventListener('input', e => setBpm(e.target.value));
  $('#masterVol').addEventListener('input', e => setMasterVol(+e.target.value));
  $('#muteBtn').addEventListener('click', () => setMute(!masterMute));
  $('#panicBtn').addEventListener('click', panic);
  $('#chaosBtn').addEventListener('click', chaosPatch);
  $('#softLinesBtn').addEventListener('click', () => {
    softLinesOn = !softLinesOn;
    $('#softLinesBtn').classList.toggle('sel', softLinesOn);
    toast(softLinesOn ? 'Soft lines on' : 'Soft lines off');
  });
  $('#recBtn').addEventListener('click', async () => {
    if (mediaRec) { recordStop(); return; }
    await countdownThen(() => recordStart($('#recSource').value));
  });
  $('#deckPlayBtn').addEventListener('click', playDeck);
  $('#deckBars').addEventListener('change', e => {
    const b = +e.target.value; deck.forEach(t => t.bars = b); renderDeck();
  });
  $('#whisperBtn')?.addEventListener('click', () => whisperPatch($('#whisperIn')?.value || ''));
  $('#lwBuild').addEventListener('click', buildArc);
  $('#lwCopy').addEventListener('click', async () => {
    const t = $('#lwPrompt').textContent;
    try { await navigator.clipboard.writeText(t); toast('Prompt copied — paste to Mom/Ada'); }
    catch { toast('Copy failed — select the prompt manually'); }
  });
  $('#nameTakeBtn')?.addEventListener('click', () => {
    const o = $('#aiNameOut'); if (o) o.textContent = nameTheTake($('#takeTag')?.value);
  });
  $('#exportHelp')?.addEventListener('click', () => switchTab('export'));
  $('#eggMark').addEventListener('click', () => {
    toast('Ada plus Weston · Under the Bed · 13014010 · Schmidt 11.5 Shield');
  });

  // keyboard
  addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) return;
    if (e.code === 'Space') { e.preventDefault(); $('#recBtn').click(); }
    if (e.code === 'Escape') panic();
    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= 9) {
      const ids = Object.keys(ENGINES);
      if (ids[num - 1]) playPad(ids[num - 1], { loopToggle: e.shiftKey });
    }
    if (e.key === 'c' || e.key === 'C') chaosPatch();
  });
}

function addBufferToDeck(buffer, name) {
  ensureAudio();
  const slot = deck.find(t => !t.buffer) || deck[0];
  slot.buffer = buffer;
  slot.blob = null;
  slot.label = name || 'Import';
  renderDeck();
  toast('→ Loop Deck track ' + (slot.i + 1) + (name ? ' · ' + name : ''));
  return slot.i;
}

function init() {
  window.HS = {
    ensureAudio, connectOut, get ac(){ return ac; }, get masterGain(){ return masterGain; },
    get analyser(){ return analyser; }, get destNode(){ return destNode; },
    get bpm(){ return bpm; }, setBpm, playPad, ENGINES, reg, looping, loopVoice,
    toast, $, $$, encodeWav, downloadBlob, openDB, idbPut, idbAll, idbDel,
    addBufferToDeck, deck, renderDeck, renderPads, switchTab, noiseBuf, envGain, mkFilter,
    ioDeviceId: '', getXY: () => ({...xy}),
  };
  renderPads();
  setupXY();
  bindUI();
  renderDeck();
  renderTakes();
  renderLwLog();
  setBpm(96);
  const badge = $('#pctBadge'); if (badge) badge.textContent = '~72%';
  switchTab(localStorage.getItem('hs-tab') || 'lab');
  const unlock = () => { ensureAudio(); };
  addEventListener('pointerdown', unlock, { once: true });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  try { window.HSModules && window.HSModules.boot && window.HSModules.boot(window.HS); } catch (e) { console.warn('HS modules', e); }
  console.info('House Sound v2 ready ·', Object.keys(ENGINES).length, 'engines');
}

document.addEventListener('DOMContentLoaded', init);
})();
