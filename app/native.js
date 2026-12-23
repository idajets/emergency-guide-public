/* EANative: one API for phone features, used by the app and the tools.
   In the Android APK it calls the native bridge (window.AndroidBridge); in a browser it falls back
   to web APIs where they exist. Everything works offline. Full API and events: app/NATIVE_API.md.
   All methods are safe to call when unsupported; check EANative.capabilities() first. */
(function () {
  'use strict';
  var A = window.AndroidBridge || null;
  var listeners = {}, permCbs = {}, seq = 0;
  var webGeoId = null, webTorchTrack = null, wakeLock = null, compassHandler = null, webMotion = null;

  function emit(ev, data) { (listeners[ev] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }

  var N = {
    isAndroid: !!A,
    _emit: emit,
    _perm: function (id, ok) { var cb = permCbs[id]; delete permCbs[id]; if (cb) cb(!!ok); },
    on: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    off: function (ev, fn) { listeners[ev] = (listeners[ev] || []).filter(function (f) { return f !== fn; }); },

    /** Device facts: { simCountry, networkCountry, locale, torch, compass, gps, battery, charging } */
    info: function () {
      if (A) { try { return JSON.parse(A.info()); } catch (e) {} }
      return { locale: navigator.language || 'en', torch: false, compass: 'DeviceOrientationEvent' in window, gps: 'geolocation' in navigator };
    },

    /** Two-letter country code (upper case) or '' when unknown. Only trusted sources: the user's choice in Settings,
        then mobile network, then SIM. Never the language setting (an en-US phone in Germany must not show 911). */
    country: function () {
      try { var manual = JSON.parse(localStorage.getItem('ea.country') || 'null'); if (typeof manual==='string' && /^[a-z]{2}$/i.test(manual) && (!window.EA_COUNTRIES || EA_COUNTRIES[manual.toUpperCase()])) return manual.toUpperCase(); } catch (e) {}
      var i = N.info();
      var c = i.networkCountry || i.simCountry || '';
      return typeof c==='string' && /^[a-z]{2}$/i.test(c)?c.toUpperCase():'';
    },

    /** Resolves true when the permission ('camera' | 'microphone' | 'location' | 'activity') is granted. */
    requestPermission: function (name) {
      return new Promise(function (res) {
        if (!A) return res(true); // browsers ask on first use themselves
        if (A.hasPermission(name)) return res(true);
        var id = 'p' + (++seq); permCbs[id] = res; A.requestPermission(name, id);
      });
    },

    /** Real camera torch. Resolves true when it worked. */
    torch: function (on) {
      if (A) return Promise.resolve(A.torch(!!on));
      if (!on) { if (webTorchTrack) { webTorchTrack.stop(); webTorchTrack = null; } return Promise.resolve(true); }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(false);
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
        var t = s.getVideoTracks()[0], caps = t.getCapabilities ? t.getCapabilities() : {};
        if (!caps.torch) { t.stop(); return false; }
        webTorchTrack = t;
        return t.applyConstraints({ advanced: [{ torch: true }] }).then(function () { return true; });
      }).catch(function () { return false; });
    },

    /** Vibration pattern in ms, e.g. [200,100,200]; [] or 0 stops. */
    vibrate: function (pattern) {
      var p = Array.isArray(pattern) ? pattern : (pattern ? [pattern] : []);
      if (A) { A.vibrate(p.join(',') || '0'); return true; }
      return navigator.vibrate ? navigator.vibrate(p.length ? p : 0) : false;
    },

    keepScreenOn: function (on) {
      if (A) { A.keepScreenOn(!!on); return; }
      if (!('wakeLock' in navigator)) return;
      if (on && !wakeLock) navigator.wakeLock.request('screen').then(function (w) { wakeLock = w; w.addEventListener('release', function () { wakeLock = null; }); }).catch(function () {});
      if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
    },

    /** Screen brightness 0.01 to 1 for this app only (Android); -1 restores the system setting. */
    brightness: function (level) { if (A) A.brightness(level); },
    /** Status/navigation bar colour for the current theme (Android; no-op elsewhere). */
    systemBars: function (hex, lightBg) { if (A && A.systemBars) A.systemBars(hex, !!lightBg); },

    startCompass: function () {
      if (A) { A.compass(true); return; }
      if (compassHandler) return;
      compassHandler = function (e) {
        var h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? (360 - e.alpha) % 360 : null;
        if (h != null) emit('compass', { heading: h, pitch: e.beta, roll: e.gamma });
      };
      window.addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', compassHandler);
    },
    stopCompass: function () {
      if (A) { A.compass(false); return; }
      if (compassHandler) { window.removeEventListener('deviceorientationabsolute', compassHandler); window.removeEventListener('deviceorientation', compassHandler); compassHandler = null; }
    },

    /** GPS works without internet; the first fix outdoors can take a few minutes. */
    startGps: function () {
      if (A) { return N.requestPermission('location').then(function (ok) { if (ok) A.gps(true); return ok; }); }
      if (!navigator.geolocation) return Promise.resolve(false);
      if (webGeoId === null) webGeoId = navigator.geolocation.watchPosition(function (p) {
        emit('location', { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, altitude: p.coords.altitude, time: p.timestamp });
      }, function (e) { emit('locationError',{code:e.code,message:e.message}); }, { enableHighAccuracy: true, maximumAge: 5000, timeout:20000 });
      return Promise.resolve(true);
    },
    stopGps: function () {
      if (A) { A.gps(false); return; }
      if (webGeoId !== null) { navigator.geolocation.clearWatch(webGeoId); webGeoId = null; }
    },

    /** What this phone can do: { compass:'rotationVector'|'accelMag'|'none', torch, gps, networkLocation, barometer,
        accelerometer, gyroscope, stepCounter, fallDetection, vibrator, dialer, sms, microphone, camera, assetServer, bridgeVersion } */
    capabilities: function () {
      if (A && A.capabilities) { try { return JSON.parse(A.capabilities()); } catch (e) {} }
      var i = N.info();
      return { compass: i.compass ? 'web' : 'none', torch: false, gps: !!i.gps, networkLocation: false, barometer: false,
        accelerometer: 'DeviceMotionEvent' in window, gyroscope: false, stepCounter: false, fallDetection: 'DeviceMotionEvent' in window,
        vibrator: !!navigator.vibrate, dialer: true, sms: true, microphone: !!(navigator.mediaDevices), camera: !!(navigator.mediaDevices),
        assetServer: null, bridgeVersion: 0 };
    },

    /** Torch strobe. pattern = [on, off, on, off, ...] ms; repeat loops until stopStrobe(). Native timing on Android. */
    strobe: function (pattern, repeat) {
      if (A && A.strobe) return A.strobe(pattern.join(','), !!repeat);
      return false;
    },
    /** Morse SOS (... --- ...) on the torch, looping. unitMs default 250. */
    strobeSos: function (unitMs) { if (A && A.strobeSos) return A.strobeSos(unitMs || 250); return false; },
    stopStrobe: function () { if (A && A.stopStrobe) A.stopStrobe(); },

    /** Looping vibration: pattern [vibrate, pause, ...] ms, loops from index `from` (default 0). vibrate([]) stops. */
    vibrateLoop: function (pattern, from) {
      if (A && A.vibrateRepeat) { A.vibrateRepeat(pattern.join(','), from || 0); return true; }
      return false;
    },

    /** Barometer, about 1 Hz: event 'pressure' { hPa, altitudeStd, time }. Returns false when the phone has none. */
    startBarometer: function () { return A && A.barometer ? A.barometer(true) : false; },
    stopBarometer: function () { if (A && A.barometer) A.barometer(false); },

    /** Accelerometer stream: event 'motion' { x, y, z (m/s²), g, time } at hz (1-50, default 20). */
    startMotion: function (hz) {
      if (A && A.motion) return A.motion(true, hz || 20);
      if (!('DeviceMotionEvent' in window)) return false;
      if (!webMotion) { webMotion = function (e) { var a = e.accelerationIncludingGravity; if (!a) return; var g = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) / 9.80665; emit('motion', { x: a.x, y: a.y, z: a.z, g: g, time: Date.now() }); }; window.addEventListener('devicemotion', webMotion); }
      return true;
    },
    stopMotion: function () { if (A && A.motion) A.motion(false, 0); else if (webMotion) { window.removeEventListener('devicemotion', webMotion); webMotion = null; } },

    /** Fall/crash candidates: event 'fallCandidate' { peakG, impactTime, time, freefall } after a hard impact followed by
        stillness. Only a candidate: the page must show a cancelable countdown; nothing here ever calls or texts.
        config (optional): { impactG: 3.0, stillTolG: 0.3, stillForMs: 2000, windowMs: 6000 }. Foreground only. */
    startFallDetection: function (config) { return A && A.fallDetection ? A.fallDetection(true, JSON.stringify(config || {})) : false; },
    stopFallDetection: function () { if (A && A.fallDetection) A.fallDetection(false, ''); },

    /** Step counter since start: event 'steps' { steps, time }. Needs requestPermission('activity') on Android 10+. */
    startSteps: function () { return A && A.steps ? N.requestPermission('activity').then(function (ok) { return ok && A.steps(true); }) : Promise.resolve(false); },
    stopSteps: function () { if (A && A.steps) A.steps(false); },

    /** Last known position (any provider) or null. */
    lastLocation: function () { if (A && A.lastLocation) { try { return JSON.parse(A.lastLocation()); } catch (e) {} } return null; },
    /** { permission, precise, gps, network } — whether location is allowed and switched on. Event 'locationStatus' on change. */
    locationStatus: function () { if (A && A.locationStatus) { try { return JSON.parse(A.locationStatus()); } catch (e) {} } return { permission: true, precise: true, gps: !!navigator.geolocation, network: false }; },

    /** { level 0-100, charging, plugged, temperatureC, powerSave }. watchBattery(true) emits 'battery' on change. */
    battery: function () {
      if (A && A.battery) { try { return Promise.resolve(JSON.parse(A.battery())); } catch (e) {} }
      if (navigator.getBattery) return navigator.getBattery().then(function (b) { return { level: Math.round(b.level * 100), charging: b.charging }; });
      return Promise.resolve({ level: -1, charging: false });
    },
    watchBattery: function (on) { if (A && A.watchBattery) A.watchBattery(!!on); },

    /** Opens the dialer with the number filled in (default 112). The user presses call; the app never calls. */
    dial: function (number) {
      if (A && A.dial) return A.dial(number || '112');
      location.href = 'tel:' + encodeURIComponent(number || '112'); return true;
    },
    /** Opens the SMS app with recipient and text filled in. The user presses send. */
    sms: function (number, body) {
      if (A && A.sms) return A.sms(number || '', body || '');
      location.href = 'sms:' + encodeURIComponent(number || '') + '?body=' + encodeURIComponent(body || ''); return true;
    },
    exportBackup: A && A.exportBackup ? function(text){
      return new Promise(function(resolve){var id='backup'+(++seq);function done(e){if(e.id!==id)return;N.off('backupExport',done);resolve(e.ok===true);}N.on('backupExport',done);try{if(!A.exportBackup(id,text)){N.off('backupExport',done);resolve(false);}}catch(_){N.off('backupExport',done);resolve(false);}});
    } : null,
    share: function (text) {
      if (A && A.share) return A.share(text);
      if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return true; }
      return false;
    },
    copy: function (text) {
      if (A && A.copy) return Promise.resolve(A.copy(text));
      if (navigator.clipboard) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
      return Promise.resolve(false);
    },
    /** Opens Android settings: 'app' | 'location' | 'battery'. */
    openSettings: function (which) { return A && A.openSettings ? A.openSettings(which || 'app') : false; },

    /** URL for a bundled asset (path relative to the APK assets root, e.g. 'app/maps/de.pmtiles').
        On Android this is https://ea.assets/... which supports fetch() and HTTP Range; elsewhere a relative URL. */
    assetUrl: function (path) {
      var c = N.capabilities();
      if (c.assetServer) return c.assetServer + String(path).replace(/^\/+/, '');
      return '../' + String(path).replace(/^\/+/, ''); // relative to a page in app/
    },
    /** Byte size of a bundled asset, -1 when missing (Android only; elsewhere null). */
    assetSize: function (path) { return A && A.assetSize ? A.assetSize(path) : null; },
    /** Random-access read: resolves a Uint8Array (Android bridge; max 8 MB per call). */
    assetRead: function (path, offset, length) {
      if (A && A.assetRead) {
        var b64 = A.assetRead(path, offset, length), bin = atob(b64), out = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return Promise.resolve(out);
      }
      return fetch(N.assetUrl(path), { headers: { Range: 'bytes=' + offset + '-' + (offset + length - 1) } }).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); });
    },
    assetList: function (dir) { if (A && A.assetList) { try { return JSON.parse(A.assetList(dir || '')); } catch (e) {} } return []; },

    /** Camera or microphone stream for the Morse reader: { video: true } or { audio: true }. */
    media: function (constraints) {
      var need = constraints.video ? 'camera' : 'microphone';
      return N.requestPermission(need).then(function (ok) {
        if (!ok) throw new Error('permission denied');
        return navigator.mediaDevices.getUserMedia(constraints);
      });
    }
  };
  window.EANative = N;
})();
