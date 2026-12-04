// Écriteau posé sur un pilier : titre + description, lisible de loin, qui s'agrandit devant le visiteur.
// Tout est dans la scène (texture de canvas), donc rien à gérer en vue du dessus.

import * as THREE from 'three'

const LARGEUR = 0.36 // m, écriteau sur le pilier
const HAUTEUR = 0.225 // m
const ECHELLE_OUVERT = 3.4 // facteur d'agrandissement devant le visiteur
const DISTANCE_OUVERT = 0.95 // m devant la caméra
const REPOS_Y = 0.8 // m, hauteur de l'écriteau sur le pilier
const EPAISSEUR = 0.004 // m, écart entre l'écriteau collé et la surface du pilier
const PX = 1024 // résolution de la texture (largeur)

/** Découpe `texte` en lignes de moins de `largeur` pixels avec la police courante du contexte. */
function lignes(ctx, texte, largeur) {
  const resultat = []
  let ligne = ''
  for (const mot of texte.split(' ')) {
    const essai = ligne ? `${ligne} ${mot}` : mot
    if (ligne && ctx.measureText(essai).width > largeur) {
      resultat.push(ligne)
      ligne = mot
    } else ligne = essai
  }
  if (ligne) resultat.push(ligne)
  return resultat
}

function texture(titre, description) {
  const hauteurPx = Math.round((PX * HAUTEUR) / LARGEUR)
  const canvas = document.createElement('canvas')
  canvas.width = PX
  canvas.height = hauteurPx
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0d1b2a'
  ctx.fillRect(0, 0, PX, hauteurPx)
  ctx.strokeStyle = '#6fd3ff'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, PX - 28, hauteurPx - 28)

  const marge = 56
  ctx.fillStyle = '#6fd3ff'
  ctx.font = '700 64px system-ui, sans-serif'
  ctx.textBaseline = 'top'
  ctx.fillText(titre, marge, marge - 8)
  ctx.fillRect(marge, marge + 76, 160, 5)

  ctx.fillStyle = '#e8f1f8'
  // Texte long : on réduit la police jusqu'à ce qu'il tienne dans l'écriteau
  let taille = 36
  let lignesTexte
  for (;;) {
    ctx.font = `400 ${taille}px system-ui, sans-serif`
    lignesTexte = lignes(ctx, description, PX - 2 * marge)
    if (taille <= 22 || marge + 110 + lignesTexte.length * taille * 1.33 <= hauteurPx - marge / 2) break
    taille -= 2
  }
  lignesTexte.forEach((ligne, i) => ctx.fillText(ligne, marge, marge + 110 + i * taille * 1.33))

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/**
 * @param {THREE.Scene} scene
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ x: number, z: number, rayonHaut: number, rayonBas: number, titre: string, description: string }} options
 *   x, z : centre du pilier ; rayonHaut / rayonBas : rayons du pilier à 1 m et à 0 m de haut (il s'évase).
 */
export function creerEcriteau(scene, camera, { x, z, rayonHaut, rayonBas, titre, description }) {
  const groupe = new THREE.Group() // pivote pour faire face au visiteur
  groupe.position.set(x, 0, z)
  const materiau = new THREE.MeshBasicMaterial({ map: texture(titre, description), toneMapped: false })

  // Collé : un morceau de cône qui épouse exactement la surface du pilier, aucun coin ne rentre dedans
  const rayonA = (y) => rayonBas + (rayonHaut - rayonBas) * y + EPAISSEUR
  const rayonMoyen = rayonA(REPOS_Y)
  const angle = LARGEUR / rayonMoyen
  const colle = new THREE.Mesh(
    new THREE.CylinderGeometry(
      rayonA(REPOS_Y + HAUTEUR / 2),
      rayonA(REPOS_Y - HAUTEUR / 2),
      HAUTEUR,
      32,
      1,
      true,
      -angle / 2,
      angle,
    ),
    materiau,
  )
  colle.position.y = REPOS_Y
  groupe.add(colle)

  // Agrandi : le même écriteau à plat, qui part du pilier et vient devant la caméra
  const panneau = new THREE.Mesh(new THREE.PlaneGeometry(LARGEUR, HAUTEUR), materiau)
  const reposPosition = new THREE.Vector3(0, REPOS_Y, rayonMoyen + 0.05)
  panneau.position.copy(reposPosition)
  panneau.visible = false
  groupe.add(panneau)
  scene.add(groupe)

  let ouvert = false
  const cible = new THREE.Vector3()
  const devant = new THREE.Vector3()
  const unitaire = new THREE.Vector3(1, 1, 1)
  const agrandi = new THREE.Vector3().setScalar(ECHELLE_OUVERT)

  function regler(valeur) {
    if (ouvert === valeur) return
    ouvert = valeur
    if (ouvert) {
      // Le panneau plat prend la place du collé, puis se détache du pilier
      colle.visible = false
      panneau.visible = true
      panneau.position.copy(reposPosition)
      panneau.quaternion.identity()
      panneau.scale.copy(unitaire)
      scene.attach(panneau)
      materiau.depthTest = false
      panneau.renderOrder = 10
    } else {
      groupe.attach(panneau)
    }
  }

  return {
    groupe,
    get ouvert() {
      return ouvert
    },
    ouvrir: () => regler(true),
    fermer: () => regler(false),
    basculer: () => regler(!ouvert),
    /** Distance de la caméra au pilier (m), pour refermer quand le visiteur s'éloigne. */
    distance: () => Math.hypot(camera.position.x - x, camera.position.z - z),
    mettreAJour(dt) {
      const k = 1 - Math.exp(-dt * 10)
      if (ouvert) {
        camera.getWorldDirection(devant)
        cible.copy(camera.position).addScaledVector(devant, DISTANCE_OUVERT)
        panneau.position.lerp(cible, k)
        panneau.quaternion.slerp(camera.quaternion, k)
        panneau.scale.lerp(agrandi, k)
        return
      }
      groupe.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z)
      if (!panneau.visible) return
      // Retour : le panneau plat revient sur le pilier, puis le collé reprend sa place
      panneau.position.lerp(reposPosition, k)
      panneau.quaternion.slerp(new THREE.Quaternion(), k)
      panneau.scale.lerp(unitaire, k)
      if (panneau.position.distanceTo(reposPosition) < 0.01 && panneau.scale.x < 1.05) {
        panneau.visible = false
        colle.visible = true
        materiau.depthTest = true
        panneau.renderOrder = 0
      }
    },
  }
}
