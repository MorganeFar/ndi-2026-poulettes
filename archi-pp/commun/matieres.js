// Partie commune — les matières Poly Haven (CC0) de la scène du rover, rangées dans commun/matieres/<id>/.
// Usage interne du rover : les pods et le labo ne l'importent pas.
//
// Les images sont chargées en ImageBitmap : la scène du rover tourne dans un Worker, où TextureLoader
// (qui passe par <img> et `document`) n'existe pas. ImageBitmapLoader marche aussi sur le thread principal.
//
// Chaque matière donne la taille réelle de sa tuile (en m, d'après Poly Haven) et ses cartes :
// diffuse (couleur, sRGB), nor_gl (relief, convention OpenGL), arm (R = occlusion, G = rugosité,
// B = métal : les canaux que lit three.js). Sans diffuse, la couleur du matériau reste unie.

import * as THREE from 'three'

// Les chemins sont écrits en entier : Vite ne retrouve les fichiers que dans des `new URL` littéraux
export const MATIERES = {
  regolithe: {
    tuile: 3.1,
    map: new URL('./matieres/moon_01/moon_01_diffuse_1k.jpg', import.meta.url),
    normalMap: new URL('./matieres/moon_01/moon_01_nor_gl_1k.jpg', import.meta.url),
    arm: new URL('./matieres/moon_01/moon_01_arm_1k.jpg', import.meta.url),
  },
  beton: {
    tuile: 3,
    map: new URL('./matieres/concrete_floor_worn_001/concrete_floor_worn_001_diffuse_1k.jpg', import.meta.url),
    normalMap: new URL('./matieres/concrete_floor_worn_001/concrete_floor_worn_001_nor_gl_1k.jpg', import.meta.url),
    arm: new URL('./matieres/concrete_floor_worn_001/concrete_floor_worn_001_arm_1k.jpg', import.meta.url),
  },
  plaques: {
    tuile: 2,
    normalMap: new URL('./matieres/metal_plate_02/metal_plate_02_nor_gl_1k.jpg', import.meta.url),
    arm: new URL('./matieres/metal_plate_02/metal_plate_02_arm_1k.jpg', import.meta.url),
  },
}

// L'ImageBitmap ignore `texture.flipY` : on retourne l'image au décodage. Pas de conversion de couleur
// du navigateur : les cartes de relief et d'ARM sont des données, pas des couleurs.
const chargeur = new THREE.ImageBitmapLoader().setOptions({
  imageOrientation: 'flipY',
  colorSpaceConversion: 'none',
  premultiplyAlpha: 'none',
})

// Une image chargée une seule fois, même si plusieurs matériaux la répètent différemment
const images = new Map()
function image(url) {
  const cle = url.href
  if (!images.has(cle)) images.set(cle, chargeur.loadAsync(cle))
  return images.get(cle)
}

/**
 * Habille `materiau` avec les cartes de `matiere` (une entrée de MATIERES), répétées pour couvrir
 * un support de `largeur` × `hauteur` mètres quand ses UV vont de 0 à 1.
 * Résout quand les cartes sont posées : à attendre avant de compiler la scène.
 */
export async function habiller(
  materiau,
  matiere,
  { largeur = matiere.tuile, hauteur = largeur, anisotropie = 1 } = {},
) {
  const texture = async (url, srgb) => {
    const t = new THREE.Texture(await image(url))
    t.flipY = false
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(largeur / matiere.tuile, hauteur / matiere.tuile)
    t.anisotropy = anisotropie
    t.needsUpdate = true
    return t
  }
  const [map, normalMap, arm] = await Promise.all([
    matiere.map && texture(matiere.map, true),
    texture(matiere.normalMap, false),
    texture(matiere.arm, false),
  ])
  if (map) materiau.map = map
  materiau.normalMap = normalMap
  materiau.aoMap = materiau.roughnessMap = materiau.metalnessMap = arm
  materiau.needsUpdate = true
  return materiau
}
