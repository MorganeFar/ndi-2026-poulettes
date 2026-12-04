# 05 · Podium NDI 2026

Un grand module rond sous verrière avec 2 pièces, un sas qui donne dehors et une partie technique fermée, la Terre et les étoiles au-dessus.

Au centre de la pièce 1, le **podium NDI 2026** : trois marches (or, argent, bronze) avec « 1 2 3 » et « NDI 2026 » peints sur leur face avant (`podium.js`). Sur la plus haute marche se tient une grosse poule blanche à crête rouge (`poule.glb`), sur la 2e Claude en pixels avec son nœud rose (`claude.glb`), sur la 3e Clawd (`clawd.glb`), tous chargés par `objets.js`. Ils respirent et regardent autour d'eux ; quand on en vise un, E ou un clic le fait sauter et tourner sur lui-même. La pièce 2 est vide.

Le modèle n'a qu'une texture, une palette de 8 × 8 couleurs : `objets.js` en repeint les cases de la crête en rouge au chargement (`CASES_CRETE`).

## Crédits

- « Low Poly Chicken » par Tiberiu Uncu ([Sketchfab](https://sketchfab.com/3d-models/low-poly-chicken-29e61a713bd3413c8fc74c8453a1ada1)), sous licence [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/). Couleurs de la crête modifiées.
- « Pixel Claude with Pink Rhinestone Bow » par florah ([Sketchfab](https://sketchfab.com/3d-models/pixel-claude-with-pink-rhinestone-bow-bb8a8f6cac8041b9a0b1579c85611ac6)), sous licence [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/).
- « Clawd » par DalvikDevs ([Sketchfab](https://sketchfab.com/3d-models/clawd-32b0a42dd0a144d28cf147a9b073699d)), sous licence [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/).

Bac à sable : `http://localhost:5173/pods/05-pod/index.html` (avec `npm run dev` lancé).

Règles : voir `AGENTS.md` à la racine.
