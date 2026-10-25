/* House Sound — Synth Keyboard + atmos beds */
(() => {
'use strict';
const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const WHITE = [0,2,4,5,7,9,11];
const BLACK = [1,3,6,8,10];
const PC_KEYS = {KeyA:0,KeyW:1,KeyS:2,KeyE:3,KeyD:4,KeyF:5,KeyT:6,KeyG:7,KeyY:8,KeyH:9,KeyU:10,KeyJ:11,KeyK:12};

const PRESETS = {
  piano:  { name:'Piano',  type:'triangle', attack:.004, decay:.35, sustain:.15, release:.4, filter:5200, harm:[1,.4,.15], detune:3 },
  ep:     { name:'E.Piano',type:'sine', attack:.006, decay:.5, sustain:.2, release:.55, filter:3800, harm:[1,.55,.2,.08], detune:6, trem:4.5 },
  organ:  { name:'Organ',  type:'sine', attack:.02, decay:.05, sustain:.85, release:.15, filter:4500, harm:[1,.7,.5,.35,.2], detune:2 },
  strings:{ name:'Strings',type:'sawtooth', attack:.35, decay:.2, sustain:.7, release:.9, filter:2400, harm:[1,.5,.25], detune:8 },
  brass:  { name:'Brass',  type:'sawtooth', attack:.08, decay:.15, sustain:.65, release:.35, filter:2800, harm:[1,.6,.3], detune:5 },
  bass:   { name:'Bass',   type:'sawtooth', attack:.01, decay:.25, sustain:.4, release:.25, filter:900, harm:[1,.5], detune:1 },
  lead:   { name:'Lead',   type:'square', attack:.01, decay:.12, sustain:.55, release:.2, filter:3600, harm:[1,.3], detune:7 },
  pad:    { name:'Pad',    type:'sawtooth', attack:.55, decay:.3, sustain:.8, release:1.4, filter:1800, harm:[1,.45,.2], detune:12 },
  pluck:  { name:'Pluck',  type:'triangle', attack:.002, decay:.22, sustain:.05, release:.18, filter:5000, harm:[1,.25], detune:2 },
  bell:   { name:'Bell',   type:'sine', attack:.002, decay:.6, sustain:.1, release:.8, filter:6000, harm:[1,.0,.4,.0,.2], detune:0, fm:2.7 },
  choir:  { name:'Choir',  type:'sawtooth', attack:.4, decay:.25, sustain:.75, release:1.1, filter:1600, harm:[1,.55,.3], detune:14 },
};

const ATMOS = [
  { id:'rain', label:'Rain' },
  { id:'thunder', label:'Thunder' },
  { id:'wind', label:'Wind' },
  { id:'vinyl', label:'Vinyl' },
  { id:'whitenoise', label:'White' },
  { id:'pinkish', label:'Pink' },
  { id:'heartbeat', label:'Heart' },
  { id:'cricket', label:'Crickets' },
];

let HS, voices = new Map(), hold=false, latch=false, arp=false, recording=false, phrase=[], arpTimer=null, arpNotes=[], arpIdx=0;
let baseOct = 3, vel = 0.75, filt = 4200;

function midiToHz(m){ return 440 * Math.pow(2, (m - 69) / 12); }

function startVoice(midi, velocity) {
  const a = HS.ensureAudio();
  const key = String(midi);
  if (voices.has(key) && !hold) stopVoice(midi, true);
  const presetKey = $('#synthPreset')?.value || 'piano';
  const pr = PRESETS[presetKey] || PRESETS.piano;
  const t = a.currentTime;
  const g = a.createGain();
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = Math.min(filt, pr.filter) * (0.6 + velocity);
  f.Q.value = 0.9;
  const oscs = [];
  const harms = pr.harm || [1];
  harms.forEach((amp, i) => {
    if (!amp) return;
    const o = a.createOscillator();
    o.type = pr.type;
    const det = (pr.detune || 0) * (i - (harms.length-1)/2);
    o.frequency.value = midiToHz(midi) * (i === 0 ? 1 : (i + 1) * 0.5 + 0.5);
    if (i > 0) o.frequency.value = midiToHz(midi) * (i + 1);
    // fix harmonic freqs
    o.frequency.value = midiToHz(midi) * (i + 1);
    o.detune.value = det;
    const og = a.createGain(); og.gain.value = amp * velocity * vel;
    o.connect(og); og.connect(f);
    o.start(t);
    oscs.push(o);
  });
  if (pr.fm) {
    const car = a.createOscillator(); car.type = 'sine'; car.frequency.value = midiToHz(midi);
    const mod = a.createOscillator(); mod.type = 'sine'; mod.frequency.value = midiToHz(midi) * pr.fm;
    const mg = a.createGain(); mg.gain.value = midiToHz(midi) * 0.8 * velocity;
    mod.connect(mg); mg.connect(car.frequency);
    const cg = a.createGain(); cg.gain.value = velocity * vel * 0.5;
    car.connect(cg); cg.connect(f);
    car.start(t); mod.start(t);
    oscs.push(car, mod);
  }
  // ADSR
  const peak = Math.max(0.0002, velocity * vel * 0.55);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + pr.attack);
  g.gain.exponentialRampToValueAtTime(Math.max(peak * pr.sustain, 0.0002), t + pr.attack + pr.decay);
  f.connect(g); HS.connectOut(g);
  let tremOsc = null;
  if (pr.trem) {
    tremOsc = a.createOscillator(); tremOsc.frequency.value = pr.trem;
    const tg = a.createGain(); tg.gain.value = peak * 0.25;
    tremOsc.connect(tg); tg.connect(g.gain); tremOsc.start(t);
  }
  const voice = { oscs, g, f, tremOsc, pr, midi, t0: t };
  voices.set(key, voice);
  if (recording) phrase.push({ t: performance.now(), midi, v: velocity, type: 'on' });
  return voice;
}

function stopVoice(midi, immediate) {
  const key = String(midi);
  const v = voices.get(key); if (!v) return;
  const a = HS.ac;
  const t = a.currentTime;
  const rel = immediate ? 0.03 : (v.pr.release || 0.3);
  try {
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setValueAtTime(Math.max(v.g.gain.value, 0.0002), t);
    v.g.gain.exponentialRampToValueAtTime(0.0001, t + rel);
  } catch(_){}
  v.oscs.forEach(o => { try { o.stop(t + rel + 0.05); } catch(_){} });
  if (v.tremOsc) try { v.tremOsc.stop(t + rel + 0.05); } catch(_){}
  voices.delete(key);
  if (recording) phrase.push({ t: performance.now(), midi, type: 'off' });
}

function allOff() {
  [...voices.keys()].forEach(k => stopVoice(+k, true));
  stopArp();
}

function buildKeyboard() {
  const box = $('#keyboard'); if (!box) return;
  box.innerHTML = '';
  const start = (+($('#synthOct')?.value || 3)) * 12 + 12; // C of octave
  baseOct = +($('#synthOct')?.value || 3);
  // 2 octaves white+black
  for (let i = 0; i < 25; i++) {
    const midi = start + i;
    const n = midi % 12;
    const isBlack = BLACK.includes(n);
    const el = document.createElement('div');
    el.className = 'key ' + (isBlack ? 'black' : 'white');
    el.dataset.midi = midi;
    el.textContent = isBlack ? '' : NOTE_NAMES[n] + Math.floor(midi/12 - 1);
    const down = (e) => {
      e.preventDefault();
      el.classList.add('on');
      const velo = e.pressure && e.pressure > 0 ? Math.max(0.3, e.pressure) : vel;
      if (arp) { addArpNote(midi); return; }
      if (latch && voices.has(String(midi))) { stopVoice(midi); el.classList.remove('on'); return; }
      startVoice(midi, velo);
      if (latch) return; // keep held until toggle
    };
    const up = () => {
      if (hold || latch || arp) return;
      stopVoice(midi);
      el.classList.remove('on');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
    box.appendChild(el);
  }
}

function fillPresets() {
  const sel = $('#synthPreset'); if (!sel) return;
  sel.innerHTML = Object.entries(PRESETS).map(([k,v]) => `<option value="${k}">${v.name}</option>`).join('');
}

function fillAtmos() {
  const box = $('#atmosPads'); if (!box) return;
  box.innerHTML = ATMOS.map(a => `<button class="btn soft" data-atmos="${a.id}">${a.label}</button>`).join('');
  box.onclick = e => {
    const b = e.target.closest('[data-atmos]'); if (!b) return;
    HS.playPad(b.dataset.atmos, { loopToggle: true });
  };
}

function addArpNote(midi) {
  if (!arpNotes.includes(midi)) arpNotes.push(midi);
  if (!arpTimer) startArp();
}
function startArp() {
  stopArp(false);
  const tick = () => {
    if (!arp || !arpNotes.length) { arpTimer = null; return; }
    const midi = arpNotes[arpIdx % arpNotes.length];
    arpIdx++;
    startVoice(midi, vel);
    setTimeout(() => stopVoice(midi), (60 / HS.bpm) * 1000 * 0.45);
    arpTimer = setTimeout(tick, (60 / HS.bpm) * 1000 * 0.25);
  };
  tick();
}
function stopArp(clear=true) {
  if (arpTimer) clearTimeout(arpTimer);
  arpTimer = null;
  if (clear) { arpNotes = []; arpIdx = 0; }
}

function phraseToDeck() {
  if (!phrase.length) { HS.toast('Play some keys first (with Record keys on)'); return; }
  const a = HS.ensureAudio();
  const t0 = phrase[0].t;
  const dur = Math.max(2, (phrase[phrase.length-1].t - t0) / 1000 + 1.5);
  const offline = new OfflineAudioContext(2, Math.ceil(a.sampleRate * dur), a.sampleRate);
  // simple bake: schedule oscillators approx with piano preset
  const pr = PRESETS[$('#synthPreset')?.value] || PRESETS.piano;
  const active = new Map();
  phrase.forEach(ev => {
    const at = (ev.t - t0) / 1000;
    if (ev.type === 'on') {
      const o = offline.createOscillator(); o.type = pr.type;
      o.frequency.value = midiToHz(ev.midi);
      const g = offline.createGain();
      const peak = (ev.v || 0.7) * 0.4;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + pr.attack);
      g.gain.exponentialRampToValueAtTime(peak * pr.sustain + 0.0001, at + pr.attack + pr.decay);
      o.connect(g); g.connect(offline.destination);
      o.start(at);
      active.set(ev.midi, { o, g, at });
    } else if (active.has(ev.midi)) {
      const v = active.get(ev.midi);
      try {
        v.g.gain.cancelScheduledValues(at);
        v.g.gain.setValueAtTime(Math.max(v.g.gain.value, 0.0002), at);
        v.g.gain.exponentialRampToValueAtTime(0.0001, at + pr.release);
        v.o.stop(at + pr.release + 0.05);
      } catch(_){}
      active.delete(ev.midi);
    }
  });
  offline.startRendering().then(buf => {
    HS.addBufferToDeck(buf, 'Synth phrase');
    recording = false;
    $('#synthToDeck')?.classList.remove('sel');
    phrase = [];
  });
}

function bind() {
  fillPresets();
  buildKeyboard();
  fillAtmos();
  $('#synthOct')?.addEventListener('change', buildKeyboard);
  $('#synthHold')?.addEventListener('click', () => {
    hold = !hold; $('#synthHold').classList.toggle('sel', hold);
    if (!hold) allOff();
  });
  $('#synthLatch')?.addEventListener('click', () => {
    latch = !latch; $('#synthLatch').classList.toggle('sel', latch);
    if (!latch) allOff();
  });
  $('#synthArp')?.addEventListener('click', () => {
    arp = !arp; $('#synthArp').classList.toggle('sel', arp);
    if (!arp) stopArp();
  });
  $('#synthPanic')?.addEventListener('click', allOff);
  $('#synthVel')?.addEventListener('input', e => { vel = +e.target.value; });
  $('#synthFilt')?.addEventListener('input', e => { filt = +e.target.value; });
  $('#synthToDeck')?.addEventListener('click', () => {
    if (!recording && !phrase.length) {
      recording = true; phrase = [];
      $('#synthToDeck').classList.add('sel');
      HS.toast('Recording keys — play, then click again to send → Deck');
      return;
    }
    if (recording) { recording = false; phraseToDeck(); return; }
    phraseToDeck();
  });
  addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) return;
    if (e.code === 'KeyZ') { const s=$('#synthOct'); if(s){ s.value = Math.max(1,+s.value-1); buildKeyboard(); } }
    if (e.code === 'KeyX') { const s=$('#synthOct'); if(s){ s.value = Math.min(6,+s.value+1); buildKeyboard(); } }
    if (e.code === 'KeyQ') {
      const s=$('#synthPreset'); if(!s) return;
      const opts=[...s.options]; s.selectedIndex = (s.selectedIndex+1)%opts.length;
    }
    const off = PC_KEYS[e.code];
    if (off == null || e.repeat) return;
    e.preventDefault();
    const midi = (+($('#synthOct')?.value||3))*12 + 12 + off;
    startVoice(midi, vel);
    $(`.key[data-midi="${midi}"]`)?.classList.add('on');
  });
  addEventListener('keyup', e => {
    const off = PC_KEYS[e.code];
    if (off == null) return;
    const midi = (+($('#synthOct')?.value||3))*12 + 12 + off;
    if (!hold && !latch) stopVoice(midi);
    if (!latch) $(`.key[data-midi="${midi}"]`)?.classList.remove('on');
  });
}

function $(s){ return document.querySelector(s); }

window.HSModules = window.HSModules || {};
const prevPanic = window.HSModules.panic;
const prevBoot = window.HSModules.boot;
window.HSModules.panic = () => { try{prevPanic&&prevPanic();}catch(_){} allOff(); };
window.HSModules.boot = (hs) => { try{prevBoot&&prevBoot(hs);}catch(_){} HS = hs; bind(); };
})();
