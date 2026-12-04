// Le ciel vu à travers la verrière : les étoiles, la Terre et le soleil qui l'éclaire.
// Ici la Terre a explosé : des morceaux flottent autour d'un noyau en fusion, et un météore se rapproche.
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

  const { surface } = texturesTerre()
  const explosion = creerTerreEclatee(surface)
  pivot.add(explosion.groupe)
  groupe.add(pivot)

  // Le météore, qui grossit lentement vers nous
  const meteore = creerMeteore()
  groupe.add(meteore.groupe)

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
      explosion.mettreAJour(dt)
      meteore.mettreAJour(dt)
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

/** Tache lumineuse floue (gradient radial), pour les lueurs et la queue du météore. */
function textureLueur() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const degrade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  degrade.addColorStop(0, 'rgba(255,255,255,1)')
  degrade.addColorStop(0.35, 'rgba(255,255,255,0.45)')
  degrade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = degrade
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

/** Une icosphère déformée par du bruit : un rocher anguleux (ombrage à facettes). */
function rocher(rayon, graine, relief = 0.45) {
  const geometrie = new THREE.IcosahedronGeometry(rayon, 2)
  const position = geometrie.attributes.position
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize()
    // Le bruit ne dépend que de la direction : les sommets dupliqués restent soudés
    const k = 1 - relief / 2 + relief * fbm(p.x * 1.6 + graine, p.y * 1.6, p.z * 1.6 - graine, 3)
    p.multiplyScalar(rayon * k)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  geometrie.computeVertexNormals()
  return geometrie
}

/** La Terre éclatée : un noyau incandescent, des morceaux de croûte qui s'écartent, des débris. */
function creerTerreEclatee(surface) {
  const groupe = new THREE.Group()
  const lueur = textureLueur()

  // Noyau en fusion et sa lueur
  const noyau = new THREE.Mesh(
    new THREE.IcosahedronGeometry(RAYON_TERRE * 0.32, 3),
    new THREE.MeshBasicMaterial({ color: 0xff7a1a }),
  )
  groupe.add(noyau)
  for (const [couleur, echelle, opacite] of [[0xff5a10, 4.2, 0.55], [0xffb050, 2.2, 0.8]]) {
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: lueur, color: couleur, transparent: true, opacity: opacite, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    halo.scale.setScalar(RAYON_TERRE * echelle)
    groupe.add(halo)
  }

  // Morceaux de croûte (surface de la Terre, éclairée par le soleil) qui s'éloignent en tournant
  const morceaux = []
  const direction = new THREE.Vector3()
  for (let i = 0; i < 16; i++) {
    const rayon = RAYON_TERRE * (i < 4 ? 0.34 + Math.random() * 0.12 : 0.1 + Math.random() * 0.14)
    const morceau = new THREE.Mesh(rocher(rayon, i * 7.3), materiauTerre(surface))
    direction.randomDirection()
    morceau.position.copy(direction).multiplyScalar(RAYON_TERRE * (0.55 + Math.random() * 1.05))
    morceau.userData = {
      axe: new THREE.Vector3().randomDirection(),
      vitesse: (Math.random() - 0.5) * 0.25,
      base: morceau.position.clone(),
      phase: Math.random() * 6.28,
    }
    // Chaque morceau a une face de lave : un peu de lueur orange dessous
    const lave = new THREE.Mesh(
      new THREE.IcosahedronGeometry(rayon * 0.9, 1),
      new THREE.MeshBasicMaterial({ color: 0xff6a1a }),
    )
    morceau.add(lave)
    groupe.add(morceau)
    morceaux.push(morceau)
  }

  // Débris fins autour
  const nombre = 700
  const positions = new Float32Array(nombre * 3)
  for (let i = 0; i < nombre; i++) {
    direction.randomDirection().multiplyScalar(RAYON_TERRE * (0.4 + Math.random() ** 0.7 * 2.2)).toArray(positions, i * 3)
  }
  const geometrie = new THREE.BufferGeometry()
  geometrie.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const debris = new THREE.Points(
    geometrie,
    new THREE.PointsMaterial({ color: 0xd9a070, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0.85 }),
  )
  groupe.add(debris)

  let temps = 0
  return {
    groupe,
    mettreAJour(dt) {
      temps += dt
      noyau.scale.setScalar(1 + 0.04 * Math.sin(temps * 2))
      for (const m of morceaux) {
        m.rotateOnAxis(m.userData.axe, m.userData.vitesse * dt)
        // Dérive lente, aller-retour, autour de la position de départ (aucun saut)
        m.position.copy(m.userData.base).multiplyScalar(1 + 0.12 * Math.sin(temps * 0.06 + m.userData.phase))
      }
      debris.rotation.y += dt * 0.01
    },
  }
}

/** Un météore enflammé qui avance vers la verrière : il grossit, sa queue s'étire derrière lui. */
function creerMeteore() {
  const groupe = new THREE.Group()
  const lueur = textureLueur()
  const roche = new THREE.Mesh(
    rocher(5, 21, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.95, emissive: 0xff4a10, emissiveIntensity: 0.55 }),
  )
  groupe.add(roche)
  const feu = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: lueur, color: 0xff7a20, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  feu.scale.setScalar(26)
  groupe.add(feu)

  // La queue : des taches de feu de plus en plus larges et pâles, derrière lui
  const arrivee = new THREE.Vector3(-0.45, 0.62, -0.64).normalize() // d'où il vient, vu depuis le centre du module
  const vers = new THREE.Vector3(0.35, -0.2, 0.9).normalize() // sa direction : vers nous, et vers le bas
  const queue = []
  for (let i = 1; i <= 36; i++) {
    const t = i / 36
    const tache = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: lueur,
        color: new THREE.Color().setHSL(0.07 - t * 0.04, 1, 0.55 - t * 0.2),
        transparent: true,
        opacity: 0.55 * (1 - t),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    tache.position.copy(vers).multiplyScalar(-i * 2.6) // derrière lui
    tache.scale.setScalar(10 + t * 14)
    groupe.add(tache)
    queue.push(tache)
  }

  const DUREE = 140 // s, un passage complet
  const DEPART = 330 // m, il part de loin…
  const FIN = 120 // …et s'approche jusque-là
  let temps = DUREE * 0.35 // en cours de route dès l'arrivée
  return {
    groupe,
    mettreAJour(dt) {
      temps = (temps + dt) % DUREE
      const t = temps / DUREE
      // Il apparaît en grossissant au début du cycle et s'efface à la fin
      const presence = THREE.MathUtils.smoothstep(t, 0, 0.08) * (1 - THREE.MathUtils.smoothstep(t, 0.93, 1))
      groupe.position.copy(arrivee).multiplyScalar(THREE.MathUtils.lerp(DEPART, FIN, t))
      groupe.position.addScaledVector(vers, t * 60)
      groupe.scale.setScalar(Math.max(0.001, presence))
      roche.rotation.y += dt * 0.4
      roche.rotation.x += dt * 0.15
    },
  }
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

