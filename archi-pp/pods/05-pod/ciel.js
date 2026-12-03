// Le ciel vu à travers la verrière : les étoiles, la Terre et le soleil qui l'éclaire.
// Tout est généré dans le code (aucun asset). À ne pas ajouter en vue du dessus :
// la caméra du dessus se cadre sur toute la scène.

import * as THREE from 'three'

const DISTANCE_ETOILES = 400 // m, la caméra doit voir au moins jusque-là
const NOMBRE_ETOILES = 2500
const RAYON_TERRE = 22
const DISTANCE_TERRE = 160
const HAUTEUR_TERRE = THREE.MathUtils.degToRad(52) // au-dessus de l'horizon
const AZIMUT_TERRE = 0.4 // rad, depuis −z (le fond du pod) vers +x
// D'où vient la lumière du soleil : de côté, pour que la Terre montre une phase
const DIRECTION_SOLEIL = new THREE.Vector3(-1, 0.1, -0.25).normalize()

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
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.06, 64, 32),
    new THREE.MeshBasicMaterial({
      color: 0x5aa0ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  pivot.add(terre, nuages, atmosphere)
  groupe.add(pivot)

  // Le soleil éclaire aussi un peu l'intérieur des modules
  const soleil = new THREE.DirectionalLight(0xfff6e8, 1.2)
  soleil.position.copy(DIRECTION_SOLEIL).multiplyScalar(100)
  groupe.add(soleil)

  return {
    groupe,
    /** À appeler à chaque image avec le temps écoulé en secondes. */
    mettreAJour(dt) {
      terre.rotation.y += dt * 0.04
      nuages.rotation.y += dt * 0.055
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
        #include <colorspace_fragment>
      }`,
  })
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

function hasard(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function bruit(x, y, z) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const lisse = (t) => t * t * (3 - 2 * t)
  const fx = lisse(x - xi)
  const fy = lisse(y - yi)
  const fz = lisse(z - zi)
  const m = THREE.MathUtils.lerp
  const coin = (dx, dy, dz) => hasard(xi + dx, yi + dy, zi + dz)
  return m(
    m(m(coin(0, 0, 0), coin(1, 0, 0), fx), m(coin(0, 1, 0), coin(1, 1, 0), fx), fy),
    m(m(coin(0, 0, 1), coin(1, 0, 1), fx), m(coin(0, 1, 1), coin(1, 1, 1), fx), fy),
    fz,
  )
}

function fbm(x, y, z) {
  let somme = 0
  let amplitude = 0.5
  let frequence = 1
  for (let octave = 0; octave < 5; octave++) {
    somme += amplitude * bruit(x * frequence, y * frequence, z * frequence)
    frequence *= 2
    amplitude *= 0.5
  }
  return somme / 0.96875 // ramené entre 0 et 1
}
