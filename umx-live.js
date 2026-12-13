import { UMX_HQ } from './umx-profile.js';
import { loadUmxModel } from './umx-model-store.js';
import { HOP_SECONDS, MAX_RTF, resample, smoothInstrumental, normalizeStrength, CROSSFADE_SECONDS, nextPlayback } from './umx-live-buffer.js';
const MODEL_HOP=Math.round(UMX_HQ.sampleRate*HOP_SECONDS);
let current=null;
function ramp(param, value, ctx, at=ctx.currentTime) {
  param.cancelScheduledValues(at);
  param.setValueAtTime(param.value,at);
  param.linearRampToValueAtTime(value,at+0.02);
}
export function stopUmx(processor, reason='Off') {
  const s=processor.umx;
  if(!s) {processor.umxStatus={phase:'off',message:reason};return;}
  processor.umx=null;
  if(current===processor) current=null;
  clearTimeout(s.timer);
  clearTimeout(s.captureTimer);
  s.reject?.(new Error('Stopped'));
  s.worker?.terminate();
  if(s.capture) {
    try {processor.source.disconnect(s.capture);}catch{}
    try{s.capture.port.postMessage('stop');s.capture.disconnect();}catch{}
  }
  try{s.silent?.disconnect();}catch{}
  try{s.wet?.disconnect();}catch{}
  for(const source of s.sources) {try{source.stop();source.disconnect();}catch{}}
  if(processor.context.state!=='closed') ramp(processor.dryGain.gain,1,processor.context);
  processor.umxStatus={phase:'off',message:reason};
  if(processor.context.state!=='closed')processor.refreshKaraokeDsp?.();
}
export function startUmx(processor) {
  if(processor.umx) return;
  if(processor.settings.bypass) throw new Error('Turn off Bypass first.');
  if(current && current!==processor) stopUmx(current,'Karaoke switched to another tab.');
  current=processor;
  const s={worker:null,capture:null,wet:null,silent:null,sources:new Set(),tails:[null,null],next:null,timer:null,captureTimer:null,reject:null,started:0};
  processor.umx=s;
  processor.refreshKaraokeDsp?.();
  processor.umxStatus={phase:'loading',message:'Loading local CPU model…'};
  const active=()=>processor.umx===s;
  const fail=e=>{if(active())stopUmx(processor,'Normal audio restored: '+(e?.message??String(e)));};
  const ctx=processor.context;
  const hop=Math.round(ctx.sampleRate*HOP_SECONDS);
  function request(data,transfer,timeout) {
    return new Promise((resolve,reject)=>{
      if(!active())return reject(new Error('Stopped'));
      s.reject=reject;
      s.timer=setTimeout(()=>{s.reject=null;reject(new Error('CPU processing deadline exceeded.'));},timeout);
      s.worker.onmessage=({data:m})=>{
        clearTimeout(s.timer);s.reject=null;
        if(m.type==='error') reject(new Error(m.message));else resolve(m);
      };
      s.worker.onerror=e=>{clearTimeout(s.timer);s.reject=null;reject(new Error(e.message||'ONNX worker failed.'));};
      try{s.worker.postMessage(data,transfer);}catch(e){clearTimeout(s.timer);s.reject=null;reject(e);}
    });
  }
  async function infer(left,right,timeout) {
    const l=resample(left,MODEL_HOP*2),r=resample(right,MODEL_HOP*2);
    const start=performance.now();
    const result=await request({type:'block',left:l,right:r},[l.buffer,r.buffer],timeout);
    const rtf=(performance.now()-start)/(HOP_SECONDS*1000);
    if(result.type!=='result'||!Number.isFinite(rtf)||rtf>MAX_RTF) throw new Error('CPU too slow for continuous karaoke (RTF '+rtf.toFixed(2)+').');
    return {result,rtf};
  }
  (async()=>{
    const bytes=await loadUmxModel();if(!active())return;
    s.worker=new Worker(chrome.runtime.getURL('dist/umx-worker.js'),{type:'module'});
    await request({type:'init',bytes,runtime:chrome.runtime.getURL('vendor/ort/')},[bytes],60000);
    if(!active())return;
    processor.umxStatus={phase:'loading',message:'Checking CPU speed…'};
    await infer(new Float32Array(MODEL_HOP*2),new Float32Array(MODEL_HOP*2),15000).catch(async e=>{
      // The first actual inference may compile kernels; measure a second run.
      if(!active())throw e;
      if(!/CPU too slow/.test(e.message))throw e;
    });
    await infer(new Float32Array(MODEL_HOP*2),new Float32Array(MODEL_HOP*2),5000);
    if(!active())return;
    await ctx.audioWorklet.addModule(chrome.runtime.getURL('umx-capture-worklet.js'));
    if(!active())return;
    s.capture=new AudioWorkletNode(ctx,'umx-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{hop}});
    s.silent=ctx.createGain();s.silent.gain.value=0;
    s.wet=ctx.createGain();s.wet.gain.value=0;
    s.wet.connect(processor.analyser);
    s.capture.connect(s.silent);s.silent.connect(ctx.destination);
    const armCaptureWatchdog=()=>{
      clearTimeout(s.captureTimer);
      s.captureTimer=setTimeout(()=>fail(new Error('Live audio capture stalled.')),2000);
    };
    s.capture.onprocessorerror=()=>fail(new Error('AudioWorklet failed.'));
    s.capture.port.onmessage=async({data})=>{
      if(!active())return;
      if(data.type==='overflow')return fail(new Error('CPU could not keep up.'));
      if(data.type!=='window')return;
      armCaptureWatchdog();
      try{
        const {result,rtf}=await infer(data.left,data.right,Math.ceil(HOP_SECONDS*1000));
        if(!active())return;
        const audio=ctx.createBuffer(2,hop,ctx.sampleRate);
        for(let c=0;c<2;c++){
          const smoothed=smoothInstrumental(result.instrumental[c],result.vocals[c],MODEL_HOP,s.tails[c],normalizeStrength(processor.umxStrength),Math.round(UMX_HQ.sampleRate*CROSSFADE_SECONDS));
          s.tails[c]=smoothed.tail;
          audio.copyToChannel(resample(smoothed.output,hop),c);
        }
        const at=nextPlayback(ctx.currentTime,s.next);
        const source=ctx.createBufferSource();source.buffer=audio;source.connect(s.wet);
        s.sources.add(source);source.onended=()=>{s.sources.delete(source);source.disconnect();};
        source.start(at);
        if(s.next===null){
          ramp(processor.dryGain.gain,0,ctx,at);ramp(s.wet.gain,1,ctx,at);
        }
        s.next=at+audio.duration;
        s.capture.port.postMessage('ack');
        const delayMs=Number.isFinite(data.endFrame)?Math.max(0,Math.round((at-data.endFrame/ctx.sampleRate+1.5*hop/ctx.sampleRate)*1000)):null;
        processor.umxStatus={phase:'live',message:'AI Karaoke on · CPU RTF '+rtf.toFixed(2)+(delayMs===null?'':' · ~'+delayMs+' ms buffer')+' · video not synchronized',rtf,delayMs};
      }catch(e){fail(e);}
    };
    processor.umxStatus={phase:'buffering',message:'Buffering live tab audio…'};
    armCaptureWatchdog();
    processor.source.connect(s.capture);
  })().catch(fail);
}
