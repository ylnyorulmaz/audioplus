import * as ort from 'onnxruntime-web/wasm';
import { validateUmxMetadata, verifyUmxBytes, UMX_HQ } from './umx-profile.js';
import { separateUmxBlock } from './umx-separator.js';

let session, contract, busy = false;
self.onmessage = async ({ data }) => {
  if (busy) { self.postMessage({ type: 'error', message: 'Worker already busy.' }); return; }
  busy = true;
  try {
    if (data.type === 'init') {
      await verifyUmxBytes(data.bytes);
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmPaths = data.runtime;
      session = await ort.InferenceSession.create(new Uint8Array(data.bytes), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      contract = validateUmxMetadata(session);
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'block') {
      if (!session) throw new Error('Load UMX first.');
      const start = performance.now();
      const result = await separateUmxBlock(data.left, data.right, async (magnitude, dims) => {
        const input = new ort.Tensor('float32', magnitude, dims);
        let outputs;
        try {
          outputs = await session.run({ [contract.input]: input });
          const output = outputs[contract.output];
          if (output?.dims?.join(',') !== dims.join(',')) throw new Error('Unexpected output dimensions.');
          return new Float32Array(output.data);
        } finally {
          input.dispose();
          for (const o of Object.values(outputs ?? {})) o.dispose();
        }
      });
      const ms = performance.now() - start;
      const rtf = ms / (1000 * data.left.length / UMX_HQ.sampleRate);
      self.postMessage({ type: 'result', ...result, ms, rtf }, [...result.vocals, ...result.instrumental].map(x => x.buffer));
    } else throw new Error('Unknown UMX request.');
  } catch (e) {
    self.postMessage({ type: 'error', message: e?.message || String(e) });
  } finally { busy = false; }
};
