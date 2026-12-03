// Pod d'accueil (avec le tuto, voir tuto.js) — tout ce dossier t'appartient, rien en dehors.
// Imports autorisés : three, three/addons/…, ../../commun/sdk.js, ../../commun/fps.js, ../../commun/vue-dessus.js
// Un pod a au plus 2 pièces, et chaque pièce expose 3 à 4 œuvres.
//
// Le pod est un grand module lunaire sous verrière (module.js) : 2 pièces, un sas visitable
// et une partie technique fermée. Dehors : le sol lunaire et le rover (exterieur.js) ; au-dessus,
// les étoiles et la Terre (ciel.js).

import * as THREE from 'three'
import { pret, surEntree, surSortie, stockage, vueDuDessus } from '../../commun/sdk.js'
import { creerFps } from '../../commun/fps.js'
import { cameraVueDuDessus } from '../../commun/vue-dessus.js'
import { creerModule } from './module.js'
import { creerCiel } from './ciel.js'
import { creerExterieur } from './exterieur.js'
import { creerTuto } from './tuto.js'
import pod from './pod.json'

document.title = pod.titre
document.querySelector('#titre').textContent = pod.titre
// Vue du dessus (?vue=dessus, utilisée par le labo) : sans toit, sans dehors, sans FPS, sans interface
document.documentElement.classList.toggle('vue-dessus', vueDuDessus)

// Rendu
const canvas = document.querySelector('#scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: vueDuDessus })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

const scene = new THREE.Scene()
scene.background = vueDuDessus ? null : new THREE.Color(0x000000)
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1200)
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.7))

// Le module : murs, verrière, cloisons, portes, sas, décor technique
const module = creerModule(scene, renderer)
camera.position.copy(module.depart)

// Le ciel et le dehors n'existent pas en vue du dessus : la caméra du dessus se cadre sur toute la scène
const ciel = vueDuDessus ? null : creerCiel()
if (ciel) scene.add(ciel.groupe)
if (!vueDuDessus) scene.add(creerExterieur().groupe)

// Les œuvres : chacune se souvient de sa couleur (stockage du SDK)
const formes = [
  () => new THREE.BoxGeometry(0.5, 0.5, 0.5),
  () => new THREE.SphereGeometry(0.32, 32, 16),
  () => new THREE.ConeGeometry(0.3, 0.6, 32),
]
const oeuvres = []

function creerOeuvre(numero, x, z, forme) {
  const socle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.4, 1, 32),
    new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }),
  )
  socle.position.set(x, 0.5, z)
  const oeuvre = new THREE.Mesh(
    forme(),
    new THREE.MeshStandardMaterial({ color: stockage.lire(`oeuvre-${numero}`, 0x4f8cff) }),
  )
  oeuvre.position.set(x, 1.4, z)
  scene.add(socle, oeuvre)
  oeuvres.push({ numero, maillage: oeuvre })
  return oeuvre
}

module.oeuvres.forEach((piece, indice) =>
  piece.forEach(({ x, z }, i) => creerOeuvre(indice * 3 + i + 1, x, z, formes[i])),
)

// Vue du dessus : on retire le toit et on regarde d'en haut
if (vueDuDessus) for (const element of module.toit) element.visible = false
let cameraRendu = camera

// Vue FPS commune : on marche dans les 2 pièces, le sas et le porche
const fps = vueDuDessus ? null : creerFps({ camera, canvas, limites: module.limites })
const tuto = vueDuDessus ? null : creerTuto(camera)
for (const { numero, maillage } of oeuvres) {
  fps?.rendreInteractif(
    maillage,
    () => {
      const couleur = Math.floor(Math.random() * 0xffffff)
      maillage.material.color.setHex(couleur)
      stockage.ecrire(`oeuvre-${numero}`, couleur)
      tuto?.interaction()
    },
    `changer la couleur de l'œuvre ${numero}`,
  )
}

function redimensionner() {
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  if (vueDuDessus) cameraRendu = cameraVueDuDessus(scene, innerWidth / innerHeight)
}
addEventListener('resize', redimensionner)
redimensionner()

// Boucle : tourne seulement quand le visiteur est dans ce pod
let derniere = 0
function boucle(t) {
  const dt = derniere ? (t - derniere) / 1000 : 0
  derniere = t
  for (const { maillage } of oeuvres) maillage.rotation.y += dt * 0.5
  ciel?.mettreAJour(dt)
  fps?.mettreAJour(dt)
  tuto?.mettreAJour()
  renderer.render(scene, cameraRendu)
}

surEntree(() => {
  derniere = 0
  renderer.setAnimationLoop(boucle)
})
surSortie(() => {
  renderer.setAnimationLoop(null)
  fps?.liberer()
})

// Première image rendue → la navette peut atterrir
renderer.render(scene, cameraRendu)
pret()
