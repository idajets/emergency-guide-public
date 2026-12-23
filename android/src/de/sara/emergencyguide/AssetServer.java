package de.sara.emergencyguide;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.util.Base64;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import org.json.JSONArray;
import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Serves files bundled in the APK's assets at https://ea.assets/<path> with HTTP Range support, so large
 * offline files (PMTiles maps, audio, GeoJSON) can be fetched or random-accessed from JS. Nothing leaves
 * the phone: this host is answered in-process and never touches the network (the app has no INTERNET permission).
 * Large binary assets should be stored uncompressed in the APK (aapt2 -0 <ext>, see scripts/build_apk.sh)
 * so ranges are a cheap seek instead of re-inflating from the start.
 */
final class AssetServer {
    static final String HOST = "ea.assets", ORIGIN = "https://" + HOST + "/";
    private AssetServer() {}

    static boolean isAssetUrl(Uri u) { return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getUserInfo()==null && (u.getPort()==-1||u.getPort()==443); }

    private static String clean(String p) {
        if (p == null) return "";
        p = p.replace('\\', '/');
        while (p.startsWith("/")) p = p.substring(1);
        if (p.contains("..")) return "";
        return p;
    }

    static long size(Context c, String path) {
        path = clean(path);
        if (path.isEmpty()) return -1;
        try { AssetFileDescriptor fd = c.getAssets().openFd(path); long n = fd.getLength(); fd.close(); return n; }
        catch (IOException compressed) {
            try (InputStream in = c.getAssets().open(path)) { long n = 0, k; byte[] b = new byte[65536]; while ((k = in.read(b)) > 0) n += k; return n; }
            catch (IOException e) { return -1; }
        }
    }

    /** Opens the asset positioned at offset. */
    private static InputStream openAt(Context c, String path, long offset) throws IOException {
        try {
            final AssetFileDescriptor fd = c.getAssets().openFd(path);
            FileInputStream in = fd.createInputStream();
            if (offset > 0) in.getChannel().position(fd.getStartOffset() + offset);
            return new FilterInputStream(in) { @Override public void close() throws IOException { super.close(); fd.close(); } };
        } catch (IOException compressed) {
            InputStream in = c.getAssets().open(path);
            long left = offset;
            while (left > 0) { long k = in.skip(left); if (k <= 0) break; left -= k; }
            return in;
        }
    }

    static String readBase64(Context c, String path, long offset, int length) {
        path = clean(path);
        if (path.isEmpty() || length <= 0 || length > 8 * 1024 * 1024) return "";
        try (InputStream in = openAt(c, path, Math.max(0, offset))) {
            byte[] buf = new byte[length]; int n = 0, k;
            while (n < length && (k = in.read(buf, n, length - n)) > 0) n += k;
            return Base64.encodeToString(buf, 0, n, Base64.NO_WRAP);
        } catch (IOException e) { return ""; }
    }

    static String list(Context c, String dir) {
        JSONArray a = new JSONArray();
        try { String[] names = c.getAssets().list(clean(dir)); if (names != null) for (String n : names) a.put(n); } catch (IOException ignored) {}
        return a.toString();
    }

    private static String mime(String p) {
        String l = p.toLowerCase();
        if (l.endsWith(".json") || l.endsWith(".geojson")) return "application/json";
        if (l.endsWith(".js")) return "text/javascript";
        if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".html")) return "text/html";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".webp")) return "image/webp";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".mp3")) return "audio/mpeg";
        if (l.endsWith(".ogg") || l.endsWith(".oga")) return "audio/ogg";
        if (l.endsWith(".wav")) return "audio/wav";
        if (l.endsWith(".pbf") || l.endsWith(".mvt")) return "application/x-protobuf";
        return "application/octet-stream"; // .pmtiles etc.
    }

    static WebResourceResponse serve(Context c, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (!isAssetUrl(u)) return null;
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Access-Control-Allow-Headers", "Range");
        h.put("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges");
        h.put("Accept-Ranges", "bytes");
        h.put("Cache-Control", "no-cache");
        if ("OPTIONS".equalsIgnoreCase(r.getMethod())) return new WebResourceResponse("text/plain", "utf-8", 204, "No Content", h, new ByteArrayInputStream(new byte[0]));
        String path = clean(u.getPath());
        long total = size(c, path);
        if (total < 0) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
        String range = null;
        for (Map.Entry<String, String> e : r.getRequestHeaders().entrySet()) if ("range".equalsIgnoreCase(e.getKey())) range = e.getValue();
        try {
            if (range != null && range.startsWith("bytes=")) {
                String spec = range.substring(6).split(",")[0].trim();
                long start, end;
                if (spec.startsWith("-")) { long n = Long.parseLong(spec.substring(1)); start = Math.max(0, total - n); end = total - 1; }
                else { String[] se = spec.split("-", -1); start = Long.parseLong(se[0]); end = se.length > 1 && !se[1].isEmpty() ? Math.min(Long.parseLong(se[1]), total - 1) : total - 1; }
                if (start >= total || start > end) { h.put("Content-Range", "bytes */" + total); return new WebResourceResponse("text/plain", "utf-8", 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
                int len = (int) Math.min(end - start + 1, 16L * 1024 * 1024);
                byte[] buf = new byte[len];
                try (InputStream in = openAt(c, path, start)) { int n = 0, k; while (n < len && (k = in.read(buf, n, len - n)) > 0) n += k; }
                h.put("Content-Range", "bytes " + start + "-" + (start + len - 1) + "/" + total);
                h.put("Content-Length", String.valueOf(len));
                return new WebResourceResponse(mime(path), null, 206, "Partial Content", h, new ByteArrayInputStream(buf));
            }
            h.put("Content-Length", String.valueOf(total));
            return new WebResourceResponse(mime(path), null, 200, "OK", h, openAt(c, path, 0));
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "utf-8", 500, "Error", h, new ByteArrayInputStream(new byte[0]));
        }
    }
}
