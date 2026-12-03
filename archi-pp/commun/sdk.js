// Partie commune — le seul pont entre un pod (ou le labo) et le musée.
// Un pod l'importe (`../../commun/sdk.js`), le labo aussi (`../commun/sdk.js`) ; ni l'un ni l'autre ne le modifie.
//
// Protocole (postMessage, même origine, messages `{ musee: … }`) :
//   destination → musée : { musee: 'pret' }, { musee: 'allerA', destination: 'NN' | 'labo' }
//   musée → destination : { musee: 'entree' }, { musee: 'sortie' }

/** Vrai quand le pod (ou le labo) est ouvert seul (bac à sable), hors du musée. */
export const estEnSandbox = window.parent === window

/**
 * Vrai quand le pod est affiché en vue du dessus (`?vue=dessus`, utilisé par le labo) :
 * le pod masque son toit, prend `cameraVueDuDessus` et n'active ni la vue FPS ni son interface.
 */
export const vueDuDessus = new URLSearchParams(location.search).get('vue') === 'dessus'

// En bac à sable comme en vue du dessus, il n'y a pas de musée à qui parler.
const autonome = estEnSandbox || vueDuDessus

const rappelsEntree = []
const rappelsSortie = []

/** Identifiant de la destination courante, lu dans l'URL : "02-pod", "labo"… */
const id = (() => {
  const morceaux = location.pathname.split('/')
  const i = morceaux.lastIndexOf('pods')
  if (i >= 0 && morceaux[i + 1]) return morceaux[i + 1]
  if (morceaux.includes('labo')) return 'labo'
  return 'inconnu'
})()

function envoyer(message) {
  window.parent.postMessage(message, location.origin)
}

/** À appeler quand la destination est chargée et a rendu sa première image : la navette atterrit. */
export function pret() {
  if (autonome) {
    rappelsEntree.forEach((fn) => fn())
    return
  }
  envoyer({ musee: 'pret' })
}

/** Demande à la navette d'emmener le visiteur au pod `numero` (ex. 2 ou "02") ou au labo ("labo"). */
export function allerA(numero) {
  const destination = numero === 'labo' ? 'labo' : String(numero).padStart(2, '0')
  if (autonome) {
    console.info('[sandbox] allerA', destination)
    return
  }
  envoyer({ musee: 'allerA', destination })
}

/** `fn` est appelée quand le visiteur arrive (tout de suite après `pret()` en sandbox). */
export function surEntree(fn) {
  rappelsEntree.push(fn)
}

/** `fn` est appelée quand le visiteur repart en navette. */
export function surSortie(fn) {
  rappelsSortie.push(fn)
}

window.addEventListener('message', (e) => {
  if (autonome || e.source !== window.parent || e.origin !== location.origin) return
  if (e.data?.musee === 'entree') rappelsEntree.forEach((fn) => fn())
  if (e.data?.musee === 'sortie') rappelsSortie.forEach((fn) => fn())
})

/**
 * Stockage persistant propre à la destination. Pods et labo partagent la même origine,
 * donc ne jamais utiliser localStorage directement : les clés sont préfixées ici.
 */
export const stockage = {
  lire(cle, parDefaut = null) {
    const brut = localStorage.getItem(`musee:${id}:${cle}`)
    if (brut === null) return parDefaut
    try {
      return JSON.parse(brut)
    } catch {
      return parDefaut
    }
  },
  ecrire(cle, valeur) {
    localStorage.setItem(`musee:${id}:${cle}`, JSON.stringify(valeur))
  },
}
