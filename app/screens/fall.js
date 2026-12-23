/* Fall alert (specs/fall-detection.md; owner of text: 1, checked by 5). Off by default, foreground only.
   Sensor: EANative.startFallDetection (native, Android) or a JS fallback on the motion stream with the same thresholds.
   NOTHING here calls or texts anyone: the dialer and SMS app only open on a tap, and the person presses call/send there. */
(function () {
  'use strict';
  var U = window.EAUI, N = window.EANative, t = U.t, esc = U.esc, ic = U.ic;
  var COUNT = 30;
  var running = false, jsMotion = null, overlay = null, state = null;

  // ---------- detection ----------
  function onCandidate() { if (!overlay) show({}); }
  function jsDetector() {
    // Same rule as the native one: impact >= 3 g, then from 1 s after impact still (|g-1| <= 0.3) for 2 s within 6 s. 15 s refractory.
    var impact = 0, stillSince = 0, quietUntil = 0;
    return function (e) {
      var now = e.time || Date.now();
      if (now < quietUntil) return;
      if (e.g >= 3.0) { impact = now; stillSince = 0; return; }
      if (!impact) return;
      if (now - impact > 6000) { impact = 0; return; }
      if (now - impact < 1000) return;
      if (Math.abs(e.g - 1) <= 0.3) { if (!stillSince) stillSince = now; if (now - stillSince >= 2000) { impact = 0; quietUntil = now + 15000; onCandidate(); } }
      else stillSince = 0;
    };
  }
  function sync() {
    var want = !!U.settings.fallAlert;
    if (want === running) return;
    running = want;
    if (want) {
      N.on('fallCandidate', onCandidate);
      if (!N.startFallDetection()) { jsMotion = jsDetector(); N.on('motion', jsMotion); N.startMotion(25); }
    } else {
      N.off('fallCandidate', onCandidate); N.stopFallDetection();
      if (jsMotion) { N.off('motion', jsMotion); N.stopMotion(); jsMotion = null; }
    }
  }

  // ---------- sound (Web Audio, on the phone only) ----------
  var ctx = null, beepTimer = null;
  function beepLoop(loud) {
    stopBeep();
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.resume) ctx.resume(); } catch (e) { return; }
    var n = 0;
    function one() {
      try {
        var o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
        o.type = loud ? 'square' : 'sine'; o.frequency.value = loud ? (n++ % 2 ? 1400 : 1000) : 880;
        g.gain.setValueAtTime(loud ? 0.9 : 0.4, now); g.gain.exponentialRampToValueAtTime(0.001, now + (loud ? 0.4 : 0.18));
        o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now + 0.45);
      } catch (e) {}
    }
    one(); beepTimer = setInterval(one, loud ? 500 : 1000);
  }
  function stopBeep() { clearInterval(beepTimer); beepTimer = null; }

  // ---------- screens ----------
  function NUM() { return U.num(); }
  function frame(body, test) {
    return '<header class="ea-appbar" style="background:transparent">' + (test ? '<span class="ea-badge">' + esc(t('fd.testBadge')) + '</span>' : '') + '<h1></h1>' +
      '<button type="button" class="ea-iconbtn filled" data-fd="close" aria-label="' + esc(t('close')) + '">' + ic('x') + '</button></header><main class="ea-content">' + body + U.footer() + '</main>';
  }
  function viewCheck(s) {
    return frame('<span class="ea-lchip big hue-aid">' + ic('fall', 'lg') + '</span><h2 class="big-t">' + esc(t('fd.title')) + '</h2>' +
      '<div class="count" id="fd-count" aria-live="polite">' + s + '</div><p class="lead" id="fd-cd">' + esc(t('fd.countdown', { s: s })) + '</p>' +
      '<button type="button" class="ea-btn primary lg block" data-fd="ok">' + ic('check') + esc(t('fd.ok')) + '</button>' +
      '<button type="button" class="ea-btn sos lg block" data-fd="help">' + ic('phone') + esc(t('fd.help')) + '</button>', state.test);
  }
  function viewAlarm() {
    var m = window.EAMed && EAMed.load(), has = m && EAMed.filled(m);
    return frame('<h2 class="big-t">' + esc(t('fd.alarmTitle')) + '</h2><p class="lead">' + esc(t('fd.alarmSub')) + '</p>' +
      '<a class="ea-btn sos lg block" href="tel:' + esc(NUM()) + '" data-dial="' + esc(NUM()) + '">' + ic('phone') + esc(t('fd.call', { NUM: NUM() })) + '</a>' +
      '<a class="ea-btn primary lg block" href="aid/index.html#/flow/unresponsive/safe" data-fd="aid">' + ic('heart') + esc(t('fd.firstAid')) + '</a>' +
      (has ? '<button type="button" class="ea-btn secondary lg block" data-fd="medid">' + ic('idcard') + esc(t('fd.medId')) + '</button>' : '') +
      '<button type="button" class="ea-btn secondary lg block" data-fd="stop">' + ic('stop') + esc(t('fd.stop')) + '</button>' +
      (has ? '<div id="fd-medid">' + EAMed.card(m) + '</div>' : ''), state.test);
  }
  function viewHelp() {
    var m = window.EAMed && EAMed.load(), contacts = (m && m.contacts || []).filter(function (c) { return c.phone; }).slice(0, 3);
    return frame('<h2 class="big-t">' + esc(t('fd.helpTitle')) + '</h2>' +
      '<a class="ea-btn sos lg block" href="tel:' + esc(NUM()) + '" data-dial="' + esc(NUM()) + '">' + ic('phone') + esc(t('fd.call', { NUM: NUM() })) + '</a>' +
      contacts.map(function (c, i) {
        var name = c.name || c.phone;
        return '<div class="ea-btn-row"><a class="ea-btn secondary" href="tel:' + esc(c.phone) + '" data-dial="' + esc(c.phone) + '">' + ic('phone') + esc(t('fd.contact', { name: name })) + '</a>' +
          '<button type="button" class="ea-btn secondary" data-sms="' + i + '">' + ic('msg') + esc(t('fd.sms', { name: name })) + '</button></div>';
      }).join('') +
      '<p class="ea-muted" id="fd-geo">' + esc(t('fd.noGps')) + '</p>' +
      '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(t('fd.stay', { NUM: NUM() })) + '</span></div>' +
      '<button type="button" class="ea-btn secondary lg block" data-fd="loud" aria-pressed="false">' + ic('siren') + esc(t('fd.loud')) + '</button>', state.test);
  }

  function render() {
    overlay.className = 'ea-fall' + (state.mode === 'alarm' ? ' alarm' : '');
    overlay.innerHTML = state.mode === 'check' ? viewCheck(state.left) : state.mode === 'alarm' ? viewAlarm() : viewHelp();
    overlay.scrollTop = 0;
    overlay.querySelectorAll('[data-fd]').forEach(function (b) { b.addEventListener('click', act); });
    overlay.querySelectorAll('[data-sms]').forEach(function (b) {
      b.onclick = function () {
        var m = EAMed.load(), c = m.contacts.filter(function (c) { return c.phone; })[+b.dataset.sms];
        var geo = state.fix ? window.EATools.geoText(state.fix) : t('fd.noGps');
        N.sms(c.phone, t('fd.smsBody', { geo: geo })); // opens the SMS app pre-filled; the person presses send
      };
    });
  }
  function act(e) {
    var a = e.currentTarget.getAttribute('data-fd');
    if (a === 'ok') { N.vibrate([60]); close(); }
    else if (a === 'close' || a === 'stop') close();
    else if (a === 'help') toHelp();
    else if (a === 'medid') { var c = document.getElementById('fd-medid'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }
    else if (a === 'aid') { close(); }
    else if (a === 'loud') {
      state.loud = !state.loud; e.currentTarget.setAttribute('aria-pressed', state.loud);
      e.currentTarget.classList.toggle('sos', state.loud); e.currentTarget.classList.toggle('secondary', !state.loud);
      if (state.loud) { beepLoop(true); N.strobeSos(250); } else { stopBeep(); N.stopStrobe(); }
    }
  }
  function clearTimers() { clearInterval(state.tick); clearInterval(state.flash); state.tick = state.flash = null; stopBeep(); N.vibrate([]); }
  function toHelp() {
    clearTimers(); state.mode = 'help'; render();
    state.stopGps = window.EATools ? EATools.watchPosition(function (p) {
      state.fix = p; var g = document.getElementById('fd-geo'); if (g) g.textContent = EATools.geoText(p) + ' (±' + Math.round(p.accuracy || 0) + ' m)';
    }, function () {}) : null;
  }
  function toAlarm() {
    clearTimers(); state.mode = 'alarm'; render();
    N.brightness(1); beepLoop(true); N.vibrateLoop([500, 500]);
    // Flashing screen so people nearby notice: 1 Hz colour change (not a strobe).
    state.flash = setInterval(function () { if (overlay) overlay.classList.toggle('flash'); }, 500);
  }
  function show(opts) {
    if (overlay) return;
    state = { mode: 'check', left: COUNT, test: !!(opts && opts.test), fix: null, loud: false };
    overlay = document.createElement('div'); overlay.setAttribute('role', 'alertdialog'); overlay.setAttribute('aria-modal', 'true');
    document.body.appendChild(overlay);
    N.keepScreenOn(true); render(); beepLoop(false); N.vibrateLoop([400, 600]) || N.vibrate([400, 600, 400, 600, 400]);
    state.tick = setInterval(function () {
      state.left--;
      var c = document.getElementById('fd-count'), cd = document.getElementById('fd-cd');
      if (c) c.textContent = state.left; if (cd) cd.textContent = t('fd.countdown', { s: state.left });
      if (state.left <= 0) toAlarm();
    }, 1000);
  }
  function close() {
    if (!overlay) return;
    clearTimers(); if (state.loud) N.stopStrobe(); if (state.stopGps) state.stopGps();
    N.keepScreenOn(false); N.brightness(-1);
    overlay.parentNode.removeChild(overlay); overlay = null; state = null;
  }
  window.EAFall = { sync: sync, show: show, close: close, _alarm: function () { if (overlay) toAlarm(); }, _help: function () { if (overlay) toHelp(); } };
})();
