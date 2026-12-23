/* Language system. Each language is one file, i18n/<code>.js, calling EAI18N.add(code, strings).
   Add the file to index.html and to LANGS below. Missing strings fall back to English.
   Content pages use the "lang" and "translationOf" front-matter fields instead. */
(function () {
  var LANGS = {
    en: { name: 'English', dir: 'ltr' }, de: { name: 'Deutsch', dir: 'ltr' }, fr: { name: 'Français', dir: 'ltr' },
    es: { name: 'Español', dir: 'ltr' }, it: { name: 'Italiano', dir: 'ltr' }, pl: { name: 'Polski', dir: 'ltr' },
    uk: { name: 'Українська', dir: 'ltr' }, tr: { name: 'Türkçe', dir: 'ltr' }, ar: { name: 'العربية', dir: 'rtl' }
  };
  var strings = {};
  window.EAI18N = {
    langs: LANGS,
    add: function (code, table) { strings[code] = Object.assign(strings[code] || {}, table); },
    available: function () { return Object.keys(LANGS).filter(function (c) { return strings[c]; }); },
    dir: function (code) { return (LANGS[code] || {}).dir || 'ltr'; },
    t: function (code, key, vars) {
      var s = (strings[code] && strings[code][key]) || (strings.en && strings.en[key]) || key;
      if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
      return s;
    },
    /** Best supported language for the device, e.g. 'de-AT' gives 'de'. */
    detect: function () {
      var prefs = (navigator.languages || [navigator.language || 'en']);
      for (var i = 0; i < prefs.length; i++) { var c = String(prefs[i]).slice(0, 2).toLowerCase(); if (strings[c]) return c; }
      return 'en';
    }
  };
})();
