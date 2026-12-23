/* Emergency Guide app shell (v0.6, design system v1): routing, home, guides, search, tools grid, location,
   settings. Sensor tools, Medical ID, casualty log and the fall alert live in screens/. Offline, no network calls. */
(function () {
  'use strict';
  var CONTENT = '../content/';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var U = window.EAUI, S = U.settings, esc = U.esc, ic = U.ic, t = U.t;
  function L(v) { return v && typeof v === 'object' && !Array.isArray(v) ? (v[S.lang] || v.en || Object.values(v)[0]) : (v || ''); }

  // ---------- country pack (manual setting > network > SIM, never language) ----------
  function countryCode() { var c=EANative.country(); return (window.EA_COUNTRIES||{})[c] ? c:''; }
  function pack() { var C = window.EA_COUNTRIES || {}; return C[countryCode()] || C.DEFAULT || { primary: '112', numbers: [] }; }
  function primary() { return pack().primary || '112'; }

  // ---------- content ----------
  var categories = [], pages = [], byId = {};
  function tagText(v) { return Array.isArray(v) ? v.join(' ') : String(v || '').replace(/^\[|\]$/g, '').replace(/,/g, ' '); }
  function loadContent() {
    var data = window.EA_CONTENT || { categories: [], pages: [] };
    categories = (data.categories || []).slice().sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
    pages = (data.pages || []).map(function (raw) {
      var p = Object.assign({ lang: 'en', category: 'general', order: 99 }, raw);
      p.order = +p.order || 99;
      p.text = norm(String(p.body || '').replace(/[#*`>|_\[\]()-]/g, ' '));
      p.ntitle = norm((p.title || p.id) + ' ' + (p.title_de || ''));
      p.ntags = norm(tagText(p.tags) + ' ' + (p.summary || ''));
      return p;
    });
    byId = {}; pages.forEach(function (p) { byId[p.id] = p; });
  }
  function reloadBundle(done) {
    var s = document.createElement('script'); s.src = CONTENT + 'bundle.js?' + Date.now();
    s.onload = s.onerror = function () { loadContent(); done(); }; document.body.appendChild(s);
  }
  function inCat(p, c) { return p.category === c.id || (c.pages || []).indexOf(p.id) >= 0; }
  function title(p) { return (S.lang === 'de' && p.title_de) || p.title || p.id; }
  function pagesFor(cat) {
    var seen = {}, res = [];
    var groupKey = function (p) { return p.translationOf || p.group || p.id.replace(/-(en|de)$/, ''); };
    var c = categories.filter(function (x) { return x.id === cat; })[0];
    pages.filter(function (p) { return !cat || (c ? inCat(p, c) : p.category === cat); })
      .sort(function (a, b) { return (a.lang === S.lang ? 0 : 1) - (b.lang === S.lang ? 0 : 1); })
      .forEach(function (p) { var k = groupKey(p); if (!seen[k]) { seen[k] = 1; res.push(p); } });
    return res.sort(function (a, b) { return (a.order - b.order) || String(title(a)).localeCompare(String(title(b))); });
  }
  function flows(group) {
    return (window.EA_FLOWS || []).filter(function (f) { return f.group === group; }).sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
  }

  // ---------- search ----------
  function norm(s) {
    return String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  }
  function search(q) {
    var terms = norm(q).split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; });
    if (!terms.length) return [];
    return pages.map(function (p) {
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var w = terms[i], s = 0;
        if (p.ntitle.indexOf(w) >= 0) s += 10;
        if (p.ntags.indexOf(w) >= 0) s += 6;
        var c = p.text.split(w).length - 1; if (c) s += Math.min(c, 5);
        if (!s) return null;
        score += s;
      }
      if (p.lang === S.lang) score += 2;
      return { p: p, score: score };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 40).map(function (r) {
      var i = r.p.text.indexOf(terms[0]);
      return { p: r.p, snip: i >= 0 ? r.p.text.slice(Math.max(0, i - 50), i + 110) : r.p.text.slice(0, 140) };
    });
  }

  // ---------- building blocks ----------
  function appbar(h, sub, opts) {
    opts = opts || {};
    return '<header class="ea-appbar">' + (opts.back ? '<a class="ea-iconbtn" href="' + esc(opts.back) + '" data-back aria-label="' + esc(t('back')) + '">' + ic('back', 'ea-flip') + '</a>' : '') +
      '<h1>' + esc(h) + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</h1>' + (opts.actions || '') + '</header>';
  }
  function screen(h, sub, body, opts) { return appbar(h, sub, opts) + '<main class="ea-content">' + body + U.footer() + '</main>'; }
  function tile(hue, icon, tt, s, href, extra) {
    return '<a class="ea-tile hue-' + hue + '" href="' + esc(href) + '"' + (extra || '') + '><span class="chip">' + ic(icon) + '</span><span><span class="t">' + esc(tt) + '</span>' + (s ? '<span class="s">' + esc(s) + '</span>' : '') + '</span></a>';
  }
  function row(icon, hue, tt, s, href, tag) {
    return '<li><a href="' + esc(href) + '"><span class="ea-lchip hue-' + hue + '">' + ic(icon) + '</span><span class="grow"><span class="t">' + esc(tt) + '</span>' + (s ? '<span class="s">' + esc(s) + '</span>' : '') + '</span>' + (tag ? '<em class="ea-tag">' + esc(tag) + '</em>' : '') + ic('next', 'sm ea-flip muted') + '</a></li>';
  }
  function offlineReady() { return EANative.isAndroid || !!(window.EAOffline && EAOffline.state.ready); }

  // ---------- views ----------
  function viewHome() {
    var pk = pack(), n = primary(), cc = countryCode();
    var others = (pk.numbers || []).filter(function (x) { return x.n !== n; });
    var loc = EAReadiness.fix(EANative.lastLocation());
    var sub = (pk.name ? L(pk.name) + ' · ' : '') + n + ' · ' + t(offlineReady()?'worksOffline':'chipOfflineNot');
    var chips = '<div class="ea-status">' + (offlineReady() ? '<span class="ea-chip ok"><span class="ea-dot"></span>' + esc(t('chipOffline')) + '</span>' : '<span class="ea-chip warn"><span class="ea-dot"></span>' + esc(t('chipOfflineNot')) + '</span>') +
      (loc && loc.accuracy!==null && Date.now() - loc.time <= 120000 ? '<span class="ea-chip">' + ic('gps') + '±' + Math.round(loc.accuracy) + ' m</span>' : '') + '<span class="ea-chip" id="chip-bat" hidden>' + ic('battery') + '<span></span></span></div>';
    return appbar(t('appName'), sub, { actions: '<a class="ea-iconbtn filled" href="#/search" aria-label="' + esc(t('searchTitle')) + '">' + ic('search') + '</a><a class="ea-iconbtn filled" href="#/settings" aria-label="' + esc(t('settings')) + '">' + ic('settings') + '</a>' }) +
      '<main class="ea-content" style="padding-top:4px">' + chips + (EANative.info().preview?'<div class="ea-callout info"><span>'+esc(t('hub.preview'))+'</span></div>':'')+
      '<section class="ea-sos-card" aria-label="' + esc(t('sosTitle')) + '">' +
        '<a class="ea-sos" href="tel:' + esc(n) + '" data-dial="' + esc(n) + '" aria-label="' + esc(t('sosAria', { n: n })) + '"><b>SOS</b><span>' + esc(n) + '</span></a>' +
        '<div class="txt"><h2>' + esc(t('sosTitle')) + '</h2><p>' + esc(t('sosSub', { n: n })) + '</p><div class="hint">' + ic('phone', 'sm') + esc(t('sosHint')) + '</div></div></section>' +
      (others.length ? '<div class="ea-numbers">' + others.map(function (x) { return '<a href="tel:' + esc(x.n) + '" data-dial="' + esc(x.n) + '"><b class="ea-num">' + esc(x.show || x.n) + '</b><span>' + esc(L(x.label)) + '</span></a>'; }).join('') + '</div>' : '') +
      (cc ? '' : '<a class="ea-callout info" href="#/settings">' + ic('globe') + '<span>' + esc(t('chooseCountry')) + '</span></a>') +
      quickHelp() + '<a class="ea-tile wide urgent hue-aid" href="aid/index.html"><span class="chip">' + ic('heart') + '</span><span class="grow"><span class="t">' + esc(t('aidNow')) + '</span><span class="s">' + esc(t('aidNowSub')) + '</span></span>' + ic('next', 'ea-flip') + '</a>' +
      '<div class="ea-grid">' +
        tile('aid','phone', t('hub.dispatch'),t('hub.dispatchSub'),'#/dispatch') +
        tile('check','check',t('hub.plan'),t('hub.planSub'),'#/plan') +
        tile('surv', 'house', t('tSurv'), t('tSurvSub'), '#/guides') +
        tile('tools', 'tool', t('tools'), t('tToolsSub'), '#/tools') +
        tile('map', 'pin', t('map'), t('tMapSub'), '#/map') +
        tile('med', 'idcard', t('mid.title'), t('tMedSub'), '#/medid') +
        tile('check', 'check', t('tCheck'), t('tCheckSub'), 'tools/index.html#checklists') +
        tile('aid', 'clock', t('log.title'), t('tLogSub'), '#/log') +
      '</div>' +
      (pk.warnings ? '<p class="ea-note">' + esc(L(pk.warnings)) + '</p>' : '') +
      pinnedGuides()+U.footer() + '</main>';
  }
  function quickHelp() {
    var routes=[['unresponsive','safe','hub.unresponsive'],['choking','who','hub.choking'],['bleeding','severity','hub.bleeding'],['stroke','signs','hub.stroke']];
    return '<section class="hub-quick" aria-label="'+esc(t('hub.quick'))+'"><h2>'+esc(t('hub.quick'))+'</h2><div class="ea-grid">'+routes.map(function(r){return tile('aid',r[0]==='bleeding'?'drop':'cross',t(r[2]),'', 'aid/index.html#/flow/'+r[0]+'/'+r[1]);}).join('')+'</div></section>';
  }
  function pinnedGuides(){var ids=[];try{ids=EAReadiness.load().favorites;}catch(_){}var ps=ids.map(function(id){return byId[id];}).filter(Boolean);return ps.length?'<section class="hub-pins"><h2>'+esc(t('hub.pinned'))+'</h2>'+pageList(ps)+'</section>':'';}
  function bindHome() {
    EANative.battery().then(function (b) {
      var c = $('#chip-bat'); if (!c || !b || b.level == null || b.level < 0) return;
      c.hidden = false; c.querySelector('span').textContent = b.level + ' %';
    });
  }

  function flowRows(list) {
    return list.map(function (f) { return row(U.flowIcon(f.id), f.group === 'medical' ? 'aid' : 'surv', L(f.title), L(f.sub), 'aid/index.html#/flow/' + f.id + '/' + f.start); }).join('');
  }
  function viewGuides() {
    var cats = categories.map(function (c) {
      var ps = pagesFor(c.id); if (!ps.length && c.hideEmpty) return '';
      return tile(c.id === 'medical' ? 'aid' : c.id === 'germany' ? 'check' : 'surv', U.catIcon(c.id), L(c.title), ps.length > 1 ? ps.length + ' · ' + title(ps[0]) + ', …' : '', '#/cat/' + c.id);
    }).join('');
    var unc = pagesFor().filter(function (p) { return !categories.some(function (c) { return inCat(p, c); }); });
    return screen(t('guides'), null,
      '<a class="ea-search-fake" href="#/search">' + ic('search') + '<span>' + esc(t('search')) + '</span></a>' +
      quickHelp() + '<a class="ea-tile wide urgent hue-aid" href="aid/index.html"><span class="chip">' + ic('heart') + '</span><span class="grow"><span class="t">' + esc(t('aidNow')) + '</span><span class="s">' + esc(t('aidNowSub')) + '</span></span>' + ic('next', 'ea-flip') + '</a>' +
      '<h2 class="ea-h">' + esc(t('medicalFlows')) + '</h2><ul class="ea-list">' + row('heart', 'aid', t('cprMode'), t('cprModeSub'), 'aid/index.html#/cpr/adult') + flowRows(flows('medical')) + '</ul>' +
      (flows('survival').length ? '<h2 class="ea-h">' + esc(t('survivalFlows')) + '</h2><ul class="ea-list">' + flowRows(flows('survival')) + '</ul>' : '') +
      '<h2 class="ea-h">' + esc(t('readGuides')) + '</h2><div class="ea-grid">' + cats + '</div>' +
      (unc.length ? pageList(unc) : ''));
  }
  function pageList(ps) {
    return '<ul class="ea-list">' + ps.map(function (p) { return row('book', 'surv', title(p), p.summary, '#/page/' + p.id, p.lang !== S.lang ? p.lang.toUpperCase() : ''); }).join('') + '</ul>';
  }
  function viewCat(id) {
    var c = categories.filter(function (c) { return c.id === id; })[0], ps = pagesFor(id);
    return screen(c ? L(c.title) : id, null, ps.length ? pageList(ps) : '<p class="ea-muted">' + esc(t('empty')) + '</p>', { back: '#/guides' });
  }
  function viewPage(id) {
    var p = byId[id];
    if (!p) return screen(t('notFound'), null, '', { back: '#/guides' });
    var other = pages.filter(function (o) { return o !== p && (o.translationOf === p.id || p.translationOf === o.id || (p.translationOf && o.translationOf === p.translationOf)); })[0];
    var c = categories.filter(function (c) { return inCat(p, c); })[0];
    var body = String(p.body || '').replace(/^\s*#\s[^\n]*\n/, '');
    if(p.category!=='germany')body=body.split('\n').map(function(l){return /^\s*(Sources?|Quellen?):/i.test(l)?l:l.replace(/\b(call|dial)(\s+)112\b/gi,'$1$2'+primary()).replace(/\b112(\s+anrufen)\b/gi,primary()+'$1');}).join('\n');
    return screen(title(p), c ? L(c.title) : null,
      (other ? '<a class="ea-chip" href="#/page/' + esc(other.id) + '">' + ic('globe') + esc(other.lang.toUpperCase()) + ': ' + esc(other.title) + '</a>' : '') +
      (p.lang !== S.lang && !other ? '<div class="ea-callout info">' + ic('info') + '<span>' + esc(t('notTranslated')) + '</span></div>' : '') +
      '<button type="button" class="ea-btn secondary" id="hub-favorite" data-page="'+esc(p.id)+'">'+esc(t('hub.pin'))+'</button><article class="ea-md">' + MD.render(body) + '</article>' +
      (p.source && !/^\s*sources?:/im.test(p.body) ? '<p class="ea-source">' + (S.lang === 'de' ? 'Quelle: ' : 'Source: ') + esc(p.source) + (p.reviewed ? ' · ' + esc(p.reviewed) : '') + '</p>' : ''),
      { back: c ? '#/cat/' + c.id : '#/guides' });
  }
  function viewSearch(q) {
    var r = q ? search(q) : [];
    return '<header class="ea-appbar"><a class="ea-iconbtn" href="#/guides" aria-label="' + esc(t('back')) + '">' + ic('back', 'ea-flip') + '</a>' +
      '<form id="search" role="search" class="ea-searchbar">' + ic('search', 'sm') + '<input id="q" type="search" autocomplete="off" enterkeyhint="search" aria-label="' + esc(t('searchTitle')) + '" placeholder="' + esc(t('search')) + '" value="' + esc(q) + '"></form></header>' +
      '<main class="ea-content">' + (q ? (r.length ? '<h2 class="ea-h">' + esc(t('results')) + ' (' + r.length + ')</h2><ul class="ea-list ea-results">' + r.map(function (x) {
        return '<li><a href="#/page/' + esc(x.p.id) + '"><span class="grow"><span class="t">' + esc(title(x.p)) + '</span><span class="s">…' + esc(x.snip) + '…</span></span></a></li>';
      }).join('') + '</ul>' : '<p class="ea-muted">' + esc(t('noResults')) + ' “' + esc(q) + '”.</p>') : '') + U.footer() + '</main>';
  }
  function bindSearch() {
    var q = $('#q'), timer;
    q.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { location.replace('#/search/' + encodeURIComponent(q.value.trim())); }, 200);
    });
    $('#search').addEventListener('submit', function (e) { e.preventDefault(); q.blur(); });
    q.focus(); var v = q.value; q.value = ''; q.value = v;
  }

  // Tools grid: sensor tools (screens/tools.js), CPR coach (aid/), Medical ID + log, and 4's tools page.
  function viewTools() {
    var T = window.EATools, avail = function (id) { return !T || T.available(id); };
    function sec(h, items) { items = items.filter(Boolean); return items.length ? '<h2 class="ea-h">' + esc(h) + '</h2><div class="ea-grid">' + items.join('') + '</div>' : ''; }
    function tool(id, hue, icon) { return avail(id) ? tile(hue, icon, t('tl.' + id), t('tl.' + id + 'Sub'), '#/tool/' + id) : ''; }
    return screen(t('tools'), null,
      sec(t('secSignal'), [tool('torch', 'tools', 'torch'), tool('siren', 'tools', 'siren'), tile('tools', 'morse', t('tl.morse'), t('tl.morseSub'), 'tools/index.html#morse'), tile('tools', 'eye', t('tl.reader'), t('tl.readerSub'), 'tools/index.html#reader')]) +
      sec(t('secNav'), [tool('compass', 'map', 'compass'), tool('way', 'map', 'route'), tool('level', 'map', 'level'), tool('baro', 'map', 'gauge')]) +
      sec(t('secMed'), [tile('aid', 'heart', t('cprMode'), t('cprModeSub'), 'aid/index.html#/cpr/adult'), tile('med', 'idcard', t('mid.title'), t('tMedSub'), '#/medid'), tile('aid', 'clock', t('log.title'), t('tLogSub'), '#/log'),
        avail('fall') ? tile('aid', 'fall', t('fd.setting'), t('tl.fallSub'), '#/settings/fall') : '']) +
      sec(t('secMore'), [tile('check', 'check', t('tCheck'), t('tCheckSub'), 'tools/index.html#checklists'), tool('noise', 'tools', 'mic'), tile('tools', 'clock', t('tl.timer'), t('tl.timerSub'), 'tools/index.html#timer'),
        tile('tools', 'convert', t('tl.convert'), t('tl.convertSub'), 'tools/index.html#convert'), tile('tools', 'radio', t('tl.radio'), t('tl.radioSub'), 'tools/index.html#radio')]));
  }
  function viewTool(id) {
    var T = window.EATools && EATools.screens[id];
    if (!T) return screen(t('notFound'), null, '', { back: '#/tools' });
    return screen(t('tl.' + id), T.sub ? t(T.sub) : null, T.render(), { back: '#/tools' });
  }
  function viewMap() { return EAHub.render('map',screen); }

  // ---------- settings ----------
  function seg(name, opts, cur) {
    return '<div class="ea-seg" role="group">' + opts.map(function (o) { return '<button type="button" data-' + name + '="' + esc(o[0]) + '" aria-pressed="' + (String(o[0]) === String(cur)) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
  }
  function sw(id, on) { return '<button type="button" class="ea-switch' + (on ? ' on' : '') + '" id="' + id + '" role="switch" aria-checked="' + !!on + '"></button>'; }
  function viewSettings(part) {
    var caps = EANative.capabilities();
    var fallOk = caps.fallDetection || caps.accelerometer;
    return screen(t('settings'), null,
      '<section class="ea-card ea-set"><h2 class="ea-set-h">' + ic('contrast') + esc(t('appearance')) + '</h2>' +
        seg('thm', [['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]], S.theme) +
        '<div class="ea-set-row"><span><b>' + esc(t('lowPower')) + '</b><small>' + esc(t('lowPowerSub2')) + '</small></span>' + sw('s-lp', S.lowPower) + '</div>' +
        '<div class="ea-set-sub"><b>' + ic('text', 'sm') + esc(t('textSize')) + '</b>' + seg('size', U.sizes.map(function (s) { return [s, Math.round(s * 100) + ' %']; }), S.textSize) + '</div></section>' +
      '<section class="ea-card ea-set"><h2 class="ea-set-h">' + ic('globe') + esc(t('language')) + '</h2>' +
        seg('lang', EAI18N.available().map(function (c) { return [c, EAI18N.langs[c].name]; }), S.lang) +
        '<label class="ea-set-sub"><b>' + esc(t('country')) + '</b><select id="s-country" class="ea-input">' + countryOptions() + '</select></label></section>' +
      '<section class="ea-card ea-set" id="fall"><h2 class="ea-set-h">' + ic('fall') + esc(t('fd.setting')) + '</h2>' +
        (fallOk ? '<div class="ea-set-row"><span><small>' + esc(t('fd.settingSub')) + '</small></span>' + sw('s-fall', S.fallAlert) + '</div>' +
          '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(t('fd.limits')) + ' ' + esc(t('fd.foreground')) + '</span></div>' +
          '<button type="button" class="ea-btn secondary block" id="s-falltest">' + ic('bell') + esc(t('fd.test')) + '</button>'
          : '<p class="ea-muted">' + esc(t('fd.noSensor')) + '</p>') + '</section>' +
      (deferredInstall ? '<button class="ea-btn primary block" id="s-install">' + ic('download') + esc(t('install')) + '</button>' : '') +
      (EANative.isAndroid ? '' : '<button class="ea-btn secondary block" id="s-refresh">' + ic('refresh') + esc(t('reloadContent')) + '</button>') +
      '<p class="ea-note">' + (offlineReady() ? '✓ ' + esc(t('offlineReady')) : esc(t('offlineNot')) + ' ' + esc(t('offlineHint'))) + '</p>',
      { back: '#/' });
  }
  function countryOptions() {
    var manual = null; try { manual = JSON.parse(localStorage.getItem('ea.country') || 'null'); } catch (e) {}
    var facts=EANative.info(),auto=String(facts.networkCountry||facts.simCountry||'').toUpperCase();if(!(window.EA_COUNTRIES||{})[auto])auto='';
    var C = window.EA_COUNTRIES || {};
    var codes = Object.keys(C).filter(function (c) { return c !== 'DEFAULT'; }).sort();
    return '<option value="">' + esc(t('countryAuto', { c: auto || t('countryUnknown') })) + '</option>' + codes.map(function (c) {
      return '<option value="' + c + '"' + (manual === c ? ' selected' : '') + '>' + esc(c + (C[c].name ? ' · ' + L(C[c].name) : '')) + '</option>'; }).join('');
  }
  function bindSettings(part) {
    function each(sel, fn) { main.querySelectorAll(sel).forEach(fn); }
    each('[data-thm]', function (b) { b.onclick = function () { S.theme = b.dataset.thm; S.lowPower = false; U.save(); route(); }; });
    each('[data-size]', function (b) { b.onclick = function () { S.textSize = +b.dataset.size; U.save(); route(); }; });
    each('[data-lang]', function (b) { b.onclick = function () { S.lang = b.dataset.lang; U.save(); applyNav(); route(); }; });
    var lp = $('#s-lp'); if (lp) lp.onclick = function () { S.lowPower = !S.lowPower; U.save(); route(); };
    var fa = $('#s-fall'); if (fa) fa.onclick = function () { S.fallAlert = !S.fallAlert; U.save(); EAFall.sync(); route(); };
    var ft = $('#s-falltest'); if (ft) ft.onclick = function () { EAFall.show({ test: true }); };
    var sc=$('#s-country');if(sc)sc.onchange=function(){try{if(sc.value)localStorage.setItem('ea.country',JSON.stringify(sc.value));else localStorage.removeItem('ea.country');}catch(_){U.toast(t('hub.countrySaveFailed'));}route();};
    var ins = $('#s-install'); if (ins) ins.onclick = function () { deferredInstall.prompt(); deferredInstall = null; };
    var rf = $('#s-refresh'); if (rf) rf.onclick = function () {
      if(window.EAOffline)EAOffline.refresh().then(function(){U.toast(t('hub.updateChecked'));route();}).catch(function(x){U.toast(x.message);});
    };
    if (part === 'fall') { var f = $('#fall'); if (f) f.scrollIntoView(); }
  }

  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });

  // ---------- router ----------
  var main, cleanup = null;
  function applyNav() {
    ['home', 'guides', 'tools', 'map'].forEach(function (n) { $('#nav-' + n + ' .l').textContent = t(n); });
  }
  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    var h;try{h=decodeURIComponent(location.hash.replace(/^#\/?/, ''));}catch(_){h='';}
    var parts = h.split('/'), p0 = parts[0], html, tab = 'home';
    if (p0 === 'guides') { html = viewGuides(); tab = 'guides'; }
    else if (p0 === 'cat') { html = viewCat(parts[1]); tab = 'guides'; }
    else if (p0 === 'page') { html = viewPage(parts.slice(1).join('/')); tab = 'guides'; }
    else if (p0 === 'search') { html = viewSearch(parts.slice(1).join('/')); tab = 'guides'; }
    else if (p0 === 'tools') { html = viewTools(); tab = 'tools'; }
    else if (p0 === 'tool') { html = viewTool(parts[1]); tab = 'tools'; }
    else if (p0 === 'medid' || p0 === 'log') { html = EAMed.render(p0, parts[1], screen); tab = 'tools'; }
    else if (p0 === 'map') { html = viewMap(); tab = 'map'; }
    else if(p0==='plan'||p0==='dispatch'){html=EAHub.render(p0,screen);tab='home';}
    else if (p0 === 'settings') { html = viewSettings(parts[1]); tab = ''; }
    else html = viewHome();
    main.innerHTML = html;
    ['home', 'guides', 'tools', 'map'].forEach(function (n) { var a = $('#nav-' + n); a.classList.toggle('on', n === tab); if (n === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (p0 !== 'search') window.scrollTo(0, 0);
    if(p0==='map'||p0==='plan'||p0==='dispatch')cleanup=EAHub.bind(p0,main,route)||null;
    if(p0==='page'){var favorite=document.getElementById('hub-favorite');if(favorite){var data;try{data=EAReadiness.load();favorite.textContent=t(data.favorites.indexOf(favorite.dataset.page)>=0?'hub.unpin':'hub.pin');}catch(_){}favorite.onclick=function(){try{var s=EAReadiness.load(),id=favorite.dataset.page,pos=s.favorites.indexOf(id);if(pos<0)s.favorites.push(id);else s.favorites.splice(pos,1);EAReadiness.save(s);favorite.textContent=t(pos<0?'hub.unpin':'hub.pin');}catch(x){U.toast(x.message);}};}}
    if (!p0) bindHome();
    else if (p0 === 'search') bindSearch();
    else if (p0 === 'settings') bindSettings(parts[1]);
    else if (p0 === 'tool' && window.EATools && EATools.screens[parts[1]]) cleanup = EATools.screens[parts[1]].bind(main) || null;
    else if (p0 === 'medid' || p0 === 'log') cleanup = EAMed.bind(p0, parts[1], main, route) || null;
  }
  function sessionBack(){try{return sessionStorage.getItem('ea.nav')==='1';}catch(_){return false;}}
  // Back buttons: use history when we came from inside the app, else the given parent.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-back]');
    if (a && history.length > 1 && sessionBack()) { e.preventDefault(); history.back(); }
  });

  document.addEventListener('DOMContentLoaded', function () {
    main = $('#main');
    applyNav();
    loadContent();
    window.addEventListener('hashchange', function () { try{sessionStorage.setItem('ea.nav','1');}catch(_){}route(); });
    route();
    if (window.EAFall) EAFall.sync();
    window.addEventListener('ea-offline-state',function(){if(!location.hash||location.hash==='#/'||location.hash.indexOf('#/settings')===0)route();});
  });
  window.addEventListener('pagehide',function(){if(cleanup){try{cleanup();}catch(_){}cleanup=null;}});
  window.EAApp = { route: route };
})();
