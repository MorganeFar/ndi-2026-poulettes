// Partie commune — caméra de la vue du dessus d'un pod (utilisée quand `vueDuDessus` est vrai).
// Un pod l'importe (`../../commun/vue-dessus.js`) mais ne la modifie jamais.

import * as THREE from 'three'

const MARGE = 0.3 // m autour de l'emprise du pod

/**
 * Caméra orthographique placée au-dessus de `scene`, cadrée sur tout ce qui est visible.
 * À appeler une fois la scène construite et le toit masqué.
 * @param {THREE.Scene} scene
 * @param {number} aspect largeur / hauteur de l'écran
 */
export function cameraVueDuDessus(scene, aspect) {
  const boite = new THREE.Box3().setFromObject(scene, true)
  const centre = boite.getCenter(new THREE.Vector3())
  const taille = boite.getSize(new THREE.Vector3())

  // Demi-largeur et demi-profondeur à montrer, ajustées au rapport de l'écran
  let demiX = taille.x / 2 + MARGE
  let demiZ = taille.z / 2 + MARGE
  if (demiX / demiZ > aspect) demiZ = demiX / aspect
  else demiX = demiZ * aspect

  const camera = new THREE.OrthographicCamera(-demiX, demiX, demiZ, -demiZ, 0.1, 200)
  camera.position.set(centre.x, boite.max.y + 50, centre.z)
  camera.up.set(0, 0, -1) // le fond du pod en haut de l'écran
  camera.lookAt(centre.x, 0, centre.z)
  return camera
}
