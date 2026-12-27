#!/bin/bash
# Rejoue ce qui se passe chez l'utilisateur : un APK déjà publié est installé, trouve la page en ligne, puis la montre au lancement suivant.
# $1 : l'APK. Écrit maj-<nom>.txt et des captures. N'échoue pas : c'est un constat.
P=io.github.idko34.vinyles; N=$(basename "$1" .apk); S=captures-maj; mkdir -p $S
texte() { adb shell uiautomator dump /sdcard/v.xml >/dev/null 2>&1; adb shell cat /sdcard/v.xml | grep -oE '(text|hint|content-desc)="[^"]+"' | sort -u | tr '\n' ' '; echo; }
ouvre() { adb shell am start -W -n $P/.MainActivity >/dev/null; sleep "$1"; }
voit() { adb exec-out screencap -p > "$S/$N-$1.png"; adb shell input tap 880 2058; sleep 4; adb exec-out screencap -p > "$S/$N-$1-fiche.png"; echo "== $N $1"; texte; }
adb uninstall $P >/dev/null 2>&1  # les appuis suivent la place du bouton Ajouter et du champ Artiste dans la page publiée
adb install -r "$1" || exit 0
adb shell settings put global hide_error_dialogs 1
{ ouvre 40; voit premier; adb shell am force-stop $P; ouvre 20; voit deuxieme; adb shell input keyevent 4; adb shell input keyevent 4; adb shell input keyevent 4; ouvre 15; voit retour; } | tee "maj-$N.txt"
# Un disque saisi dans l'APK publié doit être encore là après l'installation du nouveau par-dessus.
cherche() { for _ in 1 2 3 4 5 6 7 8; do texte | grep -q "$1" && return 0; sleep 4; done; return 1; }
{ adb shell am force-stop $P; ouvre 15; adb shell input tap 880 2058; sleep 4; adb shell input tap 280 1220; sleep 2; adb shell input text Temoin; adb shell input keyevent 66; sleep 5
  adb exec-out screencap -p > "$S/$N-saisie.png"
  if cherche Temoin; then adb install -r ../vinyles.apk; ouvre 20; adb exec-out screencap -p > "$S/$N-nouvel-apk.png"; cherche Temoin && echo 'DISQUES GARDÉS' || echo 'DISQUES PERDUS'; else echo 'SAISIE IMPOSSIBLE'; fi; } | tee -a "maj-$N.txt"
adb logcat -d | grep -E 'FATAL|AndroidRuntime: |chromium.*CONSOLE' | grep -v popover | tail -15 >> "maj-$N.txt"
adb uninstall $P >/dev/null 2>&1; true
