// Partie commune — point d'entrée du musée : panneau de la navette, chargement des pods et du labo.

import './style.css'
import { destinations } from './destinations.js'
import { creerNavette } from './navette.js'

const ATTENTE_MAX = 5000 // ms : une destination qui ne dit jamais « prêt » s'affiche quand même

const navette = creerNavette(document.querySelector('#navette'))
const conteneur = document.querySelector('#destination')
const boutonsNavette = document.querySelector('#boutons')
const indicateur = document.querySelector('#indicateur')
const trajet = document.querySelector('#trajet')

let actuelle = null
let iframe = null
let enTransition = false
let resoudrePret = null

// Panneau : un bouton par pod découvert, puis le labo
const boutons = new Map()
for (const cible of destinations) {
  const bouton = document.createElement('button')
  bouton.textContent = cible.id === 'labo' ? 'Labo' : cible.numero
  bouton.title = cible.titre
  bouton.addEventListener('click', () => allerA(cible))
  boutonsNavette.append(bouton)
  boutons.set(cible, bouton)
}

function majPanneau() {
  for (const [cible, bouton] of boutons) {
    bouton.classList.toggle('actif', cible === actuelle)
    bouton.disabled = enTransition
  }
  indicateur.textContent = actuelle ? actuelle.titre : '—'
}

window.addEventListener('message', (e) => {
  if (!iframe || e.source !== iframe.contentWindow || e.origin !== location.origin) return
  if (e.data?.musee === 'pret') resoudrePret?.()
  if (e.data?.musee === 'allerA') {
    const cible = destinations.find((d) => d.numero === e.data.destination)
    if (cible) allerA(cible)
    else console.warn(`[musée] aucune destination « ${e.data.destination} »`)
  }
})

async function allerA(cible) {
  if (!cible || enTransition || cible === actuelle) return
  enTransition = true
  majPanneau()

  iframe?.contentWindow?.postMessage({ musee: 'sortie' }, location.origin)
  trajet.textContent = `Navette en route · ${cible.titre}`
  trajet.hidden = false
  await navette.partir()
  iframe?.remove()

  actuelle = cible
  const attentePret = new Promise((resoudre) => {
    resoudrePret = resoudre
    setTimeout(resoudre, ATTENTE_MAX)
  })
  iframe = document.createElement('iframe')
  iframe.title = cible.titre
  iframe.src = cible.url
  conteneur.append(iframe)
  await attentePret
  resoudrePret = null
  history.replaceState(null, '', `#${cible.id}`)

  await navette.atterrir()
  trajet.hidden = true
  iframe.contentWindow?.postMessage({ musee: 'entree' }, location.origin)
  iframe.focus()
  enTransition = false
  majPanneau()
}

// Démarrage : la destination nommée dans l'URL (#02-pod, #labo), sinon le pod d'accueil
const demandee = decodeURIComponent(location.hash.slice(1))
const depart =
  destinations.find((d) => d.id === demandee) ??
  destinations.find((d) => d.numero === '01') ??
  destinations[0]
majPanneau()
if (depart) allerA(depart)
else indicateur.textContent = 'Aucun pod trouvé'
