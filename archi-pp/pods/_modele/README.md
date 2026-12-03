# Modèle de pod

Pod vide en vue FPS, à l'intérieur d'un module lunaire. Ses deux pièces sont des modules ronds coiffés d'une verrière, reliés par un court tunnel. Par la verrière, on voit les étoiles et la Terre (`ciel.js`, généré dans le code, sans asset).

Chaque pièce a 3 œuvres d'exemple : appuie sur E en en visant une pour changer sa couleur, qui est gardée grâce à `stockage`.

Les pièces étant rondes, les zones de marche (`limites`) sont des disques découpés en bandes par `limitesDisque`, plus un rectangle pour le tunnel. En vue du dessus, la verrière et le toit du tunnel sont masqués et le ciel n'est pas créé.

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
