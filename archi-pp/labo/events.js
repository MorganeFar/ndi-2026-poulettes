// SIMULATION D'INTRUSION
// Jusqu'à 2 équipes de cambrioleurs (A et B) entrent par le sas extérieur d'un pod,
// passent de salle en salle (uniquement par les portes, vers une salle voisine)
// et volent les œuvres. Une fois leur butin complet, elles retournent au sas pour s'enfuir.
//
// Ce que l'opérateur peut faire (menu Actions, sur la salle sélectionnée) :
//   - Fermer les portes : portes verrouillées ; les cambrioleurs mettent FORCAGE_S secondes à en forcer une
//     (la porte forcée reste cassée jusqu'à ce que l'opérateur clique dessus pour la réparer ;
//      un sas extérieur verrouillé empêche d'entrer, et doit être forcé pour s'enfuir)
//   - Enfumer : l'équipe présente est ralentie (elle n'agit qu'une fois sur FUMEE_RALENTISSEMENT)
//   - Envoyer les gardes : l'équipe présente est arrêtée, ses œuvres sont récupérées
//
// Module : importe ce qu'il utilise de index.js.
import {
    journal, PODS_IDS, nomPodAffiche, salleDuPod, clesSallesDuPod, etatsSalles,
    salleEnfumee, rafraichirFumee, etatsPortes, sallesDePorte, portesDeSalle,
    etatPorte, afficherPorte, simulationEnPause,
} from "./index.js";

const INTRUSION_PAS_MS = 8000;          // les équipes agissent toutes les 8 s
const INTRUSION_MAX_EQUIPES = 2;        // jusqu'à 2 équipes en même temps
const INTRUSION_PROBA_ARRIVEE = 0.07;   // chance qu'une équipe arrive à chaque pas (s'il reste de la place) : ~1 toutes les 2 min
const INTRUSION_PROBA_VOL = 0.5;        // chance de voler une œuvre présente à chaque pas
const INTRUSION_BUTIN_MAX = 6;          // œuvres volées avant de chercher à s'enfuir
const INTRUSION_PAS_MAX = 25;           // pas dans un même pod ; au-delà, l'équipe s'enfuit même sans butin complet
const INTRUSION_PROBA_AUTRE_POD = 0.4;  // pod dévalisé : chance d'aller voler le pod voisin (sinon fuite)

// pods voisins (disposition de la carte : Alpha Bêta Gamma en haut, Delta Epsilon en bas)
const PODS_VOISINS = {
    alpha: ["beta", "delta"],
    beta: ["alpha", "gamma", "delta", "epsilon"],
    gamma: ["beta", "epsilon"],
    delta: ["alpha", "beta", "epsilon"],
    epsilon: ["beta", "gamma", "delta"],
};
const FORCAGE_S = 5;                    // temps pour forcer une porte verrouillée

const FUMEE_RALENTISSEMENT = 3;         // dans la fumée, une équipe n'agit qu'un pas sur 3
const INTRUSION_DELAI_S = 10;           // compte à rebours avant le début de l'intrusion automatique

// intrusion automatique : désactivée au départ, activée à la fin du compte à rebours
let intrusion_auto = false;

const NOMS_EQUIPES = ["A", "B"];
const equipes = [];   // { nom, salle, entree, butin: [œuvres], visitees: Set, pas, ralentie, attente, forcage }

// ---------- plan du musée : salles voisines par les portes ----------

// salles voisines d'une salle : [{ porte, salle }] (les sas extérieurs ne mènent à aucune salle)
function voisins(salle) {
    return (portesDeSalle.get(salle) || [])
        .filter((porte) => sallesDePorte.get(porte).length === 2)
        .map((porte) => ({ porte, salle: sallesDePorte.get(porte).find((s) => s !== salle) }));
}

// porte du sas extérieur d'une salle (ou undefined)
function sasExterieur(salle) {
    return (portesDeSalle.get(salle) || []).find((p) => p.classList.contains("door-pt"));
}

function oeuvresPresentes(salle) {
    return [...salle.querySelectorAll(".art:not(.volee)")];
}

// premier pas du plus court chemin vers "cible" ; sans passer par une porte verrouillée,
// sauf si ignorerVerrous (les cambrioleurs la forceront)
function prochainPasVers(depart, cible, ignorerVerrous = false) {
    const precedent = new Map([[depart, null]]);
    const file = [depart];
    while (file.length) {
        const salle = file.shift();
        if (salle === cible) break;
        voisins(salle).forEach((v) => {
            if (precedent.has(v.salle) || (!ignorerVerrous && etatPorte(v.porte) === "verrouillee")) return;
            precedent.set(v.salle, { salle, v });
            file.push(v.salle);
        });
    }
    if (!precedent.has(cible) || cible === depart) return null;
    // remonte le chemin jusqu'au premier pas
    let etape = precedent.get(cible);
    while (etape.salle !== depart) etape = precedent.get(etape.salle);
    return etape.v;
}

// ---------- affichage ----------

// badges des équipes présentes dans une salle
function afficherIntrus(salle) {
    salle.querySelectorAll(".intrus").forEach((b) => b.remove());
    const presentes = equipes.filter((eq) => eq.salle === salle);
    presentes.forEach((eq) => {
        const badge = document.createElement("span");
        badge.className = `intrus intrus-${eq.nom.toLowerCase()}`;
        badge.textContent = eq.nom;
        badge.title = `Équipe ${eq.nom}${eq.ralentie ? " (ralentie par la fumée)" : ""} — ${eq.butin.length} œuvre(s) volée(s)`;
        salle.append(badge);
    });
    salle.classList.toggle("intrusion", presentes.length > 0);
}

function retirerEquipe(eq) {
    annulerForcage(eq);
    equipes.splice(equipes.indexOf(eq), 1);
    if (eq.salle) afficherIntrus(eq.salle);   // pas de salle : l'équipe était en surface
}

// ---------- passage d'un pod à l'autre ----------

function idPod(salle) {
    return salle.closest(".pod-container").id.replace("pod-", "");
}
function oeuvresRestantesPod(id) {
    return document.querySelectorAll(`#pod-${id} .art:not(.volee)`).length;
}
// un pod voisin qui a encore des œuvres (au hasard), ou null
function podVoisinAVoler(id) {
    const cibles = PODS_VOISINS[id].filter((p) => oeuvresRestantesPod(p) > 0);
    return cibles.length ? cibles[Math.floor(Math.random() * cibles.length)] : null;
}

// sort par le sas extérieur (en le forçant s'il est verrouillé) et part en surface vers "eq.objectif.pod"
function sortirVersPod(eq) {
    const porte = sasExterieur(eq.salle);
    if (!porte) return;
    if (etatPorte(porte) === "verrouillee") {
        forcer(eq, porte, () => sortirVersPod(eq));
        return;
    }
    if (etatPorte(porte) === "fermee") {
        etatsPortes.get(porte).ouverte = true;
        afficherPorte(porte);
    }
    const avant = eq.salle;
    eq.salle = null;                  // en surface, entre deux pods
    eq.enSurface = eq.objectif.pod;
    afficherIntrus(avant);
    journal("warn", `Équipe ${eq.nom} sort par le sas — direction pod ${nomPodAffiche(eq.enSurface)}`, avant);
}

// arrive au sas extérieur du pod visé (le force s'il est verrouillé) et entre
function entrerDansPod(eq) {
    const porte = document.querySelector(`#pod-${eq.enSurface} .door-pt`);
    const salle = sallesDePorte.get(porte)[0];
    if (etatPorte(porte) === "verrouillee") {
        forcer(eq, porte, () => entrerDansPod(eq));
        return;
    }
    etatsPortes.get(porte).ouverte = true;
    afficherPorte(porte);
    eq.salle = salle;
    eq.entree = salle;
    eq.visitees = new Set([salle]);
    eq.pas = 0;
    eq.objectif = null;
    eq.enSurface = null;
    afficherIntrus(salle);
    journal("crit", `Intrusion — équipe ${eq.nom} entre dans le pod ${nomPodAffiche(idPod(salle))} par le sas extérieur`, salle);
}

// ---------- actions des cambrioleurs ----------

function arrivee() {
    const nom = NOMS_EQUIPES.find((n) => !equipes.some((eq) => eq.nom === n));
    if (!nom) return;

    // entre par le sas extérieur d'un pod au hasard
    const id = PODS_IDS[Math.floor(Math.random() * PODS_IDS.length)];
    const porte = document.querySelector(`#pod-${id} .door-pt`);
    if (!porte) return;
    const salle = sallesDePorte.get(porte)[0];

    if (etatPorte(porte) === "verrouillee") {
        journal("crit", "Tentative de forçage du sas extérieur — sas verrouillé, intrusion repoussée", salle);
        return;
    }
    etatsPortes.get(porte).ouverte = true;
    afficherPorte(porte);

    const eq = {
        nom, salle, entree: salle, butin: [], visitees: new Set([salle]),
        pas: 0, ralentie: false, attente: 0, forcage: null,
        objectif: null,     // null (vole), { fuite: true } ou { pod: "gamma" }
        enSurface: null,    // id du pod visé pendant le trajet en surface
    };
    equipes.push(eq);
    afficherIntrus(salle);
    journal("crit", `Intrusion détectée — équipe ${nom} entrée par le sas extérieur`, salle);
}

// ---------- forçage des portes verrouillées ----------
// l'équipe est occupée pendant FORCAGE_S secondes, puis la porte est cassée (état "forcée")
// et "suite" est appelée (ex : passer dans la salle voisine)
function forcer(eq, porte, suite) {
    if (eq.forcage) return;
    porte.classList.add("forcage");
    journal("crit", `Effraction en cours — porte ${porte.dataset.label} (${FORCAGE_S} s)`, eq.salle);
    eq.forcage = {
        porte,
        minuteur: setTimeout(function finForcage() {
            // pause : le forçage attend la reprise
            if (simulationEnPause) {
                eq.forcage.minuteur = setTimeout(finForcage, 250);
                return;
            }
            annulerForcage(eq);
            if (!equipes.includes(eq)) return;     // arrêtée entre-temps
            etatsPortes.get(porte).forcee = true;
            afficherPorte(porte);
            journal("crit", `Porte ${porte.dataset.label} forcée`, eq.salle);
            rafraichirFumee();   // la fumée peut passer par la porte cassée
            suite();
        }, FORCAGE_S * 1000),
    };
}

function annulerForcage(eq) {
    if (!eq.forcage) return;
    clearTimeout(eq.forcage.minuteur);
    eq.forcage.porte.classList.remove("forcage");
    eq.forcage = null;
}

// passe dans la salle voisine v (en forçant la porte si elle est verrouillée)
function passer(eq, v) {
    const etat = etatPorte(v.porte);
    if (etat === "verrouillee") {
        forcer(eq, v.porte, () => passer(eq, v));
        return false;
    }
    if (etat === "fermee") {
        etatsPortes.get(v.porte).ouverte = true;
        afficherPorte(v.porte);
        journal("warn", `Porte ${v.porte.dataset.label} forcée`, eq.salle);
        rafraichirFumee();   // porte ouverte : la fumée peut passer
    }
    const avant = eq.salle;
    eq.salle = v.salle;
    eq.visitees.add(v.salle);
    afficherIntrus(avant);
    afficherIntrus(v.salle);
    journal("warn", `Mouvement détecté — équipe ${eq.nom}`, v.salle);
    return true;
}

function voler(eq, oeuvre) {
    oeuvre.classList.add("volee");
    eq.butin.push(oeuvre);
    afficherIntrus(eq.salle);
    journal("crit", `Vol détecté — ${oeuvre.title} (équipe ${eq.nom})`, eq.salle);
}

function arreter(eq) {
    eq.butin.forEach((oeuvre) => oeuvre.classList.remove("volee"));   // œuvres récupérées
    retirerEquipe(eq);
    journal("info", `Équipe ${eq.nom} arrêtée par les gardes — ${eq.butin.length} œuvre(s) récupérée(s)`, eq.salle);
}

function sEnfuir(eq) {
    const porte = sasExterieur(eq.salle);
    if (!porte) return;
    if (etatPorte(porte) === "verrouillee") {
        forcer(eq, porte, () => sEnfuir(eq));   // force le sas, puis s'enfuit
        return;
    }
    retirerEquipe(eq);
    journal("crit", `Équipe ${eq.nom} enfuie avec ${eq.butin.length} œuvre(s)`, eq.salle);
}

// un pas de simulation pour une équipe
function agir(eq) {
    // en surface entre deux pods : arrive au pod visé
    if (eq.enSurface) {
        if (!eq.forcage) entrerDansPod(eq);
        return;
    }
    const etat = etatsSalles.get(eq.salle);

    // gardes dans la salle : arrestation (même en plein forçage)
    if (etat.gardes) return arreter(eq);

    // en train de forcer une porte : l'équipe est occupée
    if (eq.forcage) return;

    // fumée : l'équipe est ralentie, elle n'agit qu'un pas sur FUMEE_RALENTISSEMENT
    if (salleEnfumee(eq.salle)) {
        if (!eq.ralentie) {
            eq.ralentie = true;
            eq.attente = 0;
            afficherIntrus(eq.salle);
            journal("warn", `Équipe ${eq.nom} ralentie par la fumée`, eq.salle);
        }
        eq.attente++;
        if (eq.attente % FUMEE_RALENTISSEMENT !== 0) return;   // ce pas-ci, elle n'avance pas
    } else if (eq.ralentie) {
        eq.ralentie = false;
        afficherIntrus(eq.salle);
    }
    eq.pas++;

    // choix de l'objectif quand il n'y a plus rien à faire ici
    if (!eq.objectif) {
        const id = idPod(eq.salle);
        if (eq.butin.length >= INTRUSION_BUTIN_MAX || eq.pas > INTRUSION_PAS_MAX) {
            eq.objectif = { fuite: true };
            journal("warn", `Équipe ${eq.nom} cherche à s'enfuir`, eq.salle);
        } else if (oeuvresRestantesPod(id) === 0) {
            // pod complètement dévalisé : le pod voisin, ou la fuite
            const voisin = podVoisinAVoler(id);
            if (voisin && Math.random() < INTRUSION_PROBA_AUTRE_POD) {
                eq.objectif = { pod: voisin };
                journal("warn", `Pod ${nomPodAffiche(id)} dévalisé — équipe ${eq.nom} vise le pod ${nomPodAffiche(voisin)}`, eq.salle);
            } else {
                eq.objectif = { fuite: true };
                journal("warn", `Pod ${nomPodAffiche(id)} dévalisé — équipe ${eq.nom} cherche à s'enfuir`, eq.salle);
            }
        }
    }

    // objectif : retour au sas d'entrée, puis fuite ou passage au pod voisin
    if (eq.objectif) {
        if (eq.salle === eq.entree) return eq.objectif.fuite ? sEnfuir(eq) : sortirVersPod(eq);
        // chemin sans porte verrouillée, sinon le plus court quitte à forcer
        const v = prochainPasVers(eq.salle, eq.entree) || prochainPasVers(eq.salle, eq.entree, true);
        if (v) passer(eq, v);
        return;
    }

    // vole une œuvre de la salle
    const oeuvres = oeuvresPresentes(eq.salle);
    if (oeuvres.length && Math.random() < INTRUSION_PROBA_VOL) {
        return voler(eq, oeuvres[Math.floor(Math.random() * oeuvres.length)]);
    }

    // sinon passe dans une salle voisine : de préférence une pas encore visitée avec des œuvres
    const vs = voisins(eq.salle).filter((v) => etatPorte(v.porte) !== "verrouillee");
    if (!vs.length) {
        // toutes les portes sont verrouillées : l'équipe en force une au hasard
        const verrouillees = voisins(eq.salle);
        if (verrouillees.length) passer(eq, verrouillees[Math.floor(Math.random() * verrouillees.length)]);
        return;
    }
    const interessantes = vs.filter((v) => !eq.visitees.has(v.salle) && oeuvresPresentes(v.salle).length);
    const choix = interessantes.length ? interessantes : vs;
    passer(eq, choix[Math.floor(Math.random() * choix.length)]);
}

// ---------- boucle ----------

function pasIntrusion() {
    if (simulationEnPause) return;   // pause : équipes figées, pas de nouvelle arrivée
    [...equipes].forEach(agir);
    if (intrusion_auto && equipes.length < INTRUSION_MAX_EQUIPES && Math.random() < INTRUSION_PROBA_ARRIVEE) {
        arrivee();
    }
}

setInterval(pasIntrusion, INTRUSION_PAS_MS);

// pour tester : lancerIntrusion() fait entrer une équipe tout de suite (dans la console)
function lancerIntrusion() {
    if (equipes.length >= INTRUSION_MAX_EQUIPES) {
        console.warn(`Déjà ${INTRUSION_MAX_EQUIPES} équipes dans le musée`);
        return;
    }
    arrivee();
}

// arreterIntrusion() : fait sortir toutes les équipes et arrête les arrivées automatiques
// (dans la console). Les œuvres déjà volées le restent.
// reprendreIntrusion() relance les arrivées automatiques.
function arreterIntrusion() {
    annulerCompteARebours();
    intrusion_auto = false;
    [...equipes].forEach(retirerEquipe);
    journal("info", "Simulation d'intrusion arrêtée", null);
    afficherStatutIntrusion();
}

function reprendreIntrusion() {
    annulerCompteARebours();
    intrusion_auto = true;
    journal("info", "Simulation d'intrusion relancée", null);
    afficherStatutIntrusion();
}

// ---------- lancement automatique ----------
// Au chargement de la page, un compte à rebours de INTRUSION_DELAI_S secondes démarre ;
// à la fin, l'intrusion automatique est activée et une première équipe entre.
// Le statut est affiché dans le bloc "Simulation" du menu.
const statutIntrusion = document.getElementById("intrusion-statut");
const compteARebours = { fin: 0, minuteur: null };

function secondesAvantIntrusion() {
    return Math.max(0, Math.ceil((compteARebours.fin - Date.now()) / 1000));
}

function afficherStatutIntrusion() {
    if (simulationEnPause) {
        statutIntrusion.textContent = compteARebours.minuteur
            ? `En pause — intrusion dans ${secondesAvantIntrusion()} s à la reprise`
            : "Simulation en pause";
        statutIntrusion.className = "statut-attente";
    } else if (compteARebours.minuteur) {
        statutIntrusion.textContent = `Intrusion dans ${secondesAvantIntrusion()} s`;
        statutIntrusion.className = "statut-attente";
    } else if (intrusion_auto) {
        statutIntrusion.textContent = `Intrusion en cours — ${equipes.length} équipe(s) dans le musée`;
        statutIntrusion.className = "statut-alerte";
    } else {
        statutIntrusion.textContent = partieDemarree ? "Intrusion arrêtée" : "En attente du début du service";
        statutIntrusion.className = "";
    }
}

function annulerCompteARebours() {
    clearInterval(compteARebours.minuteur);
    compteARebours.minuteur = null;
}

function demarrerCompteARebours() {
    compteARebours.fin = Date.now() + INTRUSION_DELAI_S * 1000;
    compteARebours.minuteur = setInterval(() => {
        // pause : le compte à rebours est gelé (la fin recule d'autant), l'intrusion ne démarre pas
        if (simulationEnPause) {
            compteARebours.fin += 250;
            return afficherStatutIntrusion();
        }
        if (secondesAvantIntrusion() > 0) return afficherStatutIntrusion();
        annulerCompteARebours();
        intrusion_auto = true;
        journal("crit", "Intrusion automatique en cours", null);
        lancerIntrusion();   // une première équipe entre tout de suite
        afficherStatutIntrusion();
    }, 250);
    journal("warn", `Intrusion automatique dans ${INTRUSION_DELAI_S} s`, null);
    afficherStatutIntrusion();
}

// le nombre d'équipes change à chaque pas : on rafraîchit le statut
setInterval(afficherStatutIntrusion, 1000);

// la partie commence quand le tutoriel est fermé (tuto.js appelle demarrerPartie)
export let partieDemarree = false;
export function demarrerPartie() {
    if (partieDemarree) return;
    partieDemarree = true;
    fuites_auto = true;
    journal("info", "Début du service", null);
    demarrerCompteARebours();
}


// FUITES DE PRESSION ALÉATOIRES
// De temps en temps, une brèche de coque s'ouvre dans une salle au hasard
// (via les variables pod_X_salleY_chute de index.js).
// Pour la contenir : sélectionner la salle et fermer ses portes.
// La fuite ne disparaît que réparée par l'équipe de techniciens (menu Actions, index.js) :
// si on rouvre les portes avant leur intervention, la fuite reprend.
const FUITE_PAS_MS = 1000;           // vérification chaque seconde
const FUITE_PROBA = 0.02;            // chance qu'une fuite apparaisse chaque seconde (~1 toutes les 50 s)
const FUITE_MAX = 2;                 // pas plus de 2 fuites en même temps dans le musée

// mettre à false (ex : dans la console) pour arrêter les fuites aléatoires
let fuites_auto = false;   // activé par demarrerPartie()

// toutes les salles du musée avec le nom de leur variable de fuite
function sallesAvecVariable() {
    const liste = [];
    PODS_IDS.forEach((id, i) => {
        clesSallesDuPod(id).forEach((cle, n) => {
            liste.push({ id, cle, salle: salleDuPod(id, cle), nom: `pod_${i + 1}_salle${n + 1}_chute` });
        });
    });
    return liste;
}
const SALLES_FUITES = sallesAvecVariable();

function pasFuitesAleatoires() {
    if (simulationEnPause) return;   // pause : pas de nouvelle fuite
    // apparition d'une nouvelle fuite
    const actives = SALLES_FUITES.filter(({ nom }) => window[nom]).length;
    if (fuites_auto && actives < FUITE_MAX && Math.random() < FUITE_PROBA) lancerFuite();
}

setInterval(pasFuitesAleatoires, FUITE_PAS_MS);

// lancerFuite() : ouvre tout de suite une fuite dans une salle au hasard (dans la console)
function lancerFuite() {
    const libres = SALLES_FUITES.filter(({ nom }) => !window[nom]);
    if (!libres.length) return;
    const { nom } = libres[Math.floor(Math.random() * libres.length)];
    window[nom] = true;   // journal "Brèche de coque" écrit par index.js
}

// arreterFuites() : plus de fuites aléatoires, et toutes les fuites en cours sont réparées
// reprendreFuites() : relance les fuites aléatoires
function arreterFuites() {
    fuites_auto = false;
    SALLES_FUITES.forEach(({ nom }) => { window[nom] = false; });
    journal("info", "Fuites aléatoires arrêtées", null);
}

function reprendreFuites() {
    fuites_auto = true;
    journal("info", "Fuites aléatoires relancées", null);
}

// fin de partie (pod détruit, index.js) : plus d'intrusions ni de fuites aléatoires
document.addEventListener("labo:fin-de-partie", () => {
    intrusion_auto = false;
    fuites_auto = false;
    annulerCompteARebours();
});

// commandes de test utilisables dans la console du navigateur (le code est en modules)
Object.assign(window, {
    lancerIntrusion, arreterIntrusion, reprendreIntrusion,
    lancerFuite, arreterFuites, reprendreFuites,
});

// pause / reprise : le statut de l'intrusion change tout de suite
document.addEventListener("labo:pause", afficherStatutIntrusion);
