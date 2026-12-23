#!/usr/bin/env bash
# Portable offline Java/WebView test APK. All paths are relative to this checkout.
set -euo pipefail
EMERGENCY_ROOT=$(cd -- "$(dirname -- "$0")/.." && pwd)
EMERGENCY_SDK=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}
: "${EMERGENCY_SDK:?Set ANDROID_SDK_ROOT or ANDROID_HOME to an installed Android SDK}"
EMERGENCY_BT=${EMERGENCY_BUILD_TOOLS:-35.0.0}
EMERGENCY_PLATFORM=${EMERGENCY_PLATFORM:-35}
EMERGENCY_OUTPUT=${EMERGENCY_APK_OUTPUT:-$EMERGENCY_ROOT/dist/emergency-guide-0.6.0-debug.apk}
case "$EMERGENCY_OUTPUT" in /*) ;; *) EMERGENCY_OUTPUT="$EMERGENCY_ROOT/$EMERGENCY_OUTPUT" ;; esac
EMERGENCY_WORK=$(mktemp -d "${TMPDIR:-/tmp}/emergency-apk.XXXXXX")
trap 'rm -rf -- "$EMERGENCY_WORK"' EXIT
BT="$EMERGENCY_SDK/build-tools/$EMERGENCY_BT"
JAR="$EMERGENCY_SDK/platforms/android-$EMERGENCY_PLATFORM/android.jar"
test -f "$JAR"; test -x "$BT/aapt2"
python3 "$EMERGENCY_ROOT/scripts/build_index.py"
mkdir -p "$EMERGENCY_WORK/build/res" "$EMERGENCY_WORK/build/gen" "$EMERGENCY_WORK/build/classes" "$EMERGENCY_WORK/assets/content" "$(dirname -- "$EMERGENCY_OUTPUT")"
cp -R "$EMERGENCY_ROOT/android/src" "$EMERGENCY_ROOT/android/res" "$EMERGENCY_WORK/"
cp "$EMERGENCY_ROOT/android/AndroidManifest.xml" "$EMERGENCY_WORK/"
if [ -n "${EMERGENCY_PACKAGE:-}" ]; then
 python3 - "$EMERGENCY_WORK/AndroidManifest.xml" "$EMERGENCY_PACKAGE" <<'PYTHON'
import re,sys,xml.etree.ElementTree as ET
assert re.fullmatch(r'[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+',sys.argv[2])
p=sys.argv[1];s=open(p).read().replace('package="de.sara.emergencyguide"','package="'+sys.argv[2]+'"')
if sys.argv[2].endswith('.preview'):s=s.replace('android:label="@string/app_name"','android:label="Emergency Guide Preview"')
open(p,'w').write(s)
PYTHON
fi
cp -R "$EMERGENCY_ROOT/app" "$EMERGENCY_WORK/assets/app"
cp "$EMERGENCY_ROOT/content/bundle.js" "$EMERGENCY_ROOT/content/index.json" "$EMERGENCY_WORK/assets/content/"
rm -f "$EMERGENCY_WORK/assets/app/sw.js" "$EMERGENCY_WORK/assets/app/native-test.html" "$EMERGENCY_WORK/assets/app/design/preview.html"
cd "$EMERGENCY_WORK"
"$BT/aapt2" compile --dir res -o build/res/res.zip
"$BT/aapt2" link -o build/unsigned.apk -I "$JAR" --manifest AndroidManifest.xml --debug-mode -A assets --java build/gen build/res/res.zip --min-sdk-version 21 --target-sdk-version 35 -0 ttf -0 woff2 -0 pmtiles -0 mbtiles -0 bin -0 mp3 -0 ogg -0 wav
find src build/gen -name '*.java' -print > build/sources.txt
javac -source 8 -target 8 -nowarn -bootclasspath "$JAR" -classpath "$JAR" -d build/classes @build/sources.txt
find build/classes -name '*.class' -print > build/classes.txt
"$BT/d8" --release --min-api 21 --lib "$JAR" --output build @build/classes.txt
python3 - <<'PY'
import zipfile
with zipfile.ZipFile('build/unsigned.apk','a') as z:z.write('build/classes.dex','classes.dex')
PY
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
if [ -n "${EMERGENCY_KEYSTORE:-}" ]; then
 : "${EMERGENCY_STORE_PASSWORD:?Provide the signing store password privately}"
else
 EMERGENCY_KEYSTORE="$EMERGENCY_WORK/test.keystore"
 EMERGENCY_STORE_PASSWORD=$(python3 -c 'import secrets; print(secrets.token_hex(24))')
fi
EMERGENCY_KEY_PASSWORD=${EMERGENCY_KEY_PASSWORD:-$EMERGENCY_STORE_PASSWORD}
EMERGENCY_KEY_ALIAS=${EMERGENCY_KEY_ALIAS:-androiddebugkey}
export EMERGENCY_STORE_PASSWORD EMERGENCY_KEY_PASSWORD
if [ ! -f "$EMERGENCY_KEYSTORE" ]; then
 keytool -genkeypair -noprompt -keystore "$EMERGENCY_KEYSTORE" -storepass:env EMERGENCY_STORE_PASSWORD -keypass:env EMERGENCY_KEY_PASSWORD -alias "$EMERGENCY_KEY_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Emergency Guide Test, O=Emergency Guide, C=DE' >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$EMERGENCY_KEYSTORE" --ks-key-alias "$EMERGENCY_KEY_ALIAS" --ks-pass env:EMERGENCY_STORE_PASSWORD --key-pass env:EMERGENCY_KEY_PASSWORD --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$EMERGENCY_OUTPUT" build/aligned.apk
"$BT/apksigner" verify --verbose "$EMERGENCY_OUTPUT"
"$BT/zipalign" -c -p 4 "$EMERGENCY_OUTPUT"
sha256sum "$EMERGENCY_OUTPUT" > "$EMERGENCY_OUTPUT.sha256"
ls -l "$EMERGENCY_OUTPUT"
