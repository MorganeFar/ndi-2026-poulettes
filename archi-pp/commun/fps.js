// Partie commune — la vue FPS et le bouton d'interaction, seules commandes du musée.
// Un pod l'importe (`../../commun/fps.js`) mais ne le modifie jamais. Le labo ne l'utilise pas.
//
// Commandes : ZQSD ou flèches (on lit `event.code`, donc WASD marche aussi en QWERTY),
// souris pour regarder, E ou clic gauche pour interagir avec l'œuvre visée.
// Échap libère la souris (comportement natif du navigateur).

import * as THREE from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'

const HAUTEUR_YEUX = 1.6 // m
const VITESSE = 3 // m/s
const PORTEE = 3 // m

const TOUCHES = {
  avant: ['KeyW', 'ArrowUp'],
  arriere: ['KeyS', 'ArrowDown'],
  gauche: ['KeyA', 'ArrowLeft'],
  droite: ['KeyD', 'ArrowRight'],
}

/**
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {HTMLCanvasElement} options.canvas
 * @param {Rectangle | Rectangle[]} [options.limites]
 *   rectangle(s) où le visiteur peut marcher, ex. pièce 1 + porte + pièce 2.
 *   Pas de collisions avec les objets ; contre un mur, on glisse le long.
 * @typedef {{ minX: number, maxX: number, minZ: number, maxZ: number }} Rectangle
 */
export function creerFps({ camera, canvas, limites }) {
  const controles = new PointerLockControls(camera, canvas)
  camera.position.y = HAUTEUR_YEUX
  const zones = !limites ? null : Array.isArray(limites) ? limites : [limites]
  const dansUneZone = (x, z) =>
    zones.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)

  const enfoncees = new Set()
  const interactifs = new Map() // objet3D → { fn, libelle }
  const raycaster = new THREE.Raycaster()
  raycaster.far = PORTEE
  const centre = new THREE.Vector2(0, 0)
  let vise = null

  const ui = creerInterface()

  const actif = (action) => TOUCHES[action].some((code) => enfoncees.has(code))

  function interagir() {
    if (vise) interactifs.get(vise).fn()
  }

  function surToucheBas(e) {
    if (!controles.isLocked) return
    enfoncees.add(e.code)
    if (e.code === 'KeyE' && !e.repeat) interagir()
    if (Object.values(TOUCHES).flat().includes(e.code)) e.preventDefault()
  }
  function surToucheHaut(e) {
    enfoncees.delete(e.code)
  }
  function surSourisBas(e) {
    if (e.button !== 0) return
    if (controles.isLocked) interagir()
    else controles.lock()
  }
  function surVerrouillage() {
    enfoncees.clear()
    majInterface()
  }

  document.addEventListener('keydown', surToucheBas)
  document.addEventListener('keyup', surToucheHaut)
  canvas.addEventListener('mousedown', surSourisBas)
  controles.addEventListener('lock', surVerrouillage)
  controles.addEventListener('unlock', surVerrouillage)

  function trouverInteractif(objet) {
    for (let o = objet; o; o = o.parent) if (interactifs.has(o)) return o
    return null
  }

  function majInterface() {
    ui.viseur.hidden = !controles.isLocked
    ui.aide.hidden = controles.isLocked
    ui.indice.hidden = !(controles.isLocked && vise)
    if (vise) ui.indice.textContent = `E — ${interactifs.get(vise).libelle}`
  }

  return {
    /** Rend `objet3D` (et ses enfants) interactif : E ou clic en le visant appelle `fn`. */
    rendreInteractif(objet3D, fn, libelle = 'interagir') {
      interactifs.set(objet3D, { fn, libelle })
    },

    /** À appeler à chaque image avec le temps écoulé en secondes. */
    mettreAJour(dt) {
      dt = Math.min(dt, 0.1)
      if (controles.isLocked) {
        const avance = (actif('avant') ? 1 : 0) - (actif('arriere') ? 1 : 0)
        const lateral = (actif('droite') ? 1 : 0) - (actif('gauche') ? 1 : 0)
        const norme = Math.hypot(avance, lateral) || 1
        const avantX = camera.position.x
        const avantZ = camera.position.z
        controles.moveForward((avance / norme) * VITESSE * dt)
        controles.moveRight((lateral / norme) * VITESSE * dt)
        if (zones) {
          const x = camera.position.x
          const z = camera.position.z
          if (dansUneZone(x, z)) {
            // déplacement libre
          } else if (dansUneZone(x, avantZ)) {
            camera.position.z = avantZ // glisse le long d'un mur
          } else if (dansUneZone(avantX, z)) {
            camera.position.x = avantX
          } else {
            camera.position.x = avantX
            camera.position.z = avantZ
          }
        }
      }
      camera.position.y = HAUTEUR_YEUX

      vise = null
      if (controles.isLocked && interactifs.size > 0) {
        raycaster.setFromCamera(centre, camera)
        const touche = raycaster.intersectObjects([...interactifs.keys()], true)[0]
        if (touche) vise = trouverInteractif(touche.object)
      }
      majInterface()
    },

    /** Libère la souris sans détruire la vue. */
    deverrouiller() {
      if (controles.isLocked) controles.unlock()
    },

    /** Détruit la vue : listeners, souris capturée, interface. À appeler dans surSortie. */
    liberer() {
      if (controles.isLocked) controles.unlock()
      document.removeEventListener('keydown', surToucheBas)
      document.removeEventListener('keyup', surToucheHaut)
      canvas.removeEventListener('mousedown', surSourisBas)
      controles.removeEventListener('lock', surVerrouillage)
      controles.removeEventListener('unlock', surVerrouillage)
      controles.dispose()
      interactifs.clear()
      ui.racine.remove()
    },
  }
}

function creerInterface() {
  const racine = document.createElement('div')
  racine.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:5;font:600 14px system-ui,sans-serif;color:#fff;'

  const viseur = document.createElement('div')
  viseur.style.cssText =
    'position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;' +
    'background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.5);'

  const indice = document.createElement('div')
  indice.style.cssText =
    'position:absolute;left:50%;top:calc(50% + 24px);transform:translateX(-50%);padding:4px 10px;' +
    'border-radius:6px;background:rgba(0,0,0,.6);white-space:nowrap;'

  const aide = document.createElement('div')
  aide.style.cssText =
    'position:absolute;left:50%;bottom:32px;transform:translateX(-50%);padding:8px 14px;' +
    'border-radius:8px;background:rgba(0,0,0,.6);white-space:nowrap;'
  aide.textContent = 'Cliquer pour visiter · ZQSD + souris · E interagir · Échap libère la souris'

  viseur.hidden = true
  indice.hidden = true
  racine.append(viseur, indice, aide)
  document.body.append(racine)
  return { racine, viseur, indice, aide }
}
