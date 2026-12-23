/* Phase 1 tools: Morse reader (tap / microphone / camera) and trainer, GPS readout, compass and level, whistle.
   All offline. Camera and microphone frames are analysed on the device and never stored or sent. */
(function () {
  "use strict";
  var T = window.EA_TOOLS; if (!T) return;
  var $ = T.$, el = T.el, MORSE = T.MORSE;
  var REV = {}; Object.keys(MORSE).forEach(function (k) { REV[MORSE[k]] = k; });

  /* ---------- adaptive Morse decoder (input: on/off edges with timestamps) ---------- */
  // Keeps the recent on/off durations and re-decodes them all on every change, so early guesses
  // get corrected once the speed is clear. Works from about 5 to 40 words per minute.
  function Decoder(onUpdate) {
    this.onUpdate = onUpdate || function () {};
    this.ev = []; this.isOn = false; this.lastEdge = null; this.flushTimer = null;
    this.unit = 0; this.sym = ""; this.text = ""; this.base = "";
  }
  function median(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }
  function split2(vals) { // 2-means on log values, returns threshold or 0 if one cluster
    var l = vals.map(Math.log), mn = Math.min.apply(null, l), mx = Math.max.apply(null, l);
    if (mx - mn < Math.log(1.9)) return 0;
    var c1 = mn, c2 = mx;
    for (var k = 0; k < 10; k++) {
      var s1 = 0, n1 = 0, s2 = 0, n2 = 0, t = (c1 + c2) / 2;
      l.forEach(function (x) { if (x < t) { s1 += x; n1++; } else { s2 += x; n2++; } });
      if (n1) c1 = s1 / n1; if (n2) c2 = s2 / n2;
    }
    return Math.exp((c1 + c2) / 2);
  }
  Decoder.prototype.edge = function (on, t) {
    if (on === this.isOn) return;
    var d = this.lastEdge == null ? 0 : t - this.lastEdge;
    this.isOn = on; this.lastEdge = t; clearTimeout(this.flushTimer);
    if (!on) {
      if (d < 15) { // glitch: drop it and merge with the gap before
        var prev = this.ev.pop(); this.pendGap = prev && !prev.on ? prev.d + d : 0; this.decode(); return;
      }
      this.ev.push({ on: true, d: d });
      var self = this;
      this.flushTimer = setTimeout(function () { self.decode(true); }, Math.max(350, (this.unit || 150) * 4));
    } else if (d > 0 && this.ev.length) {
      this.ev.push({ on: false, d: d + (this.pendGap || 0) }); this.pendGap = 0;
    }
    if (this.ev.length > 600) { this.decode(true); this.base = this.text; this.ev = []; }
    this.decode();
  };
  Decoder.prototype.decode = function (flush) {
    var marks = [], gaps = [];
    this.ev.forEach(function (e) { (e.on ? marks : gaps).push(e.d); });
    if (!marks.length) { this.sym = ""; this.text = this.base; this.onUpdate(this); return; }
    var thr = split2(marks), unit;
    if (thr) unit = median(marks.filter(function (m) { return m < thr; }));
    else {
      var g = gaps.length ? Math.min.apply(null, gaps) : 0, m = median(marks);
      if (g && m > g * 2) { unit = m / 3; thr = m * 0.66; } // all dashes
      else { unit = g ? Math.min(m, g * 1.5) || m : m; if (!g && this.prior) { unit = this.prior; thr = unit * 2; if (m > thr) unit = Math.max(unit, m / 3); } else if (!g && m > 300) { unit = m / 3; thr = m * 0.66; } else thr = unit * 2; }
    }
    this.unit = unit;
    var out = "", sym = "", lastSpace = false;
    for (var i = 0; i < this.ev.length; i++) {
      var e = this.ev[i];
      if (e.on) sym += e.d > thr ? "-" : ".";
      else {
        if (e.d >= unit * 2 && sym) { out += REV[sym] || "\ufffd"; sym = ""; }
        if (e.d >= unit * 5 && out && out.slice(-1) !== " ") out += " ";
      }
    }
    if (flush && sym) { out += REV[sym] || "\ufffd"; sym = ""; }
    this.sym = sym; this.text = (this.base + out).slice(-300); this.onUpdate(this);
  };
  Decoder.prototype.clear = function () { if (this.unit) this.prior = this.unit; clearTimeout(this.flushTimer); this.ev = []; this.base = ""; this.unit = 0; this.decode(); };
  window.EA_MorseDecoder = Decoder; // for tests

  /* ---------- reader UI ---------- */
  if (!$("#tab-reader")) return;
  var dec = new Decoder(function (d) {
    $("#rd-sym").textContent = d.sym.replace(/\./g, "·").replace(/-/g, "–");
    $("#rd-out").textContent = d.text;
    $("#rd-unit").textContent = d.unit ? Math.round(d.unit) : "–";
    trainerCheck(d);
  });
  var src = "tap", stream = null, raf = null, audioCtx = null;
  var hints = {
    tap: "Press and hold the pad for each dot or dash. Short press = dot, long press = dash.",
    mic: "Hold the phone near the sound. Works best with a steady beep and little background noise.",
    cam: "Point the back camera at the flashing light and keep it steady. Works best in the dark."
  };
  function setState(on) {
    $("#rd-state").textContent = on ? "ON" : "off";
    $("#rd-pad").classList.toggle("on", on);
    dec.edge(on, performance.now());
  }
  function meter(level, thr) {
    $("#rd-level").style.width = Math.max(0, Math.min(100, level * 100)) + "%";
    $("#rd-thr").style.left = Math.max(0, Math.min(100, thr * 100)) + "%";
  }
  function stopSource() {
    if (raf) cancelAnimationFrame(raf); raf = null;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null;
    if (audioCtx) { audioCtx.close(); audioCtx = null; }
    $("#rd-video").hidden = true; $("#rd-video").srcObject = null;
    if (dec.isOn) setState(false);
    T.keepAwake(false);
  }
  function err(m) { $("#rd-err").textContent = m; }
  function selectSrc(s) {
    stopSource(); err(""); src = s;
    Array.prototype.forEach.call($("#rd-src").children, function (b) { b.classList.toggle("t-primary", b.dataset.src === s); });
    $("#rd-hint").textContent = hints[s];
    $("#rd-pad").hidden = s !== "tap";
    if (s === "mic") startMic(); else if (s === "cam") startCam();
  }
  Array.prototype.forEach.call($("#rd-src").children, function (b) { b.addEventListener("click", function () { selectSrc(b.dataset.src); }); });
  $("#rd-stop").addEventListener("click", function () { selectSrc("tap"); });
  $("#rd-clear").addEventListener("click", function () { dec.clear(); });

  // tap key: also beeps so the user hears their keying
  var pad = $("#rd-pad");
  pad.addEventListener("pointerdown", function (e) { e.preventDefault(); if (pad.setPointerCapture) pad.setPointerCapture(e.pointerId); T.tone(true, 700); setState(true); });
  ["pointerup", "pointercancel"].forEach(function (ev) { pad.addEventListener(ev, function () { T.tone(false); if (dec.isOn) setState(false); }); });
  pad.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // Hysteresis detector over a 0..1 level with adaptive floor and peak
  function Detector() { this.floor = 1; this.peak = 0; this.on = false; this.since = 0; }
  Detector.prototype.feed = function (v, t) {
    this.floor = Math.min(v, this.floor + (v - this.floor) * 0.01 + 0.0005);
    this.peak = Math.max(v, this.peak - 0.002);
    var span = this.peak - this.floor;
    var hi = this.floor + span * 0.6, lo = this.floor + span * 0.4;
    var ok = span > this.minSpan;
    var want = ok && (this.on ? v > lo : v > hi);
    if (want !== this.on) {
      if (!this.pending || this.pending.want !== want) this.pending = { want: want, t: t };
      if (t - this.pending.t >= 12) { this.on = want; this.pending = null; setState(want); }
    } else this.pending = null;
    meter(v, ok ? hi : 1);
  };

  function getMedia(c) { return window.EANative ? window.EANative.media(c) : navigator.mediaDevices.getUserMedia(c); }
  function permMsg(e) { return e && (e.name === "NotAllowedError" || /denied/.test(e.message || "")) ? tt("permission was refused.") : (e && e.message) || "unknown error"; }
  function startMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err("This device or browser doesn't allow microphone access here."); return; }
    getMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
      stream = s; T.keepAwake(true);
      var AC = window.AudioContext || window.webkitAudioContext; audioCtx = new AC();
      var an = audioCtx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0;
      audioCtx.createMediaStreamSource(s).connect(an);
      var buf = new Float32Array(an.frequencyBinCount), hzPerBin = audioCtx.sampleRate / an.fftSize;
      var lo = Math.floor(300 / hzPerBin), hi = Math.ceil(2000 / hzPerBin);
      var det = new Detector(); det.minSpan = 0.15;
      (function loop() {
        an.getFloatFrequencyData(buf);
        var mx = -200; for (var i = lo; i <= hi; i++) if (buf[i] > mx) mx = buf[i];
        det.feed(Math.max(0, Math.min(1, (mx + 100) / 80)), performance.now()); // map -100..-20 dB to 0..1
        raf = requestAnimationFrame(loop);
      })();
    }).catch(function (e) { err(tt("Microphone not available: {e}", { e: permMsg(e) })); });
  }

  function startCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err("This device or browser doesn't allow camera access here."); return; }
    getMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } } }).then(function (s) {
      stream = s; T.keepAwake(true);
      var v = $("#rd-video"); v.srcObject = s; v.hidden = false; v.play();
      var c = document.createElement("canvas"); c.width = 24; c.height = 24;
      var ctx = c.getContext("2d", { willReadFrequently: true });
      var det = new Detector(); det.minSpan = 0.08;
      (function loop() {
        if (v.readyState >= 2 && v.videoWidth) {
          var w = v.videoWidth, h = v.videoHeight, side = Math.min(w, h) / 3;
          ctx.drawImage(v, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 24, 24);
          var d = ctx.getImageData(0, 0, 24, 24).data, sum = 0, maxL = 0;
          for (var i = 0; i < d.length; i += 4) { var L = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; sum += L; if (L > maxL) maxL = L; }
          var mean = sum / (d.length / 4);
          det.feed((mean * 0.5 + maxL * 0.5) / 255, performance.now());
        }
        raf = requestAnimationFrame(loop);
      })();
    }).catch(function (e) { err(tt("Camera not available: {e}", { e: permMsg(e) })); });
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden && src !== "tap") selectSrc("tap"); });

  /* ---------- trainer ---------- */
  var tr = { letter: null, right: 0, total: 0, start: 0 };
  var letters = Object.keys(MORSE).filter(function (k) { return /[A-Z0-9]/.test(k); });
  function fancy(c) { return c.replace(/\./g, "·").replace(/-/g, "–"); }
  function nextLetter() {
    if (src !== "tap") selectSrc("tap");
    tr.letter = letters[Math.floor(Math.random() * letters.length)];
    dec.clear(); tr.start = 0;
    $("#tr-letter").textContent = tr.letter;
    $("#tr-code").textContent = $("#tr-show").checked ? fancy(MORSE[tr.letter]) : "";
    $("#tr-result").textContent = "";
  }
  function trainerCheck(d) {
    if (!tr.letter || d.text.length <= tr.start) return;
    var got = d.text.slice(tr.start).trim(); if (!got) return;
    tr.total++;
    var ok = got[0] === tr.letter; if (ok) tr.right++;
    var r = $("#tr-result"); r.className = ok ? "t-ok" : "t-bad";
    r.textContent = ok ? "Correct!" : tt("You keyed {g}. {l} is {c}", { g: got[0], l: tr.letter, c: fancy(MORSE[tr.letter]) });
    $("#tr-score").textContent = tr.right + " / " + tr.total;
    tr.letter = null;
  }
  $("#tr-next").addEventListener("click", nextLetter);
  $("#tr-show").addEventListener("change", function () { if (tr.letter) $("#tr-code").textContent = this.checked ? fancy(MORSE[tr.letter]) : ""; });
  $("#tr-play").addEventListener("click", function () {
    if (!tr.letter) nextLetter();
    var u = 120, t = 0;
    MORSE[tr.letter].split("").forEach(function (s) {
      var len = s === "." ? u : 3 * u;
      setTimeout(function () { T.tone(true, 700); }, t); setTimeout(function () { T.tone(false); }, t + len); t += len + u;
    });
  });

  /* ---------- GPS ---------- */
  var watch = null;
  function dms(v, pos, neg) {
    var a = Math.abs(v), d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf), s = ((mf - m) * 60).toFixed(1);
    return d + "° " + m + "′ " + s + "″ " + (v >= 0 ? pos : neg);
  }
  function showFix(c) {
    var o = $("#g-out"); o.innerHTML = "";
    o.appendChild(el("div", null, c.lat.toFixed(5) + ", " + c.lon.toFixed(5)));
    o.appendChild(el("small", null, "Decimal degrees (latitude, longitude)"));
    o.appendChild(el("div", null, dms(c.lat, "N", "S")));
    o.appendChild(el("div", null, dms(c.lon, "E", "W")));
    o.appendChild(el("small", null, "Degrees, minutes, seconds"));
    var extra = tt("Accuracy about {m} m", { m: Math.round(c.accuracy) });
    if (c.altitude != null) extra += " · " + tt("height {h} m", { h: Math.round(c.altitude) });
    extra += " · " + new Date(c.time || Date.now()).toLocaleTimeString();
    o.appendChild(el("small", null, extra));
    $("#g-status").textContent = c.accuracy > 100 ? "Still rough. Stay still with a clear view of the sky to improve it." : "Good fix.";
  }
  var gpsOn = false, N = window.EANative;
  if (N) N.on("location", showFix);
  $("#g-start").addEventListener("click", function () {
    var st = $("#g-status"), b = this;
    if (gpsOn) {
      if (N) N.stopGps(); else if (watch != null) navigator.geolocation.clearWatch(watch);
      watch = null; gpsOn = false; b.textContent = "Find my location"; st.textContent = "Stopped."; T.keepAwake(false); return;
    }
    st.textContent = "Searching for satellites… this can take a minute or more outdoors.";
    function started(ok) {
      if (!ok) { st.textContent = "Location isn't available, or permission was refused. Allow it in the phone's settings."; return; }
      gpsOn = true; b.textContent = "Stop"; T.keepAwake(true);
    }
    if (N) { N.startGps().then(started); return; }
    if (!("geolocation" in navigator)) { started(false); return; }
    watch = navigator.geolocation.watchPosition(function (p) {
      showFix({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, altitude: p.coords.altitude, time: p.timestamp });
    }, function (e) { st.textContent = e.code === 1 ? "Location permission was refused. Allow it in the phone's settings." : tt("No fix yet: {e}", { e: e.message }); },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 120000 });
    started(true);
  });

  /* ---------- compass and level ---------- */
  var compassOn = false;
  function onOrient(e) {
    var heading = null;
    if (typeof e.webkitCompassHeading === "number") heading = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === "number") heading = (360 - e.alpha) % 360;
    if (heading != null) {
      $("#c-rose").style.transform = "rotate(" + (-heading) + "deg)";
      var dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
      $("#c-deg").textContent = Math.round(heading) + "° " + tt(dirs[Math.round(heading / 45) % 8]);
    }
    if (typeof e.beta === "number" && typeof e.gamma === "number") {
      var bx = Math.max(-1, Math.min(1, e.gamma / 45)), by = Math.max(-1, Math.min(1, e.beta / 45));
      $("#c-bubble").style.transform = "translate(" + (-bx * 85) + "px," + (-by * 85) + "px)";
      $("#c-tilt").textContent = tt("Tilt: front–back {a}°, left–right {b}°", { a: Math.round(e.beta), b: Math.round(e.gamma) });
    }
  }
  $("#c-start").addEventListener("click", function () {
    if (compassOn) return;
    function go() {
      compassOn = true;
      if (window.EANative) {
        window.EANative.on("compass", function (c) { onOrient({ webkitCompassHeading: c.heading, beta: c.pitch, gamma: c.roll }); });
        window.EANative.startCompass();
      } else window.addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", onOrient);
      $("#c-err").textContent = "If nothing moves, this device has no compass sensor.";
    }
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === "granted") go(); else $("#c-err").textContent = "Motion sensor permission was refused."; }).catch(function () { $("#c-err").textContent = "Motion sensors aren't available."; });
    } else go();
  });

  /* ---------- whistle ---------- */
  var wTimers = [];
  function wStop() { wTimers.forEach(clearTimeout); wTimers = []; T.tone(false); }
  $("#w-sos").addEventListener("click", function () {
    wStop();
    (function cycle() {
      [0, 1, 2].forEach(function (i) {
        wTimers.push(setTimeout(function () { T.tone(true, 3150); T.vib(700); }, i * 1200));
        wTimers.push(setTimeout(function () { T.tone(false); }, i * 1200 + 700));
      });
      wTimers.push(setTimeout(cycle, 6000));
    })();
  });
  var wh = $("#w-hold");
  wh.addEventListener("pointerdown", function (e) { e.preventDefault(); wStop(); T.tone(true, 3150); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { wh.addEventListener(ev, function () { T.tone(false); }); });
  $("#w-stop").addEventListener("click", wStop);
})();
