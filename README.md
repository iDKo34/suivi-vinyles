# Mes vinyles

Appli Android perso pour suivre une collection de vinyles : disques, appartenance, souhaits, écoutes et prêts. Tout reste sur le téléphone et marche hors ligne, sauf la recherche de disques.

| Dossier | Rôle |
| --- | --- |
| `web/index.html` | Écrans et actions, sans étape de construction |
| `web/natif.js` | Pont vers Android : base, photos, sauvegarde, recherche MusicBrainz, caméra |
| `android/` | Appli qui embarque `web/`, range les disques dans SQLite et enregistre la sauvegarde |

## Fabriquer l'APK

`cd android && gradle assembleRelease`, avec `VINYLES_KEYSTORE` et `VINYLES_KEYSTORE_PASSWORD` pour le signer. La clé n'est pas dans ce dépôt. Augmenter `versionCode` à chaque nouvelle version.

GitHub Actions fabrique l'APK et le teste sur un téléphone simulé ; le résultat et les captures vont sur la branche `sorties`.

`web/vendor/` : [ZXing](https://github.com/zxing-js/library) 0.21.3. `web/fonts/` : Figtree et Gabarito. Licences jointes.
