# Medical ID and casualty log: data model and text (owner: 1, screens: 3, checked by: 5)

Rules: stored only on this phone (localStorage, key below). No account, no upload, no network. Every field optional. Export only as a file or QR the user shows themselves. A "Delete all" button with a confirm.

## Medical ID, key `ea.medid`
```json
{ "v": 1, "updated": "2026-11-12T16:00:00Z",
  "name": "", "born": "", "lang": "en",
  "blood": "unknown|A+|A-|B+|B-|AB+|AB-|O+|O-",
  "allergies": "", "conditions": "", "medicines": "",
  "devices": "", "pregnant": false, "organDonor": "unknown|yes|no",
  "notes": "",
  "contacts": [ { "name": "", "relation": "", "phone": "" } ] }
```
contacts: max 3. `born` is "" or YYYY-MM-DD; show age only when set. Show on lock-screen-style card: name, age (from born), blood, allergies, conditions, medicines, devices, "Pregnant" / "Schwanger" when `pregnant` is true, contacts (tap = open dialer).

| key | EN | DE |
|---|---|---|
| mid.title | Medical ID | Notfallpass |
| mid.intro | For whoever helps you if you can't speak. Stored only on this phone. | Für Helfende, wenn du nicht sprechen kannst. Nur auf diesem Handy gespeichert. |
| mid.blood | Blood type (only if you know it from a document) | Blutgruppe (nur wenn aus einem Dokument bekannt) |
| mid.allergies | Allergies (medicines, foods, insect stings) | Allergien (Medikamente, Lebensmittel, Insektenstiche) |
| mid.conditions | Conditions (e.g. diabetes, epilepsy, asthma, heart) | Erkrankungen (z. B. Diabetes, Epilepsie, Asthma, Herz) |
| mid.medicines | Medicines and doses, incl. blood thinners | Medikamente und Dosis, auch Blutverdünner |
| mid.devices | Implants and devices (pacemaker, insulin pump) | Implantate und Geräte (Herzschrittmacher, Insulinpumpe) |
| mid.contacts | Emergency contacts | Notfallkontakte |
| mid.outdated | Last updated {date}. Check it's still right. | Zuletzt geändert am {date}. Bitte prüfen, ob es noch stimmt. |
| mid.notice | Helpers: this was entered by the owner and may be out of date. | Für Helfende: vom Besitzer eingetragen, kann veraltet sein. |
| mid.delete | Delete Medical ID | Notfallpass löschen |

Show `mid.outdated` if `updated` is older than 12 months.

## Casualty log, key `ea.log`
Big buttons, one tap = timestamped entry. For handing over to paramedics.
```json
{ "v": 1, "started": "ISO", "entries": [ { "t": "ISO", "type": "cpr_start|cpr_stop|aed_on|aed_shock|tourniquet|adrenaline|med|breathing|responsive|unresponsive|vomit|seizure|note", "text": "" } ] }
```
| type | EN button | DE button | auto-add from |
|---|---|---|---|
| cpr_start | CPR started | Wiederbelebung begonnen | CPR mode start |
| cpr_stop | CPR stopped | Wiederbelebung beendet | CPR mode stop |
| aed_on | AED attached | AED angeschlossen | |
| aed_shock | AED shock given | AED-Schock abgegeben | |
| tourniquet | Tourniquet on | Abbinder angelegt | tourniquet flow node |
| adrenaline | Adrenaline pen given | Adrenalin-Pen gegeben | |
| med | Medicine given… (asks name) | Medikament gegeben… (fragt Name) | |
| breathing | Breathing normally | Atmet normal | |
| responsive | Responding | Reagiert | |
| unresponsive | Not responding | Reagiert nicht | |
| vomit | Vomited | Erbrochen | |
| seizure | Seizure | Krampfanfall | |
| note | Note… | Notiz… | |

All `t`, `started` and `updated` values are stored as ISO UTC (ending in Z); every screen, including the handover view, shows them in the phone's local time (HH:MM).

Auto-add = add the entry silently with a small "Logged" toast, undo for 5 s. Show elapsed time since `started` and since last tourniquet / adrenaline ("Tourniquet on for 0:42"). Handover view: plain list, large text, "Show to the paramedics". Entries are editable afterwards; "Clear log" with confirm.

| key | EN | DE |
|---|---|---|
| log.title | Casualty log | Einsatzprotokoll |
| log.intro | Tap what happens. The times help the paramedics. | Tippe, was passiert. Die Uhrzeiten helfen dem Rettungsdienst. |
| log.handover | Show to the paramedics | Dem Rettungsdienst zeigen |
| log.tqTimer | Tourniquet on for {t}. Do not loosen it. | Abbinder seit {t}. Nicht lockern. |
| log.adrTimer | Adrenaline given {t} ago | Adrenalin vor {t} gegeben |
| log.clear | Clear log | Protokoll löschen |

## AED layer label (for the offline map)
| key | EN | DE |
|---|---|---|
| aed.label | Defibrillator locations come from OpenStreetMap and may be out of date or locked. Don't delay CPR to look for one: send someone else. | Defibrillator-Standorte stammen aus OpenStreetMap und können veraltet oder verschlossen sein. Wiederbelebung nicht verzögern: jemand anderen schicken. |

Sources: ERC Guidelines 2021 (BLS, first aid); DRK Erste Hilfe.
In an emergency call 112.
