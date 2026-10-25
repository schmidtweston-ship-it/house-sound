/* House Sound — I/O Studio: phone→PC input, monitor, record, WAV export path */
(() => {
'use strict';
let HS, monitorOn=false, monNode=null, monStream=null, meterRaf=0;
let ioRec=null, ioChunks=[], ioStream=null;

function $(s){ return document.querySelector(s); }

async function refreshDevices() {
  try {
    // permission first so labels appear
    const tmp = await navigator.mediaDevices.getUserMedia({ audio: true });
    tmp.getTracks().forEach(t => t.stop());
  } catch (e) {
    $('#ioStatus').textContent = 'Mic permission needed to list inputs';
    return;
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  const inputs = devices.filter(d => d.kind === 'audioinput');
  const sel = $('#ioInput'); if (!sel) return;
  const cur = HS.ioDeviceId || sel.value;
  sel.innerHTML = '<option value="">Default system input</option>' +
    inputs.map(d => `<option value="${d.deviceId}">${d.label || 'Input '+d.deviceId.slice(0,6)}</option>`).join('');
  if (cur) sel.value = cur;
  HS.ioDeviceId = sel.value || '';
  $('#ioStatus').textContent = inputs.length + ' input(s) · pick phone/interface line';
}

async function getInputStream() {
  const want = HS.ioDeviceId || $('#ioInput')?.value || '';
  HS.ioDeviceId = want;
  const base = want
    ? { deviceId: { exact: want }, echoCancellation:false, noiseSuppression:false, autoGainControl:false }
    : { echoCancellation:false, noiseSuppression:false, autoGainControl:false };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: base });
  } catch (_) {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

function stopMonitor() {
  monitorOn = false;
  $('#ioMonitor')?.classList.remove('sel');
  cancelAnimationFrame(meterRaf);
  try { monNode && monNode.disconnect(); } catch(_){}
  monNode = null;
  if (monStream) { monStream.getTracks().forEach(t => t.stop()); monStream = null; }
  const m = $('#ioMeter'); if (m) m.style.width = '0%';
}

async function toggleMonitor() {
  if (monitorOn) { stopMonitor(); HS.toast('Monitor off'); return; }
  HS.ensureAudio();
  monStream = await getInputStream();
  const src = HS.ac.createMediaStreamSource(monStream);
  const g = HS.ac.createGain(); g.gain.value = 0.85;
  // subtle highpass to reduce rumble when monitoring phone line
  const hp = HS.ac.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=40;
  src.connect(hp); hp.connect(g); HS.connectOut(g);
  monNode = g;
  monitorOn = true;
  $('#ioMonitor')?.classList.add('sel');
  HS.toast('Monitoring input — watch for feedback');
  // meter
  const an = HS.ac.createAnalyser(); an.fftSize = 256;
  g.connect(an);
  const data = new Uint8Array(an.frequencyBinCount);
  const tick = () => {
    if (!monitorOn) return;
    an.getByteTimeDomainData(data);
    let peak = 0;
    for (let i=0;i<data.length;i++){ const v=Math.abs(data[i]-128); if(v>peak)peak=v; }
    const pct = Math.min(100, (peak/128)*140);
    const m = $('#ioMeter'); if (m) m.style.width = pct + '%';
    meterRaf = requestAnimationFrame(tick);
  };
  tick();
}

async function startIoRec() {
  if (ioRec) return;
  ioStream = await getInputStream();
  ioChunks = [];
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  ioRec = new MediaRecorder(ioStream, { mimeType: mime });
  ioRec.ondataavailable = e => { if (e.data.size) ioChunks.push(e.data); };
  ioRec.onstop = async () => {
    const blob = new Blob(ioChunks, { type: mime });
    // save into main takes DB via HS if possible — decode + offer WAV
    try {
      HS.ensureAudio();
      const ab = await blob.arrayBuffer();
      const buffer = await HS.ac.decodeAudioData(ab.slice(0));
      // export WAV immediately for phone reverse path
      const chans = [];
      for (let c=0;c<buffer.numberOfChannels;c++) chans.push(buffer.getChannelData(c));
      const wav = HS.encodeWav(chans, buffer.sampleRate);
      const name = 'house-sound-io-' + new Date().toISOString().replace(/[:.]/g,'-') + '.wav';
      HS.downloadBlob(wav, name);
      // also push to deck empty slot
      HS.addBufferToDeck(buffer, 'I/O input');
      $('#ioRecStatus').textContent = 'Saved WAV + Deck · ' + name;
      HS.toast('I/O capture → WAV download + Loop Deck');
    } catch (e) {
      console.warn(e);
      HS.downloadBlob(blob, 'house-sound-io.webm');
      $('#ioRecStatus').textContent = 'Saved webm (decode failed)';
    }
    ioStream?.getTracks().forEach(t => t.stop());
    ioStream = null;
  };
  ioRec.start(100);
  $('#ioRecBtn').classList.add('on');
  $('#ioRecStatus').textContent = 'Recording selected input…';
}

function stopIoRec() {
  if (!ioRec) return;
  ioRec.stop(); ioRec = null;
  $('#ioRecBtn').classList.remove('on');
}

function bind() {
  $('#ioRefresh')?.addEventListener('click', refreshDevices);
  $('#ioMonitor')?.addEventListener('click', () => toggleMonitor().catch(e => HS.toast(String(e.message||e))));
  $('#ioInput')?.addEventListener('change', e => {
    HS.ioDeviceId = e.target.value || '';
    if (monitorOn) { stopMonitor(); toggleMonitor(); }
  });
  $('#ioRecBtn')?.addEventListener('click', () => startIoRec().catch(e => HS.toast(String(e.message||e))));
  $('#ioRecStop')?.addEventListener('click', stopIoRec);
  // MediaStream / AudioWorklet note in status
  $('#ioStatus').textContent = 'Local MediaStream path ready · AudioWorklet optional later';
  if (navigator.mediaDevices?.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => refreshDevices());
  }
}

window.HSModules = window.HSModules || {};
const prevPanic = window.HSModules.panic;
const prevBoot = window.HSModules.boot;
window.HSModules.panic = () => { try{prevPanic&&prevPanic();}catch(_){} stopMonitor(); stopIoRec(); };
window.HSModules.boot = (hs) => { try{prevBoot&&prevBoot(hs);}catch(_){} HS = hs; bind(); };
})();
