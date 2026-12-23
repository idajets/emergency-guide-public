#!/usr/bin/env bash
set -euo pipefail
EMERGENCY_APK=$(find build-evidence -name '*preview.apk' -print -quit)
test -n "$EMERGENCY_APK"
adb install -r "$EMERGENCY_APK"
adb logcat -c
adb shell svc power stayon true
adb shell settings put system screen_off_timeout 1800000
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell am start -W -n de.sara.emergencyguide.preview/de.sara.emergencyguide.MainActivity
EMERGENCY_PID=$(adb shell pidof de.sara.emergencyguide.preview | tr -d '\r')
test -n "$EMERGENCY_PID"
adb forward tcp:9222 "localabstract:webview_devtools_remote_$EMERGENCY_PID"
node scripts/android-smoke.cjs
adb logcat -d -s AndroidRuntime:E > qa/artifacts/android-runtime-errors.txt
if rg -q 'FATAL EXCEPTION' qa/artifacts/android-runtime-errors.txt; then cat qa/artifacts/android-runtime-errors.txt;exit 1;fi
