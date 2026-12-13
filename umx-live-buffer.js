export const HOP_SECONDS = 0.5;
export const MAX_RTF = 0.9;
export const PLAYBACK_LEAD = 0.15;
export function resample(input, length) {
  if (input.length === length) return input;
  const out = new Float32Array(length);
  const ratio = input.length / length;
  for (let i = 0; i < length; i++) {
    const x = i * ratio, j = Math.floor(x), w = x - j;
    out[i] = input[j] * (1-w) + input[Math.min(j+1,input.length-1)] * w;
  }
  return out;
}
// A one-second context window advances by 500 ms. Use the middle half
// to reduce boundary effects of the bidirectional network.
export function centerHop(samples, hop) {
  if (samples.length !== 2*hop) throw new Error('Invalid UMX window.');
  const start = Math.floor(hop/2);
  return samples.slice(start,start+hop);
}
export function nextPlayback(now, next) {
  if (next == null) return now + PLAYBACK_LEAD;
  if (next < now + 0.01) throw new Error('Audio buffer underrun.');
  return next;
}

export const CROSSFADE_SECONDS = 0.04;
export function normalizeStrength(value) {
  const n=Number(value);
  return Number.isFinite(n)?Math.max(70,Math.min(100,n)):90;
}
// Consecutive overlapping windows estimate the same PCM samples differently.
// Blend the previous prediction's look-ahead with the current block at the
// same sample positions. No inserted, removed or duplicated playback samples.
export function smoothInstrumental(instrumental,vocals,hop,previousTail,strength=90,fadeSamples=Math.round(hop*0.08)) {
  if(instrumental.length!==2*hop||vocals.length!==2*hop)throw new Error('Invalid UMX stereo stem window.');
  const start=Math.floor(hop/2),end=start+hop;
  const fade=Math.max(0,Math.min(fadeSamples,hop,2*hop-end));
  const remaining=1-normalizeStrength(strength)/100;
  const mixAt=i=>instrumental[i]+remaining*vocals[i];
  const output=new Float32Array(hop),tail=new Float32Array(fade);
  for(let i=0;i<hop;i++){
    const current=mixAt(start+i);
    if(previousTail&&i<fade&&i<previousTail.length){
      const w=fade===1?1:0.5-0.5*Math.cos(Math.PI*i/(fade-1));
      output[i]=previousTail[i]*(1-w)+current*w;
    }else output[i]=current;
  }
  for(let i=0;i<fade;i++)tail[i]=mixAt(end+i);
  return {output,tail};
}
