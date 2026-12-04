// Partie commune — le rover lunaire : le trajet en surface jusqu'au sas du pod (ou du labo) de destination.
// Le canvas recouvre l'iframe pendant le trajet ; il n'est affiché (et rendu) que pendant le trajet.
//
// La scène (rover-scene.js) est dessinée dans un Worker (rover-worker.js) : la destination qui se charge
// dans son iframe occupe le thread principal, et sans Worker le rover gèlerait pendant ce temps.
// Si le navigateur ne sait pas transférer un canvas, la scène tourne sur le thread principal.
//
// Messages vers la scène : init, taille, partir, arriver, arreter.
// Messages de la scène : premiereImage (le trajet est dessiné), arrivee (rover devant le sas ouvert).

const FONDU = 400 // ms, doit correspondre à la transition CSS de #rover
const ATTENTE_IMAGE_MAX = 1000 // ms : filet de sécurité si la scène ne répond pas
const ATTENTE_ARRIVEE_MAX = 6000 // ms : idem pour l'arrivée devant le sas

const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
const dimensions = () => ({ largeur: innerWidth, hauteur: innerHeight, ratio: devicePixelRatio })

export function creerRover(canvas) {
  // Le canvas reste affiché (opacité 0 entre deux trajets) : un `display: none` empêche Chrome
  // de déclencher requestAnimationFrame dans le Worker.
  canvas.style.opacity = '0'

  // Attentes en cours d'un message de la scène, résolues au message ou au bout de `max` ms
  const enAttente = new Map()
  const signaler = (type) => {
    enAttente.get(type)?.()
    enAttente.delete(type)
  }
  const attendreMessage = (type, max) =>
    new Promise((resoudre) => {
      enAttente.set(type, resoudre)
      setTimeout(() => {
        if (enAttente.get(type) === resoudre) {
          console.warn(`[rover] pas de « ${type} » après ${max} ms`)
          signaler(type)
        }
      }, max)
    })

  let envoyer // (type, données) → la scène
  if ('transferControlToOffscreen' in canvas && typeof OffscreenCanvas !== 'undefined') {
    const worker = new Worker(new URL('./rover-worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => signaler(data.type)
    worker.onerror = (e) => console.error('[rover] erreur dans le Worker', e.message)
    const horsEcran = canvas.transferControlToOffscreen()
    worker.postMessage({ type: 'init', canvas: horsEcran, ...dimensions() }, [horsEcran])
    envoyer = (type, donnees) => worker.postMessage({ type, ...donnees })
  } else {
    const scene = import('./rover-scene.js').then(({ creerSceneRover }) =>
      creerSceneRover({
        canvas,
        ...dimensions(),
        surPremiereImage: () => signaler('premiereImage'),
        surArrivee: () => signaler('arrivee'),
      }),
    )
    envoyer = (type, donnees) =>
      scene.then((s) => {
        if (type === 'taille') s.taille(donnees.largeur, donnees.hauteur, donnees.ratio)
        else s[type](donnees?.cible)
      })
  }

  addEventListener('resize', () => envoyer('taille', dimensions()))

  return {
    /** Démarre vers `cible` : le trajet recouvre l'écran. Résout quand l'iframe est entièrement cachée. */
    async partir(cible) {
      const image = attendreMessage('premiereImage', ATTENTE_IMAGE_MAX)
      const { id, numero, titre } = cible
      envoyer('partir', { cible: { id, numero, titre } })
      await image
      canvas.style.opacity = '1'
      await attendre(FONDU)
    },
    /** La destination est prête : le rover finit l'approche jusqu'au sas, puis le trajet s'efface sur elle. */
    async arriver() {
      const arrivee = attendreMessage('arrivee', ATTENTE_ARRIVEE_MAX)
      envoyer('arriver')
      await arrivee
      canvas.style.opacity = '0'
      await attendre(FONDU)
      envoyer('arreter')
    },
  }
}
