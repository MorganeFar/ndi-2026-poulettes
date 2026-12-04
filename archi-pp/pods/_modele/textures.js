// Les matières du module et du dehors, de deux sortes :
// - générées dans le code : panneaux, isolant, métal brossé, bandes de danger, métal poli.
//   Chaque texture se calcule pixel par pixel à partir d'une « hauteur » (0 à 1) donnée en mètres
//   dans une tuile : on en tire la couleur, le relief (normalMap) et la rugosité (roughnessMap) ;
// - photographiées, de Poly Haven (CC0), rangées dans matieres/<id>/ : dalles en caoutchouc, tôle larmée,
//   régolithe du sol lunaire. Elles se chargent après coup : attendre matieresPretes() avant le premier rendu.
// Les UV des géométries sont en mètres (voir uvBoite, uvEchelle) : repeat = 1 / taille de la tuile.

import * as THREE from 'three'
import { hasard } from './bruit.js'

/**
 * Les matières Poly Haven : taille réelle d'une tuile (m) et cartes. diffuse (couleur, sRGB), nor_gl (relief,
 * convention OpenGL), arm (R = occlusion, G = rugosité, B = métal : les canaux que lit three.js).
 * Sans diffuse, la couleur du matériau reste unie ; `gris` passe la diffuse en gris clair, pour que la couleur
 * du matériau la teinte. Les chemins sont écrits en entier : Vite ne retrouve les fichiers que dans des
 * `new URL` littéraux.
 */
export const MATIERES = {
  caoutchouc: {
    metres: 2,
    normalMap: new URL('./matieres/rubber_tiles/rubber_tiles_nor_gl_1k.jpg', import.meta.url),
    arm: new URL('./matieres/rubber_tiles/rubber_tiles_arm_1k.jpg', import.meta.url),
  },
  larmee: {
    metres: 0.5,
    map: new URL('./matieres/metal_plate/metal_plate_diffuse_1k.jpg', import.meta.url),
    gris: true,
    normalMap: new URL('./matieres/metal_plate/metal_plate_nor_gl_1k.jpg', import.meta.url),
    arm: new URL('./matieres/metal_plate/metal_plate_arm_1k.jpg', import.meta.url),
  },
  regolithe: {
    metres: 3.1,
    map: new URL('./matieres/moon_01/moon_01_diffuse_1k.jpg', import.meta.url),
    normalMap: new URL('./matieres/moon_01/moon_01_nor_gl_1k.jpg', import.meta.url),
    arm: new URL('./matieres/moon_01/moon_01_arm_1k.jpg', import.meta.url),
  },
}

const chargeur = new THREE.ImageLoader()
const chargements = []

/** Résout quand toutes les matières Poly Haven demandées jusqu'ici sont posées ; une image manquante est signalée. */
export async function matieresPretes() {
  for (const r of await Promise.allSettled(chargements)) {
    if (r.status === 'rejected') console.warn('[pod] matière non chargée', r.reason)
  }
}

/**
 * Les cartes d'une matière Poly Haven (une entrée de MATIERES), à étaler dans les options d'un MeshStandardMaterial.
 * Les textures sont rendues tout de suite et leurs images arrivent ensuite (voir matieresPretes).
 */
export function chargerMatiere({ metres, map, gris, normalMap, arm }, anisotropie = 1) {
  const carte = (url, { srgb = false, enGris = false } = {}) => {
    const t = new THREE.Texture()
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / metres, 1 / metres)
    t.anisotropy = anisotropie
    chargements.push(
      chargeur.loadAsync(url.href).then((image) => {
        t.image = enGris ? versGris(image) : image
        t.needsUpdate = true
      }),
    )
    return t
  }
  const cartes = { normalMap: carte(normalMap) }
  if (map) cartes.map = carte(map, { srgb: true, enGris: gris })
  cartes.aoMap = cartes.roughnessMap = cartes.metalnessMap = carte(arm)
  return cartes
}

/**
 * Une photo passée en gris clair (moyenne ≈ `moyenne`, contrastes multipliés par `contraste`),
 * comme les motifs calculés : la couleur du matériau la teinte.
 */
function versGris(image, moyenne = 0.75, contraste = 1.6) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const contexte = canvas.getContext('2d')
  contexte.drawImage(image, 0, 0)
  const pixels = contexte.getImageData(0, 0, canvas.width, canvas.height)
  const d = pixels.data
  const luminance = new Float32Array(d.length / 4)
  let somme = 0
  for (let i = 0; i < luminance.length; i++) {
    luminance[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]
    somme += luminance[i]
  }
  const moyenneImage = somme / luminance.length
  for (let i = 0; i < luminance.length; i++) {
    const v = moyenne * 255 + (luminance[i] - moyenneImage) * contraste
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v // Uint8ClampedArray : borné à 0–255
  }
  contexte.putImageData(pixels, 0, 0)
  return canvas
}

/**
 * Crée les matériaux partagés du module. À appeler une fois.
 * `dalle`, `tole` et `brosse` prennent une couleur de teinte (un matériau par couleur, textures partagées).
 * `dalle` et `tole` viennent de Poly Haven : attendre matieresPretes() avant le premier rendu.
 */
export function creerMateriaux(renderer) {
  const anisotropie = renderer.capabilities.getMaxAnisotropy()
  const cartes = {
    panneau: fabriquer({ pixels: 512, metres: 1.2, relief: 0.004, ...PANNEAU }),
    isolant: fabriquer({ pixels: 256, metres: 0.4, relief: 0.012, ...ISOLANT }),
    // Dalles en caoutchouc : seulement le relief et la rugosité, la couleur de la zone reste unie
    dalle: chargerMatiere(MATIERES.caoutchouc, anisotropie),
    tole: chargerMatiere(MATIERES.larmee, anisotropie),
    brosse: fabriquer({ pixels: 256, metres: 0.5, relief: 0.0004, ...BROSSE }),
    danger: fabriquer({ pixels: 128, metres: 0.4, relief: 0, ...DANGER }),
  }
  // Les cartes absentes (null ou undefined) sont ignorées ; métal et rugosité multiplient leurs cartes
  const materiau = (c, options = {}) => new THREE.MeshStandardMaterial({ ...c, roughness: 1, ...options })
  const teinte = (c, options) => {
    const cache = new Map()
    return (couleur = 0xffffff) => {
      if (!cache.has(couleur)) cache.set(couleur, materiau(c, { color: couleur, ...options }))
      return cache.get(couleur)
    }
  }
  return {
    panneau: materiau(cartes.panneau),
    isolant: materiau(cartes.isolant, { side: THREE.DoubleSide }),
    danger: materiau(cartes.danger),
    dalle: teinte(cartes.dalle),
    tole: teinte(cartes.tole, { metalness: 1 }), // la carte dit où la peinture est usée jusqu'au métal
    brosse: teinte(cartes.brosse, { metalness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xd5d9de, metalness: 0.9, roughness: 0.25 }),
  }
}

/** Recalcule les UV d'une boîte (ou d'un plan) en mètres, par projection selon la normale de chaque face. */
export function uvBoite(geometrie) {
  const p = geometrie.attributes.position
  const n = geometrie.attributes.normal
  const uv = geometrie.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i))
    const ay = Math.abs(n.getY(i))
    if (ax > 0.5) uv.setXY(i, p.getZ(i), p.getY(i))
    else if (ay > 0.5) uv.setXY(i, p.getX(i), p.getZ(i))
    else uv.setXY(i, p.getX(i), p.getY(i))
  }
  uv.needsUpdate = true
  return geometrie
}

/** Multiplie les UV existants (de 0 à 1) pour les exprimer en mètres, ex. tour × hauteur d'un cylindre. */
export function uvEchelle(geometrie, su, sv) {
  const uv = geometrie.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  uv.needsUpdate = true
  return geometrie
}

// --- Les motifs : hauteur(x, y), couleur(x, y, h) → [r, v, b] (0–255), rugosite(x, y, h) → 0–1 ---
// x et y sont en mètres dans la tuile ; y descend dans l'image.

const lisse = THREE.MathUtils.smoothstep

// Panneaux façon station spatiale : une tuile de 1,2 m = 2 rangées de panneaux de 1,2 × 0,6 m
const PANNEAU = {
  hauteur(x, y) {
    const rangee = Math.floor(y / 0.6)
    const ly = y - rangee * 0.6
    const bord = Math.min(x, 1.2 - x, ly, 0.6 - ly)
    if (bord < 0.005) return 0 // joint
    let h = 0.55 + 0.35 * lisse(bord, 0.005, 0.022)
    for (const [cx, cy] of [[0.035, 0.035], [1.165, 0.035], [0.035, 0.565], [1.165, 0.565]]) {
      const d = Math.hypot(x - cx, ly - cy)
      if (d < 0.009) h = Math.max(h, 0.9 + 0.1 * (1 - (d / 0.009) ** 2)) // rivet
    }
    // Une grille d'aération sur le panneau du bas
    if (rangee === 1 && x > 0.75 && x < 1.05 && ly > 0.22 && ly < 0.38 && (x - 0.75) % 0.03 < 0.014) h = 0.15
    return h
  },
  couleur(x, y, h) {
    if (h < 0.05) return [70, 72, 76]
    if (h < 0.2) return [40, 42, 46]
    const rangee = Math.floor(y / 0.6)
    const base = (rangee === 0 ? 236 : 229) + (grain(x, y, 1.2, 1, 60) - 0.5) * 8
    return h > 0.9 ? [205, 208, 212] : [base, base - 1, base - 4]
  },
  rugosite(x, y, h) {
    if (h < 0.2) return 0.95
    if (h > 0.9) return 0.3
    return 0.5 + (grain(x, y, 1.2, 2, 40) - 0.5) * 0.15
  },
}

// Isolant capitonné en losanges de 0,4 m (le muret)
const ISOLANT = {
  hauteur(x, y) {
    const a = (x + y) / 0.4
    const b = (x - y) / 0.4
    const s = Math.sin(Math.PI * (a - Math.floor(a))) * Math.sin(Math.PI * (b - Math.floor(b)))
    return Math.pow(Math.max(0, s), 0.45)
  },
  couleur: (x, y, h) => {
    const f = 0.7 + 0.3 * h
    return [226 * f, 221 * f, 207 * f]
  },
  rugosite: () => 0.92,
}

// Métal brossé : des stries horizontales
const BROSSE = {
  hauteur: (x, y) => grain(x, y, 0.5, 9, 2, 220), // presque rien le long de x, beaucoup le long de y
  couleur: (x, y, h) => {
    const v = 200 + (h - 0.5) * 40
    return [v, v, v + 2]
  },
  rugosite: (x, y, h) => 0.3 + (h - 0.5) * 0.25,
}

// Bandes de danger jaunes et noires, en biais, de 10 cm
const DANGER = {
  hauteur: () => 0.5,
  couleur: (x, y) => (Math.floor((x + y) / 0.1) % 2 ? [32, 32, 34] : [242, 186, 34]),
  rugosite: () => 0.55,
}

/**
 * Bruit qui se répète sans couture sur une tuile de `metres` : une somme de sinus
 * dont les fréquences sont des nombres entiers de périodes par tuile.
 */
function grain(x, y, metres, graine, frequenceMax, frequenceMaxY = frequenceMax) {
  let somme = 0
  for (let k = 0; k < 10; k++) {
    const fx = Math.floor(hasard(graine, k, 1) * frequenceMax) + 1
    const fy = Math.floor(hasard(graine, k, 2) * frequenceMaxY) + 1
    const phase = hasard(graine, k, 3) * 2 * Math.PI
    somme += Math.sin(2 * Math.PI * ((fx * x) / metres + (fy * y) / metres) + phase)
  }
  return 0.5 + somme / 20
}

/** Calcule les trois cartes d'un motif carré (`pixels` de côté, `metres` de côté) et les prépare à se répéter. */
function fabriquer({ pixels, metres, relief, anisotropie = 1, hauteur, couleur, rugosite }) {
  const taillePixel = metres / pixels
  const H = new Float32Array(pixels * pixels)
  for (let j = 0; j < pixels; j++) {
    for (let i = 0; i < pixels; i++) H[j * pixels + i] = hauteur((i + 0.5) * taillePixel, (j + 0.5) * taillePixel)
  }

  const imageCouleur = new ImageData(pixels, pixels)
  const imageRelief = new ImageData(pixels, pixels)
  const imageRugosite = new ImageData(pixels, pixels)
  const pente = relief / (2 * taillePixel) // de l'écart de hauteur entre voisins à la pente réelle
  for (let j = 0; j < pixels; j++) {
    for (let i = 0; i < pixels; i++) {
      const k = j * pixels + i
      const x = (i + 0.5) * taillePixel
      const y = (j + 0.5) * taillePixel
      const h = H[k]
      imageCouleur.data.set([...couleur(x, y, h), 255], k * 4)

      // Relief : la pente vers la droite et vers le haut de l'image (le haut de l'image = +v)
      const dx = H[j * pixels + ((i + 1) % pixels)] - H[j * pixels + ((i - 1 + pixels) % pixels)]
      const dy = H[((j + 1) % pixels) * pixels + i] - H[((j - 1 + pixels) % pixels) * pixels + i]
      const nx = -dx * pente
      const ny = dy * pente
      const longueur = Math.hypot(nx, ny, 1)
      imageRelief.data.set([(nx / longueur) * 127.5 + 127.5, (ny / longueur) * 127.5 + 127.5, (1 / longueur) * 127.5 + 127.5, 255], k * 4)

      const r = THREE.MathUtils.clamp(rugosite(x, y, h), 0, 1) * 255
      imageRugosite.data.set([r, r, r, 255], k * 4)
    }
  }

  const texture = (image, srgb) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = pixels
    canvas.getContext('2d').putImageData(image, 0, 0)
    const t = new THREE.CanvasTexture(canvas)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / metres, 1 / metres)
    t.anisotropy = anisotropie
    return t
  }
  return {
    map: texture(imageCouleur, true),
    normalMap: relief > 0 ? texture(imageRelief, false) : null,
    roughnessMap: texture(imageRugosite, false),
  }
}
