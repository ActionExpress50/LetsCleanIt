#!/bin/bash
# DOČASNÉ: spustí hru před a po úpravě, vyfotí ji a fotky vypíše do logu jako base64.
KIND=$1; TAG=$2; PKG=io.github.actionexpress50.letscleanit
shot() { adb exec-out screencap -p > s.png; convert s.png -resize 700x700 -quality 60 s.jpg
  echo "IMG $TAG-$1 $(identify -format '%wx%h' s.png) $(base64 -w0 s.jpg)"; }
info() { adb shell dumpsys activity activities | grep -E "$PKG" | grep -E "mResumedActivity|topResumed" | head -1
  adb shell dumpsys window | grep -oE "mCurrentRotation=\S+|mCurrentOrientation=\S+" | sort -u | tr '\n' ' '; echo; }
rot() { adb shell cmd window user-rotation lock $1 2>/dev/null; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation $1; sleep 6; }
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell dumpsys package com.google.android.webview | grep versionName | head -1
adb shell wm size; adb shell wm density
adb shell cmd overlay enable-exclusive --category com.android.internal.display.cutout.emulation.tall; sleep 4
adb shell dumpsys display | grep -oE "DisplayCutout\{insets=Rect\([^)]*\)" | sort -u | head -4
for V in before after; do
  adb uninstall $PKG >/dev/null 2>&1; adb install -r apk/$V.apk
  for R in 0 1; do
    rot $R; adb logcat -c; adb shell am start -W -n $PKG/.MainActivity | grep -E "Status|TotalTime"; sleep 14
    echo "== $V start rot$R"; info; shot $V-start-rot$R
    adb logcat -d | grep -E "FATAL|AndroidRuntime: |chromium.*Uncaught" | head -8
    [ $R = 0 ] && adb shell am force-stop $PKG
  done
  # otočení za běhu a klepnutí na ▶ (střed hry, 540/800 výšky)
  rot 0; shot $V-turned-rot0
  adb exec-out screencap -p > s.png; read W H < <(identify -format '%w %h' s.png)
  python3 - $W $H > xy <<'P'
import sys
w,h=map(int,sys.argv[1:]); s=min(w/1280,h/800); print(int(w/2),int(h/2+140*s))
P
  adb shell input tap $(cat xy); sleep 6; shot $V-map-rot0
  rot 1; shot $V-map-rot1
  adb shell am force-stop $PKG
done
# rozdělené okno s Nastavením (jen nová verze)
rot 1; adb shell am start -W -n $PKG/.MainActivity >/dev/null; sleep 10
adb shell am start -W --windowingMode 6 -a android.settings.SETTINGS >/dev/null 2>&1; sleep 5; shot after-split
adb logcat -d | grep -E "FATAL|AndroidRuntime: " | head
exit 0
