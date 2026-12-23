# Offline tools (owner: 4)

Open `app/tools/index.html`. Deep links: `#checklists`, `#card`, `#morse`, `#light`, `#timer`, `#convert`, `#radio`.

- Files to precache in the service worker: `tools/index.html`, `tools/tools.css`, `tools/tools-data.js`, `tools/tools.js`.
- No fetch and no network calls, so it also works opened straight from file:// on a laptop.
- Saved data lives in localStorage under `ea.*` keys: `ea.cl.<list>`, `ea.card`, `ea.stations`, `ea.tab`, `ea.clCurrent`.
- Low-power mode reads and writes `ea.lowPower` (true/false) and sets the `low-power` class on `<html>`. The app shell can share this key.
- Back link points to `../index.html`.
- Checklist items and radio frequencies are in `tools-data.js` and need 5's check against BBK, ready.gov and BNetzA.

## Phase 1 additions
- `tools-v2.js` (added to `sw.js` precache): Morse reader with tap, microphone and camera input plus a trainer, GPS readout, compass and level, whistle. Deep links `#reader`, `#gps`, `#compass`, `#whistle`.
- The decoder adapts to speed automatically (tested at 5 to 20 wpm with 35% timing jitter). Test: `node` harness in the chat log, or key on the pad.
- Uses only web APIs: getUserMedia (camera, mic), Geolocation, DeviceOrientation, Web Audio, Vibration. In the Android shell these need:
  CAMERA, RECORD_AUDIO and ACCESS_FINE_LOCATION in the manifest, runtime permission requests, `WebChromeClient.onPermissionRequest` granting video/audio capture, and `onGeolocationPermissionsShowPrompt` granting location.
- `window.AndroidBridge.keepAwake(bool)` is called when available; otherwise the Wake Lock API.
