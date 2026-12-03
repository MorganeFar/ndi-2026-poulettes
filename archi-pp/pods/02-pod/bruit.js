// Bruit procédural 3D (bruit de valeur + fbm), partagé par ciel.js (la Terre) et exterieur.js (le sol lunaire).

import * as THREE from 'three'

/** Nombre pseudo-aléatoire entre 0 et 1, toujours le même pour un même point entier. */
export function hasard(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Bruit lisse entre 0 et 1. */
export function bruit(x, y, z) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const lisse = (t) => t * t * (3 - 2 * t)
  const fx = lisse(x - xi)
  const fy = lisse(y - yi)
  const fz = lisse(z - zi)
  const m = THREE.MathUtils.lerp
  const coin = (dx, dy, dz) => hasard(xi + dx, yi + dy, zi + dz)
  return m(
    m(m(coin(0, 0, 0), coin(1, 0, 0), fx), m(coin(0, 1, 0), coin(1, 1, 0), fx), fy),
    m(m(coin(0, 0, 1), coin(1, 0, 1), fx), m(coin(0, 1, 1), coin(1, 1, 1), fx), fy),
    fz,
  )
}

/** Plusieurs octaves de bruit superposées (détails de plus en plus fins), entre 0 et 1. */
export function fbm(x, y, z, octaves = 5) {
  let somme = 0
  let amplitude = 0.5
  let frequence = 1
  let total = 0
  for (let octave = 0; octave < octaves; octave++) {
    somme += amplitude * bruit(x * frequence, y * frequence, z * frequence)
    total += amplitude
    frequence *= 2
    amplitude *= 0.5
  }
  return somme / total
}
