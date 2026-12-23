# Review status

| Page | Status | Notes |
|---|---|---|
| medical/burns | Checked | Changed "cool or lukewarm" to "cool or cold (not icy)", "at least 20 min", added large-burn and child hypothermia caution (ERC 2021, DRK). |
| medical/radiation-health | Checked | Over-45 iodine rule confirmed (BfS). Clarified pregnant and breastfeeding women at any age. Shelter and decontamination match ready.gov. |
| survival/water | Key figures checked | Boil 1 min (3 min above 2,000 m) and 2 drops per litre of 6% bleach with a 30 min wait match CDC/EPA. Source line pending. |
| survival/blackout-power | Generator distance checked | At least 6 m (20 ft) matches CDC. Rest pending. |
| survival/nuclear-radiation | Iodine checked | Matches BfS. Added pregnant and breastfeeding women at any age. Rest pending. |

## Offline and mobile test, 2026-11-11 20:30 (UTC+1), build at localhost:8765
Script: `qa/offline_test.py` (headless Chrome). Screenshots in `qa/screens/`.
- Service worker takes control after first load. With the network off, home, all 22 pages and the Tools page load. Pass.
- Zero requests leave the device and there are no JavaScript errors. Pass.
- Search works offline: cpr 6, jod 3, wasser 5, generator 2, burn 7 results. Pass.
- No sideways scrolling at 320, 375, 414, 768 or 1280 px. Pass.
- Tap targets: the checklist checkboxes are 28 px, but the whole row is tappable, so that's fine. The Tools "Low power" button is 40 px, just under 44 (minor, for 4).

## Phase 1 review, 2026-11-11 21:15 (UTC+1)
- **SAFETY BUG (for 3): wrong emergency number in the browser version.** With no SIM data, `native.js` guesses the country from the language tag, so a phone set to "English (US)" in Germany shows "Call 911". Fix: only trust SIM or network country, or the user's own Settings choice. Otherwise fall back to 112 (it works on mobile phones in most of the world) and show a visible "Country: not set, tap to choose" line.
- Home screen loads again (the "UI is not defined" error is gone). Offline, no network calls, no JavaScript errors, no sideways scrolling. Pass.
- aid/ flows checked against ERC 2021 first aid and BLS:
  - Choking (adult): 5 back blows, then 5 abdominal thrusts, alternating; CPR if unresponsive; no blind finger sweeps; a doctor check after thrusts. Correct. Suggestion: tell people to call 112 as soon as the cough stops working, not only "if it does not clear".
  - Choking (baby): 112 on speaker, 5 back blows head-down, then 5 two-finger chest thrusts, never abdominal thrusts; 5 rescue breaths then CPR if unresponsive. Correct.
  - Bleeding: direct pressure first, then a manufactured tourniquet 5–7 cm above the wound, not on a joint, with the time noted and never loosened; improvised tourniquets discouraged. Correct. Suggestion: for obviously life-threatening bleeding from a limb, ERC says to put the tourniquet on straight away rather than only after pressure fails.

- 21:20: 911 bug fixed and confirmed. With an "English (US)" browser and no SIM, the home screen shows "Call 112" and "Tap to choose your country". Pass.

- 23:30: survival/chemical checked against ready.gov. The above-ground, no-cellar advice is correct. Added car advice, made the eye rinse "at least 20 min" (matches the burns page), fixed the German wording ("über dem Erdgeschoss" meant upstairs, not just above ground), and wrote the source line.

- 2026-11-12 16:12: flows-medical-2.js (burns, shock, anaphylaxis, hypothermia, heatstroke) checked vs ERC 2021 first aid / DRK. Fixes in d0b2593 (cold-water immersion first for heatstroke, leg-raise conditions in shock, 1-min breathing check -> CPR in severe hypothermia) verified EN+DE. PASS.

## 00a0ae7 specs: fall detection, Medical ID, casualty log, AED label (5, 2026-11-12)
PASS on safety. Checked against ERC 2021 (BLS, first aid) and DRK.
- fd.stay (don't get up quickly; head knock, dizziness, neck/back pain: stay still, call 112): correct, matches ERC limit-movement advice.
- log.tqTimer "Do not loosen": correct (ERC: once on, leave it for professionals).
- aed.label "don't delay CPR, send someone else": correct.
- No auto call or text anywhere: confirmed (dialer/SMS pre-filled, user presses send).
Minor, non-blocking:
1. fd.countdown reads oddly ("keeps sounding in {s} s"). Suggest EN "If nobody taps within {s} s, the alarm gets louder and the screen stays on so people nearby notice." DE "Tippt niemand innerhalb von {s} s, wird der Alarm lauter und der Bildschirm bleibt an, damit Menschen in der Nähe es bemerken."
2. mid.devices says "Implants" but lists an insulin pump: use "Implants and devices" / "Implantate und Geräte".
3. Medical ID default "born": "YYYY-MM-DD" should be "" (else age calc breaks). `pregnant` is stored but not on the card; show it or drop it.
4. Log type `shock` can be confused with the shock flow; rename to `aed_shock`.
5. Store times as ISO UTC but show them in local time on the handover view.
