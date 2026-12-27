#!/bin/bash
# Lancé par GitHub Actions sur un téléphone simulé.
P=io.github.idko34.vinyles
git show 7ae0d1b:vinyles.apk > /tmp/v10.apk; git show bee7822:vinyles.apk > /tmp/v11.apk
for a in /tmp/v10.apk /tmp/v11.apk; do bash essai-maj.sh $a; done
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell pm grant $P android.permission.CAMERA
adb shell am instrument -w $P.test/androidx.test.runner.AndroidJUnitRunner | tee resultat.txt
adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tee -a resultat.txt
adb pull /sdcard/Android/data/$P/files/captures captures
adb logcat -d | grep -E 'AndroidRuntime|chromium.*CONSOLE' | tail -40 >> resultat.txt
grep -q '^OK (' resultat.txt
