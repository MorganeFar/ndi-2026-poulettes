import { defineConfig } from 'vite'

// Partie commune. En dev, Vite sert le musée, chaque pod (pods/<dossier>/index.html) et le labo
// (labo/index.html) sans configuration. Le build passe par scripts/construire.js (un build par destination).
export default defineConfig({
  base: './',
  // En dev, le livre d'or est servi par le serveur Node (node curl/parseCURL.js, port 3000)
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
})
