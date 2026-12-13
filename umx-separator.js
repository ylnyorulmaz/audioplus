import FFT from 'fft.js';
import { UMX_HQ as P } from './umx-profile.js';

export function reflect(index, length) {
  if (length <= 1) return 0;
  const period = 2 * (length - 1);
  const folded = ((index % period) + period) % period;
  return folded < length ? folded : period - folded;
}

// Ratio-mask approximation, not the multi-stem Wiener reference pipeline.
// Bounded stereo blocks, centered periodic-Hann STFT, mixture phase retained.
export async function separateUmxBlock(left, right, estimate) {
  if (!(left instanceof Float32Array) || !(right instanceof Float32Array) ||
      !left.length || left.length !== right.length || left.length > P.sampleRate * 4) {
    throw new Error('Expected matching stereo PCM, up to four seconds.');
  }
  const n = P.nFft, hop = P.hopLength, bins = P.bins, pad = n / 2;
  const frames = Math.floor(left.length / hop) + 1;
  const size = 2 * bins * frames;
  const magnitude = new Float32Array(size), re = new Float32Array(size), im = new Float32Array(size);
  const fft = new FFT(n), frame = new Float64Array(n);
  const spec = fft.createComplexArray(), inverse = fft.createComplexArray();
  const window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  const channels = [left, right];
  const index = (c, f, t) => (c * bins + f) * frames + t;
  for (let c = 0; c < 2; c++) {
    for (let t = 0; t < frames; t++) {
      for (let i = 0; i < n; i++) frame[i] = channels[c][reflect(t * hop - pad + i, left.length)] * window[i];
      fft.realTransform(spec, frame);
      for (let f = 0; f < bins; f++) {
        const k = index(c, f, t);
        re[k] = spec[2*f]; im[k] = spec[2*f+1];
        magnitude[k] = Math.hypot(re[k], im[k]);
      }
    }
  }
  const prediction = await estimate(magnitude, [1, 2, bins, frames]);
  if (!(prediction instanceof Float32Array) || prediction.length !== size) throw new Error('Invalid UMX output.');
  const vocals = [], instrumental = [];
  for (let c = 0; c < 2; c++) {
    const out = new Float64Array(left.length + n), norm = new Float64Array(out.length);
    for (let t = 0; t < frames; t++) {
      for (let f = 0; f < bins; f++) {
        const k = index(c, f, t);
        if (!Number.isFinite(prediction[k])) throw new Error('Non-finite UMX output.');
        const mask = magnitude[k] > 1e-8 ? Math.min(1, Math.max(0, prediction[k] / magnitude[k])) : 0;
        spec[2*f] = re[k] * mask;
        spec[2*f+1] = im[k] * mask;
      }
      fft.completeSpectrum(spec);
      fft.inverseTransform(inverse, spec);
      for (let i = 0; i < n; i++) {
        const j = t * hop + i;
        out[j] += inverse[2*i] * window[i];
        norm[j] += window[i] ** 2;
      }
    }
    const v = new Float32Array(left.length), a = new Float32Array(left.length);
    for (let i = 0; i < v.length; i++) {
      v[i] = norm[i + pad] > 1e-10 ? out[i + pad] / norm[i + pad] : 0;
      a[i] = channels[c][i] - v[i];
    }
    vocals.push(v); instrumental.push(a);
  }
  return { vocals, instrumental };
}
