// La poule du podium : un modèle 3D (.glb), une grosse poule blanche à crête rouge.
//
// Modèle « Low Poly Chicken » de Tiberiu Uncu, sous licence CC-BY-4.0 :
// https://sketchfab.com/3d-models/low-poly-chicken-29e61a713bd3413c8fc74c8453a1ada1

import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Le modèle tire toutes ses couleurs d'une palette de 8 × 8 cases (une couleur par case).
// La crête et les barbillons y sont rouge-orangé : on repeint ces cases en vrai rouge.
const CASES_CRETE = [
  { x: 2, y: 5, couleur: '#e5302a' }, // reflets clairs
  { x: 3, y: 5, couleur: '#c8141a' }, // le gros de la crête et les barbillons
]

/** Copie de la palette du modèle, avec la crête repeinte. */
function repeindreCrete(texture) {
  const { width, height } = texture.image
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(texture.image, 0, 0)
  const cote = width / 8
  for (const { x, y, couleur } of CASES_CRETE) {
    ctx.fillStyle = couleur
    ctx.fillRect(x * cote, y * cote, cote, cote)
  }
  const copie = texture.clone() // garde flipY, espace de couleur et filtrage du glTF
  copie.image = canvas
  copie.needsUpdate = true
  return copie
}

/**
 * La poule, dans un groupe déjà en place : elle apparaît quand le modèle est chargé.
 * Les pattes sont à y = 0, le centre en x et z, le bec vers +z. `hauteur` en mètres.
 */
export function creerPoule({ hauteur = 1.3 } = {}) {
  const groupe = new THREE.Group()
  new GLTFLoader().load(new URL('./poule.glb', import.meta.url).href, ({ scene: modele }) => {
    const boite = new THREE.Box3().setFromObject(modele)
    const dimensions = boite.getSize(new THREE.Vector3())
    const centre = boite.getCenter(new THREE.Vector3())
    modele.position.set(-centre.x, -boite.min.y, -centre.z)
    const cadre = new THREE.Group()
    cadre.add(modele)
    cadre.scale.setScalar(hauteur / dimensions.y)
    modele.traverse((objet) => {
      if (!objet.isMesh) return
      objet.castShadow = objet.receiveShadow = true
      if (objet.material.map) objet.material.map = repeindreCrete(objet.material.map)
    })
    groupe.add(cadre)
  })
  return groupe
}
