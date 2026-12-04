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
import { creerEcriteau } from './ecriteau.js'
import { creerCovid, creerGiletJaune, creerDatacenter, creerVaccin, creerPokemonGo, creerHyperloop } from './objets.js'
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

// Les œuvres : chacune sur un pilier, avec un écriteau (titre + description)
const OEUVRES_PIECE_1 = [
  {
    titre: 'La Grande Maladie',
    description:
      "En 2019, une souche de coronavirus s'est échappée d'un laboratoire et a provoqué une épidémie mondiale. Malgré plusieurs écrits attestant l'inexistence d'une telle maladie, une souche est confinée dans ce bocal.",
    construire: creerCovid,
  },
  {
    titre: 'Le Gilet jaune',
    description:
      "Les humains ont réussi à canaliser tout le spectre lumineux en une seule longueur d'onde. Pour célébrer cette avancée scientifique, tout un pays a décidé de défiler et de festoyer dans les rues.",
    construire: creerGiletJaune,
  },
  {
    titre: 'Vaccins à ARN messager (2020)',
    description: 'Développés en un temps record.',
    construire: creerVaccin,
  },
]

const OEUVRES_PIECE_2 = [
  {
    titre: "L'Avènement de l'IA",
    description:
      "Comme tout le monde était sur Internet et y publiait ses opinions les plus affligeantes sur tout, il existait désormais une masse immense de données pour entraîner des intelligences artificielles.",
    construire: creerDatacenter,
  },
  {
    titre: 'Pokémon GO (2016)',
    description: 'Des adultes qui courent après des créatures invisibles dans la rue.',
    construire: creerPokemonGo,
  },
  {
    titre: 'Hyperloop',
    description: 'Le train du futur, qui attend toujours son futur.',
    construire: creerHyperloop,
  },
]

const oeuvres = []
const ecriteaux = []
const RAYON_PILIER = { haut: 0.4, bas: 0.45 } // m, le pilier s'évase vers le bas

/**
 * Un spot de vitrine invisible au-dessus du pilier : il projette l'ombre de l'œuvre sur le dessus
 * du pilier, en biais, pour qu'elle se voie bien depuis l'entrée.
 */
function eclairerOeuvre(x, z, centrePiece) {
  const decalage = new THREE.Vector3(centrePiece.x - x, 0, centrePiece.z - z)
    .normalize()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.6)
    .multiplyScalar(0.6)
  const spot = new THREE.SpotLight(0xfff1dd, 20, 0, 0.25, 0.6, 1.5)
  spot.position.set(x + decalage.x, 2.8, z + decalage.z)
  spot.target.position.set(x, 1.2, z)
  spot.castShadow = true
  spot.shadow.mapSize.set(512, 512)
  spot.shadow.camera.near = 1
  spot.shadow.camera.far = 5
  spot.shadow.bias = -0.0005
  spot.shadow.normalBias = 0.01
  scene.add(spot, spot.target)
}

function creerOeuvre(numero, x, z, centrePiece, { construire, titre, description }) {
  const socle = new THREE.Mesh(
    new THREE.CylinderGeometry(RAYON_PILIER.haut, RAYON_PILIER.bas, 1, 32),
    new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }),
  )
  socle.position.set(x, 0.5, z)
  const oeuvre = construire()
  oeuvre.position.set(x, 1.4, z)
  scene.add(socle, oeuvre)
  oeuvre.traverse((objet) => {
    if (objet.isMesh) objet.castShadow = objet.receiveShadow = true
  })
  socle.castShadow = socle.receiveShadow = true
  const ecriteau = creerEcriteau(scene, camera, {
    x,
    z,
    rayonHaut: RAYON_PILIER.haut,
    rayonBas: RAYON_PILIER.bas,
    titre,
    description,
  })
  ecriteaux.push(ecriteau)
  if (!vueDuDessus) eclairerOeuvre(x, z, centrePiece)
  oeuvres.push({ numero, maillage: oeuvre, socle, ecriteau, titre })
}

module.oeuvres.forEach((piece, indice) => {
  // Centre de la pièce : la moyenne de ses trois emplacements
  const centre = { x: piece.reduce((s, p) => s + p.x, 0) / piece.length, z: piece.reduce((s, p) => s + p.z, 0) / piece.length }
  piece.forEach(({ x, z }, i) =>
    creerOeuvre(indice * 3 + i + 1, x, z, centre, (indice === 0 ? OEUVRES_PIECE_1 : OEUVRES_PIECE_2)[i]),
  )
})

// Reflets (scene.environment) : pendant la visite, le métal et la verrière reflètent le vrai dehors,
// capté une fois depuis le centre du module, module et œuvres cachés ; en vue du dessus, une pièce neutre.
const pmrem = new THREE.PMREMGenerator(renderer)
if (vueDuDessus) {
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.6
} else {
  const caches = [module.groupe, ...oeuvres.flatMap(({ maillage, socle, ecriteau }) => [maillage, socle, ecriteau.groupe])]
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
for (const { maillage, socle, ecriteau, titre } of oeuvres) {
  // E sur l'œuvre ou sur son pilier : agrandit l'écriteau devant le visiteur, E à nouveau le range
  const libelle = () => (ecriteau.ouvert ? "ranger l'écriteau" : `lire l'écriteau : ${titre}`)
  const basculer = () => {
    for (const autre of ecriteaux) if (autre !== ecriteau) autre.fermer()
    ecriteau.basculer()
    for (const cible of [maillage, socle]) fps?.rendreInteractif(cible, basculer, libelle())
  }
  for (const cible of [maillage, socle]) fps?.rendreInteractif(cible, basculer, libelle())
}

// Un écriteau ouvert se range avec E, même sans viser le pilier ; il se range aussi quand le visiteur s'éloigne
const fermerTout = () => ecriteaux.forEach((ecriteau) => ecriteau.fermer())
function fermerAuClavier(e) {
  if (e.code !== 'KeyE' || !ecriteaux.some((ecriteau) => ecriteau.ouvert)) return
  e.stopImmediatePropagation()
  if (!e.repeat) fermerTout()
}
addEventListener('keydown', fermerAuClavier, true)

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
  for (const ecriteau of ecriteaux) {
    if (ecriteau.ouvert && ecriteau.distance() > 3.5) ecriteau.fermer()
    ecriteau.mettreAJour(dt)
  }
  renderer.render(scene, cameraRendu)
}

surEntree(() => {
  derniere = 0
  renderer.setAnimationLoop(boucle)
})
surSortie(() => {
  renderer.setAnimationLoop(null)
  removeEventListener('keydown', fermerAuClavier, true)
  fermerTout()
  fps?.liberer()
})

// Première image rendue → la navette peut atterrir
renderer.render(scene, cameraRendu)
pret()
