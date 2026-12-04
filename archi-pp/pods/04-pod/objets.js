// Les œuvres du pod 4 : trois modèles 3D (.fbx).
// Chacune est un groupe centré, d'environ 0,5 m de haut.

import * as THREE from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'

/**
 * Charge un modèle .fbx dans un groupe déjà en place (le modèle apparaît quand il est chargé).
 * Les modèles sont exportés en unités arbitraires : on les recentre, on met leur plus grande
 * dimension à `taille` m, puis on les oriente avec `rotation` (x, y, z en radians).
 */
function chargerModele(url, { taille = 0.5, rotation = [0, 0, 0] } = {}) {
  const groupe = new THREE.Group()
  new FBXLoader().load(url.href, (modele) => {
    const boite = new THREE.Box3().setFromObject(modele)
    const dimensions = boite.getSize(new THREE.Vector3())
    modele.position.sub(boite.getCenter(new THREE.Vector3()))
    const cadre = new THREE.Group()
    cadre.add(modele)
    cadre.scale.setScalar(taille / Math.max(dimensions.x, dimensions.y, dimensions.z))
    cadre.rotation.set(...rotation)
    modele.traverse((objet) => {
      if (objet.isMesh) objet.castShadow = objet.receiveShadow = true
    })
    groupe.add(cadre)
  })
  return groupe
}

export const creerChewingGum = () => chargerModele(new URL('./chewing-gum.fbx', import.meta.url))
export const creerConvecteurTemporel = () => chargerModele(new URL('./convecteur-temporel.fbx', import.meta.url))
export const creerArbre = () => chargerModele(new URL('./arbre.fbx', import.meta.url), { taille: 0.7 })
