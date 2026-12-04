// Les œuvres du pod 2 : trois modèles 3D (.fbx) et trois icônes en primitives Three.js.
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

export const creerCovid = () => chargerModele(new URL('./covid.fbx', import.meta.url))

export const creerGiletJaune = () => chargerModele(new URL('./gilet-jaune.fbx', import.meta.url))

// Le datacenter est seul au centre de sa pièce : on le fait plus grand
export const creerDatacenter = () => chargerModele(new URL('./datacenter.fbx', import.meta.url), { taille: 0.9 })

const metal = () => new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: 0.8, roughness: 0.3 })
const verre = (couleur, opacite) =>
  new THREE.MeshStandardMaterial({ color: couleur, transparent: true, opacity: opacite, roughness: 0.1, depthWrite: false })

/** Une seringue en diagonale : corps de verre, liquide, piston, aiguille, et une hélice d'ARN. */
export function creerVaccin() {
  const groupe = new THREE.Group()
  const seringue = new THREE.Group() // construite le long de y, puis inclinée
  const cylindre = (rayon, longueur, materiau, y) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rayon, rayon, longueur, 24), materiau)
    m.position.y = y
    seringue.add(m)
    return m
  }
  const liquide = new THREE.MeshStandardMaterial({ color: 0x4ff0a8, emissive: 0x4ff0a8, emissiveIntensity: 0.5, roughness: 0.3 })
  cylindre(0.05, 0.26, liquide, 0)
  cylindre(0.058, 0.3, verre(0xbfe3ff, 0.3), 0)
  cylindre(0.085, 0.018, metal(), 0.15) // collerette
  cylindre(0.012, 0.22, metal(), 0.27) // tige du piston
  cylindre(0.06, 0.02, new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.6 }), 0.38) // appui du pouce
  const embout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.05, 16), metal())
  embout.position.y = -0.175
  seringue.add(embout)
  const aiguille = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 8), metal())
  aiguille.position.y = -0.29
  seringue.add(aiguille)
  seringue.rotation.z = Math.PI / 4
  groupe.add(seringue)

  // Brin d'ARN : une hélice de petites sphères qui s'enroule à côté de la seringue
  const hélice = new THREE.Group()
  for (let i = 0; i < 28; i++) {
    const t = i / 27
    for (const decalage of [0, Math.PI]) {
      const a = t * Math.PI * 5 + decalage
      const bille = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 10, 8),
        new THREE.MeshStandardMaterial({ color: decalage ? 0xff5e8a : 0x4f8cff, emissive: decalage ? 0xff5e8a : 0x4f8cff, emissiveIntensity: 0.35 }),
      )
      bille.position.set(Math.cos(a) * 0.05, (t - 0.5) * 0.4, Math.sin(a) * 0.05)
      hélice.add(bille)
    }
  }
  hélice.position.set(0.18, 0.05, 0)
  groupe.add(hélice)
  return groupe
}

/** Une Poké Ball, surmontée d'une épingle de carte (« GO »). */
export function creerPokemonGo() {
  const groupe = new THREE.Group()
  const rayon = 0.15
  const demi = (couleur, haut) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(rayon, 32, 16, 0, Math.PI * 2, haut ? 0 : Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.3, side: THREE.DoubleSide }),
    )
    groupe.add(m)
  }
  demi(0xe53935, true)
  demi(0xf5f5f5, false)
  const noir = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.5 })
  const bande = new THREE.Mesh(new THREE.CylinderGeometry(rayon + 0.003, rayon + 0.003, 0.025, 32), noir)
  groupe.add(bande)
  const bouton = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 24), noir)
  bouton.rotation.x = Math.PI / 2
  bouton.position.z = rayon
  groupe.add(bouton)
  const centre = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.035, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }))
  centre.rotation.x = Math.PI / 2
  centre.position.z = rayon
  groupe.add(centre)

  // Épingle de carte : une goutte (sphère + cône pointé vers le bas) flottant au-dessus
  const rouge = new THREE.MeshStandardMaterial({ color: 0x2f9bff, emissive: 0x2f9bff, emissiveIntensity: 0.4, roughness: 0.3 })
  const epingle = new THREE.Group()
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12), rouge)
  tete.position.y = 0.045
  const pointe = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 20), rouge)
  pointe.rotation.x = Math.PI
  pointe.position.y = -0.015
  const trou = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  trou.position.set(0, 0.045, 0.04)
  epingle.add(tete, pointe, trou)
  epingle.position.y = rayon + 0.12
  groupe.add(epingle)
  return groupe
}

/** Hyperloop : une capsule immobile au milieu de son tube de verre, sur deux pylônes. */
export function creerHyperloop() {
  const groupe = new THREE.Group()
  const ensemble = new THREE.Group() // construit le long de x
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 32, 1, true), verre(0xbfe3ff, 0.18))
  tube.rotation.z = Math.PI / 2
  ensemble.add(tube)
  for (const x of [-0.25, 0.25]) {
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 8, 32), metal())
    anneau.rotation.y = Math.PI / 2
    anneau.position.x = x
    ensemble.add(anneau)
  }
  const capsule = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.055, 0.2, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xeef1f4, metalness: 0.6, roughness: 0.25 }),
  )
  capsule.rotation.z = Math.PI / 2
  ensemble.add(capsule)
  const bandeau = new THREE.Mesh(
    new THREE.CylinderGeometry(0.057, 0.057, 0.12, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x6fd3ff, emissive: 0x6fd3ff, emissiveIntensity: 0.8 }),
  )
  bandeau.rotation.z = Math.PI / 2
  ensemble.add(bandeau)
  groupe.add(ensemble)
  for (const x of [-0.17, 0.17]) {
    const pylone = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.05), metal())
    pylone.position.set(x, -0.17, 0)
    groupe.add(pylone)
  }
  groupe.position.y = 0.05
  return groupe
}
