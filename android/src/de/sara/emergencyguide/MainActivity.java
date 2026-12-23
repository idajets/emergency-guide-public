package de.sara.emergencyguide;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.telephony.TelephonyManager;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Locale;

/**
 * Offline wrapper for the Emergency Guide. The web app lives in the APK's assets and talks to the
 * phone through window.AndroidBridge (wrapped by app/native.js as EANative; API in app/NATIVE_API.md).
 * There is no INTERNET permission at all. Sensors live in Sensors.java, large-asset serving in AssetServer.java.
 */
public class MainActivity extends Activity implements LocationListener {
    private static final int REQ = 7;
    WebView web;
    android.widget.FrameLayout frame;
    final Handler ui = new Handler(Looper.getMainLooper());
    private PermissionRequest pendingWebPerm;
    private ValueCallback<Uri[]> fileChooser;
    private String backupText,backupId;
    private static final int OPEN_BACKUP=101, SAVE_BACKUP=102;
    private String pendingPermCb;
    private LocationManager location;
    private Sensors sensorsHub;
    private SensorManager sensors;
    private boolean gpsOn, torchOn, batteryOn;
    private Runnable strobeTask;
    private BroadcastReceiver batteryRx;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 21) { w.setStatusBarColor(Color.rgb(18, 20, 23)); w.setNavigationBarColor(Color.rgb(18, 20, 23)); }
        if(Build.VERSION.SDK_INT>=30)w.setDecorFitsSystemWindows(false);
        sensors = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        location = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        if((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0)WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(18, 20, 23));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        sensorsHub = new Sensors(this);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon) {
                sensorsHub.stopAll();stopGps();stopStrobe();if(torchOn)setTorch(false);watchBattery(false);
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                if(!NavigationPolicy.trustedPage(url)){v.stopLoading();v.loadUrl("file:///android_asset/app/index.html");}
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return AssetServer.serve(MainActivity.this, r); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return handle(r.getUrl()); }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return handle(Uri.parse(url)); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(!NavigationPolicy.trustedPage(view.getUrl())){callback.onReceiveValue(null);return true;}
                if(fileChooser!=null)fileChooser.onReceiveValue(null);fileChooser=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/json");
                try{startActivityForResult(intent,OPEN_BACKUP);}catch(Exception e){fileChooser=null;callback.onReceiveValue(null);}return true;
            }
            // Camera / microphone for the Morse reader (getUserMedia): ask Android first, then grant the page.
            @Override public void onPermissionRequest(final PermissionRequest req) {
                ui.post(new Runnable() { public void run() {
                    if(!NavigationPolicy.trustedPage(web.getUrl())||!NavigationPolicy.mediaOrigin(req.getOrigin().toString())){req.deny();return;}
                    for(String resource:req.getResources())if(!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)&&!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)){req.deny();return;}
                    if(pendingWebPerm!=null){req.deny();return;}
                    ArrayList<String> need = new ArrayList<>();
                    for (String r : req.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && !has(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && !has(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
                    }
                    if (need.isEmpty()) { req.grant(req.getResources()); return; }
                    pendingWebPerm = req;
                    if (Build.VERSION.SDK_INT >= 23) requestPermissions(need.toArray(new String[0]), REQ);
                }});
            }
        });
        frame=new android.widget.FrameLayout(this);frame.setBackgroundColor(Color.rgb(18,20,23));
        frame.addView(web,new android.widget.FrameLayout.LayoutParams(-1,-1));
        frame.setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener(){
            @Override public android.view.WindowInsets onApplyWindowInsets(android.view.View view,android.view.WindowInsets insets){
                if(Build.VERSION.SDK_INT>=30){android.graphics.Insets safe=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());view.setPadding(safe.left,safe.top,safe.right,safe.bottom);return android.view.WindowInsets.CONSUMED;}
                view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets.consumeSystemWindowInsets();
            }
        });
        setContentView(frame);frame.requestApplyInsets();
        if (state != null) web.restoreState(state);
        else web.loadUrl("file:///android_asset/app/index.html");
    }


    boolean has(String p) { return Build.VERSION.SDK_INT < 23 || checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    private boolean handle(Uri uri) {
        String scheme = uri.getScheme();
        if ("tel".equals(scheme)) { String n=NavigationPolicy.phone(uri.getSchemeSpecificPart(),false);if(n!=null)startSafe(new Intent(Intent.ACTION_DIAL,Uri.parse("tel:"+n)));return true; }
        if ("sms".equals(scheme) || "smsto".equals(scheme)) { startSafe(new Intent(Intent.ACTION_SENDTO, uri)); return true; }
        if (NavigationPolicy.trustedPage(uri.toString())) return false;
        return true; // block everything else: the app never goes online
    }
    private boolean startSafe(Intent i) { try { startActivity(i); return true; } catch (ActivityNotFoundException e) { return false; } catch (Exception e) { return false; } }

    void js(final String code) { ui.post(new Runnable() { public void run() { web.evaluateJavascript(code, null); } }); }
    void emit(String event, JSONObject data) { js("window.EANative&&EANative._emit(" + JSONObject.quote(event) + "," + data + ")"); }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0;
        // Location: approximate-only (user picked "approximate") still counts as granted for JS.
        for (int i = 0; i < res.length; i++) {
            boolean g = res[i] == PackageManager.PERMISSION_GRANTED;
            if (!g && Manifest.permission.ACCESS_FINE_LOCATION.equals(perms[i]) && has(Manifest.permission.ACCESS_COARSE_LOCATION)) continue;
            ok &= g;
        }
        if (pendingWebPerm != null) {
            if (ok && NavigationPolicy.trustedPage(web.getUrl())) pendingWebPerm.grant(pendingWebPerm.getResources()); else pendingWebPerm.deny();
            pendingWebPerm = null;
        }
        if (pendingPermCb != null) {
            js("window.EANative&&EANative._perm(" + JSONObject.quote(pendingPermCb) + "," + ok + ")");
            pendingPermCb = null;
        }
    }

    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==OPEN_BACKUP){ValueCallback<Uri[]> callback=fileChooser;fileChooser=null;if(callback!=null)callback.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);}
        if(request==SAVE_BACKUP){final String text=backupText,id=backupId;backupText=null;backupId=null;
            final Uri target=result==RESULT_OK&&data!=null?data.getData():null;
            if(target==null||text==null){backupResult(id,false);return;}
            new Thread(new Runnable(){public void run(){boolean ok=false;try(OutputStream out=getContentResolver().openOutputStream(target,"wt")){if(out!=null){out.write(text.getBytes(StandardCharsets.UTF_8));out.flush();ok=true;}}catch(Exception ignored){}backupResult(id,ok);}},"emergency-backup").start();
        }
    }
    private void backupResult(String id,boolean ok){try{JSONObject value=new JSONObject();value.put("id",id==null?"":id);value.put("ok",ok);emit("backupExport",value);}catch(Exception ignored){}}
    /* ---------- location: LocationManager GPS + network providers, on-device only (no Play services) ---------- */
    @Override public void onLocationChanged(Location l) {
        try { emit("location", locJson(l)); } catch (Exception ignored) {}
    }
    static JSONObject locJson(Location l) throws Exception {
        JSONObject o = new JSONObject();
        o.put("lat", l.getLatitude()); o.put("lon", l.getLongitude());
        o.put("accuracy", l.hasAccuracy() ? l.getAccuracy() : -1);
        o.put("altitude", l.hasAltitude() ? l.getAltitude() : JSONObject.NULL);
        o.put("speed", l.hasSpeed() ? l.getSpeed() : JSONObject.NULL);
        o.put("bearing", l.hasBearing() ? l.getBearing() : JSONObject.NULL);
        o.put("time", l.getTime()); o.put("provider", l.getProvider());
        return o;
    }
    @Override public void onStatusChanged(String p, int s, Bundle b) {}
    @Override public void onProviderEnabled(String p) { providerEvent(); }
    @Override public void onProviderDisabled(String p) { providerEvent(); }
    private void providerEvent() {
        try { JSONObject o = new JSONObject(); o.put("gps", location.isProviderEnabled(LocationManager.GPS_PROVIDER)); o.put("network", location.isProviderEnabled(LocationManager.NETWORK_PROVIDER)); emit("locationStatus", o); } catch (Exception ignored) {}
    }
    private boolean locPerm() { return has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION); }

    @SuppressWarnings("MissingPermission")
    private void startGps() {
        if (gpsOn || !locPerm()) return;
        try {
            boolean any = false;
            if (has(Manifest.permission.ACCESS_FINE_LOCATION) && location.getProvider(LocationManager.GPS_PROVIDER) != null) { location.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this); any = true; }
            if (location.getProvider(LocationManager.NETWORK_PROVIDER) != null) { location.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 5000, 0, this); any = true; }
            Location last = bestLast();
            if (last != null) onLocationChanged(last);
            gpsOn = any;
            providerEvent();
        } catch (Exception ignored) {}
    }
    @SuppressWarnings("MissingPermission")
    private Location bestLast() {
        Location best = null;
        if (!locPerm()) return null;
        for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER}) {
            try { Location l = location.getLastKnownLocation(p); if (l != null && (best == null || l.getTime() > best.getTime())) best = l; } catch (Exception ignored) {}
        }
        return best;
    }
    private void stopGps() { try { location.removeUpdates(this); } catch (Exception ignored) {} gpsOn = false; }

    /* ---------- torch + strobe (CameraManager.setTorchMode needs no CAMERA permission, API 23+) ---------- */
    private String torchId() {
        if (Build.VERSION.SDK_INT < 23) return null;
        try {
            CameraManager cm = (CameraManager) getSystemService(Context.CAMERA_SERVICE);
            for (String id : cm.getCameraIdList()) {
                Boolean flash = cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (flash != null && flash) return id;
            }
        } catch (Exception ignored) {}
        return null;
    }
    private boolean setTorch(boolean on) {
        String id = torchId();
        if (id == null) return false;
        try { ((CameraManager) getSystemService(Context.CAMERA_SERVICE)).setTorchMode(id, on); torchOn = on; return true; } catch (Exception e) { return false; }
    }
    /** pattern: on,off,on,off... in ms. repeat: loop forever until stopStrobe(). */
    private boolean startStrobe(final long[] pattern, final boolean repeat) {
        stopStrobe();
        if (torchId() == null || pattern.length == 0) return false;
        strobeTask = new Runnable() {
            int i = 0; final Runnable self = this;
            public void run() {
                if (strobeTask != self) return;
                if (i >= pattern.length) { if (!repeat) { setTorch(false); strobeTask = null; emitStrobe(false); return; } i = 0; }
                setTorch(i % 2 == 0);
                ui.postDelayed(this, Math.max(30, pattern[i++]));
            }
        };
        ui.post(strobeTask);
        emitStrobe(true);
        return true;
    }
    private void stopStrobe() { if (strobeTask != null) { ui.removeCallbacks(strobeTask); strobeTask = null; setTorch(false); emitStrobe(false); } }
    private void emitStrobe(boolean on) { try { JSONObject o = new JSONObject(); o.put("running", on); emit("strobe", o); } catch (Exception ignored) {} }
    /** Morse SOS (... --- ...) with a 250 ms unit, then a 7-unit word gap. */
    static long[] sosPattern(long u) {
        return new long[]{u, u, u, u, u, 3 * u, 3 * u, u, 3 * u, u, 3 * u, 3 * u, u, u, u, u, u, 7 * u};
    }
    static long[] parse(String csv) {
        if (csv == null || csv.trim().isEmpty()) return new long[0];
        String[] parts = csv.split(",");
        long[] p = new long[parts.length];
        for (int i = 0; i < parts.length; i++) { try { p[i] = Math.max(0, Math.min(60000, Long.parseLong(parts[i].trim()))); } catch (Exception e) { p[i] = 0; } }
        return p;
    }

    /* ---------- battery ---------- */
    JSONObject batteryJson() {
        JSONObject o = new JSONObject();
        try {
            Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (b != null) {
                int lvl = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                int st = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                o.put("level", lvl < 0 ? -1 : Math.round(100f * lvl / scale));
                o.put("charging", st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL);
                o.put("plugged", b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
                o.put("temperatureC", b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0);
            }
            if (Build.VERSION.SDK_INT >= 21) { android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE); if (pm != null) o.put("powerSave", pm.isPowerSaveMode()); }
        } catch (Exception ignored) {}
        return o;
    }
    private void watchBattery(boolean on) {
        if (on && batteryRx == null) {
            batteryRx = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { emit("battery", batteryJson()); } };
            registerReceiver(batteryRx, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        } else if (!on && batteryRx != null) { try { unregisterReceiver(batteryRx); } catch (Exception ignored) {} batteryRx = null; }
        batteryOn = on;
    }

    @Override protected void onPause() {
        super.onPause();
        sensorsHub.pause();
        if (gpsOn) try { location.removeUpdates(this); } catch (Exception ignored) {}
    }
    @Override protected void onResume() {
        super.onResume();
        sensorsHub.resume();
        if (gpsOn) { gpsOn = false; startGps(); }
        js("window.EANative&&EANative._emit('resume',{})");
    }
    @Override protected void onDestroy() {
        stopStrobe(); if (torchOn) setTorch(false); sensorsHub.stopAll(); stopGps(); watchBattery(false);
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE); if (v != null) v.cancel();
        super.onDestroy();
    }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override public void onBackPressed() {web.evaluateJavascript("!!(window.EAUI&&EAUI.closeSheet&&EAUI.closeSheet())",new ValueCallback<String>(){public void onReceiveValue(String closed){if(!"true".equals(closed)){if(web.canGoBack())web.goBack();else MainActivity.super.onBackPressed();}}});}

    private static final String[] LOC_PERMS = {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
    private String[] permsFor(String name) {
        if ("location".equals(name)) return LOC_PERMS;
        if ("camera".equals(name)) return new String[]{Manifest.permission.CAMERA};
        if ("microphone".equals(name)) return new String[]{Manifest.permission.RECORD_AUDIO};
        if ("activity".equals(name)) return new String[]{Manifest.permission.ACTIVITY_RECOGNITION};
        return new String[]{name};
    }
    private boolean hasNamed(String name) {
        if ("location".equals(name)) return locPerm();
        if ("activity".equals(name) && Build.VERSION.SDK_INT < 29) return true;
        return has(permsFor(name)[0]);
    }

    /** Methods callable from JavaScript as AndroidBridge.name(...). Always use EANative in JS instead. */
    class Bridge {
        @JavascriptInterface public String info() {
            try {
                JSONObject o = new JSONObject();
                TelephonyManager tm = (TelephonyManager) getSystemService(Context.TELEPHONY_SERVICE);
                o.put("preview",getPackageName().endsWith(".preview"));
                o.put("simCountry", tm != null ? tm.getSimCountryIso() : "");
                o.put("networkCountry", tm != null ? tm.getNetworkCountryIso() : "");
                o.put("locale", Locale.getDefault().toLanguageTag());
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("torch", torchId() != null);
                o.put("compass", sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) != null);
                o.put("gps", getPackageManager().hasSystemFeature(PackageManager.FEATURE_LOCATION_GPS));
                JSONObject b = batteryJson();
                o.put("battery", b.optInt("level", -1));
                o.put("charging", b.optBoolean("charging", false));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public String capabilities() {
            try {
                PackageManager pm = getPackageManager();
                JSONObject o = sensorsHub.capabilities();
                o.put("torch", torchId() != null);
                o.put("gps", pm.hasSystemFeature(PackageManager.FEATURE_LOCATION_GPS) && location.getProvider(LocationManager.GPS_PROVIDER) != null);
                o.put("networkLocation", location.getProvider(LocationManager.NETWORK_PROVIDER) != null);
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                o.put("vibrator", v != null && v.hasVibrator());
                o.put("vibrationAmplitude", v != null && Build.VERSION.SDK_INT >= 26 && v.hasAmplitudeControl());
                o.put("telephony", pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY));
                o.put("dialer", new Intent(Intent.ACTION_DIAL, Uri.parse("tel:112")).resolveActivity(pm) != null);
                o.put("sms", new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")).resolveActivity(pm) != null);
                o.put("microphone", pm.hasSystemFeature(PackageManager.FEATURE_MICROPHONE));
                o.put("camera", pm.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY));
                o.put("battery", true);
                o.put("assetServer", AssetServer.ORIGIN);
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("bridgeVersion", 3);
                o.put("preview",getPackageName().endsWith(".preview"));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        /* torch & strobe */
        @JavascriptInterface public boolean torch(final boolean on) { ui.post(new Runnable() { public void run() { MainActivity.this.stopStrobe(); setTorch(on); } }); return torchId() != null; }
        @JavascriptInterface public boolean strobe(final String patternCsv, final boolean repeat) {
            final long[] p = parse(patternCsv);
            ui.post(new Runnable() { public void run() { startStrobe(p, repeat); } });
            return torchId() != null && p.length > 0;
        }
        @JavascriptInterface public boolean strobeSos(final int unitMs) {
            ui.post(new Runnable() { public void run() { startStrobe(sosPattern(unitMs > 0 ? Math.max(100, Math.min(1000, unitMs)) : 250), true); } });
            return torchId() != null;
        }
        @JavascriptInterface public void stopStrobe() { ui.post(new Runnable() { public void run() { MainActivity.this.stopStrobe(); } }); }
        /* vibration */
        @JavascriptInterface public void vibrate(String patternCsv) { vibrateRepeat(patternCsv, -1); }
        /** repeat = index in the pattern to loop from, -1 = once. Pattern is vibrate,pause,vibrate,... in ms. */
        @JavascriptInterface public void vibrateRepeat(String patternCsv, int repeat) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null) return;
            long[] parts = parse(patternCsv);
            if (parts.length == 0 || (parts.length == 1 && parts[0] == 0)) { v.cancel(); return; }
            long[] p = new long[parts.length + 1]; p[0] = 0;
            System.arraycopy(parts, 0, p, 1, parts.length);
            int rep = repeat < 0 || repeat >= parts.length ? -1 : repeat + 1;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(p, rep)); else v.vibrate(p, rep);
        }
        /* screen */
        @JavascriptInterface public void keepScreenOn(final boolean on) {
            ui.post(new Runnable() { public void run() {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }});
        }
        /** Status + navigation bar colour to match the page theme ("#RRGGBB"); lightBg = dark icons (Android 6+/8+). */
        @JavascriptInterface public void systemBars(final String hex, final boolean lightBg) {
            ui.post(new Runnable() { public void run() {
                if (Build.VERSION.SDK_INT < 21) return;
                int c; try { c = Color.parseColor(hex); } catch (Exception e) { return; }
                Window w = getWindow(); w.setStatusBarColor(c); w.setNavigationBarColor(c); web.setBackgroundColor(c);if(frame!=null)frame.setBackgroundColor(c);
                int f = w.getDecorView().getSystemUiVisibility();
                if (Build.VERSION.SDK_INT >= 23) f = lightBg ? (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
                if (Build.VERSION.SDK_INT >= 26) f = lightBg ? (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                w.getDecorView().setSystemUiVisibility(f);
            }});
        }
        @JavascriptInterface public void brightness(final float level) {
            ui.post(new Runnable() { public void run() {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.screenBrightness = level < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(0.01f, Math.min(1f, level));
                getWindow().setAttributes(lp);
            }});
        }
        /* permissions */
        @JavascriptInterface public boolean hasPermission(String name) { return hasNamed(name); }
        @JavascriptInterface public void requestPermission(final String name, final String cb) {
            ui.post(new Runnable() { public void run() {
                if (hasNamed(name)) { js("window.EANative&&EANative._perm(" + JSONObject.quote(cb) + ",true)"); return; }
                pendingPermCb = cb;
                if (Build.VERSION.SDK_INT >= 23) requestPermissions(permsFor(name), REQ);
            }});
        }
        /** which: "app" (this app's settings) | "location" | "battery". */
        @JavascriptInterface public boolean openSettings(String which) {
            Intent i;
            if ("location".equals(which)) i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            else if ("battery".equals(which) && Build.VERSION.SDK_INT >= 22) i = new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS);
            else i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
            return startSafe(i);
        }
        /* sensors */
        @JavascriptInterface public void compass(final boolean on) { ui.post(new Runnable() { public void run() { sensorsHub.compass(on); } }); }
        @JavascriptInterface public boolean barometer(final boolean on) { ui.post(new Runnable() { public void run() { sensorsHub.barometer(on); } }); return sensorsHub.hasBarometer(); }
        @JavascriptInterface public boolean motion(final boolean on, final int hz) { ui.post(new Runnable() { public void run() { sensorsHub.motion(on, hz); } }); return sensorsHub.hasAccelerometer(); }
        @JavascriptInterface public boolean fallDetection(final boolean on, final String configJson) { ui.post(new Runnable() { public void run() { sensorsHub.fall(on, configJson); } }); return sensorsHub.hasAccelerometer(); }
        @JavascriptInterface public boolean steps(final boolean on) { ui.post(new Runnable() { public void run() { sensorsHub.steps(on); } }); return sensorsHub.hasStepCounter(); }
        /* location */
        @JavascriptInterface public void gps(final boolean on) { ui.post(new Runnable() { public void run() { if (on) startGps(); else stopGps(); } }); }
        @JavascriptInterface public String lastLocation() { try { Location l = bestLast(); return l == null ? "null" : locJson(l).toString(); } catch (Exception e) { return "null"; } }
        @JavascriptInterface public String locationStatus() {
            try { JSONObject o = new JSONObject(); o.put("permission", locPerm()); o.put("precise", has(Manifest.permission.ACCESS_FINE_LOCATION)); o.put("gps", location.isProviderEnabled(LocationManager.GPS_PROVIDER)); o.put("network", location.isProviderEnabled(LocationManager.NETWORK_PROVIDER)); return o.toString(); } catch (Exception e) { return "{}"; }
        }
        /* battery */
        @JavascriptInterface public String battery() { return batteryJson().toString(); }
        @JavascriptInterface public void watchBattery(final boolean on) { ui.post(new Runnable() { public void run() { MainActivity.this.watchBattery(on); } }); }
        /* phone, SMS, share: the user always presses call / send themselves */
        @JavascriptInterface public boolean dial(String number) {
            String n=NavigationPolicy.phone(number,false);if(n==null)return false;
            return startSafe(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:"+Uri.encode(n))));
        }
        @JavascriptInterface public boolean sms(String number, String body) {
            String n=NavigationPolicy.phone(number,true);if(n==null || (body!=null && body.length()>32768))return false;
            Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(n)));
            if (body != null) i.putExtra("sms_body", body);
            return startSafe(i);
        }
        @JavascriptInterface public boolean share(String text) {
            Intent i = new Intent(Intent.ACTION_SEND); i.setType("text/plain"); i.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
            return startSafe(Intent.createChooser(i, null));
        }
        @JavascriptInterface public boolean copy(String text) {
            try { ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE); cm.setPrimaryClip(ClipData.newPlainText("Emergency Guide", text == null ? "" : text)); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean exportBackup(final String id,final String text){
            if(id==null||!id.matches("backup[0-9]+")||text==null||text.length()>262144)return false;
            ui.post(new Runnable(){public void run(){
                if(backupText!=null){backupResult(id,false);return;}
                backupText=text;backupId=id;
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/json");intent.putExtra(Intent.EXTRA_TITLE,"Emergency-Guide-backup.json");
                try{startActivityForResult(intent,SAVE_BACKUP);}catch(Exception e){backupText=null;backupId=null;backupResult(id,false);}
            }});return true;
        }
        /* bundled assets (maps, audio, data): sizes and random-access reads */
        @JavascriptInterface public double assetSize(String path) { return AssetServer.size(MainActivity.this, path); }
        @JavascriptInterface public String assetRead(String path, double offset, int length) { return AssetServer.readBase64(MainActivity.this, path, (long) offset, length); }
        @JavascriptInterface public String assetList(String dir) { return AssetServer.list(MainActivity.this, dir); }
    }
}
