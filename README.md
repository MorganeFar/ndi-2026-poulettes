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


## Défi myDiL - Poule Gardienne 

La **Poule Gardienne** est une balise de sécurité connectée installée dans
chaque pièce des pods du Musée sur la Lune. Elle mesure la **pression de l'air**
(hPa), l'**état des portes**, les **mouvements** (intrusion), la **présence des œuvres** (vol) et la **densité de fumée**, puis alerte le poste central et permet d'agir à distance (verrouiller, enfumer, envoyer gardes ou techniciens).
Son avatar est la mascotte, qui réagit aux mesures.

La pression suit une décroissance exponentielle en cas de brèche (τ = 30 s) puis remonte quand la pièce est isolée; les brèches et les intrusions sont aléatoires mais rares; la fumée monte, se dissipe et se propage par les portes ouvertes.

**Seuils et réactions :**
- **Brèche détectée**: alerte critique, pièce qui clignote en rouge, la poule
  joue l'alerte du pod.
- **Pression < 95 kPa**: le pod passe en "fuite" (contour rouge clignotant, pression en rouge).
- **Pression < 50 kPa** : pod détruit, écran de fin "Viré".
- **Intrusion, vol, effraction** : alerte critique, badge de l'équipe sur le plan, poule énervée.

**Tester en 10 secondes :** ouvrir `labo/index.html`, fermer le tuto, cliquer une pièce puis **"Simuler une fuite"** (bouton "Simuler un dépassement") : la brèche s'ouvre, l'alerte tombe tout de suite et la pression passe sous 95 kPa en moins de 2s. Un second clic arrête la fuite simulée.