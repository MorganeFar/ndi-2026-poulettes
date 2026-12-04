// Le podium 2026 : trois marches (or, argent, bronze), et la grosse poule blanche sur la plus haute.
// Vu de face (le visiteur regarde vers −z) :
//
//              [ 1 ]
//        [ 2 ] 2026  [ 3 ]
//
// Les chiffres et « 2026 » sont peints sur la face avant de chaque marche (CanvasTexture).

import * as THREE from 'three'
import { creerPoule } from './objets.js'

const LARGEUR = 1 // m, par marche
const PROFONDEUR = 1 // m
const MARCHES = [
  // x : décalage depuis le centre du podium
  { place: 2, x: -LARGEUR, hauteur: 0.7, couleur: '#c4cad1', encre: '#4a5260' },
  { place: 1, x: 0, hauteur: 1, couleur: '#d9b13b', encre: '#5c3f06', annee: '2026' },
  { place: 3, x: LARGEUR, hauteur: 0.45, couleur: '#b8743f', encre: '#4a2610' },
]
const HAUTEUR_POULE = 1.3 // m

// Saut de la poule quand on la touche : durée et hauteur
const SAUT = { duree: 0.9, hauteur: 0.6 }

/** Face avant d'une marche : fond de la couleur de la marche, numéro, et éventuellement l'année. */
function faceAvant({ place, hauteur, couleur, encre, annee }) {
  const pxParM = 256
  const canvas = document.createElement('canvas')
  canvas.width = LARGEUR * pxParM
  canvas.height = hauteur * pxParM
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = couleur
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  // Liseré
  ctx.strokeStyle = encre
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20)
  ctx.globalAlpha = 1
  ctx.fillStyle = encre
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const milieu = canvas.width / 2
  if (annee) {
    ctx.font = `bold ${canvas.height * 0.36}px system-ui, sans-serif`
    ctx.fillText(String(place), milieu, canvas.height * 0.3)
    ctx.font = `bold ${canvas.height * 0.3}px system-ui, sans-serif`
    ctx.fillText(annee, milieu, canvas.height * 0.7)
  } else {
    ctx.font = `bold ${Math.min(canvas.height * 0.6, 140)}px system-ui, sans-serif`
    ctx.fillText(String(place), milieu, canvas.height / 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/**
 * Construit le podium et sa poule, centrés en x = 0, z = 0, posés sur le sol, face vers +z.
 * @returns {{ groupe: THREE.Group, poule: THREE.Group, sauter: () => void, mettreAJour: (dt: number) => void }}
 */
export function creerPodium() {
  const groupe = new THREE.Group()

  for (const marche of MARCHES) {
    const { x, hauteur, couleur } = marche
    const flanc = new THREE.MeshStandardMaterial({ color: couleur, metalness: 0.55, roughness: 0.35 })
    const face = new THREE.MeshStandardMaterial({ map: faceAvant(marche), metalness: 0.4, roughness: 0.4 })
    // Ordre des faces d'une BoxGeometry : +x, −x, +y, −y, +z (avant), −z
    const bloc = new THREE.Mesh(new THREE.BoxGeometry(LARGEUR, hauteur, PROFONDEUR), [
      flanc,
      flanc,
      flanc,
      flanc,
      face,
      flanc,
    ])
    bloc.position.set(x, hauteur / 2, 0)
    bloc.castShadow = bloc.receiveShadow = true
    groupe.add(bloc)
  }

  // La poule, sur la plus haute marche, un peu en retrait pour que la queue ne dépasse pas
  const premiere = MARCHES.find((m) => m.place === 1)
  const socle = new THREE.Group() // position de repos de la poule
  socle.position.set(premiere.x, premiere.hauteur, -0.05)
  const poule = creerPoule({ hauteur: HAUTEUR_POULE })
  socle.add(poule)
  groupe.add(socle)

  let temps = 0
  let saut = null // temps écoulé depuis le début du saut, ou null

  return {
    groupe,
    poule,
    sauter() {
      if (saut === null) saut = 0
    },
    mettreAJour(dt) {
      temps += dt
      // Au repos : elle respire et regarde un peu à gauche, à droite
      const respire = 1 + 0.025 * Math.sin(temps * 2.4)
      poule.scale.set(1, respire, 1)
      let y = 0
      let tour = 0.18 * Math.sin(temps * 0.7)
      if (saut !== null) {
        saut += dt
        const p = Math.min(saut / SAUT.duree, 1)
        y = SAUT.hauteur * Math.sin(Math.PI * p)
        tour += Math.PI * 2 * (p * p * (3 - 2 * p)) // un tour complet, en douceur
        if (p >= 1) saut = null
      }
      poule.position.y = y
      poule.rotation.y = tour
    },
  }
}
