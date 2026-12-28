#!/bin/bash
# DOČASNÉ: spustí hru, vyfotí ji a fotky vypíše do logu jako base64.
KIND=$1; TAG=$2; PKG=io.github.actionexpress50.letscleanit
shot() { adb exec-out screencap -p > raw; python3 -c "d=open('raw','rb').read();open('s.png','wb').write(d[max(0,d.find(b'\x89PNG')):])"
  convert s.png -resize 700x700 -quality 60 s.jpg
  echo "IMG $TAG-$1 $(identify -format '%wx%h' s.png) $(base64 -w0 s.jpg)"; }
info() { adb shell dumpsys activity activities | grep -E "$PKG" | grep -E "mResumedActivity|topResumed" | head -1
  adb shell dumpsys window | grep -oE "mCurrentRotation=\S+" | sort -u; }
crash() { adb logcat -b crash -d | tail -25; adb logcat -b events -d | grep -E "am_(proc_died|kill|crash|anr|finish_activity)|wm_(finish|destroy)_activity" | grep $PKG | tail -5; }
rot() { adb shell cmd window user-rotation lock $1 2>/dev/null; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation $1; sleep 6; }
tapp() { read W H < <(identify -format '%w %h' s.png); adb shell input tap $(python3 -c "w,h=$W,$H; s=min(w/1280,h/800); print(int(w/2),int(h/2+140*s))"); }
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell cmd overlay enable-exclusive --category com.android.internal.display.cutout.emulation.tall; sleep 4
adb install -r apk/after.apk
for R in 0 1 1; do
  rot $R; adb logcat -b all -c; adb shell am force-stop $PKG; sleep 2
  adb shell am start -W -n $PKG/.MainActivity | grep -E "Status|TotalTime"; sleep 12
  echo "== start rot$R"; info; crash
done
shot start-rot1; rot 0; shot turned-rot0; tapp; sleep 5; rot 1; shot map-rot1; rot 0; shot map-rot0; rot 2; shot map-rot2
echo "== po otaceni"; info; crash
# změna velikosti displeje za běhu (skládací telefon) a rozdělené okno
adb shell wm size 1400x1600; sleep 5; shot resized; adb shell wm size reset; rot 0
T=$(adb shell dumpsys activity activities | grep -oE "$PKG/.MainActivity.* t[0-9]+" | grep -oE "t[0-9]+$" | head -1 | tr -d t); echo "task $T"
adb shell am start -W -a android.settings.SETTINGS >/dev/null; sleep 3
adb shell dumpsys activity service SystemUIService WMShell splitscreen moveToSideStage $T 1 | head -5; sleep 6; shot split
echo "== konec"; info; crash
exit 0
