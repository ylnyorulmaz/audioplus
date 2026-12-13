# Audio+ Privacy

Audio+ processes browser audio locally on the user's device.

## Data Audio+ processes

- Audio from the browser tab the user explicitly chooses to process.
- Equalizer, enhancement, preset, and site-profile settings.
- Short-lived local measurements used by Smart Fix and the live spectrum.

## Experimental AI Karaoke

Open-Unmix karaoke can be enabled explicitly for a selected YouTube or YouTube Music tab. Captured audio is processed in memory on the device by a bundled single-thread CPU/WASM inference worker. Audio is not uploaded. The optional ONNX model is selected from a local file and stored in IndexedDB, or placed in the unpacked extension folder. The download link opens Hugging Face only when clicked; Audio+ requests no Hugging Face host permission and does not fetch remote executable code or model weights automatically.

## Where processing happens

Tab audio is processed locally in Chrome with Web Audio. Smart Fix and spectrum analysis use the local tab-audio graph.

## Storage

Audio+ uses Chrome extension storage for settings, custom presets, per-site profiles, Smart Fix state, and temporary per-tab runtime state.

Captured PCM chunks and live spectrum snapshots are not kept as histories.

## Network access

Audio+ has no backend service, account system, analytics, telemetry, remote LLM, remote audio processing, or remote inference in the current equalizer-first release.

Executable DSP code is packaged locally with the extension.

## Permissions

- `activeTab`: identify the tab the user explicitly opens Audio+ for.
- `tabCapture`: capture audio from that selected tab.
- `offscreen`: keep local audio processing alive while the control window remains independent of page focus.
- `storage`: remember settings and temporary runtime state locally.
- `sidePanel`: open the native Chrome side panel UI.

## Contact

For bugs or privacy questions, open an issue in this repository.
