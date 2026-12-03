import { defineConfig } from 'vite'

// Partie commune. En dev, Vite sert le musée, chaque pod (pods/<dossier>/index.html) et le labo
// (labo/index.html) sans configuration. Le build passe par scripts/construire.js (un build par destination).
export default defineConfig({
  base: './',
})
