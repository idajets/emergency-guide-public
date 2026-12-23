/* Sensor tool screens on the native bridge (app/NATIVE_API.md), with browser fallbacks:
   compass + position, level, torch + SOS, siren, barometer trend, noise meter, way back.
   Plans and safety rulings: HANDOVER-4.md. Everything stays on the phone: no network, no tracking,
   nothing is sent anywhere unless the user taps a button that opens the SMS app or share sheet. */
(function () {
  'use strict';
  var U = window.EAUI, N = window.EANative, t = U.t, esc = U.esc, ic = U.ic;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var capsCache = null;
  function caps() { return capsCache || (capsCache = N.capabilities()); }
  var AC = window.AudioContext || window.webkitAudioContext;
  var hasGum = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  // ---------- geo helpers ----------
  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function dirName(h) { return t('dir.' + DIRS[Math.round(((h % 360) + 360) % 360 / 45) % 8]); }
  function dec(v, pos, neg) { return Math.abs(v).toFixed(6) + '° ' + (v >= 0 ? pos : neg); }
  function dms(v, pos, neg) {
    var a = Math.abs(v), d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf), s = (mf - m) * 60;
    if (s >= 59.95) { s = 0; m++; } if (m >= 60) { m = 0; d++; }
    return d + '°' + ('0' + m).slice(-2) + '′' + (s < 10 ? '0' : '') + s.toFixed(1) + '″ ' + (v >= 0 ? pos : neg);
  }
  function geoText(p) { return p.lat.toFixed(6) + ', ' + p.lon.toFixed(6) + ' (' + dms(p.lat, 'N', 'S') + ' ' + dms(p.lon, 'E', 'W') + ')'; }
  var R = 6371008.8, rad = Math.PI / 180;
  function distance(a, b) {
    var dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function bearing(a, b) {
    var y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
    var x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
    return (Math.atan2(y, x) / rad + 360) % 360;
  }
  function fmtDist(m) { return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km'; }
  function smoothAngle(prev, next, k) { if (prev == null) return next; var d = ((next - prev + 540) % 360) - 180; return (prev + d * k + 360) % 360; }

  /** Starts GPS and calls onFix(fix) / onState('wait'|'off'|'ok'). Returns a stop function. */
  function watchPosition(onFix, onState) {
    var stopped = false, have = false;
    function fix(p) { if (stopped || !p || p.lat == null) return; have = true; onState('ok'); onFix(p); }
    function status(s) { if (!have && s && !s.gps && !s.network) onState('off'); }
    N.on('location', fix); N.on('locationStatus', status);
    onState('wait');
    var last = N.lastLocation(); if (last && Date.now() - last.time < 120000) fix(last);
    N.startGps().then(function (ok) { if (!ok && !stopped) onState('off'); else status(N.locationStatus()); });
    return function () { stopped = true; N.off('location', fix); N.off('locationStatus', status); N.stopGps(); };
  }

  // ---------- compass dial (shared by compass + way back) ----------
  function dialSvg() {
    var tk = '';
    for (var i = 0; i < 72; i++) { var a = i * 5, long = a % 30 === 0; tk += '<line x1="75" y1="' + (long ? 9 : 12) + '" x2="75" y2="18" transform="rotate(' + a + ' 75 75)" stroke="var(--' + (long ? 'text-2' : 'line-strong') + ')" stroke-width="' + (long ? 2.5 : 1.5) + '"/>'; }
    var lab = [['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(function (x) {
      return '<text x="75" y="36" transform="rotate(' + x[1] + ' 75 75)" text-anchor="middle" font-size="15" font-weight="800" fill="' + (x[0] === 'N' ? 'var(--sos)' : 'var(--text)') + '">' + x[0] + '</text>';
    }).join('');
    return '<svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-hidden="true"><circle cx="75" cy="75" r="72" fill="var(--surface-2)"/><g id="cmp-rose">' + tk + lab +
      '<path d="M75 44 83 75H67z" fill="var(--sos)"/><path d="M75 106 83 75H67z" fill="var(--text-3)"/></g><circle cx="75" cy="75" r="6" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>' +
      '<path d="M75 0v10" stroke="var(--primary)" stroke-width="4" stroke-linecap="round"/></svg>';
  }

  // ---------- position block (compass screen) ----------
  function posBlock() {
    return '<section class="ea-card"><h2 class="ea-set-h" style="margin-bottom:12px">' + ic('gps') + esc(t('pos.title')) + '</h2><div id="pos-body"><p class="ea-muted">' + esc(t('pos.wait')) + '</p></div></section>' +
      '<div class="ea-btn-row"><button type="button" class="ea-btn secondary" id="pos-copy" disabled>' + ic('copy') + esc(t('pos.copy')) + '</button><button type="button" class="ea-btn primary" id="pos-sms" disabled>' + ic('msg') + esc(t('pos.sms')) + '</button></div>' +
      '<div class="ea-callout info">' + ic('phone') + '<span>' + esc(t('pos.hint', { n: U.num() })).replace(/\b(Lat|Lon)\b/g, '<b>$1</b>') + '</span></div>';
  }
  function bindPos(main) {
    var fix = null, body = $('#pos-body', main);
    function paint() {
      if (!fix) return;
      var age = Math.max(0, Math.round((Date.now() - (fix.time || Date.now())) / 1000));
      body.innerHTML = '<dl class="ea-kv"><dt>' + esc(t('pos.lat')) + '</dt><dd>' + dec(fix.lat, 'N', 'S') + '</dd><dt>' + esc(t('pos.lon')) + '</dt><dd>' + dec(fix.lon, 'E', 'W') + '</dd>' +
        '<dt>' + esc(t('pos.dms')) + '</dt><dd class="sm">' + dms(fix.lat, 'N', 'S') + '  ' + dms(fix.lon, 'E', 'W') + '</dd>' +
        '<dt>' + esc(t('pos.acc')) + '</dt><dd>±' + Math.round(fix.accuracy || 0) + ' m <small>· ' + esc(t('pos.src.' + (fix.provider || 'gps'))) + ', ' + esc(t('pos.ago', { s: age })) + '</small></dd>' +
        (fix.altitude != null && fix.altitude !== 0 ? '<dt>' + esc(t('pos.alt')) + '</dt><dd>' + Math.round(fix.altitude) + ' m</dd>' : '') + '</dl>';
    }
    var stop = watchPosition(function (p) { fix = p; $('#pos-copy', main).disabled = false; $('#pos-sms', main).disabled = false; paint(); }, function (s) {
      if (s === 'off' && !fix) body.innerHTML = '<p class="ea-muted">' + esc(t('pos.off')) + '</p>' + (N.isAndroid ? '<button type="button" class="ea-btn secondary block" id="pos-set" style="margin-top:12px">' + ic('settings') + esc(t('pos.openSettings')) + '</button>' : '');
      var b = $('#pos-set', main); if (b) b.onclick = function () { N.openSettings('location'); };
    });
    var timer = setInterval(paint, 1000);
    $('#pos-copy', main).onclick = function () { if (fix) N.copy(geoText(fix)).then(function (ok) { if (ok) U.toast(t('pos.copied')); }); };
    // Opens the SMS app with the text filled in and no recipient: the user picks who and presses send.
    $('#pos-sms', main).onclick = function () { if (fix) N.sms('', t('pos.smsBody', { geo: geoText(fix), acc: Math.round(fix.accuracy || 0) })); };
    return function () { stop(); clearInterval(timer); };
  }

  var screens = {};

  screens.compass = {
    sub: 'cmp.sub',
    render: function () {
      var hasCompass = caps().compass && caps().compass !== 'none';
      return (hasCompass ? '<section class="ea-card ea-compass">' + dialSvg() +
          '<div class="ea-readout"><span class="big ea-num" id="cmp-deg">–</span><span class="unit" id="cmp-dir">' + esc(t('cmp.waitHeading')) + '</span><span class="ea-chip" id="cmp-acc" hidden style="margin-top:8px"></span></div></section>' +
          '<p class="ea-muted" style="font-size:var(--fs-xs)">' + esc(t('cmp.magnetic')) + '</p>'
        : '<div class="ea-callout info">' + ic('info') + '<span>' + esc(t('cmp.noCompass')) + '</span></div>') + posBlock();
    },
    bind: function (main) {
      var h = null, rose = $('#cmp-rose', main);
      function onC(e) {
        if (!rose || e.heading == null) return;
        h = smoothAngle(h, e.heading, 0.35);
        rose.setAttribute('transform', 'rotate(' + (-h).toFixed(1) + ' 75 75)');
        $('#cmp-deg', main).textContent = Math.round(h) % 360 + '°';
        $('#cmp-dir', main).textContent = dirName(h);
        var acc = $('#cmp-acc', main);
        if (e.accuracy != null && e.accuracy >= 0) {
          acc.hidden = false; var good = e.accuracy >= 2;
          acc.className = 'ea-chip ' + (good ? 'ok' : 'warn');
          acc.innerHTML = '<span class="ea-dot"></span>' + esc(t(good ? 'cmp.calibrated' : 'cmp.calibrate'));
        }
      }
      N.on('compass', onC); N.startCompass(); N.keepScreenOn(true);
      var stopPos = bindPos(main);
      return function () { N.off('compass', onC); N.stopCompass(); N.keepScreenOn(false); stopPos(); };
    }
  };

  screens.level = {
    render: function () {
      return '<section class="ea-card ea-tool-hero"><div class="ea-level" id="lvl"><span class="ring"></span><span class="bubble" id="lvl-b"></span></div>' +
        '<div class="ea-readout"><span class="big ea-num" id="lvl-deg">–</span><span class="unit" id="lvl-txt">' + esc(t('lvl.hint')) + '</span></div></section>' +
        '<section class="ea-card"><dl class="ea-kv"><dt>' + esc(t('lvl.pitch')) + '</dt><dd class="ea-num" id="lvl-p">–</dd><dt>' + esc(t('lvl.roll')) + '</dt><dd class="ea-num" id="lvl-r">–</dd></dl></section>' +
        '<div class="ea-btn-row"><button type="button" class="ea-btn secondary" id="lvl-reset">' + esc(t('lvl.reset')) + '</button><button type="button" class="ea-btn primary" id="lvl-zero">' + esc(t('lvl.zero')) + '</button></div>' +
        '<p class="ea-muted" style="font-size:var(--fs-xs)">' + esc(t('lvl.hint')) + '</p>';
    },
    bind: function (main) {
      var zero = { p: 0, r: 0 }; try { zero = JSON.parse(localStorage.getItem('ea.levelZero') || '') || zero; } catch (e) {}
      var cur = null, sp = null, sr = null;
      function upd(p, r) {
        if (p == null || r == null) return;
        sp = sp == null ? p : sp + (p - sp) * 0.3; sr = sr == null ? r : sr + (r - sr) * 0.3;
        cur = { p: sp, r: sr };
        var P = sp - zero.p, Rr = sr - zero.r, tilt = Math.max(Math.abs(P), Math.abs(Rr));
        var k = 110 / 20, x = Math.max(-110, Math.min(110, -Rr * k)), y = Math.max(-110, Math.min(110, -P * k));
        $('#lvl-b', main).style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        $('#lvl', main).classList.toggle('ok', tilt < 1);
        $('#lvl-deg', main).textContent = tilt.toFixed(1) + '°';
        $('#lvl-txt', main).textContent = tilt < 1 ? t('lvl.flat') : '';
        $('#lvl-p', main).textContent = P.toFixed(1) + '°'; $('#lvl-r', main).textContent = Rr.toFixed(1) + '°';
      }
      function onC(e) { upd(e.pitch, e.roll); }
      function onO(e) { upd(e.beta, e.gamma); }
      if (N.isAndroid) { N.on('compass', onC); N.startCompass(); } else window.addEventListener('deviceorientation', onO);
      N.keepScreenOn(true);
      $('#lvl-zero', main).onclick = function () { if (cur) { zero = { p: cur.p, r: cur.r }; localStorage.setItem('ea.levelZero', JSON.stringify(zero)); } };
      $('#lvl-reset', main).onclick = function () { zero = { p: 0, r: 0 }; localStorage.removeItem('ea.levelZero'); };
      return function () { if (N.isAndroid) { N.off('compass', onC); N.stopCompass(); } else window.removeEventListener('deviceorientation', onO); N.keepScreenOn(false); };
    }
  };

  // Morse SOS timeline in units: on/off pairs. Dot 1, dash 3, gap 1, letter gap 3, word gap 7.
  function sosTimeline() {
    var seq = [], sym = '...---...';
    for (var i = 0; i < sym.length; i++) { seq.push([true, sym[i] === '.' ? 1 : 3]); seq.push([false, i === sym.length - 1 ? 7 : (i === 2 || i === 5 ? 3 : 1)]); }
    return seq;
  }

  screens.torch = {
    render: function () {
      var torch = caps().torch;
      return (torch ? '<section class="ea-card ea-tool-hero"><button type="button" class="ea-bigbtn" id="tor-btn" aria-pressed="false">' + ic('torch') + '<span>' + esc(t('tor.on')) + '</span></button></section>'
          : '<div class="ea-callout info">' + ic('info') + '<span>' + esc(t('tor.noTorch')) + '</span></div>') +
        '<div class="ea-btn-row">' + (torch ? '<button type="button" class="ea-btn sos lg" id="tor-sos">' + ic('morse') + esc(t('tor.sos')) + '</button>' : '') +
          '<button type="button" class="ea-btn secondary lg" id="tor-screen"' + (torch ? '' : ' style="grid-column:1/-1"') + '>' + ic('eye') + esc(t('tor.screen')) + '</button></div>' +
        '<p class="ea-muted" id="tor-status" role="status"></p>' +
        '<div class="ea-callout info">' + ic('info') + '<span>' + esc(t('tor.info')) + '</span></div>' +
        '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(t('tor.warn')) + '</span></div>' +
        '<a class="ea-btn ghost block" href="tools/index.html#morse">' + ic('morse') + esc(t('tl.morse')) + '</a>';
    },
    bind: function (main) {
      var on = false, sos = false, flash = null, ftimer = null;
      var btn = $('#tor-btn', main), sbtn = $('#tor-sos', main), status = $('#tor-status', main);
      function paint() {
        if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.querySelector('span').textContent = t(on ? 'tor.off' : 'tor.on'); }
        if (sbtn) sbtn.innerHTML = ic(sos ? 'stop' : 'morse') + esc(t(sos ? 'tor.stop' : 'tor.sos'));
        status.textContent = sos ? t('tor.running') : '';
      }
      if (btn) btn.onclick = function () { if (sos) { N.stopStrobe(); sos = false; } on = !on; N.torch(on).then(function (ok) { if (!ok && on) { on = false; status.textContent = t('tor.noTorch'); } paint(); }); paint(); };
      if (sbtn) sbtn.onclick = function () {
        if (sos) { N.stopStrobe(); sos = false; } else { on = false; sos = !!N.strobeSos(250); if (!sos) status.textContent = t('tor.noTorch'); else N.keepScreenOn(true); }
        paint();
      };
      function onStrobe(e) { if (e && e.running === false && sos) { sos = false; paint(); } }
      N.on('strobe', onStrobe);
      function stopFlash() { clearTimeout(ftimer); if (flash && flash.parentNode) flash.parentNode.removeChild(flash); flash = null; N.brightness(-1); N.keepScreenOn(false); }
      $('#tor-screen', main).onclick = function () {
        flash = document.createElement('div'); flash.className = 'ea-flash'; flash.textContent = t('tor.tapStop'); flash.setAttribute('role', 'button');
        document.body.appendChild(flash); flash.onclick = stopFlash; N.brightness(1); N.keepScreenOn(true);
        var seq = sosTimeline(), i = 0, unit = 250;
        (function step() { if (!flash) return; var s = seq[i++ % seq.length]; flash.classList.toggle('on', s[0]); ftimer = setTimeout(step, s[1] * unit); })();
      };
      paint();
      return function () { N.off('strobe', onStrobe); if (sos) N.stopStrobe(); if (on) N.torch(false); stopFlash(); N.keepScreenOn(false); };
    }
  };

  screens.siren = {
    render: function () {
      return '<div class="ea-seg" role="group"><button type="button" data-mode="wail" aria-pressed="true">' + esc(t('sir.wail')) + '</button><button type="button" data-mode="sos" aria-pressed="false">' + esc(t('sir.sos')) + '</button></div>' +
        '<section class="ea-card ea-tool-hero"><button type="button" class="ea-bigbtn" id="sir-btn" aria-pressed="false">' + ic('siren') + '<span>' + esc(t('sir.start')) + '</span></button></section>' +
        '<div class="ea-callout info">' + ic('speaker') + '<span>' + esc(t('sir.vol')) + ' ' + esc(t('sir.info')) + '</span></div>' +
        '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(t('sir.ears')) + '</span></div>';
    },
    bind: function (main) {
      var mode = 'wail', ctx = null, osc = null, gain = null, sched = null, until = 0;
      var btn = $('#sir-btn', main);
      // Web Audio on the phone only; scheduled ahead on the audio clock so it keeps time.
      function plan() {
        var now = ctx.currentTime, horizon = now + 1.2;
        if (until < now) until = now + 0.05;
        while (until < horizon) {
          if (mode === 'wail') {
            osc.frequency.setValueAtTime(650, until); osc.frequency.linearRampToValueAtTime(1650, until + 1.1); osc.frequency.linearRampToValueAtTime(650, until + 2.2);
            gain.gain.setValueAtTime(0.9, until); until += 2.2;
          } else {
            sosTimeline().forEach(function (s) { gain.gain.setValueAtTime(s[0] ? 0.9 : 0, until); osc.frequency.setValueAtTime(2600, until); until += s[1] * 0.18; });
          }
        }
      }
      function start() {
        try {
          ctx = ctx || new AC(); if (ctx.resume) ctx.resume();
          osc = ctx.createOscillator(); gain = ctx.createGain(); osc.type = 'square'; gain.gain.value = 0;
          var comp = ctx.createDynamicsCompressor(); osc.connect(gain); gain.connect(comp); comp.connect(ctx.destination);
          osc.start(); until = 0; plan(); sched = setInterval(plan, 300); N.keepScreenOn(true);
        } catch (e) { console.error(e); }
      }
      function stop() { clearInterval(sched); sched = null; if (osc) { try { osc.stop(); osc.disconnect(); } catch (e) {} osc = null; } N.keepScreenOn(false); }
      function paint() { var on = !!sched; btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.innerHTML = ic(on ? 'stop' : 'siren') + '<span>' + esc(t(on ? 'sir.stop' : 'sir.start')) + '</span>'; }
      btn.onclick = function () { if (sched) stop(); else start(); paint(); };
      main.querySelectorAll('[data-mode]').forEach(function (b) {
        b.onclick = function () {
          mode = b.dataset.mode; main.querySelectorAll('[data-mode]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
          if (sched) { stop(); start(); paint(); }
        };
      });
      return function () { stop(); if (ctx && ctx.close) ctx.close(); };
    }
  };

  // Barometer: ~1 Hz readings, one sample per minute kept for 6 h (only while the app is open). Indicative only.
  var BKEY = 'ea.baro';
  function baroSamples() { try { return JSON.parse(localStorage.getItem(BKEY) || '[]'); } catch (e) { return []; } }
  function baroTrend(s) {
    var now = Date.now(), win = s.filter(function (x) { return now - x[0] <= 3 * 3600e3; });
    if (win.length < 3 || win[win.length - 1][0] - win[0][0] < 30 * 60e3) return null;
    var n = win.length, mx = 0, my = 0; win.forEach(function (x) { mx += x[0] / n; my += x[1] / n; });
    var num = 0, den = 0; win.forEach(function (x) { num += (x[0] - mx) * (x[1] - my); den += (x[0] - mx) * (x[0] - mx); });
    return den ? num / den * 3 * 3600e3 : 0; // hPa per 3 h
  }
  screens.baro = {
    render: function () {
      return '<section class="ea-card"><dl class="ea-kv"><dt>' + esc(t('bar.now')) + '</dt><dd class="ea-num" id="bar-now">–</dd><dt>' + esc(t('bar.trend')) + '</dt><dd id="bar-trend">–</dd><dt>' + esc(t('bar.alt')) + '</dt><dd class="ea-num" id="bar-alt">–</dd></dl></section>' +
        '<section class="ea-card"><svg class="ea-spark" id="bar-spark" viewBox="0 0 300 96" preserveAspectRatio="none" aria-hidden="true"></svg><p class="ea-muted" id="bar-collect" style="font-size:var(--fs-xs)">' + esc(t('bar.collect')) + '</p></section>' +
        '<div class="ea-callout danger" id="bar-warn" hidden>' + ic('storm') + '<span>' + esc(t('bar.warn')) + '</span></div>' +
        '<div class="ea-callout info">' + ic('info') + '<span>' + esc(t('bar.indicative')) + '</span></div>';
    },
    bind: function (main) {
      function onP(e) {
        if (!e || !e.hPa) return;
        var s = baroSamples(), now = Date.now();
        if (!s.length || now - s[s.length - 1][0] >= 60e3) { s.push([now, Math.round(e.hPa * 100) / 100]); s = s.filter(function (x) { return now - x[0] <= 6 * 3600e3; }); localStorage.setItem(BKEY, JSON.stringify(s)); }
        $('#bar-now', main).textContent = e.hPa.toFixed(1) + ' hPa';
        if (e.altitudeStd != null) $('#bar-alt', main).textContent = Math.round(e.altitudeStd) + ' m';
        var tr = baroTrend(s), el = $('#bar-trend', main), warn = $('#bar-warn', main);
        $('#bar-collect', main).hidden = tr != null;
        if (tr == null) { el.textContent = '–'; warn.hidden = true; }
        else {
          var k = tr <= -3.6 ? 'bar.fallingFast' : tr <= -1.6 ? 'bar.falling' : tr >= 1.6 ? 'bar.rising' : 'bar.steady';
          el.textContent = (tr > 0 ? '+' : '') + tr.toFixed(1) + ' hPa · ' + t(k); warn.hidden = tr > -3.6;
        }
        spark(s);
      }
      function spark(s) {
        var svg = $('#bar-spark', main); if (!svg || s.length < 2) return;
        var t0 = s[0][0], t1 = s[s.length - 1][0], lo = Infinity, hi = -Infinity;
        s.forEach(function (x) { lo = Math.min(lo, x[1]); hi = Math.max(hi, x[1]); });
        if (hi - lo < 2) { var m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
        var pts = s.map(function (x) { return ((x[0] - t0) / Math.max(1, t1 - t0) * 296 + 2).toFixed(1) + ',' + (92 - (x[1] - lo) / (hi - lo) * 88).toFixed(1); }).join(' ');
        svg.innerHTML = '<polyline points="' + pts + '" fill="none" stroke="var(--primary)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>';
      }
      N.on('pressure', onP); N.startBarometer(); spark(baroSamples());
      return function () { N.off('pressure', onP); N.stopBarometer(); };
    }
  };

  // Noise meter: microphone analysed in memory only (AnalyserNode), nothing recorded or stored. Uncalibrated.
  screens.noise = {
    render: function () {
      return '<div class="ea-callout info">' + ic('mic') + '<span>' + esc(t('noi.intro')) + '</span></div>' +
        '<section class="ea-card ea-tool-hero"><div class="ea-readout"><span class="big ea-num" id="noi-v">–</span><span class="unit">' + esc(t('noi.rel')) + '</span></div>' +
        '<div class="ea-meter" style="width:100%"><i id="noi-bar"></i></div><p class="ea-muted" id="noi-peak">' + esc(t('noi.peak')) + ': –</p></section>' +
        '<button type="button" class="ea-btn primary lg block" id="noi-btn">' + ic('mic') + esc(t('noi.start')) + '</button>' +
        '<p class="ea-muted" id="noi-err" role="status"></p>' +
        '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(t('noi.calib')) + '</span></div>';
    },
    bind: function (main) {
      var stream = null, ctx = null, raf = null, peak = 0, btn = $('#noi-btn', main);
      function stop() {
        if (raf) cancelAnimationFrame(raf); raf = null;
        if (stream) stream.getTracks().forEach(function (tr) { tr.stop(); }); stream = null;
        if (ctx && ctx.close) ctx.close(); ctx = null;
        btn.innerHTML = ic('mic') + esc(t('noi.start'));
      }
      btn.onclick = function () {
        if (stream) return stop();
        $('#noi-err', main).textContent = '';
        N.media({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
          stream = s; ctx = new AC(); var src = ctx.createMediaStreamSource(s), an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an);
          var buf = new Float32Array(an.fftSize), smooth = 0;
          btn.innerHTML = ic('stop') + esc(t('noi.stop'));
          (function loop() {
            an.getFloatTimeDomainData(buf); var sum = 0; for (var i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
            var db = 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-9), v = Math.max(0, Math.min(100, db + 100));
            smooth = smooth ? smooth + (v - smooth) * 0.2 : v; peak = Math.max(peak, v);
            $('#noi-v', main).textContent = Math.round(smooth); $('#noi-bar', main).style.width = smooth + '%'; $('#noi-peak', main).textContent = t('noi.peak') + ': ' + Math.round(peak);
            raf = requestAnimationFrame(loop);
          })();
        }).catch(function () {
          var e = $('#noi-err', main); e.innerHTML = esc(t('noi.denied')) + (N.isAndroid ? ' <button type="button" class="ea-btn ghost" id="noi-set">' + esc(t('settings')) + '</button>' : '');
          var b = $('#noi-set', main); if (b) b.onclick = function () { N.openSettings('app'); };
        });
      };
      return stop;
    }
  };

  // Way back: saved start point (local only), straight-line distance and direction, step count.
  var WKEY = 'ea.wayback';
  function wayLoad() { try { return JSON.parse(localStorage.getItem(WKEY) || 'null'); } catch (e) { return null; } }
  screens.way = {
    render: function () {
      var w = wayLoad();
      return (w ? '<section class="ea-card ea-tool-hero"><svg class="ea-arrow" id="way-arrow" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="var(--surface-2)"/><path d="M50 10 72 70 50 58 28 70z" fill="var(--c-map)"/></svg>' +
          '<div class="ea-readout"><span class="big ea-num" id="way-d">–</span><span class="unit" id="way-b">' + esc(t('pos.wait')) + '</span></div><p class="ea-muted" id="way-turn" style="font-size:var(--fs-xs);margin:0"></p></section>' +
          '<section class="ea-card"><dl class="ea-kv"><dt>' + esc(t('way.steps')) + '</dt><dd class="ea-num" id="way-steps">' + (w.steps || 0) + '</dd><dt>' + esc(t('pos.acc')) + '</dt><dd class="ea-num" id="way-acc">–</dd></dl>' +
          '<p class="ea-muted" style="font-size:var(--fs-xs);margin-top:8px">' + esc(t('way.saved', { time: (window.EALog ? EALog.hhmm(w.t) : '') })) + '</p></section>' +
          '<div class="ea-btn-row"><button type="button" class="ea-btn secondary" id="way-clear">' + ic('trash') + esc(t('way.clear')) + '</button><button type="button" class="ea-btn primary" id="way-save" disabled>' + ic('pin') + esc(t('way.resave')) + '</button></div>'
        : '<div class="ea-callout info">' + ic('route') + '<span>' + esc(t('way.intro')) + '</span></div><p class="ea-muted" id="way-wait">' + esc(t('pos.wait')) + '</p>' +
          '<button type="button" class="ea-btn primary lg block" id="way-save" disabled>' + ic('pin') + esc(t('way.save')) + '</button>') +
        '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(t('way.straight')) + '</span></div>';
    },
    bind: function (main) {
      var w = wayLoad(), fix = null, heading = null, lastSteps = null;
      function paint() {
        if (!w || !fix) return;
        var d = distance(fix, w), b = bearing(fix, w);
        $('#way-d', main).textContent = fmtDist(d);
        $('#way-acc', main).textContent = '±' + Math.round(fix.accuracy || 0) + ' m';
        if (d <= Math.max(10, fix.accuracy || 0)) { $('#way-b', main).textContent = t('way.here'); return; }
        $('#way-b', main).textContent = Math.round(b) + '° ' + dirName(b);
        var rot = heading == null ? b : b - heading;
        $('#way-arrow', main).style.transform = 'rotate(' + rot.toFixed(0) + 'deg)';
        $('#way-turn', main).textContent = heading == null ? '' : t('way.turn');
      }
      var stop = watchPosition(function (p) { fix = p; var s = $('#way-save', main); if (s) s.disabled = false; var ww = $('#way-wait', main); if (ww) ww.hidden = true; paint(); },
        function (s) { var ww = $('#way-wait', main); if (s === 'off' && ww) ww.textContent = t('pos.off'); });
      function onC(e) { if (e.heading != null) { heading = smoothAngle(heading, e.heading, 0.35); paint(); } }
      function onS(e) {
        if (!w || !e) return;
        if (lastSteps != null && e.steps >= lastSteps) { w.steps = (w.steps || 0) + (e.steps - lastSteps); localStorage.setItem(WKEY, JSON.stringify(w)); var el = $('#way-steps', main); if (el) el.textContent = w.steps; }
        lastSteps = e.steps;
      }
      if (caps().compass && caps().compass !== 'none') { N.on('compass', onC); N.startCompass(); }
      if (w) { N.on('steps', onS); N.startSteps(); }
      $('#way-save', main).onclick = function () {
        if (!fix) return;
        localStorage.setItem(WKEY, JSON.stringify({ lat: fix.lat, lon: fix.lon, acc: fix.accuracy, t: new Date().toISOString(), steps: 0 }));
        EAApp.route();
      };
      var c = $('#way-clear', main); if (c) c.onclick = function () { U.confirm(t('way.clear') + '?', t('delete'), function () { localStorage.removeItem(WKEY); EAApp.route(); }, true); };
      N.keepScreenOn(true);
      return function () { stop(); N.off('compass', onC); N.stopCompass(); N.off('steps', onS); N.stopSteps(); N.keepScreenOn(false); };
    }
  };

  function available(id) {
    var c = caps();
    switch (id) {
      case 'compass': return !!(c.gps || (c.compass && c.compass !== 'none'));
      case 'way': return !!c.gps;
      case 'level': return !!((c.compass && c.compass !== 'none') || c.accelerometer || 'DeviceOrientationEvent' in window);
      case 'siren': return !!AC;
      case 'baro': return !!c.barometer;
      case 'noise': return !!(c.microphone && hasGum && AC);
      case 'fall': return !!(c.fallDetection || c.accelerometer);
      default: return true;
    }
  }
  window.EATools = { screens: screens, available: available, geoText: geoText, watchPosition: watchPosition, sosTimeline: sosTimeline };
})();
