# Labo · Poste central de sécurité — jumeau numérique de la balise « Poule Gardienne »

Défi **myDiL — EPSI Lille** (Nuit de l'Info 2026) : imaginer l'objet connecté qui manque au sujet,
et le faire vivre dans le site comme s'il envoyait de vraies mesures.

Le labo est le poste de sécurité du **Musée des réussites de l'humanité (2006–2046)**, installé sur une base
lunaire. Il affiche les 5 pods vus du dessus et les mesures des balises connectées installées dans chaque
pièce. Aucun matériel : toutes les mesures sont **simulées** (jumeau numérique).

---

## 1. Identité de l'objet

| | |
|---|---|
| **Nom** | **Poule Gardienne** — balise de sécurité PG-26 |
| **Ce qu'elle mesure** | la **pression de l'air** de la pièce (hPa), l'**état des portes** (ouverte, fermée, verrouillée, forcée), les **mouvements** (intrusion) et la **présence des œuvres** dans leur vitrine (vol), la **densité de fumée** |
| **Ce qu'elle commande** | le verrouillage des portes de la pièce, le générateur de fumée (pièces d'exposition) |
| **Où elle est installée** | une balise par pièce de chaque pod (pièces d'exposition, sas, poste de garde, support vie), reliées au poste central du labo |
| **Son avatar** | la mascotte, une poule gardienne en pixel art qui réagit aux mesures (animations et gloussements) |

**Pourquoi elle est utile au sujet.** Un musée sur la Lune a deux dangers que n'a pas un musée sur Terre :

- **une brèche de coque** (micro-météorite, usure) fait chuter la pression d'un pod : sans alerte rapide,
  le pod est perdu, avec ses œuvres ;
- **les œuvres sont uniques** (les derniers vestiges de la Terre) et attirent les cambrioleurs.

La balise surveille les deux en continu, alerte le poste central et permet d'agir à distance :
isoler une pièce qui fuit, ralentir des intrus, envoyer les équipes.

---

## 2. Données simulées crédibles

Les mesures ne sont pas des nombres tirés au hasard : chacune suit un modèle physique ou un comportement,
et évolue dans le temps.

| Mesure | Modèle | Valeurs |
|---|---|---|
| **Pression d'un pod** | nominale à **1013 hPa** ; une brèche ouverte la fait baisser selon une **décroissance exponentielle** (dépressurisation) `P(t) = P₀ · e^(−t/τ)`, rapide au début puis de plus en plus lente ; plusieurs brèches ouvertes s'additionnent ; une fois la pièce isolée, le support vie la fait **remonter** vers 1013 hPa de la même façon | τ = 30 s, mesure toutes les 200 ms : de 101,3 à 50 kPa en ~21 s |
| **Brèches de coque** | apparaissent au hasard dans une pièce, de façon **rare et irrégulière** (processus aléatoire) ; restent ouvertes jusqu'à réparation | ~1 toutes les 50 s, 2 au plus en même temps |
| **Densité de fumée** (0 à 1) | monte vite quand la fumée arrive, **se dissipe progressivement** quand elle n'est plus alimentée, et **se propage** de pièce en pièce par les portes ouvertes ou forcées | montée 2 s, dissipation 15 s |
| **Mouvements / intrusions** | des équipes de cambrioleurs (jusqu'à 2) entrent par un sas, passent **d'une pièce voisine à l'autre** par les portes, forcent les portes verrouillées, volent, puis attaquent le pod voisin ou s'enfuient | une action toutes les 8 s, forçage 5 s, ~1 arrivée toutes les 2 min |
| **Portes** | états cohérents : ouverte, fermée, verrouillée, forcée (cassée tant qu'elle n'est pas réparée) | parcours des visiteurs ouvert, service et sas fermés au départ |

Le temps est continu : la pression, la fumée et les comptes à rebours sont recalculés en permanence,
et chaque événement est horodaté.

---

## 3. Affichage en direct

La page se met à jour toute seule :

- **plan des pods vus du dessus** : pièces, œuvres, portes colorées selon leur état (gris fermée,
  orange ouverte, vert verrouillée, rouge forcée), badge des intrus dans la pièce où ils sont, fumée animée ;
- **pression de chaque pod**, dans son bandeau, en kPa (mise à jour toutes les 200 ms) ;
- **statut de chaque pièce** : « FUITE », « Fuite isolée », « Fumée (se dissipe) », « Tech 1 dans 4 s »… ;
- **journal des événements** horodaté, par niveau (info, avertissement, critique), à acquitter ;
- **statut de la simulation** (compte à rebours, intrusion en cours, nombre d'équipes) ;
- **la Poule Gardienne**, qui change d'animation selon la situation.

---

## 4. Réaction au dépassement de seuil

| Seuil | Réaction |
|---|---|
| **Brèche détectée** dans une pièce | alerte **critique** dans le journal, la pièce **clignote en rouge**, la poule joue l'**alerte du pod** concerné avec un cri d'alarme |
| Pression **< 95 kPa** (950 hPa) | le pod passe en **fuite** : contour du pod rouge qui clignote, pression affichée en rouge (« Fuite · 92,4 kPa »), alerte critique |
| Pression **< 50 kPa** (500 hPa) | **pod détruit** : il s'éteint, les simulations s'arrêtent et l'écran de fin « **Viré** » s'affiche (temps de service, œuvres volées) |
| **Intrusion, vol, effraction** | alertes critiques, badge de l'équipe sur le plan, poule énervée (cri énervé) |

**Actions automatiques** : une équipe de techniciens sur place prend en charge toute nouvelle brèche
de sa pièce ; la fumée se propage et se dissipe d'elle-même ; la pression remonte dès que la pièce est isolée.

**Actions du poste central** (sur la pièce sélectionnée) : *Fermer les portes* (isole la pièce : la fuite est
contenue, les intrus doivent forcer), *Enfumer* (ralentit les intrus), *Envoyer les gardes* (arrêtent les intrus,
récupèrent les œuvres), *Envoyer les techniciens* (2 équipes : réparent la brèche puis les portes forcées).

---

## 5. Bouton de simulation

Dans le bloc **Simulation** du menu : cliquer une pièce, puis **« Simuler une fuite »**.
Une brèche s'ouvre immédiatement dans cette pièce : alerte critique tout de suite, puis la pression du pod
passe sous le seuil de 95 kPa en moins de 2 s. Un second clic arrête la fuite simulée.

---

## Lancer le labo

Le labo est en modules ES : il ne s'ouvre pas en double-cliquant sur `index.html` (`file://`), il faut un serveur.

```sh
cd archi-pp
npm run dev                    # puis http://localhost:5173/labo/index.html
# ou, sans Node :
python3 -m http.server 8000    # puis http://localhost:8000/labo/index.html
```

Un tuto s'ouvre au chargement ; la simulation (brèches aléatoires, intrusion 10 s plus tard) commence quand on le ferme.

### Commandes de test (console du navigateur)

```js
pod_2_salle1_chute = true   // brèche dans la pièce 1 du pod 2 (false : réparée)
pod_3_hpa = 900             // forcer une pression (hPa)
lancerIntrusion()           // une équipe de cambrioleurs entre tout de suite
arreterIntrusion()          // plus d'intrusions ; reprendreIntrusion() pour relancer
lancerFuite()               // une brèche dans une pièce au hasard
arreterFuites()             // plus de brèches aléatoires ; reprendreFuites() pour relancer
pause()                     // fige brèches et intrusions ; reprendre() pour continuer
```

La poule : survoler pour régler son niveau d'interaction (0 muette, 1 normale, 2 insupportable,
gardé dans le cookie `musee_labo_mascotte`), touche **M** pour la couper. Détails dans [`mascotte/README.md`](mascotte/README.md).

---

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | le poste central : plan des pods, menu d'actions, journal, tuto, écran de fin |
| `index.js` | capteurs simulés (pression, brèches, fumée, portes), actions, gardes, techniciens, journal |
| `events.js` | simulation des intrusions et des brèches aléatoires, compte à rebours |
| `tuto.js` | tuto au chargement (bouton « Aide ») |
| `mascotte/` | la Poule Gardienne : animations GIF, sons synthétisés, réglages |
| `st.scss` → `st.css` | styles (à recompiler après modification du SCSS) |
| `media/` | textures : sol lunaire, sol des pods, fumée |
