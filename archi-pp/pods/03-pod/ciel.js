// Le ciel vu à travers la verrière : les étoiles, la Terre et le soleil qui l'éclaire.
// Ici la Terre est étouffée par la pollution : une épaisse couche de smog, et des nuages sombres tout autour.
// Tout est généré dans le code (aucun asset). À ne pas ajouter en vue du dessus :
// la caméra du dessus se cadre sur toute la scène.

import * as THREE from 'three'
import { fbm } from './bruit.js'

const DISTANCE_ETOILES = 400 // m, la caméra doit voir au moins jusque-là
const NOMBRE_ETOILES = 2500
const RAYON_TERRE = 22
const DISTANCE_TERRE = 160
const HAUTEUR_TERRE = THREE.MathUtils.degToRad(52) // au-dessus de l'horizon
const AZIMUT_TERRE = 0.4 // rad, depuis −z (le fond du pod) vers +x
// D'où vient la lumière du soleil : de côté, pour que la Terre montre une phase,
// et assez haut pour éclairer le sol lunaire (exterieur.js) en rasant
export const DIRECTION_SOLEIL = new THREE.Vector3(-1, 0.45, -0.35).normalize()

export function creerCiel() {
  const groupe = new THREE.Group()
  groupe.add(creerEtoiles())

  // La Terre, inclinée sur son axe, avec ses nuages et son atmosphère
  const pivot = new THREE.Group()
  pivot.position.set(
    Math.sin(AZIMUT_TERRE) * Math.cos(HAUTEUR_TERRE),
    Math.sin(HAUTEUR_TERRE),
    -Math.cos(AZIMUT_TERRE) * Math.cos(HAUTEUR_TERRE),
  ).multiplyScalar(DISTANCE_TERRE)
  pivot.rotation.z = 0.41 // inclinaison de l'axe, 23°

  const { surface, nuages: textureNuages } = texturesTerre()
  const terre = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE, 64, 32),
    materiauTerre(surface),
  )
  const nuages = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.015, 64, 32),
    materiauTerre(textureNuages, true),
  )
  // Nuages de pollution : deux couches épaisses, brun-gris, qui tournent à des vitesses différentes
  const smogBas = new THREE.Mesh(new THREE.SphereGeometry(RAYON_TERRE * 1.025, 64, 32), materiauTerre(textureSmog(0), true))
  const smogHaut = new THREE.Mesh(new THREE.SphereGeometry(RAYON_TERRE * 1.05, 64, 32), materiauTerre(textureSmog(1), true))
  // Autour : des bouffées de pollution qui débordent de la Terre, devant et derrière elle
  const bouffees = creerBouffees()
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.06, 64, 32),
    new THREE.MeshBasicMaterial({
      color: 0x8a7458, // atmosphère jaunie par la pollution
      transparent: true,
      opacity: 0.3,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  pivot.add(terre, nuages, smogBas, smogHaut, bouffees, atmosphere)
  groupe.add(pivot)

  // Le soleil éclaire aussi un peu l'intérieur des modules
  const soleil = new THREE.DirectionalLight(0xfff6e8, 1.2)
  soleil.position.copy(DIRECTION_SOLEIL).multiplyScalar(100)
  // Ombres : une caméra d'ombre qui couvre le module, son porche et le rover
  soleil.castShadow = true
  soleil.shadow.mapSize.set(2048, 2048)
  Object.assign(soleil.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 60, far: 160 })
  soleil.shadow.camera.updateProjectionMatrix()
  soleil.shadow.bias = -0.0005
  soleil.shadow.normalBias = 0.02
  groupe.add(soleil)

  return {
    groupe,
    /** À appeler à chaque image avec le temps écoulé en secondes. */
    mettreAJour(dt) {
      terre.rotation.y += dt * 0.04
      nuages.rotation.y += dt * 0.055
      smogBas.rotation.y += dt * 0.03
      smogHaut.rotation.y -= dt * 0.02
      bouffees.rotation.y += dt * 0.01
    },
  }
}

/**
 * La Terre n'est éclairée que par le soleil : les lumières des pièces laisseraient
 * sa face de nuit allumée et on ne verrait pas de phase.
 */
function materiauTerre(map, transparent = false) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, soleil: { value: DIRECTION_SOLEIL } },
    transparent,
    depthWrite: !transparent,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormale;
      void main() {
        vUv = uv;
        vNormale = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 soleil;
      varying vec2 vUv;
      varying vec3 vNormale;
      void main() {
        vec4 couleur = texture2D(map, vUv);
        float jour = smoothstep(-0.05, 0.2, dot(normalize(vNormale), soleil));
        gl_FragColor = vec4(couleur.rgb * (0.025 + 1.15 * jour), couleur.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

/** Texture de gradient radial : une tache floue, pour les bouffées de pollution. */
function textureBouffee() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const degrade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  degrade.addColorStop(0, 'rgba(255,255,255,0.9)')
  degrade.addColorStop(0.5, 'rgba(255,255,255,0.4)')
  degrade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = degrade
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

/** Des bouffées de smog brun-gris réparties dans une coquille autour de la Terre. */
function creerBouffees() {
  const groupe = new THREE.Group()
  const texture = textureBouffee()
  const direction = new THREE.Vector3()
  for (let i = 0; i < 70; i++) {
    const sombre = Math.random()
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        color: new THREE.Color().setRGB(0.28 + sombre * 0.2, 0.22 + sombre * 0.15, 0.16 + sombre * 0.1),
        transparent: true,
        opacity: 0.35 + Math.random() * 0.3,
        depthWrite: false,
      }),
    )
    direction.randomDirection()
    sprite.position.copy(direction).multiplyScalar(RAYON_TERRE * (1.05 + Math.random() * 0.3))
    sprite.scale.setScalar(RAYON_TERRE * (0.5 + Math.random() * 0.7))
    groupe.add(sprite)
  }
  return groupe
}

/** Smog : couverture épaisse (bien plus que les nuages), par plaques sombres. */
function textureSmog(graine) {
  const largeur = 1024
  const hauteur = 512
  const image = new ImageData(largeur, hauteur)
  for (let y = 0; y < hauteur; y++) {
    const latitude = (0.5 - y / hauteur) * Math.PI
    for (let x = 0; x < largeur; x++) {
      const longitude = (x / largeur) * 2 * Math.PI
      const px = Math.cos(latitude) * Math.cos(longitude)
      const py = Math.sin(latitude)
      const pz = Math.cos(latitude) * Math.sin(longitude)
      const densite = fbm(px * 2.6 + 50 * graine, py * 4.5 + 9, pz * 2.6 - 31 * graine)
      const alpha = THREE.MathUtils.smoothstep(densite, 0.34, 0.56) * 215
      const teinte = fbm(px * 6 + 3, py * 6, pz * 6 + 11)
      image.data.set([95 + teinte * 45, 78 + teinte * 35, 58 + teinte * 25, alpha], (y * largeur + x) * 4)
    }
  }
  return versTexture(image)
}

function creerEtoiles() {
  const positions = new Float32Array(NOMBRE_ETOILES * 3)
  const couleurs = new Float32Array(NOMBRE_ETOILES * 3)
  const direction = new THREE.Vector3()
  for (let i = 0; i < NOMBRE_ETOILES; i++) {
    direction.randomDirection()
    if (direction.y < -0.2) direction.y = -direction.y // surtout au-dessus de l'horizon
    direction.multiplyScalar(DISTANCE_ETOILES).toArray(positions, i * 3)
    const eclat = 0.35 + Math.random() ** 3 * 0.65
    const teinte = Math.random() // quelques étoiles bleutées, quelques-unes orangées
    couleurs[i * 3] = eclat * (teinte > 0.85 ? 1 : teinte < 0.15 ? 0.8 : 0.95)
    couleurs[i * 3 + 1] = eclat * 0.95
    couleurs[i * 3 + 2] = eclat * (teinte < 0.15 ? 1 : teinte > 0.85 ? 0.75 : 0.95)
  }
  const geometrie = new THREE.BufferGeometry()
  geometrie.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometrie.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
  return new THREE.Points(
    geometrie,
    new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }),
  )
}

// Textures équirectangulaires de la Terre : continents et nuages en bruit 3D sur la sphère (pas de couture).
function texturesTerre() {
  const largeur = 1024
  const hauteur = 512
  const surface = new ImageData(largeur, hauteur)
  const nuages = new ImageData(largeur, hauteur)

  for (let y = 0; y < hauteur; y++) {
    const latitude = (0.5 - y / hauteur) * Math.PI
    const absLat = Math.abs(latitude)
    for (let x = 0; x < largeur; x++) {
      const longitude = (x / largeur) * 2 * Math.PI
      const px = Math.cos(latitude) * Math.cos(longitude)
      const py = Math.sin(latitude)
      const pz = Math.cos(latitude) * Math.sin(longitude)
      const i = (y * largeur + x) * 4

      const relief = fbm(px * 1.8 + 10, py * 1.8, pz * 1.8)
      const glace = absLat > 1.2 || (absLat > 1.05 && relief > 0.45)
      let r, v, b
      if (glace) {
        ;[r, v, b] = [235, 242, 248]
      } else if (relief > 0.54) {
        // Terres : du vert au brun selon un second bruit, plus sec vers l'équateur
        const sec = fbm(px * 4, py * 4 + 7, pz * 4) + (1 - absLat / 1.2) * 0.25
        const t = THREE.MathUtils.clamp((sec - 0.45) * 2.2, 0, 1)
        r = 60 + t * 110
        v = 110 + t * 40
        b = 50 + t * 20
      } else {
        // Océans : plus clairs près des côtes
        const cote = THREE.MathUtils.clamp((relief - 0.42) / 0.12, 0, 1)
        r = 10 + cote * 30
        v = 40 + cote * 70
        b = 95 + cote * 80
      }
      surface.data.set([r, v, b, 255], i)

      const couverture = fbm(px * 3 + 3, py * 6, pz * 3 - 5)
      const opacite = THREE.MathUtils.smoothstep(couverture, 0.5, 0.68) * 230
      nuages.data.set([255, 255, 255, opacite], i)
    }
  }

  return { surface: versTexture(surface), nuages: versTexture(nuages) }
}

function versTexture(image) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').putImageData(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

