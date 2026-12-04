# Modèle de pod

Pod vide en vue FPS, à l'intérieur d'un grand module lunaire rond, sous une verrière posée sur un muret bas : on voit dehors le sol lunaire et le rover, et au-dessus les étoiles et la Terre.

Le module contient 2 pièces d'exposition (en haut sur le plan), reliées par une ouverture orange, et une partie technique : le sas, où l'on entre depuis la pièce 1 pour aller jusqu'à la porte vitrée qui donne dehors, puis la garde et le support vie, derrière des portes fermées (décor).

Chaque pièce a 3 œuvres d'exemple : appuie sur E en en visant une pour changer sa couleur, qui est gardée grâce à `stockage`.

Les fichiers :
- `main.js` : rendu, œuvres, vue FPS, boucle et cycle de vie ;
- `module.js` : le module (muret, verrière, cloisons, portes, sas, décor technique), les emplacements des œuvres et les zones de marche (`limites`, en bandes, car les pièces sont rondes) ;
- `exterieur.js` : le sol lunaire, ses cratères et ses rochers, et le rover ;
- `ciel.js` : les étoiles, la Terre et le soleil ;
- `textures.js` : les matières du module et du dehors. Panneaux, isolant, métal brossé et bandes de danger sont générés dans le code ; les dalles en caoutchouc, la tôle larmée et le régolithe du sol lunaire sont des textures Poly Haven (CC0) ;
- `matieres/` : ces textures Poly Haven, un dossier par texture avec son `manifest.json` ;
- `bruit.js` : le bruit procédural utilisé par la Terre et le sol.

Le métal et la verrière reflètent le paysage lunaire (capté une fois au chargement), et le soleil projette des ombres. Les textures Poly Haven sont chargées avant ce captage et avant la première image (`await matieresPretes()` dans `main.js`). Le reste est généré dans le code. En vue du dessus, la verrière, les linteaux et le toit du porche sont masqués, et ni le ciel ni l'extérieur ne sont créés.

Un pod a au plus 2 pièces, et chaque pièce expose 3 à 4 œuvres.

## Créer un pod

Le musée compte 5 pods au plus.

1. Regarde les numéros déjà pris dans `pods/`, choisis-en un libre et annonce-le à l'équipe.
2. Copie ce dossier : `cp -r pods/_modele pods/06-mon-theme`.
3. Mets le titre dans `pod.json`.
4. Remplace ce README par la description de ton pod.

Le nouveau pod apparaît tout seul dans le panneau de la navette. Tu n'as rien à modifier en dehors de ton dossier.

## Bac à sable

Avec `npm run dev` lancé, ouvre ton pod seul : `http://localhost:5173/pods/06-mon-theme/index.html`.

## Règles

Elles sont dans `AGENTS.md`, à la racine du projet. Elles valent pour toi comme pour les agents IA.
