// Les invités du podium : trois modèles 3D (.glb), sous licence CC-BY-4.0.
//
// - La poule (1re place) : « Low Poly Chicken » de Tiberiu Uncu,
//   https://sketchfab.com/3d-models/low-poly-chicken-29e61a713bd3413c8fc74c8453a1ada1
// - Claude (2e place) : « Pixel Claude with Pink Rhinestone Bow » de florah,
//   https://sketchfab.com/3d-models/pixel-claude-with-pink-rhinestone-bow-bb8a8f6cac8041b9a0b1579c85611ac6
// - Clawd (3e place) : « Clawd » de DalvikDevs,
//   https://sketchfab.com/3d-models/clawd-32b0a42dd0a144d28cf147a9b073699d

import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

/**
 * Charge un modèle .glb dans un groupe déjà en place (le modèle apparaît quand il est chargé).
 * Le modèle est posé sur y = 0 et centré en x et z ; sa hauteur vaut `hauteur` m, ou sa largeur
 * (en x) vaut `largeur` m. `retoucher(maillage)` est appelé sur chaque maillage une fois chargé.
 */
function chargerGlb(url, { hauteur, largeur, retoucher = () => {} }) {
  const groupe = new THREE.Group()
  new GLTFLoader().load(url.href, ({ scene: modele }) => {
    const boite = new THREE.Box3().setFromObject(modele)
    const dimensions = boite.getSize(new THREE.Vector3())
    const centre = boite.getCenter(new THREE.Vector3())
    modele.position.set(-centre.x, -boite.min.y, -centre.z)
    const cadre = new THREE.Group()
    cadre.add(modele)
    cadre.scale.setScalar(largeur ? largeur / dimensions.x : hauteur / dimensions.y)
    modele.traverse((objet) => {
      if (!objet.isMesh) return
      objet.castShadow = objet.receiveShadow = true
      retoucher(objet)
    })
    groupe.add(cadre)
  })
  return groupe
}

// La poule tire toutes ses couleurs d'une palette de 8 × 8 cases (une couleur par case).
// La crête et les barbillons y sont rouge-orangé : on repeint ces cases en vrai rouge.
const CASES_CRETE = [
  { x: 2, y: 5, couleur: '#e5302a' }, // reflets clairs
  { x: 3, y: 5, couleur: '#c8141a' }, // le gros de la crête et les barbillons
]

/** Copie de la palette de la poule, avec la crête repeinte. */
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

/** La grosse poule blanche à crête rouge, bec vers +z. */
export const creerPoule = ({ hauteur = 1.3 } = {}) =>
  chargerGlb(new URL('./poule.glb', import.meta.url), {
    hauteur,
    retoucher: (maillage) => {
      if (maillage.material.map) maillage.material.map = repeindreCrete(maillage.material.map)
    },
  })

/** Claude en pixels, avec son nœud rose, face vers +z. Plus large que haut : on règle sa largeur. */
export const creerClaude = ({ largeur = 0.9 } = {}) =>
  chargerGlb(new URL('./claude.glb', import.meta.url), { largeur })

/** Clawd en pixels, orange aux yeux noirs ; pareil de face et de dos. Plus large que haut. */
export const creerClawd = ({ largeur = 0.9 } = {}) =>
  chargerGlb(new URL('./clawd.glb', import.meta.url), { largeur })
