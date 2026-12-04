// Le podium NDI 2026 : trois marches (or, argent, bronze), la grosse poule blanche sur la plus haute,
// Claude sur la 2e et Clawd sur la 3e. Vu de face (le visiteur regarde vers −z) :
//
//                 [   1    ]
//      [   2    ] NDI 2026 [   3    ]
//
// Les chiffres et « NDI 2026 » sont peints sur la face avant de chaque marche (CanvasTexture).

import * as THREE from 'three'
import { creerPoule, creerClaude, creerClawd } from './objets.js'

const LARGEUR = 1 // m, par marche
const PROFONDEUR = 1 // m
const MARCHES = [
  // x : décalage depuis le centre du podium
  { place: 2, x: -LARGEUR, hauteur: 0.7, couleur: '#c4cad1', encre: '#4a5260' },
  { place: 1, x: 0, hauteur: 1, couleur: '#d9b13b', encre: '#5c3f06', legende: 'NDI 2026' },
  { place: 3, x: LARGEUR, hauteur: 0.45, couleur: '#b8743f', encre: '#4a2610' },
]

// Saut d'un invité quand on le touche : durée (s) et hauteur (m)
const SAUT = { duree: 0.9, hauteur: 0.6 }

/** Face avant d'une marche : fond de la couleur de la marche, numéro, et éventuellement une légende. */
function faceAvant({ place, hauteur, couleur, encre, legende }) {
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
  const police = (px) => `bold ${px}px system-ui, sans-serif`
  if (legende) {
    ctx.font = police(canvas.height * 0.36)
    ctx.fillText(String(place), milieu, canvas.height * 0.3)
    // La légende remplit la largeur utile (liseré compris), sans dépasser 30 % de la hauteur
    const largeurUtile = canvas.width - 44
    let taille = canvas.height * 0.3
    ctx.font = police(taille)
    taille *= Math.min(1, largeurUtile / ctx.measureText(legende).width)
    ctx.font = police(taille)
    ctx.fillText(legende, milieu, canvas.height * 0.7)
  } else {
    ctx.font = police(Math.min(canvas.height * 0.6, 140))
    ctx.fillText(String(place), milieu, canvas.height / 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/**
 * Un invité posé sur une marche : il respire et regarde un peu autour de lui, et `sauter()`
 * le fait bondir en faisant un tour sur lui-même. `dephasage` (s) évite qu'ils bougent ensemble.
 */
function poserInvite(objet, marche, { recul = 0, dephasage = 0 } = {}) {
  const socle = new THREE.Group() // position de repos, sur le dessus de la marche
  socle.position.set(marche.x, marche.hauteur, recul)
  socle.add(objet)
  let temps = dephasage
  let saut = null // temps écoulé depuis le début du saut, ou null

  return {
    socle,
    objet,
    sauter() {
      if (saut === null) saut = 0
    },
    mettreAJour(dt) {
      temps += dt
      objet.scale.set(1, 1 + 0.025 * Math.sin(temps * 2.4), 1)
      let y = 0
      let tour = 0.18 * Math.sin(temps * 0.7)
      if (saut !== null) {
        saut += dt
        const p = Math.min(saut / SAUT.duree, 1)
        y = SAUT.hauteur * Math.sin(Math.PI * p)
        tour += Math.PI * 2 * (p * p * (3 - 2 * p)) // un tour complet, en douceur
        if (p >= 1) saut = null
      }
      objet.position.y = y
      objet.rotation.y = tour
    },
  }
}

/**
 * Construit le podium et ses invités, centrés en x = 0, z = 0, posés sur le sol, face vers +z.
 * @returns {{ groupe: THREE.Group, poule: object, claude: object, clawd: object, mettreAJour: (dt: number) => void }}
 *   poule, claude, clawd : { objet (à rendre interactif), sauter() }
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

  const marche = (place) => MARCHES.find((m) => m.place === place)
  // La poule un peu en retrait, pour que sa queue ne dépasse pas de la marche
  const poule = poserInvite(creerPoule({ hauteur: 1.3 }), marche(1), { recul: -0.05 })
  const claude = poserInvite(creerClaude({ largeur: 0.9 }), marche(2), { dephasage: 1.7 })
  const clawd = poserInvite(creerClawd({ largeur: 0.9 }), marche(3), { dephasage: 3.1 })
  const invites = [poule, claude, clawd]
  for (const { socle } of invites) groupe.add(socle)

  return {
    groupe,
    poule,
    claude,
    clawd,
    mettreAJour(dt) {
      for (const invite of invites) invite.mettreAJour(dt)
    },
  }
}
