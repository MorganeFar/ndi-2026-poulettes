// Partie commune — livre d'or affiché en haut à gauche pendant le trajet en rover.
// Les messages sont écrits avec curl et servis par le serveur Node (curl/parseCURL.js) sur /api/livre-dor.

const URL_API = './api/livre-dor'
const RAFRAICHISSEMENT = 3000 // ms, tant que le livre d'or est affiché

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

/** Copie dans le presse-papiers ; repli sur execCommand hors HTTPS/localhost (API clipboard absente). */
async function copier(texte) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texte)
    return
  }
  const zone = document.createElement('textarea')
  zone.value = texte
  zone.setAttribute('readonly', '')
  zone.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  document.body.append(zone)
  zone.select()
  try {
    if (!document.execCommand('copy')) throw new Error('copie refusée')
  } finally {
    zone.remove()
  }
}

/** Au clic sur `bouton`, copie la commande curl et affiche « Copié ✓ » un instant. */
function brancherCopie(bouton) {
  let minuterie = null
  let texte = null
  bouton.addEventListener('click', async () => {
    if (minuterie) return
    texte = bouton.textContent
    try {
      await copier(texte)
      bouton.textContent = 'Copié ✓'
      bouton.classList.add('copie')
    } catch {
      bouton.textContent = 'Copie impossible'
    }
    minuterie = setTimeout(() => {
      bouton.textContent = texte
      bouton.classList.remove('copie')
      minuterie = null
    }, 1500)
  })
}

/** Livre d'or branché sur `element` (#livre-dor) : `afficher()` pendant le trajet, `masquer()` à l'arrivée. */
export function creerLivreDor(element) {
  const liste = element.querySelector('ol')
  element.querySelector('.hote').textContent = location.origin
  brancherCopie(element.querySelector('.copier-curl'))
  let visible = false
  let minuterie = null

  async function rafraichir() {
    try {
      const reponse = await fetch(URL_API, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
      const entrees = await reponse.json()
      // textContent uniquement : les messages viennent de n'importe qui
      liste.replaceChildren(
        ...entrees.map(({ date, message }) => {
          const li = document.createElement('li')
          const heure = document.createElement('time')
          heure.dateTime = date
          heure.textContent = formatDate.format(new Date(date))
          li.append(heure, document.createTextNode(message))
          return li
        }),
      )
      if (entrees.length === 0) {
        const li = document.createElement('li')
        li.className = 'vide'
        li.textContent = 'Aucun message pour l’instant.'
        liste.append(li)
      }
      element.hidden = !visible
    } catch {
      // Pas de serveur Node (npm run dev seul, par exemple) : le livre d'or reste caché
      element.hidden = true
    }
  }

  return {
    afficher() {
      visible = true
      rafraichir()
      clearInterval(minuterie)
      minuterie = setInterval(rafraichir, RAFRAICHISSEMENT)
    },
    masquer() {
      visible = false
      clearInterval(minuterie)
      minuterie = null
      element.hidden = true
    },
  }
}
