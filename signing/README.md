# Signature Android de GlucoVision

L’APK v94 du 17 décembre 2026 inaugure le certificat de publication ci-dessous.
L’identifiant Android reste `io.github.rachid598.glucovision`.
La PWA et les mises à jour du contenu web (OTA) gardent leur fonctionnement habituel.

## Passer d’un ancien APK à la v94

Android refuse d’installer cet APK par-dessus une installation signée avec l’ancienne
clé. Une mise à jour OTA peut afficher la version web 94 sur un ancien APK sans
changer sa signature. Vérifie le numéro du build Android dans les réglages.
Le build natif de la v94 est **2094**.

1. Dans l’ancien APK, ouvre **Réglages → Sauvegarde → Exporter** et garde le JSON
   dans un emplacement privé en dehors de l’application. Vérifie la sauvegarde
   avant toute désinstallation.
2. Conserve séparément les photos originales et assure-toi de pouvoir retrouver
   tes clés API. L’export exclut ces éléments.
3. Si la signature diffère, désinstalle l’ancien APK après sauvegarde, puis
   installe le [nouvel APK](https://github.com/rachid598/Diab-te/releases/download/apk-codex-v94/glucovision.apk).
4. Utilise **Réglages → Sauvegarde → Importer**, vérifie tes repas et tes aliments,
   puis renseigne à nouveau tes clés API.

## Certificat public de référence

| Propriété | Valeur |
|---|---|
| Alias | `glucovision` |
| Format du magasin | PKCS12 |
| Clé | RSA 4096 bits |
| Fin de validité | 17 décembre 2056 |
| SHA-256 du certificat | `b5faec5d72ba32478d85ec7da15fcda3bcbc46f9c2e519395b0d9345f7757a3c` |

Pour vérifier un fichier téléchargé, exécute la commande suivante avec les
[outils du SDK Android](https://developer.android.com/tools/apksigner).

```sh
apksigner verify --verbose --print-certs glucovision.apk
```

Compare la ligne `Signer #1 certificate SHA-256 digest` à l’empreinte ci-dessus.
Pour vérifier les octets de l’APK, compare également son SHA-256 à celui
du manifeste `apk.json` de la version téléchargée.

## Publication et conservation

La compilation Gradle produit un APK non signé. Sur `codex`, l’étape de signature
utilise les deux secrets GitHub Actions `ANDROID_KEYSTORE_B64` (magasin PKCS12
encodé en base64) et `ANDROID_KEYSTORE_PASS` (mot de passe du magasin et de la clé).
Le magasin temporaire est créé hors du dépôt et supprimé à la fin de cette étape.
Le workflow vérifie le certificat avant et après signature, puis teste le démarrage
de l’APK sur émulateur avant la publication. Les demandes de fusion utilisent
une clé jetable et ne publient aucun APK.

Conserve une sauvegarde chiffrée hors du dépôt et son mot de passe séparément.
Pour restaurer les secrets, reprends la même clé et vérifie son empreinte avant
de relancer le workflow. Ne publie jamais de clé privée, même dans une ancienne
branche ou une archive.

## Historique

La clé des anciens APK, dont la v90, a été exposée dans Git. Son certificat commence
par `6fbba12e`. Des références historiques contiennent encore le fichier compromis.
Ne réutilise jamais cette clé. Le certificat `48bb88d1` prévu le 11 septembre 2026
n’a donné lieu à aucune publication. La v94 utilise une nouvelle paire de clés.
