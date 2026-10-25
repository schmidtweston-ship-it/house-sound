/* House Sound — Add Drum: record/upload one-shots → pads */
(() => {
'use strict';
let HS, drums = [], pendingBuf = null, mediaRec = null, chunks = [], stream = null;
const DB = 'house-sound-drums', STORE = 'drums';
function $(s){ return document.querySelector(s); }
function esc(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function openDB() {
  return new Promise((res,rej)=>{
    const r=indexedDB.open(DB,1);
    r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});
    r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);
  });
}
async function save(row){ const db=await openDB(); return new Promise((res,rej)=>{ const tx=db.transaction(STORE,'readwrite'); tx.objectStore(STORE).put(row); tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error); }); }
async function loadAll(){ const db=await openDB(); return new Promise((res,rej)=>{ const req=db.transaction(STORE,'readonly').objectStore(STORE).getAll(); req.onsuccess=()=>res(req.result||[]); req.onerror=()=>rej(req.error); }); }
async function remove(id){ const db=await openDB(); return new Promise((res,rej)=>{ const tx=db.transaction(STORE,'readwrite'); tx.objectStore(STORE).delete(id); tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error); }); }

function registerPad(drum) {
  const id = drum.id;
  if (HS.ENGINES[id]) return;
  HS.reg(id, drum.name, 40, (t) => {
    const a = HS.ac;
    const src = a.createBufferSource();
    src.buffer = drum.buffer;
    const g = a.createGain(); g.gain.value = 0.9;
    src.connect(g); HS.connectOut(g);
    src.start(t);
  }, (p) => HS.loopVoice(id, p, (ctx) => {
    let alive = true;
    const fire = () => {
      if (!alive) return;
      HS.ENGINES[id].oneshot(HS.ac.currentTime, p||{});
      ctx._tm = setTimeout(fire, (60 / HS.bpm) * 1000);
    };
    fire();
    ctx.stop = () => { alive = false; clearTimeout(ctx._tm); };
  }));
}

async function hydrate() {
  try {
    const rows = await loadAll();
    HS.ensureAudio();
    for (const row of rows) {
      try {
        const ab = await row.blob.arrayBuffer();
        const buffer = await HS.ac.decodeAudioData(ab.slice(0));
        const d = { ...row, buffer };
        drums.push(d);
        registerPad(d);
      } catch(_){}
    }
    render();
    HS.renderPads();
  } catch(e){ console.warn(e); }
}

function render() {
  const box = $('#drumList'); if (!box) return;
  if (!drums.length) { box.innerHTML = '<p class="lede">No custom drums yet — record a pot, clap, or upload a hit.</p>'; return; }
  box.innerHTML = drums.map(d => `
    <div class="drum-card">
      <div class="n">●</div>
      <div>
        <div class="title">${esc(d.name)}</div>
        <div class="meta">${d.duration?.toFixed?.(2)||'?'}s · in Lab pads as “${esc(d.name)}”</div>
      </div>
      <div class="row">
        <button class="btn soft" data-id="${d.id}" data-a="play">Play</button>
        <button class="btn soft" data-id="${d.id}" data-a="loop">Loop</button>
        <button class="btn danger" data-id="${d.id}" data-a="del">✕</button>
      </div>
    </div>`).join('');
  box.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const d = drums.find(x => x.id === b.dataset.id); if (!d) return;
    if (b.dataset.a === 'play') HS.playPad(d.id);
    if (b.dataset.a === 'loop') HS.playPad(d.id, { loopToggle: true });
    if (b.dataset.a === 'del') {
      drums = drums.filter(x => x.id !== d.id);
      await remove(d.id);
      delete HS.ENGINES[d.id];
      if (HS.looping.has(d.id)) { try{HS.looping.get(d.id).stop();}catch(_){} HS.looping.delete(d.id); }
      render(); HS.renderPads();
    }
  };
}

async function decodePending(blob, name) {
  HS.ensureAudio();
  const ab = await blob.arrayBuffer();
  pendingBuf = await HS.ac.decodeAudioData(ab.slice(0));
  pendingBuf._blob = blob;
  pendingBuf._name = name;
  $('#drumStatus').textContent = `Ready · ${pendingBuf.duration.toFixed(2)}s — name it and Save to pads`;
  // preview
  const src = HS.ac.createBufferSource(); src.buffer = pendingBuf;
  const g = HS.ac.createGain(); g.gain.value = 0.85;
  src.connect(g); HS.connectOut(g); src.start();
}

async function startRec() {
  if (mediaRec) { stopRec(); return; }
  HS.ensureAudio();
  const want = HS.ioDeviceId;
  const constraints = want
    ? { audio: { deviceId: { exact: want }, echoCancellation:false, noiseSuppression:false } }
    : { audio: true };
  try { stream = await navigator.mediaDevices.getUserMedia(constraints); }
  catch { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  chunks = [];
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  mediaRec = new MediaRecorder(stream, { mimeType: mime });
  mediaRec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  mediaRec.onstop = async () => {
    const blob = new Blob(chunks, { type: mime });
    await decodePending(blob, 'drum-hit');
    stream?.getTracks().forEach(t => t.stop());
    stream = null;
  };
  mediaRec.start();
  $('#drumRecBtn').classList.add('on');
  $('#drumRecBtn').textContent = 'Stop';
  $('#drumStatus').textContent = 'Recording one-shot… hit it now';
}
function stopRec() {
  if (!mediaRec) return;
  mediaRec.stop(); mediaRec = null;
  $('#drumRecBtn').classList.remove('on');
  $('#drumRecBtn').textContent = 'Record one-shot';
}

async function savePad() {
  if (!pendingBuf) { HS.toast('Record or upload a hit first'); return; }
  const name = ($('#drumName')?.value || pendingBuf._name || 'Custom drum').trim() || 'Custom drum';
  const id = 'udrum_' + Date.now().toString(36);
  const blob = pendingBuf._blob || new Blob();
  const row = { id, name, blob, duration: pendingBuf.duration, added: Date.now() };
  await save(row);
  const d = { ...row, buffer: pendingBuf };
  drums.push(d);
  registerPad(d);
  pendingBuf = null;
  $('#drumName').value = '';
  $('#drumStatus').textContent = `Saved “${name}” — tap it in Weird Lab or here`;
  render(); HS.renderPads();
  HS.toast('Drum pad added · ' + name);
}

function bind() {
  $('#drumRecBtn')?.addEventListener('click', () => startRec());
  $('#drumUploadBtn')?.addEventListener('click', () => $('#drumFile')?.click());
  $('#drumFile')?.addEventListener('change', async () => {
    const f = $('#drumFile').files?.[0]; if (!f) return;
    await decodePending(f, f.name.replace(/\.[^.]+$/,''));
    $('#drumFile').value = '';
  });
  $('#drumSaveBtn')?.addEventListener('click', savePad);
  hydrate();
}

window.HSModules = window.HSModules || {};
const prevBoot = window.HSModules.boot;
window.HSModules.boot = (hs) => { try{prevBoot&&prevBoot(hs);}catch(_){} HS = hs; bind(); };
})();
