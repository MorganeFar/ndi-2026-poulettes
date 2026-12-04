// Le ciel vu à travers la verrière : les étoiles, la Terre et le soleil qui l'éclaire.
// Une Terre peuplée : villes allumées côté nuit, léger brouillard de pollution côté jour.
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

  const { surface, nuages: textureNuages, lumieres, smog: textureSmog, nuagesGris: textureNuagesGris } = texturesTerre()
  const terre = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE, 64, 32),
    materiauTerre(surface, false, lumieres),
  )
  // Brouillard de pollution : une fine couche brunâtre, plus dense au-dessus des régions peuplées
  const pollution = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.008, 64, 32),
    materiauTerre(textureSmog, true),
  )
  const nuages = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.015, 64, 32),
    materiauTerre(textureNuages, true),
  )
  // Quelques nuages gris, rares : éclairés par le soleil comme le reste, donc visibles côté jour seulement
  const nuagesGris = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.022, 64, 32),
    materiauTerre(textureNuagesGris, true),
  )
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(RAYON_TERRE * 1.06, 64, 32),
    new THREE.MeshBasicMaterial({
      color: 0x7aa0d0, // un peu voilé par la pollution
      transparent: true,
      opacity: 0.2,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  pivot.add(terre, pollution, nuages, nuagesGris, atmosphere)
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
      pollution.rotation.y += dt * 0.04
      nuages.rotation.y += dt * 0.055
      nuagesGris.rotation.y += dt * 0.07
    },
  }
}

/**
 * La Terre n'est éclairée que par le soleil : les lumières des pièces laisseraient
 * sa face de nuit allumée et on ne verrait pas de phase.
 */
function materiauTerre(map, transparent = false, lumieres = null) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, lumieres: { value: lumieres ?? map }, soleil: { value: DIRECTION_SOLEIL } },
    defines: lumieres ? { VILLES: 1 } : {},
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
      uniform sampler2D lumieres;
      uniform vec3 soleil;
      varying vec2 vUv;
      varying vec3 vNormale;
      void main() {
        vec4 couleur = texture2D(map, vUv);
        float jour = smoothstep(-0.05, 0.2, dot(normalize(vNormale), soleil));
        vec3 rgb = couleur.rgb * (0.025 + 1.15 * jour);
        #ifdef VILLES
        // Côté nuit : les villes brillent, et s'effacent à l'approche du jour
        rgb += texture2D(lumieres, vUv).rgb * (1.0 - smoothstep(-0.15, 0.1, dot(normalize(vNormale), soleil)));
        #endif
        gl_FragColor = vec4(rgb, couleur.a);
        #include <tonemapping_fragment>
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
  const lumieres = new ImageData(largeur, hauteur)
  const smog = new ImageData(largeur, hauteur)
  const nuagesGris = new ImageData(largeur, hauteur)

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
      let terre = false
      if (glace) {
        ;[r, v, b] = [235, 242, 248]
      } else if (relief > 0.54) {
        terre = true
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

      // Population : des régions très denses (bruit large), dans les latitudes habitées, sur les terres seulement
      const habitee = terre && absLat < 1.15
      const densite = habitee ? THREE.MathUtils.smoothstep(fbm(px * 2.5 + 20, py * 2.5, pz * 2.5 + 8), 0.45, 0.68) : 0
      // Villes : de petits points semés dans ces régions
      const points = fbm(px * 22 + 5, py * 22, pz * 22 + 40)
      const ville = densite * THREE.MathUtils.smoothstep(points, 0.5 - densite * 0.1, 0.68)
      lumieres.data.set([255 * ville, 190 * ville, 100 * ville, 255], i)
      // Smog : brunâtre, sur les régions peuplées, avec un voile diffus autour
      const voile = habitee ? THREE.MathUtils.smoothstep(fbm(px * 2.5 + 20, py * 2.5, pz * 2.5 + 8), 0.4, 0.62) : 0
      smog.data.set([150, 125, 90, voile * 95], i)

      const couverture = fbm(px * 3 + 3, py * 6, pz * 3 - 5)
      const opacite = THREE.MathUtils.smoothstep(couverture, 0.5, 0.68) * 230
      nuages.data.set([255, 255, 255, opacite], i)

      // Nuages gris : seuil plus haut, donc peu étendus
      const orage = fbm(px * 4 + 30, py * 8, pz * 4 + 17)
      nuagesGris.data.set([120, 124, 132, THREE.MathUtils.smoothstep(orage, 0.58, 0.72) * 200], i)
    }
  }

  return {
    surface: versTexture(surface),
    nuages: versTexture(nuages),
    lumieres: versTexture(lumieres),
    smog: versTexture(smog),
    nuagesGris: versTexture(nuagesGris),
  }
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

