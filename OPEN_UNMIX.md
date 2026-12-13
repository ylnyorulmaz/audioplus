# Experimental Open-Unmix CPU lab

Run npm install and npm run build; reload the unpacked extension. Open chrome-extension://<extension-id>/umx-lab.html manually. This is intentionally not a public side panel feature.

Download model.onnx from https://huggingface.co/MixDirective/open-unmix-umxhq-vocals-onnx (35,623,512 bytes). The model card identifies the original MIT license and Inria copyright; source weights are at https://zenodo.org/records/3370489. The exact SHA-256 is pinned in umx-profile.js. We do not redistribute weights or fetch models automatically. Retain upstream notices if redistribution is enabled later.

CPU-only single-thread ONNX Runtime WASM, bundled locally, dedicated worker. The model uses stereo magnitude STFT (4096 FFT / 1024 hop, periodic Hann, centered reflect padding) and dynamic frames. Ratio mask + mixture phase + inverse STFT; instrumental = mix minus vocals. Independent 250 ms–4 s blocks intentionally expose quality/throughput tradeoffs; no multistem Wiener refinement, streaming state or crossfade. First 30 seconds of a selected file are processed. Actual live playback, seek resets, A/V synchronization, sustained performance and model quality are NOT implemented/verified here. RTF is processing time / audio duration, not latency. Use 0.6 RTF as a proposed gate, not a promise. No public karaoke controls or existing EQ behavior changed.

Before live integration: verify real model inference and memory on old CPU Chrome, compare 250/500/1000/2000/4000 ms blocks by ear and objective metrics, add overlap/context and bounded streaming with safe fallback. Do not market as real-time before that.

## Experimental live tab mode

The regular Audio+ side panel now has an AI Karaoke toggle for YouTube / YouTube Music. Install model.onnx locally once using its file picker; the pinned model is stored in IndexedDB. Alternatively place the exact model beside manifest.json. No server or audio upload. A dedicated worker processes one-second windows advancing every 500 ms, retaining the center 500 ms and feeding the existing EQ graph. A one-in-flight queue and CPU deadline stop processing and restore normal sound on overload. Video sync is not implemented. The earlier file lab remains optional for diagnostics; no separate page is necessary for tab playback. Actual browser and older CPU testing remain required.
