// Pod d'accueil (avec le tuto, voir tuto.js) — tout ce dossier t'appartient, rien en dehors.
// Imports autorisés : three, three/addons/…, ../../commun/sdk.js, ../../commun/fps.js, ../../commun/vue-dessus.js
// Un pod a au plus 2 pièces, et chaque pièce expose 3 à 4 œuvres.

import * as THREE from 'three'
import { pret, surEntree, surSortie, stockage, vueDuDessus } from '../../commun/sdk.js'
import { creerFps } from '../../commun/fps.js'
import { cameraVueDuDessus } from '../../commun/vue-dessus.js'
import { creerTuto } from './tuto.js'
import pod from './pod.json'

// Ambiance des pièces : à changer librement
const HAUTEUR = 3 // m
const COTE = 8 // m, chaque pièce est un carré de COTE × COTE
const PORTE = 1.6 // m, largeur de l'ouverture entre les deux pièces
const PIECES = [
  { x: -COTE / 2, murs: 0xd8d2c4, sol: 0x4a4038 },
  { x: COTE / 2, murs: 0xc4cfd8, sol: 0x343c47 },
]

document.title = pod.titre
document.querySelector('#titre').textContent = pod.titre
// Vue du dessus (?vue=dessus, utilisée par le labo) : sans toit, sans FPS, sans interface
document.documentElement.classList.toggle('vue-dessus', vueDuDessus)

// Rendu
const canvas = document.querySelector('#scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: vueDuDessus })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

const scene = new THREE.Scene()
scene.background = vueDuDessus ? null : new THREE.Color(0x000000)
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100)
camera.position.set(PIECES[0].x, 1.6, COTE / 2 - 1)
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.1))

/** Un mur plein (boîte fine) centré en (x, y, z), orienté le long de x ou de z. */
function mur({ longueur, hauteur = HAUTEUR, x, y = hauteur / 2, z, axe = 'x', couleur }) {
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

// Les œuvres : chacune se souvient de sa couleur (stockage du SDK)
const formes = [
  () => new THREE.BoxGeometry(0.5, 0.5, 0.5),
  () => new THREE.SphereGeometry(0.32, 32, 16),
  () => new THREE.ConeGeometry(0.3, 0.6, 32),
]
const oeuvres = []
const plafonds = []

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

function creerPiece({ x, murs, sol }, indice) {
  const plancher = new THREE.Mesh(
    new THREE.PlaneGeometry(COTE, COTE),
    new THREE.MeshStandardMaterial({ color: sol, roughness: 0.7 }),
  )
  plancher.rotation.x = -Math.PI / 2
  plancher.position.set(x, 0, 0)
  const plafond = new THREE.Mesh(
    new THREE.PlaneGeometry(COTE, COTE),
    new THREE.MeshStandardMaterial({ color: murs, roughness: 1 }),
  )
  plafond.rotation.x = Math.PI / 2
  plafond.position.set(x, HAUTEUR, 0)
  scene.add(plancher, plafond)
  plafonds.push(plafond)

  // Murs du fond, de l'entrée et extérieur (le mur mitoyen est construit à part)
  mur({ longueur: COTE, x, z: -COTE / 2, couleur: murs })
  mur({ longueur: COTE, x, z: COTE / 2, couleur: murs })
  mur({ longueur: COTE, x: x + Math.sign(x) * (COTE / 2), z: 0, axe: 'z', couleur: murs })

  const lampe = new THREE.PointLight(0xfff1dd, 5, 0, 1.5)
  lampe.position.set(x, HAUTEUR - 0.5, 0)
  scene.add(lampe)

  // 3 œuvres le long du mur du fond
  ;[-2.5, 0, 2.5].forEach((dx, i) =>
    creerOeuvre(indice * 3 + i + 1, x + dx, -COTE / 2 + 1.5, formes[i]),
  )
}

PIECES.forEach(creerPiece)

// Mur mitoyen (x = 0) avec une ouverture au centre
const longueurPan = (COTE - PORTE) / 2
mur({ longueur: longueurPan, x: 0, z: -(PORTE + longueurPan) / 2, axe: 'z', couleur: 0xbcbcbc })
mur({ longueur: longueurPan, x: 0, z: (PORTE + longueurPan) / 2, axe: 'z', couleur: 0xbcbcbc })
// Le linteau au-dessus de la porte compte comme le toit : masqué en vue du dessus
plafonds.push(mur({ longueur: PORTE, hauteur: 0.8, x: 0, y: HAUTEUR - 0.4, z: 0, axe: 'z', couleur: 0xbcbcbc }))

// Vue du dessus : on retire le toit et on regarde d'en haut
if (vueDuDessus) for (const plafond of plafonds) plafond.visible = false
let cameraRendu = camera

// Vue FPS commune : on marche dans la pièce 1, la porte et la pièce 2
const marge = 0.4
const fps = vueDuDessus ? null : creerFps({
  camera,
  canvas,
  limites: [
    { minX: -COTE + marge, maxX: -marge, minZ: -COTE / 2 + marge, maxZ: COTE / 2 - marge },
    { minX: -1, maxX: 1, minZ: -PORTE / 2 + 0.3, maxZ: PORTE / 2 - 0.3 },
    { minX: marge, maxX: COTE - marge, minZ: -COTE / 2 + marge, maxZ: COTE / 2 - marge },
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
