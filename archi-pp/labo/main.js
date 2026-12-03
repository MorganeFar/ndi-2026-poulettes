// Labo — tout ce dossier t'appartient, rien en dehors.
// Imports autorisés : three, three/addons/…, ../commun/sdk.js, ../commun/destinations.js (lecture seule)
//
// La base lunaire vue du dessus : l'aire de la navette au centre, les pods en couronne autour.
// Chaque pod se dessine lui-même en vue du dessus dans sa tuile (iframe `?vue=dessus`) :
// le labo ne connaît pas leur code, un pod cassé laisse juste sa tuile vide.
// On regarde seulement : aucun clic.

import * as THREE from 'three'
import { pret, surEntree, surSortie } from '../commun/sdk.js'
import { destinations } from '../commun/destinations.js'
import labo from './labo.json'

document.title = labo.titre
document.querySelector('#titre').textContent = labo.titre

// Proportions de la base, en fraction du plus petit côté de l'écran
const RAYON = 0.33 // distance entre le centre et chaque pod
const LARGEUR_TUILE = 0.3 // un pod fait 16 × 8 m : tuiles en 2:1
const RAYON_AIRE = 0.09 // aire de la navette

// Les tuiles : une iframe par pod, en vue du dessus
const pods = destinations.filter((d) => d.id !== 'labo')
const base = document.querySelector('#base')
const tuiles = pods.map((pod) => {
  const tuile = document.createElement('figure')
  tuile.className = 'pod'
  const vue = document.createElement('iframe')
  vue.src = `../pods/${pod.id}/index.html?vue=dessus`
  vue.title = `${pod.titre}, vu du dessus`
  vue.tabIndex = -1
  const legende = document.createElement('figcaption')
  legende.textContent = `${pod.numero} · ${pod.titre}`
  tuile.append(vue, legende)
  base.append(tuile)
  return tuile
})

// Le sol lunaire, vu du dessus (unités = pixels de l'écran)
const canvas = document.querySelector('#sol')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x5e5e62)
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000)
camera.position.set(0, 1000, 0)
camera.up.set(0, 0, -1)
camera.lookAt(0, 0, 0)

const soleil = new THREE.DirectionalLight(0xffffff, 2.4)
soleil.position.set(-400, 300, -200)
scene.add(soleil, new THREE.AmbientLight(0x50505c, 0.6))

const geometrieSol = new THREE.PlaneGeometry(4000, 4000, 120, 120)
geometrieSol.rotateX(-Math.PI / 2)
const position = geometrieSol.attributes.position
for (let i = 0; i < position.count; i++) {
  const x = position.getX(i)
  const z = position.getZ(i)
  position.setY(i, Math.sin(x * 0.011) * Math.cos(z * 0.009) * 18 + Math.sin(x * 0.05 + z * 0.04) * 4)
}
geometrieSol.computeVertexNormals()
scene.add(
  new THREE.Mesh(
    geometrieSol,
    new THREE.MeshStandardMaterial({ color: 0x8c8c8c, roughness: 1, flatShading: true }),
  ),
)

// L'aire de la navette et les allées vers chaque pod (mises à l'échelle dans `disposer`)
const beton = new THREE.MeshStandardMaterial({ color: 0x3a4049, roughness: 0.9 })
const balise = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0x663300 })
const aire = new THREE.Group()
const disque = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 64), beton)
const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.04, 8, 64), balise)
anneau.rotation.x = Math.PI / 2
anneau.position.y = 2
aire.add(disque, anneau)
aire.position.y = 30
scene.add(aire)

const allees = pods.map(() => {
  const allee = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), beton)
  scene.add(allee)
  return allee
})

function disposer() {
  const largeur = innerWidth
  const hauteur = innerHeight
  const cote = Math.min(largeur, hauteur)
  renderer.setSize(largeur, hauteur, false)
  Object.assign(camera, { left: -largeur / 2, right: largeur / 2, top: hauteur / 2, bottom: -hauteur / 2 })
  camera.updateProjectionMatrix()

  aire.scale.set(cote * RAYON_AIRE, 1, cote * RAYON_AIRE)

  tuiles.forEach((tuile, i) => {
    // En couronne, le premier pod en haut
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / tuiles.length
    const dx = Math.cos(angle) * cote * RAYON
    const dy = Math.sin(angle) * cote * RAYON
    Object.assign(tuile.style, {
      left: `${largeur / 2 + dx}px`,
      top: `${hauteur / 2 + dy}px`,
      width: `${cote * LARGEUR_TUILE}px`,
      height: `${(cote * LARGEUR_TUILE) / 2}px`,
    })
    // L'allée relie l'aire au pod (écran vers le bas = +z dans la scène)
    const allee = allees[i]
    allee.scale.set(Math.hypot(dx, dy), 1, cote * 0.035)
    allee.position.set(dx / 2, 25, dy / 2)
    allee.rotation.y = -Math.atan2(dy, dx)
  })

  renderer.render(scene, camera)
}
addEventListener('resize', disposer)
disposer()

// Rien ne bouge sur le sol : un rendu suffit, refait au redimensionnement.
surEntree(() => renderer.render(scene, camera))
surSortie(() => {})

pret()
