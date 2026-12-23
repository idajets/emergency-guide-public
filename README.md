# Emergency Guide

An offline Android first-aid and preparedness app, with a companion browser version. Emergency calling opens the phone dialer: the user must place the call. The app does not diagnose, measure CPR quality or contact emergency services automatically.

Public source snapshot of the 0.6.0 engineering preview. No prebuilt APK or signing credential is included; use the build instructions below. The private development repository and its historical release remain separate.

## What is useful now

- Direct actions for an unresponsive person, choking, severe bleeding and possible stroke; additional heart-attack and seizure guidance.
- English/German first-aid flows and 29 bundled articles (some articles are English-only). Public-source updates for adult/child/infant CPR and infant choking reference the 2025 Resuscitation Council UK guidelines. A CPR rhythm aid supports 30:2 and an explicit 15:2 option for people trained in paediatric BLS.
- A personal emergency plan: three contacts, two meeting places and access/pet/supply notes. Pin frequently needed guides to Home.
- Location with real coordinates, accuracy and age; copy/share a timestamped fix and save places. Distances are straight line, not walking directions. No map or nearby AED/hospital database is advertised as available.
- Dispatcher notes with address, situation, people affected and optional callback number. Phone-owner medical information is never automatically attached to another person's handover.
- Existing Medical ID, casualty log, checklists and device tools remain available. Reading an instruction does not record a treatment; tourniquet application requires an explicit confirmation.
- Private JSON export/restore through Android's document picker, with validation before replacement. Browser export uses a download. Backup includes personal health/contact data and is **not encrypted**; the user chooses its destination, which may be a cloud document provider.

The Android app has **no INTERNET, CALL_PHONE, SEND_SMS or READ_CONTACTS permission**. Sensor access is requested when needed. A foreground fall-alert candidate is a device tool, not a reliable medical monitor or background rescue service.

## Android preview and existing records

Version 0.6.0 is distributed as **Emergency Guide Preview**, package `de.sara.emergencyguide.preview`, alongside the original `de.sara.emergencyguide` app. Each app has separate local storage. The preview neither reads nor migrates the original app's records; keep the original installed to retain access to them. The original 0.5 APK and historical releases are not included in this source-only mirror.

The default build uses an ephemeral test signing key. An owner-controlled, stable signing key is required for a production release and future in-place updates. Never uninstall an app containing important records just to overcome a signature error. Export a private backup from a version supporting backup first.

The [audit and release report](docs/AUDIT-0.6.0.md) records tested behavior, sources and remaining limitations. This is an engineering preview, not a clinically certified product. Current clinical checking covers the explicitly listed topics, not every legacy instruction or illustration.

## Build from source

Requirements: Node.js 22, Python 3, JDK 17, Android SDK platform 35 and build-tools 35.0.0. Set `JAVA_HOME` to your JDK and put its `bin` directory on `PATH`; set `ANDROID_SDK_ROOT` to your SDK. No application server, API account or API secret is required.

```sh
npm ci
npm test
EMERGENCY_PACKAGE=de.sara.emergencyguide.preview \
EMERGENCY_APK_OUTPUT=dist/Emergency-Guide-0.6.0-preview.apk \
./scripts/build_apk.sh
python3 scripts/verify_apk.py dist/Emergency-Guide-0.6.0-preview.apk
```

Omit `EMERGENCY_PACKAGE` to build the original package. For an owner-signed build, set `EMERGENCY_KEYSTORE`, `EMERGENCY_KEY_ALIAS`, `EMERGENCY_STORE_PASSWORD` and `EMERGENCY_KEY_PASSWORD` privately. The script never prints those passwords. The current build is explicitly debuggable; a production signing/build process must also remove debugging before distribution.

## Run the browser version

```sh
python3 -m http.server 8787
# Open http://localhost:8787/app/
```

Use localhost or HTTPS. Browser offline readiness appears only after the complete service-worker cache is verified. Wait for **Offline ready** before disconnecting, then test a reload. Browser storage can be cleared/evicted by the browser; download a backup of important records. Updating the browser app requires closing all its windows, then reopening online; an update never forcibly reloads an active first-aid flow. The APK already contains its assets and needs no initial download.

## Verification

`npm test` checks every application JavaScript file, regenerates the article bundle, runs 17 core tests, 24 Java navigation/phone assertions and 25 real Chromium scenarios. Set `CHROME_BIN` if Chromium is installed somewhere other than `/usr/bin/chromium`.

GitHub Actions additionally builds and verifies signatures/ZIP contents/permissions, then installs that exact APK on an Android 16 emulator. Native checks exercise document Save As and restore, GPS with an explicitly simulated emulator fix, local persistence, CPR timing, explicit treatment logging and blocked external/private-file navigation. Tests do not place calls, send messages or collect real medical data. Evidence is retained as workflow artifacts. Physical-device acceptance and a full clinical review remain release requirements.
