# Build par destination

`npm run build` lance `scripts/construire.js`, qui construit la partie commune puis chaque pod et le labo dans des builds Vite séparés, au lieu d'un seul build multi-pages. Dans un build unique, un seul pod cassé fait échouer le déploiement de toute l'équipe ; ici il devient une page « En travaux » et les autres sont livrés. Le coût : un build plus lent, et three embarqué dans chaque destination.
