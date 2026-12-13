// Pinned MIT-licensed UMX-HQ vocals export; see OPEN_UNMIX.md.
export const UMX_HQ = Object.freeze({
  sampleRate: 44100, nFft: 4096, hopLength: 1024, bins: 2049,
  bytes: 35623512,
  sha256: 'f27742bb52b24cb039614dc76d0764e279df3eb2a9d6daa82c6daee3369ec747'
});
export function validateUmxMetadata(session) {
  const valid = m => m?.isTensor && m.type === 'float32' &&
    m.shape?.length === 4 && Number(m.shape[0]) === 1 &&
    Number(m.shape[1]) === 2 && Number(m.shape[2]) === UMX_HQ.bins &&
    (typeof m.shape[3] === 'string' || Number(m.shape[3]) <= 0 || m.shape[3] == null);
  if (session.inputMetadata?.length !== 1 || session.outputMetadata?.length !== 1 ||
      !valid(session.inputMetadata[0]) || !valid(session.outputMetadata[0])) {
    throw new Error('Expected dynamic float32 [1,2,2049,frames] UMX-HQ vocals graph.');
  }
  return { input: session.inputNames[0], output: session.outputNames[0] };
}
export async function verifyUmxBytes(bytes) {
  if (bytes.byteLength !== UMX_HQ.bytes) throw new Error('Unexpected ONNX file size.');
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    b => b.toString(16).padStart(2,'0')).join('');
  if (hash !== UMX_HQ.sha256) throw new Error('ONNX SHA-256 mismatch.');
}
