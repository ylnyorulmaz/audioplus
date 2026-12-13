# Audio+

Audio+ is a local-first Chrome audio enhancement extension. It captures only the tab the user explicitly enables and processes its audio on-device.

Current version: **0.16.1** (equalizer-first side panel).

## What’s shipping now

- Bass / Mid / Treble and master volume
- 10-band EQ, preamp, Auto Headroom, peak protection
- Dialogue Boost and Night Mode
- Smart Fix (local tonal analysis)
- Live spectrum
- Presets and per-site profiles
- Bypass / Reset

## Experimental live AI Karaoke

Open YouTube or YouTube Music, select Audio+ in the toolbar, and use **Karaoke → AI Karaoke · Open-Unmix**. Install the exact UMX-HQ model once from the inline file picker (or place model.onnx beside manifest.json in an unpacked build). The CPU-only worker processes the selected tab's live audio, with no MP3 upload. The ordinary EQ and volume remain in the audio path. AI mode is buffered, experimental playback; video is not synchronized and older CPUs may fail the throughput gate, restoring normal audio. A 40 ms sample-aligned crossfade reduces AI block seams and adjustable vocal reduction defaults to 90%. Choose **Instant Karaoke · Video sync** for low-delay DSP center cancellation instead (less selective than AI). MDX remains disabled.

## Build and run locally

```bash
npm install
npm run build
npm test
```

Then open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select this repository. Keep generated `dist/` and `vendor/` directories present when working on AI experimental paths.

## Experimental Open-Unmix CPU lab

Developer-only, separate from the public equalizer and MDX lab. See [OPEN_UNMIX.md](OPEN_UNMIX.md) for local model loading, benchmark instructions and current limits.

## Privacy

Audio processing stays on-device. See [PRIVACY.md](PRIVACY.md).

## License

Audio+ is MIT licensed. `onnxruntime-web` and `fft.js` are separately licensed dependencies. Model-weight licensing/provenance remains a separate distribution concern from the extension's own license.
