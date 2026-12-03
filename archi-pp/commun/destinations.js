// Partie commune — découverte automatique des destinations de la navette.
// Un pod = un dossier `pods/NN-nom/` avec un `pod.json` ; les dossiers `_…` sont ignorés.
// Le labo = le dossier `labo/` avec un `labo.json`.
// Chemins relatifs à ce fichier : ils marchent aussi quand le labo est construit avec son propre root.
// Ajouter un pod ne demande donc aucune modification ici.

const manifestesPods = import.meta.glob(['../pods/*/pod.json', '!../pods/_*/pod.json'], {
  eager: true,
  query: '?raw',
  import: 'default',
})
const manifesteLabo = import.meta.glob('../labo/labo.json', {
  eager: true,
  query: '?raw',
  import: 'default',
})

function titreDe(brut, parDefaut) {
  try {
    return JSON.parse(brut).titre || parDefaut
  } catch {
    console.warn(`[musée] manifeste invalide : ${parDefaut}`)
    return parDefaut
  }
}

const pods = Object.entries(manifestesPods)
  .map(([chemin, brut]) => {
    const dossier = chemin.split('/')[2]
    return {
      id: dossier,
      numero: dossier.split('-')[0],
      titre: titreDe(brut, dossier),
      url: `./pods/${dossier}/index.html`,
    }
  })
  .sort((a, b) => a.id.localeCompare(b.id))

const labo = Object.values(manifesteLabo).map((brut) => ({
  id: 'labo',
  numero: 'labo',
  titre: titreDe(brut, 'Labo'),
  url: './labo/index.html',
}))

/** Les pods dans l'ordre de leur numéro, puis le labo. */
export const destinations = [...pods, ...labo]
