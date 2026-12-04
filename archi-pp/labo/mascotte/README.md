# Mascotte : la poule gardienne

`mascotte.js` affiche la poule en bas à gauche de l'écran principal et change son animation selon les événements du journal.
Elle ne se déplace que dans ses animations de marche (`poule-se-presente`, `poule-marche`).
Les GIF (tirés de `poule-100x100.zip`) font tous 100 × 100 px, avec la poule à la même échelle et les pattes sur la même ligne.

| Fichier | Quand |
|---|---|
| `poule-se-presente.gif` | présentation, à l'ouverture de la page |
| `poule-gardien-animee.gif` | au calme (par défaut) |
| `poule-ennui.gif`, `poule-marche.gif`, `poule-vole-vers-toi.gif`, `poule-tourne.gif`, `poule-interpelle.gif` | ennui : calme depuis 12 à 30 s, une séquence de 1 à 3 animations au hasard, jouées 1 ou plusieurs fois, parfois en miroir (puis retour au calme) |
| `poule-interpelle.gif` | avertissement (porte forcée, mouvement, fumée…) |
| `poule-gardien-enervee.gif` | événement critique (vol, effraction…) |
| `alerte-fuite-pod-<pod>.gif` | fuite dans le pod |
| `alerte-intrusion-pod-<pod>.gif` | intrusion dans le pod |
| `poule-tourne.gif` | bonne nouvelle (cambrioleurs arrêtés, fuite réparée…) |
| `poule-vole-vers-toi.gif` | pod détruit, écran « Viré » |
| `poule-pond-un-easter-egg.gif` | easter egg : 20 clics successifs sur la poule (au calme) |

`<pod>` : alpha, beta, gamma, delta, epsilon.

Quand la poule s'ennuie, un clic lui donne de l'attention : elle arrête de s'ennuyer et reprend sa garde.

## Niveau d'interaction

Au survol de la poule, trois boutons à icônes (haut-parleur) apparaissent au-dessus de sa tête :

| Icône | Niveau | Comportement |
|---|---|---|
| haut-parleur barré | aucun | reste calme : ne réagit à rien (sauf la fin de partie) et ne s'ennuie pas |
| haut-parleur, 1 onde | normal | comportement habituel (par défaut) |
| haut-parleur, 2 ondes | insupportable | réagit à tous les événements, même les infos, et s'ennuie sans arrêt (2 à 6 s de calme, séquences plus longues) |
