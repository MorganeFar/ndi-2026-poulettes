// Pod d'accueil (avec le tuto, voir tuto.js) — tout ce dossier t'appartient, rien en dehors.
// Imports autorisés : three, three/addons/…, ../../commun/sdk.js, ../../commun/fps.js, ../../commun/vue-dessus.js
// Un pod a au plus 2 pièces, et chaque pièce expose 3 à 4 œuvres.
//
// Chaque pièce est un module lunaire rond coiffé d'une verrière ; un court tunnel relie les deux.
// Le ciel (étoiles, Terre) est dans ciel.js.

import * as THREE from 'three'
import { pret, surEntree, surSortie, stockage, vueDuDessus } from '../../commun/sdk.js'
import { creerFps } from '../../commun/fps.js'
import { cameraVueDuDessus } from '../../commun/vue-dessus.js'
import { creerCiel } from './ciel.js'
import { creerTuto } from './tuto.js'
import pod from './pod.json'

// Ambiance des pièces : à changer librement
const HAUTEUR_MUR = 2.6 // m, la verrière commence au-dessus
const RAYON = 3.8 // m, chaque pièce est un module rond de ce rayon
const TUNNEL = 0.8 // m, longueur du tunnel entre les deux modules
const PORTE = 1.6 // m, largeur du tunnel
const ECRASEMENT = 0.6 // la verrière est une demi-sphère aplatie en hauteur
const CENTRE = RAYON + TUNNEL / 2 // distance entre x = 0 et le centre de chaque pièce
const PIECES = [
  { x: -CENTRE, porte: 0, murs: 0xd8d2c4, sol: 0x4a4038 }, // porte : direction du tunnel (0 = +x)
  { x: CENTRE, porte: Math.PI, murs: 0xc4cfd8, sol: 0x343c47 },
]
// Angle de l'ouverture dans le mur rond, vu du centre de la pièce
const OUVERTURE = 2 * Math.asin(PORTE / 2 / RAYON)

document.title = pod.titre
document.querySelector('#titre').textContent = pod.titre
// Vue du dessus (?vue=dessus, utilisée par le labo) : sans toit, sans ciel, sans FPS, sans interface
document.documentElement.classList.toggle('vue-dessus', vueDuDessus)

// Rendu
const canvas = document.querySelector('#scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: vueDuDessus })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

const scene = new THREE.Scene()
scene.background = vueDuDessus ? null : new THREE.Color(0x000000)
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1000)
camera.position.set(PIECES[0].x, 1.6, RAYON - 1.2)
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.8))

// Le ciel n'existe pas en vue du dessus : la caméra du dessus se cadre sur toute la scène
const ciel = vueDuDessus ? null : creerCiel()
if (ciel) scene.add(ciel.groupe)

// Tout ce qui forme le toit (verrières, armatures, toit du tunnel) : masqué en vue du dessus
const toit = []

const verre = new THREE.MeshStandardMaterial({
  color: 0x9fc8ff,
  transparent: true,
  opacity: 0.12,
  roughness: 0.05,
  side: THREE.DoubleSide,
  depthWrite: false,
})
const metal = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.6, roughness: 0.35 })

/** Un mur plein (boîte fine) centré en (x, y, z), orienté le long de x ou de z. */
function mur({ longueur, hauteur = HAUTEUR_MUR, x, y = hauteur / 2, z, axe = 'x', couleur }) {
  const geometrie =
    axe === 'x'
      ? new THREE.BoxGeometry(longueur, hauteur, 0.1)
      : new THREE.BoxGeometry(0.1, hauteur, longueur)
  const maillage = new THREE.Mesh(
    geometrie,
    new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.9 }),
  )
  maillage.position.set(x, y, z)
  scene.add(maillage)
  return maillage
}

/**
 * Une paroi ronde autour du centre de la pièce, ouverte du côté du tunnel.
 * Angles comptés depuis +x vers +z ; dans un cylindre Three.js, θ = π/2 − angle.
 */
function paroi({ x, porte, rayon = RAYON, hauteur, y = hauteur / 2, couleur }) {
  const maillage = new THREE.Mesh(
    new THREE.CylinderGeometry(rayon, rayon, hauteur, 64, 1, true, Math.PI / 2 - porte + OUVERTURE / 2, 2 * Math.PI - OUVERTURE),
    new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.9, side: THREE.DoubleSide }),
  )
  maillage.position.set(x, y, 0)
  scene.add(maillage)
  return maillage
}

/** La couronne métallique en haut du mur rond, interrompue au-dessus du tunnel. */
function couronne({ x, porte }) {
  const points = []
  for (let i = 0; i <= 64; i++) {
    const angle = porte + OUVERTURE / 2 + (i / 64) * (2 * Math.PI - OUVERTURE)
    points.push(new THREE.Vector3(x + Math.cos(angle) * RAYON, HAUTEUR_MUR, Math.sin(angle) * RAYON))
  }
  const maillage = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 128, 0.08, 8, false),
    metal,
  )
  scene.add(maillage)
  return maillage
}

/** La verrière : une demi-sphère de verre aplatie, tenue par trois arceaux et un anneau au sommet. */
function verriere(x) {
  const dome = new THREE.Group()
  dome.position.set(x, HAUTEUR_MUR, 0)
  dome.scale.y = ECRASEMENT
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(RAYON, 64, 16, 0, 2 * Math.PI, 0, Math.PI / 2), verre))
  // Chaque arceau est un demi-tore vertical qui passe par le sommet : 3 arceaux = 6 nervures
  for (let k = 0; k < 3; k++) {
    const arceau = new THREE.Mesh(new THREE.TorusGeometry(RAYON, 0.035, 8, 48, Math.PI), metal)
    arceau.rotation.y = (k * Math.PI) / 3
    dome.add(arceau)
  }
  const rayonSommet = 0.5
  const sommet = new THREE.Mesh(new THREE.TorusGeometry(rayonSommet, 0.05, 8, 32), metal)
  sommet.rotation.x = Math.PI / 2
  sommet.position.y = Math.sqrt(RAYON ** 2 - rayonSommet ** 2)
  dome.add(sommet)
  scene.add(dome)
  return dome
}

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

function creerPiece({ x, porte, murs, sol }, indice) {
  const plancher = new THREE.Mesh(
    new THREE.CircleGeometry(RAYON, 64),
    new THREE.MeshStandardMaterial({ color: sol, roughness: 0.7 }),
  )
  plancher.rotation.x = -Math.PI / 2
  plancher.position.set(x, 0, 0)
  scene.add(plancher)

  paroi({ x, porte, hauteur: HAUTEUR_MUR, couleur: murs })
  paroi({ x, porte, rayon: RAYON - 0.02, hauteur: 0.15, couleur: 0x2a2a2e }) // plinthe
  couronne({ x, porte })
  toit.push(verriere(x))

  const lampe = new THREE.PointLight(0xfff1dd, 5, 0, 1.5)
  lampe.position.set(x, HAUTEUR_MUR - 0.3, 0)
  scene.add(lampe)

  // 3 œuvres en arc le long du fond (−z), face à l'entrée
  ;[-1, 0, 1].forEach((decalage, i) => {
    const angle = -Math.PI / 2 + decalage
    creerOeuvre(indice * 3 + i + 1, x + Math.cos(angle) * (RAYON - 1.2), Math.sin(angle) * (RAYON - 1.2), formes[i])
  })
}

PIECES.forEach(creerPiece)

// Le tunnel entre les deux modules : il mord un peu dans les murs ronds pour ne pas laisser de jour
const longueurTunnel = TUNNEL + 0.3
const solTunnel = new THREE.Mesh(
  new THREE.PlaneGeometry(longueurTunnel, PORTE),
  new THREE.MeshStandardMaterial({ color: 0x3b3b40, roughness: 0.8 }),
)
solTunnel.rotation.x = -Math.PI / 2
solTunnel.position.y = 0.002
scene.add(solTunnel)
mur({ longueur: longueurTunnel, x: 0, z: -PORTE / 2, couleur: 0xbcbcbc })
mur({ longueur: longueurTunnel, x: 0, z: PORTE / 2, couleur: 0xbcbcbc })
const toitTunnel = new THREE.Mesh(
  new THREE.BoxGeometry(longueurTunnel, 0.1, PORTE + 0.1),
  new THREE.MeshStandardMaterial({ color: 0xbcbcbc, roughness: 0.9 }),
)
toitTunnel.position.y = HAUTEUR_MUR + 0.05
scene.add(toitTunnel)
toit.push(toitTunnel)

// Vue du dessus : on retire le toit et on regarde d'en haut
if (vueDuDessus) for (const element of toit) element.visible = false
let cameraRendu = camera

/**
 * Un disque où l'on peut marcher, découpé en bandes le long de z (la vue FPS ne connaît que des rectangles).
 * Nombre de bandes impair : une bande entière est centrée devant la porte (z = 0).
 */
function limitesDisque(cx, r, bandes = 11) {
  const epaisseur = (2 * r) / bandes
  return Array.from({ length: bandes }, (_, i) => {
    const minZ = -r + i * epaisseur
    const milieu = minZ + epaisseur / 2
    const demiLargeur = Math.sqrt(r * r - milieu * milieu)
    return { minX: cx - demiLargeur, maxX: cx + demiLargeur, minZ, maxZ: minZ + epaisseur }
  })
}

// Vue FPS commune : on marche dans le module 1, le tunnel et le module 2
const marge = 0.5
const fps = vueDuDessus ? null : creerFps({
  camera,
  canvas,
  limites: [
    ...limitesDisque(PIECES[0].x, RAYON - marge),
    { minX: -TUNNEL / 2 - 1, maxX: TUNNEL / 2 + 1, minZ: -PORTE / 2 + 0.3, maxZ: PORTE / 2 - 0.3 },
    ...limitesDisque(PIECES[1].x, RAYON - marge),
  ],
})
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
