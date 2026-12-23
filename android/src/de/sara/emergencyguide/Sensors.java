package de.sara.emergencyguide;

import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.content.Context;
import org.json.JSONObject;

/**
 * All motion / environment sensors for EANative. Each feature has its own listener so they can run together.
 * Events go to JS through MainActivity.emit. Everything stays on the phone; nothing is stored here.
 * Sensors only run while the app is in the foreground (Android limits background sensor access);
 * they pause in onPause and resume in onResume.
 */
class Sensors {
    private final MainActivity a;
    private final SensorManager sm;
    private boolean compassOn, baroOn, motionOn, fallOn, stepsOn, paused;
    private int motionHz = 20;

    Sensors(MainActivity a) { this.a = a; sm = (SensorManager) a.getSystemService(Context.SENSOR_SERVICE); }

    private Sensor s(int type) { return sm == null ? null : sm.getDefaultSensor(type); }
    boolean hasBarometer() { return s(Sensor.TYPE_PRESSURE) != null; }
    boolean hasAccelerometer() { return s(Sensor.TYPE_ACCELEROMETER) != null; }
    boolean hasStepCounter() { return s(Sensor.TYPE_STEP_COUNTER) != null; }

    JSONObject capabilities() throws Exception {
        JSONObject o = new JSONObject();
        boolean rv = s(Sensor.TYPE_ROTATION_VECTOR) != null, acc = hasAccelerometer(), mag = s(Sensor.TYPE_MAGNETIC_FIELD) != null;
        o.put("compass", rv ? "rotationVector" : (acc && mag ? "accelMag" : "none"));
        o.put("rotationVector", rv); o.put("accelerometer", acc); o.put("magnetometer", mag);
        o.put("gyroscope", s(Sensor.TYPE_GYROSCOPE) != null);
        o.put("barometer", hasBarometer());
        o.put("stepCounter", hasStepCounter());
        o.put("light", s(Sensor.TYPE_LIGHT) != null);
        o.put("fallDetection", acc);
        return o;
    }

    /* ---------------- compass / orientation (heading, pitch, roll for the level) ---------------- */
    private final float[] rot = new float[9], orient = new float[3];
    private float[] grav, mag;
    private long lastCompass; private int magAccuracy = -1;
    private final SensorEventListener compassL = new SensorEventListener() {
        public void onSensorChanged(SensorEvent e) {
            int t = e.sensor.getType();
            if (t == Sensor.TYPE_ROTATION_VECTOR) SensorManager.getRotationMatrixFromVector(rot, e.values);
            else {
                if (t == Sensor.TYPE_ACCELEROMETER) grav = lowPass(e.values, grav);
                if (t == Sensor.TYPE_MAGNETIC_FIELD) mag = lowPass(e.values, mag);
                if (grav == null || mag == null || !SensorManager.getRotationMatrix(rot, null, grav, mag)) return;
            }
            long now = System.currentTimeMillis();
            if (now - lastCompass < 80) return;
            lastCompass = now;
            SensorManager.getOrientation(rot, orient);
            try {
                JSONObject o = new JSONObject();
                o.put("heading", (Math.toDegrees(orient[0]) + 360) % 360);
                o.put("pitch", Math.toDegrees(orient[1]));
                o.put("roll", Math.toDegrees(orient[2]));
                o.put("accuracy", magAccuracy); // 0 unreliable .. 3 high; -1 unknown. Below 2: ask to move phone in a figure 8.
                o.put("source", t == Sensor.TYPE_ROTATION_VECTOR ? "rotationVector" : "accelMag");
                a.emit("compass", o);
            } catch (Exception ignored) {}
        }
        public void onAccuracyChanged(Sensor sensor, int acc) {
            if (sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD || sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) magAccuracy = acc;
        }
    };
    private static float[] lowPass(float[] in, float[] out) {
        if (out == null) return in.clone();
        for (int i = 0; i < 3; i++) out[i] = out[i] + 0.2f * (in[i] - out[i]);
        return out;
    }
    void compass(boolean on) { compassOn = on; if (on) regCompass(); else sm.unregisterListener(compassL); }
    private void regCompass() {
        if (paused || sm == null) return;
        Sensor r = s(Sensor.TYPE_ROTATION_VECTOR);
        if (r != null) sm.registerListener(compassL, r, SensorManager.SENSOR_DELAY_UI);
        else {
            Sensor ac = s(Sensor.TYPE_ACCELEROMETER), m = s(Sensor.TYPE_MAGNETIC_FIELD);
            if (ac != null) sm.registerListener(compassL, ac, SensorManager.SENSOR_DELAY_UI);
            if (m != null) sm.registerListener(compassL, m, SensorManager.SENSOR_DELAY_UI);
        }
        Sensor m = s(Sensor.TYPE_MAGNETIC_FIELD);
        if (r != null && m != null) sm.registerListener(compassL, m, SensorManager.SENSOR_DELAY_NORMAL); // only for accuracy reports
    }

    /* ---------------- barometer: hPa about once a second ---------------- */
    private long lastBaro;
    private final SensorEventListener baroL = new SensorEventListener() {
        public void onSensorChanged(SensorEvent e) {
            long now = System.currentTimeMillis();
            if (now - lastBaro < 1000) return;
            lastBaro = now;
            try {
                JSONObject o = new JSONObject();
                o.put("hPa", e.values[0]);
                o.put("altitudeStd", SensorManager.getAltitude(SensorManager.PRESSURE_STANDARD_ATMOSPHERE, e.values[0])); // vs 1013.25 hPa, indicative only
                o.put("time", now);
                a.emit("pressure", o);
            } catch (Exception ignored) {}
        }
        public void onAccuracyChanged(Sensor s, int acc) {}
    };
    void barometer(boolean on) { baroOn = on; if (on) regBaro(); else sm.unregisterListener(baroL); }
    private void regBaro() { Sensor p = s(Sensor.TYPE_PRESSURE); if (!paused && p != null) sm.registerListener(baroL, p, SensorManager.SENSOR_DELAY_NORMAL); }

    /* ---------------- step counter (way-back tracker helper) ---------------- */
    private float stepBase = -1;
    private final SensorEventListener stepL = new SensorEventListener() {
        public void onSensorChanged(SensorEvent e) {
            if (stepBase < 0) stepBase = e.values[0];
            try { JSONObject o = new JSONObject(); o.put("steps", (int) (e.values[0] - stepBase)); o.put("time", System.currentTimeMillis()); a.emit("steps", o); } catch (Exception ignored) {}
        }
        public void onAccuracyChanged(Sensor s, int acc) {}
    };
    void steps(boolean on) { stepsOn = on; if (on) { stepBase = -1; regSteps(); } else sm.unregisterListener(stepL); }
    private void regSteps() { Sensor p = s(Sensor.TYPE_STEP_COUNTER); if (!paused && p != null) sm.registerListener(stepL, p, SensorManager.SENSOR_DELAY_NORMAL); }
    // Note: TYPE_STEP_COUNTER needs ACTIVITY_RECOGNITION on Android 10+; request via EANative.requestPermission('activity').

    /* ---------------- accelerometer stream + fall-candidate detector ---------------- */
    private long lastMotion;
    // fall detector config (g units, ms); defaults are deliberately conservative and need field testing.
    private double impactG = 3.0, stillTolG = 0.3, freefallG = 0.5;
    private long stillAfterMs = 1000, stillForMs = 2000, windowMs = 6000, refractoryMs = 15000;
    private int fState = 0; // 0 idle, 1 after impact (waiting for stillness)
    private long impactAt, stillSince, lastFreefall, lastCandidate;
    private double peakG;
    private final SensorEventListener motionL = new SensorEventListener() {
        public void onSensorChanged(SensorEvent e) {
            float x = e.values[0], y = e.values[1], z = e.values[2];
            double g = Math.sqrt(x * x + y * y + z * z) / SensorManager.GRAVITY_EARTH;
            long now = System.currentTimeMillis();
            if (motionOn && now - lastMotion >= 1000 / motionHz) {
                lastMotion = now;
                try { JSONObject o = new JSONObject(); o.put("x", x); o.put("y", y); o.put("z", z); o.put("g", g); o.put("time", now); a.emit("motion", o); } catch (Exception ignored) {}
            }
            if (fallOn) fallStep(g, now);
        }
        public void onAccuracyChanged(Sensor s, int acc) {}
    };
    private void fallStep(double g, long now) {
        if (g < freefallG) lastFreefall = now;
        if (fState == 0) {
            if (g >= impactG && now - lastCandidate > refractoryMs) { fState = 1; impactAt = now; peakG = g; stillSince = 0; }
            return;
        }
        if (now - impactAt < stillAfterMs) { peakG = Math.max(peakG, g); return; }
        if (Math.abs(g - 1.0) <= stillTolG) {
            if (stillSince == 0) stillSince = now;
            if (now - stillSince >= stillForMs) {
                fState = 0; lastCandidate = now;
                try {
                    JSONObject o = new JSONObject();
                    o.put("peakG", peakG); o.put("impactTime", impactAt); o.put("time", now);
                    o.put("freefall", impactAt - lastFreefall < 1500);
                    a.emit("fallCandidate", o); // JS shows a cancelable countdown. Native never calls or texts.
                } catch (Exception ignored) {}
            }
        } else stillSince = 0;
        if (fState == 1 && now - impactAt > windowMs) fState = 0;
    }
    void motion(boolean on, int hz) { motionOn = on; motionHz = Math.max(1, Math.min(50, hz <= 0 ? 20 : hz)); regMotion(); }
    void fall(boolean on, String cfg) {
        if (cfg != null && !cfg.isEmpty()) {
            try {
                JSONObject c = new JSONObject(cfg);
                impactG = c.optDouble("impactG", impactG); stillTolG = c.optDouble("stillTolG", stillTolG);
                stillForMs = c.optLong("stillForMs", stillForMs); windowMs = c.optLong("windowMs", windowMs);
            } catch (Exception ignored) {}
        }
        fallOn = on; fState = 0; regMotion();
    }
    private void regMotion() {
        sm.unregisterListener(motionL);
        Sensor ac = s(Sensor.TYPE_ACCELEROMETER);
        if (!paused && ac != null && (motionOn || fallOn)) sm.registerListener(motionL, ac, SensorManager.SENSOR_DELAY_GAME);
    }

    /* ---------------- lifecycle ---------------- */
    void pause() { paused = true; if (sm != null) { sm.unregisterListener(compassL); sm.unregisterListener(baroL); sm.unregisterListener(motionL); sm.unregisterListener(stepL); } }
    void resume() { paused = false; if (compassOn) regCompass(); if (baroOn) regBaro(); regMotion(); if (stepsOn) regSteps(); }
    void stopAll() { compassOn = baroOn = motionOn = fallOn = stepsOn = false; pause(); }
}
