/* House Sound — DJ / Sample Drop + IndexedDB library */
(() => {
'use strict';
let HS, lib = [], current = null, sourceNode = null, gainNode = null, loopOn = false;
let cueIn = 0, cueOut = 1, playhead = 0, hot = [0, 0.25, 0.5], anim = 0;
const DB = 'house-sound-samples';
const STORE = 'samples';

function $(s){ return document.querySelector(s); }

function openSampDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbSave(item) {
  const db = await openSampDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function idbLoadAll() {
  const db = await openSampDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => rej(req.error);
  });
}
async function idbRemove(id) {
  const db = await openSampDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

async function ingestFiles(files) {
  HS.ensureAudio();
  for (const file of files) {
    try {
      const ab = await file.arrayBuffer();
      const buffer = await HS.ac.decodeAudioData(ab.slice(0));
      const item = {
        id: 's_' + Date.now() + '_' + Math.random().toString(36).slice(2,7),
        name: file.name,
        type: file.type || 'audio',
        added: Date.now(),
        duration: buffer.duration,
        blob: new Blob([ab], { type: file.type || 'audio/wav' }),
      };
      // store blob in IDB; keep buffer in memory for current
      await idbSave(item);
      lib.push({ ...item, buffer });
      HS.toast('Imported · ' + file.name);
    } catch (e) {
      HS.toast('Could not decode ' + file.name);
      console.warn(e);
    }
  }
  renderList();
  if (lib.length) selectSample(lib[lib.length - 1].id);
}

async function hydrate() {
  try {
    const rows = await idbLoadAll();
    HS.ensureAudio();
    for (const row of rows) {
      try {
        const ab = await row.blob.arrayBuffer();
        const buffer = await HS.ac.decodeAudioData(ab.slice(0));
        lib.push({ ...row, buffer });
      } catch (_) {}
    }
    renderList();
    if (lib.length) selectSample(lib[0].id);
  } catch (e) { console.warn('samp hydrate', e); }
}

function selectSample(id) {
  current = lib.find(x => x.id === id) || null;
  cueIn = 0; cueOut = 1; playhead = 0;
  drawWave();
  const m = $('#sampMeta');
  if (m && current) m.textContent = `${current.name} · ${current.duration.toFixed(2)}s · cue ${fmt(cueIn*current.duration)}–${fmt(cueOut*current.duration)}`;
  else if (m) m.textContent = 'No sample loaded';
  renderList();
}

function fmt(s){ const m=Math.floor(s/60); const ss=(s%60).toFixed(2); return m+':'+ss.padStart(5,'0'); }

function renderList() {
  const box = $('#sampList'); if (!box) return;
  if (!lib.length) { box.innerHTML = '<p class="lede">Library empty — drop DJ exports / AI downloads here.</p>'; return; }
  box.innerHTML = lib.map(s => `
    <div class="samp-card ${current&&current.id===s.id?'armed':''}" data-id="${s.id}">
      <div>
        <div class="title">${esc(s.name)}</div>
        <div class="meta">${s.duration.toFixed(2)}s · ${new Date(s.added).toLocaleString()}</div>
      </div>
      <div class="row">
        <button class="btn soft" data-a="load">Load</button>
        <button class="btn soft" data-a="deck">→ Deck</button>
        <button class="btn danger" data-a="del">✕</button>
      </div>
    </div>`).join('');
  box.onclick = async e => {
    const card = e.target.closest('[data-id]'); if (!card) return;
    const id = card.dataset.id;
    const act = e.target.closest('[data-a]')?.dataset.a;
    if (act === 'del') {
      lib = lib.filter(x => x.id !== id);
      await idbRemove(id);
      if (current?.id === id) current = null;
      renderList(); drawWave(); return;
    }
    if (act === 'deck') {
      const s = lib.find(x => x.id === id); if (!s) return;
      const buf = sliceBuffer(s.buffer, 0, 1);
      HS.addBufferToDeck(buf, s.name);
      return;
    }
    selectSample(id);
  };
}
function esc(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function sliceBuffer(buffer, a, b) {
  const sr = buffer.sampleRate;
  const start = Math.floor(a * buffer.length);
  const end = Math.floor(b * buffer.length);
  const len = Math.max(1, end - start);
  const out = HS.ac.createBuffer(buffer.numberOfChannels, len, sr);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    out.getChannelData(c).set(buffer.getChannelData(c).subarray(start, end));
  }
  return out;
}

function drawWave() {
  const canvas = $('#sampWave'); if (!canvas) return;
  const dpr = devicePixelRatio || 1;
  const w = canvas.clientWidth || 600, h = canvas.clientHeight || 96;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle = '#0e080c'; ctx.fillRect(0,0,w,h);
  if (!current?.buffer) return;
  const data = current.buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / w));
  ctx.strokeStyle = '#d4b483'; ctx.beginPath();
  for (let x = 0; x < w; x++) {
    let min=1,max=-1;
    for (let i=0;i<step;i++){ const v=data[x*step+i]||0; if(v<min)min=v; if(v>max)max=v; }
    const y1 = (1-max)*0.5*h, y2=(1-min)*0.5*h;
    ctx.moveTo(x,y1); ctx.lineTo(x,y2);
  }
  ctx.stroke();
  // cue region
  ctx.fillStyle = 'rgba(143,217,176,.18)';
  ctx.fillRect(cueIn*w, 0, Math.max(2,(cueOut-cueIn)*w), h);
  ctx.fillStyle = '#8fd9b0'; ctx.fillRect(cueIn*w,0,2,h); ctx.fillRect(cueOut*w-2,0,2,h);
  hot.forEach((p,i)=>{ ctx.fillStyle=['#ffb36b','#d9a3f5','#7ec8e3'][i]; ctx.fillRect(p*w-1,0,2,h); });
  if (playhead>0){ ctx.fillStyle='#ff8a6b'; ctx.fillRect(playhead*w-1,0,2,h); }
}

function stop() {
  try { sourceNode && sourceNode.stop(); } catch(_){}
  sourceNode = null;
  cancelAnimationFrame(anim);
}

function play(fromNorm) {
  if (!current?.buffer) { HS.toast('Load a sample first'); return; }
  stop();
  const a = HS.ensureAudio();
  const startN = fromNorm != null ? fromNorm : cueIn;
  const endN = loopOn ? cueOut : Math.min(1, cueOut);
  const buf = current.buffer;
  const offset = startN * buf.duration;
  const dur = Math.max(0.05, (endN - startN) * buf.duration);
  sourceNode = a.createBufferSource();
  sourceNode.buffer = buf;
  // BPM sync: stretch playback rate roughly
  const sync = $('#sampSync')?.value === 'on';
  if (sync) {
    // assume 4-bar loop at unknown bpm — keep 1.0 unless user tagged; soft nudge toward master feel
    sourceNode.playbackRate.value = 1;
  }
  gainNode = a.createGain(); gainNode.gain.value = 0.9;
  sourceNode.connect(gainNode); HS.connectOut(gainNode);
  if (loopOn) {
    sourceNode.loop = true;
    sourceNode.loopStart = cueIn * buf.duration;
    sourceNode.loopEnd = cueOut * buf.duration;
    sourceNode.start(0, offset);
  } else {
    sourceNode.start(0, offset, dur);
  }
  const t0 = a.currentTime;
  const tick = () => {
    if (!sourceNode) return;
    const elapsed = (a.currentTime - t0) * (sourceNode.playbackRate.value || 1);
    let pos = startN + (elapsed / buf.duration);
    if (loopOn) {
      const span = cueOut - cueIn;
      pos = cueIn + ((pos - cueIn) % span + span) % span;
    }
    playhead = Math.min(1, pos);
    drawWave();
    anim = requestAnimationFrame(tick);
  };
  tick();
  sourceNode.onended = () => { if (!loopOn) { sourceNode = null; cancelAnimationFrame(anim); } };
}

function bind() {
  const dz = $('#dropzone');
  const file = $('#sampFile');
  dz?.addEventListener('click', () => file?.click());
  file?.addEventListener('change', () => { if (file.files?.length) ingestFiles([...file.files]); file.value=''; });
  ['dragenter','dragover'].forEach(ev => dz?.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => dz?.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz?.addEventListener('drop', e => {
    const files = [...(e.dataTransfer?.files||[])].filter(f => /audio|\.mp3|\.wav|\.m4a|\.webm|\.ogg/i.test(f.type+' '+f.name));
    if (files.length) ingestFiles(files); else HS.toast('Drop audio files (mp3/wav/m4a/webm)');
  });
  $('#sampPlay')?.addEventListener('click', () => play());
  $('#sampStop')?.addEventListener('click', stop);
  $('#sampLoop')?.addEventListener('click', () => {
    loopOn = !loopOn; $('#sampLoop').classList.toggle('sel', loopOn);
    HS.toast(loopOn ? 'Loop region on' : 'Loop region off');
  });
  $('#sampCueIn')?.addEventListener('click', () => { cueIn = playhead || 0; if (cueIn >= cueOut) cueOut = Math.min(1, cueIn+0.05); drawWave(); });
  $('#sampCueOut')?.addEventListener('click', () => { cueOut = playhead || 1; if (cueOut <= cueIn) cueIn = Math.max(0, cueOut-0.05); drawWave(); });
  $('#sampHot1')?.addEventListener('click', () => play(hot[0]));
  $('#sampHot2')?.addEventListener('click', () => play(hot[1]));
  $('#sampHot3')?.addEventListener('click', () => play(hot[2]));
  // long-press hot to set
  [['sampHot1',0],['sampHot2',1],['sampHot3',2]].forEach(([id,i]) => {
    const el = $('#'+id); if (!el) return;
    let t;
    el.addEventListener('pointerdown', () => { t = setTimeout(() => { hot[i]=playhead||cueIn; drawWave(); HS.toast('Hot '+(i+1)+' set'); }, 550); });
    el.addEventListener('pointerup', () => clearTimeout(t));
    el.addEventListener('pointerleave', () => clearTimeout(t));
  });
  $('#sampToDeck')?.addEventListener('click', () => {
    if (!current?.buffer) return HS.toast('Load a sample first');
    const buf = sliceBuffer(current.buffer, cueIn, cueOut);
    HS.addBufferToDeck(buf, current.name + ' region');
  });
  const wave = $('#sampWave');
  wave?.addEventListener('click', e => {
    if (!current) return;
    const r = wave.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    playhead = Math.max(0, Math.min(1, x));
    if (e.shiftKey) { cueOut = playhead; if (cueOut <= cueIn) cueIn = Math.max(0, cueOut-0.05); }
    else if (e.altKey) { cueIn = playhead; if (cueIn >= cueOut) cueOut = Math.min(1, cueIn+0.05); }
    drawWave();
  });
  hydrate();
}

window.HSModules = window.HSModules || {};
const prevPanic = window.HSModules.panic;
const prevBoot = window.HSModules.boot;
window.HSModules.panic = () => { try{prevPanic&&prevPanic();}catch(_){} stop(); };
window.HSModules.boot = (hs) => { try{prevBoot&&prevBoot(hs);}catch(_){} HS = hs; bind(); };
})();
