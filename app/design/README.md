# Design system v1 (phase 1)

Files: `tokens.css` (colours, type, spacing, radii, motion, touch sizes), `components.css` (`ea-` classes),
`icons.js` (offline SVG sprite, `<svg class="ea-ic"><use href="#i-phone"/></svg>`), `fonts/Inter-Variable.ttf` (SIL OFL 1.1, `fonts/OFL-Inter.txt`).
Preview: `preview.html` (gallery) or `preview.html?screen=home|guide|tool&theme=light|dark&still=1`.
Screenshots: `scripts/render_design_preview.sh` -> `/workspace/ea-design-preview-*.png` (412x915 CSS px at 2x).

Principles
- Calm, high contrast: body text >= 7:1 on surfaces, muted text >= 4.5:1; red is reserved for SOS/112 and first aid.
- Touch targets: min 48 px, primary actions 56-64 px; primary actions sit in the lower half (one-handed use); bottom nav.
- Themes: `html[data-theme=light|dark]`, follows the system when unset; `data-power="low"` = true black, no motion.
- Text size: `--ea-scale` on `:root` (1, 1.15, 1.3). Motion: 120-360 ms ease-out, off with reduced-motion.
- SOS button is a `tel:112` link: the shell opens the dialer (ACTION_DIAL). It never calls by itself.
- Every screen ends with `.ea-112` "In an emergency call 112". RTL: add `ea-flip` to directional icons.

Components: appbar, iconbtn, chip/status strip, sos-card + sos, tile (+ wide, hues aid/surv/tools/map/med/check),
btn (primary/sos/secondary/ghost, lg, block), card, list, callout (warn/danger/info), progress, step + figure,
seg, switch, readout, kv, 112 footer, bottom nav, sheet.
Applied to the live app in 0.5: index.html (app.js, styles.css, screens/), aid/ and tools/ (tools.css maps its old variables to the tokens).
Shared runtime: `app/ui.js` (settings, theme, text size, icons helper, toast, sheets, 112 footer).
