/* EAUI: shared settings, theme, icons, toasts and in-page dialogs for every page of the app
   (index.html, aid/, tools/). Load after i18n files when the page has them. Offline, no network. */
(function () {
  'use strict';
  var SIZES = [1, 1.15, 1.3];
  var S = { lang: 'en', lowPower: false, textSize: 1, theme: 'system', fallAlert: false };
  var fresh=true;try{fresh=!localStorage.getItem('ea.settings');}catch(_){}
  try { Object.assign(S, JSON.parse(localStorage.getItem('ea.settings') || '{}')); } catch (e) {}
  try { var lp = localStorage.getItem('ea.lowPower'); if (lp !== null) S.lowPower = JSON.parse(lp) === true; } catch (e) {}
  // Older builds used 0.9 / 1.2 / 1.4: snap to the nearest supported size.
  S.textSize = SIZES.reduce(function (a, b) { return Math.abs(b - S.textSize) < Math.abs(a - S.textSize) ? b : a; }, 1);
  if (['system', 'light', 'dark'].indexOf(S.theme) < 0) S.theme = 'system';
  if (window.EAI18N) {
    if (fresh) S.lang = EAI18N.detect();
    if (EAI18N.available().indexOf(S.lang) < 0) S.lang = 'en';
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t(k, vars) { return window.EAI18N ? EAI18N.t(S.lang, k, vars) : k; }
  function ic(name, cls) { return '<svg class="ea-ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }

  function apply() {
    var r = document.documentElement;
    if (S.lowPower) { r.setAttribute('data-theme', 'dark'); r.setAttribute('data-power', 'low'); }
    else { r.removeAttribute('data-power'); if (S.theme === 'system') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', S.theme); }
    r.style.setProperty('--ea-scale', S.textSize);
    if (window.EAI18N) { r.lang = S.lang; r.dir = EAI18N.dir(S.lang); }
    var dark = S.lowPower || S.theme === 'dark' || (S.theme === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = S.lowPower ? '#000000' : dark ? '#0B0E12' : '#F4F6F8';
    if (window.EANative && EANative.systemBars) EANative.systemBars(S.lowPower ? '#000000' : dark ? '#0B0E12' : '#F4F6F8', !dark);
  }
  function save() {
    try{localStorage.setItem('ea.settings',JSON.stringify(S));localStorage.setItem('ea.lowPower',JSON.stringify(!!S.lowPower));}catch(_){toast(S.lang==='de'?'Einstellung gilt nur jetzt: Gerätespeicher nicht verfügbar.':'Preference applies for this session: device storage is unavailable.');}
    apply();
  }

  // Emergency number follows the country pack (manual setting > SIM > network; never language).
  function num() {
    try { var C = window.EA_COUNTRIES || {}, cc = window.EANative ? EANative.country() : ''; return ((C[cc] || C.DEFAULT || {}).primary) || '112'; } catch (e) { return '112'; }
  }
  /** Opens the dialer with the number filled in. Never places a call. */
  function dial(n) { n = n || num(); if (window.EANative && EANative.isAndroid) EANative.dial(n); else location.href = 'tel:' + encodeURIComponent(n); }
  function footer() {
    var n = num();
    return '<a class="ea-112" href="tel:' + esc(n) + '" data-dial="' + esc(n) + '">' + ic('phone', 'sm') + '<span>' + esc(t('footerN', { n: '\u0001' })).replace('\u0001', '<b>' + esc(n) + '</b>') + '</span></a>';
  }
  // Every tel: link with data-dial goes through ACTION_DIAL on Android.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-dial]');
    if (!a) return;
    e.preventDefault(); dial(a.getAttribute('data-dial'));
  });

  // ---------- toast (with optional undo) ----------
  var toastEl = null, toastTimer = null;
  function toast(msg, undo, ms) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'ea-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.innerHTML = '<span>' + esc(msg) + '</span>' + (undo ? '<button type="button">' + esc(t('undo')) + '</button>' : '');
    toastEl.hidden = false; toastEl.classList.add('on');
    if (undo) toastEl.querySelector('button').onclick = function () { undo(); hide(); };
    clearTimeout(toastTimer); toastTimer = setTimeout(hide, ms || 5000);
    function hide() { toastEl.classList.remove('on'); toastEl.hidden = true; }
  }

  // ---------- sheet dialogs (no window.prompt/confirm: they look foreign and are unreliable in WebViews) ----------
  function sheet(html, bind) {
    var back = document.createElement('div'); back.className = 'ea-scrim';
    back.innerHTML = '<div class="ea-sheet" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(back);
    var prior=document.activeElement,closed=false;
    function key(ev){if(ev.key==='Escape'){ev.preventDefault();close();}if(ev.key==='Tab'){var nodes=Array.prototype.slice.call(back.querySelectorAll('button,input,select,textarea,a[href]')).filter(function(n){return !n.disabled&&n.getClientRects().length;});var first=nodes[0],last=nodes[nodes.length-1];if(!back.contains(document.activeElement)){ev.preventDefault();if(first)first.focus();}else if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus();}else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus();}}}
    document.addEventListener('keydown',key);back._eaClose=close;
    function close() {if(closed)return;closed=true;document.removeEventListener('keydown',key);if(back.parentNode)back.parentNode.removeChild(back);if(prior&&prior.isConnected)prior.focus();}
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
    bind(back.querySelector('.ea-sheet'), close);
    var f = back.querySelector('input,textarea,button'); if (f) setTimeout(function () { f.focus(); }, 50);
    return close;
  }
  function confirmBox(title, okLabel, cb, danger) {
    return sheet('<h2 class="ea-sheet-t">' + esc(title) + '</h2><div class="ea-btn-row"><button class="ea-btn secondary" data-a="no">' + esc(t('cancel')) + '</button><button class="ea-btn ' + (danger ? 'sos' : 'primary') + '" data-a="ok">' + esc(okLabel) + '</button></div>',
      function (el, close) { el.querySelector('[data-a=no]').onclick = close; el.querySelector('[data-a=ok]').onclick = function () { close(); cb(); }; });
  }
  /** fields: [{k, label, value, type}] → cb({k: value}) */
  function ask(title, fields, cb) {
    return sheet('<h2 class="ea-sheet-t">' + esc(title) + '</h2><form class="ea-form">' + fields.map(function (f) {
      return '<label class="ea-field"><span>' + esc(f.label) + '</span><input class="ea-input" name="' + esc(f.k) + '" type="' + (f.type || 'text') + '" value="' + esc(f.value || '') + '"></label>';
    }).join('') + '<div class="ea-btn-row"><button type="button" class="ea-btn secondary" data-a="no">' + esc(t('cancel')) + '</button><button class="ea-btn primary" data-a="ok">' + esc(t('save')) + '</button></div></form>',
      function (el, close) {
        var form = el.querySelector('form');
        el.querySelector('[data-a=no]').onclick = close;
        form.onsubmit = function (e) { e.preventDefault(); var out = {}; fields.forEach(function (f) { out[f.k] = form.elements[f.k].value.trim(); }); close(); cb(out); };
      });
  }

  // Icon set replaces the emoji in flow and category data (data files stay untouched).
  var FLOW_IC = { unresponsive: 'heart', bleeding: 'drop', choking: 'lungs', burns: 'flame', shock: 'pulse', allergy: 'syringe', cold: 'snow', heat: 'thermo', blackout: 'bolt', 'nuclear-alert': 'radiation', chemical: 'alert' };
  var CAT_IC = { medical: 'cross', nuclear: 'radiation', blackout: 'bolt', 'water-food': 'drop', shelter: 'house', disasters: 'storm', germany: 'flag', evacuate: 'bag' };
  function flowIcon(id) { return FLOW_IC[id] || 'cross'; }
  function catIcon(id) { return CAT_IC[id] || 'book'; }

  apply();
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply); } catch (e) {} }
  window.EAUI = { closeSheet:function(){var dialogs=document.querySelectorAll('.ea-scrim');var d=dialogs[dialogs.length-1];if(d&&d._eaClose){d._eaClose();return true;}return false;}, settings: S, sizes: SIZES, save: save, apply: apply, t: t, ic: ic, esc: esc, num: num, dial: dial, footer: footer, flowIcon: flowIcon, catIcon: catIcon, toast: toast, sheet: sheet, confirm: confirmBox, ask: ask };
})();
