#!/bin/bash
# Lancé par GitHub Actions sur un téléphone simulé.
P=io.github.idko34.vinyles
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell pm grant $P android.permission.CAMERA
adb shell am instrument -w $P.test/androidx.test.runner.AndroidJUnitRunner | tee resultat.txt
adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tee -a resultat.txt
adb pull /sdcard/Android/data/$P/files/captures captures
adb logcat -d | grep -E 'AndroidRuntime|chromium.*CONSOLE' | tail -40 >> resultat.txt
grep -q '^OK (' resultat.txt
