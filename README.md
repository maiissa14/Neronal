# Planner

Créé par [maiissa14](https://github.com/maiissa14).

Appli de planning et de révisions, 100 % statique (HTML, CSS, JavaScript). Elle se personnalise à la première visite avec un questionnaire, puis tout reste dans le navigateur de la personne (localStorage et IndexedDB). Pas de compte, pas de serveur.

- `index.html` : l'application
- `js/` : questionnaire (`onboarding.js`), programmes types (`programmes.js`), génération (`generate.js`), services locaux et Gemini (`shim.js`), réglages et sauvegarde (`glue.js`)
- `lib/` : bibliothèques hébergées localement, avec leurs licences (voir `LICENSES.md`)
- `confidentialite.html` : page de confidentialité

## Publier sur GitHub Pages

Settings > Pages > Source : « Deploy from a branch », branche `main`, dossier `/ (root)`. L'adresse sera `https://<compte>.github.io/<dépôt>/`.

## Données et mémoire

Les données restent dans le navigateur de la personne. Elles disparaissent si elle vide les données du site, change d'appareil, ou si Safari iOS efface un site peu visité. L'appli demande un stockage persistant (`navigator.storage.persist`) et rappelle d'exporter un fichier de sauvegarde.
