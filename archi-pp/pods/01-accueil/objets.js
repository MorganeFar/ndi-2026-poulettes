// Les trois objets de la pièce 1 (« Le sommet »), faits de primitives Three.js.
// Chacun est un groupe centré sur l'origine, d'environ 0,5 m de haut ; les vrais designs viendront plus tard.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

function canvasTexture(largeur, hauteur, dessiner) {
  const canvas = document.createElement('canvas')
  canvas.width = largeur
  canvas.height = hauteur
  dessiner(canvas.getContext('2d'), largeur, hauteur)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Un rectangle noir, écran allumé sur un écran de verrouillage. */
export function creerIphone() {
  const groupe = new THREE.Group()
  const corps = new THREE.Mesh(
    new RoundedBoxGeometry(0.26, 0.52, 0.035, 4, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.8, roughness: 0.3 }),
  )
  groupe.add(corps)

  const ecran = new THREE.Mesh(
    new THREE.PlaneGeometry(0.235, 0.495),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 540, (ctx, l, h) => {
        const fond = ctx.createLinearGradient(0, 0, l, h)
        fond.addColorStop(0, '#2b5876')
        fond.addColorStop(1, '#4e4376')
        ctx.fillStyle = fond
        ctx.fillRect(0, 0, l, h)
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.font = '600 70px system-ui, sans-serif'
        ctx.fillText('9:41', l / 2, 150)
        ctx.font = '400 20px system-ui, sans-serif'
        ctx.fillText('mardi 9 janvier', l / 2, 185)
        // notifications : chats mignons et insultes
        for (const [i, texte] of ['😺 Photo de chat (×1 204)', '@troll : t’es nul', '😾 Photo de chat (×87)'].entries()) {
          ctx.fillStyle = 'rgba(255,255,255,.2)'
          ctx.beginPath()
          ctx.roundRect(18, 260 + i * 70, l - 36, 56, 14)
          ctx.fill()
          ctx.fillStyle = '#fff'
          ctx.font = '400 17px system-ui, sans-serif'
          ctx.fillText(texte, l / 2, 295 + i * 70)
        }
      }),
      toneMapped: false,
    }),
  )
  ecran.position.z = 0.0179
  groupe.add(ecran)

  // Dos : bloc photo avec ses objectifs
  const bloc = new THREE.Mesh(
    new RoundedBoxGeometry(0.1, 0.1, 0.012, 3, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x2a2c33, metalness: 0.6, roughness: 0.4 }),
  )
  bloc.position.set(-0.06, 0.19, -0.022)
  groupe.add(bloc)
  for (const [dx, dy] of [[-0.025, 0.025], [0.025, -0.025]]) {
    const objectif = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.01, 24),
      new THREE.MeshStandardMaterial({ color: 0x050507, metalness: 0.9, roughness: 0.1 }),
    )
    objectif.rotation.x = Math.PI / 2
    objectif.position.set(-0.06 + dx, 0.19 + dy, -0.03)
    groupe.add(objectif)
  }
  return groupe
}

/** Une pile de feuilles de papier à lettres roses, avec une petite souris dessinée sur la première. */
export function creerDiddl() {
  const groupe = new THREE.Group()
  const carte = canvasTexture(384, 512, (ctx, l, h) => {
    ctx.fillStyle = '#ffd1e3'
    ctx.fillRect(0, 0, l, h)
    ctx.strokeStyle = '#ff6fa8'
    ctx.lineWidth = 8
    ctx.setLineDash([18, 12])
    ctx.strokeRect(20, 20, l - 40, h - 40)
    ctx.setLineDash([])
    // souris : oreilles, tête, yeux, nez, joues
    const cercle = (x, y, r, c) => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    cercle(130, 130, 48, '#c9c5d6')
    cercle(254, 130, 48, '#c9c5d6')
    cercle(130, 130, 28, '#ff9cc4')
    cercle(254, 130, 28, '#ff9cc4')
    cercle(192, 210, 85, '#e6e2ef')
    cercle(160, 195, 10, '#222')
    cercle(224, 195, 10, '#222')
    cercle(192, 225, 12, '#ff6fa8')
    cercle(140, 232, 14, '#ffb3d1')
    cercle(244, 232, 14, '#ffb3d1')
    ctx.fillStyle = '#ff6fa8'
    ctx.textAlign = 'center'
    ctx.font = '700 64px system-ui, sans-serif'
    ctx.fillText('Diddl', l / 2, 370)
    ctx.font = '400 28px system-ui, sans-serif'
    ctx.fillStyle = '#b04a7a'
    ctx.fillText('♥ pour toujours ♥', l / 2, 420)
  })
  const papier = new THREE.MeshStandardMaterial({ color: 0xfff2f7, roughness: 0.9 })
  // 5 feuilles légèrement décalées et tournées, la plus haute porte le dessin
  for (let i = 0; i < 5; i++) {
    const dessus = i === 4
    const feuille = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.4, 0.004),
      dessus
        ? [papier, papier, papier, papier, new THREE.MeshStandardMaterial({ map: carte, roughness: 0.9 }), papier]
        : papier,
    )
    feuille.position.set(i * 0.006, -0.1 + i * 0.006, i * 0.0045 - 0.01)
    feuille.rotation.z = (i - 2) * 0.05
    groupe.add(feuille)
  }
  groupe.rotation.x = -0.25
  groupe.position.y = 0.08
  return groupe
}

/** Un réseau de personnes reliées entre elles… et une sphère seule à l'écart. */
export function creerReseaux() {
  const groupe = new THREE.Group()
  const noeuds = [
    [0, 0.12, 0], [0.2, 0.2, 0.05], [-0.2, 0.18, -0.05], [0.12, -0.12, 0.15],
    [-0.15, -0.1, 0.12], [0.05, 0.05, -0.22], [0.25, -0.02, -0.12], [-0.28, 0.0, 0.05],
  ].map((p) => new THREE.Vector3(...p))
  const couleurs = [0x4f8cff, 0xff5e8a, 0x4fd18b, 0xffc34f, 0xa66bff, 0x4fd1d1, 0xff8a4f, 0x7a8cff]
  noeuds.forEach((p, i) => {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 20, 12),
      new THREE.MeshStandardMaterial({ color: couleurs[i], roughness: 0.4, emissive: couleurs[i], emissiveIntensity: 0.25 }),
    )
    sphere.position.copy(p)
    groupe.add(sphere)
  })
  // liens : chaque sphère reliée aux deux suivantes et au centre
  const points = []
  noeuds.forEach((p, i) => {
    for (const j of [(i + 1) % noeuds.length, (i + 2) % noeuds.length, 0]) {
      if (j !== i) points.push(p, noeuds[j])
    }
  })
  groupe.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0xcfe3ff, transparent: true, opacity: 0.55 }),
    ),
  )
  // likes
  for (const [x, y, z] of [[0.1, 0.16, 0.03], [-0.1, 0.15, -0.03], [0.17, 0.05, -0.04], [-0.2, 0.1, 0.01]]) {
    const like = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3355 }))
    like.position.set(x, y, z)
    groupe.add(like)
  }
  // la sphère seule
  const seule = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: 0.6 }),
  )
  seule.position.set(0.0, -0.24, -0.1)
  groupe.add(seule)
  groupe.position.y = 0.05
  return groupe
}
