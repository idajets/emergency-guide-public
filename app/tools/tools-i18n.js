/* Tools translation. Strings are keyed by their English text, stored as "tl:<English>" in EAI18N,
   so adding a language = one file tools/i18n/<code>.js. Text nodes and placeholder/aria-label/title
   attributes are translated automatically, including ones added later (MutationObserver).
   Mark user data with data-no-i18n so it is never translated. */
(function () {
  "use strict";
  var I = window.EAI18N, lang = "en";
  try { var s = JSON.parse(localStorage.getItem("ea.settings") || "null"); lang = (s && s.lang) || (I ? I.detect() : "en"); } catch (e) {}
  if (!I || !(I.langs || {})[lang]) lang = "en";
  function look(en) {
    if (lang === "en" || !I) return null;
    var k = "tl:" + en, v = I.t(lang, k);
    return v === k ? null : v;
  }
  window.tt = function (en, vars) {
    var s = look(en) || en;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  };
  window.ttLang = lang;
  if (lang === "en") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = I.dir(lang);
  var ATTRS = ["placeholder", "aria-label", "title"];
  function skip(n) { for (var e = n.nodeType === 1 ? n : n.parentNode; e && e.nodeType === 1; e = e.parentNode) { if (e.hasAttribute("data-no-i18n")) return true; if (e.tagName === "SCRIPT" || e.tagName === "STYLE" || e.tagName === "TEXTAREA") return true; } return false; }
  function doText(n) {
    var raw = n.nodeValue, t = raw.trim(); if (!t || !/[A-Za-z]/.test(t) || skip(n)) return;
    var v = look(t); if (v != null) n.nodeValue = raw.replace(t, v);
  }
  function doEl(e) {
    if (skip(e)) return;
    ATTRS.forEach(function (a) { var v = e.getAttribute && e.getAttribute(a); if (v) { var x = look(v); if (x != null) e.setAttribute(a, x); } });
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  function start() {
    walk(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doEl(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
