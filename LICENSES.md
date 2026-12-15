# Licences et origine des éléments

Application créée par maiissa14 (https://github.com/maiissa14), © 2026, tous droits réservés (voir LICENSE). Les éléments tiers ci-dessous gardent leurs propres licences.

Cette application est statique : aucun serveur, aucune bibliothèque chargée depuis Internet. Les bibliothèques ci-dessous sont copiées dans `lib/` et leurs licences dans `lib/licenses/`.

| Élément | Version | Licence | Source |
|---|---|---|---|
| PDF.js (lecture de PDF) | 3.11.174 | Apache-2.0 | https://github.com/mozilla/pdf.js |
| MathJax (formules, tex-svg) | 3.2.2 | Apache-2.0 | https://github.com/mathjax/MathJax |
| marked (Markdown) | 12.0.2 | MIT | https://github.com/markedjs/marked |
| DOMPurify (nettoyage du HTML) | 3.2.4 | MPL-2.0 ou Apache-2.0 | https://github.com/cure53/DOMPurify |
| 3d-force-graph (cerveau 3D) | 1.80.3 | MIT | https://github.com/vasturiano/3d-force-graph |

Le fichier `lib/3d-force-graph.min.js` est le paquet officiel, qui embarque ses propres dépendances (notamment three.js, MIT, et d'autres bibliothèques sous licences libres de type MIT/BSD/ISC, voir le dépôt d'origine).

## Éléments d'origine non repris

`fx.js` et `silk-folds/effect.js` (effets d'arrière-plan d'un ancien export) ne sont **pas** utilisés par la page et ne sont **pas** publiés : leur origine (un kit d'effets fourni avec une compétence de design) ne comporte ni licence ni source clairement identifiable dans les fichiers. Le fond animé réellement utilisé est dessiné en 2D par le code de l'application elle-même.

## Design

Interface affinée avec la méthode « unslop » de Damir Sokolovsky (CC BY 4.0) : https://github.com/heydamir/unslop

## IA (facultatif)

L'IA passe par l'API Gemini de Google, avec la clé personnelle de la personne (18 ans et plus). Aucune clé n'est fournie par l'application.
