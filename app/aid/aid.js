/* First aid flows engine + hands-free CPR mode (owner: 1; v0.5 design system + beat on the audio clock: 3).
   Offline, no network calls. Routes: #/  ·  #/flow/<flowId>/<nodeId>  ·  #/cpr/<adult|child|baby>
   CPR mode: rhythm only (110/min), no depth feedback (5's ruling); opens with "put your phone on speaker and call 112". */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var U = window.EAUI, settings = U.settings, ic = U.ic;
  var lang = settings.lang === 'de' ? 'de' : 'en';
  var UI = {
    en: { title: 'First aid now', guide: 'Guide', footer: 'In an emergency call 112.', medical: 'First aid', survival: 'What do I do now?',
      startCpr: 'Start CPR mode', fullGuide: 'Read the full guide', restart: 'Start over', readAloud: 'Read aloud', readOn: 'Reading aloud: on', back: 'Back', cprTile: 'CPR mode',
      cprSub: 'Beat, counter and reminders, hands-free', adult: 'Adult', child: 'Child', baby: 'Baby', withBreaths: 'With breaths (trained)',
      compOnly: 'Compressions only', start: 'Start', stop: 'Stop', push: 'Push', breathsNow: 'Give 2 breaths', breathsDone: 'Breaths done, continue',
      initial: 'Give 5 rescue breaths first', initialDone: 'Done, start compressions', swap: 'Swap rescuers now if you can (2 minutes)',
      sound: 'Beep', vibrate: 'Vibrate', voice: 'Voice prompts', elapsed: 'Time', cycles: 'Cycles',
      hintAdult: 'Centre of the chest, arms straight, 5–6 cm deep. Push on every beep and let the chest come back up fully.',
      hintChild: 'One or two hands on the lower half of the breastbone. Compress at least one third of chest depth. Follow the dispatcher.',
      hintBaby: 'Both thumbs on the lower half of the breastbone, hands encircling the chest. At least one third of chest depth. Follow the dispatcher.',
      untrained: 'Not trained in rescue breaths? Use compressions only. It still saves lives.',
      aed: 'When an AED arrives: switch it on and follow its voice. Keep pushing until it tells you to stop.',
      keepGoing: 'Keep going until help takes over, an AED tells you to stop, or they start breathing normally.',
      source: 'Source', speakerFirst: 'Put your phone on speaker and call 112', call112: 'Call 112', tapBeat: 'Tap to start the beat' },
    de: { title: 'Erste Hilfe jetzt', guide: 'Ratgeber', footer: 'Im Notfall 112 anrufen.', medical: 'Erste Hilfe', survival: 'Was tue ich jetzt?',
      startCpr: 'Wiederbelebungs-Modus starten', fullGuide: 'Ausführliche Anleitung', restart: 'Von vorn', readAloud: 'Vorlesen', readOn: 'Vorlesen: an', back: 'Zurück', cprTile: 'Wiederbelebungs-Modus',
      cprSub: 'Takt, Zähler und Hinweise, freihändig', adult: 'Erwachsen', child: 'Kind', baby: 'Baby', withBreaths: 'Mit Beatmung (geübt)',
      compOnly: 'Nur drücken', start: 'Start', stop: 'Stopp', push: 'Drücken', breathsNow: '2 Mal beatmen', breathsDone: 'Beatmet, weiter',
      initial: 'Zuerst 5 Mal beatmen', initialDone: 'Erledigt, mit Drücken beginnen', swap: 'Wenn möglich jetzt Helfer wechseln (2 Minuten)',
      sound: 'Ton', vibrate: 'Vibration', voice: 'Sprachansagen', elapsed: 'Zeit', cycles: 'Zyklen',
      hintAdult: 'Mitte des Brustkorbs, Arme gestreckt, 5–6 cm tief. Bei jedem Ton drücken und den Brustkorb ganz entlasten.',
      hintChild: 'Eine oder zwei Hände auf die untere Brustbeinhälfte. Mindestens ein Drittel der Brustkorbtiefe drücken. Der Leitstelle folgen.',
      hintBaby: 'Beide Daumen auf die untere Brustbeinhälfte, Hände um den Brustkorb. Mindestens ein Drittel der Brustkorbtiefe drücken. Der Leitstelle folgen.',
      untrained: 'Beatmung nicht geübt? Nur drücken. Auch das rettet Leben.',
      aed: 'Wenn ein AED kommt: einschalten und den Ansagen folgen. Weiterdrücken, bis er sagt, dass du aufhören sollst.',
      keepGoing: 'Weitermachen, bis Hilfe übernimmt, ein AED dich stoppt oder die Person wieder normal atmet.',
      source: 'Quelle', speakerFirst: 'Handy auf Lautsprecher stellen und 112 anrufen', call112: '112 anrufen', tapBeat: 'Tippen, um den Takt zu starten' }
  };
  // Emergency number follows the phone's region (country packs in ../data/countries.js), default 112.
  var NUM = U.num();
  function n112(s) { return NUM === '112' || typeof s !== 'string' ? s : s.replace(/\b112\b/g, NUM); }
  function t(k) { return n112(UI[lang][k] || UI.en[k] || k); }
  function L(v) { return n112(v && typeof v === 'object' && !Array.isArray(v) ? (v[lang] || v.en) : v); }
  var esc = U.esc;
  var flows = (window.EA_FLOWS || []).slice().sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
  var byId = {}; flows.forEach(function (f) { byId[f.id] = f; });
  var main;

  function guideLink(page) { return '../index.html#/page/' + encodeURIComponent(page); }
  function row(href, icon, hue, title, sub) {
    return '<li><a href="' + esc(href) + '"><span class="ea-lchip hue-' + hue + '">' + ic(icon) + '</span><span class="grow"><span class="t">' + esc(title) + '</span>' + (sub ? '<span class="s">' + esc(sub) + '</span>' : '') + '</span>' + ic('next', 'sm ea-flip muted') + '</a></li>';
  }

  // ---------- views ----------
  function viewHome() {
    var groups = { medical: [], survival: [] };
    flows.forEach(function (f) { (groups[f.group] || (groups[f.group] = [])).push(f); });
    function rows(list, hue) { return list.map(function (f) { return row('#/flow/' + f.id + '/' + f.start, U.flowIcon(f.id), hue, L(f.title), L(f.sub) || ''); }).join(''); }
    return '<a class="ea-tile wide urgent hue-aid" href="#/cpr/adult"><span class="chip">' + ic('heart') + '</span><span class="grow"><span class="t">' + esc(t('cprTile')) + '</span><span class="s">' + esc(t('cprSub')) + '</span></span>' + ic('next', 'ea-flip') + '</a>' +
      '<h2 class="ea-h">' + esc(t('medical')) + '</h2><ul class="ea-list">' + rows(groups.medical, 'aid') + '</ul>' +
      (groups.survival.length ? '<h2 class="ea-h">' + esc(t('survival')) + '</h2><ul class="ea-list">' + rows(groups.survival, 'surv') + '</ul>' : '');
  }

  function figs(img) {
    if (!img) return '';
    img=[].concat(img).filter(function(k){return k!=='cpr-baby' && k!=='baby-chest-thrusts';});
    if(!img.length)return ''; // Obsolete two-finger drawings are not shown with the 2025 technique.
    var alts = window.EA_AID_IMG || {};
    return '<div class="a-figs">' + [].concat(img).map(function (k) {
      return '<figure class="a-fig"><img src="img/' + esc(k) + '.svg" alt="' + esc(L(alts[k]) || '') + '"><figcaption>' + esc(L(alts[k]) || '') + '</figcaption></figure>';
    }).join('') + '</div>';
  }

  function viewNode(fid, nid) {
    var f = byId[fid]; if (!f) return viewHome();
    var n = f.nodes[nid] || f.nodes[f.start];
    var steps = n.steps ? (n.steps[lang] || n.steps.en) : [];
    var hue = f.group === 'medical' ? 'aid' : 'surv';
    narrText = [L(n.q)].concat(n.warn ? [L(n.warn)] : [], steps.map(n112)).join('. ').replace(/\.\s*\./g, '.');
    var h = '<button type="button" class="ea-chip a-narr' + (narrate ? ' on' : '') + '" id="a-narr" aria-pressed="' + narrate + '">' + ic('speaker') + '<span>' + esc(t(narrate ? 'readOn' : 'readAloud')) + '</span></button>' +
      '<article class="ea-step hue-' + hue + '"><span class="k"><span class="n">' + ic(U.flowIcon(f.id), 'sm') + '</span>' + esc(L(f.title)) + '</span>' +
      '<h2>' + esc(L(n.q)) + '</h2>' + figs(n.img) +
      (steps.length ? '<ol class="a-steps">' + steps.map(function (s) { return '<li>' + esc(n112(s)) + '</li>'; }).join('') + '</ol>' : '') + '</article>';
    if (n.warn) h += '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(L(n.warn)) + '</span></div>';
    h += '<div class="a-opts">';
    if (n.cpr) h += '<a class="ea-btn sos lg block" href="#/cpr/' + esc(n.cpr) + '">' + ic('heart') + esc(t('startCpr')) + '</a>';
    (n.opts || []).forEach(function (o) {
      var target = o.next.charAt(0) === '@' ? o.next.slice(1).split(':') : [fid, o.next];
      h += '<a class="ea-btn lg block a-opt ' + esc(o.kind || '') + '" href="#/flow/' + esc(target[0]) + '/' + esc(target[1]) + '">' + esc(L(o.label)) + '</a>';
    });
    if(fid==='bleeding' && nid==='tourniquet')h+='<button type="button" class="ea-btn primary lg block" id="record-tourniquet">'+esc(lang==='de'?'Tourniquet jetzt angelegt: Zeit notieren':'Tourniquet now applied: record the time')+'</button>';
    if (n.page) h += '<a class="ea-btn ghost block" href="' + guideLink(n.page) + '">' + ic('book') + esc(t('fullGuide')) + '</a>';
    if (nid && f.nodes[nid] && nid !== f.start) h += '<a class="ea-btn ghost block" href="#/flow/' + esc(fid) + '/' + esc(f.start) + '">' + ic('refresh') + esc(t('restart')) + '</a>';
    h += '</div>';
    if (f.source) h += '<p class="ea-source">' + t('source') + ': ' + esc(f.source) + '</p>';
    return h;
  }

  // ---------- narration (on-device text-to-speech, works offline with the phone's installed voices) ----------
  var narrate=false,narrText='';try{narrate=localStorage.getItem('ea.narrate')==='1';}catch(_){}
  function speakNode() {
    if (!window.speechSynthesis) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(narrText); u.lang = lang === 'de' ? 'de-DE' : 'en-GB'; u.rate = 0.95; speechSynthesis.speak(u); } catch (e) {}
  }
  function bindNarr() {
    var b = $('#a-narr'); if (!b) return;
    if (!window.speechSynthesis) { b.hidden = true; return; }
    b.onclick = function () {
      narrate = !narrate; try{localStorage.setItem('ea.narrate',narrate?'1':'0');}catch(_){}
      b.classList.toggle('on', narrate); b.setAttribute('aria-pressed', narrate); b.querySelector('span').textContent = t(narrate ? 'readOn' : 'readAloud');
      if (narrate) speakNode(); else try { speechSynthesis.cancel(); } catch (e) {}
    };
    if (narrate) speakNode();
  }

  // ---------- CPR mode ----------
  var BPM = 110, cpr = null;
  var opt = { sound: true, vibrate: true, voice: true };
  try { Object.assign(opt, JSON.parse(localStorage.getItem('ea.cprOpts') || '{}')); } catch (e) {}
  function saveOpt(){try{localStorage.setItem('ea.cprOpts',JSON.stringify(opt));}catch(_){}}

  function viewCpr(kind) {
    if (['adult', 'child', 'baby'].indexOf(kind) < 0) kind = 'adult';
    var breathsDefault = kind !== 'adult';
    var hint = { adult: t('hintAdult'), child: t('hintChild'), baby: t('hintBaby') }[kind];
    return '<div class="cpr-wrap">' +
      '<div class="cpr-first"><span class="ic">' + ic('speaker', 'lg') + '</span><b>' + esc(t('speakerFirst')) + '</b>' +
        '<a class="ea-btn sos lg block" href="tel:' + esc(NUM) + '" data-dial="' + esc(NUM) + '">' + ic('phone') + esc(t('call112')) + '</a></div>' +
      '<div class="ea-seg">' + ['adult', 'child', 'baby'].map(function (k) { return '<button type="button" data-kind="' + k + '" aria-pressed="' + (k === kind) + '">' + esc(t(k)) + '</button>'; }).join('') + '</div>' +
      '<div class="ea-seg"><button type="button" data-br="1">' + esc(t('withBreaths')) + '</button><button type="button" data-br="0">' + esc(t('compOnly')) + '</button></div>' +
      (kind!=='adult'?'<label class="ea-callout info"><input type="checkbox" id="cpr-pbls"> <span>'+esc(lang==='de'?'Speziell in Kinder-BLS ausgebildet: 15:2 statt 30:2':'Specifically trained in paediatric BLS: use 15:2 instead of 30:2')+'</span></label>':'')+
      '<p class="cpr-hint">'+esc(lang==='de'?'Mit Beatmung: Verhältnis ':'With rescue breaths: ratio ')+'<b id="cpr-ratio">30:2</b> · '+esc(lang==='de'?'Nur Taktgeber, keine Messung der Drucktiefe.':'Rhythm aid only; compression depth is not measured.')+'</p>'+
      '<button type="button" class="cpr-beat" id="cpr-beat" aria-live="off">' + ic('play', 'lg') + '<small>' + esc(t('tapBeat')) + '</small></button>' +
      '<div class="cpr-msg" id="cpr-msg" aria-live="assertive"></div>' +
      '<div class="cpr-time ea-num" id="cpr-time">0:00</div>' +
      '<div class="ea-btn-row" style="width:100%"><button type="button" class="ea-btn primary lg" id="cpr-go">' + ic('play') + esc(t('start')) + '</button><button type="button" class="ea-btn secondary lg" id="cpr-stop">' + ic('stop') + esc(t('stop')) + '</button></div>' +
      '<div class="cpr-opts">' + [['sound', 'speaker'], ['vibrate', 'vibrate'], ['voice', 'msg']].map(function (k) { return '<button type="button" class="ea-chip' + (opt[k[0]] ? ' on' : '') + '" data-opt="' + k[0] + '" aria-pressed="' + !!opt[k[0]] + '">' + ic(k[1]) + esc(t(k[0])) + '</button>'; }).join('') + '</div>' +
      figs('cpr-' + kind) + '<p class="cpr-hint">' + esc(hint) + '</p><p class="cpr-hint">' + esc(t('untrained')) + '</p><p class="cpr-hint">' + esc(t('aed')) + '</p><p class="cpr-hint">' + esc(t('keepGoing')) + '</p>' +
      '<a class="ea-btn ghost block" href="' + guideLink('cpr') + '">' + ic('book') + esc(t('fullGuide')) + '</a>' +
      '<p class="ea-source">' + t('source') + ': Resuscitation Council UK / ERC-based Guidelines 2025 (resus.org.uk; source checked 2026-11-15)</p></div>' +
      '<span hidden id="cpr-kind" data-kind="' + kind + '" data-br="' + (breathsDefault ? 1 : 0) + '"></span>';
  }

  var audio = null;
  function ctx() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.resume) audio.resume(); } catch (e) { audio = null; } return audio; }
  function beep(freq, dur, vol, at) {
    if (!opt.sound || !ctx()) return null;
    try {
      var o = audio.createOscillator(), g = audio.createGain(), now = at || audio.currentTime;
      o.frequency.value = freq; o.type = 'square';
      g.gain.setValueAtTime(vol || 0.25, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g); g.connect(audio.destination); o.start(now); o.stop(now + dur);
      return o;
    } catch (e) { return null; }
  }
  function buzz(p) { if (!opt.vibrate) return; try { if (window.EANative) EANative.vibrate(p); else if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function say(s) {
    if (!opt.voice || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(s); u.lang = lang === 'de' ? 'de-DE' : 'en-GB'; speechSynthesis.speak(u); } catch (e) {}
  }
  function keepAwake(on) { try { if (window.EANative) EANative.keepScreenOn(!!on); } catch (e) {} }

  function bindCpr() {
    var kindEl = $('#cpr-kind'), beat = $('#cpr-beat'), msg = $('#cpr-msg'), time = $('#cpr-time');
    var kind = kindEl.dataset.kind, breaths = kindEl.dataset.br === '1';
    function markBr() { main.querySelectorAll('[data-br]').forEach(function (b) { b.setAttribute('aria-pressed', (b.dataset.br === '1') === breaths); }); }
    markBr();
    main.querySelectorAll('button[data-br]').forEach(function (b) { b.onclick = function () { breaths = b.dataset.br === '1'; markBr(); }; });
    main.querySelectorAll('button[data-kind]').forEach(function (b) { b.onclick = function () { location.replace('#/cpr/' + b.dataset.kind); }; });
    main.querySelectorAll('[data-opt]').forEach(function (b) { b.onclick = function () { opt[b.dataset.opt] = !opt[b.dataset.opt]; b.classList.toggle('on', opt[b.dataset.opt]); b.setAttribute('aria-pressed', opt[b.dataset.opt]); saveOpt(); }; });
    var ratio = 30, period = 60 / BPM, qualified=$('#cpr-pbls');
    if(qualified)qualified.onchange=function(){ratio=qualified.checked?15:30;$('#cpr-ratio').textContent=ratio+':2';};

    function render() {
      if (!cpr) return;
      var s = Math.floor((Date.now() - cpr.t0) / 1000);
      time.textContent = t('elapsed') + ' ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) + (breaths ? ' · ' + t('cycles') + ' ' + cpr.cycles : '');
    }
    function setBeat(html, cls) { beat.className = 'cpr-beat' + (cls ? ' ' + cls : ''); beat.innerHTML = html; }
    // Visual + vibration for one compression; the click itself is already scheduled on the audio clock.
    function tick(gen) {
      if (!cpr || cpr.phase !== 'push' || gen !== cpr.gen) return;
      cpr.count++;
      if (!cpr.audio) beep(880, 0.06);
      buzz(40);
      setBeat('<span class="ea-num">' + (breaths ? cpr.count : ((cpr.count - 1) % 30) + 1) + '</span><small>' + esc(t('push')) + '</small>', settings.lowPower ? '' : 'pulse');
      setTimeout(function () { if (cpr && cpr.phase === 'push') beat.classList.remove('pulse'); }, 150);
      var s = Math.floor((Date.now() - cpr.t0) / 1000);
      if (s >= cpr.nextSwap) { cpr.nextSwap += 120; msg.innerHTML = '<span class="cpr-swap">' + esc(t('swap')) + '</span>'; beep(440, 0.4, 0.35); buzz([200, 100, 200]); say(t('swap')); setTimeout(function () { if (cpr) msg.textContent = ''; }, 10000); }
      if (breaths && cpr.count >= ratio) breathPhase(2);
      render();
    }
    // Lookahead scheduler: clicks are placed on the audio clock (sample-accurate 110/min), visuals follow with setTimeout.
    function sched() {
      if (!cpr || cpr.phase !== 'push') return;
      var gen = cpr.gen;
      while (cpr.next < audio.currentTime + 0.15 && (!breaths || cpr.scheduled < ratio)) {
        var o = beep(880, 0.06, 0.25, cpr.next); if (o) cpr.osc.push(o);
        cpr.scheduled++;
        setTimeout(function () { tick(gen); }, Math.max(0, (cpr.next - audio.currentTime) * 1000));
        cpr.next += period;
      }
    }
    function startPush() {
      cpr.phase = 'push'; cpr.count = 0; cpr.scheduled = 0; cpr.gen++; cpr.osc = [];
      setBeat('<span class="ea-num">0</span><small>' + esc(t('push')) + '</small>');
      clearInterval(cpr.iv);
      cpr.audio = !!(opt.sound && ctx());
      if (cpr.audio) { cpr.next = audio.currentTime + 0.08; sched(); cpr.iv = setInterval(sched, 25); }
      else { var gen = cpr.gen; cpr.iv = setInterval(function () { tick(gen); }, Math.round(60000 / BPM)); }
    }
    function breathPhase(n) {
      clearInterval(cpr.iv); cpr.phase = 'breaths'; cpr.gen++;
      if (audio) (cpr.osc || []).forEach(function (o) { try { o.stop(); } catch (e) {} }); cpr.osc = [];
      var label = n === 5 ? t('initial') : t('breathsNow');
      setBeat(esc(label) + '<small>' + esc(n === 5 ? t('initialDone') : t('breathsDone')) + '</small>', 'breaths');
      beep(523, 0.25, 0.3); buzz([100, 80, 100]); say(label);
      if (n === 2) cpr.cycles++;
      // Breaths should interrupt compressions for under 10 seconds: resume automatically.
      clearTimeout(cpr.to); cpr.to = setTimeout(function () { if (cpr && cpr.phase === 'breaths') startPush(); }, n === 5 ? 15000 : 7000);
      render();
    }
    beat.onclick = function () { if (!cpr) start(); else if (cpr.phase === 'breaths') { clearTimeout(cpr.to); startPush(); } };
    function start() {
      stop(true);
      if(qualified)qualified.disabled=true;
      cpr = { t0: Date.now(), count: 0, cycles: 0, nextSwap: 120, phase: 'push', gen: 0, osc: [] };
      keepAwake(true); ctx();
      msg.textContent = '';
      cpr.clock = setInterval(render, 1000);
      if (window.EALog) EALog.auto('cpr_start');
      if (breaths && kind !== 'adult') breathPhase(5); else startPush();
      render();
    }
    function stop(silent) {
      var was = !!cpr;
      if (cpr) { clearInterval(cpr.iv); clearInterval(cpr.clock); clearTimeout(cpr.to); cpr.gen++; (cpr.osc || []).forEach(function (o) { try { o.stop(); } catch (e) {} }); }
      cpr = null; if(qualified)qualified.disabled=false;keepAwake(false);
      if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
      if (!silent) { setBeat(ic('play', 'lg') + '<small>' + esc(t('tapBeat')) + '</small>'); msg.textContent = ''; if (was && window.EALog) EALog.auto('cpr_stop'); }
    }
    $('#cpr-go').onclick = start;
    $('#cpr-stop').onclick = function () { stop(); };
    window.__cprStop = function () { stop(true); };
  }

  // Record application only after an explicit user confirmation; Undo restores that choice.
  function autoLog(fid,nid){
    var b=$('#record-tourniquet');if(!b||!window.EALog)return;
    b.onclick=function(){var entry=EALog.auto('tourniquet',function(){if(b.isConnected){b.disabled=false;b.textContent=lang==='de'?'Tourniquet jetzt angelegt: Zeit notieren':'Tourniquet now applied: record the time';}});if(entry){b.disabled=true;b.textContent=lang==='de'?'Anwendungszeit notiert':'Application time recorded';}};
  }

  // ---------- router ----------
  function route() {
    if (window.__cprStop) { window.__cprStop(); window.__cprStop = null; }
    if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
    var parts;try{parts=decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');}catch(_){parts=[''];}
    var html;
    if (parts[0] === 'flow') html = viewNode(parts[1], parts[2]);
    else if (parts[0] === 'cpr') html = viewCpr(parts[1]);
    else html = viewHome();
    // CPR mode is a big dark screen whatever the theme.
    document.body.classList.toggle('cpr-dark', parts[0] === 'cpr');
    if (parts[0] === 'cpr') { document.documentElement.setAttribute('data-theme', 'dark'); if (window.EANative && EANative.systemBars) EANative.systemBars('#05070A', false); } else U.apply();
    var cc=EANative.country();var unknown=!(window.EA_COUNTRIES||{})[cc];
    main.innerHTML=(unknown?'<a class="ea-callout warn" href="../index.html#/settings">'+esc(U.t('chooseCountry'))+'</a>':'')+html+U.footer();
    $('#a-title').firstChild.nodeValue = parts[0] === 'cpr' ? t('cprTile') : parts[0] === 'flow' && byId[parts[1]] ? L(byId[parts[1]].title) : t('title');
    $('#a-sub').textContent = parts[0] === 'flow' && byId[parts[1]] ? t(byId[parts[1]].group === 'medical' ? 'medical' : 'survival') : '';
    var home = $('#a-home');
    home.href = parts[0] ? '#/' : '../index.html';
    home.setAttribute('aria-label', parts[0] ? t('back') : t('guide'));
    if (parts[0] === 'cpr') bindCpr();
    if (parts[0] === 'flow') { bindNarr(); autoLog(parts[1], parts[2]); }
    window.scrollTo(0, 0);
  }

  window.addEventListener('pagehide',function(){if(window.__cprStop)window.__cprStop();});
  document.addEventListener('DOMContentLoaded', function () {
    main = $('#a-main');
    document.documentElement.lang = lang;
    var cb = $('.a-call'); cb.href = 'tel:' + NUM; cb.setAttribute('data-dial', NUM); cb.querySelector('span').textContent = NUM;
    window.addEventListener('hashchange', route);
    route();
  });
})();
