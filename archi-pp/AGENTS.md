# Musée des réussites de l'humanité · 2006–2046

Projet Nuit de l'Info : un musée sur une base lunaire, en Three.js + Vite + JavaScript. Le vocabulaire (pod, pièce, œuvre, labo, navette, partie commune…) est défini dans `GLOSSARY.md` : utilise ces mots-là, dans le code comme dans les échanges.

## Trois territoires

- **Un pod** = un dossier `pods/NN-nom/`, mini-site autonome chargé dans une iframe. Il y en a 5 au plus.
- **Le labo** = le dossier `labo/`, aussi chargé dans une iframe.
- **La partie commune** = tout le reste : `commun/`, `scripts/`, `index.html`, `package.json`, `vite.config.js`, les docs.

Chaque tâche appartient à un seul territoire et se fait entièrement dans son dossier. Si une tâche sur un pod ou sur le labo semble exiger un changement ailleurs (une lib npm, une modification du SDK ou de la vue FPS), arrête-toi et signale-le : c'est une demande à la partie commune, pas une modification à faire.

## Règles d'un pod

Source unique de ces règles, pour les humains comme pour les agents.

- **Structure** : au plus 2 pièces, et 3 à 4 œuvres par pièce.
- **Imports** : `three`, `three/addons/…`, `../../commun/sdk.js`, `../../commun/fps.js`, `../../commun/vue-dessus.js`, et les fichiers du dossier du pod.
- **Commandes** : la vue FPS commune (`creerFps`) telle quelle : ZQSD/flèches, souris, E ou clic pour interagir. Les œuvres interactives passent par `fps.rendreInteractif`, et les zones où l'on peut marcher par `limites` (un rectangle par pièce, plus un pour chaque porte). Aucune autre commande.
- **Cycle de vie** : appeler `pret()` après la première image ; lancer la boucle dans `surEntree`, l'arrêter et appeler `fps.liberer()` dans `surSortie`.
- **Vue du dessus** : le labo affiche chaque pod avec `?vue=dessus`. Quand `vueDuDessus` (SDK) est vrai, le pod masque son toit (plafonds, linteaux), rend avec `cameraVueDuDessus(scene, aspect)`, sur fond transparent, sans vue FPS, sans tuto ni interface. Le modèle le fait déjà : garde ce comportement en modifiant ton pod.
- **Numéro** : le préfixe `NN` du dossier fixe la place dans la navette ; il doit être libre.

## Règles du labo

- **Contenu** : la base vue du dessus, avec l'aire de la navette au centre et les pods en couronne. Chaque pod est affiché dans sa propre iframe `../pods/<id>/index.html?vue=dessus` : le labo n'importe jamais le code d'un pod. On regarde seulement, sans vue FPS.
- **Objet connecté** : il viendra plus tard dans le labo, avec des mesures simulées et aucun matériel réel.
- **Imports** : `three`, `three/addons/…`, `../commun/sdk.js`, `../commun/destinations.js` (en lecture, pour lister les pods), et les fichiers de `labo/`.
- **Cycle de vie** : comme un pod (`pret`, `surEntree`, `surSortie`).

## Règles communes aux pods et au labo

- **Lien avec le musée** : uniquement le SDK (`pret`, `allerA`, `surEntree`, `surSortie`). `parent` et `window.top` restent réservés au SDK.
- **Données gardées entre deux visites** : `stockage.lire` et `stockage.ecrire` du SDK, qui préfixent les clés par la destination (tout le monde partage `localStorage`).
- **Assets** : dans le dossier, chargés par chemin relatif (`new URL('./x.glb', import.meta.url)` ou `import`). Le dossier `public/` et les chemins commençant par `/` cassent le build.
- **Avant de pousser** : `npm run build` affiche `✓` pour la destination (sinon elle part « En travaux »).

## Créer un pod

`cp -r pods/_modele pods/NN-nom`, puis le titre dans `pod.json`. La navette le trouve toute seule.

## Vérifier

- `npm run dev`, puis `http://localhost:5173/` pour le musée complet, `http://localhost:5173/pods/NN-nom/index.html` pour un pod seul en bac à sable, ou `http://localhost:5173/labo/index.html` pour le labo seul.
- `npm run build` : une construction par destination, avec un résumé `✓`/`✗` à la fin.

Les décisions d'architecture et leurs raisons sont dans `docs/adr/`.
