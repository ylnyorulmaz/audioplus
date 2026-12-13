# Experimental Open-Unmix CPU lab

Run npm install and npm run build; reload the unpacked extension. Open chrome-extension://<extension-id>/umx-lab.html manually. This is intentionally not a public side panel feature.

Download model.onnx from https://huggingface.co/MixDirective/open-unmix-umxhq-vocals-onnx (35,623,512 bytes). The model card identifies the original MIT license and Inria copyright; source weights are at https://zenodo.org/records/3370489. The exact SHA-256 is pinned in umx-profile.js. We do not redistribute weights or fetch models automatically. Retain upstream notices if redistribution is enabled later.

CPU-only single-thread ONNX Runtime WASM, bundled locally, dedicated worker. The model uses stereo magnitude STFT (4096 FFT / 1024 hop, periodic Hann, centered reflect padding) and dynamic frames. Ratio mask + mixture phase + inverse STFT; instrumental = mix minus vocals. Independent 250 ms–4 s blocks intentionally expose quality/throughput tradeoffs; no multistem Wiener refinement, streaming state or crossfade. First 30 seconds of a selected file are processed. The file lab does not implement live playback; the separate side-panel mode below does. Seek resets, A/V synchronization, sustained performance and model quality are not verified. RTF is processing time / audio duration, not latency. Use 0.6 RTF as a proposed gate, not a promise. The file lab does not change existing EQ behavior.

Before release: verify real model inference and memory on old CPU Chrome, compare block sizes by ear and objective metrics, and verify the live path below. Do not market as low-latency before that.

## Experimental live tab mode

The regular Audio+ side panel now has an AI Karaoke toggle for YouTube / YouTube Music. Install model.onnx locally once using its file picker; the pinned model is stored in IndexedDB. Alternatively place the exact model beside manifest.json. No server or audio upload. A dedicated worker processes one-second windows advancing every 500 ms, retaining the center 500 ms and feeding the existing EQ graph. A one-in-flight queue and CPU deadline stop processing and restore normal sound on overload. Video sync is not implemented. The earlier file lab remains optional for diagnostics; no separate page is necessary for tab playback. Actual browser and older CPU testing remain required.

### Playback continuity and video mode

Live AI now blends adjacent predictions over 40 ms at identical audio sample positions without changing the 500 ms output duration. A 70–100% vocal-reduction control (default 90%) leaves a little estimated vocal signal if full subtraction damages instruments. The displayed buffer delay is an estimate based on the AudioContext capture clock, not measured physical A/V latency. AI still cannot preserve video synchronization with this noncausal model. Instant Karaoke uses local DSP center cancellation without the AI block buffer and keeps the existing EQ; the modes are mutually exclusive.
