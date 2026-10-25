/* House Sound — Family AI bay: local generative inventiveness (Grok wire later) */
(() => {
'use strict';
let HS, invented = [];

function $(s){ return document.querySelector(s); }
function esc(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function rnd(a,b){ return a + Math.random()*(b-a); }
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

const NAME_BITS = {
  feel: ['under','soft','looming','glass','amber','hollow','tide','ember','loom','quiet','fierce','honey','iron','velvet'],
  place: ['bed','loft','kitchen','driveway','stairwell','porch','closet','garage','hallway','yard','attic'],
  thing: ['clock','rain','heart','wire','choir','modem','spoon','fan','fridge','guitar-wait','drum-wait','bee'],
  verb: ['keeps','humms','waits','circles','leaks','holds','spins','breathes','stutters','glows'],
};

const NOVEL = [
  {
    id: 'fridgehum', name: 'Fridge constellation',
    oneshot(t,p){ const a=HS.ac; const o=a.createOscillator(); o.type='sine'; o.frequency.value=58+p.x*8;
      const o2=a.createOscillator(); o2.type='triangle'; o2.frequency.value=116+p.y*20;
      const g=a.createGain(); HS.envGain(g,t,.4,1.2,.8,.18);
      const f=HS.mkFilter('lowpass',400+p.x*600,0.7);
      o.connect(f); o2.connect(f); f.connect(g); HS.connectOut(g); o.start(t); o2.start(t); o.stop(t+2.5); o2.stop(t+2.5); },
    loop(p){ return HS.loopVoice('fridgehum',p,ctx=>{
      const a=HS.ac; const o=a.createOscillator(); o.type='sine'; o.frequency.value=60;
      const lfo=a.createOscillator(); lfo.frequency.value=0.07; const lg=a.createGain(); lg.gain.value=4;
      lfo.connect(lg); lg.connect(o.frequency);
      const g=a.createGain(); g.gain.value=0.12; o.connect(g); HS.connectOut(g); o.start(); lfo.start();
      ctx.stop=()=>{try{o.stop();lfo.stop();}catch(_){}}; }); }
  },
  {
    id: 'spoonbell', name: 'Spoon bell cascade',
    oneshot(t,p){ const a=HS.ac; for(let i=0;i<5;i++){ const o=a.createOscillator(); o.type='sine';
      o.frequency.value=880*Math.pow(1.33,i)*(0.9+p.x*0.3);
      const g=a.createGain(); const tt=t+i*0.07;
      HS.envGain(g,tt,.001,.05,.4,.35*(1-i*0.12)); o.connect(g); HS.connectOut(g); o.start(tt); o.stop(tt+.6);} },
  },
  {
    id: 'staircreak', name: 'Stair creak choir',
    oneshot(t,p){ const a=HS.ac; const n=a.createBufferSource(); n.buffer=HS.noiseBuf(0.8);
      const bp=HS.mkFilter('bandpass',200+p.x*900,8+p.y*20); const g=a.createGain();
      HS.envGain(g,t,.02,.15,.5,.4); n.connect(bp); bp.connect(g); HS.connectOut(g); n.start(t); n.stop(t+.85);
      const o=a.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(90,t); o.frequency.exponentialRampToValueAtTime(40,t+.5);
      const g2=a.createGain(); HS.envGain(g2,t,.01,.2,.3,.2); o.connect(g2); HS.connectOut(g2); o.start(t); o.stop(t+.6); },
  },
  {
    id: 'porchwindchime', name: 'Porch wind-chime',
    oneshot(t,p){ const a=HS.ac; const freqs=[523,659,784,987,1174].map(f=>f*(0.95+p.x*0.1));
      freqs.forEach((f,i)=>{ const o=a.createOscillator(); o.type='triangle'; o.frequency.value=f;
        const g=a.createGain(); const tt=t+rnd(0,.4); HS.envGain(g,tt,.01,.3,1.2,.2); o.connect(g); HS.connectOut(g); o.start(tt); o.stop(tt+1.6); }); },
    loop(p){ return HS.loopVoice('porchwindchime',p,ctx=>{
      let alive=true; const fire=()=>{ if(!alive)return; HS.ENGINES.porchwindchime.oneshot(HS.ac.currentTime,p); ctx._tm=setTimeout(fire, rnd(900,2200)); };
      fire(); ctx.stop=()=>{alive=false;clearTimeout(ctx._tm);}; }); }
  },
  {
    id: 'drivewaytire', name: 'Driveway tire sigh',
    oneshot(t,p){ const a=HS.ac; const n=a.createBufferSource(); n.buffer=HS.noiseBuf(1.5);
      const bp=HS.mkFilter('bandpass',120+p.x*400,1.2); const g=a.createGain();
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.35,t+.2); g.gain.exponentialRampToValueAtTime(0.0001,t+1.4);
      n.connect(bp); bp.connect(g); HS.connectOut(g); n.start(t); n.stop(t+1.5); },
  },
  {
    id: 'atticmoth', name: 'Attic moth flutter',
    oneshot(t,p){ const a=HS.ac; for(let i=0;i<12;i++){ const o=a.createOscillator(); o.type='sine';
      o.frequency.value=2000+rnd(-400,800)+p.y*1000; const g=a.createGain(); const tt=t+i*0.04;
      HS.envGain(g,tt,.001,.02,.05,.08); o.connect(g); HS.connectOut(g); o.start(tt); o.stop(tt+.1);} },
    loop(p){ return HS.loopVoice('atticmoth',p,ctx=>{
      let alive=true; const fire=()=>{ if(!alive)return; HS.ENGINES.atticmoth.oneshot(HS.ac.currentTime,p); ctx._tm=setTimeout(fire,(60/HS.bpm)*500); };
      fire(); ctx.stop=()=>{alive=false;clearTimeout(ctx._tm);}; }); }
  },
  {
    id: 'honeycomb', name: 'Honeycomb drone',
    oneshot(t,p){ const a=HS.ac; [1,1.25,1.5,1.75].forEach((r,i)=>{ const o=a.createOscillator(); o.type='sine';
      o.frequency.value=(110+p.x*40)*r; const g=a.createGain(); HS.envGain(g,t,.3,.8,.9,.12); o.connect(g); HS.connectOut(g); o.start(t); o.stop(t+2.2); }); },
    loop(p){ return HS.loopVoice('honeycomb',p,ctx=>{
      const a=HS.ac; const nodes=[]; [1,1.25,1.5].forEach(r=>{ const o=a.createOscillator(); o.type='sine'; o.frequency.value=120*r;
        const g=a.createGain(); g.gain.value=0.08; o.connect(g); HS.connectOut(g); o.start(); nodes.push(o); });
      ctx.stop=()=>nodes.forEach(o=>{try{o.stop();}catch(_){}}); }); }
  },
  {
    id: 'glassrain', name: 'Glass rain',
    oneshot(t,p){ const a=HS.ac; for(let i=0;i<20;i++){ const o=a.createOscillator(); o.type='sine';
      o.frequency.value=rnd(1200,6000); const g=a.createGain(); const tt=t+rnd(0,1.2);
      HS.envGain(g,tt,.001,.01,.08,.12); o.connect(g); HS.connectOut(g); o.start(tt); o.stop(tt+.12);} },
    loop(p){ return HS.loopVoice('glassrain',p,ctx=>{
      let alive=true; const fire=()=>{ if(!alive)return; HS.ENGINES.glassrain.oneshot(HS.ac.currentTime,p); ctx._tm=setTimeout(fire,1100); };
      fire(); ctx.stop=()=>{alive=false;clearTimeout(ctx._tm);}; }); }
  },
  {
    id: 'wirehum', name: 'Telephone wire hum',
    oneshot(t,p){ const a=HS.ac; const o=a.createOscillator(); o.type='sawtooth'; o.frequency.value=85+p.x*30;
      const f=HS.mkFilter('bandpass',400+p.y*800,6); const g=a.createGain(); HS.envGain(g,t,.05,.4,.5,.25);
      o.connect(f); f.connect(g); HS.connectOut(g); o.start(t); o.stop(t+1.1); },
  },
  {
    id: 'loftfan', name: 'Loft fan wobble',
    oneshot(t,p){ const a=HS.ac; const n=a.createBufferSource(); n.buffer=HS.noiseBuf(2);
      const lp=HS.mkFilter('lowpass',500+p.x*1200,0.7); const g=a.createGain(); g.gain.value=0.0001;
      const lfo=a.createOscillator(); lfo.frequency.value=0.8+p.y; const lg=a.createGain(); lg.gain.value=0.12;
      lfo.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.12,t);
      n.connect(lp); lp.connect(g); HS.connectOut(g); n.start(t); lfo.start(t); n.stop(t+2); lfo.stop(t+2); },
    loop(p){ return HS.loopVoice('loftfan',p,ctx=>{
      const a=HS.ac; const n=a.createBufferSource(); n.buffer=HS.noiseBuf(3); n.loop=true;
      const lp=HS.mkFilter('lowpass',700,0.7); const g=a.createGain(); g.gain.value=0.1;
      const lfo=a.createOscillator(); lfo.frequency.value=1.1; const lg=a.createGain(); lg.gain.value=0.05;
      lfo.connect(lg); lg.connect(g.gain); n.connect(lp); lp.connect(g); HS.connectOut(g); n.start(); lfo.start();
      ctx.stop=()=>{try{n.stop();lfo.stop();}catch(_){}}; }); }
  },
  {
    id: 'equalpulse', name: 'Equal-always pulse',
    oneshot(t,p){ const a=HS.ac; const o=a.createOscillator(); o.type='sine'; o.frequency.value=72;
      const g=a.createGain(); HS.envGain(g,t,.01,.08,.2,.55); o.connect(g); HS.connectOut(g); o.start(t); o.stop(t+.4);
      const o2=a.createOscillator(); o2.type='sine'; o2.frequency.value=96; const g2=a.createGain();
      HS.envGain(g2,t+.22,.01,.08,.25,.4); o2.connect(g2); HS.connectOut(g2); o2.start(t+.22); o2.stop(t+.7); },
    loop(p){ return HS.loopVoice('equalpulse',p,ctx=>{
      let alive=true; const fire=()=>{ if(!alive)return; HS.ENGINES.equalpulse.oneshot(HS.ac.currentTime,p); ctx._tm=setTimeout(fire,(60/HS.bpm)*2000); };
      fire(); ctx.stop=()=>{alive=false;clearTimeout(ctx._tm);}; }); }
  },
  {
    id: 'underthebed', name: 'Under-the-bed hush',
    oneshot(t,p){ const a=HS.ac; const n=a.createBufferSource(); n.buffer=HS.noiseBuf(2.5);
      const lp=HS.mkFilter('lowpass',180+p.x*220,0.8); const g=a.createGain(); HS.envGain(g,t,.5,1.2,1,.14);
      n.connect(lp); lp.connect(g); HS.connectOut(g); n.start(t); n.stop(t+2.8);
      const o=a.createOscillator(); o.type='sine'; o.frequency.value=55+p.y*10; const g2=a.createGain(); HS.envGain(g2,t,.4,1,.8,.1);
      o.connect(g2); HS.connectOut(g2); o.start(t); o.stop(t+2.5); },
    loop(p){ return HS.loopVoice('underthebed',p,ctx=>{
      const a=HS.ac; const n=a.createBufferSource(); n.buffer=HS.noiseBuf(4); n.loop=true;
      const lp=HS.mkFilter('lowpass',220,0.7); const g=a.createGain(); g.gain.value=0.11;
      n.connect(lp); lp.connect(g); HS.connectOut(g); n.start();
      const o=a.createOscillator(); o.type='sine'; o.frequency.value=58; const g2=a.createGain(); g2.gain.value=0.07;
      o.connect(g2); HS.connectOut(g2); o.start();
      ctx.stop=()=>{try{n.stop();o.stop();}catch(_){}}; }); }
  },
  {
    id: 'boomboomroom', name: 'Boom boom room',
    oneshot(t,p){ const a=HS.ac; const o=a.createOscillator(); o.type='sine';
      o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(38,t+.18);
      const g=a.createGain(); HS.envGain(g,t,.001,.08,.25,.9); o.connect(g); HS.connectOut(g); o.start(t); o.stop(t+.4);
      const n=a.createBufferSource(); n.buffer=HS.noiseBuf(0.15); const g2=a.createGain(); HS.envGain(g2,t,.001,.02,.08,.3);
      const hp=HS.mkFilter('highpass',1200,0.7); n.connect(hp); hp.connect(g2); HS.connectOut(g2); n.start(t); n.stop(t+.15); },
    loop(p){ return HS.loopVoice('boomboomroom',p,ctx=>{
      let alive=true,i=0; const fire=()=>{ if(!alive)return; HS.ENGINES.boomboomroom.oneshot(HS.ac.currentTime,p); i++; ctx._tm=setTimeout(fire,(60/HS.bpm)*1000*(i%2?1:1.5)); };
      fire(); ctx.stop=()=>{alive=false;clearTimeout(ctx._tm);}; }); }
  },
  {
    id: 'guitarwait', name: 'Guitar-waiting pad',
    oneshot(t,p){ const a=HS.ac; const freqs=[196,246.9,293.7,392]; freqs.forEach((f,i)=>{
      const o=a.createOscillator(); o.type='triangle'; o.frequency.value=f*(1+p.x*0.02);
      const g=a.createGain(); HS.envGain(g,t+i*.05,.2,.5,1.2,.12); o.connect(g); HS.connectOut(g); o.start(t); o.stop(t+2); }); },
    loop(p){ return HS.loopVoice('guitarwait',p,ctx=>{
      const a=HS.ac; const nodes=[]; [196,247,294].forEach(f=>{ const o=a.createOscillator(); o.type='triangle'; o.frequency.value=f;
        const g=a.createGain(); g.gain.value=0.07; const lfo=a.createOscillator(); lfo.frequency.value=0.12; const lg=a.createGain(); lg.gain.value=0.02;
        lfo.connect(lg); lg.connect(g.gain); o.connect(g); HS.connectOut(g); o.start(); lfo.start(); nodes.push(o,lfo); });
      ctx.stop=()=>nodes.forEach(n=>{try{n.stop();}catch(_){}}); }); }
  },
  {
    id: 'modemlullaby', name: 'Modem lullaby',
    oneshot(t,p){ const a=HS.ac; const seq=[1200,1400,1100,1600,900,1800]; seq.forEach((f,i)=>{
      const o=a.createOscillator(); o.type='square'; o.frequency.value=f*(0.8+p.x*0.4);
      const g=a.createGain(); const tt=t+i*0.09; HS.envGain(g,tt,.002,.05,.05,.15); o.connect(g); HS.connectOut(g); o.start(tt); o.stop(tt+.12); }); },
  },
  {
    id: 'softmomveil', name: 'Soft Mom veil',
    oneshot(t,p){ const a=HS.ac; const o=a.createOscillator(); o.type='sine'; o.frequency.value=220+p.x*80;
      const o2=a.createOscillator(); o2.type='sine'; o2.frequency.value=277+p.y*60;
      const g=a.createGain(); HS.envGain(g,t,.6,1.2,1.5,.14); o.connect(g); o2.connect(g); HS.connectOut(g);
      o.start(t); o2.start(t); o.stop(t+3.5); o2.stop(t+3.5); },
    loop(p){ return HS.loopVoice('softmomveil',p,ctx=>{
      const a=HS.ac; const o=a.createOscillator(); o.type='sine'; o.frequency.value=246;
      const o2=a.createOscillator(); o2.type='sine'; o2.frequency.value=311;
      const g=a.createGain(); g.gain.value=0.09; o.connect(g); o2.connect(g); HS.connectOut(g); o.start(); o2.start();
      ctx.stop=()=>{try{o.stop();o2.stop();}catch(_){}}; }); }
  },
];

function inventName() {
  return `${pick(NAME_BITS.feel)} ${pick(NAME_BITS.place)} ${pick(NAME_BITS.thing)}`.replace(/\b\w/g,c=>c.toUpperCase());
}

function registerNovel(def) {
  if (HS.ENGINES[def.id]) return;
  HS.reg(def.id, def.name, 50, def.oneshot, def.loop || null);
}

function ensureNovels() {
  NOVEL.forEach(registerNovel);
  invented = NOVEL.map(n => ({ id:n.id, name:n.name }));
  renderInvented();
}

function renderInvented() {
  const box = $('#inventedPads'); if (!box) return;
  box.innerHTML = invented.map(n => `
    <button class="pad" data-id="${n.id}">${esc(n.name)}<small>tap / long-loop</small></button>`).join('');
  box.querySelectorAll('.pad').forEach(el => {
    el.addEventListener('click', () => HS.playPad(el.dataset.id));
    let t; el.addEventListener('pointerdown', () => { t=setTimeout(()=>HS.playPad(el.dataset.id,{loopToggle:true}),420); });
    el.addEventListener('pointerup', () => clearTimeout(t));
    el.addEventListener('pointerleave', () => clearTimeout(t));
  });
}

function parsePrompt(text) {
  const t = (text||'').toLowerCase();
  const tags = [];
  if (/rain|storm|wet/.test(t)) tags.push('rain','glassrain','thunder');
  if (/heart|boom|drum|pulse/.test(t)) tags.push('boomboomroom','equalpulse','heartbeat');
  if (/bed|under|hush|night|sleep/.test(t)) tags.push('underthebed','softmomveil','pinkish');
  if (/guitar|string|wait/.test(t)) tags.push('guitarwait','spring','ukulele');
  if (/wind|porch|outside/.test(t)) tags.push('porchwindchime','wind','loftfan');
  if (/modem|wire|phone|digital/.test(t)) tags.push('modemlullaby','wirehum','modem');
  if (/kitchen|fridge|spoon|home/.test(t)) tags.push('fridgehum','spoonbell');
  if (/choir|pad|soft|mom/.test(t)) tags.push('softmomveil','choirpad','honeycomb');
  if (/attic|moth|flutter|insect/.test(t)) tags.push('atticmoth','insect');
  if (/stair|creak|wood/.test(t)) tags.push('staircreak');
  if (!tags.length) tags.push(pick(NOVEL).id, pick(['rain','drone','heartbeat','vinyl']));
  return [...new Set(tags)];
}

function generateFromPrompt() {
  const text = $('#famPrompt')?.value || '';
  const tags = parsePrompt(text);
  ensureNovels();
  HS.ensureAudio();
  // stop previous invented loops lightly
  const primary = tags[0];
  const bed = tags.find(id => HS.ENGINES[id]?.looper) || tags[0];
  // play oneshot cascade + start bed loop
  tags.slice(0,3).forEach((id,i) => setTimeout(() => { if (HS.ENGINES[id]) HS.playPad(id); }, i*180));
  setTimeout(() => { if (HS.ENGINES[bed]) HS.playPad(bed, { loopToggle: true }); }, 600);
  const name = inventName();
  const patch = {
    name,
    prompt: text || '(empty — surprise shape)',
    engines: tags,
    bed,
    xy: HS.getXY(),
    bpm: HS.bpm,
    honesty: 'Local generative engines. Grok/API wire not connected.',
  };
  $('#famOut').innerHTML = `
    <div class="card" style="margin:0;background:#140c10">
      <h3 style="margin-top:0">${esc(name)}</h3>
      <p class="lede">Engines: ${tags.map(esc).join(' · ')}</p>
      <p class="honest">Bed looping: <b>${esc(bed)}</b>. Shape with XY in Lab. Panic to stop.</p>
      <pre class="mono">${esc(JSON.stringify(patch,null,2))}</pre>
    </div>`;
  HS.toast('Family AI · ' + name);
  return patch;
}

function suggestLoop() {
  const bars = pick([4,8,8,16]);
  const struct = {
    title: inventName(),
    bpm: HS.bpm,
    bars,
    layers: [
      { role:'kick/heart', pad:'boomboomroom', pattern:'x...x...x...x...' },
      { role:'bed', pad: pick(['rain','underthebed','softmomveil','honeycomb']), pattern:'hold loop' },
      { role:'sparkle', pad: pick(['spoonbell','glassrain','porchwindchime','atticmoth']), pattern:'..x...x.' },
      { role:'human', note:'Guitar / voice / music box on top through real speakers' },
    ],
    drop: 'Bars ' + Math.floor(bars/2) + '–' + bars + ': open filter XY-Y, thin the bed',
    honesty: 'Structure suggestion only — you play it. Grok wire later for stems/lyrics.',
  };
  $('#famStruct').textContent = JSON.stringify(struct, null, 2);
  HS.toast('Loop structure sketched');
}

function surprise() {
  const prompts = [
    'rain under a bed while a heart keeps time and a guitar waits',
    'fridge humming like a constellation over soft boom boom',
    'porch chimes arguing with a modem lullaby',
    'attic moths counting equal-always pulses',
    'driveway tire sigh into honey drone',
    'stair creak choir with glass rain',
    'Soft Mom veil over boom boom room',
    'telephone wire hum that wants to be a hymn',
    'loft fan wobble under cricket field',
    'something I cannot name yet but my body knows',
  ];
  $('#famPrompt').value = pick(prompts);
  generateFromPrompt();
  // also invent a one-off ephemeral engine
  const id = 'surprise_' + Date.now().toString(36);
  const name = inventName();
  const base = pick(NOVEL);
  HS.reg(id, name, 60, (t,p) => base.oneshot(t,p), base.loop ? (p)=> {
    // wrap loop under new id
    return HS.loopVoice(id, p, (ctx) => {
      let alive=true;
      const fire=()=>{ if(!alive)return; HS.ENGINES[id].oneshot(HS.ac.currentTime,p); ctx._tm=setTimeout(fire, rnd(400,1400)); };
      fire(); ctx.stop=()=>{alive=false;clearTimeout(ctx._tm);};
    });
  } : null);
  invented.unshift({ id, name });
  renderInvented();
  setTimeout(() => HS.playPad(id, { loopToggle: true }), 800);
}

function nameWhat() {
  const n = inventName();
  const line = `${n} — ${pick(NAME_BITS.verb)} while ${pick(NAME_BITS.thing)} ${pick(NAME_BITS.verb)}.`;
  $('#famOut').innerHTML = `<p class="lede" style="font-size:1.1rem;color:var(--gold)">${esc(line)}</p>` + ($('#famOut').innerHTML||'');
  HS.toast(n);
}

function bind() {
  ensureNovels();
  $('#famGenBtn')?.addEventListener('click', generateFromPrompt);
  $('#famLoopBtn')?.addEventListener('click', suggestLoop);
  $('#famNameBtn')?.addEventListener('click', nameWhat);
  $('#surpriseBtn')?.addEventListener('click', surprise);
}

window.HSModules = window.HSModules || {};
const prevBoot = window.HSModules.boot;
window.HSModules.boot = (hs) => { try{prevBoot&&prevBoot(hs);}catch(_){} HS = hs; bind(); };
})();
