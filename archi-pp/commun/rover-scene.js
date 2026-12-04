// Partie commune — la scène du rover lunaire : le trajet en surface jusqu'au sas du pod (ou du labo) de destination.
// Ce module ne touche ni à `window` ni au DOM : il tourne dans le Worker du rover (rover-worker.js),
// ou sur le thread principal si le navigateur ne sait pas transférer un canvas (voir rover.js).
//
// Le chargement de la destination a une durée inconnue : tant qu'elle charge, le rover approche
// du pod en ralentissant sans jamais l'atteindre ; quand elle est prête, il finit l'approche
// et le sas s'ouvre.
//
// Sol, rochers, piste, coques et rover portent des matières Poly Haven (matieres.js) : la scène attend
// qu'elles soient chargées avant de compiler et de dessiner son premier trajet.

import * as THREE from 'three'
import { MATIERES, habiller } from './matieres.js'

const PAS_MAX = 0.2 // s : après un gel, le rover reprend presque où il était au lieu de sauter plus loin
const GARDE = 50 // ms : sans requestAnimationFrame depuis ce délai, l'image est dessinée par un timer
const TRAJET_MINI = 1500 // ms de route avant de pouvoir finir l'approche
const APPROCHE = 1400 // ms : de « destination prête » jusqu'à l'arrêt devant le sas
const LONGUEUR = 80 // m de piste entre le départ et l'arrêt devant le sas
const ATTENTE = 0.75 // part de la piste parcourue au plus tant que la destination charge
const ELAN = 0.8 // s, constante de temps de la mise en route
const RAYON_ROUE = 0.45 // m
const RAYON_POD = 9 // m
const Z_SAS = -LONGUEUR - 4 // façade du pod de destination
const CENTRE_POD = new THREE.Vector3(0, 0, Z_SAS - RAYON_POD)

const lisse = (a, b, v) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Relief lunaire, aplani le long de la piste et autour du pod de destination. */
function hauteur(x, z) {
  const relief =
    Math.sin(x * 0.09) * Math.cos(z * 0.07) * 2.2 +
    Math.sin(x * 0.4 + z * 0.3) * 0.4 +
    Math.sin(x * 1.3 + z * 0.9) * 0.08
  const horsPiste = Math.max(lisse(4, 14, Math.abs(x)), lisse(10, 25, z), lisse(-CENTRE_POD.z, -CENTRE_POD.z + 10, -z))
  const horsPod = lisse(RAYON_POD + 2, RAYON_POD + 14, Math.hypot(x, z - CENTRE_POD.z))
  return relief * Math.min(horsPiste, horsPod)
}

function modeleRover(chargements) {
  const blanc = new THREE.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 0.3, roughness: 0.75 })
  const gris = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.8 })
  const pneu = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 1, flatShading: true })
  const orange = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0x663300 })
  const vitre = new THREE.MeshStandardMaterial({ color: 0x0d1a26, metalness: 0.8, roughness: 0.15 })
  const solaire = new THREE.MeshStandardMaterial({ color: 0x1a2a5a, metalness: 0.6, roughness: 0.3 })
  const phare = new THREE.MeshBasicMaterial({ color: 0xfff4d6 })
  // Le blanc de la carrosserie garde sa couleur, avec le relief des plaques ; la parabole (clonée) reste lisse
  chargements.push(habiller(blanc, MATIERES.plaques))

  const rover = new THREE.Group()
  const piece = (geometrie, materiau, x, y, z) => {
    const mesh = new THREE.Mesh(geometrie, materiau)
    mesh.position.set(x, y, z)
    rover.add(mesh)
    return mesh
  }

  // L'avant du rover regarde vers -z
  piece(new THREE.BoxGeometry(2.2, 0.4, 3.4), gris, 0, 0.9, 0) // châssis
  piece(new THREE.BoxGeometry(2, 0.8, 2.2), blanc, 0, 1.5, 0.4) // soute
  piece(new THREE.BoxGeometry(2.02, 0.1, 2.22), orange, 0, 1.2, 0.4) // bande
  piece(new THREE.BoxGeometry(1.9, 0.7, 1.2), blanc, 0, 1.45, -1) // cabine
  piece(new THREE.BoxGeometry(1.7, 0.45, 0.05), vitre, 0, 1.5, -1.62) // pare-brise
  piece(new THREE.BoxGeometry(2.6, 0.05, 1.4), solaire, 0, 2.05, 0.9) // panneau solaire
  piece(new THREE.CylinderGeometry(0.04, 0.04, 1.2), gris, 0.7, 2.4, -0.3) // mât
  const parabole = piece(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), blanc, 0.7, 3, -0.3)
  parabole.material = parabole.material.clone()
  parabole.material.side = THREE.DoubleSide
  parabole.rotation.x = Math.PI * 0.6
  for (const x of [-0.6, 0.6]) piece(new THREE.BoxGeometry(0.3, 0.15, 0.05), phare, x, 1, -1.72)

  // Six roues ; le moyeu hexagonal rend la rotation visible
  const roues = []
  const geometrieRoue = new THREE.CylinderGeometry(RAYON_ROUE, RAYON_ROUE, 0.35, 20)
  const geometrieMoyeu = new THREE.CylinderGeometry(0.22, 0.22, 0.37, 6)
  for (const x of [-1.25, 1.25]) {
    for (const z of [-1.2, 0, 1.2]) {
      const roue = piece(geometrieRoue, pneu, x, RAYON_ROUE, z)
      roue.add(new THREE.Mesh(geometrieMoyeu, gris))
      roue.rotation.z = Math.PI / 2 // Euler XYZ : rotation.x tourne ensuite autour de l'essieu
      roues.push(roue)
    }
  }

  // Phares
  const faisceau = new THREE.SpotLight(0xfff4d6, 60, 45, 0.45, 0.5, 1.5)
  faisceau.position.set(0, 1.1, -1.8)
  faisceau.target.position.set(0, 0, -14)
  rover.add(faisceau, faisceau.target)

  return { rover, roues }
}

function creerModule(materiaux) {
  const module = new THREE.Group()
  const murs = new THREE.Mesh(new THREE.CylinderGeometry(RAYON_POD, RAYON_POD, 4, 48), materiaux.coque)
  murs.position.y = 2
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_POD, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    materiaux.dome,
  )
  dome.position.y = 4
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(RAYON_POD + 0.02, 0.08, 8, 96), materiaux.lumiere)
  anneau.rotation.x = Math.PI / 2
  anneau.position.y = 4
  module.add(murs, dome, anneau)
  return module
}

/** Un canvas 2D hors du DOM ; `document` seulement sur le thread principal, sans OffscreenCanvas. */
function canvas2d(largeur, hauteur) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(largeur, hauteur)
  return Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur })
}

/** Texture de l'enseigne du sas : « POD 02 » ou « ADMIN », et le titre de la destination. */
function dessinerEnseigne(contexte, cible) {
  const { width: l, height: h } = contexte.canvas
  contexte.fillStyle = '#0b1118'
  contexte.fillRect(0, 0, l, h)
  contexte.strokeStyle = '#ffb347'
  contexte.lineWidth = 10
  contexte.strokeRect(5, 5, l - 10, h - 10)
  contexte.textAlign = 'center'
  contexte.textBaseline = 'middle'
  contexte.fillStyle = '#ffb347'
  contexte.font = '700 110px ui-monospace, monospace'
  contexte.fillText(cible?.id === 'labo' ? 'ADMIN' : `POD ${cible?.numero ?? ''}`, l / 2, h * 0.38)
  const titre = cible?.titre ?? ''
  let taille = 44
  do {
    contexte.font = `600 ${taille}px system-ui, sans-serif`
    taille -= 2
  } while (taille > 16 && contexte.measureText(titre).width > l - 50)
  contexte.fillStyle = '#e8ecf2'
  contexte.fillText(titre, l / 2, h * 0.76)
}

/**
 * Construit la scène du rover sur `canvas` (HTMLCanvasElement ou OffscreenCanvas).
 * `surPremiereImage` est appelée quand la première image d'un trajet est dessinée,
 * `surArrivee` quand le rover est arrêté devant le sas, sas ouvert.
 */
export function creerSceneRover({ canvas, largeur, hauteur: hauteurEcran, ratio, surPremiereImage, surArrivee }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const anisotropie = renderer.capabilities.getMaxAnisotropy()
  const chargements = [] // promesses des matières, attendues avant le premier rendu

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000004)
  scene.fog = new THREE.Fog(0x000004, 120, 420)
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 2000)

  // Soleil rasant + un peu d'ambiance
  const soleil = new THREE.DirectionalLight(0xffffff, 3)
  soleil.position.set(-60, 18, 25)
  scene.add(soleil, new THREE.AmbientLight(0x404058, 0.6))

  // Sol lunaire
  const geometrieSol = new THREE.PlaneGeometry(500, 500, 200, 200)
  geometrieSol.rotateX(-Math.PI / 2)
  geometrieSol.translate(0, 0, -60)
  const position = geometrieSol.attributes.position
  for (let i = 0; i < position.count; i++) position.setY(i, hauteur(position.getX(i), position.getZ(i)))
  geometrieSol.computeVertexNormals()
  // Le régolithe est beige : la couleur du matériau (au-delà de 1, en linéaire) le ramène au gris lunaire
  const materiauSol = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.25, 1.38, 1.6),
    roughness: 1,
    flatShading: true,
  })
  chargements.push(habiller(materiauSol, MATIERES.regolithe, { largeur: 500, anisotropie }))
  scene.add(new THREE.Mesh(geometrieSol, materiauSol))

  // Rochers, hors de la piste et du pod
  const geometrieRocher = new THREE.DodecahedronGeometry(1, 0)
  const materiauRocher = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.05, 1.15, 1.35),
    roughness: 1,
    flatShading: true,
  })
  chargements.push(habiller(materiauRocher, MATIERES.regolithe, { largeur: 1.5 }))
  const rochers = new THREE.InstancedMesh(geometrieRocher, materiauRocher, 160)
  const placement = new THREE.Object3D()
  for (let i = 0; i < rochers.count; ) {
    const x = (Math.random() - 0.5) * 260
    const z = 40 - Math.random() * 280
    if (Math.abs(x) < 8 || Math.hypot(x, z - CENTRE_POD.z) < RAYON_POD + 6) continue
    const taille = 0.2 + Math.random() ** 3 * 1.6
    placement.position.set(x, hauteur(x, z) - taille * 0.3, z)
    placement.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
    placement.scale.set(taille, taille * (0.5 + Math.random() * 0.4), taille)
    placement.updateMatrix()
    rochers.setMatrixAt(i++, placement.matrix)
  }
  scene.add(rochers)

  // Piste balisée jusqu'au sas
  const materiauPiste = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  chargements.push(habiller(materiauPiste, MATIERES.beton, { largeur: 5, hauteur: LONGUEUR + 30, anisotropie }))
  const piste = new THREE.Mesh(new THREE.PlaneGeometry(5, LONGUEUR + 30), materiauPiste)
  piste.rotation.x = -Math.PI / 2
  piste.position.set(0, 0.02, -(LONGUEUR + 30) / 2 + 20)
  scene.add(piste)
  const geometriePoteau = new THREE.CylinderGeometry(0.05, 0.05, 0.8)
  const geometrieFeu = new THREE.SphereGeometry(0.1, 8, 6)
  const materiauPoteau = new THREE.MeshStandardMaterial({ color: 0x3a4048 })
  const materiauFeu = new THREE.MeshBasicMaterial({ color: 0xffb347 })
  for (let z = 10; z > Z_SAS + 2; z -= 10) {
    for (const x of [-3.2, 3.2]) {
      const poteau = new THREE.Mesh(geometriePoteau, materiauPoteau)
      poteau.position.set(x, 0.4, z)
      const feu = new THREE.Mesh(geometrieFeu, materiauFeu)
      feu.position.set(x, 0.85, z)
      scene.add(poteau, feu)
    }
  }

  // Le pod de destination, sas face à la piste, et d'autres modules de la base au loin
  // Coques et sas : blancs, avec le relief et la rugosité de plaques de métal
  const materiaux = {
    coque: new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.3, roughness: 0.85 }),
    sas: new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.3, roughness: 0.85 }),
    dome: new THREE.MeshStandardMaterial({ color: 0xb8c2cc, metalness: 0.5, roughness: 0.35 }),
    lumiere: new THREE.MeshBasicMaterial({ color: 0xffb347 }),
  }
  // Le mur du module est un cylindre : ses UV font le tour (2πR) et la hauteur (4 m)
  chargements.push(
    habiller(materiaux.coque, MATIERES.plaques, { largeur: 2 * Math.PI * RAYON_POD, hauteur: 4, anisotropie }),
    habiller(materiaux.sas, MATIERES.plaques, { largeur: 4, hauteur: 4 }),
  )
  const pod = creerModule(materiaux)
  pod.position.copy(CENTRE_POD)
  scene.add(pod)
  for (const [x, z, echelle] of [
    [-48, -112, 0.8],
    [52, -96, 0.7],
    [-62, -38, 0.6],
    [44, -26, 0.65],
    [8, -170, 0.9],
  ]) {
    const module = creerModule(materiaux)
    module.position.set(x, hauteur(x, z) - 0.3, z)
    module.scale.setScalar(echelle)
    scene.add(module)
  }

  const avantSas = RAYON_POD + 0.5 // façade du sas, dans le repère du pod
  const sas = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 3), materiaux.sas)
  sas.position.set(0, 1.9, avantSas - 1.5)
  const interieur = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }))
  interieur.position.set(0, 1.6, avantSas - 0.3)
  const materiauBattant = new THREE.MeshStandardMaterial({ color: 0x8a96a3, metalness: 0.6, roughness: 0.6 })
  chargements.push(habiller(materiauBattant, MATIERES.plaques, { largeur: 1.5, hauteur: 3 }))
  const battants = [-1, 1].map((cote) => {
    const battant = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3, 0.1), materiauBattant)
    battant.position.set(cote * 0.75, 1.6, avantSas + 0.05)
    battant.userData.cote = cote
    return battant
  })
  const contexteEnseigne = canvas2d(512, 256).getContext('2d')
  const textureEnseigne = new THREE.CanvasTexture(contexteEnseigne.canvas)
  textureEnseigne.colorSpace = THREE.SRGBColorSpace
  const enseigne = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshBasicMaterial({ map: textureEnseigne }))
  enseigne.position.set(0, 5.4, RAYON_POD + 0.6)
  const lampe = new THREE.PointLight(0xffd9a0, 60, 30)
  lampe.position.set(0, 3.5, avantSas + 3)
  pod.add(sas, interieur, ...battants, enseigne, lampe)

  // Étoiles (ne subissent pas le brouillard)
  const etoiles = new Float32Array(3000 * 3)
  for (let i = 0; i < 3000; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(900)
    v.y = Math.abs(v.y) + 20
    etoiles.set([v.x, v.y, v.z], i * 3)
  }
  const geometrieEtoiles = new THREE.BufferGeometry()
  geometrieEtoiles.setAttribute('position', new THREE.BufferAttribute(etoiles, 3))
  const ciel = new THREE.Points(
    geometrieEtoiles,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, fog: false }),
  )
  scene.add(ciel)

  // La Terre
  const terre = new THREE.Mesh(
    new THREE.SphereGeometry(45, 48, 48),
    new THREE.MeshStandardMaterial({ color: 0x2a6fd6, emissive: 0x0b2350, roughness: 0.8, fog: false }),
  )
  scene.add(terre)

  const { rover, roues } = modeleRover(chargements)
  scene.add(rover)

  function redimensionner(l, h, r) {
    renderer.setPixelRatio(Math.min(r, 2))
    renderer.setSize(l, h, false)
    camera.aspect = l / h
    camera.updateProjectionMatrix()
  }
  redimensionner(largeur, hauteurEcran, ratio)

  // État du trajet, sur une horloge propre au trajet (`temps`, en s) dont le pas est plafonné à PAS_MAX.
  // p = part de la piste parcourue (0 au départ, 1 devant le sas).
  let temps = 0
  let tPrecedent = null
  let p = 0
  let arriveeDemandee = false
  let arrivee = null // { debut, p, v } pendant l'approche finale
  let premiereImage = false
  let arriveeSignalee = false
  const regardCamera = new THREE.Vector3()

  /** Position et vitesse (/s) sur la piste au temps `s`, et avancement `u` de l'approche finale. */
  function progression(s) {
    if (!arrivee) {
      // Mise en route douce, puis approche asymptotique de ATTENTE
      const x = s / ELAN
      return { p: ATTENTE * (1 - (1 + x) * Math.exp(-x)), v: (ATTENTE * x * Math.exp(-x)) / ELAN, u: 0 }
    }
    // Hermite : part de (p, v) au début de l'approche finale, s'arrête à 1 à vitesse nulle
    const duree = APPROCHE / 1000
    const u = Math.min(1, Math.max(0, s - arrivee.debut) / duree)
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1
    const h10 = u ** 3 - 2 * u ** 2 + u
    const h01 = -2 * u ** 3 + 3 * u ** 2
    return { p: h00 * arrivee.p + h10 * duree * arrivee.v + h01, v: 0, u }
  }

  function boucle(t) {
    temps += tPrecedent === null ? 0 : THREE.MathUtils.clamp((t - tPrecedent) / 1000, 0, PAS_MAX)
    tPrecedent = t
    if (arriveeDemandee && !arrivee && temps >= TRAJET_MINI / 1000) {
      const { p: depart, v } = progression(temps)
      arrivee = { debut: temps, p: depart, v }
    }
    const etat = progression(temps)
    const avance = (etat.p - p) * LONGUEUR
    p = etat.p

    // Rover : roues, petit cahot de suspension
    const distance = p * LONGUEUR
    for (const roue of roues) roue.rotation.x -= avance / RAYON_ROUE
    rover.position.set(0, Math.sin(distance * 2.3) * 0.03, -distance)
    rover.rotation.z = Math.sin(distance * 1.1) * 0.015

    // Sas : s'ouvre pendant l'approche finale
    const ouverture = lisse(0.35, 0.85, etat.u)
    for (const battant of battants) battant.position.x = battant.userData.cote * (0.75 + 1.45 * ouverture)

    // Caméra de poursuite, qui se recentre et lève les yeux vers l'enseigne en arrivant
    const recentrage = lisse(0, 1, etat.u)
    camera.position.set(
      THREE.MathUtils.lerp(2.2, 0, recentrage),
      THREE.MathUtils.lerp(3.4, 2.4, recentrage),
      -distance + THREE.MathUtils.lerp(8, 6, recentrage),
    )
    regardCamera.set(
      0,
      THREE.MathUtils.lerp(1.6, 3.8, recentrage),
      THREE.MathUtils.lerp(-distance - 8, Z_SAS, recentrage),
    )
    camera.lookAt(regardCamera)

    ciel.position.copy(camera.position)
    terre.position.set(camera.position.x - 260, 190, camera.position.z - 620)
    renderer.render(scene, camera)

    if (!premiereImage) {
      premiereImage = true
      surPremiereImage?.()
    }
    if (etat.u >= 1 && !arriveeSignalee) {
      arriveeSignalee = true
      surArrivee?.()
    }
  }

  // Boucle de rendu. Dans un Worker, Chrome peut cesser de déclencher requestAnimationFrame
  // (par exemple après un `display: none` sur le canvas) : un chien de garde dessine alors l'image
  // depuis un timer, pour que le trajet ne reste jamais bloqué.
  let enMarche = false
  let demande = null // requestAnimationFrame en attente
  let derniereImage = 0
  let garde = null
  function image(t) {
    if (!enMarche) return
    derniereImage = performance.now()
    boucle(t)
    if (demande === null)
      demande = requestAnimationFrame((t) => {
        demande = null
        image(t)
      })
  }
  function demarrer() {
    enMarche = true
    image(performance.now())
    garde ??= setInterval(() => {
      if (performance.now() - derniereImage > GARDE) image(performance.now())
    }, GARDE)
  }
  function arreter() {
    enAttente = false
    enMarche = false
    clearInterval(garde)
    garde = null
  }

  // Compile les shaders d'avance, une fois les matières posées : le premier trajet n'a plus à le faire.
  // Un trajet demandé pendant le chargement part à la fin de celui-ci (rover.js n'attend pas plus
  // d'ATTENTE_IMAGE_MAX). Une matière qui ne se charge pas est signalée, la scène part sans elle.
  let matieresPretes = false
  let enAttente = false // un trajet demandé avant la fin du chargement
  dessinerEnseigne(contexteEnseigne, null)
  Promise.allSettled(chargements).then((resultats) => {
    for (const r of resultats) if (r.status === 'rejected') console.warn('[rover] matière non chargée', r.reason)
    matieresPretes = true
    renderer.compile(scene, camera)
    renderer.render(scene, camera)
    if (enAttente) demarrer()
  })

  return {
    taille: redimensionner,
    /** Repart du début de la piste vers `cible` ({ id, numero, titre }). */
    partir(cible) {
      dessinerEnseigne(contexteEnseigne, cible)
      textureEnseigne.needsUpdate = true
      temps = 0
      tPrecedent = null
      p = 0
      arriveeDemandee = false
      arrivee = null
      premiereImage = false
      arriveeSignalee = false
      for (const roue of roues) roue.rotation.x = 0
      if (matieresPretes) demarrer()
      else enAttente = true
    },
    /** La destination est prête : finit l'approche (après au moins TRAJET_MINI de route). */
    arriver() {
      arriveeDemandee = true
    },
    /** Le trajet est caché : plus besoin de dessiner. */
    arreter,
  }
}
