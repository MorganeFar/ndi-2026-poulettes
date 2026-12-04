// TUTORIEL (briefing)
// Affiché au chargement : explique le but du jeu et les actions.
// La partie (intrusions et fuites aléatoires, events.js) ne commence qu'à sa fermeture.
// Le bouton "Aide" du titre le rouvre à tout moment.

import { partieDemarree, demarrerPartie } from "./events.js";

const tuto = document.getElementById("tuto");
const tutoEtapes = [...tuto.querySelectorAll(".tuto-etape")];
const tutoTitre = document.getElementById("tuto-titre");
const tutoNumero = document.getElementById("tuto-numero");
const tutoPoints = tuto.querySelector(".tuto-points");
const btnTutoPrecedent = document.getElementById("tuto-precedent");
const btnTutoSuivant = document.getElementById("tuto-suivant");
const btnTutoPasser = document.getElementById("tuto-passer");
const btnTutoAide = document.getElementById("btn-tuto");
let tutoIndex = 0;

// un point par étape
tutoEtapes.forEach(() => tutoPoints.append(document.createElement("span")));

function afficherEtapeTuto(index) {
    tutoIndex = index;
    tutoEtapes.forEach((etape, i) => { etape.hidden = i !== index; });
    tutoTitre.textContent = tutoEtapes[index].dataset.titre;
    tutoNumero.textContent = `${index + 1} / ${tutoEtapes.length}`;
    [...tutoPoints.children].forEach((p, i) => p.classList.toggle("actif", i === index));

    btnTutoPrecedent.disabled = index === 0;
    const derniere = index === tutoEtapes.length - 1;
    btnTutoSuivant.textContent = derniere ? (partieDemarree ? "Reprendre" : "Commencer le service") : "Suivant";
    btnTutoPasser.hidden = derniere;
}

function ouvrirTuto() {
    tuto.hidden = false;
    afficherEtapeTuto(0);
    btnTutoSuivant.focus();
}

function fermerTuto() {
    tuto.hidden = true;
    btnTutoAide.focus();
    demarrerPartie();   // sans effet si la partie a déjà commencé
}

btnTutoSuivant.addEventListener("click", () => {
    if (tutoIndex < tutoEtapes.length - 1) afficherEtapeTuto(tutoIndex + 1);
    else fermerTuto();
});
btnTutoPrecedent.addEventListener("click", () => {
    if (tutoIndex > 0) afficherEtapeTuto(tutoIndex - 1);
});
btnTutoPasser.addEventListener("click", fermerTuto);
btnTutoAide.addEventListener("click", ouvrirTuto);

// clavier : Échap ferme, flèches gauche / droite changent d'étape
document.addEventListener("keydown", (e) => {
    if (tuto.hidden) return;
    if (e.key === "Escape") fermerTuto();
    else if (e.key === "ArrowRight") btnTutoSuivant.click();
    else if (e.key === "ArrowLeft" && !btnTutoPrecedent.disabled) btnTutoPrecedent.click();
});

ouvrirTuto();
