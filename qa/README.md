# QA and accuracy checks (owner: 5)

## Every content page must end with
```
Sources: <Organisation, page title, URL> (checked YYYY-MM-DD)
In an emergency call 112.
```

## Approved sources
- German Red Cross (DRK), drk.de
- BfS (Bundesamt für Strahlenschutz), bfs.de, and jodblockade.de for iodine
- BBK (Bundesamt für Bevölkerungsschutz und Katastrophenhilfe), bbk.bund.de
- Red Cross / IFRC, ifrc.org; American Red Cross, redcross.org
- WHO, who.int
- ready.gov / FEMA, CDC (emergency.cdc.gov)
- European Resuscitation Council (ERC) for CPR
- Resuscitation Council UK, resus.org.uk, for its published 2025 ERC-based resuscitation guidelines

## What I check on each page
1. Every instruction matches an approved source, and no medical claims go beyond standard first aid.
2. Numbers are right: CPR rate and depth, water per person per day, KI dosing (and "only when authorities tell you to").
3. Nothing is unsafe (e.g. generators indoors, butter on burns, tourniquet misuse).
4. German details are correct: 112, 110, NINA, BBK guidance.
5. The page ends with the source line and "In an emergency call 112".

## App tests
- Works offline after first load (service worker, airplane mode, hard reload).
- No network requests at runtime.
- Layout works at 320, 375, 414 and 768 px widths; tap targets are at least 44 px.
- Dark and low-power modes and search work.

The current engineering audit and the precise scope of public-source checking are tracked in [the 0.6.0 report](../docs/AUDIT-0.6.0.md). `qa/status.md` is historical; its entries do not certify this release.

Run `npm ci && npm test` with Node 22, a JDK and Chromium. The maintained offline/browser suite is `qa/browser.cjs`; `qa/offline_test.py` forwards to the current runner for compatibility. Android CI additionally exercises the actual APK on API 36. Automated test fixtures are never production location readings, clinical measurements or delivered calls/messages.
