// Les œuvres du pod 3 : quatre modèles 3D (.fbx) et deux icônes en primitives Three.js (les deux failles).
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

export const creerDocumentaire = () => chargerModele(new URL('./documentaire.fbx', import.meta.url))
export const creerOgive = () => chargerModele(new URL('./ogive.fbx', import.meta.url))
export const creerSki = () => chargerModele(new URL('./ski.fbx', import.meta.url))
export const creerTeleporteur = () => chargerModele(new URL('./teleporteur.fbx', import.meta.url))

const metal = () => new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: 0.8, roughness: 0.3 })

/** Un écran de code PHP dont la vitre est fendue : des éclats rouges sortent de la fissure. */
export function creerFaillePhp() {
  const groupe = new THREE.Group()
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#10131a'
  ctx.fillRect(0, 0, 512, 360)
  ctx.font = '600 26px monospace'
  ctx.fillStyle = '#9b7bff'
  ctx.fillText('<?php', 24, 48)
  const code = ['$id = $_GET["id"];', 'include($id . ".php");', '// personne ne regarde', 'eval($_POST["x"]);', '?>']
  code.forEach((ligne, i) => {
    ctx.fillStyle = i === 3 ? '#ff5a5a' : '#8fd0a8'
    ctx.fillText(ligne, 24, 100 + i * 44)
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const cadre = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.03), new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.5 }))
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshBasicMaterial({ map: texture }))
  ecran.position.z = 0.016
  groupe.add(cadre, ecran)

  // La fissure : une ligne brisée rouge lumineuse en travers de l'écran, et quelques éclats
  const rouge = new THREE.MeshBasicMaterial({ color: 0xff3b3b })
  const points = [[-0.21, 0.12], [-0.1, 0.04], [-0.14, -0.02], [0.0, -0.06], [-0.02, -0.12], [0.1, -0.15]].map(
    ([x, y]) => new THREE.Vector3(x, y, 0.02),
  )
  groupe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0xff3b3b })))
  for (const [x, y, z, r] of [[0.05, -0.1, 0.07, 0.4], [-0.05, 0.0, 0.1, 1.2], [0.12, -0.05, 0.05, 2.1], [-0.16, 0.06, 0.08, 0.7]]) {
    const eclat = new THREE.Mesh(new THREE.TetrahedronGeometry(0.02), rouge)
    eclat.position.set(x, y, z)
    eclat.rotation.set(r, r * 1.3, 0)
    groupe.add(eclat)
  }
  groupe.rotation.x = -0.15
  return groupe
}

/** Une IA (sphère lumineuse) qui sort de sa zone : une cage en fil de fer dont l'une des faces est brisée. */
export function creerFailleOpenAI() {
  const groupe = new THREE.Group()
  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.3, 0.3, 0.3)),
    new THREE.LineBasicMaterial({ color: 0x6fd3ff }),
  )
  groupe.add(cage)
  // Le noyau, à moitié sorti de la cage par la face +x
  const lueur = new THREE.MeshStandardMaterial({ color: 0x10a37f, emissive: 0x10a37f, emissiveIntensity: 0.9, roughness: 0.3 })
  const noyau = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), lueur)
  noyau.position.set(0.2, 0.02, 0)
  groupe.add(noyau)
  for (const [rotation, echelle] of [[[0, 0, 0], 1], [[Math.PI / 3, 0.6, 0], 0.85], [[-Math.PI / 3, -0.6, 0], 0.85]]) {
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.14 * echelle, 0.006, 8, 48), lueur)
    anneau.position.copy(noyau.position)
    anneau.rotation.set(...rotation)
    groupe.add(anneau)
  }
  // Barreaux arrachés de la face +x : petits tronçons éparpillés
  for (const [x, y, z, r] of [[0.17, 0.15, 0.1, 0.5], [0.22, -0.16, -0.08, -0.9], [0.14, 0.05, -0.17, 1.4]]) {
    const barreau = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), metal())
    barreau.position.set(x, y, z)
    barreau.rotation.set(r, 0, r * 0.7)
    groupe.add(barreau)
  }
  groupe.rotation.y = -0.5
  return groupe
}
