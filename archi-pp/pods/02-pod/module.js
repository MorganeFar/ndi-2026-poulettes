// Le module lunaire : un grand rond sous une verrière basse, posée sur un muret.
// Vu du dessus (−z en haut) :
//
//            Pièce 1  |  Pièce 2         ouverture orange entre les deux pièces
//          ----[ouv]--+-------[F]----    z = SEPARATION
//   porche=  Sas  [F] Garde | Support vie
//
// Les 2 pièces exposent les œuvres. Le sas se visite jusqu'à la porte vitrée du porche ;
// la garde et le support vie restent derrière des portes fermées ([F]), pour le décor.

import * as THREE from 'three'
import { creerMateriaux, uvBoite, uvEchelle } from './textures.js'

export const RAYON = 7 // m
const HAUTEUR_MUR = 1 // m, le muret ; la verrière commence au-dessus
const ECRASEMENT = 0.6 // la verrière est une demi-sphère aplatie : sommet à 1 + 0,6 × 7 = 5,2 m
const HAUTEUR_CLOISON = 2.6 // m, moins près du bord, où la verrière descend
const EPAISSEUR = 0.12 // m, cloisons et murs du porche
const SEPARATION = 1.2 // z de la cloison entre les pièces et la partie technique
const X_GARDE = 1.8 // la garde va de −X_GARDE à +X_GARDE
const PORTE = { largeur: 1.4, hauteur: 2.1 }
// Le porche du sas, vers −x : un tube qui traverse le muret et finit par la porte vitrée
const PORCHE = { minZ: 1.6, maxZ: 3.2, debutX: -5.6, finX: -7.6, hauteur: 2.5 }

// Teintes des matières (textures.js) : sols des pièces (dalles), sols techniques (tôle), accents des portes
const COULEURS = {
  piece1: 0x6a4a42,
  piece2: 0x3c4552,
  technique: 0x60666e,
  garde: 0x4f6670,
  orange: 0xf2a33a,
  vert: 0x3ecf8e,
  gris: 0x9aa0a8,
}

/** Hauteur de la verrière à la distance d du centre. */
const hauteurVerriere = (d) => HAUTEUR_MUR + ECRASEMENT * Math.sqrt(Math.max(0, RAYON ** 2 - d ** 2))

/**
 * Construit le module dans `scene`, rangé dans un seul groupe.
 * @returns {{ groupe: THREE.Group, toit: THREE.Object3D[], limites: object[], depart: THREE.Vector3, oeuvres: {x: number, z: number}[][] }}
 *   toit : à masquer en vue du dessus ; limites : zones de marche pour creerFps ;
 *   oeuvres : emplacements des œuvres, par pièce.
 */
export function creerModule(scene, renderer) {
  const groupe = new THREE.Group()
  scene.add(groupe)
  const toit = []
  const mats = creerMateriaux(renderer)
  const metal = mats.metal
  // Couleur unie, pour les petits accents (cadres de portes, poignées, conduites)
  const materiau = (couleur, options = {}) =>
    new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.85, ...options })

  function boite(l, h, p, couleur, x, y, z, parent = groupe) {
    const maillage = new THREE.Mesh(
      uvBoite(new THREE.BoxGeometry(l, h, p)),
      typeof couleur === 'number' ? materiau(couleur) : couleur,
    )
    maillage.position.set(x, y, z)
    parent.add(maillage)
    return maillage
  }

  // --- Plancher : une couleur par zone, comme sur le plan ; dalles dans les pièces, tôle ailleurs ---
  const zones = {
    piece1: [-RAYON, 0, -RAYON, SEPARATION],
    piece2: [0, RAYON, -RAYON, SEPARATION],
    sas: [-RAYON, -X_GARDE, SEPARATION, RAYON],
    garde: [-X_GARDE, X_GARDE, SEPARATION, RAYON],
    support: [X_GARDE, RAYON, SEPARATION, RAYON],
  }
  const solDe = {
    piece1: mats.dalle(COULEURS.piece1),
    piece2: mats.dalle(COULEURS.piece2),
    garde: mats.tole(COULEURS.garde),
  }
  for (const [nom, zone] of Object.entries(zones)) {
    // Les UV d'une ShapeGeometry sont ses coordonnées : déjà en mètres
    const forme = new THREE.Shape(polygoneZone(...zone).map(([x, z]) => new THREE.Vector2(x, -z)))
    const sol = new THREE.Mesh(new THREE.ShapeGeometry(forme), solDe[nom] ?? mats.tole(COULEURS.technique))
    sol.rotation.x = -Math.PI / 2
    groupe.add(sol)
  }

  // --- Muret (double paroi) et couronne, ouverts au passage du porche ---
  for (const rayon of [RAYON, RAYON + 0.15]) {
    const { debut, longueur } = arcHorsPorche(rayon)
    const geometrie = new THREE.CylinderGeometry(rayon, rayon, HAUTEUR_MUR, 96, 1, true, Math.PI / 2 - debut - longueur, longueur)
    const paroi = new THREE.Mesh(uvEchelle(geometrie, longueur * rayon, HAUTEUR_MUR), mats.isolant)
    paroi.position.y = HAUTEUR_MUR / 2
    groupe.add(paroi)
  }
  {
    const { debut, longueur } = arcHorsPorche(RAYON + 0.075)
    const points = []
    for (let i = 0; i <= 96; i++) {
      const a = debut + (i / 96) * longueur
      points.push(new THREE.Vector3(Math.cos(a) * (RAYON + 0.075), HAUTEUR_MUR, Math.sin(a) * (RAYON + 0.075)))
    }
    groupe.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 192, 0.1, 8, false), metal))
  }

  // --- Verrière : verre découpé dans le volume du porche, arceaux, anneau, sommet ---
  renderer.localClippingEnabled = true
  // Seul ce qui est du mauvais côté des 4 plans à la fois (la boîte du porche) est retiré
  const decoupePorche = {
    clipIntersection: true,
    clippingPlanes: [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), -PORCHE.debutX), // x < debutX
      new THREE.Plane(new THREE.Vector3(0, 0, -1), PORCHE.minZ), // z > minZ
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -PORCHE.maxZ), // z < maxZ
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -PORCHE.hauteur), // y < hauteur
    ],
  }
  const formeDome = new THREE.SphereGeometry(RAYON, 96, 24, 0, 2 * Math.PI, 0, Math.PI / 2)
  const dome = new THREE.Group()
  dome.position.y = HAUTEUR_MUR
  dome.scale.y = ECRASEMENT
  dome.add(...vitrage(formeDome, { couleur: 0x9fc8ff, opacite: 0.08, ...decoupePorche }))
  // 4 arceaux (demi-tores verticaux) = 8 nervures ; aucune ne passe dans le porche
  for (let k = 0; k < 4; k++) {
    const arceau = new THREE.Mesh(new THREE.TorusGeometry(RAYON, 0.045, 8, 64, Math.PI), metal)
    arceau.rotation.y = (k * Math.PI) / 4
    dome.add(arceau)
  }
  // Un anneau à mi-hauteur, au-dessus du toit du porche
  const latitude = 0.55
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(RAYON * Math.cos(latitude), 0.04, 8, 96), metal)
  anneau.rotation.x = Math.PI / 2
  anneau.position.y = RAYON * Math.sin(latitude)
  dome.add(anneau)
  const sommet = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 32), metal)
  sommet.rotation.x = Math.PI / 2
  sommet.position.y = Math.sqrt(RAYON ** 2 - 0.7 ** 2)
  dome.add(sommet)
  groupe.add(dome)
  toit.push(dome)

  // --- Cloisons et portes ---
  const bordSeparation = Math.sqrt(RAYON ** 2 - SEPARATION ** 2)
  const bordGarde = Math.sqrt(RAYON ** 2 - X_GARDE ** 2)
  cloison([-bordSeparation, SEPARATION], [bordSeparation, SEPARATION], [
    { s: bordSeparation - 4.2, ouverte: true, couleur: COULEURS.vert, nom: 'SAS' },
    { s: bordSeparation + 4.2, ouverte: false, couleur: COULEURS.vert, nom: 'SUPPORT VIE' },
  ])
  cloison([0, -RAYON], [0, SEPARATION], [{ s: RAYON - 3.5, ouverte: true, couleur: COULEURS.orange }])
  cloison([-X_GARDE, SEPARATION], [-X_GARDE, bordGarde], [
    { s: 3.6 - SEPARATION, ouverte: false, couleur: COULEURS.gris, nom: 'GARDE' },
  ])
  cloison([X_GARDE, SEPARATION], [X_GARDE, bordGarde], [])

  /**
   * Une cloison droite (le long de x ou de z) de `de` à `a`, dont le haut suit la verrière.
   * `portes` : position `s` (m depuis `de`), ouverte ou fermée, couleur du cadre, nom affiché.
   */
  function cloison(de, a, portes) {
    const longueur = Math.hypot(a[0] - de[0], a[1] - de[1])
    const dir = [(a[0] - de[0]) / longueur, (a[1] - de[1]) / longueur]
    const haut = (s) =>
      Math.min(HAUTEUR_CLOISON, hauteurVerriere(Math.hypot(de[0] + dir[0] * s, de[1] + dir[1] * s)) - 0.03)
    // Le long de +x : pas de rotation ; le long de +z : rotation de −π/2 autour de y
    const rotation = dir[1] > 0.5 ? -Math.PI / 2 : 0

    const morceaux = []
    let debut = 0
    for (const porte of [...portes].sort((p, q) => p.s - q.s)) {
      morceaux.push([debut, porte.s - PORTE.largeur / 2])
      debut = porte.s + PORTE.largeur / 2
    }
    morceaux.push([debut, longueur])

    for (const [s0, s1] of morceaux) {
      if (s1 - s0 < 0.01) continue
      const forme = new THREE.Shape()
      forme.moveTo(s0, 0)
      forme.lineTo(s1, 0)
      const pas = Math.max(1, Math.ceil((s1 - s0) / 0.1))
      for (let i = pas; i >= 0; i--) {
        const s = s0 + ((s1 - s0) * i) / pas
        forme.lineTo(s, haut(s))
      }
      const geometrie = new THREE.ExtrudeGeometry(forme, { depth: EPAISSEUR, bevelEnabled: false })
      geometrie.translate(0, 0, -EPAISSEUR / 2)
      const morceau = new THREE.Mesh(geometrie, mats.panneau) // UV des faces : la forme, en mètres
      morceau.position.set(de[0], 0, de[1])
      morceau.rotation.y = rotation
      groupe.add(morceau)
    }

    for (const porte of portes) {
      const repere = new THREE.Group()
      repere.position.set(de[0] + dir[0] * porte.s, 0, de[1] + dir[1] * porte.s)
      repere.rotation.y = rotation
      groupe.add(repere)
      construirePorte(repere, porte, haut(porte.s))
    }
  }

  /** Une porte dans un repère local : x le long de la cloison, z à travers. */
  function construirePorte(repere, { ouverte, couleur, nom }, hautCloison) {
    const { largeur, hauteur } = PORTE
    const cadre = materiau(couleur, { emissive: couleur, emissiveIntensity: 0.25 })
    boite(0.08, hauteur, EPAISSEUR + 0.06, cadre, -largeur / 2 + 0.04, hauteur / 2, 0, repere)
    boite(0.08, hauteur, EPAISSEUR + 0.06, cadre, largeur / 2 - 0.04, hauteur / 2, 0, repere)
    boite(largeur, 0.08, EPAISSEUR + 0.06, cadre, 0, hauteur - 0.04, 0, repere)
    if (hautCloison > hauteur + 0.02) {
      // Le linteau compte comme le toit : masqué en vue du dessus
      toit.push(boite(largeur, hautCloison - hauteur, EPAISSEUR, mats.panneau, 0, (hauteur + hautCloison) / 2, 0, repere))
    }
    if (!ouverte) {
      // Battant fermé : on ne passe pas (rien dans les limites), aucune interaction
      boite(largeur - 0.16, hauteur - 0.08, 0.06, mats.brosse(0xa4aab2), 0, (hauteur - 0.08) / 2, 0, repere)
      boite(largeur - 0.16, 0.12, 0.08, mats.danger, 0, 1.05, 0, repere)
      for (const cote of [-1, 1]) {
        const voyant = new THREE.Mesh(
          new THREE.CircleGeometry(0.05, 16),
          new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
        )
        voyant.position.set(largeur / 2 - 0.25, 1.35, cote * 0.045)
        if (cote < 0) voyant.rotation.y = Math.PI
        repere.add(voyant)
      }
    }
    if (nom) {
      for (const cote of [-1, 1]) {
        const plaque = plaqueNom(nom, couleur)
        plaque.position.set(0, hauteur + 0.2, cote * (EPAISSEUR / 2 + 0.02))
        if (cote < 0) plaque.rotation.y = Math.PI
        repere.add(plaque)
        toit.push(plaque)
      }
    }
  }

  // --- Porche du sas et porte vitrée ---
  {
    const { minZ, maxZ, debutX, finX, hauteur: h } = PORCHE
    const longueur = debutX - finX
    const milieuX = (debutX + finX) / 2
    const milieuZ = (minZ + maxZ) / 2
    const largeur = maxZ - minZ
    for (const z of [minZ, maxZ]) boite(longueur, h, EPAISSEUR, mats.panneau, milieuX, h / 2, z)
    const sol = new THREE.Mesh(uvBoite(new THREE.PlaneGeometry(longueur, largeur)), mats.tole(COULEURS.technique))
    sol.rotation.x = -Math.PI / 2
    sol.position.set(milieuX, 0.003, milieuZ)
    groupe.add(sol)
    toit.push(boite(longueur, 0.1, largeur + EPAISSEUR, mats.panneau, milieuX, h + 0.05, milieuZ))

    // La porte vitrée, au bout : cadre métal, imposte pleine, grand vitrage avec hublot
    const hauteurPorte = 2.1
    boite(0.1, h, 0.1, metal, finX, h / 2, minZ + 0.05)
    boite(0.1, h, 0.1, metal, finX, h / 2, maxZ - 0.05)
    boite(0.1, h - hauteurPorte, largeur, mats.panneau, finX, (h + hauteurPorte) / 2, milieuZ)
    boite(0.12, 0.08, largeur, metal, finX, hauteurPorte, milieuZ)
    boite(0.12, 0.06, largeur, metal, finX, 0.03, milieuZ)
    const vitre = new THREE.Group()
    vitre.add(...vitrage(new THREE.PlaneGeometry(largeur - 0.1, hauteurPorte - 0.1), { couleur: 0xbfe3ff, opacite: 0.12 }))
    vitre.rotation.y = Math.PI / 2
    vitre.position.set(finX, hauteurPorte / 2, milieuZ)
    groupe.add(vitre)
    boite(0.12, 0.1, largeur, mats.danger, finX + 0.02, 0.11, milieuZ) // seuil à bandes de danger
    const hublot = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 32), metal)
    hublot.rotation.y = Math.PI / 2
    hublot.position.set(finX, 1.45, milieuZ)
    groupe.add(hublot)
    // Le voyant vert rond du plan, et un petit boîtier de commande (décor)
    const voyant = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), new THREE.MeshBasicMaterial({ color: COULEURS.vert }))
    voyant.rotation.y = Math.PI / 2
    voyant.position.set(finX + 0.06, (h + hauteurPorte) / 2, milieuZ) // sur l'imposte
    groupe.add(voyant)
    const boitier = boite(0.22, 0.32, 0.08, 0x30343a, debutX - 0.6, 1.25, maxZ - EPAISSEUR / 2 - 0.04)
    for (const [dy, c] of [[0.08, 0xffb347], [0, COULEURS.vert], [-0.08, 0xff3b3b]]) {
      const bouton = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), new THREE.MeshBasicMaterial({ color: c }))
      bouton.position.set(0, dy, -0.041)
      bouton.rotation.y = Math.PI
      boitier.add(bouton)
    }
  }

  // --- Décor technique ---
  // Sas : casiers à combinaisons et un banc
  for (let i = 0; i < 3; i++) {
    const casier = boite(0.5, 1.9, 0.4, mats.brosse(0x5d7fa3), -3.17 + i * 0.52, 0.95, SEPARATION + EPAISSEUR / 2 + 0.21)
    boite(0.04, 0.3, 0.02, 0xd0d4da, 0.16, 0.1, 0.21, casier)
  }
  boite(1.6, 0.45, 0.45, mats.brosse(0x7a7f87), -2.3, 0.225, 5.2)
  // Garde : pupitre, écrans, siège, armoire
  boite(2.2, 0.8, 0.7, mats.brosse(0x4a5059), 0, 0.4, 2.0)
  for (const dx of [-0.6, 0.6]) {
    // Les écrans regardent le siège (+z)
    const support = boite(0.84, 0.54, 0.04, 0x202328, dx, 1.15, 1.85)
    support.rotation.x = -0.2
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.48), new THREE.MeshBasicMaterial({ color: 0x3fb4ff }))
    ecran.position.z = 0.021
    support.add(ecran)
  }
  boite(0.5, 0.5, 0.5, 0x2c3036, 0, 0.25, 2.9)
  boite(1.2, 2.0, 0.6, mats.brosse(0x5f656e), 0, 1.0, 5.6)
  // Support vie : cuves, armoires techniques, conduites
  for (const [x, z, r] of [[2.9, 2.5, 0.45], [4.1, 3.4, 0.5], [2.8, 4.6, 0.4]]) {
    const cuve = new THREE.Mesh(uvEchelle(new THREE.CylinderGeometry(r, r, 2, 24), 2 * Math.PI * r, 2), mats.brosse(0xd0d5dc))
    cuve.position.set(x, 1, z)
    groupe.add(cuve)
    boite(r * 2.05, 0.06, 0.06, 0xf2a33a, x, 1.5, z + r * 0.9)
  }
  boite(0.6, 1.8, 1.4, mats.brosse(0x5a7565), 5.5, 0.9, 2.6)
  boite(3.0, 0.12, 0.12, 0x8a9099, 3.6, 2.2, 1.6)

  // --- Lumières : pièces, sas, et très peu dans les locaux fermés ---
  for (const [x, y, z, intensite] of [
    [-3.4, 2.4, -2.6, 9],
    [3.4, 2.4, -2.6, 9],
    [-4.3, 2.2, 3.8, 3],
    [0, 2.2, 3.8, 0.8],
    [4.3, 2.2, 3.8, 0.8],
  ]) {
    const lampe = new THREE.PointLight(0xfff1dd, intensite, 0, 1.5)
    lampe.position.set(x, y, z)
    groupe.add(lampe)
  }

  // --- Zones de marche (la vue FPS ne connaît que des rectangles) ---
  const limites = [
    ...limitesZone(...zones.piece1),
    ...limitesZone(...zones.piece2),
    ...limitesZone(...zones.sas),
    // ouverture pièce 1 ↔ pièce 2
    { minX: -0.6, maxX: 0.6, minZ: -3.5 - 0.4, maxZ: -3.5 + 0.4 },
    // ouverture pièce 1 ↔ sas
    { minX: -4.2 - 0.4, maxX: -4.2 + 0.4, minZ: SEPARATION - 0.6, maxZ: SEPARATION + 0.6 },
    // porche, jusqu'à la porte vitrée
    { minX: PORCHE.finX + 0.3, maxX: PORCHE.debutX + 0.6, minZ: PORCHE.minZ + 0.4, maxZ: PORCHE.maxZ - 0.4 },
  ]

  // Ombres du soleil : tout ce qui est opaque en projette et en reçoit ; le verre, non
  groupe.traverse((objet) => {
    if (!objet.isMesh) return
    const opaque = !objet.material.transparent
    objet.castShadow = opaque && !objet.material.isMeshBasicMaterial
    objet.receiveShadow = opaque
  })

  return {
    groupe,
    toit,
    limites,
    depart: new THREE.Vector3(-3, 1.6, 0.2),
    // 3 œuvres par pièce, à l'écart des portes ; le datacenter est seul au centre de la pièce 2
    oeuvres: [
      [{ x: -4.4, z: -3.9 }, { x: -2.0, z: -5.2 }, { x: -5.5, z: -0.9 }],
      [{ x: 3.5, z: -3.0 }, { x: 2.0, z: -5.2 }, { x: 5.5, z: -0.9 }],
    ],
  }
}

/** Arc du muret de rayon `rayon` qui évite le porche : angles depuis +x vers +z. */
function arcHorsPorche(rayon) {
  const angle = (z) => Math.PI - Math.asin(z / rayon) // point du cercle côté −x à la hauteur z
  const debut = angle(PORCHE.minZ) // l'arc part sous le porche…
  const fin = angle(PORCHE.maxZ) + 2 * Math.PI // …et fait le tour jusqu'au-dessus
  return { debut, longueur: fin - debut }
}

/**
 * Un vitrage : une teinte très transparente, plus un reflet ajouté par-dessus.
 * Le reflet est un matériau noir non métallique en mélange additif : il n'ajoute que ce qu'il
 * reflète (l'environnement, les lampes), faiblement de face et fortement en rasant, sans assombrir la vue.
 */
function vitrage(geometrie, { couleur, opacite, ...decoupe }) {
  const commun = { transparent: true, side: THREE.DoubleSide, depthWrite: false, ...decoupe }
  return [
    new THREE.Mesh(geometrie, new THREE.MeshStandardMaterial({ color: couleur, opacity: opacite, roughness: 0.05, ...commun })),
    new THREE.Mesh(
      geometrie,
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        metalness: 0,
        roughness: 0.04,
        blending: THREE.AdditiveBlending,
        envMapIntensity: 1.5,
        ...commun,
      }),
    ),
  ]
}

/** Polygone (points [x, z]) de l'intersection du disque du module et d'un rectangle. */
function polygoneZone(minX, maxX, minZ, maxZ) {
  let points = Array.from({ length: 192 }, (_, i) => {
    const a = (i / 192) * 2 * Math.PI
    return [Math.cos(a) * RAYON, Math.sin(a) * RAYON]
  })
  // Découpe du polygone par chaque bord du rectangle (Sutherland–Hodgman)
  for (const [axe, valeur, sens] of [[0, minX, 1], [0, maxX, -1], [1, minZ, 1], [1, maxZ, -1]]) {
    const entree = points
    points = []
    entree.forEach((p, i) => {
      const q = entree[(i + 1) % entree.length]
      const dp = sens * (p[axe] - valeur)
      const dq = sens * (q[axe] - valeur)
      if (dp >= 0) points.push(p)
      if (dp >= 0 !== dq >= 0) {
        const t = dp / (dp - dq)
        points.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])])
      }
    })
  }
  return points
}

/**
 * Zone de marche : le rectangle coupé par le cercle du muret, en bandes le long de z.
 * On reste à 0,4 m des cloisons et à 0,55 m du muret.
 */
function limitesZone(minX, maxX, minZ, maxZ) {
  const marge = 0.4
  const r = RAYON - 0.55
  const z0 = minZ + marge
  const z1 = maxZ - marge
  const bandes = Math.max(1, Math.ceil((z1 - z0) / 0.4))
  const epaisseur = (z1 - z0) / bandes
  const rectangles = []
  for (let i = 0; i < bandes; i++) {
    const a = z0 + i * epaisseur
    const b = a + epaisseur
    const loin = a <= 0 && b >= 0 ? 0 : Math.max(Math.abs(a), Math.abs(b))
    if (loin >= r) continue
    const demi = Math.sqrt(r * r - loin * loin)
    const x0 = Math.max(minX + marge, -demi)
    const x1 = Math.min(maxX - marge, demi)
    if (x1 > x0) rectangles.push({ minX: x0, maxX: x1, minZ: a, maxZ: b })
  }
  return rectangles
}

/** Petite plaque avec un nom (dessiné sur un canvas), placée au-dessus d'une porte. */
function plaqueNom(texte, couleur) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#15181d'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = `#${couleur.toString(16).padStart(6, '0')}`
  ctx.fillRect(0, canvas.height - 10, canvas.width, 10)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 54px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(texte, canvas.width / 2, canvas.height / 2 - 4)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.19), new THREE.MeshBasicMaterial({ map: texture }))
}
