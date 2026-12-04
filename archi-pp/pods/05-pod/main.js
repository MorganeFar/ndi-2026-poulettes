// Pod — tout ce dossier t'appartient, rien en dehors.
// Imports autorisés : three, three/addons/…, ../../commun/sdk.js, ../../commun/fps.js, ../../commun/vue-dessus.js
// Un pod a au plus 2 pièces, et chaque pièce expose 3 à 4 œuvres.
//
// Le pod est un grand module lunaire sous verrière (module.js) : 2 pièces, un sas visitable
// et une partie technique fermée. Dehors : le sol lunaire et le rover (exterieur.js) ; au-dessus,
// les étoiles et la Terre (ciel.js).

import * as THREE from 'three'
import { pret, surEntree, surSortie, vueDuDessus } from '../../commun/sdk.js'
import { creerFps } from '../../commun/fps.js'
import { cameraVueDuDessus } from '../../commun/vue-dessus.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { creerModule } from './module.js'
import { creerCiel } from './ciel.js'
import { creerExterieur } from './exterieur.js'
import { creerPodium } from './podium.js'
import pod from './pod.json'

document.title = pod.titre
document.querySelector('#titre').textContent = pod.titre
// Vue du dessus (?vue=dessus, utilisée par le labo) : sans toit, sans dehors, sans FPS, sans interface
document.documentElement.classList.toggle('vue-dessus', vueDuDessus)

// Rendu
const canvas = document.querySelector('#scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: vueDuDessus })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
// Rendu des couleurs plus doux pour les zones très claires (sol lunaire, lampes)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.1
// Ombres du soleil (ciel.js), seulement pendant la visite
renderer.shadowMap.enabled = !vueDuDessus
renderer.shadowMap.type = THREE.PCFSoftShadowMap

const scene = new THREE.Scene()
scene.background = vueDuDessus ? null : new THREE.Color(0x000000)
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1200)
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.45))

// Le module : murs, verrière, cloisons, portes, sas, décor technique
const module = creerModule(scene, renderer)
camera.position.copy(module.depart)

// Le ciel et le dehors n'existent pas en vue du dessus : la caméra du dessus se cadre sur toute la scène
const ciel = vueDuDessus ? null : creerCiel()
if (ciel) scene.add(ciel.groupe)
if (!vueDuDessus) scene.add(creerExterieur().groupe)

// Le podium NDI 2026, au centre de la pièce 1, face à l'entrée : la grosse poule blanche sur la 1re marche,
// Claude sur la 2e, Clawd sur la 3e
const podium = creerPodium()
podium.groupe.position.set(-3.4, 0, -3.6)
scene.add(podium.groupe)

// Reflets (scene.environment) : pendant la visite, le métal et la verrière reflètent le vrai dehors,
// capté une fois depuis le centre du module, module et podium cachés ; en vue du dessus, une pièce neutre.
const pmrem = new THREE.PMREMGenerator(renderer)
if (vueDuDessus) {
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.6
} else {
  const caches = [module.groupe, podium.groupe]
  for (const objet of caches) objet.visible = false
  scene.environment = pmrem.fromScene(scene, 0.02, 0.1, 1200, { position: new THREE.Vector3(0, 2, 0) }).texture
  for (const objet of caches) objet.visible = true
}
pmrem.dispose()

// Vue du dessus : on retire le toit et on regarde d'en haut
if (vueDuDessus) for (const element of module.toit) element.visible = false
let cameraRendu = camera

// Vue FPS commune : on marche dans les 2 pièces, le sas et le porche
const fps = vueDuDessus ? null : creerFps({ camera, canvas, limites: module.limites })
fps?.rendreInteractif(podium.poule.objet, podium.poule.sauter, 'faire sauter la poule')
fps?.rendreInteractif(podium.claude.objet, podium.claude.sauter, 'faire sauter Claude')
fps?.rendreInteractif(podium.clawd.objet, podium.clawd.sauter, 'faire sauter Clawd')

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
  podium.mettreAJour(dt)
  ciel?.mettreAJour(dt)
  fps?.mettreAJour(dt)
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
