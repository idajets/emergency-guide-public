/* Offline tools. No network, no tracking. Everything is saved in localStorage on this device only. */
(function () {
  "use strict";
  var D = window.TOOLS_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("ea." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("ea." + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem("ea." + k); } catch (e) {} }
  };
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (a) { n.setAttribute(a, attrs[a]); });
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- low power (shared key with app shell: ea.lowPower) ---------- */
  function applyLow(on) {
    document.documentElement.classList.toggle("low-power", on);
    $("#t-lowpower").setAttribute("aria-pressed", String(on));
  }
  applyLow(store.get("lowPower", false));
  $("#t-lowpower").addEventListener("click", function () {
    var on = !store.get("lowPower", false); store.set("lowPower", on); applyLow(on);
  });

  /* ---------- tabs ---------- */
  function showTab(name) {
    $$(".t-tabs button").forEach(function (b) { var on = b.dataset.tab === name; b.setAttribute("aria-selected", String(on)); if (on && b.scrollIntoView) b.scrollIntoView({ inline: "center", block: "nearest" }); });
    $$(".t-panel").forEach(function (p) { p.hidden = p.id !== "tab-" + name; });
    store.set("tab", name);
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  }
  $$(".t-tabs button").forEach(function (b) { b.addEventListener("click", function () { showTab(b.dataset.tab); }); });
  var startTab = (location.hash || "").slice(1) || store.get("tab", "checklists");
  if (!$("#tab-" + startTab)) startTab = "checklists";
  showTab(startTab);

  /* ---------- wake lock ---------- */
  var wake = null;
  function keepAwake(on) {
    if (window.EANative) { window.EANative.keepScreenOn(!!on); return; }
    if (!("wakeLock" in navigator)) return;
    if (on && !wake) navigator.wakeLock.request("screen").then(function (w) { wake = w; w.addEventListener("release", function () { wake = null; }); }).catch(function () {});
    if (!on && wake) { wake.release(); wake = null; }
  }

  function vib(p) { if (window.EANative) return window.EANative.vibrate(p); if (navigator.vibrate) navigator.vibrate(p || 0); }
  function torch(on) { return window.EANative ? window.EANative.torch(on) : Promise.resolve(false); }

  /* ---------- sound ---------- */
  var actx = null;
  function tone(on, hz) {
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        actx = new AC(); actx.osc = actx.createOscillator(); actx.g = actx.createGain();
        actx.osc.frequency.value = 700; actx.g.gain.value = 0;
        actx.osc.connect(actx.g); actx.g.connect(actx.destination); actx.osc.start();
      }
      if (actx.state === "suspended") actx.resume();
      actx.osc.frequency.setValueAtTime(hz || 700, actx.currentTime);
      actx.g.gain.setTargetAtTime(on ? ((hz || 700) > 1500 ? 1 : 0.4) : 0, actx.currentTime, 0.005);
    } catch (e) {}
  }
  function beep(ms) { tone(true); setTimeout(function () { tone(false); }, ms); }

  /* ---------- checklists ---------- */
  var cur = store.get("clCurrent", D.checklists[0].id);
  function renderChecklist() {
    var list = D.checklists.filter(function (c) { return c.id === cur; })[0] || D.checklists[0];
    var picker = $("#cl-picker"); picker.innerHTML = "";
    D.checklists.forEach(function (c) {
      var b = el("button", { "class": "t-btn" + (c.id === list.id ? " t-primary" : "") }, c.title);
      b.addEventListener("click", function () { cur = c.id; store.set("clCurrent", cur); renderChecklist(); });
      picker.appendChild(b);
    });
    var ticks = store.get("cl." + list.id, {});
    var box = $("#cl-list"); box.innerHTML = "";
    var total = 0, done = 0;
    list.groups.forEach(function (g, gi) {
      box.appendChild(el("div", { "class": "t-group" }, g.name));
      g.items.forEach(function (it, ii) {
        var key = gi + "." + ii; total++; if (ticks[key]) done++;
        var lab = el("label", { "class": "t-item" + (ticks[key] ? " done" : "") });
        var cb = el("input", { type: "checkbox" }); cb.checked = !!ticks[key];
        cb.addEventListener("change", function () {
          ticks[key] = cb.checked; if (!cb.checked) delete ticks[key];
          store.set("cl." + list.id, ticks); renderChecklist();
        });
        lab.appendChild(cb); lab.appendChild(el("span", null, it)); box.appendChild(lab);
      });
    });
    $("#cl-progress").textContent = tt("{a} of {b} done", { a: done, b: total });
    $("#cl-source").textContent = tt("Source:") + " " + tt(list.source);
    $("#cl-reset").onclick = function () {
      if (confirm(tt("Clear all ticks on \"{t}\"?", { t: tt(list.title) }))) { store.del("cl." + list.id); renderChecklist(); }
    };
  }
  renderChecklist();

  /* ---------- emergency card ---------- */
  var form = $("#card-form");
  D.card.forEach(function (f) {
    var id = "card-" + f.k;
    form.appendChild(el("label", { "class": "t-label", "for": id }, f.label));
    var inp;
    if (f.type === "textarea") inp = el("textarea", { id: id, "class": "t-input", rows: "2" });
    else if (f.type === "select") { inp = el("select", { id: id, "class": "t-input" }); f.options.forEach(function (o) { inp.appendChild(el("option", { value: o }, o || "Choose")); }); }
    else inp = el("input", { id: id, "class": "t-input", type: "text" });
    inp.name = f.k; form.appendChild(inp);
  });
  function loadCard() { var c = store.get("card", {}); D.card.forEach(function (f) { form.elements[f.k].value = c[f.k] || ""; }); }
  function readCard() { var c = {}; D.card.forEach(function (f) { var v = form.elements[f.k].value.trim(); if (v) c[f.k] = v; }); return c; }
  loadCard();
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  $("#card-save").addEventListener("click", function () {
    var ok = store.set("card", readCard());
    $("#card-status").textContent = ok ? "Saved on this device." : "Could not save. Storage may be full or blocked (private browsing).";
  });
  $("#card-show").addEventListener("click", function () {
    var v = $("#card-view");
    if (!v.hidden) { v.hidden = true; form.hidden = false; this.textContent = "Show card (for helpers)"; return; }
    var c = readCard(); v.innerHTML = "";
    v.appendChild(el("h2", null, "EMERGENCY INFORMATION / NOTFALLINFORMATION"));
    var dl = el("dl");
    D.card.forEach(function (f) { if (c[f.k]) { dl.appendChild(el("dt", null, tt(f.label))); dl.appendChild(el("dd", null, c[f.k])); } });
    if (!dl.children.length) dl.appendChild(el("dd", null, tt("No details saved yet.")));
    v.appendChild(dl); v.appendChild(el("p", null, "Notruf / Emergency: 112"));
    v.hidden = false; form.hidden = true; this.textContent = "Back to editing";
  });
  $("#card-delete").addEventListener("click", function () {
    if (confirm("Delete your emergency card from this device?")) { store.del("card"); loadCard(); $("#card-status").textContent = "Deleted."; }
  });

  /* ---------- morse ---------- */
  var MORSE = { A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..",
    "0":"-----","1":".----","2":"..---","3":"...--","4":"....-","5":".....","6":"-....","7":"--...","8":"---..","9":"----.",".":".-.-.-",",":"--..--","?":"..--..","/":"-..-.","-":"-....-" };
  var tbl = $("#m-table");
  Object.keys(MORSE).forEach(function (k) { tbl.appendChild(el("div", null, k + "  " + MORSE[k].replace(/\./g, "·").replace(/-/g, "–"))); });
  function encode(text) {
    return text.toUpperCase().trim().split(/\s+/).map(function (w) {
      return w.split("").map(function (ch) { return MORSE[ch] || ""; }).filter(Boolean).join(" ");
    }).filter(Boolean).join(" / ");
  }
  // Build on/off timeline in units: dot=1, dash=3, intra-char gap=1, char gap=3, word gap=7.
  function timeline(text, sos) {
    var seq = [];
    if (sos) { "...---...".split("").forEach(function (s, i, a) { seq.push([true, s === "." ? 1 : 3]); if (i < a.length - 1) seq.push([false, 1]); }); seq.push([false, 7]); return seq; }
    var words = text.toUpperCase().trim().split(/\s+/);
    words.forEach(function (w, wi) {
      var chars = w.split("").filter(function (c) { return MORSE[c]; });
      chars.forEach(function (c, ci) {
        MORSE[c].split("").forEach(function (s, si, a) { seq.push([true, s === "." ? 1 : 3]); if (si < a.length - 1) seq.push([false, 1]); });
        if (ci < chars.length - 1) seq.push([false, 3]);
      });
      seq.push([false, 7]);
    });
    return seq;
  }
  var mTimer = null, mScreen = $("#m-screen");
  var torchBlink = false;
  function setSignal(on) {
    if ($("#m-flash").checked) mScreen.classList.toggle("on", on);
    if ($("#m-torch").checked) { torchBlink = true; torch(on); }
    if ($("#m-sound").checked) tone(on);
  }
  function stopMorse() {
    clearTimeout(mTimer); mTimer = null; tone(false);
    mScreen.classList.remove("on"); mScreen.hidden = true; keepAwake(false);
    vib(0); if (torchBlink) { torchBlink = false; torch(false); }
  }
  function runMorse(sos) {
    stopMorse();
    var seq = timeline($("#m-text").value, sos);
    if (!seq.some(function (s) { return s[0]; })) return;
    var unit = +$("#m-speed").value, i = 0;
    if ($("#m-flash").checked) mScreen.hidden = false;
    keepAwake(true);
    (function step() {
      if (i >= seq.length) { if ($("#m-repeat").checked) i = 0; else { stopMorse(); return; } }
      var s = seq[i++], ms = s[1] * unit;
      setSignal(s[0]);
      if (s[0] && $("#m-vibrate").checked) vib(ms);
      mTimer = setTimeout(step, ms);
    })();
  }
  $("#m-text").addEventListener("input", function () { $("#m-code").textContent = encode(this.value).replace(/\./g, "·").replace(/-/g, "–"); });
  $("#m-speed").addEventListener("input", function () { $("#m-speed-val").textContent = this.value; });
  $("#m-sos").addEventListener("click", function () { runMorse(true); });
  $("#m-send").addEventListener("click", function () { runMorse(false); });
  $("#m-stop").addEventListener("click", stopMorse);
  mScreen.addEventListener("click", stopMorse);

  /* ---------- flashlight ---------- */
  var lScreen = $("#l-screen"), lColor = "white";
  function paintLight() {
    var p = +$("#l-level").value / 100, v = Math.round(255 * p);
    lScreen.style.background = lColor === "red" ? "rgb(" + v + ",0,0)" : "rgb(" + v + "," + v + "," + v + ")";
  }
  function lightOn(color) { lColor = color; paintLight(); lScreen.hidden = false; keepAwake(true); }
  $("#l-white").addEventListener("click", function () { lightOn("white"); });
  $("#l-red").addEventListener("click", function () { lightOn("red"); });
  $("#l-level").addEventListener("input", function () { $("#l-level-val").textContent = this.value; paintLight(); });
  lScreen.addEventListener("click", function () { lScreen.hidden = true; keepAwake(false); });
  var torchOn = false;
  $("#l-torch").addEventListener("click", function () {
    var b = this, want = !torchOn;
    torch(want).then(function (ok) {
      if (!ok && want) { $("#l-torch-msg").textContent = "This device doesn't let the app use its torch here. Use the screen light below."; return; }
      torchOn = want; b.setAttribute("aria-pressed", String(want)); b.textContent = want ? "Turn torch off" : "Phone torch (LED)"; $("#l-torch-msg").textContent = "";
    });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && (!lScreen.hidden || !mScreen.hidden)) keepAwake(true); });

  /* ---------- timer ---------- */
  var tm = { mode: null, end: 0, start: 0, left: 0, elapsed: 0, running: false, iv: null };
  var disp = $("#tm-display");
  function fmt(ms) {
    var s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return (h ? h + ":" + p(m) : p(m)) + ":" + p(x);
  }
  function tick() {
    if (tm.mode === "down") {
      var left = tm.end - Date.now(); disp.textContent = fmt(left);
      if (left <= 0) { clearInterval(tm.iv); tm.running = false; alarm(); }
    } else if (tm.mode === "up") disp.textContent = fmt(tm.elapsed + Date.now() - tm.start);
  }
  function alarm() {
    disp.classList.add("alarm"); disp.textContent = "00:00";
    var n = 0; (function r() { if (n++ < 10 && disp.classList.contains("alarm")) { beep(300); vib(300); setTimeout(r, 700); } })();
    keepAwake(false);
  }
  function startDown(sec) {
    clearInterval(tm.iv); disp.classList.remove("alarm");
    if (sec <= 0) return;
    tone(false); // unlock audio on user gesture
    tm.mode = "down"; tm.end = Date.now() + sec * 1000; tm.running = true; keepAwake(true);
    tm.iv = setInterval(tick, 250); tick();
  }
  [1, 3, 5, 10, 15, 30].forEach(function (m) {
    var b = el("button", { "class": "t-btn" }, m + " min");
    b.addEventListener("click", function () { startDown(m * 60); }); $("#tm-presets").appendChild(b);
  });
  $("#tm-start").addEventListener("click", function () { startDown((+$("#tm-min").value || 0) * 60 + (+$("#tm-sec").value || 0)); });
  $("#tm-stopwatch").addEventListener("click", function () {
    clearInterval(tm.iv); disp.classList.remove("alarm");
    tm.mode = "up"; tm.elapsed = 0; tm.start = Date.now(); tm.running = true; keepAwake(true); tm.iv = setInterval(tick, 250); tick();
  });
  $("#tm-pause").addEventListener("click", function () {
    if (!tm.mode) return;
    if (tm.running) {
      clearInterval(tm.iv); tm.running = false; this.textContent = "Resume";
      if (tm.mode === "down") tm.left = tm.end - Date.now(); else tm.elapsed += Date.now() - tm.start;
    } else {
      if (tm.mode === "down") tm.end = Date.now() + tm.left; else tm.start = Date.now();
      tm.running = true; this.textContent = "Pause"; tm.iv = setInterval(tick, 250);
    }
  });
  $("#tm-reset").addEventListener("click", function () {
    clearInterval(tm.iv); tm.mode = null; tm.running = false; disp.classList.remove("alarm"); disp.textContent = "00:00";
    $("#tm-pause").textContent = "Pause"; keepAwake(false);
  });

  /* ---------- converters ---------- */
  var CONV = [
    { name: "Temperature", units: { "°C": 1, "°F": 1, "K": 1 }, temp: true },
    { name: "Length", units: { "mm": 0.001, "cm": 0.01, "m": 1, "km": 1000, "in": 0.0254, "ft": 0.3048, "yd": 0.9144, "mile": 1609.344 } },
    { name: "Weight", units: { "g": 0.001, "kg": 1, "oz": 0.028349523125, "lb": 0.45359237 } },
    { name: "Volume", units: { "ml": 0.001, "l": 1, "US cup": 0.2365882365, "US fl oz": 0.0295735295625, "US gallon": 3.785411784, "UK gallon": 4.54609 } },
    { name: "Radiation dose (Sv / rem)", units: { "µSv": 1e-6, "mSv": 1e-3, "Sv": 1, "mrem": 1e-5, "rem": 0.01 } },
    { name: "Dose rate", units: { "µSv/h": 1e-6, "mSv/h": 1e-3, "mrem/h": 1e-5, "rem/h": 0.01 } },
    { name: "Absorbed dose (Gy / rad)", units: { "mGy": 1e-3, "Gy": 1, "rad": 0.01 } }
  ];
  function toK(v, u) { return u === "°C" ? v + 273.15 : u === "°F" ? (v - 32) * 5 / 9 + 273.15 : v; }
  function fromK(k, u) { return u === "°C" ? k - 273.15 : u === "°F" ? (k - 273.15) * 9 / 5 + 32 : k; }
  function nice(x) { if (!isFinite(x)) return ""; var a = Math.abs(x); return (a !== 0 && (a < 1e-4 || a >= 1e9)) ? x.toExponential(4) : String(+x.toPrecision(6)); }
  CONV.forEach(function (c, ci) {
    var box = el("div", { "class": "t-conv" });
    box.appendChild(el("div", { "class": "t-group" }, c.name));
    var row = el("div", { "class": "t-row" });
    var a = el("input", { "class": "t-input", type: "number", inputmode: "decimal", "aria-label": c.name + " value" });
    var ua = el("select", { "class": "t-input", "aria-label": "from unit" }), ub = el("select", { "class": "t-input", "aria-label": "to unit" });
    var b = el("input", { "class": "t-input", type: "text", readonly: "readonly", "aria-label": "result" });
    var keys = Object.keys(c.units);
    keys.forEach(function (k) { ua.appendChild(el("option", null, k)); ub.appendChild(el("option", null, k)); });
    ub.selectedIndex = Math.min(1, keys.length - 1);
    function calc() {
      var v = parseFloat(a.value); if (isNaN(v)) { b.value = ""; return; }
      var r = c.temp ? fromK(toK(v, ua.value), ub.value) : v * c.units[ua.value] / c.units[ub.value];
      b.value = nice(r) + " " + ub.value;
    }
    [a, ua, ub].forEach(function (n) { n.addEventListener("input", calc); n.addEventListener("change", calc); });
    row.appendChild(a); row.appendChild(ua); row.appendChild(el("span", null, "→")); row.appendChild(ub);
    box.appendChild(row); box.appendChild(b); $("#cv-list").appendChild(box);
  });

  /* ---------- radio ---------- */
  var t = el("table", { "class": "t-table" });
  t.innerHTML = "<thead><tr><th>What</th><th>Frequency</th><th>Notes</th></tr></thead>";
  var tb = el("tbody");
  D.radio.rows.forEach(function (r) { var tr = el("tr"); tr.appendChild(el("td", null, r.what)); tr.appendChild(el("td", null, r.freq)); tr.appendChild(el("td", null, r.note)); tb.appendChild(tr); });
  t.appendChild(tb); $("#r-ref").appendChild(t);
  $("#r-source").textContent = tt("Source:") + " " + tt(D.radio.source);
  function renderStations() {
    var list = store.get("stations", []), box = $("#r-mine"); box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", { "class": "t-muted" }, "No stations saved yet."));
    list.forEach(function (s, i) {
      var row = el("div", { "class": "t-station" });
      var n = el("input", { "class": "t-input", placeholder: "Station name", "aria-label": "Station name" }); n.value = s.name || "";
      var f = el("input", { "class": "t-input", placeholder: "Frequency, e.g. 94.8 MHz", "aria-label": "Frequency" }); f.value = s.freq || "";
      var d = el("button", { "class": "t-btn t-danger", "aria-label": "Remove station" }, "✕");
      function save() { list[i] = { name: n.value, freq: f.value }; store.set("stations", list); }
      n.addEventListener("change", save); f.addEventListener("change", save);
      d.addEventListener("click", function () { list.splice(i, 1); store.set("stations", list); renderStations(); });
      row.appendChild(n); row.appendChild(f); row.appendChild(d); box.appendChild(row);
    });
  }
  $("#r-add").addEventListener("click", function () { var l = store.get("stations", []); l.push({ name: "", freq: "" }); store.set("stations", l); renderStations(); });
  renderStations();

  /* shared helpers for tools-v2.js */
  window.EA_TOOLS = { MORSE: MORSE, tone: tone, keepAwake: keepAwake, vib: vib, store: store, el: el, $: $, $$: $$, showTab: showTab };
})();
