# EANative: phone features for the web app (bridge v3, APK 0.6.0)

Include `native.js` (it defines `window.EANative`). In the APK it calls the Java shell (`window.AndroidBridge`,
`android/src/de/sara/emergencyguide/{MainActivity,Sensors,AssetServer}.java`); in a browser it falls back to web APIs
or returns `false`/`null`. Every call is safe on any phone. **Check `capabilities()` first** and hide what is missing.
There is no INTERNET permission or background tracking. The shell does not keep sensor history; private backups are written only through the user-controlled Save As flow.

## Events
`EANative.on(name, fn)` / `EANative.off(name, fn)`.

| event | payload | started by |
|---|---|---|
| `compass` | `{heading 0-360 (deg, magnetic), pitch, roll, accuracy 0-3 or -1, source}` ~12 Hz | `startCompass()` |
| `location` | `{lat, lon, accuracy m, altitude, speed, bearing, time, provider}` | `startGps()` |
| `locationStatus` | `{gps, network}` providers switched on | `startGps()`, provider changes |
| `pressure` | `{hPa, altitudeStd (m vs 1013.25 hPa, indicative), time}` ~1 Hz | `startBarometer()` |
| `motion` | `{x, y, z (m/s², incl. gravity), g, time}` at chosen Hz | `startMotion(hz)` |
| `fallCandidate` | `{peakG, impactTime, time, freefall}` | `startFallDetection(cfg)` |
| `steps` | `{steps (since start), time}` | `startSteps()` |
| `battery` | `{level, charging, plugged, temperatureC, powerSave}` | `watchBattery(true)` |
| `strobe` | `{running}` | `strobe()`, `strobeSos()`, `stopStrobe()` |
| `backupExport` | `{id, ok}` | internal native file-write completion; consumed by `exportBackup()` |
| `locationError` | `{code, message}` | browser location failure (permission denied/unavailable/timeout) |
| `resume` | `{}` app back in foreground (sensors resume by themselves) | always |

## Methods
| method | returns | notes |
|---|---|---|
| `capabilities()` | object | `compass: 'rotationVector'\|'accelMag'\|'none'`, `torch, gps, networkLocation, barometer, accelerometer, gyroscope, stepCounter, light, fallDetection, vibrator, vibrationAmplitude, telephony, dialer, sms, microphone, camera, assetServer, sdk, bridgeVersion` |
| `info()` | object | `simCountry, networkCountry, locale, sdk, torch, compass, gps, battery, charging, preview` |
| `country()` | 'DE' or '' | Supported Settings choice > current mobile network > SIM. Never language. (unchanged) |
| `requestPermission(name)` | Promise<bool> | `'location'` (asks fine+coarse together; approximate-only counts as granted), `'camera'`, `'microphone'`, `'activity'` (step counter, Android 10+) |
| `startCompass()` / `stopCompass()` | – | rotation vector, else accelerometer+magnetometer with low-pass. `pitch`/`roll` serve the level. `accuracy < 2`: show "move the phone in a figure 8". Magnetic north, no declination applied. |
| `startGps()` / `stopGps()` | Promise<bool> | asks location permission; LocationManager GPS (1 s) + network (5 s) providers, no Play services. Emits last known fix at once. First GPS fix can take minutes outdoors. |
| `lastLocation()` | object or null | newest of GPS/network/passive last-known fixes |
| `locationStatus()` | `{permission, precise, gps, network}` | use to prompt `openSettings('location')` |
| `torch(on)` | Promise<bool> | CameraManager.setTorchMode (Android 6+, no CAMERA permission). Stops a running strobe. |
| `strobe(pattern, repeat)` | bool | `pattern = [on, off, on, off, ...]` ms (min 30 ms step), native timing |
| `strobeSos(unitMs=250)` | bool | Morse `... --- ...` looping, 7-unit gap |
| `stopStrobe()` | – | torch off |
| `vibrate(pattern)` | bool | `[vibrate, pause, ...]` ms; `[]` stops (unchanged) |
| `vibrateLoop(pattern, from=0)` | bool | loops until `vibrate([])`. CPR 110/min: `vibrateLoop([60, 485])` (545 ms period) — but drive the beat from the audio clock and use this only as a fallback. |
| `keepScreenOn(on)` | – | FLAG_KEEP_SCREEN_ON (web: Wake Lock). Use on CPR, strobe, compass, countdowns. |
| `brightness(level)` | – | 0.01–1 for this app, `-1` restores system |
| `systemBars(hex, lightBg)` | – | status + navigation bar colour to match the theme; `lightBg` = dark icons (Android 6+/8+). `ui.js` calls it on every theme change. (0.5) |
| `startBarometer()` / `stopBarometer()` | bool | false when no pressure sensor. Trend logic is the page's job; label as indicative. |
| `startMotion(hz=20)` / `stopMotion()` | bool | 1–50 Hz. Keep low: each event crosses the bridge. |
| `startFallDetection(cfg)` / `stopFallDetection()` | bool | impact ≥ `impactG` (3.0 g), then from 1 s after impact the phone is still (\|g−1\| ≤ `stillTolG` 0.3) for `stillForMs` (2000) within `windowMs` (6000). 15 s refractory. **A candidate only**: the page follows `specs/fall-detection.md` (30 s "Did you fall?" check, then alarm mode on screen); nothing here calls or texts, dialer/SMS only open on a tap. Thresholds are untested on real falls. |
| `startSteps()` / `stopSteps()` | Promise<bool> | TYPE_STEP_COUNTER, asks `'activity'` |
| `battery()` | Promise<object> | `{level, charging, plugged, temperatureC, powerSave}` |
| `watchBattery(on)` | – | `battery` events |
| `dial(number='112')` | bool | ACTION_DIAL: dialer opens with the number; **the user presses call**. `tel:` links do the same. |
| `sms(number, body)` | bool | ACTION_SENDTO `smsto:` with text; **the user presses send**. No SEND_SMS permission. |
| `exportBackup(text)` | Promise<bool>, Android only | User-controlled Save As using ACTION_CREATE_DOCUMENT. True only after bytes are written; cancellation/failure returns false. Browser fallback is a download in the planning screen. |
| `share(text)` / `copy(text)` | bool / Promise<bool> | system share sheet / clipboard |
| `openSettings('app'\|'location'\|'battery')` | bool | |
| `media({video\|audio})` | Promise<MediaStream> | camera / mic for Morse reader, noise meter (unchanged) |
| `assetUrl(path)` | string | `https://ea.assets/<path>` in the APK (path from the assets root, e.g. `app/maps/de.pmtiles`). Served in-process by `AssetServer` with **HTTP Range (206)** and CORS, so `fetch()` and PMTiles/MapLibre work. Never touches the network. |
| `assetSize(path)` | number | bytes, -1 missing (Android only) |
| `assetRead(path, offset, length)` | Promise<Uint8Array> | random access, max 8 MB per call (fallback if Range fetch misbehaves) |
| `assetList(dir)` | string[] | |

## Big bundled files (maps, audio)
- Put them under `app/` (e.g. `app/maps/`, `app/audio/`); the build copies `app/` into APK assets.
- `scripts/build_apk.sh` stores `.pmtiles .mbtiles .bin .mp3 .ogg .wav .ttf .woff2` **uncompressed** (`aapt2 -0`), so a Range read is a seek.
- Download big files at build time only (never at runtime). Keep the APK well under 100 MB.

## Lifecycle and limits
- Sensors and GPS pause when the app goes to the background and resume on return (Android restricts background sensors).
  Fall detection therefore only works while the app is open; a background version would need a foreground service (not built).
- The torch strobe keeps running while the process lives; it stops on exit.
- The historical `app/native-test.html` page is excluded from the APK and blocked by native navigation. Current native QA uses CDP on the debuggable preview plus Android system file pickers and emulator GPS fixtures; see `scripts/android-smoke.cjs`.
- Only the three bundled app HTML entry points are allowed for native navigation. External/private files are blocked; file/universal/content access are disabled. The backup file picker grants access only to the user-selected document.
- The preview package has separate storage from the original app; `info().preview` and `capabilities().preview` identify it. The Android shell stops active hardware tools when changing HTML documents.
