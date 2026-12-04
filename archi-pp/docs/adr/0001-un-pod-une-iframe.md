# Un pod = une iframe

Chaque pod, et le labo, est un document autonome (son `index.html`, son renderer Three.js) que la partie commune charge dans une iframe, une seule à la fois. On voulait un vrai bac à sable : un pod ne peut casser ni polluer les autres (JS, CSS, erreurs, boucle de rendu), il s'ouvre seul à son URL, et travailler dessus ne touche que son dossier.

## Considered Options

- **Module + scène Three.js partagée** (`mount(ctx)` / `unmount()`) : aurait permis des transitions caméra continues entre pods, mais l'isolation n'aurait tenu qu'à une convention, et un pod qui oublie de nettoyer ses listeners ou sa boucle casse toute la visite. Rejeté.

## Consequences

- La transition est un recouvrement (le trajet du rover jusqu'au sas) dessiné par la partie commune au-dessus de l'iframe, pendant que la destination suivante se charge.
- La vue FPS commune (`commun/fps.js`) est un module que chaque pod exécute dans sa propre iframe. Capter les entrées dans la page du musée et les relayer par postMessage a été rejeté : latence, et un pod ouvert seul ne pourrait plus bouger. Le labo ne l'utilise pas.
- La vue du dessus du labo est rendue par chaque pod lui-même, dans sa propre iframe (`?vue=dessus`). Faire importer au labo la scène de chaque pod pour tout assembler dans un seul rendu a été rejeté : le labo dépendrait du code des pods, et un pod cassé le casserait.
- Pas d'attribut `sandbox` sur l'iframe : sans `allow-same-origin` il casse le chargement des modules Vite et le stockage, avec il n'isole plus rien. Le reste de l'isolation (pas de `parent`, stockage préfixé) tient par les règles d'`AGENTS.md`.
