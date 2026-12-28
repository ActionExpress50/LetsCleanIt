#!/bin/bash
# DOČASNÉ: opakované starty hry, jestli zůstane spuštěná.
PKG=io.github.actionexpress50.letscleanit
adb shell cmd overlay enable-exclusive --category com.android.internal.display.cutout.emulation.tall; sleep 4
for V in before after; do
adb uninstall $PKG >/dev/null 2>&1; adb install -r apk/$V.apk >/dev/null
for i in 1 2 3 4 5 6 7 8; do
  R=$((i%2)); adb shell am force-stop $PKG
  adb shell cmd window user-rotation lock $R 2>/dev/null; adb shell settings put system user_rotation $R; sleep 5
  adb logcat -b all -c; adb shell am start -W -n $PKG/.MainActivity >/dev/null; sleep 9
  N=$(adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumed" | grep -c $PKG)
  echo "START $V $i rot$R bezi=$N"
  if [ "$N" = 0 ]; then adb logcat -b all -d | grep -E "F DEBUG|FATAL|AndroidRuntime: (java|	at|Process)|am_|wm_.*(finish|destroy|pause|stop|resume|restart|relaunch)|lowmemory|Force" | tail -50 | sed 's/^/DIAG /'; fi
done; done
exit 0
