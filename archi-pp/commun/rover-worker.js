// Partie commune — le Worker du rover : dessine la scène du rover sur un OffscreenCanvas, hors du thread principal.
// La destination se charge dans une iframe de même origine, donc sur le thread principal : ici, ses
// calculs de démarrage ne bloquent plus le trajet. Messages : voir rover.js.

import { creerSceneRover } from './rover-scene.js'

let scene = null

self.onmessage = ({ data }) => {
  switch (data.type) {
    case 'init':
      scene = creerSceneRover({
        canvas: data.canvas,
        largeur: data.largeur,
        hauteur: data.hauteur,
        ratio: data.ratio,
        surPremiereImage: () => self.postMessage({ type: 'premiereImage' }),
        surArrivee: () => self.postMessage({ type: 'arrivee' }),
      })
      break
    case 'taille':
      scene.taille(data.largeur, data.hauteur, data.ratio)
      break
    case 'partir':
      scene.partir(data.cible)
      break
    case 'arriver':
      scene.arriver()
      break
    case 'arreter':
      scene.arreter()
      break
  }
}
