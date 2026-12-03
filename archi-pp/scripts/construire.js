// Partie commune — build du musée, destination par destination (voir docs/adr/0002-build-par-destination.md).
// Un pod (ou le labo) qui ne se construit pas devient « en travaux » ; les autres sont livrés quand même.

import { build } from 'vite'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const racine = resolve(import.meta.dirname, '..')
const dist = join(racine, 'dist')
const cacheDir = join(racine, 'node_modules', '.vite')

rmSync(dist, { recursive: true, force: true })

// 1. La partie commune (index.html : navette et panneau). Si elle échoue, rien n'est livrable.
try {
  await build({ root: racine, base: './', logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
  console.log('✓ partie commune')
} catch (erreur) {
  console.error(`✗ partie commune : ${erreur.message}`)
  process.exit(1)
}

// 2. Chaque pod, puis le labo, séparément.
const destinations = readdirSync(join(racine, 'pods'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .map((d) => join('pods', d.name))
  .sort()
if (existsSync(join(racine, 'labo'))) destinations.push('labo')

const enTravaux = []
for (const destination of destinations) {
  const source = join(racine, destination)
  const sortie = join(dist, destination)
  try {
    if (!existsSync(join(source, 'index.html'))) throw new Error('index.html manquant')
    await build({
      configFile: false,
      root: source,
      base: './',
      cacheDir,
      logLevel: 'warn',
      build: { outDir: sortie, emptyOutDir: true },
    })
    console.log(`✓ ${destination}`)
  } catch (erreur) {
    enTravaux.push(destination)
    console.error(`✗ ${destination} : ${erreur.message}`)
    rmSync(sortie, { recursive: true, force: true })
    mkdirSync(sortie, { recursive: true })
    writeFileSync(join(sortie, 'index.html'), pageEnTravaux(destination))
  }
}

console.log(`\n${destinations.length - enTravaux.length} destination(s) OK, ${enTravaux.length} en travaux`)
if (enTravaux.length) console.log(`En travaux : ${enTravaux.join(', ')}`)

function pageEnTravaux(destination) {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>En travaux</title>
    <style>
      html, body { margin: 0; height: 100%; }
      body { display: grid; place-content: center; text-align: center; background: #14181d; color: #ffb347; font: 600 22px system-ui, sans-serif; }
      small { display: block; margin-top: 12px; color: #8a96a3; font-weight: 400; font-size: 15px; }
    </style>
  </head>
  <body>
    <p>🚧 En travaux<small>${destination}</small></p>
    <script>
      if (window.parent !== window) window.parent.postMessage({ musee: 'pret' }, location.origin)
    </script>
  </body>
</html>
`
}
