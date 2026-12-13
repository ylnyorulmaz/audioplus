import { UMX_HQ } from './umx-profile.js';
import { decodeAudioFile, stereoWavBlob } from './mdx-audio.js';
const $ = id => document.getElementById(id);
let worker, pending, ready = false, busy = false, urls = [], generation = 0;
const status = text => { $('status').textContent = text; };
function update() {
  $('load').disabled = busy; $('run').disabled = busy || !ready || !$('audio').files.length;
  $('stop').disabled = !worker && !busy; $('model').disabled = busy;
  $('audio').disabled = busy; $('block').disabled = busy;
}
function clearOutputs() {
  urls.forEach(URL.revokeObjectURL); urls = [];
  for (const id of ['vocals','instrumental']) { $(id).removeAttribute('src'); $(id).load(); }
}
function release() {
  generation++;
  pending?.reject(new Error('Cancelled.'));
  pending = null;
  worker?.terminate(); worker = null; ready = false; busy = false;
  clearOutputs(); update();
}
function request(data, transfer = []) {
  return new Promise((resolve, reject) => {
    if (pending || !worker) return reject(new Error('Worker unavailable or busy.'));
    const timer = setTimeout(() => { release(); status('Worker timed out; model released.'); }, 60000);
    pending = { resolve: x => { clearTimeout(timer); resolve(x); }, reject: e => { clearTimeout(timer); reject(e); } };
    try { worker.postMessage(data, transfer); } catch (e) { pending.reject(e); pending = null; }
  });
}
function createWorker() {
  worker = new Worker(chrome.runtime.getURL('dist/umx-worker.js'), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const p = pending; pending = null;
    if (data.type === 'error') p?.reject(new Error(data.message)); else p?.resolve(data);
  };
  worker.onerror = e => { const p = pending; pending = null; p?.reject(new Error(e.message || 'Worker failed.')); };
}
$('load').onclick = async () => {
  release();
  const file = $('model').files[0];
  if (!file || file.size !== UMX_HQ.bytes) return status('Choose the exact 35,623,512-byte ONNX model.');
  const token = generation; busy = true; update();
  try {
    status('Loading and verifying model…');
    const bytes = await file.arrayBuffer(); if (token !== generation) return;
    createWorker();
    await request({ type:'init', bytes, runtime:chrome.runtime.getURL('vendor/ort/') }, [bytes]);
    if (token !== generation) return;
    ready = true; status('CPU/WASM model ready.');
  } catch (e) { if (token === generation) { release(); status(e.message); } }
  finally { if (token === generation) { busy = false; update(); } }
};
$('run').onclick = async () => {
  const token = generation; busy = true; update(); clearOutputs();
  try {
    const file = $('audio').files[0];
    if (!file || file.size > 32 * 1024 * 1024) throw new Error('Choose an audio file under 32 MB.');
    status('Decoding locally…');
    const decoded = await decodeAudioFile(file, UMX_HQ);
    if (token !== generation) return;
    const length = Math.min(decoded.left.length, 30 * UMX_HQ.sampleRate);
    const step = Math.round(Number($('block').value) * UMX_HQ.sampleRate);
    const result = { vocals: [new Float32Array(length),new Float32Array(length)], instrumental: [new Float32Array(length),new Float32Array(length)] };
    let totalMs = 0, worst = 0, runs = 0;
    const started = performance.now();
    for (let i = 0; i < length; i += step) {
      const end = Math.min(length, i + step);
      const left = decoded.left.slice(i, end), right = decoded.right.slice(i, end);
      const block = await request({ type:'block', left,right }, [left.buffer,right.buffer]);
      if (token !== generation) return;
      totalMs += block.ms; worst = Math.max(worst,block.rtf); runs++;
      for (const stem of ['vocals','instrumental']) for (let c=0;c<2;c++) result[stem][c].set(block[stem][c],i);
      status('Processed '+Math.min(length,i+step)+' / '+length+' samples');
    }
    for (const stem of ['vocals','instrumental']) {
      const url = URL.createObjectURL(stereoWavBlob(...result[stem],UMX_HQ.sampleRate)); urls.push(url); $(stem).src = url;
    }
    const duration = length / UMX_HQ.sampleRate;
    status(runs+' blocks · processing RTF '+(totalMs/1000/duration).toFixed(3)+' · worst block RTF '+worst.toFixed(3)+' · wall RTF '+((performance.now()-started)/1000/duration).toFixed(3)+' (not live latency)');
  } catch(e) { if (token === generation) { release(); status(e.message); } }
  finally { if (token === generation) { busy = false; update(); } }
};
$('stop').onclick = () => { release(); status('Stopped; model released.'); };
$('audio').onchange = update;
window.addEventListener('pagehide',release);
update();
