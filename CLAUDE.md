# Mes vinyles : règles de travail

Appli Android personnelle, pour une seule personne. Textes de l'appli en français simple, tutoiement. Aucun prix, aucun partage.

## Ne jamais casser
- Les disques ne sont que sur le téléphone. Une mise à jour garde le format des disques et accepte les anciens champs. Ne jamais proposer de désinstaller.
- `main` part aussitôt sur le téléphone. Tout passe d'abord par la branche `version`, avec les essais au vert.
- La clé de signature n'entre jamais dans le dépôt.

## Livrer
1. Changer `web/`, puis `NODE_PATH=$(npm root -g) node outils/apercu.js` : gestes courants et captures, en dix secondes, sans réseau.
2. `python3 publier.py` augmente la version de la page. Une seule fois par publication.
3. Si `android/` change : augmenter `versionCode` et `versionName`, mettre `dernierApk` au même numéro dans `web/version.json`, signer, copier l'APK dans `vinyles.apk`.
4. Pousser sur `version`. Le résultat arrive sur la branche `sorties` : `resultat.txt`, `captures/` et `captures-maj/` (mise à jour depuis l'APK déjà publié).
5. Avancer `main` sur ce commit.

Un ancien APK peut recevoir la nouvelle page : tester la présence de toute nouvelle fonction du pont (`typeof N.lien === 'function'`).

## Catalogues
- Un nouvel hôte s'ajoute dans `permis` (MainActivity) et demande un nouvel APK.
- MusicBrainz : une demande par seconde. Son moteur de recherche (`?query=`) est souvent débordé, ses listes (`release?artist=`, `url?resource=`) répondent bien.
- iTunes : rapide, une vingtaine de demandes par minute, ne sait pas ce qui existe en vinyle.
- Moteurs web Android anciens (113 aux essais) : pas de `light-dark()`, et `popover` seulement avec un repli.
