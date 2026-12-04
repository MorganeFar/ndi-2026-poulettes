# Musée des réussites de l'humanité · 2006–2046

Projet Nuit de l'Info 2026. Un musée sur une base lunaire, fait de 5 pods et d'un labo, que l'on rejoint en rover lunaire. Dans les pods, on se déplace à la première personne à travers 2 pièces au plus, avec 3 à 4 œuvres par pièce. Le labo montre toute la base vue du dessus, avec les vrais pods sans toit. Le pod 01 accueille le visiteur avec un tuto.

## Lancer

```sh
npm install
npm run dev        # http://localhost:5173/
npm run build      # partie commune + un build par pod + labo → dist/
npm run preview    # sert dist/
```

## Organisation

```
index.html, commun/, scripts/   partie commune : rover, vue FPS, SDK, build
pods/_modele/                   modèle de pod à copier
pods/NN-nom/                    un pod = un dossier = un mini-site dans une iframe
labo/                           la base vue du dessus (plus tard : l'objet connecté simulé)
```

Travailler sur un pod ou sur le labo, c'est ne modifier que son dossier. Les règles sont dans [`AGENTS.md`](AGENTS.md), pour les humains comme pour les agents IA. Le vocabulaire est dans [`GLOSSARY.md`](GLOSSARY.md), et les décisions d'architecture dans [`docs/adr/`](docs/adr/).

## Créer un pod

```sh
cp -r pods/_modele pods/06-mon-theme   # numéro libre, annoncé à l'équipe (5 pods au plus)
```

Ensuite, mets le titre dans `pod.json`. Le pod apparaît tout seul dans le panneau du rover.

## Bac à sable

Ouvre un pod seul (`http://localhost:5173/pods/02-pod/index.html`, ou `…/index.html?vue=dessus` pour sa vue du dessus) ou le labo seul (`http://localhost:5173/labo/index.html`). Le SDK détecte qu'il n'y a pas de musée autour : `pret()` lance directement la destination, et `allerA()` écrit simplement dans la console.

## Commandes du visiteur

Dans les pods :

- Clic : entrer dans la vue.
- ZQSD ou flèches : se déplacer (WASD marche aussi).
- Souris : regarder.
- E ou clic : interagir avec l'œuvre visée.
- Échap : libérer la souris pour utiliser le panneau du rover.

Dans le labo, on regarde seulement : la base vue du dessus, sans commande.

## Protocole musée ⇄ destination

Les deux côtés s'échangent des `postMessage` sur la même origine, au format `{ musee: … }`. Le SDK (`commun/sdk.js`) les cache aux pods et au labo.

| Sens | Message | Quand |
|---|---|---|
| destination → musée | `pret` | première image rendue : le rover arrive au sas (au plus tard après 5 s) |
| destination → musée | `allerA` + `destination: "NN"` ou `"labo"` | une œuvre envoie le visiteur ailleurs |
| musée → destination | `entree` | arrivée : lancer la boucle |
| musée → destination | `sortie` | départ en rover : arrêter la boucle, `fps.liberer()` |

## Build

La partie commune, chaque pod et le labo sont construits séparément. Si l'un d'eux échoue, il est remplacé par une page « 🚧 En travaux » et les autres partent quand même. Le résumé `✓`/`✗` s'affiche à la fin. Avant de pousser, vérifie que ta destination a son `✓`.

## Textures

Les textures photographiées viennent de [Poly Haven](https://polyhaven.com) (CC0, pas d'attribution exigée). Elles sont rangées avec le code qui les utilise, jamais dans `public/` : `commun/matieres/` pour le trajet du rover, `pods/_modele/matieres/` pour le modèle de pod. Chaque dossier `<id>/` garde un `manifest.json` avec la source de la texture. Pour en chercher et en télécharger d'autres, utilise le skill `polyhaven-textures` (`.claude/skills/`) en passant `--out=<dossier>/matieres`.
