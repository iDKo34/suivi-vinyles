#!/usr/bin/env python3
"""Prépare une mise à jour de la page : `python3 publier.py` augmente la version si un fichier de web/ a changé.

`python3 publier.py --verifie` échoue si web/version.json n'est pas à jour.
« dernierApk » est le versionCode de vinyles.apk : l'appli propose de l'installer si elle est plus ancienne.
Si la page a besoin d'une fonction Android nouvelle, augmenter « apk » dans web/version.json au versionCode qui l'apporte.
"""
import hashlib, json, pathlib, sys
W = pathlib.Path(__file__).parent / 'web'
V = W / 'version.json'
actuel = json.loads(V.read_text()) if V.exists() else {'version': 0, 'apk': 1, 'fichiers': {}}
F = {f.relative_to(W).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(W.rglob('*')) if f.suffix in ('.html', '.js', '.css', '.woff2')}
if F == actuel['fichiers']:
    print('À jour, version', actuel['version'])
elif '--verifie' in sys.argv:
    sys.exit('web/version.json n’est pas à jour : lancer python3 publier.py')
else:
    V.write_text(json.dumps({'version': actuel['version'] + 1, 'apk': actuel['apk'], 'dernierApk': actuel.get('dernierApk', actuel['apk']), 'fichiers': F}, indent=1) + '\n')
    print('Version', actuel['version'] + 1)
