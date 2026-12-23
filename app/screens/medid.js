/* Medical ID ('ea.medid') and casualty log ('ea.log') screens, per specs/medical-id-and-log.md (owner 1, QA 5).
   Stored only on this phone, no account, no upload, no network. Times stored as ISO UTC, shown in local time. */
(function () {
  'use strict';
  var U = window.EAUI, t = U.t, esc = U.esc, ic = U.ic;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var KEY = 'ea.medid', BLOOD = ['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  function blank() { return { v: 1, updated: '', name: '', born: '', lang: '', blood: 'unknown', allergies: '', conditions: '', medicines: '', devices: '', pregnant: false, organDonor: 'unknown', notes: '', contacts: [] }; }
  function load() { try { var m = JSON.parse(localStorage.getItem(KEY) || 'null'); return m ? Object.assign(blank(), m) : null; } catch (e) { return null; } }
  function save(m) { m.v = 1; m.updated = new Date().toISOString(); m.contacts = (m.contacts || []).filter(function (c) { return c.name || c.phone; }).slice(0, 3); localStorage.setItem(KEY, JSON.stringify(m)); }
  function filled(m) { return !!m && ['name', 'born', 'allergies', 'conditions', 'medicines', 'devices', 'notes', 'lang'].some(function (k) { return m[k]; }) || !!(m && (m.pregnant || m.blood !== 'unknown' || m.contacts.length)); }
  // One-time import from 4's older emergency card (tools 'ea.card') so nothing typed there is lost.
  function fromOldCard() {
    var c; try { c = JSON.parse(localStorage.getItem('ea.card') || 'null'); } catch (e) {}
    if (!c) return null;
    var m = blank(); m.name = c.name || ''; if (/^\d{4}-\d{2}-\d{2}$/.test(c.dob || '')) m.born = c.dob; else if (c.dob) m.notes = (S('mid.born') + ': ' + c.dob);
    var b = String(c.blood || '').replace(/^0/, 'O'); if (BLOOD.indexOf(b) > 0) m.blood = b;
    m.allergies = c.allergies || ''; m.medicines = c.meds || ''; m.conditions = c.conditions || '';
    m.notes = [m.notes, c.notes].filter(Boolean).join('\n');
    ['c1', 'c2', 'c3'].forEach(function (k) { if (c[k]) { var ph = (c[k].match(/\+?[\d][\d\s\/-]{4,}/) || [''])[0].trim(); m.contacts.push({ name: c[k].replace(ph, '').replace(/[,;:\s]+$/, '').trim(), relation: '', phone: ph }); } });
    return m;
  }
  function S(k, v) { return t(k, v); }
  function age(born) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(born || '')) return null;
    var b = new Date(born + 'T00:00:00'), n = new Date(), a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a >= 0 && a < 130 ? a : null;
  }
  function localDate(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(U.settings.lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }

  /** The card helpers see (also used by the fall alarm). */
  function card(m) {
    var a = age(m.born);
    var rows = [['mid.k.allergies', m.allergies], ['mid.k.conditions', m.conditions], ['mid.k.medicines', m.medicines], ['mid.k.devices', m.devices], ['mid.lang', m.lang], ['mid.notes', m.notes]]
      .filter(function (r) { return r[1]; }).map(function (r) { return '<div><dt>' + esc(S(r[0])) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
    var flags = (m.pregnant ? '<span class="flag">' + esc(S('mid.pregnant')) + '</span>' : '') + (m.organDonor === 'yes' ? '<span class="flag" style="background:var(--ok-soft);color:var(--ok)">' + esc(S('mid.organ')) + ': ' + esc(S('mid.yes')) + '</span>' : '') +
      (m.organDonor === 'no' ? '<span class="flag" style="background:var(--surface-2);color:var(--text-2)">' + esc(S('mid.organ')) + ': ' + esc(S('mid.no')) + '</span>' : '');
    var old = m.updated && Date.now() - new Date(m.updated).getTime() > 365 * 864e5;
    return '<section class="ea-card ea-mid"><div class="who"><span class="ea-lchip big hue-med">' + ic('person', 'lg') + '</span><div><h2>' + esc(m.name || S('mid.title')) + '</h2>' +
        (a != null ? '<small>' + esc(S('mid.age')) + ': ' + esc(S('mid.ageN', { n: a })) + '</small>' : '') + '</div></div>' +
      (flags ? '<div class="flags">' + flags + '</div>' : '') +
      '<dl>' + (m.blood && m.blood !== 'unknown' ? '<div><dt>' + esc(S('mid.k.blood')) + '</dt><dd class="blood">' + esc(m.blood) + '</dd></div>' : '') + rows + '</dl>' +
      (m.contacts.length ? '<div class="ea-contacts"><dt style="font-size:var(--fs-xs);font-weight:750;color:var(--text-3);text-transform:uppercase;letter-spacing:.05em">' + esc(S('mid.contacts')) + '</dt>' + m.contacts.map(function (c) {
        return '<a href="tel:' + esc(c.phone) + '" data-dial="' + esc(c.phone) + '">' + ic('phone') + '<span class="grow"><b>' + esc(c.name || c.phone) + '</b><small>' + esc([c.relation, c.phone].filter(Boolean).join(' · ')) + '</small></span></a>';
      }).join('') + '</div>' : '') +
      '<p class="ea-muted" style="font-size:var(--fs-xs)">' + esc(S('mid.notice')) + '</p>' +
      (old ? '<div class="ea-callout warn">' + ic('alert') + '<span>' + esc(S('mid.outdated', { date: localDate(m.updated) })) + '</span></div>' : '') + '</section>';
  }

  function viewMedid(screen) {
    var m = load();
    if (!filled(m)) return screen(S('mid.title'), null,
      '<section class="ea-card ea-placeholder"><span class="ea-lchip big hue-med">' + ic('idcard', 'lg') + '</span><h2>' + esc(S('mid.title')) + '</h2><p>' + esc(S('mid.intro')) + '</p></section>' +
      '<a class="ea-btn primary lg block" href="#/medid/edit">' + ic('edit') + esc(S('mid.create')) + '</a>', { back: '#/tools' });
    return screen(S('mid.title'), S('mid.saved'), card(m) + '<a class="ea-btn secondary lg block" href="#/medid/edit">' + ic('edit') + esc(S('edit')) + '</a>', { back: '#/tools' });
  }
  function field(k, label, v, type) {
    return '<label class="ea-field"><span>' + esc(label) + '</span>' + (type === 'area' ? '<textarea class="ea-input" name="' + k + '" rows="2">' + esc(v) + '</textarea>'
      : '<input class="ea-input" name="' + k + '" type="' + (type || 'text') + '" value="' + esc(v) + '"' + (type === 'tel' ? ' inputmode="tel"' : '') + '>') + '</label>';
  }
  function viewEdit(screen) {
    var m = load(), imported = false;
    if (!m) { m = fromOldCard(); imported = !!m; } if (!m) m = blank();
    while (m.contacts.length < 3) m.contacts.push({ name: '', relation: '', phone: '' });
    return screen(S('mid.title'), S('mid.intro'),
      (imported ? '<div class="ea-callout info">' + ic('info') + '<span>' + esc(S('mid.imported')) + '</span></div>' : '') +
      '<form class="ea-form ea-card" id="mid-form" autocomplete="off">' +
        field('name', S('mid.name'), m.name) + field('born', S('mid.born'), m.born, 'date') +
        '<label class="ea-field"><span>' + esc(S('mid.blood')) + '</span><select class="ea-input" name="blood">' + BLOOD.map(function (b) { return '<option value="' + b + '"' + (m.blood === b ? ' selected' : '') + '>' + esc(b === 'unknown' ? S('mid.unknown') : b) + '</option>'; }).join('') + '</select></label>' +
        field('allergies', S('mid.allergies'), m.allergies, 'area') + field('conditions', S('mid.conditions'), m.conditions, 'area') +
        field('medicines', S('mid.medicines'), m.medicines, 'area') + field('devices', S('mid.devices'), m.devices, 'area') +
        '<label class="ea-check"><input type="checkbox" name="pregnant"' + (m.pregnant ? ' checked' : '') + '>' + esc(S('mid.pregnant')) + '</label>' +
        '<label class="ea-field"><span>' + esc(S('mid.organ')) + '</span><select class="ea-input" name="organDonor">' + [['unknown', 'mid.unknown'], ['yes', 'mid.yes'], ['no', 'mid.no']].map(function (o) { return '<option value="' + o[0] + '"' + (m.organDonor === o[0] ? ' selected' : '') + '>' + esc(S(o[1])) + '</option>'; }).join('') + '</select></label>' +
        field('lang', S('mid.lang'), m.lang) + field('notes', S('mid.notes'), m.notes, 'area') +
        '<h2 class="ea-h">' + esc(S('mid.contacts')) + '</h2>' + m.contacts.map(function (c, i) {
          return '<div class="ea-contact-edit">' + field('c' + i + 'name', S('mid.cName'), c.name) + field('c' + i + 'relation', S('mid.cRel'), c.relation) + '<div class="full">' + field('c' + i + 'phone', S('mid.cPhone'), c.phone, 'tel') + '</div></div>';
        }).join('') +
        '<button class="ea-btn primary lg block">' + ic('check') + esc(S('save')) + '</button></form>' +
      '<button type="button" class="ea-btn ghost block" id="mid-del" style="color:var(--danger)">' + ic('trash') + esc(S('mid.delete')) + '</button>',
      { back: '#/medid' });
  }
  function bindEdit(main, route) {
    var f = $('#mid-form', main);
    f.onsubmit = function (e) {
      e.preventDefault();
      var m = load() || blank(), v = function (k) { return (f.elements[k].value || '').trim(); };
      ['name', 'born', 'blood', 'allergies', 'conditions', 'medicines', 'devices', 'organDonor', 'lang', 'notes'].forEach(function (k) { m[k] = v(k); });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(m.born)) m.born = '';
      m.pregnant = f.elements.pregnant.checked;
      m.contacts = [0, 1, 2].map(function (i) { return { name: v('c' + i + 'name'), relation: v('c' + i + 'relation'), phone: v('c' + i + 'phone') }; });
      save(m); U.toast(S('mid.saved')); location.hash = '#/medid';
    };
    $('#mid-del', main).onclick = function () { U.confirm(S('mid.deleteQ'), S('delete'), function () { localStorage.removeItem(KEY); location.hash = '#/medid'; }, true); };
  }

  // ---------- casualty log ----------
  var HOT = { cpr_start: 1, aed_shock: 1, tourniquet: 1, adrenaline: 1, unresponsive: 1 };
  function entryRow(e, i) {
    return '<li><button type="button" data-i="' + i + '"><span class="tm">' + EALog.hhmm(e.t) + '</span><span class="tx">' + esc(S('log.t.' + e.type).replace(/…$/, '')) + (e.text ? '<small>' + esc(e.text) + '</small>' : '') + '</span></button></li>';
  }
  function timers(l) {
    var out = '', now = Date.now(), tq = EALog.last('tourniquet'), adr = EALog.last('adrenaline');
    if (l.started) out += '<div class="ea-chip" style="align-self:flex-start">' + ic('clock') + esc(S('log.since')) + ' <b class="ea-num" style="color:var(--text)">' + EALog.dur(now - new Date(l.started)) + '</b></div>';
    if (tq) out += '<div class="ea-callout danger">' + ic('clock') + '<span><b>' + esc(S('log.tqTimer', { t: EALog.dur(now - new Date(tq.t)) })) + '</b></span></div>';
    if (adr) out += '<div class="ea-callout warn">' + ic('syringe') + '<span>' + esc(S('log.adrTimer', { t: EALog.dur(now - new Date(adr.t)) })) + '</span></div>';
    return out;
  }
  function viewLog(screen) {
    var l = EALog.load();
    return screen(S('log.title'), null,
      '<p class="ea-muted">' + esc(S('log.intro')) + '</p><div class="ea-timers" id="log-timers">' + timers(l) + '</div>' +
      '<div class="ea-logbtns">' + EALog.TYPES.map(function (k) { return '<button type="button" data-type="' + k + '"' + (HOT[k] ? ' class="hot"' : '') + '>' + esc(S('log.t.' + k)) + '</button>'; }).join('') + '</div>' +
      (l.entries.length ? '<ul class="ea-entries">' + l.entries.map(entryRow).reverse().join('') + '</ul>' : '<p class="ea-muted">' + esc(S('log.empty')) + '</p>') +
      '<a class="ea-btn primary lg block" href="#/log/handover">' + ic('eye') + esc(S('log.handover')) + '</a>' +
      (l.entries.length ? '<button type="button" class="ea-btn ghost block" id="log-clear" style="color:var(--danger)">' + ic('trash') + esc(S('log.clear')) + '</button>' : ''),
      { back: '#/tools' });
  }
  function viewHandover(screen) {
    var l = EALog.load();
    return '<div class="ea-handover">' + screen(S('log.handover'), S('log.title'),
      '<div class="ea-timers" id="log-timers">' + timers(l) + '</div>' +
      (l.entries.length ? '<ul class="ea-entries">' + l.entries.map(entryRow).join('') + '</ul>' : '<p class="ea-muted">' + esc(S('log.empty')) + '</p>'), { back: '#/log' }) + '</div>';
  }
  function bindLog(main, route, handover) {
    var timer = setInterval(function () { var el = $('#log-timers', main); if (el) el.innerHTML = timers(EALog.load()); }, 1000);
    main.querySelectorAll('[data-type]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.type;
        if (k === 'med' || k === 'note') U.ask(S(k === 'med' ? 'log.medQ' : 'log.noteQ'), [{ k: 'text', label: S('log.text') }], function (r) { EALog.add(k, r.text); route(); });
        else { EALog.add(k); if (navigator.vibrate || N()) try { EANative.vibrate(30); } catch (e) {} route(); }
      };
    });
    main.querySelectorAll('[data-i]').forEach(function (b) {
      b.onclick = function () {
        var l = EALog.load(), i = +b.dataset.i, e = l.entries[i]; if (!e) return;
        U.sheet('<h2 class="ea-sheet-t">' + esc(S('log.editT')) + '</h2><form class="ea-form"><label class="ea-field"><span>' + esc(S('log.time')) + '</span><input class="ea-input" name="tm" type="time" value="' + EALog.hhmm(e.t) + '"></label>' +
          '<label class="ea-field"><span>' + esc(S('log.text')) + '</span><input class="ea-input" name="tx" value="' + esc(e.text) + '"></label>' +
          '<div class="ea-btn-row"><button type="button" class="ea-btn secondary" data-a="del" style="color:var(--danger)">' + esc(S('log.deleteE')) + '</button><button class="ea-btn primary">' + esc(S('save')) + '</button></div></form>',
          function (el, close) {
            var f = el.querySelector('form');
            f.onsubmit = function (ev) {
              ev.preventDefault();
              var m = /^(\d{1,2}):(\d{2})/.exec(f.elements.tm.value);
              if (m) { var d = new Date(e.t); d.setHours(+m[1], +m[2], 0, 0); e.t = d.toISOString(); }
              e.text = f.elements.tx.value.trim();
              l.entries.sort(function (a, b) { return a.t < b.t ? -1 : 1; }); l.started = l.entries[0].t; EALog.save(l); close(); route();
            };
            el.querySelector('[data-a=del]').onclick = function () { l.entries.splice(i, 1); if (!l.entries.length) l.started = null; else l.started = l.entries[0].t; EALog.save(l); close(); route(); };
          });
      };
    });
    var c = $('#log-clear', main); if (c) c.onclick = function () { U.confirm(S('log.clearQ'), S('log.clear'), function () { EALog.clear(); route(); }, true); };
    return function () { clearInterval(timer); };
  }
  function N() { return !!window.EANative; }

  window.EAMed = {
    load: load, card: card, filled: filled,
    render: function (p0, sub, screen) {
      if (p0 === 'medid') return sub === 'edit' ? viewEdit(screen) : viewMedid(screen);
      return sub === 'handover' ? viewHandover(screen) : viewLog(screen);
    },
    bind: function (p0, sub, main, route) {
      if (p0 === 'medid') { if (sub === 'edit') bindEdit(main, route); return null; }
      return bindLog(main, route, sub === 'handover');
    }
  };
})();
