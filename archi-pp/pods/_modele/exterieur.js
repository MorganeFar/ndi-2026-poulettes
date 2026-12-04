// Dehors : le sol lunaire, ses crateres et ses rochers, et le rover garé devant la porte vitrée du sas.
// Relief, cratères et rover sont générés dans le code ; le sol et les rochers portent le régolithe
// de Poly Haven (textures.js). À ne pas ajouter en vue du dessus : la caméra du dessus se cadre sur toute la scène.

import * as THREE from 'three'
import { fbm, hasard } from './bruit.js'
import { MATIERES, chargerMatiere } from './textures.js'

const RAYON_SOL = 500 // m, au-delà on ne voit plus que l'horizon
const ZONE_PLATE = 11 // m autour du centre du module : sol plat, sous le plancher
const NIVEAU = -0.05 // m, le sol est juste sous le plancher du module

export function creerExterieur(renderer) {
  const groupe = new THREE.Group()
  const crateres = creerCrateres()
  const altitude = (x, z) => altitudeSol(x, z, crateres)
  // Une tuile de régolithe tous les 3,1 m : les UV du sol sont en mètres, ceux des rochers font 1 par rocher
  const regolithe = chargerMatiere(MATIERES.regolithe, renderer.capabilities.getMaxAnisotropy())
  const sol = creerSol(altitude, regolithe)
  sol.receiveShadow = true // l'ombre du module tombe dehors
  const rover = creerRover()
  rover.traverse((objet) => {
    if (objet.isMesh) objet.castShadow = objet.receiveShadow = true
  })
  groupe.add(sol, creerRochers(altitude, regolithe), rover)
  return { groupe }
}

/** Tire des nombres pseudo-aléatoires reproductibles (le même paysage à chaque visite). */
function suite(graine) {
  let i = 0
  return () => hasard(graine, i++, 7)
}

function creerCrateres() {
  const aleatoire = suite(11)
  return Array.from({ length: 45 }, () => {
    const distance = 22 + aleatoire() ** 1.5 * 260
    const angle = aleatoire() * 2 * Math.PI
    const rayon = 2.5 + aleatoire() ** 2 * 22
    return { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance, rayon }
  })
}

function altitudeSol(x, z, crateres) {
  const d = Math.hypot(x, z)
  // Collines lointaines et petites bosses ; tout s'aplatit autour du module
  const loin = THREE.MathUtils.smoothstep(d, ZONE_PLATE, 60)
  const pres = THREE.MathUtils.smoothstep(d, ZONE_PLATE - 2, 22)
  let y = NIVEAU
  y += loin * (fbm(x * 0.008 + 50, 0, z * 0.008, 4) - 0.5) * 40
  y += pres * (fbm(x * 0.12, 3, z * 0.12, 3) - 0.5) * 0.8
  for (const c of crateres) {
    const t = Math.hypot(x - c.x, z - c.z) / c.rayon
    if (t > 2.2) continue
    const bord = 0.08 * c.rayon
    // Cuvette sous le bord, puis rebord qui retombe en douceur
    y += loin * (t < 1 ? 0.28 * c.rayon * (t * t - 1) + bord : bord * Math.exp(-(((t - 1) / 0.35) ** 2)))
  }
  return y
}

/** Grille polaire : fine près du module, de plus en plus large vers l'horizon. */
function creerSol(altitude, regolithe) {
  const anneaux = 150
  const secteurs = 180
  const positions = []
  const couleurs = []
  const uvs = [] // en mètres, pour répéter le régolithe
  for (let i = 0; i <= anneaux; i++) {
    // Le premier anneau n'est pas de rayon nul, pour ne pas avoir de triangles aplatis en un point
    const r = RAYON_SOL * ((i + 0.5) / (anneaux + 0.5)) ** 2.2
    for (let j = 0; j < secteurs; j++) {
      const a = (j / secteurs) * 2 * Math.PI
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      positions.push(x, altitude(x, z), z)
      uvs.push(x, -z)
      const gris = 0.42 + fbm(x * 0.05, 9, z * 0.05, 3) * 0.22
      couleurs.push(gris, gris, gris * 0.97)
    }
  }
  const indices = []
  for (let i = 0; i < anneaux; i++) {
    for (let j = 0; j < secteurs; j++) {
      const a = i * secteurs + j
      const b = i * secteurs + ((j + 1) % secteurs)
      const c = a + secteurs
      const d = b + secteurs
      indices.push(a, b, c, b, d, c) // faces vers le haut
    }
  }
  const geometrie = new THREE.BufferGeometry()
  geometrie.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometrie.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3))
  geometrie.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometrie.setIndex(indices)
  geometrie.computeVertexNormals()
  return new THREE.Mesh(
    geometrie,
    // Normales lisses, pas de flatShading : ce dernier calcule la normale à l'écran, et sur les minuscules
    // triangles du centre, vus d'en haut lors de la capture des reflets (main.js), il donne NaN,
    // ce qui noircit tous les matériaux
    // Les couleurs des sommets gardent les variations à grande échelle ; le régolithe, sombre et beige,
    // est ramené au gris d'avant par la couleur du matériau (au-delà de 1, en linéaire)
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      color: new THREE.Color(4.6, 5, 5.6),
      ...regolithe,
    }),
  )
}

function creerRochers(altitude, regolithe) {
  const nombre = 260
  const rochers = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.85, 0.95, 1.15),
      roughness: 1,
      flatShading: true,
      ...regolithe,
    }),
    nombre,
  )
  const aleatoire = suite(23)
  const matrice = new THREE.Matrix4()
  const position = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const echelle = new THREE.Vector3()
  const euler = new THREE.Euler()
  for (let i = 0; i < nombre; i++) {
    const distance = 10 + aleatoire() ** 1.6 * 160
    const angle = aleatoire() * 2 * Math.PI
    const taille = (0.08 + aleatoire() ** 3 * 0.6) * (1 + distance / 60)
    position.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance)
    // Pas de rocher sur la place du rover
    if (position.distanceTo(new THREE.Vector3(-11.5, 0, 3.2)) < 3.5) position.x -= 6
    position.y = altitude(position.x, position.z) + taille * 0.3
    rotation.setFromEuler(euler.set(aleatoire() * 3, aleatoire() * 3, aleatoire() * 3))
    echelle.set(taille, taille * (0.5 + aleatoire() * 0.4), taille * (0.7 + aleatoire() * 0.5))
    rochers.setMatrixAt(i, matrice.compose(position, rotation, echelle))
  }
  return rochers
}

/** Le rover : châssis, 6 roues, 2 sièges, console, antenne parabolique et caisse. Avant vers +x. */
function creerRover() {
  const rover = new THREE.Group()
  const mat = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...options })
  const blanc = mat(0xe4e2dc)
  const sombre = mat(0x2b2d31, { roughness: 0.9 })
  const metal = mat(0xb9bec6, { metalness: 0.6, roughness: 0.35 })
  const dore = mat(0xc9a227, { metalness: 0.7, roughness: 0.3 })
  const piece = (geometrie, materiau, x, y, z) => {
    const m = new THREE.Mesh(geometrie, materiau)
    m.position.set(x, y, z)
    rover.add(m)
    return m
  }

  piece(new THREE.BoxGeometry(2.8, 0.14, 1.3), metal, 0, 0.62, 0) // châssis
  piece(new THREE.BoxGeometry(2.4, 0.1, 1.1), blanc, 0, 0.74, 0) // plancher
  for (const x of [-1.05, 0, 1.05]) {
    for (const z of [-0.82, 0.82]) {
      const roue = piece(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20), sombre, x, 0.36, z)
      roue.rotation.x = Math.PI / 2
      const moyeu = piece(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12), metal, x, 0.36, z)
      moyeu.rotation.x = Math.PI / 2
      piece(new THREE.BoxGeometry(0.8, 0.04, 0.34), dore, x, 0.78, z) // garde-boue
    }
  }
  for (const z of [-0.3, 0.3]) {
    piece(new THREE.BoxGeometry(0.5, 0.1, 0.45), sombre, -0.15, 0.85, z) // assise
    piece(new THREE.BoxGeometry(0.08, 0.55, 0.45), sombre, -0.42, 1.1, z) // dossier
  }
  const console_ = piece(new THREE.BoxGeometry(0.35, 0.45, 0.6), blanc, 0.75, 1.0, 0)
  console_.rotation.z = 0.35
  piece(new THREE.BoxGeometry(0.5, 0.45, 1.0), dore, -1.05, 1.0, 0) // caisse
  piece(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), metal, 0.95, 1.5, -0.45) // mât
  const parabole = piece(
    new THREE.SphereGeometry(0.4, 24, 8, 0, 2 * Math.PI, 0, 0.7),
    mat(0xf2f2f2, { side: THREE.DoubleSide }),
    0.95, 2.05, -0.45,
  )
  parabole.rotation.set(-0.6, 0, 0.5)

  rover.position.set(-11.5, NIVEAU, 3.2)
  rover.rotation.y = 0.5
  return rover
}
