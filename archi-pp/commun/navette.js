// Partie commune — la navette lunaire : le vol au-dessus de la Lune entre deux destinations.
// Le canvas recouvre l'iframe pendant le trajet ; il n'est affiché (et rendu) que pendant le vol.

import * as THREE from 'three'

const FONDU = 400 // ms, doit correspondre à la transition CSS de #navette
const VOL_MINI = 1500 // ms
const VITESSE = 22 // m/s

export function creerNavette(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000004)
  scene.fog = new THREE.Fog(0x000004, 120, 420)
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 2000)

  // Soleil rasant + un peu d'ambiance
  const soleil = new THREE.DirectionalLight(0xffffff, 3)
  soleil.position.set(-60, 18, 25)
  scene.add(soleil, new THREE.AmbientLight(0x404058, 0.4))

  // Sol lunaire
  const geometrieSol = new THREE.PlaneGeometry(400, 1200, 120, 360)
  geometrieSol.rotateX(-Math.PI / 2)
  const position = geometrieSol.attributes.position
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    const relief =
      Math.sin(x * 0.09) * Math.cos(z * 0.07) * 2.2 +
      Math.sin(x * 0.4 + z * 0.3) * 0.4 +
      Math.sin(x * 1.3 + z * 0.9) * 0.08
    position.setY(i, relief)
  }
  geometrieSol.computeVertexNormals()
  const sol = new THREE.Mesh(
    geometrieSol,
    new THREE.MeshStandardMaterial({ color: 0x8c8c8c, roughness: 1, flatShading: true }),
  )
  sol.position.z = -400
  scene.add(sol)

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

  // La navette, vue de l'arrière
  const coque = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.5, roughness: 0.4 })
  const accent = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0x663300 })
  const navette = new THREE.Group()
  const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 2.2, 8, 16), coque)
  corps.rotation.x = Math.PI / 2
  const ailes = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.9), coque)
  ailes.position.z = 0.4
  const reacteur = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.4, 16), accent)
  reacteur.rotation.x = Math.PI / 2
  reacteur.position.z = 1.8
  navette.add(corps, ailes, reacteur)
  scene.add(navette)

  function redimensionner() {
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', redimensionner)
  redimensionner()

  let debutVol = 0
  function boucle(t) {
    const s = (t - debutVol) / 1000
    const z = -s * VITESSE
    camera.position.set(0, 7, z + 9)
    camera.lookAt(0, 4, z - 20)
    navette.position.set(Math.sin(s * 1.3) * 0.6, 5 + Math.sin(s * 2.1) * 0.25, z)
    navette.rotation.z = Math.sin(s * 1.3) * 0.15
    ciel.position.copy(camera.position)
    terre.position.set(camera.position.x - 260, 190, camera.position.z - 620)
    renderer.render(scene, camera)
  }

  const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
  canvas.hidden = true

  return {
    /** Décolle : le vol recouvre l'écran. Résout quand l'iframe est entièrement cachée. */
    async partir() {
      debutVol = performance.now()
      renderer.setAnimationLoop(boucle)
      canvas.hidden = false
      canvas.style.opacity = '0'
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      canvas.style.opacity = '1'
      await attendre(FONDU)
    },
    /** Atterrit : le vol s'efface sur la nouvelle destination (après un vol d'au moins VOL_MINI). */
    async atterrir() {
      await attendre(Math.max(0, debutVol + VOL_MINI - performance.now()))
      canvas.style.opacity = '0'
      await attendre(FONDU)
      canvas.hidden = true
      renderer.setAnimationLoop(null)
    },
  }
}
