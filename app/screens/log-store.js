/* Casualty log store (specs/medical-id-and-log.md): localStorage 'ea.log', times stored as ISO UTC,
   always shown in the phone's local time. Used by the log screen, CPR mode and the tourniquet flow step. */
(function () {
  'use strict';
  var KEY = 'ea.log';
  var TYPES = ['cpr_start', 'cpr_stop', 'aed_on', 'aed_shock', 'tourniquet', 'adrenaline', 'med', 'breathing', 'responsive', 'unresponsive', 'vomit', 'seizure', 'note'];
  function load() {
    var l = null; try { l = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!l || !Array.isArray(l.entries)) l = { v: 1, started: null, entries: [] };
    l.entries=l.entries.filter(function(e){return e && typeof e==='object' && typeof e.t==='string' && isFinite(Date.parse(e.t)) && TYPES.indexOf(e.type==='shock'?'aed_shock':e.type)>=0 && typeof e.text==='string';}).slice(-500);
    l.entries.forEach(function (e) { if (e.type === 'shock') e.type = 'aed_shock'; }); // renamed in dc9b84e
    return l;
  }
  function save(l) { localStorage.setItem(KEY, JSON.stringify(l)); }
  function now() { return new Date().toISOString(); } // always UTC, ends in Z
  function add(type, text) {
    var l = load(), e = { t: now(), type: type, text: text || '' };
    if (!l.started) l.started = e.t;
    if(TYPES.indexOf(type)<0||e.text.length>1000||l.entries.length>=500){if(window.EAUI)EAUI.toast('Event not saved: invalid data or log limit reached. Export/clear the log when safe.');return null;}
    l.entries.push(e);try{save(l);return e;}catch(_){if(window.EAUI)EAUI.toast('Event could not be saved. Free device storage; first-aid tools remain available.');return null;}
  }
  function remove(entry) {
    var l = load();
    l.entries = l.entries.filter(function (x) { return !(x.t === entry.t && x.type === entry.type && x.text === entry.text); });
    if (!l.entries.length) l.started = null;
    save(l);
  }
  /** Adds an entry automatically with a "Logged" toast and 5 s undo (spec: auto-add). */
  function auto(type, undone) {
    var e = add(type);
    if (!e)return null;
    if (window.EAUI) EAUI.toast(EAUI.t('log.logged', { what: EAUI.t('log.t.' + type) }), function () { remove(e); if(undone)undone(); });
    return e;
  }
  function last(type) { var l = load(); for (var i = l.entries.length - 1; i >= 0; i--) if (l.entries[i].type === type) return l.entries[i]; return null; }
  function hhmm(iso) { var d = new Date(iso); return isNaN(d) ? '' : ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function dur(ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; s %= 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s).slice(-2); }
  window.EALog = { TYPES: TYPES, load: load, save: save, add: add, remove: remove, auto: auto, last: last, hhmm: hhmm, dur: dur,
    clear: function () { localStorage.removeItem(KEY); } };
})();
