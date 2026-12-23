# Emergency Guide 0.6.0 engineering audit

Date: 2026-11-15. Baseline: `main` at `07078b72c2f867ba3fb1704232a0a5eaec9399cf`, version 0.5. Scope: existing Java Android wrapper, WebView bridge, all application JavaScript, navigation, service worker, content index, first-aid flow graph, build scripts, existing QA and CI. Medical checking is limited to the topics and public sources listed below; it is not a complete clinical review or certification.

## Historical preview verification

The original November 2026 engineering preview passed source/build/Android CI and all 9 native Android 16 checks. The archived release and evidence remain in the private development repository. The public source snapshot has fresh history and does not include that APK. This report documents the previous engineering verification, not a new certification of this snapshot.

## Findings and changes

| Finding in 0.5 | Result in 0.6.0 |
| --- | --- |
| Map tab advertised future offline maps/AED/hospitals but had no working map. | Location tab provides genuine GPS coordinates, uncertainty, timestamp, copy/share, saved places and calculated straight-line distance/bearing. Unsupported map/data promises removed. |
| Country selection preferred the home SIM over the current mobile network. | Manual supported-country selection takes priority, then current network, then SIM. Language is never treated as location. Unknown/unsupported country has a visible confirmation prompt; default 112 is not represented as universal. |
| A service-worker controller or old storage flag could claim offline readiness despite missing assets. | Required shell assets and all 29 guides must be cached and individually verified. Missing files revoke readiness; failed installation never announces completion. APK readiness comes from bundled assets. |
| Reading the tourniquet step automatically logged an application time. | Explicit “Tourniquet now applied: record the time” confirmation. No event is created merely by reading. CPR log labels describe the rhythm tool, not measured treatment. |
| Child/infant CPR always used 15:2; infant instructions/illustrations included older two-finger methods. | Default 30:2; explicit 15:2 choice for paediatric-BLS-trained rescuers. Updated two-thumb-encircling infant guidance. Obsolete infant step illustrations are hidden rather than presented as current. |
| Stroke, heart attack and seizure guides were absent. | Source-linked English/German immediate-action flows and three bundled articles. |
| No usable personal emergency plan, saved guide shortcuts or complete private record backup. | Local plan, three contacts, meeting places, pinned articles and validated backup/restore of plan, places, Medical ID, log, checklist ticks and older card/way-back/radio records. |
| Dispatcher handover was hard to prepare without exposing irrelevant personal health data. | Dedicated locally saved incident notes. Coordinates are optional and timestamped; owner Medical ID is not automatically attached to someone else's incident. |
| WebView allowed broad local-file navigation and unchecked media resource grants. | Exact bundled-page allowlist, file/content/network access restrictions, camera/microphone resource allowlist, validated phone bridge and blocked private/external navigation. |
| Storage errors could interrupt an automatic CPR event log. | Logging failure leaves the rhythm controller running and reports failed persistence. Malformed routes safely fall back; modal keyboard focus/Escape and hardware cleanup are handled. |
| Build/test scripts depended on a previous machine's absolute paths. | Portable JDK/SDK build, pinned Node dependencies, core/browser/Java checks, APK content/signature/permission inspection and native Android CI. |
| New signing key could prevent an in-place update or encourage removal of old records. | Separate preview package installs alongside 0.5. Old app and its storage are retained. Preview storage is separate; no migration is claimed. |

Working functionality retained includes existing first-aid flows, searchable articles, Medical ID, event log, checklists, themes, large text, foreground fall-alert tool, CPR rhythm aid and device tools. Tests cover the changed critical paths; this does not imply physical validation of every sensor feature.

## Public-source checking

These pages were successfully fetched and read on 2026-11-15:

- [RCUK 2025 adult basic life support](https://www.resus.org.uk/library/2025-resuscitation-guidelines/adult-basic-life-support-guidelines): immediate emergency calling, recognition, 100–120/min, adult depth 5–6 cm, 30:2 and AED actions.
- [RCUK 2025 paediatric basic life support](https://www.resus.org.uk/library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines): five initial breaths, 30:2 unless trained specifically in PBLS (15:2), two-thumb-encircling infant compressions and severe infant choking chest thrusts. Tool ratios and text were aligned with this source. The on-screen animation does not measure force, depth, ventilation or rescuer technique.
- American Red Cross: [stroke](https://www.redcross.org/take-a-class/resources/learn-first-aid/stroke), [heart attack](https://www.redcross.org/take-a-class/resources/learn-first-aid/heart-attack), [seizures](https://www.redcross.org/take-a-class/resources/learn-first-aid/seizures). New flows prioritize emergency contact, observation, protection and dispatcher instructions. No prescription or medicine dosing was added.
- [BBK personal preparedness](https://www.bbk.bund.de/EN/Prepare-for-disasters/Personal-Preparedness/personal-preparedness_node.html): preparation, supplies and personal planning.

The article source links remain as text in the offline app; no network permission was added to open or fetch them. Their URLs can be copied separately. Country profiles already in the app were retained; this work does **not** certify every country's ancillary hotline, alerting service or all legacy content as current.

The former infant drawings remain in the historical asset files but are not rendered for the affected steps. A qualified reviewer should approve replacement illustrations and the entire clinical library before a production medical-information release. Existing articles outside the listed scope retain their older source dates.

## Verification

Local checks completed:

| Check | Result |
| --- | --- |
| JavaScript parsing | All 28 application JS files pass. |
| Content generation | 8 categories, 29 real bundled guides. |
| Core data/logic tests | 17 passed, including malicious/oversized backup rejection, rollback on quota failure, country selection, location age/accuracy and flow graph completeness. |
| Java navigation/phone policy | 24 assertions passed. |
| Real Chromium scenarios | 25 passed; no external requests or runtime errors on tested core paths. |
| Responsive/offline scenarios | 320/375/414/768/1280 px, large text, dark/low-power, English/German, disconnected reload and all 29 articles. |
| Local preview APK | Builds with JDK 17/SDK 35; v1/v2/v3 signatures, ZIP alignment, content parity and forbidden-permission checks pass. |

The GitHub Actions **Emergency Guide quality gate** builds one APK and hands that exact artifact to the Android 16/API 36 emulator. The native test exercises launch, local plan persistence, genuine Android Save As and file import/confirmed restore, rejected USSD input, an emulator-provided GPS fix, country-correct first-aid call links, explicit treatment logging, CPR timing and blocked external/private-file navigation. Both jobs passed before publication. Workflow JSON and screenshots are retained as artifacts; the published release includes a verification JSON and checksum. GPS values are compared within a 20 m tolerance because emulator coordinates are rounded; no application coordinates are fabricated for the test.

Test coordinates, contacts and incidents are fixtures used only by QA. Tests never call emergency services or send a message. Automated tests are evidence for these software behaviors, not medical efficacy, reliable incident detection or physical-phone sensor accuracy.

## Data and operating limits

- Planning storage: three contacts, 20 saved places, 100 pinned IDs; incident notes and input fields have explicit bounds. No readiness score or fabricated records are inserted.
- Backup: plain JSON, maximum 256 KiB; up to 500 log events and 20 checklist collections. All incoming records are parsed/validated before any replacement. On a storage write failure, rollback is attempted and its actual outcome is reported. Only matching app records are restored; preferences, country overrides and fall-alert enablement are not automatically imported. Keep the file until restored records have been checked.
- Browser/private-mode/OS storage restrictions can prevent persistence. Browser caches can be evicted; verification on startup is not a guarantee against future eviction. The APK has the full content bundle and does not need a network download.
- Automatic country selection uses network country, then SIM; a SIM country is not proof of current physical location. Verify the selected country when traveling.
- GPS can be denied, approximate, unavailable or stale. Unknown accuracy stays unknown, age remains visible and a saved place requires a fix no older than two minutes. Straight-line distance is not safe-route advice. There is no basemap, live warning feed or nearby hospital/AED service.
- The app never automatically places a call, dispatches help or delivers an SMS. Device/browser dialer, share sheet, SMS and document providers require the user's action. Foreground fall candidates and sensor tools are not a substitute for emergency services or medical monitoring.
- The Android package has no network permission. A user-selected cloud document provider or external share target may transmit a backup/message under that provider's controls; this is not an app background upload.

## Before a production release

1. Complete a qualified clinical review of all first-aid/survival text, translations and illustrations, plus accessibility/usability review with stressed novice users.
2. Test real phones across supported Android versions, permissions/approximate GPS, cold GPS outdoors, OEM document providers, camera/audio, torch, sensors, lifecycle interruptions, speaker timing and TalkBack. The emulator is Android 16 only; minSdk 21 is a build setting, not a tested-device coverage claim.
3. Provide an owner-controlled stable release signing key and non-debuggable release pipeline. The preview uses an ephemeral test key and is not an in-place update to 0.5. The original signing key and a separately verified migration plan are needed for an upgrade of the installed original package.
4. Decide country/profile ownership and periodic clinical/source review. Add live services or map data only with a real provider, offline/age handling, licensing and verified integration; none is simulated here.

No API secrets, personal user records or signing keys were added to this repository. No live service setup is required for the implemented offline features.
