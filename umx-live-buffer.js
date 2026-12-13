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
