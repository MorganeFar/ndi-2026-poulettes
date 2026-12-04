# ndi-2026-poulettes

## Défi CESI — Mascotte

**Concept :** la poule gardienne veille sur le pod, en bas à gauche du labo : elle
réagit au journal d'événements (alertes, bonnes nouvelles) et s'ennuie si
tu ne t'occupes pas d'elle.

**Test:**
1. Tâche principale : *ex*: lancer une partie / surveiller un pod> -> la poule
   réagit aux événements du journal.
2. Erreur / blocage : action précise, *ex* forcer une porte, créer une fuite
   -> animation d'alerte (`alerte-fuite-pod-*`, `poule-gardien-enervee`).
3. Inactivité : ne rien faire ~30 s -> la poule s'ennuie (séquence aléatoire);
   un clic la calme.
4. Bonne nouvelle : *ex* réparer la fuite -> `poule-tourne`.

**Régler l'intrusion :** survole la poule -> 3 icônes haut-parleur :
barré = silencieuse, 1 onde = normal (défaut), 2 ondes = insupportable.

Comment la réduire / la rappeler : ex. bouton ✕ puis icône en coin.
Le choix est mémorisé après rechargement (`localStorage`).

**Bonus :** 20 clics successifs sur la poule au calme -> easter egg.

La touche **M** active ou enlève le mode muet (niveau « aucun ») ; en l'enlevant, la poule reprend le niveau d'avant. Le niveau à retrouver est gardé pendant la visite seulement ; si la page s'ouvre en mode muet, M ramène au niveau normal (1).


Pour plus de détails: [README spécial mascotte](./archi-pp/labo/mascotte/README.md)

Vidéo utilisation de la mascotte:
<video controls width="800">
  <source src="./enregistrement-compresse-mascotte.mp4" type="video/mp4">
  Votre navigateur ne supporte pas la balise vidéo.
</video>   