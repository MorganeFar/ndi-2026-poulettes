// Pod d'accueil — le tuto : apprend les commandes au visiteur, étape par étape.
// Chaque étape est validée en observant ce que fait le visiteur ; la progression est gardée.

import { stockage } from '../../commun/sdk.js'

const ETAPES = [
  {
    texte: 'Clique dans la scène pour entrer dans le musée.',
    faite: () => Boolean(document.pointerLockElement),
  },
  {
    texte: 'Bouge la souris pour regarder autour de toi.',
    faite: (suivi) => suivi.rotation > 0.6,
  },
  {
    texte: 'Avance avec Z Q S D ou les flèches. La porte mène à la deuxième pièce.',
    faite: (suivi) => suivi.distance > 1.5,
  },
  {
    texte: "Vise une œuvre avec le point au centre de l'écran et appuie sur E.",
    faite: (suivi) => suivi.interactions > 0,
  },
  {
    texte: 'Appuie sur Échap pour libérer la souris, puis choisis une destination dans le panneau Navette, à droite.',
    faite: () => !document.pointerLockElement,
  },
]

export function creerTuto(camera) {
  const panneau = document.createElement('aside')
  panneau.id = 'tuto'
  document.body.append(panneau)

  let etape = stockage.lire('tuto-etape', 0)
  let reference = null
  let interactions = 0

  function commencerEtape() {
    reference = { position: camera.position.clone(), quaternion: camera.quaternion.clone() }
    interactions = 0
    afficher()
  }

  function afficher() {
    panneau.replaceChildren()
    if (etape >= ETAPES.length) {
      const fin = document.createElement('p')
      fin.textContent = 'Tuto terminé · bonne visite !'
      const revoir = document.createElement('button')
      revoir.textContent = 'Revoir le tuto'
      revoir.addEventListener('click', () => {
        etape = 0
        stockage.ecrire('tuto-etape', etape)
        commencerEtape()
      })
      panneau.append(fin, revoir)
      return
    }
    const progression = document.createElement('p')
    progression.className = 'progression'
    progression.textContent = `Tuto · étape ${etape + 1}/${ETAPES.length}`
    const consigne = document.createElement('p')
    consigne.textContent = ETAPES[etape].texte
    panneau.append(progression, consigne)
  }

  commencerEtape()

  return {
    /** À appeler quand le visiteur interagit avec une œuvre. */
    interaction() {
      interactions++
    },
    /** À appeler à chaque image. */
    mettreAJour() {
      if (etape >= ETAPES.length) return
      const suivi = {
        rotation: camera.quaternion.angleTo(reference.quaternion),
        distance: camera.position.distanceTo(reference.position),
        interactions,
      }
      if (ETAPES[etape].faite(suivi)) {
        etape++
        stockage.ecrire('tuto-etape', etape)
        commencerEtape()
      }
    },
  }
}
